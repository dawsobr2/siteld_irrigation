/*
  # Add Layout Color Settings to Brand Settings

  1. Changes
    - Add `header_bg_color` (text) - Header background color (hex)
    - Add `menu_bg_color` (text) - Sidebar menu background color (hex)
    - Add `footer_bg_color` (text) - Footer background color (hex)
    - Add `menu_text_color` (text) - Menu text color (hex)

  2. Notes
    - Default values provided for consistency with current design
    - All fields are nullable to allow gradual adoption
*/

-- Add new color fields to brand_settings table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'brand_settings' AND column_name = 'header_bg_color'
  ) THEN
    ALTER TABLE brand_settings ADD COLUMN header_bg_color text DEFAULT '#ffffff';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'brand_settings' AND column_name = 'menu_bg_color'
  ) THEN
    ALTER TABLE brand_settings ADD COLUMN menu_bg_color text DEFAULT '#ffffff';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'brand_settings' AND column_name = 'footer_bg_color'
  ) THEN
    ALTER TABLE brand_settings ADD COLUMN footer_bg_color text DEFAULT '#ffffff';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'brand_settings' AND column_name = 'menu_text_color'
  ) THEN
    ALTER TABLE brand_settings ADD COLUMN menu_text_color text DEFAULT '#374151';
  END IF;
END $$;

-- Update existing row with default values if they exist
UPDATE brand_settings
SET 
  header_bg_color = COALESCE(header_bg_color, '#ffffff'),
  menu_bg_color = COALESCE(menu_bg_color, '#ffffff'),
  footer_bg_color = COALESCE(footer_bg_color, '#ffffff'),
  menu_text_color = COALESCE(menu_text_color, '#374151')
WHERE header_bg_color IS NULL 
   OR menu_bg_color IS NULL 
   OR footer_bg_color IS NULL 
   OR menu_text_color IS NULL;
