import type { APIRoute } from 'astro';
import { getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import { hydrateStoreFromSupabase, saveStateSlice } from '@/lib/supabase-state';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin', 'check_in_staff'])) {
    return forbiddenResponse('Check-in staff or admin role required.');
  }

  let body: {
    type?: 'refreshments' | 'food';
    team_id?: string;
    slot?: string;
    checked?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  const { type, team_id, slot, checked } = body;
  if ((type !== 'refreshments' && type !== 'food') || !team_id || !slot) {
    return jsonResponse({ error: 'type, team_id, and slot are required.' }, 400);
  }

  const db = getStore();
  await hydrateStoreFromSupabase(db);
  if (type === 'refreshments') {
    if (!db.refreshment_claims) db.refreshment_claims = {};
    if (!db.refreshment_claims[team_id]) db.refreshment_claims[team_id] = {};
    const nextVal = typeof checked === 'boolean' ? checked : !db.refreshment_claims[team_id][slot];
    db.refreshment_claims[team_id][slot] = nextVal;
    logAudit(db, user, nextVal ? 'REFRESHMENT_ISSUED' : 'REFRESHMENT_REVERTED', 'refreshment_claims', team_id, { slot });
    persistStore(db);
    await saveStateSlice('refreshment_claims', db.refreshment_claims);
    return jsonResponse({ ok: true, claims: db.refreshment_claims });
  }

  if (!db.food_claims) db.food_claims = {};
  if (!db.food_claims[team_id]) db.food_claims[team_id] = {};
  const nextVal = typeof checked === 'boolean' ? checked : !db.food_claims[team_id][slot];
  db.food_claims[team_id][slot] = nextVal;
  logAudit(db, user, nextVal ? 'FOOD_SERVED' : 'FOOD_REVERTED', 'food_claims', team_id, { slot });
  persistStore(db);
  await saveStateSlice('food_claims', db.food_claims);
  return jsonResponse({ ok: true, claims: db.food_claims });
};
