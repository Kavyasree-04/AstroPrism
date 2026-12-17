-- Run only in a fresh, disposable database after the standalone baseline and
-- 202612160002_customer_cancel_appointment.sql have been applied.
-- Creates disposable fixture accounts, appointments, and slots. Never run on Neon.

SET ROLE astroprism_schema_owner;

DO $$
BEGIN
    IF NOT pg_catalog.has_function_privilege(
        'astroprism_runtime',
        'public.customer_cancel_appointment(uuid,uuid)',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'runtime role cannot execute customer cancellation function';
    END IF;
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_proc AS p
        JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
        CROSS JOIN LATERAL pg_catalog.aclexplode(
            COALESCE(p.proacl, pg_catalog.acldefault('f', p.proowner))
        ) AS acl
        WHERE n.nspname = 'public'
          AND p.oid = 'public.customer_cancel_appointment(uuid,uuid)'::regprocedure
          AND acl.grantee = 0
          AND acl.privilege_type = 'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'PUBLIC can execute customer cancellation function';
    END IF;
END;
$$;

INSERT INTO public.users (id, email, password_hash, full_name, role, account_status)
VALUES ('00000000-0000-4000-8000-000000000001', 'cancel-admin@example.invalid', 'test-hash', 'Test Admin', 'admin', 'active');

DO $$
DECLARE
    v_customer_id uuid;
    v_other_customer_id uuid;
    v_slot_id uuid;
    v_appointment_id uuid;
    v_returned_id uuid;
    v_rejected boolean;
BEGIN
    v_customer_id := public.register_customer('cancel-customer@example.invalid', 'test-hash', 'Cancel Customer');
    v_other_customer_id := public.register_customer('other-customer@example.invalid', 'test-hash', 'Other Customer');
    v_slot_id := public.admin_create_appointment_slot(
        '00000000-0000-4000-8000-000000000001', '2099-03-01 10:00:00+00', 30
    );

    -- A different customer cannot cancel this appointment. The exception
    -- leaves appointment, entitlement, and slot unchanged.
    v_appointment_id := public.request_consultation_appointment(v_customer_id, v_slot_id);
    v_rejected := false;
    BEGIN
        PERFORM public.customer_cancel_appointment(v_other_customer_id, v_appointment_id);
    EXCEPTION WHEN insufficient_privilege THEN v_rejected := true;
    END;
    IF NOT v_rejected THEN RAISE EXCEPTION 'cross-customer cancellation was accepted'; END IF;
    IF (SELECT status FROM public.appointments WHERE id = v_appointment_id) <> 'pending'
       OR (SELECT status FROM public.consultation_entitlements WHERE customer_id = v_customer_id) <> 'reserved'
       OR (SELECT is_available FROM public.appointment_slots WHERE id = v_slot_id) THEN
        RAISE EXCEPTION 'unauthorized cancellation changed booking state';
    END IF;

    -- Successful cancellation invokes the existing transition trigger, which
    -- restores entitlement and frees the slot in the same transaction.
    v_returned_id := public.customer_cancel_appointment(v_customer_id, v_appointment_id);
    IF v_returned_id <> v_appointment_id THEN RAISE EXCEPTION 'cancellation returned the wrong appointment'; END IF;
    IF (SELECT status FROM public.appointments WHERE id = v_appointment_id) <> 'cancelled'
       OR NOT EXISTS (SELECT 1 FROM public.consultation_entitlements
                      WHERE customer_id = v_customer_id AND status = 'available' AND appointment_id IS NULL)
       OR NOT (SELECT is_available FROM public.appointment_slots WHERE id = v_slot_id) THEN
        RAISE EXCEPTION 'cancellation did not restore entitlement and slot';
    END IF;

    -- A repeat is rejected and cannot restore/alter state a second time.
    v_rejected := false;
    BEGIN
        PERFORM public.customer_cancel_appointment(v_customer_id, v_appointment_id);
    EXCEPTION WHEN check_violation THEN v_rejected := true;
    END;
    IF NOT v_rejected THEN RAISE EXCEPTION 'repeated cancellation was accepted'; END IF;
    IF (SELECT count(*) FROM public.consultation_entitlements
        WHERE customer_id = v_customer_id AND status = 'available' AND appointment_id IS NULL) <> 1
       OR NOT (SELECT is_available FROM public.appointment_slots WHERE id = v_slot_id) THEN
        RAISE EXCEPTION 'repeated cancellation changed restored state';
    END IF;

    -- Confirmed appointments are also customer-cancellable.
    v_appointment_id := public.request_consultation_appointment(v_customer_id, v_slot_id);
    PERFORM public.admin_update_appointment_status(
        '00000000-0000-4000-8000-000000000001', v_appointment_id, 'confirmed'
    );
    PERFORM public.customer_cancel_appointment(v_customer_id, v_appointment_id);
    IF (SELECT status FROM public.appointments WHERE id = v_appointment_id) <> 'cancelled'
       OR (SELECT status FROM public.consultation_entitlements WHERE customer_id = v_customer_id) <> 'available'
       OR NOT (SELECT is_available FROM public.appointment_slots WHERE id = v_slot_id) THEN
        RAISE EXCEPTION 'confirmed appointment cancellation did not restore state';
    END IF;

    -- Completed appointments are not eligible and retain redeemed entitlement.
    v_appointment_id := public.request_consultation_appointment(v_customer_id, v_slot_id);
    PERFORM public.admin_update_appointment_status(
        '00000000-0000-4000-8000-000000000001', v_appointment_id, 'confirmed'
    );
    PERFORM public.admin_update_appointment_status(
        '00000000-0000-4000-8000-000000000001', v_appointment_id, 'completed'
    );
    v_rejected := false;
    BEGIN
        PERFORM public.customer_cancel_appointment(v_customer_id, v_appointment_id);
    EXCEPTION WHEN check_violation THEN v_rejected := true;
    END;
    IF NOT v_rejected THEN RAISE EXCEPTION 'completed appointment was cancellable'; END IF;
    IF (SELECT status FROM public.appointments WHERE id = v_appointment_id) <> 'completed'
       OR (SELECT status FROM public.consultation_entitlements WHERE customer_id = v_customer_id) <> 'redeemed'
       OR (SELECT is_available FROM public.appointment_slots WHERE id = v_slot_id) THEN
        RAISE EXCEPTION 'rejected completed cancellation changed state';
    END IF;

    RAISE NOTICE 'PASS: ownership, pending/confirmed cancellation, repeat rejection, entitlement restoration, slot release, and completed rejection';
END;
$$;

RESET ROLE;
