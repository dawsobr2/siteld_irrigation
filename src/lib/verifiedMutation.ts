import { supabase } from './supabase';
import { logEvent, EVENT_SEVERITIES, EVENT_CATEGORIES } from './eventLog';

export class RLSRejectionError extends Error {
  constructor(
    message: string,
    public table: string,
    public matchConditions: Record<string, unknown>,
    public expectedChanges: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'RLSRejectionError';
  }
}

interface VerifiedUpdateParams {
  table: string;
  update: Record<string, unknown>;
  match: Record<string, unknown>;
  verifyFields: string[];
  context?: string;
}

export async function verifiedUpdate({
  table,
  update,
  match,
  verifyFields,
  context,
}: VerifiedUpdateParams): Promise<void> {
  let query = supabase.from(table).update(update);

  for (const [key, value] of Object.entries(match)) {
    query = query.eq(key, value);
  }

  const { error } = await query;

  if (error) {
    logEvent({
      severity: EVENT_SEVERITIES.ERROR,
      category: EVENT_CATEGORIES.API_ERROR,
      message: `Update failed on ${table}: ${error.message}`,
      metadata: { table, match, update, error_code: error.code, error_details: error.details, context },
    });
    throw error;
  }

  const selectFields = [...new Set([...Object.keys(match), ...verifyFields])].join(', ');
  let verifyQuery = supabase.from(table).select(selectFields);

  for (const [key, value] of Object.entries(match)) {
    verifyQuery = verifyQuery.eq(key, value);
  }

  const { data: row, error: readError } = await verifyQuery.maybeSingle();

  if (readError) {
    logEvent({
      severity: EVENT_SEVERITIES.WARNING,
      category: EVENT_CATEGORIES.API_ERROR,
      message: `Verification read failed on ${table}: ${readError.message}`,
      metadata: { table, match, verifyFields, error_code: readError.code, context },
    });
    return;
  }

  if (!row) {
    const msg = `Row not found after update on ${table} -- possible RLS rejection or concurrent delete`;
    logEvent({
      severity: EVENT_SEVERITIES.ERROR,
      category: EVENT_CATEGORIES.RLS_REJECTION,
      message: msg,
      metadata: { table, match, update, verifyFields, context },
    });
    throw new RLSRejectionError(msg, table, match, update);
  }

  for (const field of verifyFields) {
    const expected = update[field];
    const actual = (row as Record<string, unknown>)[field];

    if (expected !== undefined && JSON.stringify(actual) !== JSON.stringify(expected)) {
      const msg = `Verified mutation failed on ${table}.${field}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`;
      logEvent({
        severity: EVENT_SEVERITIES.ERROR,
        category: EVENT_CATEGORIES.RLS_REJECTION,
        message: msg,
        metadata: {
          table,
          field,
          expected,
          actual,
          match,
          full_update: update,
          context,
        },
      });
      throw new RLSRejectionError(msg, table, match, update);
    }
  }
}

interface VerifiedDeleteParams {
  table: string;
  match: Record<string, unknown>;
  context?: string;
}

export async function verifiedDelete({
  table,
  match,
  context,
}: VerifiedDeleteParams): Promise<void> {
  let query = supabase.from(table).delete();

  for (const [key, value] of Object.entries(match)) {
    query = query.eq(key, value);
  }

  const { error } = await query;

  if (error) {
    logEvent({
      severity: EVENT_SEVERITIES.ERROR,
      category: EVENT_CATEGORIES.API_ERROR,
      message: `Delete failed on ${table}: ${error.message}`,
      metadata: { table, match, error_code: error.code, error_details: error.details, context },
    });
    throw error;
  }

  const selectFields = Object.keys(match).join(', ');
  let verifyQuery = supabase.from(table).select(selectFields);

  for (const [key, value] of Object.entries(match)) {
    verifyQuery = verifyQuery.eq(key, value);
  }

  const { data: row } = await verifyQuery.maybeSingle();

  if (row) {
    const msg = `Row still exists after delete on ${table} -- possible RLS rejection`;
    logEvent({
      severity: EVENT_SEVERITIES.ERROR,
      category: EVENT_CATEGORIES.RLS_REJECTION,
      message: msg,
      metadata: { table, match, context },
    });
    throw new RLSRejectionError(msg, table, match, {});
  }
}
