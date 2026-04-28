/*
  # Add Manager and Admin update policies to inspection_reports

  1. Problem
    - Managers and Admins can view all inspection reports but cannot update them
    - This prevents the approval/rejection workflow from working because the
      status update is silently blocked by RLS

  2. Security Changes
    - Add UPDATE policy for Managers on `inspection_reports`
    - Add UPDATE policy for Admins on `inspection_reports`
    - Both policies require authenticated role and verified role in user_profiles

  3. Notes
    - Managers need UPDATE to approve/reject reports (set status_id, reviewed_by, etc.)
    - Admins need UPDATE for full administrative control
    - Existing owner-based UPDATE policy remains for field techs editing their own reports
*/

CREATE POLICY "Managers can update all reports"
  ON inspection_reports
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
        AND user_profiles.role = 'Manager'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
        AND user_profiles.role = 'Manager'
    )
  );

CREATE POLICY "Admins can update all reports"
  ON inspection_reports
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