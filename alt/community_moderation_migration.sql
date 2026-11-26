-- Migration: community moderation
-- Run this in the Supabase SQL Editor

-- 1. Add links_approved column to community_comments
ALTER TABLE public.community_comments
  ADD COLUMN IF NOT EXISTS links_approved boolean NOT NULL DEFAULT false;

-- 2. Allow admins to update ANY comment (for link approval / moderation)
DROP POLICY IF EXISTS "admin_update_community_comments" ON public.community_comments;
CREATE POLICY "admin_update_community_comments" ON public.community_comments
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );
