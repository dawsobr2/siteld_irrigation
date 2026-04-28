import { useState, useEffect } from 'react';
import { Save, Wifi, RefreshCw, Eye, EyeOff, CheckCircle, XCircle, Loader, ExternalLink, Map, MapPin, Navigation, Mail, Database, ScrollText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { getGoogleMapsApiKey, clearApiKeyCache, geocodeAddress } from '../lib/googleMaps';
import { ConfirmModal, type ErrorContext } from './ConfirmModal';
import { IntegrationLogViewer } from './IntegrationLogViewer';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES } from '../lib/auditLog';
import { logIntegration } from '../lib/integrationLog';

interface AspireIntegration {
  id: string;
  client_id: string;
  client_secret: string;
  is_active: boolean;
  last_synced_at: string | null;
}

interface SyncResult {
  success: boolean;
  message: string;
  total?: number;
  added?: number;
  updated?: number;
}

export function IntegrationSettings() {
  const { t } = useTranslation('common');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [integration, setIntegration] = useState<AspireIntegration | null>(null);
  const [formData, setFormData] = useState({ client_id: '', client_secret: '' });
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null);

  const [logViewerOpen, setLogViewerOpen] = useState(false);
  const [logViewerIntegration, setLogViewerIntegration] = useState({ name: '', label: '' });

  const [mapsApiKey, setMapsApiKey] = useState('');
  const [mapsKeyConfigured, setMapsKeyConfigured] = useState(false);
  const [showMapsKey, setShowMapsKey] = useState(false);
  const [savingMapsKey, setSavingMapsKey] = useState(false);
  const [testingMaps, setTestingMaps] = useState(false);
  const [mapsTestResult, setMapsTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeResult, setGeocodeResult] = useState<{ success: boolean; message: string; geocoded?: number; failed?: number; total?: number } | null>(null);

  const [searchRadius, setSearchRadius] = useState('50');
  const [nearbyCount, setNearbyCount] = useState('3');
  const [savingLocation, setSavingLocation] = useState(false);
  const [locationSaved, setLocationSaved] = useState(false);

  const [errorModal, setErrorModal] = useState<{ title: string; message: string; error?: unknown; action?: string } | null>(null);

  const [azureConnectionString, setAzureConnectionString] = useState('');
  const [azureSender, setAzureSender] = useState('');
  const [showConnectionString, setShowConnectionString] = useState(false);
  const [azureConfigured, setAzureConfigured] = useState(false);
  const [savingAzure, setSavingAzure] = useState(false);
  const [testingAzure, setTestingAzure] = useState(false);
  const [azureTestResult, setAzureTestResult] = useState<{ success: boolean; message: string } | null>(null);

  const [backfilling, setBackfilling] = useState(false);
  const [backfillResult, setBackfillResult] = useState<{
    success: boolean;
    message: string;
    matched?: number;
    unmatched?: number;
    unmatched_names?: string[];
  } | null>(null);

  useEffect(() => {
    fetchIntegration();
    fetchMapsKey();
    fetchLocationSettings();
    fetchAzureSettings();
  }, []);

  const fetchMapsKey = async () => {
    const { data } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'google_maps_api_key')
      .maybeSingle();

    if (data?.value) {
      setMapsApiKey(data.value);
      setMapsKeyConfigured(true);
    }
  };

  const fetchLocationSettings = async () => {
    const { data } = await supabase
      .from('app_settings')
      .select('key, value')
      .in('key', ['nearby_search_radius_miles', 'nearby_property_count']);

    if (data) {
      for (const row of data) {
        if (row.key === 'nearby_search_radius_miles') setSearchRadius(row.value);
        if (row.key === 'nearby_property_count') setNearbyCount(row.value);
      }
    }
  };

  const handleSaveLocationSettings = async () => {
    const radius = parseInt(searchRadius, 10);
    const count = parseInt(nearbyCount, 10);
    if (isNaN(radius) || radius < 1 || radius > 2000) {
      setErrorModal({ title: 'Invalid Search Radius', message: 'Search radius must be between 1 and 2,000 miles.' });
      return;
    }
    if (isNaN(count) || count < 1 || count > 20) {
      setErrorModal({ title: 'Invalid Property Count', message: 'Nearby property count must be between 1 and 20.' });
      return;
    }

    setSavingLocation(true);
    setLocationSaved(false);

    try {
      const upsert = async (key: string, value: string) => {
        const { data: existing } = await supabase
          .from('app_settings')
          .select('id')
          .eq('key', key)
          .maybeSingle();

        if (existing) {
          const { error } = await supabase
            .from('app_settings')
            .update({ value, updated_at: new Date().toISOString() })
            .eq('key', key);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('app_settings')
            .insert({ key, value });
          if (error) throw error;
        }
      };

      await upsert('nearby_search_radius_miles', String(radius));
      await upsert('nearby_property_count', String(count));
      logAudit({
        action: AUDIT_ACTIONS.UPDATE,
        entityType: AUDIT_ENTITIES.INTEGRATION,
        entityLabel: 'Location Proximity Settings',
        details: { search_radius: radius, nearby_count: count },
        pageContext: 'integrations',
      });
      setLocationSaved(true);
      setTimeout(() => setLocationSaved(false), 3000);
    } catch (error) {
      console.error('Error saving location settings:', error);
      setErrorModal({ title: 'Save Failed', message: 'Failed to save location settings. Please try again.', error, action: 'saveLocationSettings' });
    } finally {
      setSavingLocation(false);
    }
  };

  const fetchAzureSettings = async () => {
    const { data } = await supabase
      .from('app_settings')
      .select('key, value')
      .in('key', ['azure_email_connection_string', 'azure_email_sender_address']);

    if (data) {
      for (const row of data) {
        if (row.key === 'azure_email_connection_string') setAzureConnectionString(row.value);
        if (row.key === 'azure_email_sender_address') setAzureSender(row.value);
      }
      setAzureConfigured(
        data.some(r => r.key === 'azure_email_connection_string' && r.value) &&
        data.some(r => r.key === 'azure_email_sender_address' && r.value)
      );
    }
  };

  const handleSaveAzure = async () => {
    if (!azureConnectionString.trim()) {
      setErrorModal({ title: 'Missing Connection String', message: 'Please enter the Azure Communication Services connection string.' });
      return;
    }
    if (!azureSender.trim()) {
      setErrorModal({ title: 'Missing Sender', message: 'Please enter a verified sender email address.' });
      return;
    }

    setSavingAzure(true);
    setAzureTestResult(null);

    try {
      const upsert = async (key: string, value: string) => {
        const { data: existing } = await supabase
          .from('app_settings')
          .select('id')
          .eq('key', key)
          .maybeSingle();

        if (existing) {
          const { error } = await supabase
            .from('app_settings')
            .update({ value, updated_at: new Date().toISOString() })
            .eq('key', key);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('app_settings')
            .insert({ key, value });
          if (error) throw error;
        }
      };

      await upsert('azure_email_connection_string', azureConnectionString.trim());
      await upsert('azure_email_sender_address', azureSender.trim());
      logAudit({
        action: AUDIT_ACTIONS.UPDATE,
        entityType: AUDIT_ENTITIES.INTEGRATION,
        entityLabel: 'Azure Email',
        details: { sender_address: azureSender.trim(), connection_string: '***REDACTED***' },
        pageContext: 'integrations',
      });
      setAzureConfigured(!!(azureConnectionString.trim() && azureSender.trim()));
    } catch (error) {
      console.error('Error saving Azure settings:', error);
      setErrorModal({ title: 'Save Failed', message: 'Failed to save Azure Email settings. Please try again.', error, action: 'saveAzureSettings' });
    } finally {
      setSavingAzure(false);
    }
  };

  const handleTestAzure = async () => {
    setTestingAzure(true);
    setAzureTestResult(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email) throw new Error('No email found for current user');

      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-report-email`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ reportId: 'test', testEmail: user.email }),
        }
      );

      const data = await res.json();
      if (data.success) {
        setAzureTestResult({ success: true, message: `Test email sent to ${user.email}. Check your inbox.` });
      } else {
        setAzureTestResult({ success: false, message: data.error || 'Test failed' });
      }
    } catch (error: any) {
      setAzureTestResult({ success: false, message: error.message || 'Test failed' });
    } finally {
      setTestingAzure(false);
    }
  };

  const handleBackfillPropertyIds = async () => {
    if (!confirm('This will match all local properties to Aspire by name and update their Aspire Property ID. Continue?')) {
      return;
    }

    setBackfilling(true);
    setBackfillResult(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/aspire-proxy?action=backfill-property-ids`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session?.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = await res.json();
      if (!res.ok || data.error) {
        setBackfillResult({ success: false, message: data.error || 'Backfill failed' });
      } else {
        setBackfillResult({
          success: true,
          message: data.message,
          matched: data.matched,
          unmatched: data.unmatched,
          unmatched_names: data.unmatched_names,
        });
      }
    } catch (error: any) {
      setBackfillResult({ success: false, message: error.message || 'Network error' });
    } finally {
      setBackfilling(false);
    }
  };

  const handleSaveMapsKey = async () => {
    if (!mapsApiKey.trim()) {
      setErrorModal({ title: 'Missing API Key', message: 'Please enter a Google Maps API key before saving.' });
      return;
    }

    setSavingMapsKey(true);
    setMapsTestResult(null);

    try {
      const { data: existing } = await supabase
        .from('app_settings')
        .select('id')
        .eq('key', 'google_maps_api_key')
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from('app_settings')
          .update({ value: mapsApiKey.trim(), updated_at: new Date().toISOString() })
          .eq('key', 'google_maps_api_key');
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('app_settings')
          .insert({
            key: 'google_maps_api_key',
            value: mapsApiKey.trim(),
            description: 'Google Maps JavaScript API key used for property maps, GPS previews, and address geocoding',
          });
        if (error) throw error;
      }

      clearApiKeyCache();
      setMapsKeyConfigured(true);
      logAudit({
        action: AUDIT_ACTIONS.UPDATE,
        entityType: AUDIT_ENTITIES.INTEGRATION,
        entityLabel: 'Google Maps API Key',
        details: { api_key: '***REDACTED***' },
        pageContext: 'integrations',
      });
    } catch (error) {
      console.error('Error saving Maps API key:', error);
      setErrorModal({ title: 'Save Failed', message: 'Failed to save Google Maps API key. Please try again.', error, action: 'saveMapsKey' });
    } finally {
      setSavingMapsKey(false);
    }
  };

  const handleTestMaps = async () => {
    setTestingMaps(true);
    setMapsTestResult(null);
    const startTime = Date.now();

    try {
      clearApiKeyCache();
      const result = await geocodeAddress('New York, NY');
      const durationMs = Date.now() - startTime;

      if (result) {
        const msg = `Connection successful. Test geocode returned ${result.latitude.toFixed(4)}, ${result.longitude.toFixed(4)}`;
        setMapsTestResult({ success: true, message: msg });
        logIntegration({
          integration_name: 'google_maps',
          action: 'test_connection',
          status: 'success',
          message: msg,
          request_summary: { test_address: 'New York, NY' },
          response_summary: { latitude: result.latitude, longitude: result.longitude },
          duration_ms: durationMs,
        });
      } else {
        const msg = 'Geocode returned no results. Verify the API key has Geocoding API enabled.';
        setMapsTestResult({ success: false, message: msg });
        logIntegration({
          integration_name: 'google_maps',
          action: 'test_connection',
          status: 'error',
          message: msg,
          request_summary: { test_address: 'New York, NY' },
          response_summary: { result: null },
          duration_ms: durationMs,
        });
      }
    } catch (error: any) {
      const durationMs = Date.now() - startTime;
      const msg = error.message || 'Failed to load Google Maps. Check the API key.';
      setMapsTestResult({ success: false, message: msg });
      logIntegration({
        integration_name: 'google_maps',
        action: 'test_connection',
        status: 'error',
        message: msg,
        request_summary: { test_address: 'New York, NY' },
        response_summary: { error: msg },
        duration_ms: durationMs,
      });
    } finally {
      setTestingMaps(false);
    }
  };

  const handleGeocodeProperties = async () => {
    if (!confirm('This will geocode all properties that are missing GPS coordinates using their address. This may take a few minutes. Continue?')) {
      return;
    }

    setGeocoding(true);
    setGeocodeResult(null);
    setMapsTestResult(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/geocode-properties`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session?.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = await res.json();
      if (!res.ok || data.error) {
        setGeocodeResult({ success: false, message: data.error || 'Geocoding failed' });
      } else {
        setGeocodeResult({
          success: true,
          message: data.message,
          total: data.total,
          geocoded: data.geocoded,
          failed: data.failed,
        });
      }
    } catch (error: any) {
      setGeocodeResult({ success: false, message: error.message || 'Network error' });
    } finally {
      setGeocoding(false);
    }
  };

  const fetchIntegration = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('aspire_integrations')
        .select('*')
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setIntegration(data);
        setFormData({ client_id: data.client_id, client_secret: data.client_secret });
      }
    } catch (error) {
      console.error('Error fetching integration:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!formData.client_id.trim() || !formData.client_secret.trim()) {
      setErrorModal({ title: 'Missing Credentials', message: 'Please fill in both Client ID and Client Secret before saving.' });
      return;
    }

    setSaving(true);
    setTestResult(null);
    setSyncResult(null);

    try {
      if (integration) {
        const { error } = await supabase
          .from('aspire_integrations')
          .update({
            client_id: formData.client_id.trim(),
            client_secret: formData.client_secret.trim(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', integration.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('aspire_integrations')
          .insert({
            client_id: formData.client_id.trim(),
            client_secret: formData.client_secret.trim(),
          });
        if (error) throw error;
      }

      logAudit({
        action: integration ? AUDIT_ACTIONS.UPDATE : AUDIT_ACTIONS.CREATE,
        entityType: AUDIT_ENTITIES.INTEGRATION,
        entityId: integration?.id,
        entityLabel: 'Aspire',
        details: { client_id: formData.client_id.trim(), client_secret: '***REDACTED***' },
        pageContext: 'integrations',
      });
      await fetchIntegration();
    } catch (error) {
      console.error('Error saving integration:', error);
      setErrorModal({ title: 'Save Failed', message: 'Failed to save integration settings. Please try again.', error, action: 'saveAspireCredentials' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    setSyncResult(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/aspire-proxy?action=test`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session?.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = await res.json();
      if (!res.ok || data.error) {
        setTestResult({ success: false, message: data.error || 'Connection test failed' });
      } else {
        setTestResult({ success: true, message: data.message || 'Connection successful' });
      }
    } catch (error: any) {
      setTestResult({ success: false, message: error.message || 'Network error' });
    } finally {
      setTesting(false);
    }
  };

  const handleSync = async () => {
    if (!confirm('This will sync work codes from Aspire. New codes will be added and existing synced codes will be updated. Continue?')) {
      return;
    }

    setSyncing(true);
    setSyncResult(null);
    setTestResult(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/aspire-proxy?action=sync`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session?.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = await res.json();
      if (!res.ok || data.error) {
        setSyncResult({ success: false, message: data.error || 'Sync failed' });
      } else {
        setSyncResult(data);
        await fetchIntegration();
      }
    } catch (error: any) {
      setSyncResult({ success: false, message: error.message || 'Network error' });
    } finally {
      setSyncing(false);
    }
  };

  const openLogViewer = (name: string, label: string) => {
    setLogViewerIntegration({ name, label });
    setLogViewerOpen(true);
  };

  const hasCredentials = integration && integration.client_id && integration.client_secret;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <p className="text-gray-600">Loading integration settings...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-theme-primary mb-1">Integrations</h2>
        <p className="text-sm text-gray-600">
          Connect external platforms to sync data automatically
        </p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-teal-600 flex items-center justify-center">
                <ExternalLink size={20} className="text-white" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-theme-primary">Aspire</h3>
                <p className="text-xs text-gray-500">Field Services Management Platform</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {hasCredentials && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                  {t('integrations.configured', 'Configured')}
                </span>
              )}
              <button
                onClick={() => openLogViewer('aspire', 'Aspire')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
              >
                <ScrollText size={12} />
                {t('integrations.viewLogs', 'View Logs')}
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Client ID
              </label>
              <input
                type="text"
                value={formData.client_id}
                onChange={(e) => setFormData({ ...formData, client_id: e.target.value })}
                placeholder="Enter your Aspire Client ID"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Client Secret
              </label>
              <div className="relative">
                <input
                  type={showSecret ? 'text' : 'password'}
                  value={formData.client_secret}
                  onChange={(e) => setFormData({ ...formData, client_secret: e.target.value })}
                  placeholder="Enter your Aspire Client Secret"
                  className="w-full px-3 py-2.5 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret(!showSecret)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showSecret ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2.5 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors text-sm font-medium disabled:opacity-50"
            >
              {saving ? <Loader size={16} className="animate-spin" /> : <Save size={16} />}
              {saving ? 'Saving...' : 'Save Credentials'}
            </button>

            <button
              onClick={handleTest}
              disabled={testing || !hasCredentials}
              className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium disabled:opacity-50"
            >
              {testing ? <Loader size={16} className="animate-spin" /> : <Wifi size={16} />}
              {testing ? 'Testing...' : 'Test Connection'}
            </button>

            <button
              onClick={handleSync}
              disabled={syncing || !hasCredentials}
              className="flex items-center gap-2 px-4 py-2.5 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors text-sm font-medium disabled:opacity-50"
            >
              {syncing ? <Loader size={16} className="animate-spin" /> : <RefreshCw size={16} />}
              {syncing ? 'Syncing...' : 'Sync Work Codes'}
            </button>

            <button
              onClick={handleBackfillPropertyIds}
              disabled={backfilling || !hasCredentials}
              className="flex items-center gap-2 px-4 py-2.5 bg-cyan-600 text-white rounded-lg hover:bg-cyan-700 transition-colors text-sm font-medium disabled:opacity-50"
            >
              {backfilling ? <Loader size={16} className="animate-spin" /> : <Database size={16} />}
              {backfilling ? 'Backfilling...' : 'Backfill Property IDs'}
            </button>
          </div>

          {testResult && (
            <div className={`flex items-start gap-3 p-4 rounded-lg border ${
              testResult.success
                ? 'bg-green-50 border-green-200'
                : 'bg-red-50 border-red-200'
            }`}>
              {testResult.success
                ? <CheckCircle size={20} className="text-green-600 shrink-0 mt-0.5" />
                : <XCircle size={20} className="text-red-600 shrink-0 mt-0.5" />
              }
              <div>
                <p className={`text-sm font-medium ${testResult.success ? 'text-green-800' : 'text-red-800'}`}>
                  {testResult.success ? 'Connection Successful' : 'Connection Failed'}
                </p>
                <p className={`text-xs mt-0.5 ${testResult.success ? 'text-green-700' : 'text-red-700'}`}>
                  {testResult.message}
                </p>
              </div>
            </div>
          )}

          {syncResult && (
            <div className={`flex items-start gap-3 p-4 rounded-lg border ${
              syncResult.success
                ? 'bg-green-50 border-green-200'
                : 'bg-red-50 border-red-200'
            }`}>
              {syncResult.success
                ? <CheckCircle size={20} className="text-green-600 shrink-0 mt-0.5" />
                : <XCircle size={20} className="text-red-600 shrink-0 mt-0.5" />
              }
              <div>
                <p className={`text-sm font-medium ${syncResult.success ? 'text-green-800' : 'text-red-800'}`}>
                  {syncResult.success ? 'Sync Completed' : 'Sync Failed'}
                </p>
                <p className={`text-xs mt-0.5 ${syncResult.success ? 'text-green-700' : 'text-red-700'}`}>
                  {syncResult.message}
                </p>
                {syncResult.success && syncResult.total !== undefined && (
                  <div className="flex gap-4 mt-2">
                    <span className="text-xs text-green-700">
                      Total from Aspire: <strong>{syncResult.total}</strong>
                    </span>
                    <span className="text-xs text-green-700">
                      New: <strong>{syncResult.added}</strong>
                    </span>
                    <span className="text-xs text-green-700">
                      Updated: <strong>{syncResult.updated}</strong>
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {backfillResult && (
            <div className={`flex items-start gap-3 p-4 rounded-lg border ${
              backfillResult.success
                ? 'bg-green-50 border-green-200'
                : 'bg-red-50 border-red-200'
            }`}>
              {backfillResult.success
                ? <CheckCircle size={20} className="text-green-600 shrink-0 mt-0.5" />
                : <XCircle size={20} className="text-red-600 shrink-0 mt-0.5" />
              }
              <div>
                <p className={`text-sm font-medium ${backfillResult.success ? 'text-green-800' : 'text-red-800'}`}>
                  {backfillResult.success ? 'Backfill Complete' : 'Backfill Failed'}
                </p>
                <p className={`text-xs mt-0.5 ${backfillResult.success ? 'text-green-700' : 'text-red-700'}`}>
                  {backfillResult.message}
                </p>
                {backfillResult.success && backfillResult.matched !== undefined && (
                  <div className="flex gap-4 mt-2">
                    <span className="text-xs text-green-700">
                      Matched: <strong>{backfillResult.matched}</strong>
                    </span>
                    <span className="text-xs text-amber-700">
                      Unmatched: <strong>{backfillResult.unmatched}</strong>
                    </span>
                  </div>
                )}
                {backfillResult.unmatched_names && backfillResult.unmatched_names.length > 0 && (
                  <details className="mt-2">
                    <summary className="text-xs text-amber-700 cursor-pointer">
                      View unmatched properties ({backfillResult.unmatched_names.length})
                    </summary>
                    <ul className="mt-1 text-xs text-gray-600 max-h-40 overflow-y-auto space-y-0.5">
                      {backfillResult.unmatched_names.map((name, i) => (
                        <li key={i} className="pl-2 border-l-2 border-amber-300">{name}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            </div>
          )}

          {integration?.last_synced_at && (
            <p className="text-xs text-gray-500">
              Last synced: {new Date(integration.last_synced_at).toLocaleString()}
            </p>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h3 className="text-sm font-semibold text-gray-800 mb-2">How it works</h3>
        <ol className="text-sm text-gray-600 space-y-2 list-decimal list-inside">
          <li>Enter your Aspire API credentials (Client ID and Secret) and save them.</li>
          <li>Use <strong>Test Connection</strong> to verify your credentials work correctly.</li>
          <li>Click <strong>Sync Work Codes</strong> to pull Irrigation catalog items from Aspire into the System Work Codes list.</li>
          <li>Items are categorized by their <code className="px-1.5 py-0.5 bg-gray-100 rounded text-xs">ItemCode</code> field: Controller, Zone, or DoubleCheck (defaults to Zone if unspecified).</li>
        </ol>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center">
                <Map size={20} className="text-white" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-theme-primary">Google Maps</h3>
                <p className="text-xs text-gray-500">Maps, geocoding, and location services</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {mapsKeyConfigured ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                  {t('integrations.configured', 'Configured')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                  <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                  {t('integrations.notConfigured', 'Not Configured')}
                </span>
              )}
              <button
                onClick={() => openLogViewer('google_maps', 'Google Maps')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
              >
                <ScrollText size={12} />
                {t('integrations.viewLogs', 'View Logs')}
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              API Key
            </label>
            <div className="relative">
              <input
                type={showMapsKey ? 'text' : 'password'}
                value={mapsApiKey}
                onChange={(e) => setMapsApiKey(e.target.value)}
                placeholder="Enter your Google Maps API key"
                className="w-full px-3 py-2.5 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              />
              <button
                type="button"
                onClick={() => setShowMapsKey(!showMapsKey)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showMapsKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1.5">
              Enter your Google Maps API key to enable property maps, GPS previews, and automatic address geocoding. Required APIs: Maps JavaScript API, Geocoding API.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleSaveMapsKey}
              disabled={savingMapsKey}
              className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium disabled:opacity-50"
            >
              {savingMapsKey ? <Loader size={16} className="animate-spin" /> : <Save size={16} />}
              {savingMapsKey ? 'Saving...' : 'Save API Key'}
            </button>

            <button
              onClick={handleTestMaps}
              disabled={testingMaps || !mapsKeyConfigured}
              className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium disabled:opacity-50"
            >
              {testingMaps ? <Loader size={16} className="animate-spin" /> : <Wifi size={16} />}
              {testingMaps ? 'Testing...' : 'Test Connection'}
            </button>

            <button
              onClick={handleGeocodeProperties}
              disabled={geocoding || !mapsKeyConfigured}
              className="flex items-center gap-2 px-4 py-2.5 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors text-sm font-medium disabled:opacity-50"
            >
              {geocoding ? <Loader size={16} className="animate-spin" /> : <MapPin size={16} />}
              {geocoding ? 'Geocoding...' : 'Geocode All Properties'}
            </button>
          </div>

          {mapsTestResult && (
            <div className={`flex items-start gap-3 p-4 rounded-lg border ${
              mapsTestResult.success
                ? 'bg-green-50 border-green-200'
                : 'bg-red-50 border-red-200'
            }`}>
              {mapsTestResult.success
                ? <CheckCircle size={20} className="text-green-600 shrink-0 mt-0.5" />
                : <XCircle size={20} className="text-red-600 shrink-0 mt-0.5" />
              }
              <div>
                <p className={`text-sm font-medium ${mapsTestResult.success ? 'text-green-800' : 'text-red-800'}`}>
                  {mapsTestResult.success ? 'Connection Successful' : 'Connection Failed'}
                </p>
                <p className={`text-xs mt-0.5 ${mapsTestResult.success ? 'text-green-700' : 'text-red-700'}`}>
                  {mapsTestResult.message}
                </p>
              </div>
            </div>
          )}

          {geocodeResult && (
            <div className={`flex items-start gap-3 p-4 rounded-lg border ${
              geocodeResult.success
                ? 'bg-green-50 border-green-200'
                : 'bg-red-50 border-red-200'
            }`}>
              {geocodeResult.success
                ? <CheckCircle size={20} className="text-green-600 shrink-0 mt-0.5" />
                : <XCircle size={20} className="text-red-600 shrink-0 mt-0.5" />
              }
              <div>
                <p className={`text-sm font-medium ${geocodeResult.success ? 'text-green-800' : 'text-red-800'}`}>
                  {geocodeResult.success ? 'Geocoding Complete' : 'Geocoding Failed'}
                </p>
                <p className={`text-xs mt-0.5 ${geocodeResult.success ? 'text-green-700' : 'text-red-700'}`}>
                  {geocodeResult.message}
                </p>
                {geocodeResult.success && geocodeResult.total !== undefined && (
                  <div className="flex gap-4 mt-2">
                    <span className="text-xs text-green-700">
                      Properties processed: <strong>{geocodeResult.total}</strong>
                    </span>
                    <span className="text-xs text-green-700">
                      Geocoded: <strong>{geocodeResult.geocoded}</strong>
                    </span>
                    {(geocodeResult.failed ?? 0) > 0 && (
                      <span className="text-xs text-amber-700">
                        Failed: <strong>{geocodeResult.failed}</strong>
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="border-t border-gray-200 pt-6">
            <div className="flex items-center gap-2 mb-4">
              <Navigation size={16} className="text-blue-600" />
              <h4 className="text-sm font-semibold text-gray-800">Location Proximity</h4>
            </div>
            <p className="text-xs text-gray-500 mb-4">
              When a technician starts an inspection, the app uses their GPS to find nearby properties and highlight them at the top of the list. Adjust the search radius and how many properties to surface.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Search Radius
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    max="2000"
                    value={searchRadius}
                    onChange={(e) => setSearchRadius(e.target.value)}
                    className="w-full px-3 py-2.5 pr-14 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">miles</span>
                </div>
                <p className="text-xs text-gray-400 mt-1">1 - 2,000 miles</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Nearby Properties Shown
                </label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={nearbyCount}
                  onChange={(e) => setNearbyCount(e.target.value)}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                />
                <p className="text-xs text-gray-400 mt-1">1 - 20 properties</p>
              </div>
            </div>

            <div className="flex items-center gap-3 mt-4">
              <button
                onClick={handleSaveLocationSettings}
                disabled={savingLocation}
                className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium disabled:opacity-50"
              >
                {savingLocation ? <Loader size={16} className="animate-spin" /> : <Save size={16} />}
                {savingLocation ? 'Saving...' : 'Save Settings'}
              </button>
              {locationSaved && (
                <span className="flex items-center gap-1 text-sm text-green-600 font-medium">
                  <CheckCircle size={14} />
                  Saved
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-sky-600 flex items-center justify-center">
                <Mail size={20} className="text-white" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-theme-primary">Azure Email</h3>
                <p className="text-xs text-gray-500">Communication Services for report delivery</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {azureConfigured ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                  {t('integrations.configured', 'Configured')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                  <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                  {t('integrations.notConfigured', 'Not Configured')}
                </span>
              )}
              <button
                onClick={() => openLogViewer('azure_email', 'Azure Email')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
              >
                <ScrollText size={12} />
                {t('integrations.viewLogs', 'View Logs')}
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Connection String
            </label>
            <div className="relative">
              <input
                type={showConnectionString ? 'text' : 'password'}
                value={azureConnectionString}
                onChange={(e) => setAzureConnectionString(e.target.value)}
                placeholder="endpoint=https://your-resource.communication.azure.com/;accesskey=..."
                className="w-full px-3 py-2.5 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-transparent text-sm font-mono"
              />
              <button
                type="button"
                onClick={() => setShowConnectionString(!showConnectionString)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showConnectionString ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1.5">
              Found in your Azure Communication Services resource under Keys. Contains the endpoint and access key.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Sender Address
            </label>
            <input
              type="email"
              value={azureSender}
              onChange={(e) => setAzureSender(e.target.value)}
              placeholder="DoNotReply@yourdomain.com"
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-transparent text-sm"
            />
            <p className="text-xs text-gray-500 mt-1.5">
              A verified sender address from your Azure Email Communication Service domain.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleSaveAzure}
              disabled={savingAzure}
              className="flex items-center gap-2 px-4 py-2.5 bg-sky-600 text-white rounded-lg hover:bg-sky-700 transition-colors text-sm font-medium disabled:opacity-50"
            >
              {savingAzure ? <Loader size={16} className="animate-spin" /> : <Save size={16} />}
              {savingAzure ? 'Saving...' : 'Save Settings'}
            </button>

            <button
              onClick={handleTestAzure}
              disabled={testingAzure || !azureConfigured}
              className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium disabled:opacity-50"
            >
              {testingAzure ? <Loader size={16} className="animate-spin" /> : <Wifi size={16} />}
              {testingAzure ? 'Testing...' : 'Test Connection'}
            </button>
          </div>

          {azureTestResult && (
            <div className={`flex items-start gap-3 p-4 rounded-lg border ${
              azureTestResult.success
                ? 'bg-green-50 border-green-200'
                : 'bg-amber-50 border-amber-200'
            }`}>
              {azureTestResult.success
                ? <CheckCircle size={20} className="text-green-600 shrink-0 mt-0.5" />
                : <XCircle size={20} className="text-amber-600 shrink-0 mt-0.5" />
              }
              <div>
                <p className={`text-sm font-medium ${azureTestResult.success ? 'text-green-800' : 'text-amber-800'}`}>
                  {azureTestResult.success ? 'Test Successful' : 'Note'}
                </p>
                <p className={`text-xs mt-0.5 ${azureTestResult.success ? 'text-green-700' : 'text-amber-700'}`}>
                  {azureTestResult.message}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={errorModal !== null}
        title={errorModal?.title ?? ''}
        message={errorModal?.message ?? ''}
        variant="warning"
        confirmText="OK"
        onConfirm={() => setErrorModal(null)}
        onCancel={() => setErrorModal(null)}
        errorContext={errorModal?.error ? {
          error: errorModal.error,
          componentName: 'IntegrationSettings',
          action: errorModal.action,
          pageContext: 'integrations',
        } : undefined}
      />

      <IntegrationLogViewer
        isOpen={logViewerOpen}
        onClose={() => setLogViewerOpen(false)}
        integrationName={logViewerIntegration.name}
        integrationLabel={logViewerIntegration.label}
      />
    </div>
  );
}
