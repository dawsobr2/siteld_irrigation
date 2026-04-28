/*
  # Create Master Controllers and Zones Tables

  1. New Tables
    - `master_controllers`
      - `id` (uuid, primary key)
      - `job_site_id` (uuid, foreign key to job_sites)
      - `controller_number` (integer) - The controller number for this job site
      - `description` (text) - Description of the controller
      - `location` (text) - Physical location of the controller
      - `created_at` (timestamptz)
    
    - `master_zones`
      - `id` (uuid, primary key)
      - `controller_id` (uuid, foreign key to master_controllers)
      - `zone_number` (integer) - The zone number for this controller
      - `type` (text) - Zone type (rotor, spray, drip)
      - `created_at` (timestamptz)
  
  2. Security
    - Enable RLS on both tables
    - Add policies for authenticated users to read data
  
  3. Indexes
    - Add indexes on foreign keys for performance
  
  4. Sample Data
    - Populate with sample controllers and zones for select job sites
*/

-- Create master_controllers table
CREATE TABLE IF NOT EXISTS master_controllers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_site_id uuid NOT NULL REFERENCES job_sites(id) ON DELETE CASCADE,
  controller_number integer NOT NULL,
  description text DEFAULT '',
  location text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  UNIQUE(job_site_id, controller_number)
);

-- Create master_zones table
CREATE TABLE IF NOT EXISTS master_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  controller_id uuid NOT NULL REFERENCES master_controllers(id) ON DELETE CASCADE,
  zone_number integer NOT NULL,
  type text NOT NULL DEFAULT 'spray',
  created_at timestamptz DEFAULT now(),
  UNIQUE(controller_id, zone_number),
  CHECK (type IN ('rotor', 'spray', 'drip'))
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_master_controllers_job_site ON master_controllers(job_site_id);
CREATE INDEX IF NOT EXISTS idx_master_zones_controller ON master_zones(controller_id);

-- Enable RLS
ALTER TABLE master_controllers ENABLE ROW LEVEL SECURITY;
ALTER TABLE master_zones ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Authenticated users can read master controllers"
  ON master_controllers
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can read master zones"
  ON master_zones
  FOR SELECT
  TO authenticated
  USING (true);

-- Insert sample data for Sunset Valley Apartments
INSERT INTO master_controllers (job_site_id, controller_number, description, location)
SELECT 
  id,
  1,
  'Front entrance controller',
  'Main gate area'
FROM job_sites
WHERE name = 'Sunset Valley Apartments'
ON CONFLICT (job_site_id, controller_number) DO NOTHING;

INSERT INTO master_controllers (job_site_id, controller_number, description, location)
SELECT 
  id,
  2,
  'Pool area controller',
  'Near clubhouse'
FROM job_sites
WHERE name = 'Sunset Valley Apartments'
ON CONFLICT (job_site_id, controller_number) DO NOTHING;

-- Add zones for Sunset Valley controller 1
INSERT INTO master_zones (controller_id, zone_number, type)
SELECT 
  mc.id,
  1,
  'spray'
FROM master_controllers mc
JOIN job_sites js ON mc.job_site_id = js.id
WHERE js.name = 'Sunset Valley Apartments' AND mc.controller_number = 1
ON CONFLICT (controller_id, zone_number) DO NOTHING;

INSERT INTO master_zones (controller_id, zone_number, type)
SELECT mc.id, 2, 'rotor'
FROM master_controllers mc
JOIN job_sites js ON mc.job_site_id = js.id
WHERE js.name = 'Sunset Valley Apartments' AND mc.controller_number = 1
ON CONFLICT (controller_id, zone_number) DO NOTHING;

INSERT INTO master_zones (controller_id, zone_number, type)
SELECT mc.id, 3, 'spray'
FROM master_controllers mc
JOIN job_sites js ON mc.job_site_id = js.id
WHERE js.name = 'Sunset Valley Apartments' AND mc.controller_number = 1
ON CONFLICT (controller_id, zone_number) DO NOTHING;

INSERT INTO master_zones (controller_id, zone_number, type)
SELECT mc.id, 4, 'rotor'
FROM master_controllers mc
JOIN job_sites js ON mc.job_site_id = js.id
WHERE js.name = 'Sunset Valley Apartments' AND mc.controller_number = 1
ON CONFLICT (controller_id, zone_number) DO NOTHING;

INSERT INTO master_zones (controller_id, zone_number, type)
SELECT mc.id, 5, 'drip'
FROM master_controllers mc
JOIN job_sites js ON mc.job_site_id = js.id
WHERE js.name = 'Sunset Valley Apartments' AND mc.controller_number = 1
ON CONFLICT (controller_id, zone_number) DO NOTHING;

-- Add zones for Sunset Valley controller 2
INSERT INTO master_zones (controller_id, zone_number, type)
SELECT mc.id, 1, 'spray'
FROM master_controllers mc
JOIN job_sites js ON mc.job_site_id = js.id
WHERE js.name = 'Sunset Valley Apartments' AND mc.controller_number = 2
ON CONFLICT (controller_id, zone_number) DO NOTHING;

INSERT INTO master_zones (controller_id, zone_number, type)
SELECT mc.id, 2, 'spray'
FROM master_controllers mc
JOIN job_sites js ON mc.job_site_id = js.id
WHERE js.name = 'Sunset Valley Apartments' AND mc.controller_number = 2
ON CONFLICT (controller_id, zone_number) DO NOTHING;

INSERT INTO master_zones (controller_id, zone_number, type)
SELECT mc.id, 3, 'rotor'
FROM master_controllers mc
JOIN job_sites js ON mc.job_site_id = js.id
WHERE js.name = 'Sunset Valley Apartments' AND mc.controller_number = 2
ON CONFLICT (controller_id, zone_number) DO NOTHING;

INSERT INTO master_zones (controller_id, zone_number, type)
SELECT mc.id, 4, 'drip'
FROM master_controllers mc
JOIN job_sites js ON mc.job_site_id = js.id
WHERE js.name = 'Sunset Valley Apartments' AND mc.controller_number = 2
ON CONFLICT (controller_id, zone_number) DO NOTHING;

-- Insert sample data for Green Meadows Community
INSERT INTO master_controllers (job_site_id, controller_number, description, location)
SELECT id, 1, 'North section controller', 'North parking lot'
FROM job_sites WHERE name = 'Green Meadows Community'
ON CONFLICT (job_site_id, controller_number) DO NOTHING;

INSERT INTO master_controllers (job_site_id, controller_number, description, location)
SELECT id, 2, 'South section controller', 'South entrance'
FROM job_sites WHERE name = 'Green Meadows Community'
ON CONFLICT (job_site_id, controller_number) DO NOTHING;

INSERT INTO master_controllers (job_site_id, controller_number, description, location)
SELECT id, 3, 'Common area controller', 'Central courtyard'
FROM job_sites WHERE name = 'Green Meadows Community'
ON CONFLICT (job_site_id, controller_number) DO NOTHING;

-- Add zones for Green Meadows controllers
INSERT INTO master_zones (controller_id, zone_number, type)
SELECT mc.id, gs.zone_number, gs.zone_type
FROM master_controllers mc
JOIN job_sites js ON mc.job_site_id = js.id
CROSS JOIN (
  VALUES 
    (1, 1, 'rotor'), (1, 2, 'rotor'), (1, 3, 'spray'), (1, 4, 'spray'), (1, 5, 'spray'), (1, 6, 'drip'),
    (2, 1, 'spray'), (2, 2, 'spray'), (2, 3, 'rotor'), (2, 4, 'drip'),
    (3, 1, 'spray'), (3, 2, 'spray'), (3, 3, 'spray')
) AS gs(controller_num, zone_number, zone_type)
WHERE js.name = 'Green Meadows Community' AND mc.controller_number = gs.controller_num
ON CONFLICT (controller_id, zone_number) DO NOTHING;

-- Insert sample data for Desert Springs Golf Course
INSERT INTO master_controllers (job_site_id, controller_number, description, location)
SELECT id, 1, 'Holes 1-3 controller', 'Maintenance building'
FROM job_sites WHERE name = 'Desert Springs Golf Course'
ON CONFLICT (job_site_id, controller_number) DO NOTHING;

INSERT INTO master_controllers (job_site_id, controller_number, description, location)
SELECT id, 2, 'Holes 4-6 controller', 'Cart path station 1'
FROM job_sites WHERE name = 'Desert Springs Golf Course'
ON CONFLICT (job_site_id, controller_number) DO NOTHING;

INSERT INTO master_controllers (job_site_id, controller_number, description, location)
SELECT id, 3, 'Holes 7-9 controller', 'Cart path station 2'
FROM job_sites WHERE name = 'Desert Springs Golf Course'
ON CONFLICT (job_site_id, controller_number) DO NOTHING;

INSERT INTO master_controllers (job_site_id, controller_number, description, location)
SELECT id, 4, 'Clubhouse grounds controller', 'Pro shop rear'
FROM job_sites WHERE name = 'Desert Springs Golf Course'
ON CONFLICT (job_site_id, controller_number) DO NOTHING;

-- Add zones for Desert Springs controllers
INSERT INTO master_zones (controller_id, zone_number, type)
SELECT mc.id, gs.zone_number, gs.zone_type
FROM master_controllers mc
JOIN job_sites js ON mc.job_site_id = js.id
CROSS JOIN (
  VALUES 
    (1, 1, 'rotor'), (1, 2, 'rotor'), (1, 3, 'rotor'), (1, 4, 'rotor'), (1, 5, 'spray'), (1, 6, 'spray'), (1, 7, 'spray'), (1, 8, 'spray'),
    (2, 1, 'rotor'), (2, 2, 'rotor'), (2, 3, 'rotor'), (2, 4, 'rotor'), (2, 5, 'spray'), (2, 6, 'spray'),
    (3, 1, 'rotor'), (3, 2, 'rotor'), (3, 3, 'rotor'), (3, 4, 'spray'), (3, 5, 'spray'),
    (4, 1, 'spray'), (4, 2, 'spray'), (4, 3, 'drip'), (4, 4, 'drip')
) AS gs(controller_num, zone_number, zone_type)
WHERE js.name = 'Desert Springs Golf Course' AND mc.controller_number = gs.controller_num
ON CONFLICT (controller_id, zone_number) DO NOTHING;
