-- Migration: lock down self-created profiles and add the private valid-ID bucket
-- Created: 2026-12-19
--
-- 1. The INSERT policy on user_profiles (p3) only checked id = auth.uid(), so
--    anyone who signed up could call PostgREST directly and create their own
--    profile with role = 'ADMIN' and is_verified = true. The guard trigger only
--    covers UPDATE. New self-created profiles must be unverified residents;
--    admins raise roles afterwards.
--
-- 2. The register page uploads the resident's valid ID to the
--    `user-documents` bucket, which did not exist, so every upload failed
--    silently. Create it as PRIVATE: residents may write and read only their
--    own file (valid-ids/<user id>.<ext>); admins and moderators may read all.

-- 1. Profile self-insert ---------------------------------------------------

DROP POLICY IF EXISTS p3 ON public.user_profiles;

CREATE POLICY p3 ON public.user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    id = auth.uid()
    AND role = 'USER'::user_role
    AND is_verified = false
  );

-- 2. Private bucket for valid IDs -----------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('user-documents', 'user-documents', false, 10485760) -- 10 MB
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "user-documents: upload own valid ID" ON storage.objects;
CREATE POLICY "user-documents: upload own valid ID"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'user-documents'
    AND (storage.foldername(name))[1] = 'valid-ids'
    AND split_part(storage.filename(name), '.', 1) = auth.uid()::text
  );

-- The register page uploads with upsert, which needs UPDATE as well.
DROP POLICY IF EXISTS "user-documents: replace own valid ID" ON storage.objects;
CREATE POLICY "user-documents: replace own valid ID"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'user-documents'
    AND (storage.foldername(name))[1] = 'valid-ids'
    AND split_part(storage.filename(name), '.', 1) = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'user-documents'
    AND (storage.foldername(name))[1] = 'valid-ids'
    AND split_part(storage.filename(name), '.', 1) = auth.uid()::text
  );

DROP POLICY IF EXISTS "user-documents: owner or staff can read" ON storage.objects;
CREATE POLICY "user-documents: owner or staff can read"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'user-documents'
    AND (
      split_part(storage.filename(name), '.', 1) = auth.uid()::text
      OR public.get_my_role() = ANY (ARRAY['ADMIN'::user_role, 'MODERATOR'::user_role])
    )
  );
