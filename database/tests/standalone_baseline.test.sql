-- Run only in a fresh, disposable PostgreSQL database. First create
-- astroprism_schema_owner as NOLOGIN, grant it USAGE/CREATE on public, SET ROLE
-- to it, apply the standalone baseline, then RESET ROLE before running this
-- script. This script creates a separate runtime test role and fixture users.
-- Never run it against Neon or a database with existing data.

DO $$
DECLARE
    v_count integer;
BEGIN
    SELECT count(*) INTO v_count
    FROM pg_catalog.pg_proc AS p
    JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
    JOIN pg_catalog.pg_roles AS r ON r.rolname = pg_catalog.pg_get_userbyid(p.proowner)
    WHERE n.nspname = 'public' AND p.prosecdef
      AND r.rolname = 'astroprism_schema_owner' AND NOT r.rolsuper
      AND p.proconfig @> ARRAY['search_path=""'];
    IF v_count <> 6 THEN
        RAISE EXCEPTION 'expected six safely-owned SECURITY DEFINER functions, got %', v_count;
    END IF;
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_proc AS p
        JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
        CROSS JOIN LATERAL pg_catalog.aclexplode(
            COALESCE(p.proacl, pg_catalog.acldefault('f', p.proowner))
        ) AS acl
        WHERE n.nspname = 'public' AND p.prosecdef
          AND acl.grantee = 0 AND acl.privilege_type = 'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'a SECURITY DEFINER function remains executable by PUBLIC';
    END IF;
    RAISE NOTICE 'PASS: SECURITY DEFINER ownership, search_path, and PUBLIC execute revokes';
END;
$$;

CREATE ROLE astroprism_test_runtime NOLOGIN;
GRANT USAGE ON SCHEMA public TO astroprism_test_runtime;
GRANT SELECT ON public.users, public.appointment_slots, public.appointments,
    public.consultation_entitlements TO astroprism_test_runtime;
GRANT EXECUTE ON FUNCTION public.register_customer(text, text, text),
    public.request_consultation_appointment(uuid, uuid),
    public.admin_create_appointment_slot(uuid, timestamptz, integer),
    public.admin_delete_appointment_slot(uuid, uuid),
    public.admin_update_customer_status(uuid, uuid, text),
    public.admin_update_appointment_status(uuid, uuid, text)
    TO astroprism_test_runtime;

INSERT INTO public.users (id, email, password_hash, full_name, role, account_status)
VALUES ('00000000-0000-4000-8000-000000000001', 'test-admin@example.invalid', 'test-hash', 'Test Admin', 'admin', 'active');

DO $$
DECLARE
    v_customer_id uuid;
    v_customer2_id uuid;
    v_slot_id uuid;
    v_second_slot_id uuid;
    v_appointment_id uuid;
    v_other_appointment_id uuid;
    v_rejected boolean;
