/*
  # Add notes column to controllers table

  1. Changes
    - Add `notes` column to `controllers` table
      - `notes` (text, nullable) - Additional notes or comments about the controller

  2. Purpose
    - Allow users to add detailed notes about each controller
    - Store maintenance information, observations, or other relevant details
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'controllers' AND column_name = 'notes'
  ) THEN
    ALTER TABLE controllers ADD COLUMN notes text;
  END IF;
END $$;
