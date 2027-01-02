import type { APIRoute } from 'astro';
import { getStore } from '@/lib/store';
import { hydrateStoreFromSupabase } from '@/lib/supabase-state';
import { jsonResponse } from '@/lib/auth';
import { getQrUnlockVersions } from '@/lib/event-qr';

/**
 * Public read-only endpoint returning only numeric unlock versions so the
 * Event Schedule page knows when an admin has unlocked a locked QR scanner.
 * Contains NO secret QR codes.
 */
export const GET: APIRoute = async () => {
  const db = getStore();
  await hydrateStoreFromSupabase(db);
  return jsonResponse({ versions: getQrUnlockVersions(db) }, 200);
};
