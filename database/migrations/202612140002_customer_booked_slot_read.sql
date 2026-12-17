-- Let active customers read the times for their own appointments after a slot is booked.
-- This is scoped to the authenticated customer's appointment rows; it does not expose other customers' bookings.
create policy "customers read times for their own appointments"
  on public.appointment_slots for select to authenticated
  using (
    (select public.is_active_customer())
    and exists (
      select 1
      from public.appointments
      where appointments.slot_id = appointment_slots.id
        and appointments.customer_id = (select auth.uid())
    )
  );
