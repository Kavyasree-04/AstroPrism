-- Enforce the appointment lifecycle at the database boundary.
-- The row lock serializes concurrent admin updates; rejected transitions raise
-- before appointment, slot, or entitlement records are changed.
create or replace function public.admin_update_appointment_status(
  p_appointment_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_appointment public.appointments%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_status is null or p_status not in ('confirmed', 'completed', 'cancelled') then
    raise exception 'Unsupported appointment status';
  end if;

  select * into current_appointment
  from public.appointments
  where id = p_appointment_id
  for update;
  if not found then
    raise exception 'Appointment not found';
  end if;

  if not (case current_appointment.status
    when 'pending' then p_status in ('confirmed', 'cancelled')
    when 'confirmed' then p_status in ('completed', 'cancelled')
    else false
  end) then
    raise exception 'Invalid appointment status transition: % -> %',
      current_appointment.status, p_status;
  end if;

  update public.appointments set status = p_status where id = p_appointment_id;

  if p_status = 'completed' then
    update public.consultation_entitlements
    set status = 'redeemed'
    where appointment_id = p_appointment_id and status = 'reserved';
  elsif p_status = 'cancelled' then
    update public.appointment_slots
    set is_available = true
    where id = current_appointment.slot_id;
    update public.consultation_entitlements
    set status = 'available', appointment_id = null
    where appointment_id = p_appointment_id and status = 'reserved';
  end if;
end;
$$;
