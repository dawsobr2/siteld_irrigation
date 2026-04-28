import { supabase } from '../lib/supabase';
import type { AppTheme, AppColors, ReportColors } from '../types/theme';

const THEME_STORAGE_KEY = 'app_active_theme_slug';

export async function fetchAllThemes(): Promise<AppTheme[]> {
  const { data, error } = await supabase
    .from('app_themes')
    .select('*')
    .order('is_builtin', { ascending: false })
    .order('name');

  if (error) throw error;
  return data || [];
}

export async function fetchActiveTheme(): Promise<AppTheme | null> {
  const { data, error } = await supabase
    .from('app_themes')
    .select('*')
    .eq('is_active', true)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function activateTheme(themeId: string): Promise<void> {
  const { error: deactivateError } = await supabase
    .from('app_themes')
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq('is_active', true);

  if (deactivateError) throw deactivateError;

  const { error: activateError } = await supabase
    .from('app_themes')
    .update({ is_active: true, updated_at: new Date().toISOString() })
    .eq('id', themeId);

  if (activateError) throw activateError;

  const { data: theme } = await supabase
    .from('app_themes')
    .select('app_colors, report_colors')
    .eq('id', themeId)
    .maybeSingle();

  if (theme) {
    await syncThemeToLegacyTables(theme.app_colors, theme.report_colors);
  }
}

async function syncThemeToLegacyTables(
  appColors: AppColors,
  reportColors: ReportColors
): Promise<void> {
  const { data: brandRow } = await supabase
    .from('brand_settings')
    .select('id')
    .maybeSingle();

  if (brandRow) {
    await supabase
      .from('brand_settings')
      .update({
        primary_color: appColors.primary_color,
        secondary_color: appColors.secondary_color,
        header_bg_color: appColors.header_bg_color,
        menu_bg_color: appColors.menu_bg_color,
        footer_bg_color: appColors.footer_bg_color,
        footer_text_color: appColors.footer_text_color,
        menu_text_color: appColors.menu_text_color,
        updated_at: new Date().toISOString(),
      })
      .eq('id', brandRow.id);
  }

  const { data: styleRow } = await supabase
    .from('report_style_settings')
    .select('id')
    .maybeSingle();

  if (styleRow) {
    await supabase
      .from('report_style_settings')
      .update({
        ...reportColors,
        updated_at: new Date().toISOString(),
      })
      .eq('id', styleRow.id);
  }
}

export async function createTheme(theme: {
  name: string;
  slug: string;
  app_colors: AppColors;
  report_colors: ReportColors;
}): Promise<AppTheme> {
  const { data: { user } } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from('app_themes')
    .insert({
      name: theme.name,
      slug: theme.slug,
      is_builtin: false,
      is_active: false,
      app_colors: theme.app_colors,
      report_colors: theme.report_colors,
      created_by: user?.id || null,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateTheme(
  id: string,
  updates: Partial<Pick<AppTheme, 'name' | 'app_colors' | 'report_colors'>>
): Promise<void> {
  const { error } = await supabase
    .from('app_themes')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id);

  if (error) throw error;

  const { data: theme } = await supabase
    .from('app_themes')
    .select('is_active, app_colors, report_colors')
    .eq('id', id)
    .maybeSingle();

  if (theme?.is_active) {
    await syncThemeToLegacyTables(theme.app_colors, theme.report_colors);
  }
}

export async function deleteTheme(id: string): Promise<void> {
  const { error } = await supabase
    .from('app_themes')
    .delete()
    .eq('id', id)
    .eq('is_builtin', false);

  if (error) throw error;
}

export function applyThemeToDOM(appColors: AppColors): void {
  const root = document.documentElement;

  root.style.setProperty('--color-primary', appColors.primary_color);
  root.style.setProperty('--color-secondary', appColors.secondary_color);
  root.style.setProperty('--color-header-bg', appColors.header_bg_color);
  root.style.setProperty('--color-header-text', appColors.header_text_color);
  root.style.setProperty('--color-menu-bg', appColors.menu_bg_color);
  root.style.setProperty('--color-menu-text', appColors.menu_text_color);
  root.style.setProperty('--color-footer-bg', appColors.footer_bg_color);
  root.style.setProperty('--color-footer-text', appColors.footer_text_color);
  root.style.setProperty('--color-page-bg', appColors.page_bg_color);
  root.style.setProperty('--color-card-bg', appColors.card_bg_color);
  root.style.setProperty('--color-text-primary', appColors.text_primary_color);
  root.style.setProperty('--color-text-secondary', appColors.text_secondary_color);
  root.style.setProperty('--color-border', appColors.border_color);
  root.style.setProperty('--color-input-bg', appColors.input_bg_color);
  root.style.setProperty('--color-input-border', appColors.input_border_color);
  root.style.setProperty('--color-hover-bg', appColors.hover_bg_color);
  root.style.setProperty('--color-active-item-bg', appColors.active_item_bg);
  root.style.setProperty('--color-active-item-text', appColors.active_item_text);
}

export function getStoredThemeSlug(): string | null {
  return localStorage.getItem(THEME_STORAGE_KEY);
}

export function storeThemeSlug(slug: string): void {
  localStorage.setItem(THEME_STORAGE_KEY, slug);
}
