/*
  # Create zone_issues table for multiple issues per zone

  1. New Tables
    - `zone_issues`
      - `id` (uuid, primary key)
      - `zone_inspection_id` (uuid, foreign key to zone_inspections)
      - `work_code` (text) - Single work code for this issue
      - `notes` (text) - Notes specific to this issue
      - `photo_urls` (text[]) - Photos specific to this issue
      - `created_at` (timestamptz)
      
  2. Changes to zone_inspections
    - Keep existing structure for backward compatibility
    - New inspections will use zone_issues table
    - Old work_codes/notes/photo_urls fields will be deprecated but kept
    
  3. Security
    - Enable RLS on zone_issues table
    - Authenticated users can read/write their zone issues
    
  4. Notes
    - This allows multiple work codes, notes, and photo sets per zone
    - Each issue is tracked separately for better organization
*/

-- Create zone_issues table
CREATE TABLE IF NOT EXISTS zone_issues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_inspection_id uuid NOT NULL REFERENCES zone_inspections(id) ON DELETE CASCADE,
  work_code text NOT NULL DEFAULT '',
  notes text DEFAULT '',
  photo_urls text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_zone_issues_zone_inspection_id 
ON zone_issues(zone_inspection_id);

-- Enable RLS
ALTER TABLE zone_issues ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for zone_issues
CREATE POLICY "Authenticated users can read zone issues"
  ON zone_issues FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert zone issues"
  ON zone_issues FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update zone issues"
  ON zone_issues FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can delete zone issues"
  ON zone_issues FOR DELETE
  TO authenticated
  USING (true);
