-- The phones and computers that get a notification when somebody's alert goes off.
-- Safe to run before the matching code is live, and safe to run twice.
--
-- A device's address is private: whoever held it together with our sending key could make that phone
-- ring. So nobody reads it back, not even the person it belongs to. They see a name and a date, and
-- only our own job (service role) reads the rest.
create table if not exists public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  -- Worked out by our server from the browser, such as "Chrome on Android".
  name text not null,
  -- Where the browser's maker takes messages for this device, and the two keys that seal them.
  endpoint text not null unique,
  p256dh text not null,
  auth text not null
);
create index if not exists push_devices_user on public.push_devices (user_id);

-- Which services an address may belong to is checked in lib/push/address.ts, before every message.
alter table public.push_devices drop constraint if exists push_devices_size;
alter table public.push_devices add constraint push_devices_size check (
  char_length(name) between 1 and 60
  and endpoint ~ '^https://' and char_length(endpoint) between 20 and 1000
  and p256dh ~ '^[A-Za-z0-9_-]{87}$' and auth ~ '^[A-Za-z0-9_-]{22}$'
);

alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon, authenticated;
grant select (id, user_id, created_at, name) on public.push_devices to authenticated;
grant insert (user_id, name, endpoint, p256dh, auth) on public.push_devices to authenticated;
grant delete on public.push_devices to authenticated;
-- The job that sends reads the addresses and drops the dead ones. Said out loud because Supabase is
-- ending the habit of giving every new table to this role by itself.
grant select, delete on public.push_devices to service_role;

drop policy if exists "push_devices_select_own" on public.push_devices;
drop policy if exists "push_devices_insert_own" on public.push_devices;
drop policy if exists "push_devices_delete_own" on public.push_devices;
drop policy if exists "second_step" on public.push_devices;
create policy "push_devices_select_own" on public.push_devices for select to authenticated using ((select auth.uid()) = user_id);
create policy "push_devices_insert_own" on public.push_devices for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "push_devices_delete_own" on public.push_devices for delete to authenticated using ((select auth.uid()) = user_id);
create policy "second_step" on public.push_devices as restrictive for all to authenticated using ((select public.second_step_done())) with check ((select public.second_step_done()));

-- 10 is MAX_DEVICES in lib/push/address.ts; scripts/check-database-rules.mts compares them.
create or replace function public.take_push_device() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Holds the person's row, so two adds at the same moment are counted one after the other.
  perform 1 from public.profiles p where p.user_id = new.user_id for update;
  -- A browser belongs to whoever turned it on last. Without this, a shared phone would go on showing
  -- the alerts of the person before. If the insert is refused, this is undone with it.
  delete from public.push_devices d where d.endpoint = new.endpoint;
  if (select count(*) from public.push_devices d where d.user_id = new.user_id) >= 10 then
    raise exception 'limit reached' using hint = 'device_limit';
  end if;
  return new;
end;
$$;
revoke execute on function public.take_push_device() from public, anon, authenticated;
drop trigger if exists push_devices_take on public.push_devices;
create trigger push_devices_take before insert on public.push_devices for each row execute function public.take_push_device();
