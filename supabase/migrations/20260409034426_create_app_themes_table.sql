/*
  # Create Application Themes Table

  1. New Tables
    - `app_themes`
      - `id` (uuid, primary key)
      - `name` (text, unique, not null) - Theme display name
      - `slug` (text, unique, not null) - URL-friendly identifier (e.g., "light", "dark", "greyscale")
      - `is_builtin` (boolean, default false) - Whether this is a system-provided theme
      - `is_active` (boolean, default false) - Whether this theme is currently active for the app
      - `app_colors` (jsonb, not null) - Application UI colors (header, menu, footer, primary, secondary, etc.)
      - `report_colors` (jsonb, not null) - Report/PDF colors (all 16 report style fields)
      - `created_by` (uuid, references auth.users) - User who created the theme
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `app_themes` table
    - All authenticated users can read themes
    - Only Admin users can insert, update, and delete themes

  3. Notes
    - Built-in themes (Light, Dark, Greyscale) are seeded and cannot be deleted
    - Custom themes can be created by admins based on color settings
    - Only one theme can be active at a time
*/

CREATE TABLE IF NOT EXISTS app_themes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  slug text UNIQUE NOT NULL,
  is_builtin boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT false,
  app_colors jsonb NOT NULL DEFAULT '{}'::jsonb,
  report_colors jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE app_themes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read themes"
  ON app_themes FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can insert themes"
  ON app_themes FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND lower(user_profiles.role) = 'admin'
    )
  );

CREATE POLICY "Admins can update themes"
  ON app_themes FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND lower(user_profiles.role) = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND lower(user_profiles.role) = 'admin'
    )
  );

CREATE POLICY "Admins can delete non-builtin themes"
  ON app_themes FOR DELETE
  TO authenticated
  USING (
    is_builtin = false
    AND EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND lower(user_profiles.role) = 'admin'
    )
  );

-- Seed built-in themes

-- Light theme (current defaults)
INSERT INTO app_themes (name, slug, is_builtin, is_active, app_colors, report_colors)
VALUES (
  'Light',
  'light',
  true,
  true,
  '{
    "primary_color": "#2563eb",
    "secondary_color": "#1e40af",
    "header_bg_color": "#ffffff",
    "header_text_color": "#1f2937",
    "menu_bg_color": "#ffffff",
    "menu_text_color": "#374151",
    "footer_bg_color": "#ffffff",
    "footer_text_color": "#6b7280",
    "page_bg_color": "#f9fafb",
    "card_bg_color": "#ffffff",
    "text_primary_color": "#111827",
    "text_secondary_color": "#6b7280",
    "border_color": "#e5e7eb",
    "input_bg_color": "#ffffff",
    "input_border_color": "#d1d5db",
    "hover_bg_color": "#f3f4f6",
    "active_item_bg": "#dbeafe",
    "active_item_text": "#2563eb"
  }'::jsonb,
  '{
    "header_color": "#5B1A2A",
    "header_text_color": "#FFFFFF",
    "body_background_color": "#FFFFFF",
    "body_text_color": "#2D2D2D",
    "table_header_color": "#F0EDE6",
    "table_header_label_color": "#3E3E3E",
    "section_heading_color": "#5B1A2A",
    "controller_header_color": "#F5F3EE",
    "info_label_color": "#6B6B5E",
    "summary_bg_color": "#F5F3EE",
    "summary_text_color": "#2D2D2D",
    "summary_highlight_color": "#A0522D",
    "border_color": "#D5CEBD",
    "ok_status_color": "#4A6B2A",
    "issue_status_color": "#A0522D",
    "issue_row_bg_color": "#FDF6EF"
  }'::jsonb
)
ON CONFLICT (slug) DO NOTHING;

-- Dark theme
INSERT INTO app_themes (name, slug, is_builtin, is_active, app_colors, report_colors)
VALUES (
  'Dark',
  'dark',
  true,
  false,
  '{
    "primary_color": "#3b82f6",
    "secondary_color": "#60a5fa",
    "header_bg_color": "#111827",
    "header_text_color": "#f9fafb",
    "menu_bg_color": "#1f2937",
    "menu_text_color": "#d1d5db",
    "footer_bg_color": "#111827",
    "footer_text_color": "#9ca3af",
    "page_bg_color": "#0f172a",
    "card_bg_color": "#1e293b",
    "text_primary_color": "#f1f5f9",
    "text_secondary_color": "#94a3b8",
    "border_color": "#334155",
    "input_bg_color": "#1e293b",
    "input_border_color": "#475569",
    "hover_bg_color": "#334155",
    "active_item_bg": "#1e3a5f",
    "active_item_text": "#60a5fa"
  }'::jsonb,
  '{
    "header_color": "#1e293b",
    "header_text_color": "#f1f5f9",
    "body_background_color": "#0f172a",
    "body_text_color": "#e2e8f0",
    "table_header_color": "#1e293b",
    "table_header_label_color": "#cbd5e1",
    "section_heading_color": "#e2e8f0",
    "controller_header_color": "#1e293b",
    "info_label_color": "#94a3b8",
    "summary_bg_color": "#1e293b",
    "summary_text_color": "#e2e8f0",
    "summary_highlight_color": "#f59e0b",
    "border_color": "#334155",
    "ok_status_color": "#4ade80",
    "issue_status_color": "#fbbf24",
    "issue_row_bg_color": "#422006"
  }'::jsonb
)
ON CONFLICT (slug) DO NOTHING;

-- Greyscale theme (professional print quality)
INSERT INTO app_themes (name, slug, is_builtin, is_active, app_colors, report_colors)
VALUES (
  'Greyscale',
  'greyscale',
  true,
  false,
  '{
    "primary_color": "#374151",
    "secondary_color": "#4b5563",
    "header_bg_color": "#f9fafb",
    "header_text_color": "#111827",
    "menu_bg_color": "#f3f4f6",
    "menu_text_color": "#374151",
    "footer_bg_color": "#f9fafb",
    "footer_text_color": "#6b7280",
    "page_bg_color": "#f3f4f6",
    "card_bg_color": "#ffffff",
    "text_primary_color": "#111827",
    "text_secondary_color": "#6b7280",
    "border_color": "#d1d5db",
    "input_bg_color": "#ffffff",
    "input_border_color": "#d1d5db",
    "hover_bg_color": "#e5e7eb",
    "active_item_bg": "#e5e7eb",
    "active_item_text": "#111827"
  }'::jsonb,
  '{
    "header_color": "#1f2937",
    "header_text_color": "#ffffff",
    "body_background_color": "#ffffff",
    "body_text_color": "#1f2937",
    "table_header_color": "#f3f4f6",
    "table_header_label_color": "#374151",
    "section_heading_color": "#1f2937",
    "controller_header_color": "#f9fafb",
    "info_label_color": "#6b7280",
    "summary_bg_color": "#f9fafb",
    "summary_text_color": "#1f2937",
    "summary_highlight_color": "#374151",
    "border_color": "#d1d5db",
    "ok_status_color": "#374151",
    "issue_status_color": "#6b7280",
    "issue_row_bg_color": "#f9fafb"
  }'::jsonb
)
ON CONFLICT (slug) DO NOTHING;
