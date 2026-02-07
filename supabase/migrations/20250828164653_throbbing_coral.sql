/*
  # Fix RLS policies for user registration and data access

  1. Security Updates
    - Add INSERT policy for users table to allow user registration
    - Update existing policies to use proper auth.uid() function
    - Ensure all tables have proper RLS policies for authenticated users

  2. Policy Changes
    - Allow authenticated users to insert their own user records
    - Allow users to read/update their own data across all tables
*/

-- Fix users table policies
DROP POLICY IF EXISTS "Users can read own data" ON users;
DROP POLICY IF EXISTS "Users can update own data" ON users;

-- Allow users to insert their own profile during registration
CREATE POLICY "Users can insert own profile"
  ON users
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Allow users to read their own profile
CREATE POLICY "Users can read own profile"
  ON users
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Allow users to update their own profile
CREATE POLICY "Users can update own profile"
  ON users
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);

-- Fix prompts table policies
DROP POLICY IF EXISTS "Users can read own prompts" ON prompts;
DROP POLICY IF EXISTS "Users can insert own prompts" ON prompts;
DROP POLICY IF EXISTS "Users can update own prompts" ON prompts;

CREATE POLICY "Users can read own prompts"
  ON prompts
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own prompts"
  ON prompts
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own prompts"
  ON prompts
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- Fix responses table policies
DROP POLICY IF EXISTS "Users can read own responses" ON responses;
DROP POLICY IF EXISTS "Users can insert own responses" ON responses;
DROP POLICY IF EXISTS "Users can update own responses" ON responses;

CREATE POLICY "Users can read own responses"
  ON responses
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own responses"
  ON responses
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own responses"
  ON responses
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- Fix chapters table policies
DROP POLICY IF EXISTS "Users can read own chapters" ON chapters;
DROP POLICY IF EXISTS "Users can insert own chapters" ON chapters;
DROP POLICY IF EXISTS "Users can update own chapters" ON chapters;

CREATE POLICY "Users can read own chapters"
  ON chapters
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own chapters"
  ON chapters
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own chapters"
  ON chapters
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- Fix shared_content table policies
DROP POLICY IF EXISTS "Users can read shared content they created" ON shared_content;
DROP POLICY IF EXISTS "Users can insert shared content" ON shared_content;

CREATE POLICY "Users can read shared content they created"
  ON shared_content
  FOR SELECT
  TO authenticated
  USING (auth.uid() = shared_by);

CREATE POLICY "Users can insert shared content"
  ON shared_content
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = shared_by);