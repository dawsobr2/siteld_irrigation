/*
  # Convert work code types from single column to junction table

  1. New Tables
    - `work_code_types`
      - `id` (uuid, primary key)
      - `work_code_id` (uuid, references work_codes_system)
      - `type_name` (text) - One of: 'Zone', 'Controller', 'DoubleCheck'
      - `created_at` (timestamptz)
    - Unique constraint on (work_code_id, type_name) to prevent duplicates

  2. Data Migration
    - Copies existing item_code values from work_codes_system into the junction table
    - Work codes with NULL item_code are treated as Zone type

  3. Security
    - Enable RLS on work_code_types table
    - Add read policy for authenticated users
    - Add admin write policies for insert, update, delete

  4. Notes
    - The old item_code column on work_codes_system is kept for backwards compatibility
      but will no longer be the source of truth
    - Each work code can now have multiple types (Zone, Controller, DoubleCheck)
*/

CREATE TABLE IF NOT EXISTS work_code_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_code_id uuid NOT NULL REFERENCES work_codes_system(id) ON DELETE CASCADE,
  type_name text NOT NULL CHECK (type_name IN ('Zone', 'Controller', 'DoubleCheck')),
  created_at timestamptz DEFAULT now(),
  UNIQUE (work_code_id, type_name)
);

ALTER TABLE work_code_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read work code types"
  ON work_code_types
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can insert work code types"
  ON work_code_types
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND upper(user_profiles.role) = 'ADMIN'
    )
  );

CREATE POLICY "Admins can update work code types"
  ON work_code_types
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND upper(user_profiles.role) = 'ADMIN'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND upper(user_profiles.role) = 'ADMIN'
    )
  );

CREATE POLICY "Admins can delete work code types"
  ON work_code_types
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND upper(user_profiles.role) = 'ADMIN'
    )
  );

INSERT INTO work_code_types (work_code_id, type_name)
SELECT id, COALESCE(item_code, 'Zone')
FROM work_codes_system
WHERE NOT EXISTS (
  SELECT 1 FROM work_code_types wct
  WHERE wct.work_code_id = work_codes_system.id
  AND wct.type_name = COALESCE(work_codes_system.item_code, 'Zone')
);
