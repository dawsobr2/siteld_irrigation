/*
  # Add zone photos and CRUD policies

  1. Changes
    - Add `photo_urls` column to `master_zones` table to store array of photo URLs
    - Add INSERT, UPDATE, and DELETE policies for master_zones
    - Add INSERT and DELETE policies for master_controllers

  2. Security
    - All policies restrict access to authenticated users only
    - Allows full CRUD operations on zones and controllers

  3. Notes
    - photo_urls is stored as a text array to support multiple photos per zone
    - Default value is empty array
*/

-- Add photo_urls column to master_zones
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'master_zones' AND column_name = 'photo_urls'
  ) THEN
    ALTER TABLE master_zones ADD COLUMN photo_urls text[] DEFAULT '{}';
  END IF;
END $$;

-- Add INSERT policy for master_controllers
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'master_controllers' 
    AND policyname = 'Authenticated users can insert master controllers'
  ) THEN
    CREATE POLICY "Authenticated users can insert master controllers"
      ON master_controllers
      FOR INSERT
      TO authenticated
      WITH CHECK (true);
  END IF;
END $$;

-- Add DELETE policy for master_controllers
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'master_controllers' 
    AND policyname = 'Authenticated users can delete master controllers'
  ) THEN
    CREATE POLICY "Authenticated users can delete master controllers"
      ON master_controllers
      FOR DELETE
      TO authenticated
      USING (true);
  END IF;
END $$;

-- Add INSERT policy for master_zones
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'master_zones' 
    AND policyname = 'Authenticated users can insert master zones'
  ) THEN
    CREATE POLICY "Authenticated users can insert master zones"
      ON master_zones
      FOR INSERT
      TO authenticated
      WITH CHECK (true);
  END IF;
END $$;

-- Add UPDATE policy for master_zones
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'master_zones' 
    AND policyname = 'Authenticated users can update master zones'
  ) THEN
    CREATE POLICY "Authenticated users can update master zones"
      ON master_zones
      FOR UPDATE
      TO authenticated
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

-- Add DELETE policy for master_zones
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'master_zones' 
    AND policyname = 'Authenticated users can delete master zones'
  ) THEN
    CREATE POLICY "Authenticated users can delete master zones"
      ON master_zones
      FOR DELETE
      TO authenticated
      USING (true);
  END IF;
END $$;
