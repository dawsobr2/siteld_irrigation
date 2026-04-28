/*
  # Add Water Meters table and RPZ flag to Properties

  1. New Tables
    - `water_meters`
      - `id` (uuid, primary key)
      - `job_site_id` (uuid, FK to job_sites)
      - `size` (text) - meter size up to 12"
      - `meter_number` (text) - unique meter identifier
      - `notes` (text, nullable) - additional notes
      - `created_at` (timestamptz)

  2. Modified Tables
    - `job_sites`
      - Added `has_rpz` (boolean, default false) - indicates if property has RPZ

  3. Security
    - Enable RLS on `water_meters`
    - Authenticated users can SELECT
    - Admin/Manager can INSERT, UPDATE, DELETE
*/

-- Add has_rpz flag to job_sites
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'job_sites' AND column_name = 'has_rpz'
  ) THEN
    ALTER TABLE job_sites ADD COLUMN has_rpz boolean DEFAULT false;
  END IF;
END $$;

-- Create water_meters table
CREATE TABLE IF NOT EXISTS water_meters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_site_id uuid NOT NULL REFERENCES job_sites(id) ON DELETE CASCADE,
  size text NOT NULL DEFAULT '',
  meter_number text NOT NULL DEFAULT '',
  notes text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE water_meters ENABLE ROW LEVEL SECURITY;

-- RLS policies for water_meters
CREATE POLICY "Authenticated users can view water meters"
  ON water_meters
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins and managers can insert water meters"
  ON water_meters
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) IN ('admin', 'manager')
    )
  );

CREATE POLICY "Admins and managers can update water meters"
  ON water_meters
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

CREATE POLICY "Admins and managers can delete water meters"
  ON water_meters
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) IN ('admin', 'manager')
    )
  );
