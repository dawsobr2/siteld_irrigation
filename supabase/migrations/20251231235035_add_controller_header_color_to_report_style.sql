/*
  # Add Controller Header Color to Report Style Settings

  1. Schema Changes
    - Add `controller_header_color` column to `report_style_settings`
    - Default value: '#f9fafb' (gray-50)
    - Used to customize the background color of controller headers in inspection reports

  2. Data Migration
    - Updates existing records with default color value
*/

-- Add controller_header_color column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'report_style_settings' AND column_name = 'controller_header_color'
  ) THEN
    ALTER TABLE report_style_settings ADD COLUMN controller_header_color text DEFAULT '#f9fafb';
  END IF;
END $$;

-- Update existing records with default value
UPDATE report_style_settings SET controller_header_color = '#f9fafb' WHERE controller_header_color IS NULL;
