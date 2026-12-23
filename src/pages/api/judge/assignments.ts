import type { APIRoute } from 'astro';
import { getStore } from '@/lib/store';
import { getEvaluationWindow } from '@/lib/event-window';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';

export const GET: APIRoute = async ({ locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['judge', 'super_admin', 'admin'])) {
    return forbiddenResponse('Judge access required.');
  }

  const db = getStore();
  const evaluationWindow = getEvaluationWindow(db.event_settings);
  const isAdmin = hasAnyRole(user, ['super_admin', 'admin']);
  const judge = db.judges.find(
    (j) => j.user_id === user.id || j.email.toLowerCase() === user.email.toLowerCase(),
  );

  // Judges ONLY see their assigned submissions, and only while the event evaluation window is OPEN
  if (!isAdmin && !evaluationWindow.isOpen) {
    return jsonResponse({
      judge,
      evaluationWindow,
      criteria: [],
      assignments: [],
      announcements: db.announcements.filter(
        (a) => a.is_published && (a.audience === 'all' || a.audience === 'judges'),
      ),
    });
  }
  const assignments = judge
    ? db.judge_assignments.filter((a) => a.judge_id === judge.id)
    : isAdmin
      ? db.judge_assignments
      : [];

  const assignedSubIds = new Set(assignments.map((a) => a.submission_id));
  const items = db.submissions
    .filter((s) => (isAdmin && !judge ? true : assignedSubIds.has(s.id)))
    .map((sub) => {
      const team = db.teams.find((t) => t.id === sub.team_id);
      const problem = db.problem_statements.find((p) => p.id === sub.problem_statement_id);
      const cat = db.problem_categories.find((c) => c.id === problem?.category_id);
      const existingEval = judge
        ? db.evaluations.find((e) => e.submission_id === sub.id && e.judge_id === judge.id) ?? null
        : null;
      const files = db.submission_files.filter((f) => f.submission_id === sub.id);
      return {
        ...sub,
        team_name: team?.name ?? 'Unknown',
        team_code: team?.team_code ?? '—',
        college: team?.college ?? '—',
        problem_code: problem?.problem_code ?? '—',
        problem_title: problem?.title ?? '—',
        category_name: cat?.name ?? '—',
        files,
        evaluation: existingEval,
      };
    });

  return jsonResponse({
    judge,
    evaluationWindow,
    criteria: db.evaluation_criteria.filter((c) => c.is_active).sort((a, b) => a.sort_order - b.sort_order),
    assignments: items,
    announcements: db.announcements.filter(
      (a) => a.is_published && (a.audience === 'all' || a.audience === 'judges'),
    ),
  });
};
