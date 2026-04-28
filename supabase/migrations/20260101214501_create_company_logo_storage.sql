/*
  # Create Company Logo Storage Bucket

  1. Storage
    - Create `company-logos` bucket for storing company logo images
    - Set bucket to public for easy access
    - Configure RLS policies for secure access

  2. Security
    - Authenticated users can read logos
    - Only admins can upload/update logos
    - Only admins can delete logos
*/

-- Create company-logos storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('company-logos', 'company-logos', true)
ON CONFLICT (id) DO NOTHING;

-- Policy: Anyone can view company logos
CREATE POLICY "Anyone can view company logos"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'company-logos');

-- Policy: Admins can upload company logos
CREATE POLICY "Admins can upload company logos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'company-logos'
    AND EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

-- Policy: Admins can update company logos
CREATE POLICY "Admins can update company logos"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'company-logos'
    AND EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  )
  WITH CHECK (
    bucket_id = 'company-logos'
    AND EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );

-- Policy: Admins can delete company logos
CREATE POLICY "Admins can delete company logos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'company-logos'
    AND EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND LOWER(user_profiles.role) = 'admin'
    )
  );
