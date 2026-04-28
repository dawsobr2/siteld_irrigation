/*
  # Add Default Zone Type Feature

  1. Changes to zone_types table
    - Add `is_default` boolean column (default false)
    - Add unique partial index to ensure only one zone type can be default
    - Add trigger to ensure at least one zone type is default if none exist

  2. Security
    - No changes to RLS policies needed (inherits existing policies)

  3. Notes
    - When a zone type is set as default, all other zone types are automatically set to non-default
    - The first zone type created will automatically become the default if no default exists
*/

-- Add is_default column to zone_types
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'zone_types' AND column_name = 'is_default'
  ) THEN
    ALTER TABLE zone_types ADD COLUMN is_default boolean DEFAULT false NOT NULL;
  END IF;
END $$;

-- Create unique partial index to ensure only one default zone type
DROP INDEX IF EXISTS idx_zone_types_single_default;
CREATE UNIQUE INDEX idx_zone_types_single_default 
ON zone_types (is_default) 
WHERE is_default = true;

-- Function to ensure only one default zone type
CREATE OR REPLACE FUNCTION ensure_single_default_zone_type()
RETURNS TRIGGER AS $$
BEGIN
  -- If setting this zone type as default, unset all others
  IF NEW.is_default = true THEN
    UPDATE zone_types 
    SET is_default = false 
    WHERE id != NEW.id AND is_default = true;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to enforce single default
DROP TRIGGER IF EXISTS trigger_ensure_single_default_zone_type ON zone_types;
CREATE TRIGGER trigger_ensure_single_default_zone_type
  BEFORE INSERT OR UPDATE ON zone_types
  FOR EACH ROW
  EXECUTE FUNCTION ensure_single_default_zone_type();

-- Set the first zone type as default if no default exists
DO $$
DECLARE
  default_exists boolean;
  first_zone_type_id uuid;
BEGIN
  -- Check if any default exists
  SELECT EXISTS(SELECT 1 FROM zone_types WHERE is_default = true) INTO default_exists;
  
  -- If no default exists, set the first one as default
  IF NOT default_exists THEN
    SELECT id INTO first_zone_type_id FROM zone_types ORDER BY name LIMIT 1;

    IF first_zone_type_id IS NOT NULL THEN
      UPDATE zone_types SET is_default = true WHERE id = first_zone_type_id;
    END IF;
  END IF;
END $$;
