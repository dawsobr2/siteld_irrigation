/*
  # Create double_checks table for backflow prevention devices

  1. New Tables
    - `double_checks`
      - `id` (uuid, primary key) - Unique identifier
      - `job_site_id` (uuid, foreign key) - Reference to job sites table
      - `description` (text) - Description of the double check device
      - `size` (numeric) - Size of device in inches (0.5" increments from 1" to 12")
      - `gps_location` (jsonb, nullable) - GPS coordinates {latitude, longitude}
      - `photo_url` (text, nullable) - URL to device photo
      - `notes` (text, nullable) - Additional notes about the device
      - `created_at` (timestamptz) - Timestamp of creation

  2. Security
    - Enable RLS on `double_checks` table
    - Add policies for authenticated users to read double checks
    - Add policies for admin/manager users to insert, update, delete double checks

  3. Storage
    - Create storage bucket for double check photos if not exists
    - Set up RLS policies for photo storage
*/

-- Create double_checks table
CREATE TABLE IF NOT EXISTS double_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_site_id uuid REFERENCES job_sites(id) ON DELETE CASCADE NOT NULL,
  description text NOT NULL,
  size numeric NOT NULL CHECK (size >= 1 AND size <= 12),
  gps_location jsonb,
  photo_url text,
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE double_checks ENABLE ROW LEVEL SECURITY;

-- Policy: Authenticated users can read double checks
CREATE POLICY "Authenticated users can read double checks"
  ON double_checks
  FOR SELECT
  TO authenticated
  USING (true);

-- Policy: Admin and Manager users can insert double checks
CREATE POLICY "Admin and Manager users can insert double checks"
  ON double_checks
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'manager')
    )
  );

-- Policy: Admin and Manager users can update double checks
CREATE POLICY "Admin and Manager users can update double checks"
  ON double_checks
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'manager')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'manager')
    )
  );

-- Policy: Admin and Manager users can delete double checks
CREATE POLICY "Admin and Manager users can delete double checks"
  ON double_checks
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'manager')
    )
  );

-- Create storage bucket for double check photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('double-check-photos', 'double-check-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policy: Authenticated users can view double check photos
CREATE POLICY "Authenticated users can view double check photos"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'double-check-photos');

-- Storage policy: Admin and Manager can upload double check photos
CREATE POLICY "Admin and Manager can upload double check photos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'double-check-photos' AND
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'manager')
    )
  );

-- Storage policy: Admin and Manager can update double check photos
CREATE POLICY "Admin and Manager can update double check photos"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'double-check-photos' AND
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'manager')
    )
  )
  WITH CHECK (
    bucket_id = 'double-check-photos' AND
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'manager')
    )
  );

-- Storage policy: Admin and Manager can delete double check photos
CREATE POLICY "Admin and Manager can delete double check photos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'double-check-photos' AND
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'manager')
    )
  );
