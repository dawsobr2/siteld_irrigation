/*
  # Add Controller Settings and Failure Codes

  1. New Tables
    - `controller_failure_codes`
      - `id` (uuid, primary key)
      - `code` (text, unique) - The failure code name
      - `description` (text) - Description of the failure
      - `is_default` (boolean) - Whether this is a default code
      - `created_at` (timestamptz)
  
  2. Schema Changes to `controllers` Table
    - Add `water_days_of_week` (text array) - Days when irrigation runs (Sun-Sat)
    - Add `water_start_times` (jsonb) - Array of start times with durations
    - Add `gps_location` (jsonb) - GPS coordinates {latitude, longitude}
  
  3. Security
    - Enable RLS on `controller_failure_codes` table
    - Add policies for authenticated users to read failure codes
    - Add policies for admins to manage failure codes
  
  4. Initial Data
    - Pre-populate with default failure codes:
      - RPZ Failure
      - Controller Failure
      - Mainline Leak
      - System Failure
      - Wiring Issues
      - Freeze Sensor Failure
      - Leaks detected
*/

CREATE TABLE IF NOT EXISTS controller_failure_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  description text NOT NULL,
  is_default boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE controller_failure_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read controller failure codes"
  ON controller_failure_codes
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can insert controller failure codes"
  ON controller_failure_codes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );

CREATE POLICY "Admins can update controller failure codes"
  ON controller_failure_codes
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

CREATE POLICY "Admins can delete controller failure codes"
  ON controller_failure_codes
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'controllers' AND column_name = 'water_days_of_week'
  ) THEN
    ALTER TABLE controllers ADD COLUMN water_days_of_week text[] DEFAULT '{}';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'controllers' AND column_name = 'water_start_times'
  ) THEN
    ALTER TABLE controllers ADD COLUMN water_start_times jsonb DEFAULT '[]';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'controllers' AND column_name = 'gps_location'
  ) THEN
    ALTER TABLE controllers ADD COLUMN gps_location jsonb;
  END IF;
END $$;

INSERT INTO controller_failure_codes (code, description, is_default) VALUES
  ('RPZ Failure', 'Reduced Pressure Zone assembly failure or malfunction', false),
  ('Controller Failure', 'Irrigation controller system failure', true),
  ('Mainline Leak', 'Leak detected in main water line', false),
  ('System Failure', 'General irrigation system failure', false),
  ('Wiring Issues', 'Electrical wiring problems or connection issues', false),
  ('Freeze Sensor Failure', 'Freeze sensor malfunction or failure', false),
  ('Leaks detected', 'Leaks found in the irrigation system', false)
ON CONFLICT (code) DO NOTHING;
