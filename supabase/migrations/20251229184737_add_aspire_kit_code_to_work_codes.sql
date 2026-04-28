/*
  # Add Aspire Kit Code to Work Codes

  1. Schema Changes
    - Add `aspire_kit_code` column to `work_codes` table
      - Type: text (nullable)
      - Purpose: Maps inspection issues to Aspire opportunity kit line items
      - Optional field for integration purposes
  
  2. Notes
    - This is an optional field that can be left empty
    - Used for mapping work codes to external Aspire system
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'work_codes' AND column_name = 'aspire_kit_code'
  ) THEN
    ALTER TABLE work_codes ADD COLUMN aspire_kit_code text;
  END IF;
END $$;
