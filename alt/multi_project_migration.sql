-- Multi-project migration (JR Dancing + Respira Preta)
-- Run in Supabase SQL Editor

-- 1. Add project-access columns to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS jr_admin  boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS rp_admin  boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS jr_member boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS rp_member boolean NOT NULL DEFAULT false;

-- 2. Migrate existing data
--    All existing role='admin' → JR admins
UPDATE public.profiles SET jr_admin = true, jr_member = true WHERE role = 'admin';
--    All existing role='member' → JR members
UPDATE public.profiles SET jr_member = true WHERE role = 'member';

-- 3. Add project column to community_posts
ALTER TABLE public.community_posts
  ADD COLUMN IF NOT EXISTS project text NOT NULL DEFAULT 'jr';

-- 4. Trigger: new member signups default to jr_member
CREATE OR REPLACE FUNCTION public.handle_new_profile_access()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.role = 'member' AND NEW.jr_member = false AND NEW.rp_member = false THEN
    NEW.jr_member := true;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS set_default_project_access ON public.profiles;
CREATE TRIGGER set_default_project_access
  BEFORE INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_profile_access();

-- 5. Allow admins to SELECT all profiles (for clients page and admin lists)
DROP POLICY IF EXISTS "admin_can_read_all_profiles" ON public.profiles;
CREATE POLICY "admin_can_read_all_profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

-- 6. Allow admins to UPDATE any profile (grant/revoke member access)
DROP POLICY IF EXISTS "admin_can_update_profiles" ON public.profiles;
CREATE POLICY "admin_can_update_profiles" ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  )
  WITH CHECK (
    id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

-- Add second Spotify playlist link to events
ALTER TABLE public.respira_events
  ADD COLUMN IF NOT EXISTS spotify_link_2 text;
