/*
  # Add is_issue Flag to Work Code Tables

  1. Schema Changes
    - Add `is_issue` boolean column to all work code tables
      - `work_codes_zone`
      - `work_codes_controller`
      - `work_codes_doublecheck`
    - Default value: true (most codes represent issues)
    - Used to determine device status in inspection forms

  2. Purpose
    - Distinguishes between issue codes (broken sprinkler, leak, etc.) and non-issue codes (No Issues Found)
    - Enables proper status display: "No Issues" vs "Issues Found" vs "Inspection Required"
    - Enforces mutual exclusivity: cannot have both issue and non-issue codes selected simultaneously

  3. Data Migration
    - Sets `is_issue = false` for default codes (typically "No Issues Found" or similar)
    - All other codes remain `is_issue = true`
*/

-- Add is_issue column to work_codes_zone
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'work_codes_zone' AND column_name = 'is_issue'
  ) THEN
    ALTER TABLE work_codes_zone ADD COLUMN is_issue boolean DEFAULT true;
  END IF;
END $$;

-- Add is_issue column to work_codes_controller
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'work_codes_controller' AND column_name = 'is_issue'
  ) THEN
    ALTER TABLE work_codes_controller ADD COLUMN is_issue boolean DEFAULT true;
  END IF;
END $$;

-- Add is_issue column to work_codes_doublecheck
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'work_codes_doublecheck' AND column_name = 'is_issue'
  ) THEN
    ALTER TABLE work_codes_doublecheck ADD COLUMN is_issue boolean DEFAULT true;
  END IF;
END $$;

-- Set is_issue = false for default "No Issues" codes
UPDATE work_codes_zone SET is_issue = false WHERE is_default = true;
UPDATE work_codes_controller SET is_issue = false WHERE is_default = true;
UPDATE work_codes_doublecheck SET is_issue = false WHERE is_default = true;
