-- Who can reach which row, tightened. Safe to run before the matching code is live, and safe to run twice.
--
-- What the app relies on after this:
--   * Signed-in people read, add, change and delete their own rows and nobody else's.
--   * The plan and billing columns are written by the payment webhook only (service role).
--   * With two-step login on, a session that has not given its code reaches nothing.
--   * Plan limits hold however a row is added, not only through our own pages.

-- ---------------------------------------------------------------------------
-- New accounts get a profile
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Two-step login, checked by the database too
-- ---------------------------------------------------------------------------
create or replace function public.second_step_done() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified');
$$;
revoke execute on function public.second_step_done() from public, anon;
grant execute on function public.second_step_done() to authenticated;

-- ---------------------------------------------------------------------------
-- What each role may do at all. The policies below then decide which rows.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  -- Tables that belong to one person. Visitors have no business in any of them.
  foreach t in array array[
    'profiles', 'watchlist_items', 'alerts', 'alert_history', 'alert_notifications', 'portfolio_imports',
    'portfolio_diagnostics', 'agent_threads', 'agent_messages', 'agent_actions', 'newsletter_subscribers'
  ] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    if t <> 'newsletter_subscribers' then
      execute format('grant select on public.%I to authenticated', t);
      execute format('drop policy if exists "second_step" on public.%I', t);
      execute format('create policy "second_step" on public.%I as restrictive for all to authenticated using ((select public.second_step_done())) with check ((select public.second_step_done()))', t);
    end if;
  end loop;
  -- Tables everyone shares: only our own jobs write to them.
  foreach t in array array['filings', 'guidance_signals', 'ipo_snapshot', 'news_articles'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke insert, update, delete, truncate on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Profiles: read your own. The app never changes one as the reader.
-- ---------------------------------------------------------------------------
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Newsletter: only our server, which checks the address and limits how often.
-- ---------------------------------------------------------------------------
drop policy if exists "newsletter_insert_public" on public.newsletter_subscribers;

-- ---------------------------------------------------------------------------
-- Watchlist and alerts
-- ---------------------------------------------------------------------------
grant insert, delete on public.watchlist_items to authenticated;
drop policy if exists "watchlist_select_own" on public.watchlist_items;
drop policy if exists "watchlist_insert_own" on public.watchlist_items;
drop policy if exists "watchlist_delete_own" on public.watchlist_items;
create policy "watchlist_select_own" on public.watchlist_items for select to authenticated using ((select auth.uid()) = user_id);
create policy "watchlist_insert_own" on public.watchlist_items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "watchlist_delete_own" on public.watchlist_items for delete to authenticated using ((select auth.uid()) = user_id);

grant insert, delete on public.alerts to authenticated;
-- Not the owner, nor when it last sent an email.
grant update (label, triggers, status, condition, target_price) on public.alerts to authenticated;
drop policy if exists "alerts_select_own" on public.alerts;
drop policy if exists "alerts_insert_own" on public.alerts;
drop policy if exists "alerts_update_own" on public.alerts;
drop policy if exists "alerts_delete_own" on public.alerts;
create policy "alerts_select_own" on public.alerts for select to authenticated using ((select auth.uid()) = user_id);
create policy "alerts_insert_own" on public.alerts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "alerts_update_own" on public.alerts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "alerts_delete_own" on public.alerts for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "alert_history_select_own" on public.alert_history;
create policy "alert_history_select_own" on public.alert_history for select to authenticated using (
  exists (select 1 from public.alerts a where a.id = alert_id and a.user_id = (select auth.uid()))
);

do $$
begin
  if to_regclass('public.alert_notifications') is not null then
    drop policy if exists "alert_notifications_select_own" on public.alert_notifications;
    create policy "alert_notifications_select_own" on public.alert_notifications for select to authenticated using (
      exists (select 1 from public.alerts a where a.id = alert_id and a.user_id = (select auth.uid()))
    );
  end if;

  -- Portfolio checks are saved by the person they belong to, with their own access.
  if to_regclass('public.portfolio_imports') is not null then
    grant insert, delete on public.portfolio_imports to authenticated;
    drop policy if exists "own imports" on public.portfolio_imports;
    drop policy if exists "own imports insert" on public.portfolio_imports;
    drop policy if exists "own imports delete" on public.portfolio_imports;
    create policy "own imports" on public.portfolio_imports for select to authenticated using ((select auth.uid()) = user_id);
    create policy "own imports insert" on public.portfolio_imports for insert to authenticated with check ((select auth.uid()) = user_id);
    create policy "own imports delete" on public.portfolio_imports for delete to authenticated using ((select auth.uid()) = user_id);
  end if;
  if to_regclass('public.portfolio_diagnostics') is not null then
    grant insert on public.portfolio_diagnostics to authenticated;
    drop policy if exists "own diagnostics" on public.portfolio_diagnostics;
    drop policy if exists "own diagnostics insert" on public.portfolio_diagnostics;
    create policy "own diagnostics" on public.portfolio_diagnostics for select to authenticated using (
      exists (select 1 from public.portfolio_imports pi where pi.id = import_id and pi.user_id = (select auth.uid()))
    );
    create policy "own diagnostics insert" on public.portfolio_diagnostics for insert to authenticated with check (
      exists (select 1 from public.portfolio_imports pi where pi.id = import_id and pi.user_id = (select auth.uid()))
    );
  end if;

  if to_regclass('public.agent_threads') is not null then
    grant insert, update, delete on public.agent_threads to authenticated;
    drop policy if exists "agent_threads_own" on public.agent_threads;
    create policy "agent_threads_own" on public.agent_threads for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;
  if to_regclass('public.agent_messages') is not null then
    drop policy if exists "agent_messages_own" on public.agent_messages;
    create policy "agent_messages_own" on public.agent_messages for select to authenticated using (
      exists (select 1 from public.agent_threads t where t.id = thread_id and t.user_id = (select auth.uid()))
    );
  end if;
  if to_regclass('public.agent_actions') is not null then
    drop policy if exists "agent_actions_own" on public.agent_actions;
    create policy "agent_actions_own" on public.agent_actions for select to authenticated using (
      exists (select 1 from public.agent_threads t where t.id = thread_id and t.user_id = (select auth.uid()))
    );
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Plan limits. 15 is PLANS.free in lib/constants.ts; scripts/check-database-rules.mts compares them.
-- ---------------------------------------------------------------------------
create or replace function public.keep_to_plan() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  most int;
  used int;
begin
  -- Only alerts that are switched on count.
  if tg_table_name = 'alerts' then
    if new.status <> 'active' then return new; end if;
    if tg_op = 'UPDATE' then
      if old.status = 'active' then return new; end if;
    end if;
  end if;
  -- Holds the person's row, so two adds at the same moment are counted one after the other.
  select case when p.plan = 'free' then 15 else 5000 end into most from public.profiles p where p.user_id = new.user_id for update;
  most := coalesce(most, 15);
  if tg_table_name = 'alerts' then
    select count(*) into used from public.alerts a where a.user_id = new.user_id and a.status = 'active';
  elsif tg_table_name = 'watchlist_items' then
    select count(*) into used from public.watchlist_items w where w.user_id = new.user_id;
  else
    most := 2000;
    select count(*) into used from public.portfolio_imports i where i.user_id = new.user_id;
  end if;
  if used >= most then raise exception 'limit reached' using hint = 'plan_limit'; end if;
  return new;
end;
$$;
revoke execute on function public.keep_to_plan() from public, anon, authenticated;

drop trigger if exists watchlist_keep_to_plan on public.watchlist_items;
create trigger watchlist_keep_to_plan before insert on public.watchlist_items for each row execute function public.keep_to_plan();
drop trigger if exists alerts_keep_to_plan on public.alerts;
create trigger alerts_keep_to_plan before insert or update of status on public.alerts for each row execute function public.keep_to_plan();
do $$
begin
  if to_regclass('public.portfolio_imports') is not null then
    drop trigger if exists imports_keep_to_plan on public.portfolio_imports;
    create trigger imports_keep_to_plan before insert on public.portfolio_imports for each row execute function public.keep_to_plan();
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- How large one row may be. "not valid": rows already there are left alone.
-- ---------------------------------------------------------------------------
alter table public.watchlist_items drop constraint if exists watchlist_items_size;
alter table public.watchlist_items add constraint watchlist_items_size check (char_length(symbol) between 1 and 40) not valid;
alter table public.alerts drop constraint if exists alerts_size;
alter table public.alerts add constraint alerts_size check (
  char_length(symbol) between 1 and 40 and char_length(coalesce(label, '')) <= 200 and octet_length(triggers::text) <= 4000
) not valid;
do $$
begin
  if to_regclass('public.portfolio_imports') is not null then
    alter table public.portfolio_imports drop constraint if exists portfolio_imports_size;
    alter table public.portfolio_imports add constraint portfolio_imports_size check (
      octet_length(holdings::text) <= 100000 and char_length(coalesce(raw_image_hash, '')) <= 200
    ) not valid;
  end if;
  if to_regclass('public.portfolio_diagnostics') is not null then
    alter table public.portfolio_diagnostics drop constraint if exists portfolio_diagnostics_size;
    alter table public.portfolio_diagnostics add constraint portfolio_diagnostics_size check (
      char_length(doctors_note) <= 20000 and char_length(model) <= 200
      and octet_length(red_flags::text) + octet_length(quality_issues::text) + octet_length(rebalance_suggestions::text) + octet_length(coalesce(sector_tilt::text, '')) <= 200000
    ) not valid;
  end if;
  if to_regclass('public.agent_threads') is not null then
    alter table public.agent_threads drop constraint if exists agent_threads_size;
    alter table public.agent_threads add constraint agent_threads_size check (
      char_length(title) <= 300 and octet_length(context::text) <= 100000
    ) not valid;
  end if;
end $$;
