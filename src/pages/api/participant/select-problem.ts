import type { APIRoute } from 'astro';
import { generateId, getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, jsonResponse, unauthorizedResponse } from '@/lib/auth';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();

  let body: { problem_statement_id?: string };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  const db = getStore();
  const team = db.teams.find((t) => t.leader_id === user.id);
  if (!team) {
    return forbiddenResponse('Create a team as Team Leader before selecting a problem statement.');
  }

  const problem = db.problem_statements.find((p) => p.id === body.problem_statement_id);
  if (!problem || !problem.is_available) {
    return jsonResponse({ error: 'Selected problem statement is unavailable.' }, 404);
  }

  const deadline = problem.submission_deadline
    ? new Date(problem.submission_deadline).getTime()
    : new Date(db.event_settings.registration_deadline).getTime();
  if (Number.isFinite(deadline) && Date.now() > deadline) {
    return jsonResponse({ error: 'Problem selection deadline has passed.' }, 403);
  }

  const existing = db.team_problem_selections.find((s) => s.team_id === team.id && s.is_active);
  if (existing && !db.event_settings.allow_problem_change && existing.problem_statement_id !== problem.id) {
    return jsonResponse({ error: 'Problem statement changes are locked by event policy.' }, 403);
  }

  if (problem.max_teams) {
    const activeCount = db.team_problem_selections.filter(
      (s) => s.problem_statement_id === problem.id && s.is_active && s.team_id !== team.id,
    ).length;
    if (activeCount >= problem.max_teams) {
      return jsonResponse({ error: 'Maximum team limit reached for this problem statement.' }, 409);
    }
  }

  const now = new Date().toISOString();
  if (existing) {
    existing.is_active = false;
    existing.updated_at = now;
  }

  const selection = {
    id: generateId('sel'),
    team_id: team.id,
    problem_statement_id: problem.id,
    selected_by: user.id,
    is_active: true,
    selected_at: now,
    updated_at: now,
  };
  db.team_problem_selections.push(selection);

  logAudit(db, user, 'PROBLEM_SELECTED', 'team_problem_selections', selection.id, {
    team: team.name,
    problem: problem.problem_code,
  });
  persistStore(db);

  return jsonResponse({ ok: true, selection, problem });
};
