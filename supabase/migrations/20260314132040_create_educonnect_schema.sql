-- Call history for video calls
CREATE TABLE IF NOT EXISTS call_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_a uuid REFERENCES profiles(id),
  participant_b uuid REFERENCES profiles(id),
  started_at timestamptz,
  ended_at timestamptz,
  duration_seconds int,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE call_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants can view their call history"
  ON call_history FOR SELECT
  USING (auth.uid() = participant_a OR auth.uid() = participant_b);
CREATE POLICY "Participants can insert their call history"
  ON call_history FOR INSERT
  WITH CHECK (auth.uid() = participant_a OR auth.uid() = participant_b);
/*
  # EduConnect - AI Alumni Intelligence Network Schema

  ## Overview
  Complete database schema for the alumni-student mentorship platform with AI features.

  ## 1. New Tables
  
  ### Core User Tables
    - `profiles` - Extended user profiles for all users
      - `id` (uuid, FK to auth.users)
      - `email` (text)
      - `full_name` (text)
      - `role` (text: 'student', 'alumni', 'admin')
      - `avatar_url` (text)
      - `bio` (text)
      - `linkedin_url` (text)
      - `phone` (text)
      - `location` (text)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `student_profiles` - Additional student information
      - `id` (uuid, primary key)
      - `user_id` (uuid, FK to profiles)
      - `department` (text)
      - `year_of_study` (integer)
      - `enrollment_year` (integer)
      - `skills` (text[])
      - `interests` (text[])
      - `career_goals` (text)
      - `resume_url` (text)
      - `cgpa` (numeric)
      - `created_at` (timestamptz)
    
    - `alumni_profiles` - Additional alumni information
      - `id` (uuid, primary key)
      - `user_id` (uuid, FK to profiles)
      - `graduation_year` (integer)
      - `degree` (text)
      - `department` (text)
      - `company` (text)
      - `job_title` (text)
      - `industry` (text)
      - `skills` (text[])
      - `experience_years` (integer)
      - `is_verified` (boolean)
      - `mentor_availability` (boolean)
      - `mentorship_hours` (integer)
      - `reputation_score` (numeric)
      - `created_at` (timestamptz)
  
  ### Mentorship System
    - `mentorship_requests` - Mentorship connection requests
      - `id` (uuid, primary key)
      - `student_id` (uuid, FK to profiles)
      - `alumni_id` (uuid, FK to profiles)
      - `status` (text: 'pending', 'accepted', 'rejected', 'completed')
      - `message` (text)
      - `topic` (text)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `mentorship_sessions` - Scheduled mentorship sessions
      - `id` (uuid, primary key)
      - `request_id` (uuid, FK to mentorship_requests)
      - `student_id` (uuid, FK to profiles)
      - `alumni_id` (uuid, FK to profiles)
      - `session_type` (text: 'chat', 'video', 'workshop')
      - `scheduled_at` (timestamptz)
      - `duration_minutes` (integer)
      - `status` (text: 'scheduled', 'completed', 'cancelled')
      - `meeting_link` (text)
      - `notes` (text)
      - `transcript` (text)
      - `ai_summary` (text)
      - `created_at` (timestamptz)
  
  ### Chat System
    - `chat_conversations` - Chat threads between users
      - `id` (uuid, primary key)
      - `participant_1` (uuid, FK to profiles)
      - `participant_2` (uuid, FK to profiles)
      - `last_message_at` (timestamptz)
      - `created_at` (timestamptz)
    
    - `chat_messages` - Individual chat messages
      - `id` (uuid, primary key)
      - `conversation_id` (uuid, FK to chat_conversations)
      - `sender_id` (uuid, FK to profiles)
      - `message` (text)
      - `message_type` (text: 'text', 'file', 'voice')
      - `file_url` (text)
      - `is_read` (boolean)
      - `created_at` (timestamptz)
  
  ### Q&A Forum (Quora-style)
    - `forum_questions` - Questions posted by students
      - `id` (uuid, primary key)
      - `author_id` (uuid, FK to profiles)
      - `title` (text)
      - `content` (text)
      - `tags` (text[])
      - `views` (integer)
      - `upvotes` (integer)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `forum_answers` - Answers to questions
      - `id` (uuid, primary key)
      - `question_id` (uuid, FK to forum_questions)
      - `author_id` (uuid, FK to profiles)
      - `content` (text)
      - `upvotes` (integer)
      - `is_accepted` (boolean)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `forum_votes` - Track upvotes
      - `id` (uuid, primary key)
      - `user_id` (uuid, FK to profiles)
      - `item_type` (text: 'question', 'answer')
      - `item_id` (uuid)
      - `created_at` (timestamptz)
  
  ### Knowledge Library
    - `knowledge_notes` - Notes and resources
      - `id` (uuid, primary key)
      - `author_id` (uuid, FK to profiles)
      - `title` (text)
      - `content` (text)
      - `topic` (text)
      - `tags` (text[])
      - `source_type` (text: 'manual', 'ai_generated', 'meeting_summary')
      - `source_session_id` (uuid, nullable)
      - `views` (integer)
      - `is_featured` (boolean)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
  
  ### Events & Workshops
    - `events` - Workshops and webinars
      - `id` (uuid, primary key)
      - `organizer_id` (uuid, FK to profiles)
      - `title` (text)
      - `description` (text)
      - `event_type` (text: 'workshop', 'webinar', 'talk', 'networking')
      - `scheduled_at` (timestamptz)
      - `duration_minutes` (integer)
      - `meeting_link` (text)
      - `max_participants` (integer)
      - `tags` (text[])
      - `is_published` (boolean)
      - `created_at` (timestamptz)
    
    - `event_registrations` - Track event attendees
      - `id` (uuid, primary key)
      - `event_id` (uuid, FK to events)
      - `user_id` (uuid, FK to profiles)
      - `status` (text: 'registered', 'attended', 'cancelled')
      - `registered_at` (timestamptz)
  
  ### Opportunities
    - `opportunities` - Jobs and internships
      - `id` (uuid, primary key)
      - `posted_by` (uuid, FK to profiles)
      - `title` (text)
      - `description` (text)
      - `opportunity_type` (text: 'internship', 'job', 'project', 'research')
      - `company` (text)
      - `location` (text)
      - `required_skills` (text[])
      - `application_url` (text)
      - `deadline` (timestamptz)
      - `is_active` (boolean)
      - `created_at` (timestamptz)
    
    - `opportunity_applications` - Track applications
      - `id` (uuid, primary key)
      - `opportunity_id` (uuid, FK to opportunities)
      - `user_id` (uuid, FK to profiles)
      - `status` (text: 'applied', 'reviewing', 'accepted', 'rejected')
      - `cover_letter` (text)
      - `applied_at` (timestamptz)
  
  ### Rating System
    - `mentor_ratings` - Student ratings for mentors
      - `id` (uuid, primary key)
      - `session_id` (uuid, FK to mentorship_sessions)
      - `student_id` (uuid, FK to profiles)
      - `alumni_id` (uuid, FK to profiles)
      - `knowledge_rating` (integer)
      - `clarity_rating` (integer)
      - `helpfulness_rating` (integer)
      - `overall_rating` (numeric)
      - `feedback` (text)
      - `created_at` (timestamptz)
    
    - `ai_interaction_scores` - AI-generated engagement scores
      - `id` (uuid, primary key)
      - `session_id` (uuid, FK to mentorship_sessions)
      - `student_id` (uuid, FK to profiles)
      - `alumni_id` (uuid, FK to profiles)
      - `mentor_score` (numeric)
      - `student_engagement_score` (numeric)
      - `communication_quality` (numeric)
      - `ai_analysis` (jsonb)
      - `created_at` (timestamptz)
  
  ### Gamification
    - `badges` - Achievement badges
      - `id` (uuid, primary key)
      - `name` (text)
      - `description` (text)
      - `icon` (text)
      - `criteria` (text)
      - `created_at` (timestamptz)
    
    - `user_badges` - Badges earned by users
      - `id` (uuid, primary key)
      - `user_id` (uuid, FK to profiles)
      - `badge_id` (uuid, FK to badges)
      - `earned_at` (timestamptz)
  
  ### Analytics
    - `platform_analytics` - System-wide metrics
      - `id` (uuid, primary key)
      - `metric_name` (text)
      - `metric_value` (numeric)
      - `metric_data` (jsonb)
      - `recorded_at` (timestamptz)

  ## 2. Security
  Enable RLS on all tables and create appropriate policies for each role.

  ## 3. Indexes
  Create indexes for frequently queried columns to optimize performance.
*/

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('student', 'alumni', 'admin')),
  avatar_url text,
  bio text,
  linkedin_url text,
  phone text,
  location text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create student profiles table
