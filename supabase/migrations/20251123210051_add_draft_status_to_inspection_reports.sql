/*
  # Add draft status and controller number to inspection reports

  1. Changes
    - Add `is_draft` column to `inspection_reports` table to track unsubmitted reports
    - Add `controller_number` column to `controllers` table to preserve the controller number
    - Update RLS policies to allow authenticated users to manage their own drafts
    - Add index on (user_id, month, is_draft) for efficient draft lookups

  2. Security
    - Users can create, read, update, and delete their own draft reports
    - No changes to submitted report permissions
*/

-- Add is_draft column to inspection_reports
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'inspection_reports' AND column_name = 'is_draft'
  ) THEN
    ALTER TABLE inspection_reports ADD COLUMN is_draft boolean DEFAULT true;
  END IF;
END $$;

-- Add controller_number column to controllers
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'controllers' AND column_name = 'controller_number'
  ) THEN
    ALTER TABLE controllers ADD COLUMN controller_number integer;
  END IF;
END $$;

-- Create index for efficient draft lookups
CREATE INDEX IF NOT EXISTS idx_inspection_reports_draft_lookup 
  ON inspection_reports(user_id, month, is_draft) 
  WHERE is_draft = true;

-- Add policy for users to manage their draft reports
DROP POLICY IF EXISTS "Users can manage own draft reports" ON inspection_reports;
CREATE POLICY "Users can manage own draft reports"
  ON inspection_reports
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id AND is_draft = true)
  WITH CHECK (auth.uid() = user_id AND is_draft = true);

-- Add policy for users to read their draft controllers
DROP POLICY IF EXISTS "Users can read own draft controllers" ON controllers;
CREATE POLICY "Users can read own draft controllers"
  ON controllers
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = controllers.report_id
      AND inspection_reports.user_id = auth.uid()
      AND inspection_reports.is_draft = true
    )
  );

-- Add policy for users to manage their draft controllers
DROP POLICY IF EXISTS "Users can manage own draft controllers" ON controllers;
CREATE POLICY "Users can manage own draft controllers"
  ON controllers
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = controllers.report_id
      AND inspection_reports.user_id = auth.uid()
      AND inspection_reports.is_draft = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = controllers.report_id
      AND inspection_reports.user_id = auth.uid()
      AND inspection_reports.is_draft = true
    )
  );

-- Add policy for users to read their draft zone inspections
DROP POLICY IF EXISTS "Users can read own draft zones" ON zone_inspections;
CREATE POLICY "Users can read own draft zones"
  ON zone_inspections
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM controllers
      JOIN inspection_reports ON inspection_reports.id = controllers.report_id
      WHERE controllers.id = zone_inspections.controller_id
      AND inspection_reports.user_id = auth.uid()
      AND inspection_reports.is_draft = true
    )
  );

-- Add policy for users to manage their draft zone inspections
DROP POLICY IF EXISTS "Users can manage own draft zones" ON zone_inspections;
CREATE POLICY "Users can manage own draft zones"
  ON zone_inspections
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM controllers
      JOIN inspection_reports ON inspection_reports.id = controllers.report_id
      WHERE controllers.id = zone_inspections.controller_id
      AND inspection_reports.user_id = auth.uid()
      AND inspection_reports.is_draft = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM controllers
      JOIN inspection_reports ON inspection_reports.id = controllers.report_id
      WHERE controllers.id = zone_inspections.controller_id
      AND inspection_reports.user_id = auth.uid()
      AND inspection_reports.is_draft = true
    )
  );
