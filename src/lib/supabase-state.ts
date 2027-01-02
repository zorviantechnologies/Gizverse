import type { GizverseDatabase } from './types';
import { isSupabaseConfigured } from './env';
import { getSupabaseAdminClient } from './supabase';

export type AppStateKey =
  | 'event_settings'
  | 'timeline_events'
  | 'problem_statements'
  | 'rooms'
  | 'room_allocations'
  | 'refreshment_claims'
  | 'food_claims'
  | 'contact_messages'
  | 'email_outbox';

const TABLE_NAME = 'gizverse_app_state';
const HYDRATE_TTL_MS = 2500;
const QUERY_TIMEOUT_MS = 3500;

let lastHydratedAt = 0;

/**
 * Hydrates dynamic application state slices from Supabase into the in-memory store.
 * Safe on Vercel serverless cold starts and gracefully falls back to local JSON store
 * when Supabase isn't configured or the table hasn't been created yet.
 */
export async function hydrateStoreFromSupabase(
  db: GizverseDatabase,
  force = false,
): Promise<{ hydrated: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { hydrated: false };
  }
  const now = Date.now();
  if (!force && now - lastHydratedAt < HYDRATE_TTL_MS) {
    return { hydrated: true };
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return { hydrated: false, error: 'Missing SUPABASE_SERVICE_ROLE_KEY' };
  }

  try {
    const query = admin.from(TABLE_NAME).select('state_key, payload');
    const timeout = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), QUERY_TIMEOUT_MS),
    );
    const result = await Promise.race([query, timeout]);
    if (!result) {
      return { hydrated: false, error: 'Supabase state fetch timed out' };
    }
    if (result.error) {
      return { hydrated: false, error: result.error.message };
    }

    const rows = result.data ?? [];
    for (const row of rows) {
      const key = row.state_key as AppStateKey;
      const payload = row.payload;
      if (payload === null || payload === undefined) continue;

      switch (key) {
        case 'event_settings':
          if (typeof payload === 'object' && !Array.isArray(payload)) {
            db.event_settings = { ...db.event_settings, ...(payload as Partial<GizverseDatabase['event_settings']>) };
          }
          break;
        case 'timeline_events':
          if (Array.isArray(payload)) {
            db.timeline_events = payload as GizverseDatabase['timeline_events'];
          }
          break;
        case 'problem_statements':
          if (Array.isArray(payload)) {
            db.problem_statements = payload as GizverseDatabase['problem_statements'];
          }
          break;
        case 'rooms':
          if (Array.isArray(payload)) {
            db.rooms = payload as GizverseDatabase['rooms'];
          }
          break;
        case 'room_allocations':
          if (Array.isArray(payload)) {
            db.room_allocations = payload as GizverseDatabase['room_allocations'];
          }
          break;
        case 'refreshment_claims':
          if (typeof payload === 'object' && !Array.isArray(payload)) {
            db.refreshment_claims = payload as NonNullable<GizverseDatabase['refreshment_claims']>;
          }
          break;
        case 'food_claims':
          if (typeof payload === 'object' && !Array.isArray(payload)) {
            db.food_claims = payload as NonNullable<GizverseDatabase['food_claims']>;
          }
          break;
        case 'contact_messages':
          if (Array.isArray(payload)) {
            db.contact_messages = payload as GizverseDatabase['contact_messages'];
          }
          break;
        case 'email_outbox':
          if (Array.isArray(payload)) {
            db.email_outbox = payload as NonNullable<GizverseDatabase['email_outbox']>;
          }
          break;
      }
    }

    lastHydratedAt = now;
    return { hydrated: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected Supabase state error';
    console.warn('[supabase-state] Hydrate skipped:', message);
    return { hydrated: false, error: message };
  }
}

/**
 * Saves one state slice to Supabase (`gizverse_app_state`).
 * Never throws so local development still works even if Supabase is offline.
 */
export async function saveStateSlice(
  key: AppStateKey,
  payload: unknown,
): Promise<{ saved: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { saved: false };
  }
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return { saved: false, error: 'Missing SUPABASE_SERVICE_ROLE_KEY' };
  }

  try {
    const query = admin.from(TABLE_NAME).upsert(
      {
        state_key: key,
        payload,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'state_key' },
    );
    const timeout = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), QUERY_TIMEOUT_MS),
    );
    const res = await Promise.race([query, timeout]);
    if (!res) {
      return { saved: false, error: 'Supabase state save timed out' };
    }
    if (res.error) {
      console.warn(`[supabase-state] Save failed for ${key}:`, res.error.message);
      return { saved: false, error: res.error.message };
    }
    lastHydratedAt = Date.now();
    return { saved: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected save error';
    console.warn(`[supabase-state] Save error for ${key}:`, message);
    return { saved: false, error: message };
  }
}
