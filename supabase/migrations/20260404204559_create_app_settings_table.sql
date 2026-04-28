/*
  # Create App Settings Table

  1. New Tables
    - `app_settings` - General-purpose key/value store for application configuration
      - `id` (uuid, primary key)
      - `key` (text, unique, not null) - Setting identifier (e.g., 'google_maps_api_key')
      - `value` (text, not null) - Setting value
      - `description` (text, nullable) - Human-readable description of the setting
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `app_settings` table
    - All authenticated users can SELECT (needed by mapping components)
    - Only Admin-role users can INSERT, UPDATE, DELETE

  3. Seed Data
    - Initial row with key = 'google_maps_api_key' seeded with the current API key
*/

CREATE TABLE IF NOT EXISTS app_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  value text NOT NULL DEFAULT '',
  description text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read app settings"
  ON app_settings
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can insert app settings"
  ON app_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND lower(user_profiles.role) = 'admin'
    )
  );

CREATE POLICY "Admins can update app settings"
  ON app_settings
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND lower(user_profiles.role) = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND lower(user_profiles.role) = 'admin'
    )
  );

CREATE POLICY "Admins can delete app settings"
  ON app_settings
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND lower(user_profiles.role) = 'admin'
    )
  );

INSERT INTO app_settings (key, value, description)
VALUES (
  'google_maps_api_key',
  'AIzaSyAFXnqP5l_uVrhdVQY-uMGSWfDI7k6oow4',
  'Google Maps JavaScript API key used for property maps, GPS previews, and address geocoding'
)
ON CONFLICT (key) DO NOTHING;
