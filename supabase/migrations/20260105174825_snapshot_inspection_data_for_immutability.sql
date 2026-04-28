/*
  # Snapshot Inspection Data for Immutability

  ## Problem
  When zones, controllers, or double check devices are modified or deleted from master tables,
  inspection reports that reference them are affected. Inspection reports need to be immutable
  snapshots in time.

  ## Solution
  1. Add snapshot fields to inspection tables to store copies of data
  2. Make foreign key references nullable
  3. Change ON DELETE CASCADE to ON DELETE SET NULL for foreign keys
  4. Populate snapshot fields with current data for existing records

  ## Changes

  ### zone_inspections Table
  - Add `zone_type_name` column (snapshot of zone type at time of inspection)
  - Make `zone_id` nullable
  - Change foreign key to SET NULL on delete
  - Note: `zone_number` already exists in the table

  ### controller_inspections Table
  - Add `controller_number` column (snapshot of controller number)
  - Add `controller_description` column (snapshot of description)
  - Add `controller_location` column (snapshot of location)
  - Make `controller_id` nullable
  - Change foreign key to SET NULL on delete

  ### doublecheck_inspections Table
  - Add `doublecheck_description` column (snapshot of description)
  - Add `doublecheck_size` column (snapshot of size)
  - Make `doublecheck_id` nullable
  - Change foreign key to SET NULL on delete

  ## Notes
  - Existing inspection data will be backfilled with snapshot data
  - After this migration, applications must populate snapshot fields when creating inspections
  - Foreign key IDs are kept for reference but are not required for report viewing
*/

-- ============================================================================
-- ZONE_INSPECTIONS: Add snapshot fields and update constraints
-- ============================================================================

-- Add zone_type_name column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'zone_inspections' AND column_name = 'zone_type_name'
  ) THEN
    ALTER TABLE zone_inspections ADD COLUMN zone_type_name text;
  END IF;
END $$;

-- Backfill zone_type_name from zones table
UPDATE zone_inspections zi
SET zone_type_name = z.type
FROM zones z
WHERE zi.zone_id = z.id
  AND zi.zone_type_name IS NULL;

-- Drop existing foreign key constraint on zone_id
ALTER TABLE zone_inspections DROP CONSTRAINT IF EXISTS zone_inspections_zone_id_fkey;

-- Make zone_id nullable
ALTER TABLE zone_inspections ALTER COLUMN zone_id DROP NOT NULL;

-- Re-add foreign key with SET NULL behavior
ALTER TABLE zone_inspections
  ADD CONSTRAINT zone_inspections_zone_id_fkey
  FOREIGN KEY (zone_id)
  REFERENCES zones(id)
  ON DELETE SET NULL;

-- ============================================================================
-- CONTROLLER_INSPECTIONS: Add snapshot fields and update constraints
-- ============================================================================

-- Add snapshot columns for controller data
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'controller_inspections' AND column_name = 'controller_number'
  ) THEN
    ALTER TABLE controller_inspections ADD COLUMN controller_number integer;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'controller_inspections' AND column_name = 'controller_description'
  ) THEN
    ALTER TABLE controller_inspections ADD COLUMN controller_description text DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'controller_inspections' AND column_name = 'controller_location'
  ) THEN
    ALTER TABLE controller_inspections ADD COLUMN controller_location text DEFAULT '';
  END IF;
END $$;

-- Backfill controller snapshot data from controllers table
UPDATE controller_inspections ci
SET 
  controller_number = c.controller_number,
  controller_description = COALESCE(c.description, ''),
  controller_location = COALESCE(c.location, '')
FROM controllers c
WHERE ci.controller_id = c.id
  AND ci.controller_number IS NULL;

-- Drop existing foreign key constraint on controller_id
ALTER TABLE controller_inspections DROP CONSTRAINT IF EXISTS controller_inspections_controller_id_fkey;

-- Make controller_id nullable
ALTER TABLE controller_inspections ALTER COLUMN controller_id DROP NOT NULL;

-- Re-add foreign key with SET NULL behavior
ALTER TABLE controller_inspections
  ADD CONSTRAINT controller_inspections_controller_id_fkey
  FOREIGN KEY (controller_id)
  REFERENCES controllers(id)
  ON DELETE SET NULL;

-- ============================================================================
-- DOUBLECHECK_INSPECTIONS: Add snapshot fields and update constraints
-- ============================================================================

-- Add snapshot columns for double check data
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'doublecheck_inspections' AND column_name = 'doublecheck_description'
  ) THEN
    ALTER TABLE doublecheck_inspections ADD COLUMN doublecheck_description text DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'doublecheck_inspections' AND column_name = 'doublecheck_size'
  ) THEN
    ALTER TABLE doublecheck_inspections ADD COLUMN doublecheck_size numeric;
  END IF;
END $$;

-- Backfill double check snapshot data from double_checks table
UPDATE doublecheck_inspections di
SET 
  doublecheck_description = COALESCE(dc.description, ''),
  doublecheck_size = dc.size
FROM double_checks dc
WHERE di.doublecheck_id = dc.id
  AND (di.doublecheck_description = '' OR di.doublecheck_description IS NULL);

-- Drop existing foreign key constraint on doublecheck_id
ALTER TABLE doublecheck_inspections DROP CONSTRAINT IF EXISTS doublecheck_inspections_doublecheck_id_fkey;

-- Make doublecheck_id nullable
ALTER TABLE doublecheck_inspections ALTER COLUMN doublecheck_id DROP NOT NULL;

-- Re-add foreign key with SET NULL behavior
ALTER TABLE doublecheck_inspections
  ADD CONSTRAINT doublecheck_inspections_doublecheck_id_fkey
  FOREIGN KEY (doublecheck_id)
  REFERENCES double_checks(id)
  ON DELETE SET NULL;
