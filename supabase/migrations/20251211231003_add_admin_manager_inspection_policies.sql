/*
  # Add Admin and Manager policies for inspection reports

  1. Changes
    - Add SELECT policy for Admins to view all inspection reports
    - Add SELECT policy for Managers to view all inspection reports
    - Add DELETE policy for Admins to delete any inspection report
    
  2. Security
    - Admins can view and delete all inspection reports
    - Managers can view all inspection reports
    - Regular users continue to only see their own reports (existing policy)
*/

CREATE POLICY "Admins can view all reports"
  ON inspection_reports
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );

CREATE POLICY "Managers can view all reports"
  ON inspection_reports
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Manager'
    )
  );

CREATE POLICY "Admins can delete any report"
  ON inspection_reports
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );