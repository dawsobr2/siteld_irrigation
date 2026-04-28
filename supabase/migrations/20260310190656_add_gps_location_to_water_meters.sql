/*
  # Add GPS location to water meters

  1. Modified Tables
    - `water_meters`
      - Added `gps_location` (jsonb, nullable) - stores latitude/longitude coordinates for the meter's physical position

  2. Notes
    - Allows field workers to capture the exact GPS position of each water meter
    - Stored as JSONB with latitude and longitude properties, matching the pattern used by controllers and double checks
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'water_meters' AND column_name = 'gps_location'
  ) THEN
    ALTER TABLE water_meters ADD COLUMN gps_location jsonb;
  END IF;
END $$;