CREATE TABLE IF NOT EXISTS student_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
  department text,
  year_of_study integer,
  enrollment_year integer,
  skills text[] DEFAULT '{}',
  interests text[] DEFAULT '{}',
  career_goals text,
  resume_url text,
  cgpa numeric,
  created_at timestamptz DEFAULT now()
);

-- Create alumni profiles table
CREATE TABLE IF NOT EXISTS alumni_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
  graduation_year integer,
  degree text,
  department text,
  company text,
  job_title text,
  industry text,
  skills text[] DEFAULT '{}',
  experience_years integer DEFAULT 0,
  is_verified boolean DEFAULT false,
  mentor_availability boolean DEFAULT true,
  mentorship_hours integer DEFAULT 0,
  reputation_score numeric DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Create mentorship requests table
CREATE TABLE IF NOT EXISTS mentorship_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  alumni_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'completed')),
  message text,
  topic text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create mentorship sessions table
CREATE TABLE IF NOT EXISTS mentorship_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid REFERENCES mentorship_requests(id) ON DELETE SET NULL,
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  alumni_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  session_type text DEFAULT 'chat' CHECK (session_type IN ('chat', 'video', 'workshop')),
  scheduled_at timestamptz,
  duration_minutes integer DEFAULT 30,
  status text DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
  meeting_link text,
  notes text,
  transcript text,
  ai_summary text,
  created_at timestamptz DEFAULT now()
);

