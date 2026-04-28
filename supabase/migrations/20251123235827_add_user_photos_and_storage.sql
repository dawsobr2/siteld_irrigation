/*
  # Add user photo support

  1. Changes
    - Create storage bucket for user photos
    - Add photo_url column to user_profiles table
    - Create storage policies for user photo uploads

  2. Security
    - Authenticated users can upload their own photos
    - Admins can upload/delete any user photos
    - All authenticated users can view photos
*/

-- Create storage bucket for user photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('user-photos', 'user-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Add photo_url column to user_profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_profiles' AND column_name = 'photo_url'
  ) THEN
    ALTER TABLE user_profiles ADD COLUMN photo_url text;
  END IF;
END $$;

-- Storage policies for user photos
CREATE POLICY "Authenticated users can view user photos"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'user-photos');

CREATE POLICY "Users can upload own photo"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'user-photos' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can update own photo"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'user-photos' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can delete own photo"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'user-photos' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Admins can manage all user photos"
  ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'user-photos' AND
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );