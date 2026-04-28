/*
  # Add job_site_id to inspection_reports

  1. Changes
    - Add `job_site_id` column to `inspection_reports` table
    - This allows linking reports to job sites for easier data loading
    - Add foreign key constraint to job_sites table
    
  2. Notes
    - Existing reports will have NULL job_site_id initially
    - Future reports should always have job_site_id populated
*/

-- Add job_site_id column to inspection_reports
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'inspection_reports' AND column_name = 'job_site_id'
  ) THEN
    ALTER TABLE inspection_reports ADD COLUMN job_site_id uuid;
  END IF;
END $$;

-- Add foreign key constraint to job_sites
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'inspection_reports_job_site_id_fkey'
  ) THEN
    ALTER TABLE inspection_reports 
      ADD CONSTRAINT inspection_reports_job_site_id_fkey 
      FOREIGN KEY (job_site_id) 
      REFERENCES job_sites(id) 
      ON DELETE CASCADE;
  END IF;
END $$;

-- Try to backfill job_site_id from job_site_name for existing reports
UPDATE inspection_reports ir
SET job_site_id = js.id
FROM job_sites js
WHERE ir.job_site_name = js.name
  AND ir.job_site_id IS NULL;
