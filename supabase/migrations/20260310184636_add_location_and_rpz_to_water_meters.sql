/*
  # Add location and RPZ fields to water_meters

  1. Modified Tables
    - `water_meters`
      - Added `location` (text, default '') - physical location description of the meter
      - Added `is_rpz` (boolean, default false) - whether this meter is an RPZ backflow prevention device

  2. Notes
    - RPZ property is moved from job_sites level to individual water meters
    - The `has_rpz` column on job_sites is kept for backward compatibility but will no longer be used in the UI
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'water_meters' AND column_name = 'location'
  ) THEN
    ALTER TABLE water_meters ADD COLUMN location text NOT NULL DEFAULT '';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'water_meters' AND column_name = 'is_rpz'
  ) THEN
    ALTER TABLE water_meters ADD COLUMN is_rpz boolean NOT NULL DEFAULT false;
  END IF;
END $$;
