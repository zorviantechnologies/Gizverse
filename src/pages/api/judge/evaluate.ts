import type { APIRoute } from 'astro';
import { calculateWeightedTotal, generateId, getStore, logAudit, persistStore } from '@/lib/store';
import { getEvaluationWindow } from '@/lib/event-window';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['judge', 'super_admin', 'admin'])) {
    return forbiddenResponse('Judge privileges required.');
  }

  let body: {
    submission_id: string;
    scores: { criterion_id: string; score: number; comment?: string }[];
    feedback?: string;
    status?: 'draft' | 'finalized';
  };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  const db = getStore();
  const evaluationWindow = getEvaluationWindow(db.event_settings);
  if (!evaluationWindow.isOpen && !hasAnyRole(user, ['super_admin'])) {
    return jsonResponse(
      { error: evaluationWindow.message, evaluationWindow },
      403,
    );
  }
  const judge = db.judges.find(
    (j) => j.user_id === user.id || j.email.toLowerCase() === user.email.toLowerCase(),
  );
  if (!judge) {
    return forbiddenResponse('No judge profile is linked to this account.');
  }

  const isAssigned = db.judge_assignments.some(
    (a) => a.judge_id === judge.id && a.submission_id === body.submission_id,
  );
  if (!isAssigned && !hasAnyRole(user, ['super_admin', 'admin'])) {
    return forbiddenResponse('You can only evaluate submissions assigned to you.');
  }

  const cleanScores = (body.scores ?? []).map((s) => {
    const crit = db.evaluation_criteria.find((c) => c.id === s.criterion_id);
    const max = crit?.max_score ?? 10;
    return {
      criterion_id: s.criterion_id,
      score: Math.max(0, Math.min(max, Number(s.score) || 0)),
      comment: String(s.comment ?? '').slice(0, 500),
    };
  });

  const weighted = calculateWeightedTotal(db, cleanScores);
  const now = new Date().toISOString();
  const nextStatus = body.status === 'finalized' ? 'finalized' : 'draft';

  let evaluation = db.evaluations.find(
    (e) => e.submission_id === body.submission_id && e.judge_id === judge.id,
  );

  if (evaluation) {
    if (evaluation.status === 'finalized' && !hasAnyRole(user, ['super_admin', 'admin'])) {
      return jsonResponse({ error: 'Finalized evaluations cannot be modified by judges.' }, 403);
    }
    evaluation.scores = cleanScores;
    evaluation.weighted_total = weighted;
    evaluation.feedback = String(body.feedback ?? '').slice(0, 2000);
    evaluation.status = nextStatus;
    evaluation.finalized_at = nextStatus === 'finalized' ? now : null;
    evaluation.updated_at = now;
  } else {
    evaluation = {
      id: generateId('ev'),
      submission_id: body.submission_id,
      judge_id: judge.id,
      scores: cleanScores,
      weighted_total: weighted,
      feedback: String(body.feedback ?? '').slice(0, 2000),
      status: nextStatus,
      finalized_at: nextStatus === 'finalized' ? now : null,
      created_at: now,
      updated_at: now,
    };
    db.evaluations.push(evaluation);
  }

  logAudit(db, user, nextStatus === 'finalized' ? 'EVALUATION_FINALIZED' : 'EVALUATION_DRAFT_SAVED', 'evaluations', evaluation.id, {
    submission_id: body.submission_id,
    weighted_total: weighted,
  });
  persistStore(db);

  return jsonResponse({ ok: true, evaluation });
};
