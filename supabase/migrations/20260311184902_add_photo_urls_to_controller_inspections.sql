/*
  # Add photo_urls to controller_inspections

  1. Modified Tables
    - `controller_inspections`
      - Added `photo_urls` (text array, default empty array) - stores URLs of photos attached to controller inspection issues

  2. Notes
    - Matches the existing pattern used in `doublecheck_inspections` table
    - Photos are optional for controller inspections
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'controller_inspections' AND column_name = 'photo_urls'
  ) THEN
    ALTER TABLE controller_inspections ADD COLUMN photo_urls text[] DEFAULT '{}';
  END IF;
END $$;
