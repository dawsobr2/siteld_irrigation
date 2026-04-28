/*
  # Create audit_logs table for comprehensive activity tracking

  1. New Tables
    - `audit_logs`
      - `id` (uuid, primary key) - Unique identifier
      - `user_id` (uuid, nullable) - The user who performed the action
      - `user_email` (text) - Denormalized email for fast display
      - `user_role` (text) - Role at time of action
      - `action` (text, not null) - Action type: create, update, delete, submit, approve, reject, upload, email_sent, login, logout
      - `entity_type` (text, not null) - Type of entity acted upon
      - `entity_id` (uuid, nullable) - ID of the entity
      - `entity_label` (text, nullable) - Human-readable label
      - `parent_entity_type` (text, nullable) - Parent entity type for nested items
      - `parent_entity_id` (uuid, nullable) - Parent entity ID
      - `parent_entity_label` (text, nullable) - Parent entity label
      - `details` (jsonb, nullable) - Structured change data
      - `page_context` (text, nullable) - Page where action was performed
      - `created_at` (timestamptz) - When the action occurred

  2. Indexes
    - Primary sort index on created_at DESC
    - Indexes on user_id, entity_type, action for filtering
    - Composite index on (entity_type, entity_id) for entity lookups

  3. Security
    - RLS enabled
    - SELECT: Admin role only
    - INSERT: All authenticated users
    - No UPDATE or DELETE policies (audit logs are immutable)
*/

CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  user_email text NOT NULL DEFAULT '',
  user_role text NOT NULL DEFAULT '',
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  entity_label text,
  parent_entity_type text,
  parent_entity_id uuid,
  parent_entity_label text,
  details jsonb,
  page_context text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity_type ON audit_logs (entity_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs (action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity_lookup ON audit_logs (entity_type, entity_id);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read audit logs"
  ON audit_logs
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND lower(user_profiles.role) = 'admin'
    )
  );

CREATE POLICY "Authenticated users can insert audit logs"
  ON audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (true);
