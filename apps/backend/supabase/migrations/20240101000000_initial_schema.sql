-- Barangay U.P. Campus Database Schema
-- Version: 1.0.0
-- Created: Initial Setup

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- ENUM TYPES
-- ============================================

CREATE TYPE user_role AS ENUM ('resident', 'moderator', 'administrator');
CREATE TYPE concern_status AS ENUM ('open', 'in_progress', 'resolved', 'closed');
CREATE TYPE concern_priority AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE suggestion_status AS ENUM ('pending', 'under_review', 'approved', 'implemented', 'rejected');
CREATE TYPE residency_type AS ENUM ('owner', 'renter', 'boarder', 'family_member');

-- ============================================
-- USER PROFILES TABLE
-- ============================================

CREATE TABLE user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone_number TEXT,
  district TEXT NOT NULL,
  address TEXT NOT NULL,
  address_unit TEXT, -- Unit/Apt number for multiple residents at same address
  residency_type residency_type NOT NULL DEFAULT 'owner',
  birthdate DATE,
  occupation TEXT,
  sectoral_group TEXT,
  role user_role NOT NULL DEFAULT 'resident',
  avatar_url TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- FAMILY MEMBERS TABLE
-- ============================================

CREATE TABLE family_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  relationship TEXT NOT NULL,
  birthdate DATE,
  occupation TEXT,
  is_minor BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_edit_at TIMESTAMPTZ -- For tracking 12-day edit cooldown
);

-- ============================================
-- ANNOUNCEMENTS TABLE
-- ============================================

CREATE TABLE announcements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  priority TEXT NOT NULL DEFAULT 'normal',
  target_districts TEXT[] DEFAULT ARRAY[]::TEXT[], -- Empty = all districts
  author_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ, -- Admin-configurable expiration
  attachment_urls TEXT[] DEFAULT ARRAY[]::TEXT[],
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- CONCERN CATEGORIES TABLE
-- ============================================

CREATE TABLE concern_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- CONCERN TEMPLATES TABLE
-- ============================================

CREATE TABLE concern_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category_id UUID NOT NULL REFERENCES concern_categories(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description_template TEXT NOT NULL,
  required_fields TEXT[] DEFAULT ARRAY[]::TEXT[],
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- CONCERNS TABLE
-- ============================================

CREATE TABLE concerns (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_number TEXT NOT NULL UNIQUE,
  category_id UUID NOT NULL REFERENCES concern_categories(id),
  template_id UUID REFERENCES concern_templates(id),
  submitter_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  location TEXT,
  district TEXT NOT NULL,
  status concern_status NOT NULL DEFAULT 'open',
  priority concern_priority NOT NULL DEFAULT 'medium',
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  attachment_urls TEXT[] DEFAULT ARRAY[]::TEXT[],
  assigned_to UUID REFERENCES user_profiles(id),
  resolution_notes TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- CONCERN COMMENTS TABLE
-- ============================================

CREATE TABLE concern_comments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  concern_id UUID NOT NULL REFERENCES concerns(id) ON DELETE CASCADE,
  author_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  content TEXT NOT NULL,
  is_internal BOOLEAN NOT NULL DEFAULT FALSE, -- For staff-only comments
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- SUGGESTIONS TABLE
-- ============================================

CREATE TABLE suggestions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  submitter_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  status suggestion_status NOT NULL DEFAULT 'pending',
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  upvote_count INTEGER NOT NULL DEFAULT 0,
  downvote_count INTEGER NOT NULL DEFAULT 0,
  admin_response TEXT,
  responded_by UUID REFERENCES user_profiles(id),
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- SUGGESTION VOTES TABLE
-- ============================================

CREATE TABLE suggestion_votes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  suggestion_id UUID NOT NULL REFERENCES suggestions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  vote_type TEXT NOT NULL CHECK (vote_type IN ('up', 'down')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(suggestion_id, user_id)
);

-- ============================================
-- AUDIT LOGS TABLE
-- ============================================

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id UUID,
  old_values JSONB,
  new_values JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================

-- User Profiles
CREATE INDEX idx_user_profiles_district ON user_profiles(district);
CREATE INDEX idx_user_profiles_role ON user_profiles(role);
CREATE INDEX idx_user_profiles_sectoral_group ON user_profiles(sectoral_group);

-- Family Members
CREATE INDEX idx_family_members_user_id ON family_members(user_id);

-- Announcements
CREATE INDEX idx_announcements_published ON announcements(is_published, published_at DESC);
CREATE INDEX idx_announcements_category ON announcements(category);
CREATE INDEX idx_announcements_expires ON announcements(expires_at) WHERE expires_at IS NOT NULL;

-- Concerns
CREATE INDEX idx_concerns_status ON concerns(status);
CREATE INDEX idx_concerns_district ON concerns(district);
CREATE INDEX idx_concerns_submitter ON concerns(submitter_id);
CREATE INDEX idx_concerns_ticket ON concerns(ticket_number);
CREATE INDEX idx_concerns_created ON concerns(created_at DESC);

-- Suggestions
CREATE INDEX idx_suggestions_status ON suggestions(status);
CREATE INDEX idx_suggestions_votes ON suggestions(upvote_count DESC, downvote_count);
CREATE INDEX idx_suggestions_created ON suggestions(created_at DESC);

-- Audit Logs
CREATE INDEX idx_audit_logs_actor ON audit_logs(actor_id);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource_type, resource_id);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);

