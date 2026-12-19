-- ============================================================================
-- Two things: stop every signed-in resident from reading every other
-- resident's personal data, and make post view counts real.
--
-- THE PRIVACY PROBLEM
--
-- user_profiles' SELECT policy is `USING (auth.role() = 'authenticated')`, so
-- any resident who registers can read every other resident's email, mobile
-- number, birthdate, occupation and street address. For a barangay -- a
-- personal information controller under the Data Privacy Act -- that is the
-- most serious issue left in the system.
--
-- WHY NOT COLUMN GRANTS
--
-- The obvious fix, revoking sensitive columns from `authenticated`, does not
-- work here. Column privileges attach to the Postgres role, and an admin and a
-- resident are both `authenticated`. Revoking `contact_number` would also stop
-- a resident reading their own phone number, and stop admins doing their job.
--
-- WHAT THIS DOES INSTEAD
--
--   * Rows are restricted to: your own row, or any row if you are staff.
--     Admin and moderator dashboards therefore keep working untouched.
--   * Feeds need only names and avatars for other people, so those come from
--     a SECURITY DEFINER function that returns display fields and nothing else.
--     A function is used rather than a view because PostgREST cannot reliably
--     infer embeddings through a view, and an RPC has no such ambiguity.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Display-only profile lookup.
--
-- Safe for any signed-in user to call. Returns the fields a feed renders and
-- deliberately no contact details.
-- ---------------------------------------------------------------------------
create or replace function public.get_public_profiles(profile_ids uuid[])
returns table (
  id uuid,
  full_name text,
  avatar_url text,
  role user_role,
  is_verified boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.id, p.full_name, p.avatar_url, p.role, p.is_verified
  from public.user_profiles p
  where p.id = any(profile_ids);
$$;

revoke all on function public.get_public_profiles(uuid[]) from public;
grant execute on function public.get_public_profiles(uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Restrict who can read a full profile row.
--
-- Staff keep full visibility so the admin and moderator dashboards, which read
-- email and address to do casework, continue to work unchanged.
-- ---------------------------------------------------------------------------
drop policy if exists p1 on public.user_profiles;
create policy p1 on public.user_profiles
  for select
  to authenticated
  using (
    id = auth.uid()
    or public.get_my_role() in ('ADMIN'::user_role, 'MODERATOR'::user_role)
  );

-- ---------------------------------------------------------------------------
-- 3. Post view counts.
--
-- posts.views_count exists and the feed renders it, but nothing ever increments
-- it, so every post has always shown zero views. Counting in SQL keeps it
-- atomic; doing it client-side would lose counts whenever two people opened the
-- same post at once.
--
-- Deliberately not deduplicated per viewer: a per-viewer table would be another
-- row per person per post, and the number here is decorative, not analytical.
-- ---------------------------------------------------------------------------
create or replace function public.increment_post_views(post_ids bigint[])
returns void
language sql
volatile
security definer
set search_path = public, pg_temp
as $$
  update public.posts
     set views_count = coalesce(views_count, 0) + 1
   where id = any(post_ids)
     and is_hidden = false;
$$;

revoke all on function public.increment_post_views(bigint[]) from public;
grant execute on function public.increment_post_views(bigint[]) to authenticated;
