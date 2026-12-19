-- ============================================================================
-- Two defects surfaced once the generated types were wired up.
--
--   1. bug_reports, feature_requests and feedback reference auth.users, while
--      every other table references public.user_profiles. PostgREST can only
--      embed across a declared foreign key, so `author:user_profiles(...)` on
--      those three tables failed at runtime and returned an error object
--      instead of the author.
--
--   2. The feature-request page calls rpc('increment_feature_votes'), which was
--      never created. Voting silently did nothing.
--
-- user_profiles.id is itself a foreign key onto auth.users(id), so repointing
-- these constraints preserves referential integrity.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Repoint the three stragglers at user_profiles.
-- ---------------------------------------------------------------------------
alter table public.bug_reports
  drop constraint if exists bug_reports_reporter_id_fkey;
alter table public.bug_reports
  add constraint bug_reports_reporter_id_fkey
  foreign key (reporter_id) references public.user_profiles(id) on delete cascade;

alter table public.feature_requests
  drop constraint if exists feature_requests_requester_id_fkey;
alter table public.feature_requests
  add constraint feature_requests_requester_id_fkey
  foreign key (requester_id) references public.user_profiles(id) on delete cascade;

alter table public.feedback
  drop constraint if exists feedback_user_id_fkey;
alter table public.feedback
  add constraint feedback_user_id_fkey
  foreign key (user_id) references public.user_profiles(id) on delete cascade;

-- ---------------------------------------------------------------------------
-- 2. Atomic vote increment.
--
-- Done in SQL rather than read-modify-write in the client so two simultaneous
-- voters cannot overwrite each other's increment.
-- ---------------------------------------------------------------------------
create or replace function public.increment_feature_votes(request_id bigint)
returns integer
language sql
volatile
security invoker
set search_path = public, pg_temp
as $$
  update public.feature_requests
     set votes = votes + 1,
         updated_at = now()
   where id = request_id
  returning votes;
$$;

grant execute on function public.increment_feature_votes(bigint) to authenticated;
