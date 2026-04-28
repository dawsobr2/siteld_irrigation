/*
  # Create Integration Logs Table

  1. New Tables
    - `integration_logs`
      - `id` (uuid, primary key)
      - `integration_name` (text) - Name of the integration: 'aspire', 'google_maps', 'azure_email'
      - `action` (text) - The action performed: 'test', 'sync', 'send_email', 'geocode', etc.
      - `status` (text) - 'success', 'error', 'info'
      - `message` (text) - Human-readable description of the log entry
      - `request_summary` (jsonb) - Summary of the request (URL, method, action, redacted params)
      - `response_summary` (jsonb) - Summary of the response (status code, key fields, error message)
      - `duration_ms` (integer) - How long the operation took in milliseconds
      - `user_id` (uuid, nullable) - The user who triggered the action
      - `user_email` (text) - Email of the user who triggered the action
      - `metadata` (jsonb) - Additional context (report_id, property_id, etc.)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on `integration_logs` table
    - Admin and Manager users can read logs
    - Only service role (edge functions) and authenticated users can insert logs
*/

CREATE TABLE IF NOT EXISTS integration_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_name text NOT NULL,
  action text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'info' CHECK (status IN ('success', 'error', 'info')),
  message text NOT NULL DEFAULT '',
  request_summary jsonb,
  response_summary jsonb,
  duration_ms integer,
  user_id uuid REFERENCES auth.users(id),
  user_email text NOT NULL DEFAULT '',
  metadata jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE integration_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and managers can view integration logs"
  ON integration_logs
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('Admin', 'Manager')
    )
  );

CREATE POLICY "Authenticated users can insert integration logs"
  ON integration_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE INDEX IF NOT EXISTS idx_integration_logs_integration_name ON integration_logs(integration_name);
CREATE INDEX IF NOT EXISTS idx_integration_logs_created_at ON integration_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_integration_logs_status ON integration_logs(status);
