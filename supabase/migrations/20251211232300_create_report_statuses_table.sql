/*
  # Create report statuses configuration table

  1. New Tables
    - `report_statuses`
      - `id` (uuid, primary key)
      - `status_type` (text, unique) - Type identifier: 'draft', 'submitted', 'work_order', 'complete'
      - `label` (text) - Display name for the status
      - `color` (text) - Color code for UI display
      - `order_index` (integer) - Sort order
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Changes to Existing Tables
    - Add `status_id` to `inspection_reports` table
    - Add foreign key constraint linking to `report_statuses`

  3. Security
    - Enable RLS on `report_statuses` table
    - All authenticated users can view statuses
    - Only Admins can insert, update, or delete statuses

  4. Default Data
    - Insert default status configurations
    - Update existing reports to use 'draft' status
*/

-- Create report statuses table
CREATE TABLE IF NOT EXISTS report_statuses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status_type text UNIQUE NOT NULL CHECK (status_type IN ('draft', 'submitted', 'work_order', 'complete')),
  label text NOT NULL,
  color text NOT NULL DEFAULT '#6B7280',
  order_index integer NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE report_statuses ENABLE ROW LEVEL SECURITY;

-- RLS Policies for report_statuses
CREATE POLICY "All authenticated users can view statuses"
  ON report_statuses
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can insert statuses"
  ON report_statuses
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );

CREATE POLICY "Admins can update statuses"
  ON report_statuses
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );

CREATE POLICY "Admins can delete statuses"
  ON report_statuses
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'Admin'
    )
  );

-- Insert default statuses
INSERT INTO report_statuses (status_type, label, color, order_index) VALUES
  ('draft', 'Draft', '#6B7280', 1),
  ('submitted', 'Submitted', '#3B82F6', 2),
  ('work_order', 'Work Order', '#F59E0B', 3),
  ('complete', 'Complete', '#10B981', 4)
ON CONFLICT (status_type) DO NOTHING;

-- Add status_id to inspection_reports (if not exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'inspection_reports' AND column_name = 'status_id'
  ) THEN
    ALTER TABLE inspection_reports ADD COLUMN status_id uuid REFERENCES report_statuses(id);
  END IF;
END $$;

-- Update existing reports without a status to 'draft'
UPDATE inspection_reports 
SET status_id = (SELECT id FROM report_statuses WHERE status_type = 'draft')
WHERE status_id IS NULL;

-- Create updated_at trigger function if not exists
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add trigger for updated_at on report_statuses
DROP TRIGGER IF EXISTS update_report_statuses_updated_at ON report_statuses;
CREATE TRIGGER update_report_statuses_updated_at
  BEFORE UPDATE ON report_statuses
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();