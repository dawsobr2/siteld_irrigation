/*
  # Clean up old restrictive doublecheck inspection policies

  ## Changes
  - Remove old restrictive policies that still exist on doublecheck_inspections
  - Ensures only the open policies are active
*/

-- Drop old restrictive policies
DROP POLICY IF EXISTS "Users can read doublecheck inspections from own reports" ON doublecheck_inspections;
DROP POLICY IF EXISTS "Users can insert doublecheck inspections to own reports" ON doublecheck_inspections;
DROP POLICY IF EXISTS "Users can update doublecheck inspections from own reports" ON doublecheck_inspections;
DROP POLICY IF EXISTS "Users can delete doublecheck inspections from own reports" ON doublecheck_inspections;
