/*
  # Add photo support to water meters

  1. Modified Tables
    - `water_meters`
      - Added `photo_url` (text, nullable) - Stores a single photo URL for the water meter

  2. New Storage Bucket
    - `water-meter-photos` - Public bucket for storing water meter photos

  3. Security
    - Storage policies for authenticated users to view, upload, update, and delete water meter photos
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'water_meters' AND column_name = 'photo_url'
  ) THEN
    ALTER TABLE water_meters ADD COLUMN photo_url text;
  END IF;
END $$;

INSERT INTO storage.buckets (id, name, public)
VALUES ('water-meter-photos', 'water-meter-photos', true)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Authenticated users can view water meter photos'
  ) THEN
    CREATE POLICY "Authenticated users can view water meter photos"
      ON storage.objects FOR SELECT
      TO authenticated
      USING (bucket_id = 'water-meter-photos');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Authenticated users can upload water meter photos'
  ) THEN
    CREATE POLICY "Authenticated users can upload water meter photos"
      ON storage.objects FOR INSERT
      TO authenticated
      WITH CHECK (bucket_id = 'water-meter-photos');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Authenticated users can update water meter photos'
  ) THEN
    CREATE POLICY "Authenticated users can update water meter photos"
      ON storage.objects FOR UPDATE
      TO authenticated
      USING (bucket_id = 'water-meter-photos');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Authenticated users can delete water meter photos'
  ) THEN
    CREATE POLICY "Authenticated users can delete water meter photos"
      ON storage.objects FOR DELETE
      TO authenticated
      USING (bucket_id = 'water-meter-photos');
  END IF;
END $$;
