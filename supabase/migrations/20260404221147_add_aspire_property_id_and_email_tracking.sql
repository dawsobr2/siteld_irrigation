/*
  # Add Aspire Property Linkage and Email Tracking

  1. Modified Tables
    - `job_sites`
      - `aspire_property_id` (integer, nullable) - Stores the PropertyID from the Aspire Property object to link local properties to their Aspire counterparts
    - `inspection_reports`
      - `email_sent_at` (timestamptz, nullable) - Timestamp when the report was emailed
      - `email_sent_to` (text, nullable) - Email address the report was sent to

  2. New App Settings
    - `azure_email_endpoint` - Azure Communication Services endpoint URL
    - `azure_email_sender_address` - Verified sender email address for Azure Email

  3. Security
    - No RLS changes needed; existing policies on job_sites, inspection_reports, and app_settings cover these new columns
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'job_sites' AND column_name = 'aspire_property_id'
  ) THEN
    ALTER TABLE job_sites ADD COLUMN aspire_property_id integer;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_job_sites_aspire_property_id
  ON job_sites (aspire_property_id)
  WHERE aspire_property_id IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'inspection_reports' AND column_name = 'email_sent_at'
  ) THEN
    ALTER TABLE inspection_reports ADD COLUMN email_sent_at timestamptz;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'inspection_reports' AND column_name = 'email_sent_to'
  ) THEN
    ALTER TABLE inspection_reports ADD COLUMN email_sent_to text;
  END IF;
END $$;

INSERT INTO app_settings (key, value, description)
VALUES
  ('azure_email_endpoint', '', 'Azure Communication Services endpoint URL for sending emails')
ON CONFLICT (key) DO NOTHING;

INSERT INTO app_settings (key, value, description)
VALUES
  ('azure_email_sender_address', '', 'Verified sender email address for Azure Communication Services')
ON CONFLICT (key) DO NOTHING;
