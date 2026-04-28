/*
  # Rename Work Code Tables

  1. Changes
    - Rename `work_codes` to `work_codes_zone`
    - Rename `controller_failure_codes` to `work_codes_controller`
    - Rename `doublecheck_failure_codes` to `work_codes_doublecheck`
  
  2. Impact
    - All foreign key constraints will be automatically updated
    - All indexes will be preserved
    - All RLS policies will be preserved
  
  3. Notes
    - Table renames are safe operations that preserve all data
    - Application code must be updated to use new table names
*/

-- Rename work_codes to work_codes_zone
ALTER TABLE IF EXISTS work_codes RENAME TO work_codes_zone;

-- Rename controller_failure_codes to work_codes_controller
ALTER TABLE IF EXISTS controller_failure_codes RENAME TO work_codes_controller;

-- Rename doublecheck_failure_codes to work_codes_doublecheck
ALTER TABLE IF EXISTS doublecheck_failure_codes RENAME TO work_codes_doublecheck;