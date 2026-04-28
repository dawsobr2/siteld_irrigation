/*
  # Add extended fields to job_sites table

  1. New Columns
    - `contact_name` (text, nullable) - Primary contact name for the job site
    - `contact_phone` (text, nullable) - Primary contact phone number
    - `contact_email` (text, nullable) - Primary contact email address
    - `gps_location` (jsonb, nullable) - GPS coordinates {latitude, longitude}
    - `notes` (text, nullable) - Additional notes about the job site

  2. Changes
    - Add new columns to existing job_sites table
    - No data loss, all existing records remain intact
*/

-- Add new columns to job_sites table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'job_sites' AND column_name = 'contact_name'
  ) THEN
    ALTER TABLE job_sites ADD COLUMN contact_name text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'job_sites' AND column_name = 'contact_phone'
  ) THEN
    ALTER TABLE job_sites ADD COLUMN contact_phone text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'job_sites' AND column_name = 'contact_email'
  ) THEN
    ALTER TABLE job_sites ADD COLUMN contact_email text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'job_sites' AND column_name = 'gps_location'
  ) THEN
    ALTER TABLE job_sites ADD COLUMN gps_location jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'job_sites' AND column_name = 'notes'
  ) THEN
    ALTER TABLE job_sites ADD COLUMN notes text;
  END IF;
END $$;
