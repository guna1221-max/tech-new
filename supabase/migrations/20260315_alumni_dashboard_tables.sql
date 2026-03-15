-- ============================================================
-- Migration: Alumni Dashboard dynamic tables
-- Run in: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

-- 1. alumni_jobs (job postings by alumni)
-- ============================================================
CREATE TABLE IF NOT EXISTS alumni_jobs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  posted_by    uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title        text NOT NULL,
  company      text NOT NULL,
  location     text DEFAULT '',
  type         text DEFAULT 'full-time'
               CHECK (type IN ('full-time','part-time','internship','contract')),
  description  text DEFAULT '',
  requirements text DEFAULT '',
  apply_link   text DEFAULT '',
  deadline     date,
  active       boolean DEFAULT true,
  created_at   timestamptz DEFAULT now()
);

ALTER TABLE alumni_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Alumni manage their own jobs"
  ON alumni_jobs FOR ALL
  USING (auth.uid() = posted_by);

CREATE POLICY "Everyone can read active jobs"
  ON alumni_jobs FOR SELECT
  USING (active = true);


-- 2. mentorship_requests (students requesting mentorship from alumni)
-- ============================================================
CREATE TABLE IF NOT EXISTS mentorship_requests (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  alumni_id  uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  message    text DEFAULT '',
  topic      text DEFAULT '',
  status     text DEFAULT 'pending'
             CHECK (status IN ('pending','accepted','declined')),
  created_at timestamptz DEFAULT now(),
  UNIQUE (student_id, alumni_id)
);

ALTER TABLE mentorship_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students can create requests"
  ON mentorship_requests FOR INSERT
  WITH CHECK (auth.uid() = student_id);

CREATE POLICY "Both parties can read their requests"
  ON mentorship_requests FOR SELECT
  USING (auth.uid() = student_id OR auth.uid() = alumni_id);

CREATE POLICY "Alumni can update request status"
  ON mentorship_requests FOR UPDATE
  USING (auth.uid() = alumni_id);

CREATE POLICY "Students can delete their requests"
  ON mentorship_requests FOR DELETE
  USING (auth.uid() = student_id);


-- 3. mentorship_relationships (active mentorships after acceptance)
-- ============================================================
CREATE TABLE IF NOT EXISTS mentorship_relationships (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alumni_id  uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  status     text DEFAULT 'active'
             CHECK (status IN ('active','paused','ended')),
  created_at timestamptz DEFAULT now(),
  UNIQUE (alumni_id, student_id)
);

ALTER TABLE mentorship_relationships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Participants can manage their relationships"
  ON mentorship_relationships FOR ALL
  USING (auth.uid() = alumni_id OR auth.uid() = student_id);


-- 4. session_ratings (post-call ratings, dual review)
-- ============================================================
CREATE TABLE IF NOT EXISTS session_ratings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rater_id    uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  rated_id    uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  clarity     int CHECK (clarity BETWEEN 1 AND 5),
  helpfulness int CHECK (helpfulness BETWEEN 1 AND 5),
  engagement  int CHECK (engagement BETWEEN 1 AND 5),
  overall     int CHECK (overall BETWEEN 1 AND 5),
  comment     text DEFAULT '',
  created_at  timestamptz DEFAULT now()
);

ALTER TABLE session_ratings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can submit ratings"
  ON session_ratings FOR INSERT
  WITH CHECK (auth.uid() = rater_id);

CREATE POLICY "Anyone can read ratings"
  ON session_ratings FOR SELECT
  USING (true);


-- 5. workshops (events/workshops hosted by alumni)
-- ============================================================
CREATE TABLE IF NOT EXISTS workshops (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id           uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title             text NOT NULL,
  description       text DEFAULT '',
  topic             text DEFAULT '',
  scheduled_at      timestamptz NOT NULL,
  duration_minutes  int DEFAULT 60,
  max_participants  int DEFAULT 30,
  registered_count  int DEFAULT 0,
  status            text DEFAULT 'upcoming'
                    CHECK (status IN ('upcoming','live','completed','cancelled')),
  tags              text[] DEFAULT '{}',
  location          text DEFAULT '',
  meeting_link      text DEFAULT '',
  created_at        timestamptz DEFAULT now()
);

ALTER TABLE workshops ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Alumni manage their workshops"
  ON workshops FOR ALL
  USING (auth.uid() = host_id);

CREATE POLICY "Everyone can read workshops"
  ON workshops FOR SELECT
  USING (true);


-- 6. Enable Realtime for live notification counts
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE mentorship_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE alumni_jobs;
ALTER PUBLICATION supabase_realtime ADD TABLE workshops;
ALTER PUBLICATION supabase_realtime ADD TABLE session_ratings;
ALTER PUBLICATION supabase_realtime ADD TABLE mentorship_relationships;
