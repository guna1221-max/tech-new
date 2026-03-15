-- ============================================================
-- Migration: Forum enhancements
-- Run in: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

-- 1. Add AI + view columns to forum_questions
-- ============================================================
ALTER TABLE forum_questions
  ADD COLUMN IF NOT EXISTS ai_approved  boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS ai_category  text    DEFAULT 'General',
  ADD COLUMN IF NOT EXISTS views        int     DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_at   timestamptz DEFAULT now();

-- 2. Add AI columns to forum_answers
-- ============================================================
ALTER TABLE forum_answers
  ADD COLUMN IF NOT EXISTS ai_approved boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS ai_flag     text,
  ADD COLUMN IF NOT EXISTS updated_at  timestamptz DEFAULT now();

-- 3. forum_votes table (upvotes for questions and answers)
-- ============================================================
CREATE TABLE IF NOT EXISTS forum_votes (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id   uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  item_type text NOT NULL CHECK (item_type IN ('question', 'answer')),
  item_id   uuid NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE (user_id, item_type, item_id)
);

ALTER TABLE forum_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own votes"
  ON forum_votes FOR ALL
  USING (auth.uid() = user_id);

CREATE POLICY "Anyone can read votes"
  ON forum_votes FOR SELECT
  USING (true);

-- 4. Make sure forum_questions and forum_answers exist with base columns
-- (safe to run even if they already exist)
-- ============================================================
CREATE TABLE IF NOT EXISTS forum_questions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id   uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title       text NOT NULL,
  content     text NOT NULL,
  tags        text[] DEFAULT '{}',
  upvotes     int  DEFAULT 0,
  views       int  DEFAULT 0,
  is_resolved boolean DEFAULT false,
  ai_approved boolean DEFAULT true,
  ai_category text DEFAULT 'General',
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

ALTER TABLE forum_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read questions"
  ON forum_questions FOR SELECT USING (true);

CREATE POLICY "Authors manage their questions"
  ON forum_questions FOR ALL
  USING (auth.uid() = author_id);

-- 5. forum_answers
-- ============================================================
CREATE TABLE IF NOT EXISTS forum_answers (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid REFERENCES forum_questions(id) ON DELETE CASCADE NOT NULL,
  author_id   uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  content     text NOT NULL,
  upvotes     int  DEFAULT 0,
  is_accepted boolean DEFAULT false,
  ai_approved boolean DEFAULT true,
  ai_flag     text,
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

ALTER TABLE forum_answers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read answers"
  ON forum_answers FOR SELECT USING (true);

CREATE POLICY "Authors manage their answers"
  ON forum_answers FOR ALL
  USING (auth.uid() = author_id);

CREATE POLICY "Question authors can accept answers"
  ON forum_answers FOR UPDATE
  USING (
    auth.uid() = author_id
    OR auth.uid() IN (
      SELECT author_id FROM forum_questions WHERE id = question_id
    )
  );

-- 6. Enable Realtime
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE forum_questions;
ALTER PUBLICATION supabase_realtime ADD TABLE forum_answers;
ALTER PUBLICATION supabase_realtime ADD TABLE forum_votes;