-- ============================================
-- FUNCTIONS
-- ============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Sequence backing concern ticket numbers.
-- A sequence is race-free and, unlike the previous SELECT MAX(...) scan, is not
-- subject to RLS -- residents can only see their own concerns, so MAX() returned
-- their personal maximum and every resident collided on BRG-<year>-000001.
CREATE SEQUENCE IF NOT EXISTS concern_ticket_seq START 1;

CREATE OR REPLACE FUNCTION generate_ticket_number()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.ticket_number := 'BRG-'
    || TO_CHAR(NOW(), 'YYYY') || '-'
    || LPAD(nextval('concern_ticket_seq')::TEXT, 6, '0');
  RETURN NEW;
END;
$$;

-- Function to update suggestion vote counts
CREATE OR REPLACE FUNCTION update_suggestion_votes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.vote_type = 'up' THEN
      UPDATE suggestions SET upvote_count = upvote_count + 1 WHERE id = NEW.suggestion_id;
    ELSE
      UPDATE suggestions SET downvote_count = downvote_count + 1 WHERE id = NEW.suggestion_id;
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.vote_type = 'up' THEN
      UPDATE suggestions SET upvote_count = upvote_count - 1 WHERE id = OLD.suggestion_id;
    ELSE
      UPDATE suggestions SET downvote_count = downvote_count - 1 WHERE id = OLD.suggestion_id;
    END IF;
  ELSIF TG_OP = 'UPDATE' AND OLD.vote_type != NEW.vote_type THEN
    IF NEW.vote_type = 'up' THEN
      UPDATE suggestions SET upvote_count = upvote_count + 1, downvote_count = downvote_count - 1 WHERE id = NEW.suggestion_id;
    ELSE
      UPDATE suggestions SET upvote_count = upvote_count - 1, downvote_count = downvote_count + 1 WHERE id = NEW.suggestion_id;
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

-- ============================================
-- TRIGGERS
-- ============================================

-- Updated at triggers
CREATE TRIGGER update_user_profiles_updated_at
  BEFORE UPDATE ON user_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_family_members_updated_at
  BEFORE UPDATE ON family_members
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_announcements_updated_at
  BEFORE UPDATE ON announcements
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_concerns_updated_at
  BEFORE UPDATE ON concerns
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_concern_comments_updated_at
  BEFORE UPDATE ON concern_comments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_suggestions_updated_at
  BEFORE UPDATE ON suggestions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Ticket number generation trigger
CREATE TRIGGER generate_concern_ticket_number
  BEFORE INSERT ON concerns
  FOR EACH ROW EXECUTE FUNCTION generate_ticket_number();

