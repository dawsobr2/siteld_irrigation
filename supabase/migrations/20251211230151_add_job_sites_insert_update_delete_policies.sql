/*
  # Add INSERT, UPDATE, DELETE policies for job_sites table

  1. Changes
    - Add INSERT policy to allow authenticated users to create job sites
    - Add UPDATE policy to allow authenticated users to update job sites
    - Add DELETE policy to allow authenticated users to delete job sites

  2. Security
    - All policies require authentication
    - Standard CRUD operations for job site management
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'job_sites' 
    AND policyname = 'Authenticated users can create job sites'
  ) THEN
    CREATE POLICY "Authenticated users can create job sites"
      ON job_sites
      FOR INSERT
      TO authenticated
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'job_sites' 
    AND policyname = 'Authenticated users can update job sites'
  ) THEN
    CREATE POLICY "Authenticated users can update job sites"
      ON job_sites
      FOR UPDATE
      TO authenticated
      USING (true)
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'job_sites' 
    AND policyname = 'Authenticated users can delete job sites'
  ) THEN
    CREATE POLICY "Authenticated users can delete job sites"
      ON job_sites
      FOR DELETE
      TO authenticated
      USING (true);
  END IF;
END $$;