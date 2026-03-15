-- ============================================================
-- Migration: Events — add image_url + Supabase Storage bucket
-- Run in: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

-- 1. Add image_url column to events table
-- ============================================================
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS image_url text;


-- 2. Create the Supabase Storage bucket for event images
-- ============================================================
-- Run this in SQL Editor (or via the Supabase Storage UI):

INSERT INTO storage.buckets (id, name, public)
VALUES ('event-images', 'event-images', true)
ON CONFLICT (id) DO NOTHING;


-- 3. Storage RLS policies for event-images bucket
-- ============================================================

-- Allow anyone to read (public bucket)
CREATE POLICY "Public read event images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'event-images');

-- Allow authenticated users to upload
CREATE POLICY "Authenticated users can upload event images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'event-images'
    AND auth.role() = 'authenticated'
  );

-- Allow users to update/delete their own uploads
CREATE POLICY "Users can update their event images"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'event-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can delete their event images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'event-images'
    AND auth.role() = 'authenticated'
  );


-- 4. Ensure events table has all needed columns
-- ============================================================
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS image_url         text,
  ADD COLUMN IF NOT EXISTS registered_count  int DEFAULT 0;

-- 5. Make sure event_registrations table exists
-- ============================================================
CREATE TABLE IF NOT EXISTS event_registrations (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id   uuid REFERENCES events(id) ON DELETE CASCADE NOT NULL,
  user_id    uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  status     text DEFAULT 'registered' CHECK (status IN ('registered','cancelled','attended')),
  created_at timestamptz DEFAULT now(),
  UNIQUE (event_id, user_id)
);

ALTER TABLE event_registrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own registrations"
  ON event_registrations FOR ALL
  USING (auth.uid() = user_id);

CREATE POLICY "Organizers can read registrations for their events"
  ON event_registrations FOR SELECT
  USING (
    auth.uid() = user_id
    OR auth.uid() IN (SELECT organizer_id FROM events WHERE id = event_id)
  );


-- ============================================================
-- ALTERNATIVE: Create storage bucket via Supabase Dashboard UI
-- ============================================================
-- If the SQL above doesn't work for storage (some Supabase plans
-- require using the UI), do this manually:
--
-- 1. Go to Supabase Dashboard → Storage → New Bucket
-- 2. Name: event-images
-- 3. Check "Public bucket" ✓
-- 4. Click Create
--
-- The storage policies above will still apply after bucket creation.
-- ============================================================