/*
  # Create Manufacturers Table

  1. New Tables
    - `controller_manufacturers`
      - `id` (uuid, primary key) - Unique identifier
      - `name` (text, unique) - Manufacturer name
      - `created_at` (timestamptz) - Creation timestamp
      
  2. Security
    - Enable RLS on `controller_manufacturers` table
    - Add policy for authenticated users to read manufacturers
    - Add policy for admin users to insert, update, and delete manufacturers

  3. Initial Data
    - Pre-populate with common irrigation controller manufacturers
*/

CREATE TABLE IF NOT EXISTS controller_manufacturers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE controller_manufacturers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view manufacturers"
  ON controller_manufacturers
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin users can insert manufacturers"
  ON controller_manufacturers
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );

CREATE POLICY "Admin users can update manufacturers"
  ON controller_manufacturers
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

CREATE POLICY "Admin users can delete manufacturers"
  ON controller_manufacturers
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );

INSERT INTO controller_manufacturers (name) VALUES
  ('Hunter Industries'),
  ('Rain Bird Corporation'),
  ('The Toro Company'),
  ('HydroPoint'),
  ('Weathermatic'),
  ('Calsense'),
  ('Galcon'),
  ('Valmont Industries'),
  ('Nelson Irrigation Corporation'),
  ('Tucor'),
  ('Irritrol'),
  ('Baseline')
ON CONFLICT (name) DO NOTHING;