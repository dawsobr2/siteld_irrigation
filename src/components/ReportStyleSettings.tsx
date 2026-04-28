import { useState, useEffect } from 'react';
import { Save, AlertCircle, RotateCcw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES, computeChanges } from '../lib/auditLog';
import { DEFAULT_REPORT_STYLE } from './report/types';
import type { ReportStyleSettings as StyleSettings } from './report/types';

interface ReportStyleSettingsRow extends StyleSettings {
  id: string;
}

const COLOR_FIELDS: Array<{
  field: keyof StyleSettings;
  label: string;
  description: string;
}> = [
  { field: 'header_color', label: 'Header Background', description: 'Report banner background' },
  { field: 'header_text_color', label: 'Header Text', description: 'Text and logo area on the banner' },
  { field: 'body_background_color', label: 'Body Background', description: 'Main report body background' },
  { field: 'body_text_color', label: 'Body Text', description: 'Default text color in report body' },
  { field: 'section_heading_color', label: 'Section Headings', description: 'Section title text color' },
  { field: 'info_label_color', label: 'Info Labels', description: 'Property, Address, Contact labels' },
  { field: 'border_color', label: 'Borders', description: 'Table and section borders' },
];

const TABLE_FIELDS: Array<{
  field: keyof StyleSettings;
  label: string;
  description: string;
}> = [
  { field: 'controller_header_color', label: 'Controller Header', description: 'Controller section header background' },
  { field: 'table_header_color', label: 'Table Header Background', description: 'Zone table header row background' },
  { field: 'table_header_label_color', label: 'Table Header Text', description: 'Zone table header text color' },
];

const STATUS_FIELDS: Array<{
  field: keyof StyleSettings;
  label: string;
  description: string;
}> = [
  { field: 'ok_status_color', label: 'OK / Pass', description: 'Color for OK status indicators' },
  { field: 'issue_status_color', label: 'Issue / Warning', description: 'Color for issue status indicators' },
  { field: 'issue_row_bg_color', label: 'Issue Row Highlight', description: 'Background color for issue rows' },
];

const SUMMARY_FIELDS: Array<{
  field: keyof StyleSettings;
  label: string;
  description: string;
}> = [
  { field: 'summary_bg_color', label: 'Summary Background', description: 'Summary statistics bar background' },
  { field: 'summary_text_color', label: 'Summary Values', description: 'Summary statistics text color' },
  { field: 'summary_highlight_color', label: 'Summary Highlights', description: 'Highlighted issue counts color' },
];

function ColorInput({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <div className="flex gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-14 rounded border border-gray-300 cursor-pointer flex-shrink-0"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
        />
      </div>
      <p className="text-xs text-gray-500 mt-1">{description}</p>
    </div>
  );
}

function ColorGroup({
  title,
  fields,
  settings,
  onChange,
}: {
  title: string;
  fields: Array<{ field: keyof StyleSettings; label: string; description: string }>;
  settings: StyleSettings;
  onChange: (field: keyof StyleSettings, value: string) => void;
}) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-800 mb-3 uppercase tracking-wide">{title}</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {fields.map((f) => (
          <ColorInput
            key={f.field}
            label={f.label}
            description={f.description}
            value={settings[f.field]}
            onChange={(v) => onChange(f.field, v)}
          />
        ))}
      </div>
    </div>
  );
}

