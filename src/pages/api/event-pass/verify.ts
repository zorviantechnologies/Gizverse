import type { APIRoute } from 'astro';
import { jsonResponse } from '@/lib/auth';
import { getStore } from '@/lib/store';
import { hydrateStoreFromSupabase } from '@/lib/supabase-state';
import { getScheduleTeamFromCookies } from '@/lib/team-pass-auth';
import { detectPassEventType } from '@/lib/event-pass-types';
import { getWindowState } from '@/lib/timeline-status';
import {
  EVENT_QR_CONFIG,
  PASS_TOKEN_DURATION_SECONDS,
  generateDisplayTokenCode,
  getUnlockVersion,
  isValidEventPassType,
} from '@/lib/event-qr';

export const POST: APIRoute = async ({ request, cookies }) => {
  const team = getScheduleTeamFromCookies(cookies);
  if (!team) {
    return jsonResponse(
      { ok: false, error: 'Please log in with your Team Login ID first.' },
      401,
    );
  }

  let body: { eventType?: unknown; scannedCode?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid request payload.' }, 400);
  }

  if (!isValidEventPassType(body.eventType)) {
    return jsonResponse({ ok: false, error: 'Invalid event type.' }, 400);
  }

  const config = EVENT_QR_CONFIG[body.eventType];
  await hydrateStoreFromSupabase(getStore());
  const scanned = typeof body.scannedCode === 'string' ? body.scannedCode.trim().toUpperCase() : '';

  if (!scanned || scanned !== config.code.toUpperCase()) {
    // Deliberately do NOT echo scannedCode or reveal the expected QR code.
    return jsonResponse(
      {
        ok: false,
        error: `Invalid QR code for ${config.label}. Please scan the official ${config.label} QR code displayed by the admin.`,
      },
      400,
    );
  }

  const db = getStore();
  const isTest = Boolean(team.isTestAccount);

  // Enforce the matching timeline event's [start_at, end_at] window for normal teams only
  if (!isTest) {
    const matchedEv = db.timeline_events.find(
      (ev) => detectPassEventType(ev.title, ev.icon) === config.type,
    );
    if (matchedEv && (matchedEv.start_at || matchedEv.end_at)) {
      const win = getWindowState(matchedEv.start_at, matchedEv.end_at);
      if (win.state === 'before') {
        return jsonResponse(
          { ok: false, error: `${config.label} QR scanner has not opened yet.` },
          403,
        );
      }
      if (win.state === 'ended') {
        return jsonResponse(
          { ok: false, error: `${config.label} QR scanner window has ended.` },
          403,
        );
      }
    }
  }

  const now = Date.now();
  const expiresAt = now + PASS_TOKEN_DURATION_SECONDS * 1000;
  const teamIdDisplay = isTest ? 'test@id' : team.registrationCode;
  const teamMemberCount = isTest ? 4 : team.memberCount;

  return jsonResponse({
    ok: true,
    token: {
      eventType: config.type,
      label: config.label,
      tokenTitle: config.tokenTitle,
      tokenCode: generateDisplayTokenCode(config.tokenPrefix),
      locationNote: config.locationNote,
      teamIdDisplay,
      teamMemberCount,
      isTestAccount: isTest,
      issuedAt: now,
      expiresAt,
      durationSeconds: PASS_TOKEN_DURATION_SECONDS,
      unlockVersion: getUnlockVersion(db, config.type),
    },
  });
};
