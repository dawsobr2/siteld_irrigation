/*
  # Add GPS Location to Zones

  ## Summary
  Adds GPS coordinate tracking to irrigation zones, matching the same pattern
  used by controllers, water meters, and double checks.

  ## Changes
  - `zones` table: New nullable `gps_location` jsonb column storing `{latitude, longitude}`

  ## Notes
  - Column is nullable so existing zones are unaffected
  - No RLS changes required (zones inherit their controller's RLS context)
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'zones' AND column_name = 'gps_location'
  ) THEN
    ALTER TABLE zones ADD COLUMN gps_location jsonb DEFAULT NULL;
  END IF;
END $$;