export function ReportStyleSettings() {
  const [settings, setSettings] = useState<ReportStyleSettingsRow | null>(null);
  const [originalSettings, setOriginalSettings] = useState<ReportStyleSettingsRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('report_style_settings')
        .select('*')
        .maybeSingle();

      if (error) {
        console.error('Error fetching settings:', error);
        return;
      }

      if (data) {
        setSettings(data);
        setOriginalSettings(data);
      } else {
        const { data: newData, error: insertError } = await supabase
          .from('report_style_settings')
          .insert({ ...DEFAULT_REPORT_STYLE })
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

  const allStyleFields = [
    ...COLOR_FIELDS,
    ...TABLE_FIELDS,
    ...STATUS_FIELDS,
    ...SUMMARY_FIELDS,
  ].map((f) => f.field);

  const handleSave = async () => {
    if (!settings) return;

    setSaving(true);
    setMessage(null);

    try {
      const updatePayload: Record<string, string> = {};
      allStyleFields.forEach((f) => {
        updatePayload[f] = settings[f];
      });

      const { error } = await supabase
        .from('report_style_settings')
        .update(updatePayload)
        .eq('id', settings.id);

      if (error) {
        setMessage({ type: 'error', text: 'Failed to save settings' });
        console.error('Error saving settings:', error);
      } else {
        const before: Record<string, unknown> = {};
        const after: Record<string, unknown> = {};
        allStyleFields.forEach((f) => {
          before[f] = originalSettings?.[f] ?? null;
          after[f] = settings[f];
        });
        logAudit({
          action: AUDIT_ACTIONS.UPDATE,
          entityType: AUDIT_ENTITIES.REPORT_STYLE,
          entityId: settings.id,
          entityLabel: 'Report Style',
          details: computeChanges(before, after),
          pageContext: 'report-style',
        });
        setOriginalSettings({ ...settings });
        setMessage({ type: 'success', text: 'Settings saved successfully' });
        setTimeout(() => setMessage(null), 3000);
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to save settings' });
      console.error('Error saving settings:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (field: keyof StyleSettings, value: string) => {
    if (!settings) return;
    setSettings({ ...settings, [field]: value });
  };

  const handleResetDefaults = () => {
    if (!settings) return;
    setSettings({ ...settings, ...DEFAULT_REPORT_STYLE });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading settings...</div>
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-red-500">Failed to load settings</div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-theme-primary">Report Style Settings</h2>
        <p className="text-gray-600 mt-1">Customize the appearance of inspection reports and PDF output</p>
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

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 space-y-8">
        <ColorGroup
          title="Layout & Typography"
          fields={COLOR_FIELDS}
          settings={settings}
          onChange={handleChange}
        />

        <div className="border-t border-gray-200" />

        <ColorGroup
          title="Tables & Controllers"
          fields={TABLE_FIELDS}
          settings={settings}
          onChange={handleChange}
        />

        <div className="border-t border-gray-200" />

        <ColorGroup
          title="Status Indicators"
          fields={STATUS_FIELDS}
          settings={settings}
          onChange={handleChange}
        />

        <div className="border-t border-gray-200" />

        <ColorGroup
          title="Summary Bar"
          fields={SUMMARY_FIELDS}
          settings={settings}
          onChange={handleChange}
        />

        <div className="border-t border-gray-200" />

        <div>
          <h3 className="text-sm font-semibold text-gray-800 mb-3 uppercase tracking-wide">Preview</h3>
          <div
            className="rounded-lg border overflow-hidden"
            style={{ borderColor: settings.border_color }}
          >
            <div
              className="px-5 py-3 flex items-center justify-between"
              style={{ backgroundColor: settings.header_color, color: settings.header_text_color }}
            >
              <div>
                <div className="font-bold text-sm">Inspection Report</div>
                <div className="text-xs opacity-80">Company Name</div>
              </div>
              <div className="text-xs opacity-80">Apr 9, 2026</div>
            </div>

            <div className="px-5 py-3" style={{ backgroundColor: settings.body_background_color }}>
              <table className="w-full text-xs">
                <tbody>
                  <tr>
                    <td className="py-0.5 w-20 font-medium" style={{ color: settings.info_label_color }}>Property</td>
                    <td className="py-0.5" style={{ color: settings.body_text_color }}>Sample Property Name</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 font-medium" style={{ color: settings.info_label_color }}>Address</td>
                    <td className="py-0.5" style={{ color: settings.body_text_color }}>123 Main St</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div
              className="flex items-center gap-4 px-5 py-2 text-xs"
              style={{
                backgroundColor: settings.summary_bg_color,
                borderTop: `1px solid ${settings.border_color}`,
                borderBottom: `1px solid ${settings.border_color}`,
              }}
            >
              <span>
                <span className="uppercase font-medium mr-1" style={{ color: settings.info_label_color }}>Controllers</span>
                <span className="font-bold" style={{ color: settings.summary_text_color }}>3</span>
              </span>
              <span>
                <span className="uppercase font-medium mr-1" style={{ color: settings.info_label_color }}>Zones</span>
                <span className="font-bold" style={{ color: settings.summary_text_color }}>24</span>
              </span>
              <span>
                <span className="uppercase font-medium mr-1" style={{ color: settings.info_label_color }}>Issues</span>
                <span className="font-bold" style={{ color: settings.summary_highlight_color }}>2</span>
              </span>
            </div>

            <div className="px-5 py-3" style={{ backgroundColor: settings.body_background_color }}>
              <h4 className="font-bold text-sm mb-2" style={{ color: settings.section_heading_color }}>
                Inspection Details
              </h4>

              <div
                className="rounded overflow-hidden mb-2"
                style={{ border: `1px solid ${settings.border_color}` }}
              >
                <div className="px-3 py-1.5 text-xs font-semibold" style={{ backgroundColor: settings.controller_header_color, color: settings.body_text_color }}>
                  Controller 1 - Front Lawn
                </div>
                <table className="w-full text-xs">
                  <thead>
                    <tr style={{ backgroundColor: settings.table_header_color }}>
                      <th className="px-3 py-1 text-left font-semibold" style={{ color: settings.table_header_label_color }}>Zone</th>
                      <th className="px-3 py-1 text-left font-semibold" style={{ color: settings.table_header_label_color }}>Status</th>
                      <th className="px-3 py-1 text-left font-semibold" style={{ color: settings.table_header_label_color }}>Work Codes</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="px-3 py-1" style={{ color: settings.body_text_color, borderBottom: `1px solid ${settings.border_color}` }}>1</td>
                      <td className="px-3 py-1 font-medium" style={{ color: settings.ok_status_color, borderBottom: `1px solid ${settings.border_color}` }}>OK</td>
                      <td className="px-3 py-1" style={{ color: settings.ok_status_color, borderBottom: `1px solid ${settings.border_color}` }}>OK - No Issues</td>
                    </tr>
                    <tr style={{ backgroundColor: settings.issue_row_bg_color }}>
                      <td className="px-3 py-1" style={{ color: settings.body_text_color }}>2</td>
                      <td className="px-3 py-1 font-medium" style={{ color: settings.issue_status_color }}>Issue</td>
                      <td className="px-3 py-1" style={{ color: settings.issue_status_color }}>Valve Failure</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-between items-center pt-6 border-t border-gray-200">
          <button
            onClick={handleResetDefaults}
            className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors text-sm"
            disabled={saving}
          >
            <RotateCcw size={16} />
            Reset to Defaults
          </button>
          <div className="flex gap-3">
            <button
              onClick={fetchSettings}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              disabled={saving}
            >
              Discard Changes
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-blue-400 disabled:cursor-not-allowed"
            >
              <Save size={18} />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
