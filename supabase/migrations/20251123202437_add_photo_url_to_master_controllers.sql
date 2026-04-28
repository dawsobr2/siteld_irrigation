/*
  # Add photo_url to master_controllers

  1. Changes
    - Add `photo_url` column to `master_controllers` table
      - Stores URL of controller photo
      - Nullable (not all controllers have photos)
      - Default value is NULL

  2. Notes
    - Photo URLs will be stored as text
    - Used for displaying controller images in the inspection interface
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'master_controllers' AND column_name = 'photo_url'
  ) THEN
    ALTER TABLE master_controllers ADD COLUMN photo_url text DEFAULT NULL;
  END IF;
END $$;
