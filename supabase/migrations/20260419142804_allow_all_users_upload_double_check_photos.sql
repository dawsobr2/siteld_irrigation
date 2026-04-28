/*
  # Allow all authenticated users to upload double check photos

  1. Changes
    - Drop restrictive INSERT policy on double-check-photos storage bucket that only allowed admin/manager
    - Create new INSERT policy allowing all authenticated users to upload
    - Drop restrictive UPDATE policy and replace with one allowing all authenticated users

  2. Reason
    - Technicians (User role) need to upload photos of double checks during inspections
    - The previous policy blocked User role from uploading, causing photo upload failures
    - This fixes bug reports about double check photos not uploading
*/

DROP POLICY IF EXISTS "Admin and Manager can upload double check photos" ON storage.objects;

CREATE POLICY "Authenticated users can upload double check photos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'double-check-photos');

DROP POLICY IF EXISTS "Admin and Manager can update double check photos" ON storage.objects;

CREATE POLICY "Authenticated users can update double check photos"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'double-check-photos')
  WITH CHECK (bucket_id = 'double-check-photos');

DROP POLICY IF EXISTS "Admin and Manager can delete double check photos" ON storage.objects;

CREATE POLICY "Authenticated users can delete double check photos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'double-check-photos');
