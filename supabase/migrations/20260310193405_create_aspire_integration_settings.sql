/*
  # Create Aspire integration settings table

  1. New Tables
    - `aspire_integrations`
      - `id` (uuid, primary key)
      - `client_id` (text, not null) - Aspire API client ID
      - `client_secret` (text, not null) - Aspire API client secret (encrypted at rest by Supabase)
      - `is_active` (boolean, default true) - Whether this integration is enabled
      - `last_synced_at` (timestamptz, nullable) - When work codes were last synced
      - `created_at` (timestamptz, default now())
      - `updated_at` (timestamptz, default now())

  2. Security
    - Enable RLS on `aspire_integrations` table
    - Only admin users can read, insert, update, or delete integration settings

  3. Notes
    - Only one integration row is expected (singleton pattern)
    - Stores the Aspire API credentials needed to authenticate and sync work codes
*/

CREATE TABLE IF NOT EXISTS aspire_integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL DEFAULT '',
  client_secret text NOT NULL DEFAULT '',
  is_active boolean DEFAULT true,
  last_synced_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE aspire_integrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read aspire integrations"
  ON aspire_integrations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

CREATE POLICY "Admins can insert aspire integrations"
  ON aspire_integrations FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

CREATE POLICY "Admins can update aspire integrations"
  ON aspire_integrations FOR UPDATE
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

CREATE POLICY "Admins can delete aspire integrations"
  ON aspire_integrations FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );
