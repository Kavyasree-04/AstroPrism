-- AstroPrism standalone PostgreSQL baseline for a fresh database.
-- This is not an incremental conversion of the Supabase schema. Do not apply
-- together with the historical Supabase migrations or to a populated database.
-- Existing Supabase data, users, and password credentials are not migrated.

SET ROLE astroprism_schema_owner;
BEGIN;

-- No client-facing role should be able to create objects or query these tables.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

CREATE TABLE public.users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text NOT NULL,
    password_hash text NOT NULL,
    full_name text NOT NULL,
    role text NOT NULL DEFAULT 'customer',
    account_status text NOT NULL DEFAULT 'active',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT users_email_nonempty CHECK (length(btrim(email)) > 0),
    CONSTRAINT users_password_hash_nonempty CHECK (length(password_hash) > 0),
    CONSTRAINT users_full_name_length CHECK (length(btrim(full_name)) BETWEEN 2 AND 80),
    CONSTRAINT users_role_check CHECK (role IN ('customer', 'admin')),
    CONSTRAINT users_account_status_check CHECK (account_status IN ('active', 'suspended'))
);

CREATE UNIQUE INDEX users_email_lower_unique ON public.users (lower(email));

CREATE TABLE public.appointment_slots (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    is_available boolean NOT NULL DEFAULT true,
    created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT appointment_slots_positive_duration CHECK (ends_at > starts_at),
    CONSTRAINT appointment_slots_supported_duration CHECK (ends_at - starts_at IN (interval '30 minutes', interval '60 minutes')),
    CONSTRAINT appointment_slots_start_unique UNIQUE (starts_at)
);

CREATE INDEX appointment_slots_available_start_idx
    ON public.appointment_slots (starts_at) WHERE is_available;

CREATE TABLE public.appointments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    slot_id uuid NOT NULL REFERENCES public.appointment_slots(id) ON DELETE RESTRICT,
    status text NOT NULL DEFAULT 'pending',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT appointments_status_check CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled'))
);
ALTER TABLE public.appointments
    ADD CONSTRAINT appointments_id_customer_unique UNIQUE (id, customer_id);

CREATE UNIQUE INDEX appointments_one_active_per_slot
    ON public.appointments (slot_id) WHERE status <> 'cancelled';
CREATE UNIQUE INDEX appointments_one_open_per_customer
    ON public.appointments (customer_id) WHERE status IN ('pending', 'confirmed');
CREATE INDEX appointments_customer_created_idx
    ON public.appointments (customer_id, created_at DESC);

CREATE TABLE public.consultation_entitlements (
    customer_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    entitlement_type text NOT NULL DEFAULT 'introductory_consultation',
    status text NOT NULL DEFAULT 'available',
    appointment_id uuid UNIQUE,
    allocated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT consultation_entitlements_type_check CHECK (entitlement_type = 'introductory_consultation'),
    CONSTRAINT consultation_entitlements_status_check CHECK (status IN ('available', 'reserved', 'redeemed')),
    CONSTRAINT consultation_entitlements_appointment_state_check CHECK (
        (status = 'available' AND appointment_id IS NULL)
        OR (status IN ('reserved', 'redeemed') AND appointment_id IS NOT NULL)
    ),
    CONSTRAINT consultation_entitlements_appointment_fk
        FOREIGN KEY (appointment_id, customer_id) REFERENCES public.appointments(id, customer_id)
        ON DELETE NO ACTION DEFERRABLE INITIALLY DEFERRED
);

CREATE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := pg_catalog.now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER users_set_updated_at
BEFORE UPDATE ON public.users
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER appointments_set_updated_at
BEFORE UPDATE ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- The exclusion constraint is concurrency-safe across simultaneous inserts/edits.
ALTER TABLE public.appointment_slots
    ADD CONSTRAINT appointment_slots_no_overlap
    EXCLUDE USING gist (tstzrange(starts_at, ends_at, '[)') WITH &&);

-- Allocate exactly one introductory entitlement to each newly-created customer.
CREATE FUNCTION public.allocate_introductory_entitlement()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.role = 'customer' THEN
        INSERT INTO public.consultation_entitlements (customer_id)
        VALUES (NEW.id)
        ON CONFLICT (customer_id) DO NOTHING;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER users_allocate_introductory_entitlement
AFTER INSERT ON public.users
FOR EACH ROW EXECUTE FUNCTION public.allocate_introductory_entitlement();

