/*
  # Fix Case-Insensitive Admin Role Checks

  1. Changes
    - Update all RLS policies that check for admin role to use case-insensitive comparison
    - Affects policies on: zone_types, job_sites, work_codes_zone, work_codes_controller, work_codes_doublecheck, controller_manufacturers, report_statuses

  2. Security
    - Maintains existing security model
    - Makes role checks case-insensitive to handle 'Admin' vs 'admin'

  3. Notes
    - Uses LOWER() function for case-insensitive comparison
    - This ensures users with role 'Admin', 'admin', or 'ADMIN' are all treated the same
*/

-- Zone Types policies
DROP POLICY IF EXISTS "Admins can insert zone types" ON zone_types;
CREATE POLICY "Admins can insert zone types"
  ON zone_types
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can update zone types" ON zone_types;
CREATE POLICY "Admins can update zone types"
  ON zone_types
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can delete zone types" ON zone_types;
CREATE POLICY "Admins can delete zone types"
  ON zone_types
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

-- Work Codes Zone policies
DROP POLICY IF EXISTS "Admins can insert work codes" ON work_codes_zone;
CREATE POLICY "Admins can insert work codes"
  ON work_codes_zone
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can update work codes" ON work_codes_zone;
CREATE POLICY "Admins can update work codes"
  ON work_codes_zone
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can delete work codes" ON work_codes_zone;
CREATE POLICY "Admins can delete work codes"
  ON work_codes_zone
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

-- Work Codes Controller policies
DROP POLICY IF EXISTS "Admins can insert controller work codes" ON work_codes_controller;
CREATE POLICY "Admins can insert controller work codes"
  ON work_codes_controller
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can update controller work codes" ON work_codes_controller;
CREATE POLICY "Admins can update controller work codes"
  ON work_codes_controller
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can delete controller work codes" ON work_codes_controller;
CREATE POLICY "Admins can delete controller work codes"
  ON work_codes_controller
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

-- Work Codes Double Check policies
DROP POLICY IF EXISTS "Admins can insert doublecheck work codes" ON work_codes_doublecheck;
CREATE POLICY "Admins can insert doublecheck work codes"
  ON work_codes_doublecheck
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can update doublecheck work codes" ON work_codes_doublecheck;
CREATE POLICY "Admins can update doublecheck work codes"
  ON work_codes_doublecheck
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can delete doublecheck work codes" ON work_codes_doublecheck;
CREATE POLICY "Admins can delete doublecheck work codes"
  ON work_codes_doublecheck
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

-- Controller Manufacturers policies
DROP POLICY IF EXISTS "Admins can insert manufacturers" ON controller_manufacturers;
CREATE POLICY "Admins can insert manufacturers"
  ON controller_manufacturers
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can update manufacturers" ON controller_manufacturers;
CREATE POLICY "Admins can update manufacturers"
  ON controller_manufacturers
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can delete manufacturers" ON controller_manufacturers;
CREATE POLICY "Admins can delete manufacturers"
  ON controller_manufacturers
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

-- Report Statuses policies
DROP POLICY IF EXISTS "Admins can insert report statuses" ON report_statuses;
CREATE POLICY "Admins can insert report statuses"
  ON report_statuses
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can update report statuses" ON report_statuses;
CREATE POLICY "Admins can update report statuses"
  ON report_statuses
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can delete report statuses" ON report_statuses;
CREATE POLICY "Admins can delete report statuses"
  ON report_statuses
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

-- Job Sites policies
DROP POLICY IF EXISTS "Admins and Managers can insert job sites" ON job_sites;
CREATE POLICY "Admins and Managers can insert job sites"
  ON job_sites
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) IN ('admin', 'manager')
    )
  );

DROP POLICY IF EXISTS "Admins and Managers can update job sites" ON job_sites;
CREATE POLICY "Admins and Managers can update job sites"
  ON job_sites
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

DROP POLICY IF EXISTS "Admins and Managers can delete job sites" ON job_sites;
CREATE POLICY "Admins and Managers can delete job sites"
  ON job_sites
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) IN ('admin', 'manager')
    )
  );
