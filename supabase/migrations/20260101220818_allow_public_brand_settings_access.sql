/*
  # Allow Public Access to Brand Settings

  1. Changes
    - Add policy to allow unauthenticated (anonymous) users to view brand settings
    - This enables the login page to display custom logo and colors

  2. Security
    - Read-only access for anonymous users
    - Still maintains existing authenticated user and admin policies
    - Anonymous users can only SELECT, not modify
*/

-- Drop the existing restrictive policy
DROP POLICY IF EXISTS "Anyone can view brand settings" ON brand_settings;

-- Create a new policy that allows both authenticated and anonymous users to read
CREATE POLICY "Public can view brand settings"
  ON brand_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);
