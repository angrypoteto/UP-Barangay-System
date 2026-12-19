-- ============================================================================
-- Security hardening
--
-- Addresses, in order of severity:
--   1. api_keys was world-readable AND world-writable (FOR ALL USING (true)).
--      Live third-party credentials were exposed to any anonymous visitor.
--   2. user_profiles UPDATE had no WITH CHECK, letting any user promote
--      themselves to ADMIN by patching their own row.
--   3. system_settings was readable by anonymous visitors.
--   4. get_my_role() is SECURITY DEFINER without a pinned search_path.
--
-- Every statement is idempotent so this can be re-run safely.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. get_my_role(): pin search_path.
--
-- A SECURITY DEFINER function that does not pin search_path can be coerced
-- into resolving `user_profiles` against an attacker-controlled schema.
-- ---------------------------------------------------------------------------
create or replace function public.get_my_role()
returns user_role
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select role from public.user_profiles where id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- 2. api_keys: deny all client access.
--
-- These are server-side third-party credentials. No browser client -- signed
-- in or not -- has any reason to read them. Route handlers reach this table
-- with the service role key, which bypasses RLS entirely, so dropping every
-- policy leaves the server paths working and closes the client paths.
-- ---------------------------------------------------------------------------
drop policy if exists "Enable all access" on public.api_keys;

alter table public.api_keys enable row level security;
alter table public.api_keys force row level security;

revoke all on public.api_keys from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. user_profiles: block self-service privilege escalation.
--
-- The row-level policy correctly limits WHICH row a user may update, but RLS
-- cannot express "every column except role". A BEFORE UPDATE trigger enforces
-- the column-level rule: privileged fields may only be changed by an ADMIN.
-- ---------------------------------------------------------------------------
create or replace function public.enforce_profile_privilege_guard()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- The service role (used by vetted server routes) and admins may change
  -- privileged columns. Everyone else keeps whatever they already had.
  if auth.uid() is null or public.get_my_role() = 'ADMIN'::user_role then
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'Not authorised to change role'
      using errcode = '42501';
  end if;

  if new.is_verified is distinct from old.is_verified then
    raise exception 'Not authorised to change verification status'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profile_privilege_guard on public.user_profiles;
create trigger trg_profile_privilege_guard
  before update on public.user_profiles
  for each row execute function public.enforce_profile_privilege_guard();

-- Make the UPDATE policy explicit about the post-image row as well, so a user
-- cannot re-key their row onto somebody else's id.
drop policy if exists p2 on public.user_profiles;
create policy p2 on public.user_profiles
  for update
  using  ((id = auth.uid()) or (public.get_my_role() = 'ADMIN'::user_role))
  with check ((id = auth.uid()) or (public.get_my_role() = 'ADMIN'::user_role));

-- ---------------------------------------------------------------------------
-- 4. system_settings: authenticated readers only.
--
-- Operational configuration should not be public. Writes stay admin-only via
-- the pre-existing "Admins can manage system settings" policy.
-- ---------------------------------------------------------------------------
drop policy if exists "Anyone can view system settings" on public.system_settings;
create policy "Authenticated users can view system settings"
  on public.system_settings
  for select
  to authenticated
  using (true);
