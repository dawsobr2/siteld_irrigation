/*
  # Create Event Logs Table

  1. New Tables
    - `event_logs`
      - `id` (uuid, primary key)
      - `severity` (text: error, warning, info, debug)
      - `category` (text: rls_rejection, api_error, network_error, auth_error, validation_error, edge_function_error, unexpected_state)
      - `message` (text)
      - `metadata` (jsonb - stores user context, request details, stack traces)
      - `user_id` (uuid, nullable)
      - `user_email` (text)
      - `created_at` (timestamptz)

  2. Constraints
    - Check constraint on severity to enforce valid values
    - Check constraint on category to enforce valid values

  3. Indexes
    - Index on created_at for efficient date range filtering
    - Index on category for efficient category filtering
    - Index on severity for efficient severity filtering

  4. Security
    - Enable RLS on event_logs table
    - Admin users can SELECT (view all event logs)
    - All authenticated users can INSERT (so logging never fails due to permissions)

  5. Notes
    - Old entries should be cleaned up periodically (retention policy can be added later)
    - The INSERT policy is permissive so event logging never breaks due to RLS
*/

CREATE TABLE IF NOT EXISTS event_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  severity text NOT NULL DEFAULT 'info',
  category text NOT NULL DEFAULT 'unexpected_state',
  message text NOT NULL DEFAULT '',
  metadata jsonb,
  user_id uuid,
  user_email text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT event_logs_severity_check CHECK (
    severity IN ('error', 'warning', 'info', 'debug')
  ),
  CONSTRAINT event_logs_category_check CHECK (
    category IN ('rls_rejection', 'api_error', 'network_error', 'auth_error', 'validation_error', 'edge_function_error', 'unexpected_state')
  )
);

CREATE INDEX IF NOT EXISTS idx_event_logs_created_at ON event_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_event_logs_category ON event_logs (category);
CREATE INDEX IF NOT EXISTS idx_event_logs_severity ON event_logs (severity);

ALTER TABLE event_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view event logs"
  ON event_logs
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND lower(user_profiles.role) = 'admin'
    )
  );

CREATE POLICY "Authenticated users can insert event logs"
  ON event_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (true);
