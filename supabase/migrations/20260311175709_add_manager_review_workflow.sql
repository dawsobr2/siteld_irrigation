/*
  # Add Manager Review Workflow

  1. New Report Statuses
    - `rejected` - Report rejected by manager, needs field tech revisions
    - `approved` - Report approved by manager, ready for customer delivery

  2. Modified Tables
    - `report_statuses` - Updated check constraint to allow new status types
    - `inspection_reports`
      - Added `manager_notes` (text) - Private notes visible only to managers/admins
      - Added `rejection_reason` (text) - Reason shown to field tech when report is rejected
      - Added `reviewed_by` (uuid) - ID of the manager who reviewed the report
      - Added `reviewed_at` (timestamptz) - Timestamp of when the review occurred

  3. Security
    - Manager review columns support the approval/rejection workflow
*/

-- Update the check constraint to allow new status types
ALTER TABLE report_statuses
  DROP CONSTRAINT IF EXISTS report_statuses_status_type_check;

ALTER TABLE report_statuses
  ADD CONSTRAINT report_statuses_status_type_check
  CHECK (status_type = ANY (ARRAY['draft'::text, 'submitted'::text, 'work_order'::text, 'complete'::text, 'rejected'::text, 'approved'::text]));

-- Insert new statuses
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM report_statuses WHERE status_type = 'rejected'
  ) THEN
    INSERT INTO report_statuses (status_type, label, color, order_index)
    VALUES ('rejected', 'Rejected', '#EF4444', 5);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM report_statuses WHERE status_type = 'approved'
  ) THEN
    INSERT INTO report_statuses (status_type, label, color, order_index)
    VALUES ('approved', 'Approved', '#059669', 6);
  END IF;
END $$;

-- Add manager review columns to inspection_reports
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'inspection_reports' AND column_name = 'manager_notes'
  ) THEN
    ALTER TABLE inspection_reports ADD COLUMN manager_notes text DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'inspection_reports' AND column_name = 'rejection_reason'
  ) THEN
    ALTER TABLE inspection_reports ADD COLUMN rejection_reason text DEFAULT '';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'inspection_reports' AND column_name = 'reviewed_by'
  ) THEN
    ALTER TABLE inspection_reports ADD COLUMN reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'inspection_reports' AND column_name = 'reviewed_at'
  ) THEN
    ALTER TABLE inspection_reports ADD COLUMN reviewed_at timestamptz;
  END IF;
END $$;