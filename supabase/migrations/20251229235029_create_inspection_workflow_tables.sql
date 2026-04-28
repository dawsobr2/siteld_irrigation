/*
  # Create Inspection Workflow Tables

  1. New Tables
    - `doublecheck_failure_codes` - Codes for double check device failures
      - `id` (uuid, primary key)
      - `code` (text, unique) - Code identifier
      - `description` (text) - Description of the failure
      - `is_default` (boolean) - Whether this is a default code
      - `created_at` (timestamptz)
    
    - `controller_inspections` - Tracks controller inspections per report
      - `id` (uuid, primary key)
      - `report_id` (uuid, references inspection_reports)
      - `controller_id` (uuid, references controllers)
      - `failure_codes` (text[], array) - Selected failure codes
      - `notes` (text) - Additional notes about failures
      - `created_at` (timestamptz)
    
    - `doublecheck_inspections` - Tracks double check inspections per report
      - `id` (uuid, primary key)
      - `report_id` (uuid, references inspection_reports)
      - `doublecheck_id` (uuid, references double_checks)
      - `failure_codes` (text[], array) - Selected failure codes
      - `notes` (text) - Additional notes about failures
      - `photo_urls` (text[], array) - Photos of failures
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on all new tables
    - Add policies for authenticated users
*/

-- Create doublecheck_failure_codes table
CREATE TABLE IF NOT EXISTS doublecheck_failure_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  description text NOT NULL,
  is_default boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE doublecheck_failure_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read doublecheck failure codes"
  ON doublecheck_failure_codes
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can insert doublecheck failure codes"
  ON doublecheck_failure_codes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );

CREATE POLICY "Admins can update doublecheck failure codes"
  ON doublecheck_failure_codes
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

CREATE POLICY "Admins can delete doublecheck failure codes"
  ON doublecheck_failure_codes
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );

-- Insert default doublecheck failure codes
INSERT INTO doublecheck_failure_codes (code, description, is_default) VALUES
  ('NO_ISSUES', 'No Issues Found', true),
  ('LEAKING', 'Device is leaking', false),
  ('VALVE_STUCK', 'Check valve stuck or not functioning', false),
  ('PRESSURE_ISSUE', 'Pressure reading abnormal', false),
  ('DAMAGED', 'Physical damage to device', false),
  ('NEEDS_REPLACEMENT', 'Device needs replacement', false),
  ('TEST_FAILED', 'Failed backflow test', false),
  ('DEBRIS', 'Debris or contamination present', false)
ON CONFLICT (code) DO NOTHING;

-- Create controller_inspections table
CREATE TABLE IF NOT EXISTS controller_inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid REFERENCES inspection_reports(id) ON DELETE CASCADE NOT NULL,
  controller_id uuid REFERENCES controllers(id) ON DELETE CASCADE NOT NULL,
  failure_codes text[] DEFAULT '{}',
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE controller_inspections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read controller inspections from own reports"
  ON controller_inspections
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = controller_inspections.report_id
      AND inspection_reports.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert controller inspections to own reports"
  ON controller_inspections
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = controller_inspections.report_id
      AND inspection_reports.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update controller inspections from own reports"
  ON controller_inspections
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = controller_inspections.report_id
      AND inspection_reports.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = controller_inspections.report_id
      AND inspection_reports.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete controller inspections from own reports"
  ON controller_inspections
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = controller_inspections.report_id
      AND inspection_reports.user_id = auth.uid()
    )
  );

-- Create doublecheck_inspections table
CREATE TABLE IF NOT EXISTS doublecheck_inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid REFERENCES inspection_reports(id) ON DELETE CASCADE NOT NULL,
  doublecheck_id uuid REFERENCES double_checks(id) ON DELETE CASCADE NOT NULL,
  failure_codes text[] DEFAULT '{}',
  notes text DEFAULT '',
  photo_urls text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE doublecheck_inspections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read doublecheck inspections from own reports"
  ON doublecheck_inspections
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = doublecheck_inspections.report_id
      AND inspection_reports.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert doublecheck inspections to own reports"
  ON doublecheck_inspections
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = doublecheck_inspections.report_id
      AND inspection_reports.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update doublecheck inspections from own reports"
  ON doublecheck_inspections
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = doublecheck_inspections.report_id
      AND inspection_reports.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = doublecheck_inspections.report_id
      AND inspection_reports.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete doublecheck inspections from own reports"
  ON doublecheck_inspections
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = doublecheck_inspections.report_id
      AND inspection_reports.user_id = auth.uid()
    )
  );
