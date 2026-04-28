/*
  # Add footer text color to brand settings

  1. Modified Tables
    - `brand_settings`
      - Added `footer_text_color` (text, default '#6b7280') - Controls the color of text in the application footer

  2. Notes
    - Default gray-500 provides good contrast on the existing white footer background
    - Allows admins to adjust footer text color when using dark footer backgrounds
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'brand_settings' AND column_name = 'footer_text_color'
  ) THEN
    ALTER TABLE brand_settings ADD COLUMN footer_text_color text DEFAULT '#6b7280';
  END IF;
END $$;
