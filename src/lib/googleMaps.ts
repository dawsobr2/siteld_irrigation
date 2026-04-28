import { supabase } from './supabase';
import { logIntegration } from './integrationLog';

export interface GPSLocation {
  latitude: number;
  longitude: number;
}

let cachedApiKey: string | null = null;
let apiKeyFetched = false;

export async function getGoogleMapsApiKey(): Promise<string | null> {
  if (apiKeyFetched) return cachedApiKey;

  const { data } = await supabase
    .from('app_settings')
    .select('value')
    .eq('key', 'google_maps_api_key')
    .maybeSingle();

  cachedApiKey = data?.value || null;
  apiKeyFetched = true;
  return cachedApiKey;
}

export function clearApiKeyCache(): void {
  cachedApiKey = null;
  apiKeyFetched = false;
}

let scriptLoaded = false;
let scriptLoading = false;
const loadCallbacks: (() => void)[] = [];

declare global {
  interface Window {
    google: typeof google;
    initGoogleMapsCallback?: () => void;
  }
}

export function isGoogleMapsLoaded(): boolean {
  return scriptLoaded;
}

export async function loadGoogleMaps(): Promise<void> {
  const apiKey = await getGoogleMapsApiKey();
  if (!apiKey) {
    throw new Error('Google Maps API key not configured. Set it up in Settings > Integrations.');
  }
  return loadGoogleMapsScript(apiKey);
}

function loadGoogleMapsScript(apiKey: string): Promise<void> {
  return new Promise((resolve) => {
    if (scriptLoaded) {
      resolve();
      return;
    }
    loadCallbacks.push(resolve);
    if (scriptLoading) return;
    scriptLoading = true;

    window.initGoogleMapsCallback = () => {
      scriptLoaded = true;
      scriptLoading = false;
      loadCallbacks.forEach((cb) => cb());
      loadCallbacks.length = 0;
    };

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&callback=initGoogleMapsCallback&libraries=marker,geocoding`;
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  });
}

export async function geocodeAddress(address: string): Promise<GPSLocation | null> {
  const start = Date.now();
  await loadGoogleMaps();

  return new Promise((resolve) => {
    const geocoder = new google.maps.Geocoder();
    geocoder.geocode({ address }, (results, status) => {
      const durationMs = Date.now() - start;
      if (status === google.maps.GeocoderStatus.OK && results && results.length > 0) {
        const location = results[0].geometry.location;
        const result = { latitude: location.lat(), longitude: location.lng() };
        logIntegration({
          integration_name: 'google_maps',
          action: 'geocode',
          status: 'success',
          message: `Geocoded "${address}" to ${result.latitude.toFixed(4)}, ${result.longitude.toFixed(4)}`,
          request_summary: { address },
          response_summary: { ...result, geocoder_status: status },
          duration_ms: durationMs,
        });
        resolve(result);
      } else {
        logIntegration({
          integration_name: 'google_maps',
          action: 'geocode',
          status: 'error',
          message: `Geocode failed for "${address}" - status: ${status}`,
          request_summary: { address },
          response_summary: { geocoder_status: status },
          duration_ms: durationMs,
        });
        resolve(null);
      }
    });
  });
}
