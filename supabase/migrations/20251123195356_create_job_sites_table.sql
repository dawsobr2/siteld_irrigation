/*
  # Create Job Sites Table

  1. New Tables
    - `job_sites`
      - `id` (uuid, primary key)
      - `name` (text, unique) - The job site name
      - `address` (text) - Optional site address
      - `active` (boolean) - Whether the site is currently active
      - `created_at` (timestamptz)
  
  2. Security
    - Enable RLS on `job_sites` table
    - Add policy for authenticated users to read job sites
  
  3. Sample Data
    - Populate with sample job site locations
*/

CREATE TABLE IF NOT EXISTS job_sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  address text,
  active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE job_sites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read job sites"
  ON job_sites
  FOR SELECT
  TO authenticated
  USING (true);

-- Insert sample job site data
INSERT INTO job_sites (name, address, active) VALUES
  ('Sunset Valley Apartments', '123 Sunset Blvd, Phoenix, AZ', true),
  ('Green Meadows Community', '456 Meadow Lane, Scottsdale, AZ', true),
  ('Desert Springs Golf Course', '789 Golf Dr, Tucson, AZ', true),
  ('Riverside Park Complex', '321 River Rd, Mesa, AZ', true),
  ('Mountain View Estates', '654 Mountain Pass, Tempe, AZ', true),
  ('Oakwood Business Park', '987 Oak Street, Chandler, AZ', true),
  ('Palm Gardens HOA', '147 Palm Ave, Glendale, AZ', true),
  ('Silver Lake Shopping Center', '258 Silver Lake Dr, Gilbert, AZ', true),
  ('Heritage Hills Subdivision', '369 Heritage Way, Peoria, AZ', true),
  ('Cactus Creek Townhomes', '741 Cactus Rd, Surprise, AZ', true),
  ('Copper Ridge Villas', '852 Copper Trail, Avondale, AZ', true),
  ('Willow Springs Park', '963 Willow Ave, Goodyear, AZ', true)
ON CONFLICT (name) DO NOTHING;