BEGIN
    -- Public signup creates customers only; entitlement is allocated by trigger.
    v_customer_id := public.register_customer('customer1@example.invalid', 'test-bcrypt-hash', 'Customer One');
    v_customer2_id := public.register_customer('customer2@example.invalid', 'test-bcrypt-hash', 'Customer Two');
    IF (SELECT role FROM public.users WHERE id = v_customer_id) <> 'customer' THEN
        RAISE EXCEPTION 'registration did not create a customer';
    END IF;
    IF (SELECT count(*) FROM public.consultation_entitlements WHERE customer_id IN (v_customer_id, v_customer2_id)) <> 2 THEN
        RAISE EXCEPTION 'registration did not allocate one entitlement per customer';
    END IF;
    IF (SELECT pg_catalog.pg_get_function_arguments('public.register_customer(text,text,text)'::regprocedure))
       <> 'p_email text, p_password_hash text, p_full_name text' THEN
        RAISE EXCEPTION 'signup function unexpectedly accepts a role argument';
    END IF;

    -- Admin provisions a 30-minute and a 60-minute slot.
    v_slot_id := public.admin_create_appointment_slot(
        '00000000-0000-4000-8000-000000000001', '2099-01-01 10:00:00+00', 30
    );
    v_second_slot_id := public.admin_create_appointment_slot(
        '00000000-0000-4000-8000-000000000001', '2099-01-01 11:00:00+00', 60
    );

    -- Overlap and unsupported duration are rejected without adding slots.
    v_rejected := false;
    BEGIN
        PERFORM public.admin_create_appointment_slot(
            '00000000-0000-4000-8000-000000000001', '2099-01-01 10:15:00+00', 30
        );
    EXCEPTION WHEN exclusion_violation THEN v_rejected := true;
    END;
    IF NOT v_rejected THEN RAISE EXCEPTION 'overlapping slot was accepted'; END IF;

    v_rejected := false;
    BEGIN
        PERFORM public.admin_create_appointment_slot(
            '00000000-0000-4000-8000-000000000001', '2099-01-01 13:00:00+00', 45
        );
    EXCEPTION WHEN invalid_parameter_value THEN v_rejected := true;
    END;
    IF NOT v_rejected THEN RAISE EXCEPTION 'unsupported slot duration was accepted'; END IF;

    -- Booking reserves the slot and entitlement in the same transaction.
    v_appointment_id := public.request_consultation_appointment(v_customer_id, v_slot_id);
    IF (SELECT is_available FROM public.appointment_slots WHERE id = v_slot_id) THEN
        RAISE EXCEPTION 'booking did not reserve the slot';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.consultation_entitlements
                   WHERE customer_id = v_customer_id AND status = 'reserved'
                     AND appointment_id = v_appointment_id) THEN
        RAISE EXCEPTION 'booking did not reserve the entitlement';
    END IF;

    -- Booking a slot already occupied by another customer fails and leaves
    -- the second customer's entitlement available.
    v_rejected := false;
    BEGIN
        PERFORM public.request_consultation_appointment(v_customer2_id, v_slot_id);
    EXCEPTION WHEN SQLSTATE 'P0001' THEN v_rejected := true;
    END;
    IF NOT v_rejected THEN RAISE EXCEPTION 'occupied slot booking was accepted'; END IF;
    IF (SELECT status FROM public.consultation_entitlements WHERE customer_id = v_customer2_id) <> 'available' THEN
        RAISE EXCEPTION 'failed booking changed the second entitlement';
    END IF;

    -- Direct duplicate active booking is rejected by Option A's unique index.
    v_rejected := false;
    BEGIN
        INSERT INTO public.appointments (customer_id, slot_id, status)
        VALUES (v_customer_id, v_second_slot_id, 'pending');
    EXCEPTION WHEN unique_violation THEN v_rejected := true;
    END;
    IF NOT v_rejected THEN RAISE EXCEPTION 'customer received a second active appointment'; END IF;

    -- An entitlement cannot point at another customer's appointment.
    v_rejected := false;
    SET CONSTRAINTS consultation_entitlements_appointment_fk IMMEDIATE;
    BEGIN
        INSERT INTO public.appointments (customer_id, slot_id, status)
        VALUES (v_customer2_id, v_second_slot_id, 'cancelled')
        RETURNING id INTO v_other_appointment_id;
        UPDATE public.consultation_entitlements
        SET status = 'reserved', appointment_id = v_other_appointment_id
        WHERE customer_id = v_customer_id;
    EXCEPTION WHEN foreign_key_violation THEN v_rejected := true;
    END;
    IF NOT v_rejected THEN RAISE EXCEPTION 'cross-customer entitlement link was accepted'; END IF;

    -- Invalid transition rolls back and leaves appointment plus entitlement intact.
    v_rejected := false;
    BEGIN
        PERFORM public.admin_update_appointment_status(
            '00000000-0000-4000-8000-000000000001', v_appointment_id, 'completed'
        );
    EXCEPTION WHEN check_violation THEN v_rejected := true;
    END;
    IF NOT v_rejected THEN RAISE EXCEPTION 'pending appointment completed directly'; END IF;
    IF (SELECT status FROM public.appointments WHERE id = v_appointment_id) <> 'pending'
       OR (SELECT status FROM public.consultation_entitlements WHERE customer_id = v_customer_id) <> 'reserved' THEN
        RAISE EXCEPTION 'failed status update left partial changes';
    END IF;

    -- Cancellation restores both resources; the same customer can rebook.
    PERFORM public.admin_update_appointment_status(
        '00000000-0000-4000-8000-000000000001', v_appointment_id, 'cancelled'
    );
    IF NOT (SELECT is_available FROM public.appointment_slots WHERE id = v_slot_id)
       OR NOT EXISTS (SELECT 1 FROM public.consultation_entitlements
                      WHERE customer_id = v_customer_id AND status = 'available' AND appointment_id IS NULL) THEN
        RAISE EXCEPTION 'cancellation did not restore slot and entitlement';
    END IF;
    v_appointment_id := public.request_consultation_appointment(v_customer_id, v_slot_id);
    PERFORM public.admin_update_appointment_status(
        '00000000-0000-4000-8000-000000000001', v_appointment_id, 'confirmed'
    );
    PERFORM public.admin_update_appointment_status(
        '00000000-0000-4000-8000-000000000001', v_appointment_id, 'completed'
    );
    IF (SELECT status FROM public.consultation_entitlements WHERE customer_id = v_customer_id) <> 'redeemed'
       OR (SELECT appointment_id FROM public.consultation_entitlements WHERE customer_id = v_customer_id) <> v_appointment_id THEN
        RAISE EXCEPTION 'completion did not redeem the entitlement';
    END IF;
    RAISE NOTICE 'PASS: registration, entitlement allocation, slot rules, booking, rollback, cancellation, completion, ownership, and transitions';
END;
$$;

-- Inject a test-only failure after the booking function has made its slot and
-- appointment writes. The failing statement must roll all of them back.
CREATE FUNCTION public.test_fail_entitlement_reservation()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
    IF NEW.status = 'reserved' THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'injected rollback test failure';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER test_fail_entitlement_reservation
