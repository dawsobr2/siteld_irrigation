/*
  # Add RLS Policies for Zone Inspections

  1. Security
    - Add RLS policies for zone_inspections table
    - Allow authenticated users to perform all operations
    - Policies for SELECT, INSERT, UPDATE, DELETE operations
    
  2. Notes
    - RLS is already enabled on zone_inspections
    - These policies allow authenticated users full access
    - In production, you may want to restrict based on user roles
*/

-- Drop existing policies if any
DROP POLICY IF EXISTS "Allow authenticated users to read zone inspections" ON zone_inspections;
DROP POLICY IF EXISTS "Allow authenticated users to insert zone inspections" ON zone_inspections;
DROP POLICY IF EXISTS "Allow authenticated users to update zone inspections" ON zone_inspections;
DROP POLICY IF EXISTS "Allow authenticated users to delete zone inspections" ON zone_inspections;

-- Create policies for authenticated users
CREATE POLICY "Allow authenticated users to read zone inspections"
  ON zone_inspections FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert zone inspections"
  ON zone_inspections FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update zone inspections"
  ON zone_inspections FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete zone inspections"
  ON zone_inspections FOR DELETE
  TO authenticated
  USING (true);