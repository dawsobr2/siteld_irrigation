/*
  # Allow all authenticated users to manage double checks

  1. Security Changes
    - Update INSERT policy on `double_checks` to allow all authenticated users (not just Admin/Manager)
    - Update UPDATE policy on `double_checks` to allow all authenticated users
    - Update DELETE policy on `double_checks` to allow all authenticated users
    - This enables field technicians to add, edit, and remove double check devices
      during inspections

  2. Important Notes
    - SELECT policy already allows all authenticated users to read
    - Controllers and zones tables already allow all authenticated users full CRUD
    - This change brings double_checks in line with the same access pattern
*/

DROP POLICY IF EXISTS "Admin and Manager users can insert double checks" ON double_checks;
DROP POLICY IF EXISTS "Admin and Manager users can update double checks" ON double_checks;
DROP POLICY IF EXISTS "Admin and Manager users can delete double checks" ON double_checks;

CREATE POLICY "Authenticated users can insert double checks"
  ON double_checks
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update double checks"
  ON double_checks
  FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can delete double checks"
  ON double_checks
  FOR DELETE
  TO authenticated
  USING (auth.uid() IS NOT NULL);
