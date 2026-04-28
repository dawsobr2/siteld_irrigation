/*
  # Add Controller Properties

  1. Changes to controllers table
    - Add `manufacturer_id` (uuid, foreign key to controller_manufacturers) - Links to manufacturer
    - Add `model` (text) - Controller model number/name
    - Add `serial_number` (text) - Serial number of the controller
    
  2. Notes
    - All fields are optional to maintain backward compatibility
    - Manufacturer is a foreign key to allow standardized manufacturer list
    - Model and serial number are free text fields for flexibility
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'controllers' AND column_name = 'manufacturer_id'
  ) THEN
    ALTER TABLE controllers ADD COLUMN manufacturer_id uuid REFERENCES controller_manufacturers(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'controllers' AND column_name = 'model'
  ) THEN
    ALTER TABLE controllers ADD COLUMN model text DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'controllers' AND column_name = 'serial_number'
  ) THEN
    ALTER TABLE controllers ADD COLUMN serial_number text DEFAULT '';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_controllers_manufacturer ON controllers(manufacturer_id);