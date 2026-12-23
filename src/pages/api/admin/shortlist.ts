import type { APIRoute } from 'astro';
import { getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import type { ShortlistStatus } from '@/lib/types';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin'])) return forbiddenResponse();

  let body: {
    action: 'update' | 'bulk';
    shortlist_id?: string;
    shortlist_ids?: string[];
    status: ShortlistStatus;
    reviewer_notes?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  const valid: ShortlistStatus[] = ['pending', 'under_review', 'shortlisted', 'not_shortlisted'];
  if (!valid.includes(body.status)) return jsonResponse({ error: 'Invalid shortlist status.' }, 400);

  const db = getStore();
  const now = new Date().toISOString();

  const applyUpdate = (id: string) => {
    const sh = db.shortlisted_teams.find((x) => x.id === id);
    if (!sh) return false;
    sh.status = body.status;
    if (body.reviewer_notes !== undefined) sh.reviewer_notes = String(body.reviewer_notes).slice(0, 600);
    sh.updated_by = user.id;
    sh.updated_at = now;
    const sub = db.submissions.find((s) => s.id === sh.submission_id);
    if (sub) {
      if (body.status === 'shortlisted') sub.status = 'shortlisted';
      else if (body.status === 'not_shortlisted') sub.status = 'rejected';
      else if (body.status === 'under_review') sub.status = 'under_review';
      sub.updated_at = now;
    }
    return true;
  };

  if (body.action === 'bulk' && Array.isArray(body.shortlist_ids)) {
    let count = 0;
    for (const id of body.shortlist_ids) {
      if (applyUpdate(id)) count += 1;
    }
    logAudit(db, user, 'SHORTLIST_BULK_UPDATE', 'shortlisted_teams', 'bulk', { count, status: body.status });
    persistStore(db);
    return jsonResponse({ ok: true, count });
  }

  if (body.shortlist_id && applyUpdate(body.shortlist_id)) {
    logAudit(db, user, 'SHORTLIST_UPDATED', 'shortlisted_teams', body.shortlist_id, { status: body.status });
    persistStore(db);
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: 'Shortlist record not found.' }, 404);
};
