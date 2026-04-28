/*
  # Seed Location Proximity Settings

  1. New Settings
    - `nearby_search_radius_miles` (default 50) - Maximum distance in miles for a property
      to be considered "nearby" and auto-highlighted on the inspection start screen
    - `nearby_property_count` (default 3) - Number of nearest properties to highlight
      when within the search radius

  2. Notes
    - These settings appear in the Google Maps section of Integration Settings
    - Used by the property selector on the Start Inspection screen
*/

INSERT INTO app_settings (key, value, description)
VALUES (
  'nearby_search_radius_miles',
  '50',
  'Maximum distance in miles for a property to be considered nearby and auto-highlighted on the inspection start screen'
)
ON CONFLICT (key) DO NOTHING;

INSERT INTO app_settings (key, value, description)
VALUES (
  'nearby_property_count',
  '3',
  'Number of nearest properties to highlight when within the search radius on the inspection start screen'
)
ON CONFLICT (key) DO NOTHING;
