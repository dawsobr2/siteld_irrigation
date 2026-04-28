/*
  # Add Admin Policies for Work Codes Management

  1. Security Changes
    - Add policy for admins to insert work codes
    - Add policy for admins to update work codes
    - Add policy for admins to delete work codes
    
  2. Notes
    - Only users with 'Admin' role in user_profiles table can manage work codes
    - All authenticated users can still read work codes (existing policy)
*/

CREATE POLICY "Admins can insert work codes"
  ON work_codes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );

CREATE POLICY "Admins can update work codes"
  ON work_codes
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );

CREATE POLICY "Admins can delete work codes"
  ON work_codes
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );
