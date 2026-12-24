import type { APIRoute } from 'astro';
import { generateId, getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin'])) return forbiddenResponse();

  let body: {
    action: 'update_notes' | 'assign_judge' | 'unassign_judge' | 'update_status';
    submission_id: string;
    internal_notes?: string;
    status?: string;
    judge_id?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  const db = getStore();
  const sub = db.submissions.find((s) => s.id === body.submission_id);
  if (!sub) return jsonResponse({ error: 'Submission not found.' }, 404);
  const now = new Date().toISOString();

  if (body.action === 'update_notes') {
    sub.internal_notes = String(body.internal_notes ?? '').slice(0, 1000);
    sub.updated_at = now;
    logAudit(db, user, 'SUBMISSION_NOTES_UPDATED', 'submissions', sub.id, {});
    persistStore(db);
    return jsonResponse({ ok: true });
  }

  if (body.action === 'update_status' && body.status) {
    sub.status = body.status as typeof sub.status;
    sub.updated_at = now;
    logAudit(db, user, 'SUBMISSION_STATUS_UPDATED', 'submissions', sub.id, { status: body.status });
    persistStore(db);
    return jsonResponse({ ok: true });
  }

  if (body.action === 'assign_judge' && body.judge_id) {
    const exists = db.judge_assignments.some(
      (a) => a.judge_id === body.judge_id && a.submission_id === sub.id,
    );
    if (!exists) {
      db.judge_assignments.push({
        id: generateId('ja'),
        judge_id: body.judge_id,
        submission_id: sub.id,
        assigned_by: user.id,
        assigned_at: now,
      });
      if (sub.status === 'submitted') sub.status = 'under_review';
      logAudit(db, user, 'JUDGE_ASSIGNED', 'judge_assignments', sub.id, { judge_id: body.judge_id });
      persistStore(db);
    }
    return jsonResponse({ ok: true });
  }

  if (body.action === 'unassign_judge' && body.judge_id) {
    db.judge_assignments = db.judge_assignments.filter(
      (a) => !(a.judge_id === body.judge_id && a.submission_id === sub.id),
    );
    logAudit(db, user, 'JUDGE_UNASSIGNED', 'judge_assignments', sub.id, { judge_id: body.judge_id });
    persistStore(db);
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: 'Invalid submission action.' }, 400);
};
