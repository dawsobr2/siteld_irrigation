/*
  # Merge Controllers and Zones Tables

  1. Changes
    - Rename master_controllers to controllers (single source of truth)
    - Rename master_zones to zones (single source of truth)
    - Drop old controllers table (was just duplicating data per report)
    - Update zone_inspections to reference zones directly
    - Keep inspection findings in zone_inspections table only
    
  2. New Structure
    - controllers: Permanent controllers at job sites
    - zones: Permanent zones under controllers
    - zone_inspections: Inspection findings that reference zones
    
  3. Notes
    - Inspection reports reference zones directly
    - No more data duplication
    - Single source of truth for controller/zone definitions
*/

-- First, update zone_inspections to remove controller_id since zones already have controller_id
-- We'll add zone_id as a foreign key to zones instead

-- Add zone_id column to zone_inspections if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'zone_inspections' AND column_name = 'zone_id'
  ) THEN
    ALTER TABLE zone_inspections ADD COLUMN zone_id uuid;
  END IF;
END $$;

-- Drop the foreign key constraint on controller_id in zone_inspections
ALTER TABLE zone_inspections DROP CONSTRAINT IF EXISTS zone_inspections_controller_id_fkey;

-- Rename master_controllers to controllers
ALTER TABLE master_controllers RENAME TO controllers_new;

-- Rename master_zones to zones
ALTER TABLE master_zones RENAME TO zones_new;

-- Drop the old controllers table (it was just duplicating data)
DROP TABLE IF EXISTS controllers CASCADE;

-- Rename the new tables to final names
ALTER TABLE controllers_new RENAME TO controllers;
ALTER TABLE zones_new RENAME TO zones;

-- Add foreign key from zones to controllers
ALTER TABLE zones DROP CONSTRAINT IF EXISTS master_zones_controller_id_fkey;
ALTER TABLE zones 
  ADD CONSTRAINT zones_controller_id_fkey 
  FOREIGN KEY (controller_id) 
  REFERENCES controllers(id) 
  ON DELETE CASCADE;

-- Add foreign key from zone_inspections to zones
ALTER TABLE zone_inspections 
  ADD CONSTRAINT zone_inspections_zone_id_fkey 
  FOREIGN KEY (zone_id) 
  REFERENCES zones(id) 
  ON DELETE CASCADE;

-- Update existing zone_inspections to link to zones
-- This matches zone_inspections to zones based on controller_id and zone_number
UPDATE zone_inspections zi
SET zone_id = z.id
FROM zones z
WHERE zi.controller_id = z.controller_id 
  AND zi.zone_number = z.zone_number
  AND zi.zone_id IS NULL;

-- Now we can drop the controller_id column from zone_inspections since zone has that relationship
ALTER TABLE zone_inspections DROP COLUMN IF EXISTS controller_id;

-- Update RLS policies for renamed tables
DROP POLICY IF EXISTS "Allow authenticated users to read master controllers" ON controllers;
DROP POLICY IF EXISTS "Allow authenticated users to insert master controllers" ON controllers;
DROP POLICY IF EXISTS "Allow authenticated users to update master controllers" ON controllers;
DROP POLICY IF EXISTS "Allow authenticated users to delete master controllers" ON controllers;

CREATE POLICY "Allow authenticated users to read controllers"
  ON controllers FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert controllers"
  ON controllers FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update controllers"
  ON controllers FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to delete controllers"
  ON controllers FOR DELETE
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow authenticated users to read master zones" ON zones;
DROP POLICY IF EXISTS "Allow authenticated users to insert master zones" ON zones;
DROP POLICY IF EXISTS "Allow authenticated users to update master zones" ON zones;
DROP POLICY IF EXISTS "Allow authenticated users to delete master zones" ON zones;

CREATE POLICY "Allow authenticated users to read zones"
  ON zones FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert zones"
  ON zones FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update zones"
  ON zones FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to delete zones"
  ON zones FOR DELETE
  TO authenticated
  USING (true);