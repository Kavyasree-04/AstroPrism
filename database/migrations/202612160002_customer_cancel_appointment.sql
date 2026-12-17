-- Customer-authorized cancellation, incremental to the standalone baseline.
-- Apply only after the standalone baseline and as astroprism_schema_owner.

SET ROLE astroprism_schema_owner;
BEGIN;

CREATE FUNCTION public.customer_cancel_appointment(
    p_customer_id uuid,
    p_appointment_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_status text;
BEGIN
    -- The caller supplies this only from its verified JWT subject. This also
    -- locks the active customer row against a concurrent suspension.
    PERFORM public.require_active_customer(p_customer_id);

    -- Lock and scope the appointment by both ID and owner. Missing and
    -- foreign appointments return the same authorization failure.
    SELECT a.status INTO v_status
    FROM public.appointments AS a
    WHERE a.id = p_appointment_id
      AND a.customer_id = p_customer_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = '42501',
            MESSAGE = 'Appointment not found or not owned by customer';
    END IF;

    IF v_status NOT IN ('pending', 'confirmed') THEN
        RAISE EXCEPTION USING
            ERRCODE = '23514',
            MESSAGE = 'Only pending or confirmed appointments can be cancelled';
    END IF;

    UPDATE public.appointments
    SET status = 'cancelled'
    WHERE id = p_appointment_id
      AND customer_id = p_customer_id
      AND status = v_status;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = '23514',
            MESSAGE = 'Appointment status changed before cancellation';
    END IF;

    -- The existing AFTER UPDATE trigger changes exactly the linked reserved
    -- entitlement to available and releases this appointment's slot. If the
    -- entitlement invariant is broken, that trigger raises and rolls back this
    -- entire function call.
    RETURN p_appointment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.customer_cancel_appointment(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_cancel_appointment(uuid, uuid) TO astroprism_runtime;

COMMIT;
RESET ROLE;
