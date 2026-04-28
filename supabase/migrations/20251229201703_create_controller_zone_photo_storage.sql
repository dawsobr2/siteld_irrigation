/*
  # Create storage buckets for controller and zone photos

  1. New Storage Buckets
    - `controller-photos` - Storage for controller photos
    - `zone-photos` - Storage for zone photos

  2. Security
    - Authenticated users can view all photos
    - Authenticated users can upload/update/delete photos
    - Photos are publicly accessible for easy viewing in reports
*/

-- Create storage bucket for controller photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('controller-photos', 'controller-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Create storage bucket for zone photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('zone-photos', 'zone-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for controller photos
CREATE POLICY "Authenticated users can view controller photos"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'controller-photos');

CREATE POLICY "Authenticated users can upload controller photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'controller-photos');

CREATE POLICY "Authenticated users can update controller photos"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'controller-photos');

CREATE POLICY "Authenticated users can delete controller photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'controller-photos');

-- Storage policies for zone photos
CREATE POLICY "Authenticated users can view zone photos"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'zone-photos');

CREATE POLICY "Authenticated users can upload zone photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'zone-photos');

CREATE POLICY "Authenticated users can update zone photos"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'zone-photos');

CREATE POLICY "Authenticated users can delete zone photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'zone-photos');
