import type { APIRoute } from 'astro';
import { getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import { parseQrPayload } from '@/lib/security';
import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseAdminClient } from '@/lib/supabase';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin', 'check_in_staff'])) {
    return forbiddenResponse('Check-in staff or admin role required.');
  }

  let body: { query?: string; check_in_id?: string; venue?: string; notes?: string; action?: 'check_in' | 'revert' };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  const db = getStore();
  let checkIn = body.check_in_id ? db.check_ins.find((c) => c.id === body.check_in_id) : undefined;

  if (!checkIn && body.query) {
    const token = parseQrPayload(body.query).trim().toLowerCase();
    checkIn =
      db.check_ins.find((c) => c.qr_token.toLowerCase() === token) ??
      db.check_ins.find((c) => {
        const reg = db.registrations.find((r) => r.id === c.registration_id);
        const team = db.teams.find((t) => t.id === c.team_id);
        return (
          reg?.registration_code.toLowerCase() === token ||
          team?.team_code.toLowerCase() === token ||
          team?.name.toLowerCase() === token
        );
      });
  }

  if (!checkIn) {
    return jsonResponse({ error: 'No matching registration or QR token found.' }, 404);
  }

  const team = db.teams.find((t) => t.id === checkIn!.team_id);
  const now = new Date().toISOString();

  if (body.action === 'revert') {
    if (!hasAnyRole(user, ['super_admin', 'admin'])) {
      return forbiddenResponse('Only administrators can revert a verified check-in.');
    }
    if (isSupabaseConfigured()) {
      const admin = getSupabaseAdminClient();
      if (admin) {
        try {
          await admin
            .from('check_ins')
            .update({ status: 'pending', checked_in_at: null, verified_by: null, updated_at: now })
            .eq('id', checkIn.id);
        } catch (err) {
          console.warn('[admin-check-in] Supabase revert skipped:', err);
        }
      }
    }
    checkIn.status = 'pending';
    checkIn.checked_in_at = null;
    checkIn.verified_by = null;
    checkIn.updated_at = now;
    logAudit(db, user, 'CHECK_IN_REVERTED', 'check_ins', checkIn.id, { team: team?.name });
    persistStore(db);
    return jsonResponse({ ok: true, checkIn });
  }

  if (checkIn.status === 'checked_in') {
    return jsonResponse(
      { error: `Duplicate prevented: ${team?.name ?? 'Team'} is already checked in at ${checkIn.checked_in_at}.` },
      409,
    );
  }

  checkIn.status = 'checked_in';
  checkIn.venue = String(body.venue ?? checkIn.venue).slice(0, 120);
  checkIn.notes = String(body.notes ?? checkIn.notes).slice(0, 400);
  checkIn.checked_in_at = now;
  checkIn.verified_by = user.id;
  checkIn.updated_at = now;

  if (isSupabaseConfigured()) {
    const admin = getSupabaseAdminClient();
    if (admin) {
      try {
        await admin
          .from('check_ins')
          .update({
            status: 'checked_in',
            venue: checkIn.venue,
            notes: checkIn.notes,
            checked_in_at: now,
            updated_at: now,
          })
          .eq('id', checkIn.id);
      } catch (err) {
        console.warn('[admin-check-in] Supabase update skipped:', err);
      }
    }
  }

  logAudit(db, user, 'TEAM_CHECKED_IN', 'check_ins', checkIn.id, {
    team: team?.name,
    venue: checkIn.venue,
  });
  persistStore(db);
  return jsonResponse({ ok: true, checkIn, team });
};
