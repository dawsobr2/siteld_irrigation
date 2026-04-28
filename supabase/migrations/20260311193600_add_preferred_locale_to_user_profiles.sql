/*
  # Add preferred locale to user profiles

  1. Modified Tables
    - `user_profiles`
      - Added `preferred_locale` (text, default 'en') - stores the user's preferred language code

  2. Notes
    - Supports 'en' (English) and 'es' (Spanish) initially
    - Defaults to 'en' for existing users
    - Used by the frontend i18n system to persist language preference per user
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles' AND column_name = 'preferred_locale'
  ) THEN
    ALTER TABLE user_profiles ADD COLUMN preferred_locale text NOT NULL DEFAULT 'en';
  END IF;
END $$;