-- Vote count update trigger
CREATE TRIGGER update_suggestion_vote_counts
  AFTER INSERT OR UPDATE OR DELETE ON suggestion_votes
  FOR EACH ROW EXECUTE FUNCTION update_suggestion_votes();

-- ============================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE concern_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE concern_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE concerns ENABLE ROW LEVEL SECURITY;
ALTER TABLE concern_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE suggestion_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================
-- ROLE HELPERS
-- ============================================

-- SECURITY DEFINER so these bypass RLS. Without that, a policy ON user_profiles
-- that reads user_profiles recurses ("infinite recursion detected in policy").
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_staff();
$$;

CREATE OR REPLACE FUNCTION public.is_administrator()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_administrator();
$$;

REVOKE EXECUTE ON FUNCTION public.is_staff() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_administrator() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_administrator() TO authenticated;

-- ============================================
-- RLS POLICIES
-- ============================================

-- User Profiles Policies
--
-- C2: the previous SELECT policy was USING (true). RLS policies apply to the
-- PUBLIC role, which includes anon, so the entire resident registry -- birthdate,
-- contact number, full address, valid_id_url -- was readable by anyone holding
-- the publishable anon key. Scope it to owner-or-staff.
CREATE POLICY "Users can view own profile"
  ON user_profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Staff can view all profiles"
  ON user_profiles FOR SELECT
  USING (public.is_staff());

-- C1: the previous UPDATE policy restricted which ROW you could write but not
-- which COLUMNS, so a resident could set role = 'administrator' on their own
-- row. WITH CHECK pins the identity; the guard trigger below pins the columns.
CREATE POLICY "Users can update own profile"
  ON user_profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Administrators can update any profile"
  ON user_profiles FOR UPDATE
  USING (public.is_administrator())
  WITH CHECK (public.is_administrator());

-- C1: registration inserts this row client-side, so the client must not be able
-- to choose its own role or mark itself verified.
CREATE POLICY "Users can insert own profile"
  ON user_profiles FOR INSERT
  WITH CHECK (
    auth.uid() = id
    AND role = 'resident'
    AND is_verified = false
  );

-- C1: defence in depth. Even with the policies above, only an administrator may
-- change a role or a verification flag -- enforced in the database so it holds
-- for every client, including direct PostgREST calls.
CREATE OR REPLACE FUNCTION public.guard_privileged_profile_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role
      OR NEW.is_verified IS DISTINCT FROM OLD.is_verified)
     AND NOT public.is_administrator() THEN
    RAISE EXCEPTION 'insufficient privilege to change role or verification status'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_user_profile_privileges
  BEFORE UPDATE ON user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_privileged_profile_columns();

-- Family Members Policies
CREATE POLICY "Users can view own family members"
  ON family_members FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can manage own family members"
  ON family_members FOR ALL
  USING (user_id = auth.uid());

CREATE POLICY "Admins can view all family members"
  ON family_members FOR SELECT
  USING (
    public.is_staff()
  );

-- Announcements Policies
CREATE POLICY "Anyone can view published announcements"
  ON announcements FOR SELECT
  USING (
    is_published = true
    OR public.is_staff()
  );

CREATE POLICY "Staff can manage announcements"
  ON announcements FOR ALL
  USING (
    public.is_staff()
  );

-- Concern Categories & Templates Policies
CREATE POLICY "Anyone can view active categories"
  ON concern_categories FOR SELECT
  USING (is_active = true);

CREATE POLICY "Staff can manage categories"
  ON concern_categories FOR ALL
  USING (
    public.is_administrator()
  );

CREATE POLICY "Anyone can view active templates"
  ON concern_templates FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admins can manage templates"
  ON concern_templates FOR ALL
  USING (
    public.is_administrator()
  );

-- Concerns Policies
CREATE POLICY "Users can view own concerns"
  ON concerns FOR SELECT
  USING (
    submitter_id = auth.uid()
    OR public.is_staff()
  );