-- Create chat conversations table
CREATE TABLE IF NOT EXISTS chat_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_1 uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  participant_2 uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  last_message_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  UNIQUE(participant_1, participant_2)
);

-- Create chat messages table
CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid REFERENCES chat_conversations(id) ON DELETE CASCADE NOT NULL,
  sender_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  message text NOT NULL,
  message_type text DEFAULT 'text' CHECK (message_type IN ('text', 'file', 'voice')),
  file_url text,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Create forum questions table
CREATE TABLE IF NOT EXISTS forum_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  content text NOT NULL,
  tags text[] DEFAULT '{}',
  views integer DEFAULT 0,
  upvotes integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create forum answers table
CREATE TABLE IF NOT EXISTS forum_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid REFERENCES forum_questions(id) ON DELETE CASCADE NOT NULL,
  author_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  content text NOT NULL,
  upvotes integer DEFAULT 0,
  is_accepted boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create forum votes table
CREATE TABLE IF NOT EXISTS forum_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  item_type text NOT NULL CHECK (item_type IN ('question', 'answer')),
  item_id uuid NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, item_type, item_id)
);

-- Create knowledge notes table
CREATE TABLE IF NOT EXISTS knowledge_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  content text NOT NULL,
  topic text,
  tags text[] DEFAULT '{}',
  source_type text DEFAULT 'manual' CHECK (source_type IN ('manual', 'ai_generated', 'meeting_summary')),
  source_session_id uuid REFERENCES mentorship_sessions(id) ON DELETE SET NULL,
  views integer DEFAULT 0,
  is_featured boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create events table
CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  event_type text DEFAULT 'workshop' CHECK (event_type IN ('workshop', 'webinar', 'talk', 'networking')),
  scheduled_at timestamptz NOT NULL,
  duration_minutes integer DEFAULT 60,
  meeting_link text,
  max_participants integer,
  tags text[] DEFAULT '{}',
  is_published boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Create event registrations table
CREATE TABLE IF NOT EXISTS event_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  status text DEFAULT 'registered' CHECK (status IN ('registered', 'attended', 'cancelled')),
  registered_at timestamptz DEFAULT now(),
  UNIQUE(event_id, user_id)
);

-- Create opportunities table
CREATE TABLE IF NOT EXISTS opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  posted_by uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  opportunity_type text DEFAULT 'internship' CHECK (opportunity_type IN ('internship', 'job', 'project', 'research')),
  company text NOT NULL,
  location text,
  required_skills text[] DEFAULT '{}',
  application_url text,
  deadline timestamptz,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Create opportunity applications table
CREATE TABLE IF NOT EXISTS opportunity_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id uuid REFERENCES opportunities(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  status text DEFAULT 'applied' CHECK (status IN ('applied', 'reviewing', 'accepted', 'rejected')),
  cover_letter text,
  applied_at timestamptz DEFAULT now(),
  UNIQUE(opportunity_id, user_id)
);

-- Create mentor ratings table
CREATE TABLE IF NOT EXISTS mentor_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES mentorship_sessions(id) ON DELETE CASCADE NOT NULL,
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  alumni_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  knowledge_rating integer CHECK (knowledge_rating BETWEEN 1 AND 5),
  clarity_rating integer CHECK (clarity_rating BETWEEN 1 AND 5),
  helpfulness_rating integer CHECK (helpfulness_rating BETWEEN 1 AND 5),
  overall_rating numeric,
  feedback text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(session_id, student_id)
);

