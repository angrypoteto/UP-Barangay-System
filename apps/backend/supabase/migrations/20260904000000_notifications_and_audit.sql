-- ============================================================================
-- Close two loops that user testing exposed.
--
--   1. A resident files a concern and never hears anything again. Moving it to
--      "Under Review" or "Resolved" produced no notification, so the only way
--      to learn the outcome was to keep reopening the concerns page. The
--      notifications table and the notifications page both already existed --
--      nothing was writing to them except the AI post moderator.
--
--   2. An administrator can verify a resident or change anyone's role and
--      leave no trace. audit_logs existed and the admin Activity Logs page
--      read from it, but nothing ever wrote a row, so the page was permanently
--      empty and privilege changes were unattributable.
--
-- These live in triggers rather than in the app because concern status is
-- changed by direct client queries from three different dashboards. A trigger
-- covers every path, including ones added later.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Tell the submitter when their concern moves.
-- ---------------------------------------------------------------------------
create or replace function public.notify_concern_status_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  friendly text;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  friendly := case new.status
    when 'Submitted'    then 'has been received and is waiting to be picked up'
    when 'Under Review' then 'is now being looked at by the barangay'
    when 'Resolved'     then 'has been marked resolved'
    else 'has been updated'
  end;

  -- Do not notify someone about their own action.
  if new.submitter_id is distinct from auth.uid() then
    insert into public.notifications (user_id, title, message, type, link)
    values (
      new.submitter_id,
      'Update on your concern',
      format('"%s" %s.', new.title, friendly),
      case when new.status = 'Resolved' then 'success' else 'info' end,
      '/user_dashboard/concerns'
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notify_concern_status on public.concerns;
create trigger trg_notify_concern_status
  after update on public.concerns
  for each row execute function public.notify_concern_status_change();

-- ---------------------------------------------------------------------------
-- 2. Tell a resident when they are verified, and record privilege changes.
--
-- The notification is a courtesy. The audit row is the point: a role change is
-- the single most sensitive write in this system and it was invisible.
-- ---------------------------------------------------------------------------
create or replace function public.notify_and_audit_profile_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor uuid := auth.uid();
begin
  if new.is_verified and not old.is_verified then
    insert into public.notifications (user_id, title, message, type, link)
    values (
      new.id,
      'Your account is verified',
      'A barangay administrator has verified your account. You now have full access to barangay e-services.',
      'success',
      '/user_dashboard/profile'
    );
  end if;

  if new.role is distinct from old.role then
    insert into public.notifications (user_id, title, message, type, link)
    values (
      new.id,
      'Your access level changed',
      format('Your role on the barangay portal is now %s.', new.role),
      'info',
      '/user_dashboard'
    );

    -- audit_logs.user_id is NOT NULL and references a profile, so only record
    -- when there is a signed-in actor. Service-role scripts have no auth.uid().
    if actor is not null then
      insert into public.audit_logs (
        user_id, action_type, resource_type, resource_id, old_value, new_value
      )
      values (
        actor, 'ROLE_CHANGE', 'user_profiles', new.id::text,
        old.role::text, new.role::text
      );
    end if;
  end if;

  if new.is_verified is distinct from old.is_verified and actor is not null then
    insert into public.audit_logs (
      user_id, action_type, resource_type, resource_id, old_value, new_value
    )
    values (
      actor, 'VERIFICATION_CHANGE', 'user_profiles', new.id::text,
      old.is_verified::text, new.is_verified::text
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notify_audit_profile on public.user_profiles;
create trigger trg_notify_audit_profile
  after update on public.user_profiles
  for each row execute function public.notify_and_audit_profile_change();

-- ---------------------------------------------------------------------------
-- 3. Let the triggers write notifications for other people.
--
-- The existing INSERT policy on notifications only allows a user to write rows
-- for themselves, which is right for clients. The trigger functions above are
-- SECURITY DEFINER and therefore bypass it; this grant is what lets them.
-- ---------------------------------------------------------------------------
grant insert on public.notifications to postgres, service_role;
grant insert on public.audit_logs to postgres, service_role;

-- ---------------------------------------------------------------------------
-- Deliberately NOT included: fanning out a notification to every resident when
-- an announcement is published. With ~47,000 registered residents that is a
-- 47,000-row synchronous insert inside the publishing request, which would
-- time out the admin's save. Announcements already have their own page and an
-- unread indicator; a broadcast belongs in a background job, not a trigger.
-- ---------------------------------------------------------------------------
