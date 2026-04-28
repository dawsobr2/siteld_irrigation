/*
  # Fix RLS policies for double_checks table - Case sensitivity issue

  1. Changes
    - Drop existing RLS policies for double_checks table
    - Recreate policies with case-insensitive role comparison
    - Use LOWER() function to normalize role comparison

  2. Security
    - Maintains same security model (Admin and Manager access)
    - Fixes issue where 'Admin' (capital A) was not matching 'admin' in policy
*/

-- Drop existing policies
DROP POLICY IF EXISTS "Admin and Manager users can insert double checks" ON double_checks;
DROP POLICY IF EXISTS "Admin and Manager users can update double checks" ON double_checks;
DROP POLICY IF EXISTS "Admin and Manager users can delete double checks" ON double_checks;

-- Recreate policies with case-insensitive role comparison
CREATE POLICY "Admin and Manager users can insert double checks"
  ON double_checks
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) IN ('admin', 'manager')
    )
  );

CREATE POLICY "Admin and Manager users can update double checks"
  ON double_checks
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) IN ('admin', 'manager')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) IN ('admin', 'manager')
    )
  );

CREATE POLICY "Admin and Manager users can delete double checks"
  ON double_checks
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) IN ('admin', 'manager')
    )
  );

-- Fix storage policies as well
DROP POLICY IF EXISTS "Admin and Manager can upload double check photos" ON storage.objects;
DROP POLICY IF EXISTS "Admin and Manager can update double check photos" ON storage.objects;
DROP POLICY IF EXISTS "Admin and Manager can delete double check photos" ON storage.objects;

CREATE POLICY "Admin and Manager can upload double check photos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'double-check-photos' AND
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) IN ('admin', 'manager')
    )
  );

CREATE POLICY "Admin and Manager can update double check photos"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'double-check-photos' AND
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) IN ('admin', 'manager')
    )
  )
  WITH CHECK (
    bucket_id = 'double-check-photos' AND
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) IN ('admin', 'manager')
    )
  );

CREATE POLICY "Admin and Manager can delete double check photos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'double-check-photos' AND
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) IN ('admin', 'manager')
    )
  );