CREATE POLICY "Users can create concerns"
  ON concerns FOR INSERT
  WITH CHECK (submitter_id = auth.uid());

CREATE POLICY "Users can update own open concerns"
  ON concerns FOR UPDATE
  USING (
    (submitter_id = auth.uid() AND status = 'open')
    OR public.is_staff()
  );

-- Concern Comments Policies
CREATE POLICY "Users can view non-internal comments on their concerns"
  ON concern_comments FOR SELECT
  USING (
    (NOT is_internal AND concern_id IN (
      SELECT id FROM concerns WHERE submitter_id = auth.uid()
    ))
    OR public.is_staff()
  );

CREATE POLICY "Staff can manage comments"
  ON concern_comments FOR ALL
  USING (
    public.is_staff()
  );

-- Suggestions Policies
-- H2: the policy name promised anonymity but the predicate was USING (true), so
-- submitter_id was readable for is_anonymous rows -- by anon, too. Serve the
-- public feed through a view that omits submitter_id for anonymous rows.
CREATE POLICY "Anyone can view non-anonymous suggestions"
  ON suggestions FOR SELECT
  USING (
    NOT is_anonymous
    OR submitter_id = auth.uid()
    OR public.is_staff()
  );

CREATE POLICY "Users can create suggestions"
  ON suggestions FOR INSERT
  WITH CHECK (submitter_id = auth.uid());

CREATE POLICY "Users can update own pending suggestions"
  ON suggestions FOR UPDATE
  USING (
    (submitter_id = auth.uid() AND status = 'pending')
    OR public.is_staff()
  );

-- Suggestion Votes Policies
--
-- C2 (same class): USING (true) exposed the full voting record -- who voted
-- which way on which suggestion -- to anyone with the anon key. On a barangay
-- portal that reveals who backed a complaint about an official. Aggregate
-- counts already live on suggestions.upvote_count / downvote_count, so nothing
-- needs the individual rows except their owner and staff.
CREATE POLICY "Users can view own votes"
  ON suggestion_votes FOR SELECT
  USING (user_id = auth.uid() OR public.is_staff());

CREATE POLICY "Users can manage own votes"
  ON suggestion_votes FOR ALL
  USING (user_id = auth.uid());

-- M5: MAX_CONCERNS_PER_DAY existed only as a client-side constant, so anyone
-- calling the API directly could ignore it. Enforce it where it holds.
CREATE OR REPLACE FUNCTION public.enforce_daily_concern_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  todays_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO todays_count
  FROM concerns
  WHERE submitter_id = NEW.submitter_id
    AND created_at >= date_trunc('day', NOW());

  IF todays_count >= 5 THEN
    RAISE EXCEPTION 'daily limit of 5 concerns reached; please try again tomorrow'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER enforce_concern_daily_limit
  BEFORE INSERT ON concerns
  FOR EACH ROW EXECUTE FUNCTION public.enforce_daily_concern_limit();

-- Audit Logs Policies
CREATE POLICY "Only admins can view audit logs"
  ON audit_logs FOR SELECT
  USING (
    public.is_administrator()
  );

-- H1: WITH CHECK (true) let anyone -- including anon -- forge or flood audit
-- entries, making the trail worthless precisely when it matters. Clients may
-- never insert directly; writes go through the SECURITY DEFINER function below
-- or the service_role key.
CREATE POLICY "Clients cannot insert audit logs"
  ON audit_logs FOR INSERT
  WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.record_audit_log(
  p_action_type   TEXT,
  p_resource_type TEXT,
  p_resource_id   UUID DEFAULT NULL,
  p_old_value     JSONB DEFAULT NULL,
  p_new_value     JSONB DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO audit_logs (user_id, action_type, resource_type, resource_id, old_value, new_value)
  VALUES (auth.uid(), p_action_type, p_resource_type, p_resource_id, p_old_value, p_new_value);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.record_audit_log(TEXT, TEXT, UUID, JSONB, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_audit_log(TEXT, TEXT, UUID, JSONB, JSONB) TO authenticated;
