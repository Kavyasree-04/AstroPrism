-- Database regression tests for admin_update_appointment_status.
-- Run against a local Supabase database after applying migrations:
--   supabase test db
begin;

create extension if not exists pgtap with schema extensions;
select extensions.plan(34);

create temporary table transition_cases (
  case_name text primary key,
  appointment_id uuid not null,
  slot_id uuid not null,
  customer_id uuid not null,
  starting_status text not null,
  target_status text not null,
  should_succeed boolean not null
) on commit drop;

insert into transition_cases values
  ('pending to confirmed', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'pending', 'confirmed', true),
  ('pending to cancelled', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'pending', 'cancelled', true),
  ('confirmed to completed', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'confirmed', 'completed', true),
  ('confirmed to cancelled', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'confirmed', 'cancelled', true),
  ('pending to completed', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'pending', 'completed', false),
  ('confirmed to confirmed', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'confirmed', 'confirmed', false),
  ('completed to confirmed', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'completed', 'confirmed', false),
  ('completed to completed', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'completed', 'completed', false),
  ('completed to cancelled', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'completed', 'cancelled', false),
  ('cancelled to confirmed', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'cancelled', 'confirmed', false),
  ('cancelled to completed', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'cancelled', 'completed', false),
  ('cancelled to cancelled', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'cancelled', 'cancelled', false);

insert into auth.users (id, email, raw_user_meta_data)
select 'a4cf6177-d674-48ee-a7e2-6e64d82534db'::uuid,
       'appointment-transition-admin@example.invalid',
       '{"full_name":"Transition Test Admin"}'::jsonb
union all
select customer_id,
       'transition-' || replace(case_name, ' ', '-') || '@example.invalid',
       '{"full_name":"Transition Test Customer"}'::jsonb
from transition_cases;

update public.profiles
set role = 'admin'
where id = 'a4cf6177-d674-48ee-a7e2-6e64d82534db';

select set_config(
  'request.jwt.claim.sub',
  'a4cf6177-d674-48ee-a7e2-6e64d82534db',
  true
);

insert into public.appointment_slots (id, starts_at, ends_at, is_available, created_by)
select slot_id,
       now() + (row_number() over (order by case_name) * interval '1 day'),
       now() + (row_number() over (order by case_name) * interval '1 day') + interval '30 minutes',
       false,
       'a4cf6177-d674-48ee-a7e2-6e64d82534db'
from transition_cases;

insert into public.appointments (id, customer_id, slot_id, status)
select appointment_id, customer_id, slot_id, starting_status
from transition_cases;

update public.consultation_entitlements entitlements
set status = 'reserved', appointment_id = cases.appointment_id
from transition_cases cases
where entitlements.customer_id = cases.customer_id;

do $$
declare
  test_case record;
  outcome text;
begin
  for test_case in select * from transition_cases order by case_name loop
    if test_case.should_succeed then
      begin
        perform public.admin_update_appointment_status(test_case.appointment_id, test_case.target_status);
        perform extensions.ok(true, test_case.case_name || ' is accepted');
      exception when others then
        perform extensions.ok(false, test_case.case_name || ' is accepted: ' || sqlerrm);
      end;
    else
      begin
        perform public.admin_update_appointment_status(test_case.appointment_id, test_case.target_status);
        perform extensions.ok(false, test_case.case_name || ' is rejected');
      exception when others then
        perform extensions.is(sqlstate, 'P0001', test_case.case_name || ' is rejected');
      end;
    end if;

    select status into outcome
    from public.appointments where id = test_case.appointment_id;
    perform extensions.is(
      outcome,
      case when test_case.should_succeed then test_case.target_status else test_case.starting_status end,
      test_case.case_name || ' leaves the expected appointment state'
    );

    if not test_case.should_succeed then
      perform extensions.ok(
        exists (
          select 1 from public.consultation_entitlements
          where appointment_id = test_case.appointment_id and status = 'reserved'
        ) and exists (
          select 1 from public.appointment_slots
          where id = test_case.slot_id and is_available = false
        ),
        test_case.case_name || ' does not modify entitlement or availability'
      );
    end if;
  end loop;
end;
$$;

select extensions.ok(
  exists (
    select 1 from public.consultation_entitlements entitlements
    join transition_cases cases on cases.appointment_id = entitlements.appointment_id
    where cases.case_name = 'confirmed to completed' and entitlements.status = 'redeemed'
  ),
  'completion redeems the reserved introductory entitlement'
);
select extensions.ok(
  not exists (
    select 1 from transition_cases cases
    join public.consultation_entitlements entitlements on entitlements.customer_id = cases.customer_id
    join public.appointment_slots slots on slots.id = cases.slot_id
    where cases.should_succeed and cases.target_status = 'cancelled'
      and (entitlements.status <> 'available' or entitlements.appointment_id is not null or not slots.is_available)
  ),
  'cancellation restores each reserved entitlement and reopens its slot'
);
select * from extensions.finish();
rollback;
