/*
  # Create work code translations mapping table

  1. New Tables
    - `work_code_translations`
      - `id` (uuid, primary key)
      - `work_code_id` (uuid, foreign key to work_codes_system)
      - `locale` (text, language code e.g. 'es', 'en')
      - `translated_code` (text, translated work code name)
      - `translated_description` (text, translated description)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
      - Unique constraint on (work_code_id, locale)

  2. Security
    - Enable RLS on work_code_translations table
    - Authenticated users can read translations
    - Only Admins can insert, update, and delete translations

  3. Notes
    - This table stores localized names and descriptions for work codes
    - Work codes synced from Aspire arrive in English; translations are stored separately
    - The unique constraint ensures one translation per work code per locale
*/

CREATE TABLE IF NOT EXISTS work_code_translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_code_id uuid NOT NULL REFERENCES work_codes_system(id) ON DELETE CASCADE,
  locale text NOT NULL,
  translated_code text NOT NULL DEFAULT '',
  translated_description text NOT NULL DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (work_code_id, locale)
);

ALTER TABLE work_code_translations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read translations"
  ON work_code_translations
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can insert translations"
  ON work_code_translations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND upper(user_profiles.role) = 'ADMIN'
    )
  );

CREATE POLICY "Admins can update translations"
  ON work_code_translations
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND upper(user_profiles.role) = 'ADMIN'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND upper(user_profiles.role) = 'ADMIN'
    )
  );

CREATE POLICY "Admins can delete translations"
  ON work_code_translations
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND upper(user_profiles.role) = 'ADMIN'
    )
  );

CREATE INDEX IF NOT EXISTS idx_work_code_translations_locale
  ON work_code_translations (locale);

CREATE INDEX IF NOT EXISTS idx_work_code_translations_work_code_id
  ON work_code_translations (work_code_id);
