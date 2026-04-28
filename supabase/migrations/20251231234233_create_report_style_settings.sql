/*
  # Create Report Style Settings Table

  1. New Table
    - `report_style_settings`
      - `id` (uuid, primary key) - Single row for global settings
      - `header_color` (text) - Header background color (hex/tailwind)
      - `body_background_color` (text) - Report body background color
      - `table_header_color` (text) - Table header background color
      - `table_header_label_color` (text) - Table header text color
      - `section_heading_color` (text) - Section heading text color
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `report_style_settings` table
    - Add policy for authenticated users to read settings
    - Add policy for admins to update settings

  3. Default Data
    - Insert default styling values
*/

-- Create report_style_settings table
CREATE TABLE IF NOT EXISTS report_style_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  header_color text DEFAULT '#1e40af',
  body_background_color text DEFAULT '#ffffff',
  table_header_color text DEFAULT '#f3f4f6',
  table_header_label_color text DEFAULT '#374151',
  section_heading_color text DEFAULT '#1f2937',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE report_style_settings ENABLE ROW LEVEL SECURITY;

-- Policy for authenticated users to read settings
CREATE POLICY "Authenticated users can read report style settings"
  ON report_style_settings
  FOR SELECT
  TO authenticated
  USING (true);

-- Policy for admins to update settings
CREATE POLICY "Admins can update report style settings"
  ON report_style_settings
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

-- Policy for admins to insert settings (in case table is empty)
CREATE POLICY "Admins can insert report style settings"
  ON report_style_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

-- Insert default settings (only if table is empty)
INSERT INTO report_style_settings (id, header_color, body_background_color, table_header_color, table_header_label_color, section_heading_color)
SELECT 
  gen_random_uuid(),
  '#1e40af',
  '#ffffff',
  '#f3f4f6',
  '#374151',
  '#1f2937'
WHERE NOT EXISTS (SELECT 1 FROM report_style_settings);

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_report_style_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_report_style_settings_updated_at
  BEFORE UPDATE ON report_style_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_report_style_settings_updated_at();
