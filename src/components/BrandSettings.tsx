import { useState, useEffect } from 'react';
import { Save, Upload, AlertCircle, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES, computeChanges } from '../lib/auditLog';

interface BrandSettings {
  id: string;
  company_name: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  header_bg_color: string;
  menu_bg_color: string;
  footer_bg_color: string;
  footer_text_color: string;
  menu_text_color: string;
}

export function BrandSettings() {
  const [settings, setSettings] = useState<BrandSettings | null>(null);
  const [originalSettings, setOriginalSettings] = useState<BrandSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('brand_settings')
        .select('*')
        .maybeSingle();

      if (error) {
        console.error('Error fetching brand settings:', error);
        return;
      }

      if (data) {
        setSettings(data);
        setOriginalSettings(data);
      } else {
        const { data: newData, error: insertError } = await supabase
          .from('brand_settings')
          .insert({
            company_name: 'Irrigation Inspector',
            primary_color: '#2563eb',
            secondary_color: '#1e40af',
            header_bg_color: '#ffffff',
            menu_bg_color: '#ffffff',
            footer_bg_color: '#ffffff',
            footer_text_color: '#6b7280',
            menu_text_color: '#374151',
          })
          .select()
          .single();

        if (insertError) {
          console.error('Error creating settings:', insertError);
        } else if (newData) {
          setSettings(newData);
          setOriginalSettings(newData);
        }
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field: keyof BrandSettings, value: string) => {
    if (settings) {
      setSettings({ ...settings, [field]: value });
    }
  };

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !settings) return;

    if (!file.type.startsWith('image/')) {
      setMessage({ type: 'error', text: 'Please upload an image file' });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'File size must be less than 5MB' });
      return;
    }

    setUploading(true);
    setMessage(null);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `company-logo-${Date.now()}.${fileExt}`;

      if (settings.logo_url) {
        const oldPath = settings.logo_url.split('/').pop();
        if (oldPath) {
          await supabase.storage.from('company-logos').remove([oldPath]);
        }
      }

      const { error: uploadError, data } = await supabase.storage
        .from('company-logos')
        .upload(fileName, file, { upsert: true });

      if (uploadError) {
        setMessage({ type: 'error', text: 'Failed to upload logo' });
        console.error('Upload error:', uploadError);
        return;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('company-logos')
        .getPublicUrl(fileName);

      setSettings({ ...settings, logo_url: publicUrl });
      setMessage({ type: 'success', text: 'Logo uploaded successfully' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to upload logo' });
      console.error('Error uploading logo:', error);
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveLogo = async () => {
    if (!settings?.logo_url) return;

    try {
      const oldPath = settings.logo_url.split('/').pop();
      if (oldPath) {
        await supabase.storage.from('company-logos').remove([oldPath]);
      }

      setSettings({ ...settings, logo_url: null });
      setMessage({ type: 'success', text: 'Logo removed successfully' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to remove logo' });
      console.error('Error removing logo:', error);
    }
  };

  const handleSave = async () => {
    if (!settings) return;

    setSaving(true);
    setMessage(null);

    try {
      const { error } = await supabase
        .from('brand_settings')
        .update({
          company_name: settings.company_name,
          logo_url: settings.logo_url,
          primary_color: settings.primary_color,
          secondary_color: settings.secondary_color,
          header_bg_color: settings.header_bg_color,
          menu_bg_color: settings.menu_bg_color,
          footer_bg_color: settings.footer_bg_color,
          footer_text_color: settings.footer_text_color,
          menu_text_color: settings.menu_text_color,
          updated_at: new Date().toISOString(),
        })
        .eq('id', settings.id);

      if (error) {
        setMessage({ type: 'error', text: 'Failed to save settings' });
        console.error('Error saving settings:', error);
      } else {
        const brandFields = ['company_name', 'logo_url', 'primary_color', 'secondary_color', 'header_bg_color', 'menu_bg_color', 'footer_bg_color', 'footer_text_color', 'menu_text_color'] as const;
        const before: Record<string, unknown> = {};
        const after: Record<string, unknown> = {};
        brandFields.forEach(f => {
          before[f] = originalSettings?.[f] ?? null;
          after[f] = settings[f];
        });
        logAudit({
          action: AUDIT_ACTIONS.UPDATE,
          entityType: AUDIT_ENTITIES.BRAND_SETTINGS,
          entityId: settings.id,
          entityLabel: settings.company_name,
          details: computeChanges(before, after),
          pageContext: 'brand-settings',
        });
        setOriginalSettings({ ...settings });
        setMessage({ type: 'success', text: 'Settings saved successfully. Refresh the page to see changes.' });
        window.dispatchEvent(new CustomEvent('brandSettingsUpdated'));
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to save settings' });
      console.error('Error saving settings:', error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-600">Loading brand settings...</div>
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-600">Failed to load brand settings</div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-theme-primary">Brand Settings</h2>
        <p className="text-gray-600 mt-1">
          Customize your application's branding and appearance
        </p>
      </div>

      {message && (
        <div
          className={`mb-6 p-4 rounded-lg flex items-start gap-3 ${
            message.type === 'success'
              ? 'bg-green-50 text-green-800 border border-green-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          <AlertCircle size={20} className="flex-shrink-0 mt-0.5" />
          <span>{message.text}</span>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Company Name
            </label>
            <input
              type="text"
              value={settings.company_name}
              onChange={(e) => handleChange('company_name', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Enter company name"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Company Logo
            </label>
            <div className="space-y-3">
              {settings.logo_url ? (
                <div className="flex items-center gap-4">
                  <img
                    src={settings.logo_url}
                    alt="Company Logo"
                    className="h-16 w-auto object-contain border border-gray-200 rounded p-2"
                  />
                  <button
                    onClick={handleRemoveLogo}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Remove logo"
                  >
                    <X size={20} />
                  </button>
                </div>
              ) : (
                <div className="text-sm text-gray-500">No logo uploaded</div>
              )}
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer transition-colors">
                  <Upload size={18} />
                  <span>{uploading ? 'Uploading...' : settings.logo_url ? 'Change Logo' : 'Upload Logo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                <span className="text-xs text-gray-500">
                  PNG, JPG up to 5MB. Recommended: transparent PNG, 200x50px
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Primary Color
              </label>
              <div className="flex gap-3">
                <input
                  type="color"
                  value={settings.primary_color}
                  onChange={(e) => handleChange('primary_color', e.target.value)}
                  className="h-10 w-20 rounded border border-gray-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={settings.primary_color}
                  onChange={(e) => handleChange('primary_color', e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="#2563eb"
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">Used for buttons, links, and primary UI elements</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Secondary Color
              </label>
              <div className="flex gap-3">
                <input
                  type="color"
                  value={settings.secondary_color}
                  onChange={(e) => handleChange('secondary_color', e.target.value)}
                  className="h-10 w-20 rounded border border-gray-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={settings.secondary_color}
                  onChange={(e) => handleChange('secondary_color', e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="#1e40af"
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">Used for hover states and accents</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Header Background Color
              </label>
              <div className="flex gap-3">
                <input
                  type="color"
                  value={settings.header_bg_color}
                  onChange={(e) => handleChange('header_bg_color', e.target.value)}
                  className="h-10 w-20 rounded border border-gray-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={settings.header_bg_color}
                  onChange={(e) => handleChange('header_bg_color', e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="#ffffff"
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">Background color for the top header bar</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Menu Background Color
              </label>
              <div className="flex gap-3">
                <input
                  type="color"
                  value={settings.menu_bg_color}
                  onChange={(e) => handleChange('menu_bg_color', e.target.value)}
                  className="h-10 w-20 rounded border border-gray-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={settings.menu_bg_color}
                  onChange={(e) => handleChange('menu_bg_color', e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="#ffffff"
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">Background color for the sidebar navigation</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Footer Background Color
              </label>
              <div className="flex gap-3">
                <input
                  type="color"
                  value={settings.footer_bg_color}
                  onChange={(e) => handleChange('footer_bg_color', e.target.value)}
                  className="h-10 w-20 rounded border border-gray-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={settings.footer_bg_color}
                  onChange={(e) => handleChange('footer_bg_color', e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="#ffffff"
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">Background color for the bottom footer</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Footer Text Color
              </label>
              <div className="flex gap-3">
                <input
                  type="color"
                  value={settings.footer_text_color}
                  onChange={(e) => handleChange('footer_text_color', e.target.value)}
                  className="h-10 w-20 rounded border border-gray-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={settings.footer_text_color}
                  onChange={(e) => handleChange('footer_text_color', e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="#6b7280"
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">Text color for copyright, version, and links in the footer</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Menu Text Color
              </label>
              <div className="flex gap-3">
                <input
                  type="color"
                  value={settings.menu_text_color}
                  onChange={(e) => handleChange('menu_text_color', e.target.value)}
                  className="h-10 w-20 rounded border border-gray-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={settings.menu_text_color}
                  onChange={(e) => handleChange('menu_text_color', e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="#374151"
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">Text color for menu items in sidebar</p>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-200">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Preview</h3>
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <div className="p-3 flex items-center justify-between" style={{ backgroundColor: settings.header_bg_color }}>
                <div className="flex items-center gap-2">
                  {settings.logo_url && (
                    <img src={settings.logo_url} alt="Logo Preview" className="h-6 w-auto" />
                  )}
                  <span className="font-semibold">{settings.company_name}</span>
                </div>
                <div className="text-xs text-gray-500">Header</div>
              </div>

              <div className="flex">
                <div className="w-48 p-3 space-y-2" style={{ backgroundColor: settings.menu_bg_color, color: settings.menu_text_color }}>
                  <div className="text-xs font-semibold mb-2">Menu</div>
                  <div className="text-sm py-1">Menu Item 1</div>
                  <div className="text-sm py-1">Menu Item 2</div>
                  <div className="text-sm py-1">Menu Item 3</div>
                </div>

                <div className="flex-1 p-3 bg-gray-50 space-y-3">
                  <div className="text-xs text-gray-500 mb-2">Content Area</div>
                  <div className="flex gap-2">
                    <button
                      className="px-3 py-1.5 rounded text-white text-sm font-medium"
                      style={{ backgroundColor: settings.primary_color }}
                    >
                      Primary
                    </button>
                    <button
                      className="px-3 py-1.5 rounded text-white text-sm font-medium"
                      style={{ backgroundColor: settings.secondary_color }}
                    >
                      Secondary
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-2 text-center text-xs" style={{ backgroundColor: settings.footer_bg_color, color: settings.footer_text_color }}>
                Footer - v1.3.0
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Save size={18} />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
