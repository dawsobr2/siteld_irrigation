/*
  # Add report_id to zone_inspections table

  1. Changes
    - Add `report_id` column to `zone_inspections` table
    - Add foreign key constraint linking to `inspection_reports`
    - Populate existing records with report_id from their controller
    - Add index for better query performance

  2. Security
    - No RLS changes needed (inherits from existing policies)
*/

-- Add report_id column (nullable initially to allow backfilling)
ALTER TABLE zone_inspections 
ADD COLUMN IF NOT EXISTS report_id uuid;

-- Backfill existing records with report_id from controllers
UPDATE zone_inspections zi
SET report_id = c.report_id
FROM controllers c
WHERE zi.controller_id = c.id
AND zi.report_id IS NULL;

-- Make report_id NOT NULL after backfilling
ALTER TABLE zone_inspections
ALTER COLUMN report_id SET NOT NULL;

-- Add foreign key constraint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'zone_inspections_report_id_fkey'
  ) THEN
    ALTER TABLE zone_inspections
    ADD CONSTRAINT zone_inspections_report_id_fkey 
    FOREIGN KEY (report_id) 
    REFERENCES inspection_reports(id) 
    ON DELETE CASCADE;
  END IF;
END $$;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_zone_inspections_report_id 
ON zone_inspections(report_id);