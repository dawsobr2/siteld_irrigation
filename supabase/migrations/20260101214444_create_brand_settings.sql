/*
  # Create Brand Settings Table

  1. New Tables
    - `brand_settings`
      - `id` (uuid, primary key)
      - `company_name` (text) - Company/brand name
      - `logo_url` (text) - URL to company logo
      - `primary_color` (text) - Primary brand color (hex)
      - `secondary_color` (text) - Secondary brand color (hex)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `brand_settings` table
    - Add policy for authenticated users to read brand settings
    - Add policy for admin users to update brand settings

  3. Notes
    - Only one row should exist in this table (singleton pattern)
    - Default values provided for initial setup
*/

-- Create brand_settings table
CREATE TABLE IF NOT EXISTS brand_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text DEFAULT 'Irrigation Inspector',
  logo_url text,
  primary_color text DEFAULT '#2563eb',
  secondary_color text DEFAULT '#1e40af',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE brand_settings ENABLE ROW LEVEL SECURITY;

-- Policy for all authenticated users to read brand settings
CREATE POLICY "Anyone can view brand settings"
  ON brand_settings
  FOR SELECT
  TO authenticated
  USING (true);

-- Policy for admins to update brand settings
CREATE POLICY "Admins can update brand settings"
  ON brand_settings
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

-- Policy for admins to insert brand settings
CREATE POLICY "Admins can insert brand settings"
  ON brand_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

-- Insert default brand settings (only if table is empty)
INSERT INTO brand_settings (company_name, primary_color, secondary_color)
SELECT 'Irrigation Inspector', '#2563eb', '#1e40af'
WHERE NOT EXISTS (SELECT 1 FROM brand_settings);