-- Create AI interaction scores table
CREATE TABLE IF NOT EXISTS ai_interaction_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES mentorship_sessions(id) ON DELETE CASCADE,
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  alumni_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  mentor_score numeric DEFAULT 0,
  student_engagement_score numeric DEFAULT 0,
  communication_quality numeric DEFAULT 0,
  ai_analysis jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

-- Create badges table
CREATE TABLE IF NOT EXISTS badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text NOT NULL,
  icon text,
  criteria text,
  created_at timestamptz DEFAULT now()
);

-- Create user badges table
CREATE TABLE IF NOT EXISTS user_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  badge_id uuid REFERENCES badges(id) ON DELETE CASCADE NOT NULL,
  earned_at timestamptz DEFAULT now(),
  UNIQUE(user_id, badge_id)
);

-- Create platform analytics table
CREATE TABLE IF NOT EXISTS platform_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  metric_name text NOT NULL,
  metric_value numeric DEFAULT 0,
  metric_data jsonb DEFAULT '{}',
  recorded_at timestamptz DEFAULT now()
);

-- Enable Row Level Security on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE alumni_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE mentorship_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE mentorship_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE forum_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE forum_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE forum_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE opportunity_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE mentor_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_interaction_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_analytics ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Student profiles policies
CREATE POLICY "Anyone can view student profiles"
  ON student_profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Students can manage own profile"
  ON student_profiles FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Alumni profiles policies
CREATE POLICY "Anyone can view alumni profiles"
  ON alumni_profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Alumni can manage own profile"
  ON alumni_profiles FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Mentorship requests policies
CREATE POLICY "Users can view own mentorship requests"
  ON mentorship_requests FOR SELECT
  TO authenticated
  USING (student_id = auth.uid() OR alumni_id = auth.uid());

CREATE POLICY "Students can create mentorship requests"
  ON mentorship_requests FOR INSERT
  TO authenticated
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Participants can update mentorship requests"
  ON mentorship_requests FOR UPDATE
  TO authenticated
  USING (student_id = auth.uid() OR alumni_id = auth.uid())
  WITH CHECK (student_id = auth.uid() OR alumni_id = auth.uid());

-- Mentorship sessions policies
CREATE POLICY "Participants can view own sessions"
  ON mentorship_sessions FOR SELECT
  TO authenticated
  USING (student_id = auth.uid() OR alumni_id = auth.uid());

CREATE POLICY "Alumni can create sessions"
  ON mentorship_sessions FOR INSERT
  TO authenticated
  WITH CHECK (alumni_id = auth.uid());

CREATE POLICY "Participants can update sessions"
  ON mentorship_sessions FOR UPDATE
  TO authenticated
  USING (student_id = auth.uid() OR alumni_id = auth.uid())
  WITH CHECK (student_id = auth.uid() OR alumni_id = auth.uid());

-- Chat conversations policies
CREATE POLICY "Participants can view conversations"
  ON chat_conversations FOR SELECT
  TO authenticated
  USING (participant_1 = auth.uid() OR participant_2 = auth.uid());

CREATE POLICY "Users can create conversations"
  ON chat_conversations FOR INSERT
  TO authenticated
  WITH CHECK (participant_1 = auth.uid() OR participant_2 = auth.uid());

-- Chat messages policies
CREATE POLICY "Participants can view messages"
  ON chat_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chat_conversations
      WHERE chat_conversations.id = conversation_id
      AND (participant_1 = auth.uid() OR participant_2 = auth.uid())
    )
  );

CREATE POLICY "Users can send messages"
  ON chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (sender_id = auth.uid());

CREATE POLICY "Users can update own messages"
  ON chat_messages FOR UPDATE
  TO authenticated
  USING (sender_id = auth.uid())
  WITH CHECK (sender_id = auth.uid());

-- Forum questions policies
CREATE POLICY "Anyone can view questions"
  ON forum_questions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create questions"
  ON forum_questions FOR INSERT
  TO authenticated
  WITH CHECK (author_id = auth.uid());

CREATE POLICY "Authors can update own questions"
  ON forum_questions FOR UPDATE
  TO authenticated
  USING (author_id = auth.uid())
  WITH CHECK (author_id = auth.uid());

-- Forum answers policies
CREATE POLICY "Anyone can view answers"
  ON forum_answers FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create answers"
  ON forum_answers FOR INSERT
  TO authenticated
  WITH CHECK (author_id = auth.uid());

CREATE POLICY "Authors can update own answers"
  ON forum_answers FOR UPDATE
  TO authenticated
  USING (author_id = auth.uid())
  WITH CHECK (author_id = auth.uid());

-- Forum votes policies
CREATE POLICY "Users can view all votes"
  ON forum_votes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can manage own votes"
  ON forum_votes FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Knowledge notes policies