AFTER UPDATE ON public.consultation_entitlements
FOR EACH ROW EXECUTE FUNCTION public.test_fail_entitlement_reservation();

DO $$
DECLARE
    v_customer_id uuid;
    v_slot_id uuid;
    v_rejected boolean := false;
BEGIN
    SELECT id INTO v_customer_id FROM public.users WHERE email = 'customer2@example.invalid';
    SELECT id INTO v_slot_id FROM public.appointment_slots WHERE starts_at = '2099-01-01 11:00:00+00';
    BEGIN
        PERFORM public.request_consultation_appointment(v_customer_id, v_slot_id);
    EXCEPTION WHEN SQLSTATE 'P0001' THEN v_rejected := true;
    END;
    IF NOT v_rejected THEN RAISE EXCEPTION 'injected booking failure did not occur'; END IF;
    IF NOT (SELECT is_available FROM public.appointment_slots WHERE id = v_slot_id)
       OR (SELECT status FROM public.consultation_entitlements WHERE customer_id = v_customer_id) <> 'available'
       OR EXISTS (SELECT 1 FROM public.appointments WHERE customer_id = v_customer_id) THEN
        RAISE EXCEPTION 'booking failure did not roll back all partial writes';
    END IF;
    RAISE NOTICE 'PASS: injected booking failure rolled back appointment, slot, and entitlement';
END;
$$;
DROP TRIGGER test_fail_entitlement_reservation ON public.consultation_entitlements;
DROP FUNCTION public.test_fail_entitlement_reservation();

SELECT public.admin_update_customer_status(
    '00000000-0000-4000-8000-000000000001',
    (SELECT id FROM public.users WHERE email = 'customer2@example.invalid'),
    'suspended'
);

-- Execute the following privilege/suspension checks as the restricted API role.
SET ROLE astroprism_test_runtime;
DO $$
DECLARE
    v_customer_id uuid;
    v_other_customer_id uuid;
    v_rejected boolean;
BEGIN
    SELECT id INTO v_customer_id FROM public.users WHERE email = 'customer2@example.invalid';
    SELECT id INTO v_other_customer_id FROM public.users WHERE email = 'customer1@example.invalid';
    IF pg_catalog.has_table_privilege(current_user, 'public.users', 'INSERT')
       OR pg_catalog.has_table_privilege(current_user, 'public.appointments', 'UPDATE') THEN
        RAISE EXCEPTION 'runtime role has direct write privileges';
    END IF;

    v_rejected := false;
    BEGIN
        PERFORM public.admin_create_appointment_slot(v_customer_id, '2099-01-01 14:00:00+00', 30);
    EXCEPTION WHEN insufficient_privilege THEN v_rejected := true;
    END;
    IF NOT v_rejected THEN RAISE EXCEPTION 'customer invoked admin slot operation'; END IF;

    v_rejected := false;
    BEGIN
        EXECUTE 'SELECT public.register_customer($1, $2, $3, $4)'
            USING 'admin-attempt@example.invalid', 'test-hash', 'Admin Attempt', 'admin';
    EXCEPTION WHEN undefined_function THEN v_rejected := true;
    END;
    IF NOT v_rejected THEN RAISE EXCEPTION 'signup accepted a role argument'; END IF;

    v_rejected := false;
    BEGIN
        INSERT INTO public.users (email, password_hash, full_name, role)
        VALUES ('direct-insert@example.invalid', 'x', 'Direct Insert', 'admin');
    EXCEPTION WHEN insufficient_privilege THEN v_rejected := true;
    END;
    IF NOT v_rejected THEN RAISE EXCEPTION 'runtime role inserted an admin directly'; END IF;

    v_rejected := false;
    BEGIN
        PERFORM public.request_consultation_appointment(v_customer_id,
            (SELECT id FROM public.appointment_slots WHERE starts_at = '2099-01-01 11:00:00+00'));
        -- Reached only if suspension was ignored.
    EXCEPTION WHEN SQLSTATE 'P0001' THEN v_rejected := true;
             WHEN insufficient_privilege THEN v_rejected := true;
    END;
    IF NOT v_rejected THEN RAISE EXCEPTION 'suspended customer was allowed to book'; END IF;

    IF (SELECT status FROM public.consultation_entitlements WHERE customer_id = v_customer_id) <> 'available' THEN
        RAISE EXCEPTION 'rejected suspended booking changed entitlement';
    END IF;
    IF EXISTS (SELECT 1 FROM public.appointments WHERE customer_id = v_other_customer_id AND status IN ('pending','confirmed')) THEN
        RAISE EXCEPTION 'unexpected active appointment for other customer';
    END IF;
    RAISE NOTICE 'PASS: runtime role has no direct writes; customer cannot call admin operation; suspended booking is rejected';
END;
$$;
RESET ROLE;

-- Concurrency tests need two independent PostgreSQL sessions. Run them in the
-- disposable server harness; PGlite's single-connection engine cannot perform
-- these races. The unique/exclusion constraints are also checked above for
-- conflicting sequential operations, but that is not a concurrency test.
