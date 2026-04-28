/*
  # Add language preference to user profiles

  1. Modified Tables
    - `user_profiles`
      - Added `language` column (text, default 'en')
        - Stores the user's preferred UI language (e.g., 'en', 'es')

  2. Important Notes
    - Defaults to 'en' (English) for all existing and new users
    - No RLS changes needed as existing policies already cover this column
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles' AND column_name = 'language'
  ) THEN
    ALTER TABLE user_profiles ADD COLUMN language text DEFAULT 'en' NOT NULL;
  END IF;
END $$;
