-- Customer account records, one free consultation entitlement, appointment slots,
-- and RLS-protected appointment workflows for AstroPrism.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null check (char_length(full_name) between 2 and 80),
  role text not null default 'customer' check (role in ('customer', 'admin')),
  account_status text not null default 'active' check (account_status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.consultation_entitlements (
  customer_id uuid primary key references public.profiles (id) on delete cascade,
  entitlement_type text not null default 'introductory_consultation'
    check (entitlement_type = 'introductory_consultation'),
  status text not null default 'available'
    check (status in ('available', 'reserved', 'redeemed')),
  appointment_id uuid unique,
  allocated_at timestamptz not null default now()
);

create table public.appointment_slots (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_available boolean not null default true,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (starts_at)
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  slot_id uuid not null references public.appointment_slots (id),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index appointments_one_active_request_per_slot
  on public.appointments (slot_id)
  where status <> 'cancelled';
create index appointments_customer_created_idx
  on public.appointments (customer_id, created_at desc);
alter table public.consultation_entitlements
  add constraint consultation_entitlements_appointment_fk
  foreign key (appointment_id) references public.appointments (id) on delete set null;

create function public.prevent_overlapping_appointment_slots()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Serialize slot inserts so two admins cannot create overlapping times at once.
  perform pg_advisory_xact_lock(20503, 4109);
  if exists (
    select 1 from public.appointment_slots existing
    where existing.starts_at < new.ends_at
      and existing.ends_at > new.starts_at
  ) then
    raise exception 'Appointment time overlaps an existing slot';
  end if;
  return new;
end;
$$;

create trigger appointment_slots_prevent_overlap
before insert on public.appointment_slots
for each row execute function public.prevent_overlapping_appointment_slots();

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger appointments_set_updated_at
before update on public.appointments
for each row execute function public.set_updated_at();

-- This trigger runs inside the auth.users insert transaction. The primary key
-- on consultation_entitlements guarantees at most one introductory entitlement.
create function public.handle_new_customer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer_name text;
begin
  customer_name := nullif(btrim(new.raw_user_meta_data ->> 'full_name'), '');
  if customer_name is null then
    customer_name := 'Customer';
  end if;

  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), customer_name)
  on conflict (id) do nothing;

  insert into public.consultation_entitlements (customer_id)
  values (new.id)
  on conflict (customer_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created_astroprism
after insert on auth.users
for each row execute function public.handle_new_customer();

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create function public.is_active_customer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'customer' and account_status = 'active'
  );
$$;

create function public.request_consultation_appointment(p_slot_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid := auth.uid();
  selected_slot public.appointment_slots%rowtype;
  entitlement_status text;
  new_appointment_id uuid;
begin
  if v_customer_id is null or not public.is_active_customer() then
    raise exception 'Active customer account required';
  end if;

  select * into selected_slot
  from public.appointment_slots
  where id = p_slot_id and is_available = true
  for update;

  if not found or selected_slot.starts_at <= now() then
    raise exception 'This appointment time is no longer available';
  end if;

  select status into entitlement_status
  from public.consultation_entitlements
  where consultation_entitlements.customer_id = v_customer_id
  for update;

  if entitlement_status is distinct from 'available' then
    raise exception 'No unused introductory consultation is available';
  end if;

  insert into public.appointments (customer_id, slot_id)
  values (v_customer_id, p_slot_id)
  returning id into new_appointment_id;

  update public.appointment_slots
  set is_available = false
  where id = p_slot_id;

  update public.consultation_entitlements
  set status = 'reserved', appointment_id = new_appointment_id
  where consultation_entitlements.customer_id = v_customer_id;

  return new_appointment_id;
end;
$$;

create function public.admin_update_customer_status(
  p_customer_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_status not in ('active', 'suspended') then
    raise exception 'Unsupported customer account status';
  end if;
  if p_customer_id = auth.uid() then
    raise exception 'Administrators cannot suspend their own account';
  end if;

  update public.profiles
  set account_status = p_status
  where id = p_customer_id and role = 'customer';
  if not found then
    raise exception 'Customer account not found';
  end if;
end;
$$;

create function public.admin_update_appointment_status(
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
  if p_status not in ('confirmed', 'completed', 'cancelled') then
    raise exception 'Unsupported appointment status';
  end if;

  select * into current_appointment
  from public.appointments
  where id = p_appointment_id
  for update;
  if not found then
    raise exception 'Appointment not found';
  end if;
  if current_appointment.status in ('completed', 'cancelled') then
    raise exception 'This appointment is already final';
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

alter table public.profiles enable row level security;
alter table public.consultation_entitlements enable row level security;
alter table public.appointment_slots enable row level security;
alter table public.appointments enable row level security;

create policy "customers read own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "admins read customer profiles"
  on public.profiles for select to authenticated
  using ((select public.is_admin()));
create policy "customers update own name"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) and role = 'customer' and account_status = 'active')
  with check (id = (select auth.uid()) and role = 'customer' and account_status = 'active');

create policy "customers read own consultation entitlement"
  on public.consultation_entitlements for select to authenticated
  using (customer_id = (select auth.uid()) and (select public.is_active_customer()));
create policy "admins read consultation entitlements"
  on public.consultation_entitlements for select to authenticated
  using ((select public.is_admin()));

create policy "authenticated users read available appointment slots"
  on public.appointment_slots for select to authenticated
  using ((is_available = true and starts_at > now() and (select public.is_active_customer())) or (select public.is_admin()));
create policy "admins create appointment slots"
  on public.appointment_slots for insert to authenticated
  with check ((select public.is_admin()) and created_by = (select auth.uid()));
create policy "admins update appointment slots"
  on public.appointment_slots for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy "admins delete unused appointment slots"
  on public.appointment_slots for delete to authenticated
  using ((select public.is_admin()));

create policy "customers and admins read permitted appointments"
  on public.appointments for select to authenticated
  using ((customer_id = (select auth.uid()) and (select public.is_active_customer())) or (select public.is_admin()));

revoke all on public.profiles, public.consultation_entitlements,
  public.appointment_slots, public.appointments from public, anon, authenticated;
grant select on public.profiles, public.consultation_entitlements,
  public.appointment_slots, public.appointments to authenticated;
grant update (is_available) on public.appointment_slots to authenticated;
grant insert (starts_at, ends_at, is_available, created_by)
  on public.appointment_slots to authenticated;
grant delete on public.appointment_slots to authenticated;
grant update (full_name) on public.profiles to authenticated;

revoke all on function public.set_updated_at() from public;
revoke all on function public.prevent_overlapping_appointment_slots() from public;
revoke all on function public.handle_new_customer() from public;
revoke all on function public.is_admin() from public;
revoke all on function public.is_active_customer() from public;
revoke all on function public.request_consultation_appointment(uuid) from public;
revoke all on function public.admin_update_appointment_status(uuid, text) from public;
revoke all on function public.admin_update_customer_status(uuid, text) from public;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_active_customer() to authenticated;
grant execute on function public.request_consultation_appointment(uuid) to authenticated;
grant execute on function public.admin_update_appointment_status(uuid, text) to authenticated;
grant execute on function public.admin_update_customer_status(uuid, text) to authenticated;
