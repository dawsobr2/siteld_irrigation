/*
  # Add controller_id to zone_inspections table

  1. Changes
    - Add `controller_id` column to `zone_inspections` table
    - Add foreign key constraint to `controllers` table
    - Populate existing records by looking up zones to get their controller_id
  
  2. Security
    - No changes to RLS policies needed
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'zone_inspections' AND column_name = 'controller_id'
  ) THEN
    ALTER TABLE zone_inspections ADD COLUMN controller_id uuid REFERENCES controllers(id) ON DELETE CASCADE;
    
    UPDATE zone_inspections zi
    SET controller_id = z.controller_id
    FROM zones z
    WHERE zi.zone_id = z.id AND zi.zone_id IS NOT NULL;
  END IF;
END $$;