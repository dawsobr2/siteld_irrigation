import { supabase } from './supabase';

interface IntegrationLogEntry {
  integration_name: string;
  action: string;
  status: 'success' | 'error' | 'info';
  message: string;
  request_summary?: Record<string, unknown>;
  response_summary?: Record<string, unknown>;
  duration_ms?: number;
  metadata?: Record<string, unknown>;
}

export async function logIntegration(entry: IntegrationLogEntry): Promise<void> {
  try {
    const { data: { user } } = await supabase.auth.getUser();

    await supabase.from('integration_logs').insert({
      integration_name: entry.integration_name,
      action: entry.action,
      status: entry.status,
      message: entry.message,
      request_summary: entry.request_summary ?? null,
      response_summary: entry.response_summary ?? null,
      duration_ms: entry.duration_ms ?? null,
      user_id: user?.id ?? null,
      user_email: user?.email ?? '',
      metadata: entry.metadata ?? null,
    });
  } catch {
    // Silent fail - logging should never break the app
  }
}
