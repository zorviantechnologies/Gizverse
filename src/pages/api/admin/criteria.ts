import type { APIRoute } from 'astro';
import { getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import type { EvaluationCriterion } from '@/lib/types';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin'])) return forbiddenResponse();

  let body: { criteria: EvaluationCriterion[]; tie_breaker_policy?: string };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  if (!Array.isArray(body.criteria) || body.criteria.length === 0) {
    return jsonResponse({ error: 'At least one evaluation criterion is required.' }, 400);
  }

  const activeWeightSum = body.criteria
    .filter((c) => c.is_active !== false)
    .reduce((acc, c) => acc + Number(c.weight_percent || 0), 0);

  if (Math.abs(activeWeightSum - 100) > 0.01) {
    return jsonResponse(
      { error: `Active evaluation criterion weights must sum to exactly 100% (currently ${activeWeightSum}%).` },
      400,
    );
  }

  const db = getStore();
  db.evaluation_criteria = body.criteria.map((c, idx) => ({
    id: c.id || `crit-${idx + 1}`,
    name: String(c.name).trim(),
    description: String(c.description ?? '').trim(),
    weight_percent: Number(c.weight_percent),
    max_score: Math.max(1, Number(c.max_score) || 10),
    sort_order: idx + 1,
    is_active: c.is_active !== false,
  }));
  if (body.tie_breaker_policy !== undefined) {
    db.event_settings.tie_breaker_policy = String(body.tie_breaker_policy).slice(0, 600);
  }

  logAudit(db, user, 'CRITERIA_UPDATED', 'evaluation_criteria', 'all', { weight_sum: activeWeightSum });
  persistStore(db);
  return jsonResponse({ ok: true, criteria: db.evaluation_criteria });
};
