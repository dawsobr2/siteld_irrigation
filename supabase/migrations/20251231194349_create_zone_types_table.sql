/*
  # Create Zone Types Table

  1. New Tables
    - `zone_types`
      - `id` (uuid, primary key)
      - `name` (text, unique) - Name of the zone type (e.g., Rotor, Spray, Drip, Bubblers)
      - `created_at` (timestamptz) - Creation timestamp

  2. Security
    - Enable RLS on `zone_types` table
    - Add policies for authenticated users:
      - SELECT: All authenticated users can read zone types
      - INSERT: Only admins can add zone types
      - UPDATE: Only admins can update zone types
      - DELETE: Only admins can delete zone types

  3. Initial Data
    - Seed with default zone types: Rotor, Spray, Drip, Bubblers
*/

CREATE TABLE IF NOT EXISTS zone_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE zone_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view zone types"
  ON zone_types
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can insert zone types"
  ON zone_types
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can update zone types"
  ON zone_types
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can delete zone types"
  ON zone_types
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

INSERT INTO zone_types (name) VALUES
  ('Rotor'),
  ('Spray'),
  ('Drip'),
  ('Bubblers')
ON CONFLICT (name) DO NOTHING;