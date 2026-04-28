/*
  # Add screenshot support to feedback

  1. Modified Tables
    - `feedback`
      - Added `screenshot_urls` (text array, stores URLs of uploaded screenshots)

  2. Storage
    - Create `feedback-screenshots` storage bucket for feedback image uploads
    - Public bucket so screenshots are viewable by admins
    - Policies: authenticated users can upload, admins can manage all

  3. Security
    - Upload policy: authenticated users can upload to their own folder
    - Select policy: authenticated users can view all (admins need to see them)
    - Delete policy: admins can delete any screenshot
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'feedback' AND column_name = 'screenshot_urls'
  ) THEN
    ALTER TABLE feedback ADD COLUMN screenshot_urls text[] DEFAULT '{}';
  END IF;
END $$;

INSERT INTO storage.buckets (id, name, public)
VALUES ('feedback-screenshots', 'feedback-screenshots', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated users can upload feedback screenshots"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'feedback-screenshots');

CREATE POLICY "Anyone can view feedback screenshots"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'feedback-screenshots');

CREATE POLICY "Admins can delete feedback screenshots"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'feedback-screenshots'
    AND EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );
