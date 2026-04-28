/*
  # Add Aspire integration fields to work_codes_system

  1. Modified Tables
    - `work_codes_system`
      - Added `item_code` (text, nullable) - The ItemCode value from Aspire (e.g., Controller, Zone, DoubleCheck)
      - Added `aspire_catalog_item_id` (integer, nullable) - The CatalogItemID from Aspire for tracking synced items

  2. Notes
    - item_code determines which inspection type the work code applies to (Controller, Zone, DoubleCheck)
    - aspire_catalog_item_id enables future re-sync to detect updates/deletions
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'work_codes_system' AND column_name = 'item_code'
  ) THEN
    ALTER TABLE work_codes_system ADD COLUMN item_code text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'work_codes_system' AND column_name = 'aspire_catalog_item_id'
  ) THEN
    ALTER TABLE work_codes_system ADD COLUMN aspire_catalog_item_id integer;
  END IF;
END $$;