-- Signup can create customers only; admin provisioning remains a separate,
-- controlled operational action. The backend supplies a bcrypt hash, never a password.
CREATE FUNCTION public.register_customer(p_email text, p_password_hash text, p_full_name text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_customer_id uuid;
BEGIN
    INSERT INTO public.users (email, password_hash, full_name, role, account_status)
    VALUES (p_email, p_password_hash, p_full_name, 'customer', 'active')
    RETURNING id INTO v_customer_id;
    RETURN v_customer_id;
END;
$$;

-- The actor id is supplied only by trusted backend code after JWT verification.
CREATE FUNCTION public.require_active_admin(p_actor_id uuid)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_actor_id uuid;
BEGIN
    SELECT id INTO v_actor_id
    FROM public.users
    WHERE id = p_actor_id AND role = 'admin' AND account_status = 'active'
    FOR SHARE;
    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Active administrator required';
    END IF;
END;
$$;

CREATE FUNCTION public.require_active_customer(p_actor_id uuid)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_actor_id uuid;
BEGIN
    SELECT id INTO v_actor_id
    FROM public.users
    WHERE id = p_actor_id AND role = 'customer' AND account_status = 'active'
    FOR SHARE;
    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Active customer required';
    END IF;
END;
$$;

-- Booking is a single transaction: row locks serialize a customer's one-time
-- entitlement and the selected slot before appointment/entitlement updates.
CREATE FUNCTION public.request_consultation_appointment(p_customer_id uuid, p_slot_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_entitlement public.consultation_entitlements%ROWTYPE;
    v_slot public.appointment_slots%ROWTYPE;
    v_appointment_id uuid;
BEGIN
    PERFORM public.require_active_customer(p_customer_id);

    SELECT * INTO v_slot
    FROM public.appointment_slots
    WHERE id = p_slot_id
    FOR UPDATE;
    IF NOT FOUND OR NOT v_slot.is_available OR v_slot.starts_at <= pg_catalog.now() THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Appointment slot is unavailable';
    END IF;

    SELECT * INTO v_entitlement
    FROM public.consultation_entitlements
    WHERE customer_id = p_customer_id
    FOR UPDATE;
    IF NOT FOUND OR v_entitlement.status <> 'available' THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Introductory consultation is unavailable';
    END IF;

    INSERT INTO public.appointments (customer_id, slot_id, status)
    VALUES (p_customer_id, p_slot_id, 'pending')
    RETURNING id INTO v_appointment_id;

    UPDATE public.appointment_slots SET is_available = false WHERE id = p_slot_id;
    UPDATE public.consultation_entitlements
    SET status = 'reserved', appointment_id = v_appointment_id
    WHERE customer_id = p_customer_id;
    RETURN v_appointment_id;
END;
$$;

CREATE FUNCTION public.admin_create_appointment_slot(
    p_admin_id uuid, p_starts_at timestamptz, p_duration_minutes integer
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_slot_id uuid;
BEGIN
    PERFORM public.require_active_admin(p_admin_id);
    IF p_starts_at <= pg_catalog.now() OR p_duration_minutes NOT IN (30, 60) THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid appointment slot';
    END IF;
    INSERT INTO public.appointment_slots (starts_at, ends_at, created_by)
    VALUES (p_starts_at, p_starts_at + pg_catalog.make_interval(mins => p_duration_minutes), p_admin_id)
    RETURNING id INTO v_slot_id;
    RETURN v_slot_id;
END;
$$;

CREATE FUNCTION public.admin_delete_appointment_slot(p_admin_id uuid, p_slot_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM public.require_active_admin(p_admin_id);
    DELETE FROM public.appointment_slots
    WHERE id = p_slot_id AND is_available;
    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Only an available slot can be deleted';
    END IF;
END;
$$;

CREATE FUNCTION public.admin_update_customer_status(p_admin_id uuid, p_customer_id uuid, p_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM public.require_active_admin(p_admin_id);
    IF p_status NOT IN ('active', 'suspended') THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid account status';
    END IF;
    IF p_admin_id = p_customer_id AND p_status = 'suspended' THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Administrators cannot suspend themselves';
    END IF;
    UPDATE public.users SET account_status = p_status
    WHERE id = p_customer_id AND role = 'customer';
    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Customer not found';
    END IF;
END;
$$;

-- Keep the approved transition graph enforced even if backend code changes.
CREATE FUNCTION public.enforce_appointment_status_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.status = OLD.status THEN RETURN NEW; END IF;
    IF NOT (
        (OLD.status = 'pending' AND NEW.status IN ('confirmed', 'cancelled'))
        OR (OLD.status = 'confirmed' AND NEW.status IN ('completed', 'cancelled'))
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Invalid appointment status transition';
    END IF;
    RETURN NEW;
END;
$$;

CREATE FUNCTION public.apply_appointment_status_effects()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.status = OLD.status THEN RETURN NEW; END IF;
    IF NEW.status IN ('completed', 'cancelled') THEN
        UPDATE public.consultation_entitlements
        SET status = CASE WHEN NEW.status = 'completed' THEN 'redeemed' ELSE 'available' END,
            appointment_id = CASE WHEN NEW.status = 'completed' THEN NEW.id ELSE NULL END
        WHERE customer_id = NEW.customer_id AND appointment_id = NEW.id AND status = 'reserved';
        IF NOT FOUND THEN
            RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Reserved consultation entitlement is missing';
        END IF;
    END IF;
    IF NEW.status = 'cancelled' THEN
        UPDATE public.appointment_slots SET is_available = true WHERE id = NEW.slot_id;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER appointments_validate_status_transition
BEFORE UPDATE OF status ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.enforce_appointment_status_transition();
CREATE TRIGGER appointments_apply_status_effects
AFTER UPDATE OF status ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.apply_appointment_status_effects();

CREATE FUNCTION public.admin_update_appointment_status(p_admin_id uuid, p_appointment_id uuid, p_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM public.require_active_admin(p_admin_id);
    IF p_status NOT IN ('confirmed', 'completed', 'cancelled') THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid appointment status';
    END IF;
    UPDATE public.appointments SET status = p_status WHERE id = p_appointment_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Appointment not found';
    END IF;
END;
$$;

-- Functions are not exposed as an authorization boundary by default. A future
-- deployment migration must grant only the required functions to the backend DB role.
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.allocate_introductory_entitlement() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.register_customer(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.require_active_admin(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.require_active_customer(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.request_consultation_appointment(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_create_appointment_slot(uuid, timestamptz, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_delete_appointment_slot(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_update_customer_status(uuid, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enforce_appointment_status_transition() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.apply_appointment_status_effects() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_update_appointment_status(uuid, uuid, text) FROM PUBLIC;
REVOKE ALL ON TABLE public.users FROM PUBLIC;
REVOKE ALL ON TABLE public.appointment_slots FROM PUBLIC;
REVOKE ALL ON TABLE public.appointments FROM PUBLIC;
REVOKE ALL ON TABLE public.consultation_entitlements FROM PUBLIC;

COMMIT;
RESET ROLE;