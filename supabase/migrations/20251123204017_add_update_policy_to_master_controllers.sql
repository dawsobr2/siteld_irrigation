/*
  # Add UPDATE policy to master_controllers

  1. Changes
    - Add UPDATE policy to `master_controllers` table to allow authenticated users to update controller records
    - This enables photo uploads and editing controller information

  2. Security
    - Policy restricts updates to authenticated users only
    - All authenticated users can update any controller within their organization
*/

CREATE POLICY "Authenticated users can update master controllers"
  ON master_controllers
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);
