/*
  # Remove Old Zone Type Constraint

  1. Changes
    - Drop the CHECK constraint on zones.type that limited values to ('rotor', 'spray', 'drip')
    - Update default value to match zone_types table naming convention

  2. Reason
    - The old constraint is case-sensitive and prevents using zone_types table values
    - Zone types are now managed through the zone_types table
*/

-- Drop the old CHECK constraint on zones.type
ALTER TABLE zones DROP CONSTRAINT IF EXISTS master_zones_type_check;

-- Update the default value to match the zone_types naming
ALTER TABLE zones ALTER COLUMN type SET DEFAULT 'Rotor';
