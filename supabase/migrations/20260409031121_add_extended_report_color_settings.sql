/*
  # Add extended report color settings

  1. Modified Tables
    - `report_style_settings`
      - `header_text_color` (text, default '#ffffff') - Text color on the report header banner
      - `body_text_color` (text, default '#1f2937') - Main body text color throughout the report
      - `info_label_color` (text, default '#6b7280') - Color for info labels in the report header info block
      - `summary_bg_color` (text, default '#f9fafb') - Background color for the summary statistics bar
      - `summary_text_color` (text, default '#1f2937') - Text color for summary bar values
      - `summary_highlight_color` (text, default '#d97706') - Highlight color for issue counts in the summary bar
      - `border_color` (text, default '#e5e7eb') - Border color used throughout the report
      - `ok_status_color` (text, default '#16a34a') - Color for OK/pass status indicators
      - `issue_status_color` (text, default '#d97706') - Color for issue/warning status indicators
      - `issue_row_bg_color` (text, default '#fffbeb') - Background color for rows that have issues

  2. Notes
    - These colors were previously hardcoded in CSS and component code
    - Adding them as configurable settings allows full report color customization
    - All defaults match the existing hardcoded values for backward compatibility
*/

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'report_style_settings' AND column_name = 'header_text_color') THEN
    ALTER TABLE report_style_settings ADD COLUMN header_text_color text DEFAULT '#ffffff' NOT NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'report_style_settings' AND column_name = 'body_text_color') THEN
    ALTER TABLE report_style_settings ADD COLUMN body_text_color text DEFAULT '#1f2937' NOT NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'report_style_settings' AND column_name = 'info_label_color') THEN
    ALTER TABLE report_style_settings ADD COLUMN info_label_color text DEFAULT '#6b7280' NOT NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'report_style_settings' AND column_name = 'summary_bg_color') THEN
    ALTER TABLE report_style_settings ADD COLUMN summary_bg_color text DEFAULT '#f9fafb' NOT NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'report_style_settings' AND column_name = 'summary_text_color') THEN
    ALTER TABLE report_style_settings ADD COLUMN summary_text_color text DEFAULT '#1f2937' NOT NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'report_style_settings' AND column_name = 'summary_highlight_color') THEN
    ALTER TABLE report_style_settings ADD COLUMN summary_highlight_color text DEFAULT '#d97706' NOT NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'report_style_settings' AND column_name = 'border_color') THEN
    ALTER TABLE report_style_settings ADD COLUMN border_color text DEFAULT '#e5e7eb' NOT NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'report_style_settings' AND column_name = 'ok_status_color') THEN
    ALTER TABLE report_style_settings ADD COLUMN ok_status_color text DEFAULT '#16a34a' NOT NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'report_style_settings' AND column_name = 'issue_status_color') THEN
    ALTER TABLE report_style_settings ADD COLUMN issue_status_color text DEFAULT '#d97706' NOT NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'report_style_settings' AND column_name = 'issue_row_bg_color') THEN
    ALTER TABLE report_style_settings ADD COLUMN issue_row_bg_color text DEFAULT '#fffbeb' NOT NULL;
  END IF;
END $$;
