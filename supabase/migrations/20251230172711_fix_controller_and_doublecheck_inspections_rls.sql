/*
  # Fix Controller and Double Check Inspections RLS Policies

  ## Changes
  - Drop existing restrictive RLS policies on controller_inspections
  - Create new open policies for all authenticated users (matching zone_inspections behavior)
  - Add RLS policies for doublecheck_inspections table
  
  ## Security
  - All authenticated users can view and edit all inspection data
  - This allows team collaboration on inspection reports
*/

-- Drop existing restrictive policies on controller_inspections
DROP POLICY IF EXISTS "Users can read controller inspections from own reports" ON controller_inspections;
DROP POLICY IF EXISTS "Users can insert controller inspections to own reports" ON controller_inspections;
DROP POLICY IF EXISTS "Users can update controller inspections from own reports" ON controller_inspections;
DROP POLICY IF EXISTS "Users can delete controller inspections from own reports" ON controller_inspections;

-- Create new open policies for controller_inspections
CREATE POLICY "Allow authenticated users to read controller inspections"
  ON controller_inspections
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert controller inspections"
  ON controller_inspections
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update controller inspections"
  ON controller_inspections
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete controller inspections"
  ON controller_inspections
  FOR DELETE
  TO authenticated
  USING (true);

-- Drop any existing policies on doublecheck_inspections
DROP POLICY IF EXISTS "Users can read double check inspections from own reports" ON doublecheck_inspections;
DROP POLICY IF EXISTS "Users can insert double check inspections to own reports" ON doublecheck_inspections;
DROP POLICY IF EXISTS "Users can update double check inspections from own reports" ON doublecheck_inspections;
DROP POLICY IF EXISTS "Users can delete double check inspections from own reports" ON doublecheck_inspections;

-- Create new open policies for doublecheck_inspections
CREATE POLICY "Allow authenticated users to read doublecheck inspections"
  ON doublecheck_inspections
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert doublecheck inspections"
  ON doublecheck_inspections
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update doublecheck inspections"
  ON doublecheck_inspections
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete doublecheck inspections"
  ON doublecheck_inspections
  FOR DELETE
  TO authenticated
  USING (true);
