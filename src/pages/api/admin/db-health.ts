import type { APIRoute } from 'astro';
import fs from 'node:fs';
import path from 'node:path';
import { getStore } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseAdminClient } from '@/lib/supabase';
import { hydrateStoreFromSupabase, saveStateSlice } from '@/lib/supabase-state';

export const GET: APIRoute = async ({ locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin'])) return forbiddenResponse();

  const db = getStore();
  await hydrateStoreFromSupabase(db, true);

  const storePath = path.resolve(process.cwd(), 'data', 'gizverse-store.json');
  let localFileExists = false;
  let localFileBytes = 0;
  let localWritable = false;

  try {
    const stat = fs.statSync(storePath);
    localFileExists = stat.isFile();
    localFileBytes = stat.size;
    fs.accessSync(storePath, fs.constants.W_OK);
    localWritable = true;
  } catch {
    localWritable = false;
  }

  const supabaseConfigured = isSupabaseConfigured();
  let supabaseConnected = false;
  let supabaseError: string | null = null;
  let supabaseCounts: Record<string, number | null> | null = null;
  let appStateKeys: string[] = [];
  let appStateError: string | null = null;

  if (supabaseConfigured) {
    const admin = getSupabaseAdminClient();
    if (admin) {
      try {
        const probe = Promise.all([
          admin.from('teams').select('id', { count: 'exact', head: true }),
          admin.from('team_members').select('id', { count: 'exact', head: true }),
          admin.from('registrations').select('id', { count: 'exact', head: true }),
          admin.from('check_ins').select('id', { count: 'exact', head: true }),
          admin.from('gizverse_app_state').select('state_key'),
        ]);
        const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000));
        const res = await Promise.race([probe, timeout]);
        if (!res) {
          supabaseError = 'Supabase connection timed out (>4s).';
        } else {
          const [t, m, r, c, s] = res;
          const firstErr = t.error || m.error || r.error || c.error;
          if (firstErr) {
            supabaseError = firstErr.message;
          } else {
            supabaseConnected = true;
            supabaseCounts = {
              teams: t.count ?? 0,
              team_members: m.count ?? 0,
              registrations: r.count ?? 0,
              check_ins: c.count ?? 0,
            };
          }
          if (s.error) {
            appStateError = s.error.message;
          } else {
            appStateKeys = (s.data ?? []).map((row) => String(row.state_key));
          }
        }
      } catch (err) {
        supabaseError = err instanceof Error ? err.message : 'Unexpected Supabase error';
      }
    } else {
      supabaseError = 'SUPABASE_SERVICE_ROLE_KEY is missing or invalid.';
    }
  }

  return jsonResponse({
    ok: localFileExists || supabaseConnected,
    checked_at: new Date().toISOString(),
    local_store: {
      path: 'data/gizverse-store.json',
      exists: localFileExists,
      writable: localWritable,
      bytes: localFileBytes,
      counts: {
        teams: db.teams.length,
        team_members: db.team_members.length,
        registrations: db.registrations.length,
        check_ins: db.check_ins.length,
        rooms: db.rooms.length,
        room_allocations: db.room_allocations.length,
        problems: db.problem_statements.length,
        feedback: db.contact_messages.length,
        refreshment_teams: Object.values(db.refreshment_claims ?? {}).filter((s) =>
          Object.values(s || {}).some(Boolean),
        ).length,
        food_teams: Object.values(db.food_claims ?? {}).filter((s) =>
          Object.values(s || {}).some(Boolean),
        ).length,
        email_outbox: (db.email_outbox ?? []).length,
      },
    },
    supabase: {
      configured: supabaseConfigured,
      connected: supabaseConnected,
      error: supabaseError,
      counts: supabaseCounts,
      app_state_table_ready: supabaseConnected && !appStateError,
      app_state_keys: appStateKeys,
      app_state_error: appStateError,
    },
  });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin'])) return forbiddenResponse();

  let body: { action?: string } = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }
  if (body.action !== 'sync_state') {
    return jsonResponse({ error: 'Expected action: "sync_state".' }, 400);
  }

  const db = getStore();
  const entries: [Parameters<typeof saveStateSlice>[0], unknown][] = [
    ['event_settings', db.event_settings],
    ['timeline_events', db.timeline_events],
    ['problem_statements', db.problem_statements],
    ['rooms', db.rooms],
    ['room_allocations', db.room_allocations],
    ['refreshment_claims', db.refreshment_claims ?? {}],
    ['food_claims', db.food_claims ?? {}],
    ['contact_messages', db.contact_messages],
    ['email_outbox', db.email_outbox ?? []],
  ];

  const results = await Promise.all(entries.map(async ([k, v]) => ({ key: k, ...(await saveStateSlice(k, v)) })));
  return jsonResponse({
    ok: results.every((r) => r.saved),
    results,
  });
};
