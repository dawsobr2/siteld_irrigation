/*
  # Irrigation Inspection System Schema

  1. New Tables
    - `inspection_reports`
      - `id` (uuid, primary key)
      - `job_site_name` (text, required)
      - `month` (text, required)
      - `technicians` (text[], array of technician names)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
      - `user_id` (uuid, references auth.users)
    
    - `controllers`
      - `id` (uuid, primary key)
      - `report_id` (uuid, references inspection_reports)
      - `description` (text)
      - `location` (text)
      - `notes` (text)
      - `photo_url` (text, nullable)
      - `created_at` (timestamptz)
    
    - `zone_inspections`
      - `id` (uuid, primary key)
      - `controller_id` (uuid, references controllers)
      - `zone_number` (integer)
      - `type` (text, enum: rotor/spray/drip)
      - `work_codes` (text, defaults to 'no issues found')
      - `notes` (text)
      - `photo_urls` (text[], array of photo URLs)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users to manage their own data

  3. Storage
    - Create storage bucket for inspection photos
*/

CREATE TABLE IF NOT EXISTS inspection_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_site_name text NOT NULL,
  month text NOT NULL,
  technicians text[] NOT NULL DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS controllers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid REFERENCES inspection_reports(id) ON DELETE CASCADE NOT NULL,
  description text DEFAULT '',
  location text DEFAULT '',
  notes text DEFAULT '',
  photo_url text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS zone_inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  controller_id uuid REFERENCES controllers(id) ON DELETE CASCADE NOT NULL,
  zone_number integer NOT NULL,
  type text NOT NULL CHECK (type IN ('rotor', 'spray', 'drip')),
  work_codes text DEFAULT 'no issues found',
  notes text DEFAULT '',
  photo_urls text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE inspection_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE controllers ENABLE ROW LEVEL SECURITY;
ALTER TABLE zone_inspections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own reports"
  ON inspection_reports FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own reports"
  ON inspection_reports FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own reports"
  ON inspection_reports FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own reports"
  ON inspection_reports FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view controllers from own reports"
  ON controllers FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = controllers.report_id
      AND inspection_reports.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert controllers to own reports"
  ON controllers FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = controllers.report_id
      AND inspection_reports.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update controllers from own reports"
  ON controllers FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = controllers.report_id
      AND inspection_reports.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = controllers.report_id
      AND inspection_reports.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete controllers from own reports"
  ON controllers FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM inspection_reports
      WHERE inspection_reports.id = controllers.report_id
      AND inspection_reports.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can view zones from own controllers"
  ON zone_inspections FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM controllers
      JOIN inspection_reports ON inspection_reports.id = controllers.report_id
      WHERE controllers.id = zone_inspections.controller_id
      AND inspection_reports.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert zones to own controllers"
  ON zone_inspections FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM controllers
      JOIN inspection_reports ON inspection_reports.id = controllers.report_id
      WHERE controllers.id = zone_inspections.controller_id
      AND inspection_reports.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update zones from own controllers"
  ON zone_inspections FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM controllers
      JOIN inspection_reports ON inspection_reports.id = controllers.report_id
      WHERE controllers.id = zone_inspections.controller_id
      AND inspection_reports.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM controllers
      JOIN inspection_reports ON inspection_reports.id = controllers.report_id
      WHERE controllers.id = zone_inspections.controller_id
      AND inspection_reports.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete zones from own controllers"
  ON zone_inspections FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM controllers
      JOIN inspection_reports ON inspection_reports.id = controllers.report_id
      WHERE controllers.id = zone_inspections.controller_id
      AND inspection_reports.user_id = auth.uid()
    )
  );

INSERT INTO storage.buckets (id, name, public) 
VALUES ('inspection-photos', 'inspection-photos', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users can upload photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'inspection-photos');

CREATE POLICY "Users can view photos"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'inspection-photos');

CREATE POLICY "Users can delete own photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'inspection-photos');