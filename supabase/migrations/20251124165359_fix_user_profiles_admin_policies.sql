/*
  # Fix User Profiles RLS Policies for Admin Access

  1. Security Changes
    - Update SELECT policy to allow Admins to view all profiles
    - Update INSERT policy to allow Admins to create profiles for new users
    - Keep existing policies for regular users
    
  2. Notes
    - Admins need full access to manage all user profiles
    - Regular users can still only see/manage their own profile
*/

-- Drop existing policies
DROP POLICY IF EXISTS "Users can read own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON user_profiles;
DROP POLICY IF EXISTS "Admins can update any profile" ON user_profiles;

-- Allow users to read their own profile OR admins to read all profiles
CREATE POLICY "Users can read profiles"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (
    auth.uid() = id 
    OR 
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role = 'Admin'
    )
  );

-- Allow users to insert their own profile OR admins to insert any profile
CREATE POLICY "Users can insert profiles"
  ON user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = id 
    OR 
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role = 'Admin'
    )
  );

-- Allow users to update their own profile OR admins to update any profile
CREATE POLICY "Users can update profiles"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = id 
    OR 
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role = 'Admin'
    )
  )
  WITH CHECK (
    auth.uid() = id 
    OR 
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role = 'Admin'
    )
  );

-- Allow admins to delete any profile (but not their own)
CREATE POLICY "Admins can delete profiles"
  ON user_profiles FOR DELETE
  TO authenticated
  USING (
    auth.uid() != id 
    AND 
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role = 'Admin'
    )
  );