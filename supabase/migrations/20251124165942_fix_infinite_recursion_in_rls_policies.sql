/*
  # Fix Infinite Recursion in User Profiles RLS Policies

  1. Problem
    - Current policies cause infinite recursion by querying user_profiles within user_profiles policies
    
  2. Solution
    - Create a helper function with SECURITY DEFINER to check admin role
    - Update all policies to use this function instead of subqueries
    
  3. Security
    - Function bypasses RLS to avoid recursion
    - Policies still enforce proper access control
*/

-- Create helper function to check if current user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_profiles 
    WHERE id = auth.uid() 
    AND role = 'Admin'
  );
END;
$$;

-- Drop existing policies
DROP POLICY IF EXISTS "Users can read profiles" ON user_profiles;
DROP POLICY IF EXISTS "Users can insert profiles" ON user_profiles;
DROP POLICY IF EXISTS "Users can update profiles" ON user_profiles;
DROP POLICY IF EXISTS "Admins can delete profiles" ON user_profiles;

-- Allow users to read their own profile OR admins to read all profiles
CREATE POLICY "Users can read profiles"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (
    auth.uid() = id OR is_admin()
  );

-- Allow users to insert their own profile OR admins to insert any profile
CREATE POLICY "Users can insert profiles"
  ON user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = id OR is_admin()
  );

-- Allow users to update their own profile OR admins to update any profile
CREATE POLICY "Users can update profiles"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = id OR is_admin()
  )
  WITH CHECK (
    auth.uid() = id OR is_admin()
  );

-- Allow admins to delete any profile (but not their own)
CREATE POLICY "Admins can delete profiles"
  ON user_profiles FOR DELETE
  TO authenticated
  USING (
    auth.uid() != id AND is_admin()
  );