CREATE POLICY "Anyone can view published notes"
  ON knowledge_notes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create notes"
  ON knowledge_notes FOR INSERT
  TO authenticated
  WITH CHECK (author_id = auth.uid());

CREATE POLICY "Authors can update own notes"
  ON knowledge_notes FOR UPDATE
  TO authenticated
  USING (author_id = auth.uid())
  WITH CHECK (author_id = auth.uid());

-- Events policies
CREATE POLICY "Anyone can view published events"
  ON events FOR SELECT
  TO authenticated
  USING (is_published = true);

CREATE POLICY "Authenticated users can create events"
  ON events FOR INSERT
  TO authenticated
  WITH CHECK (organizer_id = auth.uid());

CREATE POLICY "Organizers can update own events"
  ON events FOR UPDATE
  TO authenticated
  USING (organizer_id = auth.uid())
  WITH CHECK (organizer_id = auth.uid());

-- Event registrations policies
CREATE POLICY "Users can view own registrations"
  ON event_registrations FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can register for events"
  ON event_registrations FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own registrations"
  ON event_registrations FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Opportunities policies
CREATE POLICY "Anyone can view active opportunities"
  ON opportunities FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Authenticated users can create opportunities"
  ON opportunities FOR INSERT
  TO authenticated
  WITH CHECK (posted_by = auth.uid());

CREATE POLICY "Posters can update own opportunities"
  ON opportunities FOR UPDATE
  TO authenticated
  USING (posted_by = auth.uid())
  WITH CHECK (posted_by = auth.uid());

-- Opportunity applications policies
CREATE POLICY "Users can view own applications"
  ON opportunity_applications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can apply to opportunities"
  ON opportunity_applications FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Mentor ratings policies
CREATE POLICY "Participants can view ratings"
  ON mentor_ratings FOR SELECT
  TO authenticated
  USING (student_id = auth.uid() OR alumni_id = auth.uid());

CREATE POLICY "Students can rate mentors"
  ON mentor_ratings FOR INSERT
  TO authenticated
  WITH CHECK (student_id = auth.uid());

-- AI interaction scores policies
CREATE POLICY "Participants can view AI scores"
  ON ai_interaction_scores FOR SELECT
  TO authenticated
  USING (student_id = auth.uid() OR alumni_id = auth.uid());

-- Badges policies
CREATE POLICY "Anyone can view badges"
  ON badges FOR SELECT
  TO authenticated
  USING (true);

-- User badges policies
CREATE POLICY "Anyone can view user badges"
  ON user_badges FOR SELECT
  TO authenticated
  USING (true);

-- Platform analytics policies
CREATE POLICY "Admins can view analytics"
  ON platform_analytics FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);
CREATE INDEX IF NOT EXISTS idx_student_profiles_user_id ON student_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_alumni_profiles_user_id ON alumni_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_alumni_profiles_skills ON alumni_profiles USING gin(skills);
CREATE INDEX IF NOT EXISTS idx_mentorship_requests_student ON mentorship_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_mentorship_requests_alumni ON mentorship_requests(alumni_id);
CREATE INDEX IF NOT EXISTS idx_mentorship_requests_status ON mentorship_requests(status);
CREATE INDEX IF NOT EXISTS idx_chat_messages_conversation ON chat_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_forum_questions_author ON forum_questions(author_id);
CREATE INDEX IF NOT EXISTS idx_forum_answers_question ON forum_answers(question_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_notes_topic ON knowledge_notes(topic);
CREATE INDEX IF NOT EXISTS idx_knowledge_notes_tags ON knowledge_notes USING gin(tags);
CREATE INDEX IF NOT EXISTS idx_events_scheduled ON events(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_opportunities_active ON opportunities(is_active);

-- Insert some initial badges
INSERT INTO badges (name, description, icon, criteria) VALUES
  ('Mentor Champion', 'Completed 10+ mentorship sessions', '🏆', 'Complete 10 mentorship sessions'),
  ('Knowledge Contributor', 'Shared 5+ valuable resources', '📚', 'Upload 5 knowledge notes'),
  ('Community Leader', 'Answered 20+ forum questions', '⭐', 'Answer 20 forum questions'),
  ('Workshop Host', 'Conducted 3+ workshops', '🎓', 'Host 3 workshops'),
  ('Rising Star', 'Received 50+ upvotes', '🌟', 'Get 50 upvotes across forum'),
  ('Career Guide', 'Helped 5+ students find opportunities', '🎯', 'Help 5 students')
ON CONFLICT (name) DO NOTHING;