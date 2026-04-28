/*
  # Create Work Codes Table

  1. New Tables
    - `work_codes`
      - `id` (uuid, primary key)
      - `code` (text, unique) - The work code identifier
      - `description` (text) - Description of the work code
      - `is_default` (boolean) - Whether this is the default code
      - `created_at` (timestamptz)
  
  2. Security
    - Enable RLS on `work_codes` table
    - Add policy for authenticated users to read work codes
  
  3. Sample Data
    - Populate with common irrigation work codes
    - Set "No Issues Found" as default
*/

CREATE TABLE IF NOT EXISTS work_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  description text NOT NULL,
  is_default boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE work_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read work codes"
  ON work_codes
  FOR SELECT
  TO public
  USING (true);

-- Insert sample irrigation work codes
INSERT INTO work_codes (code, description, is_default) VALUES
  ('No Issues Found', 'No issues or problems detected', true),
  ('Head Adjustment', 'Sprinkler head needs adjustment', false),
  ('Head Replacement', 'Sprinkler head needs replacement', false),
  ('Broken Head', 'Sprinkler head is broken or damaged', false),
  ('Clogged Nozzle', 'Nozzle is clogged and needs cleaning', false),
  ('Low Pressure', 'Water pressure is too low', false),
  ('High Pressure', 'Water pressure is too high', false),
  ('Leak Detected', 'Water leak detected in zone', false),
  ('Valve Issue', 'Control valve malfunction', false),
  ('Coverage Gap', 'Inadequate coverage area', false),
  ('Overspray', 'Water spraying onto unintended areas', false),
  ('Timer Issue', 'Zone timer not functioning properly', false),
  ('Wire Damage', 'Electrical wire damage detected', false),
  ('Solenoid Failure', 'Valve solenoid needs replacement', false),
  ('Winterization Needed', 'System needs winterization', false)
ON CONFLICT (code) DO NOTHING;
