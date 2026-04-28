import { useState, useEffect, useRef } from 'react';
import { Palette, Sun, Moon, Monitor, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AppTheme } from '../types/theme';
import { fetchAllThemes, activateTheme, applyThemeToDOM, storeThemeSlug } from '../services/themeService';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES } from '../lib/auditLog';
import type { UserRole } from '../lib/auth';

interface ThemeSwitcherProps {
  userRole?: UserRole | null;
  onThemeChange?: (theme: AppTheme) => void;
}

function getThemeIcon(slug: string, size: number) {
  switch (slug) {
    case 'light':
      return <Sun size={size} />;
    case 'dark':
      return <Moon size={size} />;
    default:
      return <Monitor size={size} />;
  }
}

export function ThemeSwitcher({ userRole, onThemeChange }: ThemeSwitcherProps) {
  const { t } = useTranslation('common');
  const [themes, setThemes] = useState<AppTheme[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeTheme, setActiveTheme] = useState<AppTheme | null>(null);
  const [switching, setSwitching] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadThemes();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    const handleThemeUpdate = () => loadThemes();
    window.addEventListener('themeUpdated', handleThemeUpdate);
    return () => window.removeEventListener('themeUpdated', handleThemeUpdate);
  }, []);

  const loadThemes = async () => {
    try {
      const data = await fetchAllThemes();
      setThemes(data);
      const active = data.find((th) => th.is_active);
      if (active) setActiveTheme(active);
    } catch (err) {
      console.error('Failed to load themes:', err);
    }
  };

  const handleSelectTheme = async (theme: AppTheme) => {
    if (theme.id === activeTheme?.id || switching) return;

    if (userRole !== 'Admin') {
      setIsOpen(false);
      return;
    }

    setSwitching(true);
    try {
      await activateTheme(theme.id);
      applyThemeToDOM(theme.app_colors);
      storeThemeSlug(theme.slug);
      setActiveTheme(theme);
      onThemeChange?.(theme);

      logAudit({
        action: AUDIT_ACTIONS.UPDATE,
        entityType: AUDIT_ENTITIES.BRAND_SETTINGS,
        entityId: theme.id,
        entityLabel: `Theme: ${theme.name}`,
        details: {
          previous_theme: activeTheme?.name || 'unknown',
          new_theme: theme.name,
        },
        pageContext: 'theme-switcher',
      });

      window.dispatchEvent(new CustomEvent('brandSettingsUpdated'));
    } catch (err) {
      console.error('Failed to switch theme:', err);
    } finally {
      setSwitching(false);
      setIsOpen(false);
    }
  };

  const builtinThemes = themes.filter((t) => t.is_builtin);
  const customThemes = themes.filter((t) => !t.is_builtin);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 px-3 py-2 rounded-lg transition-colors text-sm"
        style={{
          backgroundColor: isOpen ? 'rgba(0,0,0,0.08)' : 'transparent',
        }}
        onMouseEnter={(e) => {
          if (!isOpen) e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.05)';
        }}
        onMouseLeave={(e) => {
          if (!isOpen) e.currentTarget.style.backgroundColor = 'transparent';
        }}
        title={t('themes.switchTheme')}
      >
        <Palette size={16} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1 w-56 bg-white rounded-xl shadow-xl border border-gray-200 py-2 z-50 animate-scale-in">
          <div className="px-3 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider">
            {t('themes.title')}
          </div>

          {builtinThemes.map((theme) => (
            <button
              key={theme.id}
              onClick={() => handleSelectTheme(theme)}
              disabled={switching || (userRole !== 'Admin' && theme.id !== activeTheme?.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm transition-colors ${
                theme.id === activeTheme?.id
                  ? 'bg-blue-50 text-blue-700'
                  : userRole === 'Admin'
                  ? 'text-gray-700 hover:bg-gray-50'
                  : 'text-gray-400 cursor-not-allowed'
              }`}
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 border"
                style={{
                  backgroundColor: theme.app_colors.header_bg_color,
                  borderColor: theme.app_colors.border_color,
                  color: theme.app_colors.header_text_color,
                }}
              >
                {getThemeIcon(theme.slug, 14)}
              </div>
              <div className="flex-1 text-left">
                <div className="font-medium">{theme.name}</div>
                <div className="text-xs text-gray-500">
                  {theme.slug === 'light' && t('themes.lightDesc')}
                  {theme.slug === 'dark' && t('themes.darkDesc')}
                  {theme.slug === 'greyscale' && t('themes.greyscaleDesc')}
                </div>
              </div>
              {theme.id === activeTheme?.id && (
                <Check size={16} className="text-blue-600 flex-shrink-0" />
              )}
            </button>
          ))}

          {customThemes.length > 0 && (
            <>
              <div className="border-t border-gray-100 my-1" />
              <div className="px-3 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                {t('themes.custom')}
              </div>
              {customThemes.map((theme) => (
                <button
                  key={theme.id}
                  onClick={() => handleSelectTheme(theme)}
                  disabled={switching || userRole !== 'Admin'}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm transition-colors ${
                    theme.id === activeTheme?.id
                      ? 'bg-blue-50 text-blue-700'
                      : userRole === 'Admin'
                      ? 'text-gray-700 hover:bg-gray-50'
                      : 'text-gray-400 cursor-not-allowed'
                  }`}
                >
                  <div className="flex gap-0.5 flex-shrink-0">
                    <div
                      className="w-4 h-8 rounded-l-md"
                      style={{ backgroundColor: theme.app_colors.primary_color }}
                    />
                    <div
                      className="w-4 h-8 rounded-r-md"
                      style={{ backgroundColor: theme.app_colors.header_bg_color }}
                    />
                  </div>
                  <div className="flex-1 text-left">
                    <div className="font-medium">{theme.name}</div>
                  </div>
                  {theme.id === activeTheme?.id && (
                    <Check size={16} className="text-blue-600 flex-shrink-0" />
                  )}
                </button>
              ))}
            </>
          )}

          {userRole !== 'Admin' && (
            <div className="px-3 py-2 text-xs text-gray-400 border-t border-gray-100 mt-1">
              {t('themes.adminOnly')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
