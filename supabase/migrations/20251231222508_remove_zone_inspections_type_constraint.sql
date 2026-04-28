/*
  # Remove Zone Inspections Type Constraint

  1. Changes
    - Drop the CHECK constraint on zone_inspections.type that limited values to ('rotor', 'spray', 'drip')

  2. Reason
    - The constraint is outdated and uses lowercase values
    - Zone types are now managed through the zone_types table with capitalized names
    - The zones table now stores types like 'Rotor', 'Spray', 'Drip', 'Bubblers'
    - When copying zone.type to zone_inspections.type, the old constraint causes failures
*/

-- Drop the old CHECK constraint on zone_inspections.type
ALTER TABLE zone_inspections DROP CONSTRAINT IF EXISTS zone_inspections_type_check;
