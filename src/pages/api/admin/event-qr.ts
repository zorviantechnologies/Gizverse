import type { APIRoute } from 'astro';
import QRCode from 'qrcode';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import { getStore, logAudit, persistStore } from '@/lib/store';
import { hydrateStoreFromSupabase, saveStateSlice } from '@/lib/supabase-state';
import {
  EVENT_QR_CONFIG,
  bumpUnlockVersion,
  getUnlockVersion,
  isValidEventPassType,
} from '@/lib/event-qr';

export const GET: APIRoute = async ({ url, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin', 'check_in_staff'])) {
    return forbiddenResponse('Admin or check-in staff role required.');
  }

  const typeParam = url.searchParams.get('type');
  if (!isValidEventPassType(typeParam)) {
    return jsonResponse({ error: 'Invalid QR type. Expected checkin, refreshments, or food.' }, 400);
  }

  const db = getStore();
  await hydrateStoreFromSupabase(db);
  const config = EVENT_QR_CONFIG[typeParam];
  const qrDataUrl = await QRCode.toDataURL(config.code, {
    width: 512,
    margin: 3,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#060B14',
      light: '#FFFFFF',
    },
  });

  return jsonResponse({
    type: config.type,
    label: config.label,
    tokenTitle: config.tokenTitle,
    code: config.code,
    description: config.description,
    qrDataUrl,
    unlockVersion: getUnlockVersion(db, typeParam),
  });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin', 'check_in_staff'])) {
    return forbiddenResponse('Admin or check-in staff role required.');
  }

  let body: { action?: unknown; type?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  if (body.action !== 'unlock' || !isValidEventPassType(body.type)) {
    return jsonResponse({ error: 'Expected action "unlock" and a valid QR type.' }, 400);
  }

  const db = getStore();
  await hydrateStoreFromSupabase(db);
  const unlockVersion = bumpUnlockVersion(db, body.type);
  logAudit(db, user, 'EVENT_QR_UNLOCKED', 'event_settings', body.type, {
    event_type: body.type,
    unlock_version: unlockVersion,
  });
  persistStore(db);
  await saveStateSlice('event_settings', db.event_settings);

  return jsonResponse({
    ok: true,
    type: body.type,
    unlockVersion,
  });
};
