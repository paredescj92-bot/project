/*
# Create EngiMate schema (materials, flashcards, profiles, activity)

1. New Tables
- `profiles` — extended user profile data
  - `id` (uuid, primary key, matches auth.users id)
  - `display_name` (text)
  - `university` (text)
  - `program` (text)
  - `year_level` (text)
  - `created_at` (timestamp)
- `materials` — saved study materials (reviewers, notes)
  - `id` (uuid, primary key)
  - `user_id` (uuid, not null, defaults to the authenticated user)
  - `title` (text, not null)
  - `type` (text: 'reviewer' | 'flashcards' | 'chat' | 'note')
  - `content` (jsonb, structured content of the material)
  - `subject` (text, optional)
  - `created_at` (timestamp)
- `flashcard_decks` — flashcard decks
  - `id` (uuid, primary key)
  - `user_id` (uuid, not null, defaults to the authenticated user)
  - `title` (text, not null)
  - `subject` (text)
  - `card_count` (integer, default 0)
  - `created_at` (timestamp)
- `study_activity` — daily study activity stats
  - `id` (uuid, primary key)
  - `user_id` (uuid, not null, defaults to the authenticated user)
  - `activity_date` (date, not null)
  - `materials_created` (integer, default 0)
  - `cards_reviewed` (integer, default 0)
  - `ai_queries` (integer, default 0)
  - UNIQUE (user_id, activity_date)
2. Security
- Enable RLS on all four tables.
- Grant SELECT/INSERT/UPDATE/DELETE to `authenticated` only (sign-in app).
- Owner-scoped policies on every table using auth.uid().
3. Notes
- `user_id` defaults to `auth.uid()` so client inserts that omit it still pass RLS.
- `profiles.id` references auth.users with ON DELETE CASCADE.
*/

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  university text,
  program text,
  year_level text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  type text NOT NULL DEFAULT 'note',
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  subject text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS flashcard_decks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  subject text,
  card_count integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS study_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  activity_date date NOT NULL DEFAULT CURRENT_DATE,
  materials_created integer NOT NULL DEFAULT 0,
  cards_reviewed integer NOT NULL DEFAULT 0,
  ai_queries integer NOT NULL DEFAULT 0,
  UNIQUE (user_id, activity_date)
);

CREATE INDEX IF NOT EXISTS idx_materials_user ON materials (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_flashcard_decks_user ON flashcard_decks (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_study_activity_user ON study_activity (user_id, activity_date DESC);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE flashcard_decks ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_activity ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON materials TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON flashcard_decks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON study_activity TO authenticated;

DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
CREATE POLICY "Users can view own profile"
ON profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
CREATE POLICY "Users can insert own profile"
ON profiles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile"
ON profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can select own materials" ON materials;
CREATE POLICY "Users can select own materials"
ON materials FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own materials" ON materials;
CREATE POLICY "Users can insert own materials"
ON materials FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own materials" ON materials;
CREATE POLICY "Users can update own materials"
ON materials FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own materials" ON materials;
CREATE POLICY "Users can delete own materials"
ON materials FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can select own decks" ON flashcard_decks;
CREATE POLICY "Users can select own decks"
ON flashcard_decks FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own decks" ON flashcard_decks;
CREATE POLICY "Users can insert own decks"
ON flashcard_decks FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own decks" ON flashcard_decks;
CREATE POLICY "Users can update own decks"
ON flashcard_decks FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own decks" ON flashcard_decks;
CREATE POLICY "Users can delete own decks"
ON flashcard_decks FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can select own activity" ON study_activity;
CREATE POLICY "Users can select own activity"
ON study_activity FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own activity" ON study_activity;
CREATE POLICY "Users can insert own activity"
ON study_activity FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own activity" ON study_activity;
CREATE POLICY "Users can update own activity"
ON study_activity FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);
