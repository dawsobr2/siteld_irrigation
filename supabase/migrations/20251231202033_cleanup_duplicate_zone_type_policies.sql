/*
  # Cleanup Duplicate Zone Type Policies

  1. Changes
    - Remove duplicate RLS policies on zone_types table
    - Keep only the "Admin and Manager" versions which are more permissive
    - This ensures clean, non-conflicting policies

  2. Security
    - Maintains same security level (admin and manager can manage zone types)
    - Removes potential policy conflicts
*/

-- Drop the admin-only policies (we'll keep the admin+manager versions)
DROP POLICY IF EXISTS "Admins can insert zone types" ON zone_types;
DROP POLICY IF EXISTS "Admins can update zone types" ON zone_types;
DROP POLICY IF EXISTS "Admins can delete zone types" ON zone_types;

-- Drop the duplicate "Anyone can view" policy
DROP POLICY IF EXISTS "Anyone can view zone types" ON zone_types;

-- Ensure we have the correct policies
DO $$
BEGIN
  -- Check if Admin and Manager policies exist, if not create them
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'zone_types' 
    AND policyname = 'Admin and Manager can insert zone types'
  ) THEN
    CREATE POLICY "Admin and Manager can insert zone types"
      ON zone_types
      FOR INSERT
      TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM user_profiles
          WHERE user_profiles.id = auth.uid()
          AND user_profiles.role IN ('admin', 'manager')
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'zone_types' 
    AND policyname = 'Admin and Manager can update zone types'
  ) THEN
    CREATE POLICY "Admin and Manager can update zone types"
      ON zone_types
      FOR UPDATE
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM user_profiles
          WHERE user_profiles.id = auth.uid()
          AND user_profiles.role IN ('admin', 'manager')
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM user_profiles
          WHERE user_profiles.id = auth.uid()
          AND user_profiles.role IN ('admin', 'manager')
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'zone_types' 
    AND policyname = 'Admin and Manager can delete zone types'
  ) THEN
    CREATE POLICY "Admin and Manager can delete zone types"
      ON zone_types
      FOR DELETE
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM user_profiles
          WHERE user_profiles.id = auth.uid()
          AND user_profiles.role IN ('admin', 'manager')
        )
      );
  END IF;
END $$;
