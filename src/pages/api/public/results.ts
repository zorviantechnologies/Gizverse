import type { APIRoute } from 'astro';
import { getStore } from '@/lib/store';
import { getEvaluationWindow } from '@/lib/event-window';
import { jsonResponse } from '@/lib/auth';

export const GET: APIRoute = async () => {
  const db = getStore();
  const evaluationWindow = getEvaluationWindow(db.event_settings);

  // Evaluation results portal opens strictly starting on the event start date
  // and closes automatically once the running event timer ends.
  const shortlistPublished = evaluationWindow.isOpen && db.event_settings.shortlist_published;
  const winnersPublished = evaluationWindow.isOpen && db.event_settings.winners_published;

  const shortlisted = shortlistPublished
    ? db.shortlisted_teams
        .filter((s) => s.status === 'shortlisted' && s.is_published)
        .map((s) => {
          const team = db.teams.find((t) => t.id === s.team_id);
          const sub = db.submissions.find((x) => x.id === s.submission_id);
          const prob = db.problem_statements.find((p) => p.id === sub?.problem_statement_id);
          const cat = db.problem_categories.find((c) => c.id === prob?.category_id);
          return {
            id: s.id,
            team_name: team?.name ?? 'Unknown',
            team_code: team?.team_code ?? '—',
            college: team?.college ?? '—',
            project_title: sub?.project_title ?? '—',
            category_name: cat?.name ?? '—',
            category_slug: cat?.slug ?? 'all',
            status: 'Shortlisted',
          };
        })
    : [];

  const winners = winnersPublished
    ? db.winners
        .filter((w) => w.is_published)
        .map((w) => {
          const team = db.teams.find((t) => t.id === w.team_id);
          const sub = db.submissions.find((x) => x.team_id === w.team_id);
          const members = db.team_members.filter((m) => m.team_id === w.team_id).map((m) => m.full_name);
          return {
            id: w.id,
            prize_category: w.prize_category,
            award_title: w.award_title,
            prize_amount: w.prize_amount,
            team_name: team?.name ?? 'Unknown',
            college: team?.college ?? '—',
            project_title: sub?.project_title ?? '—',
            team_members: members,
            project_description: w.project_description,
            project_image_url: w.project_image_url ?? null,
          };
        })
    : [];

  return jsonResponse({
    evaluationWindow,
    shortlist_published: shortlistPublished,
    winners_published: winnersPublished,
    shortlisted,
    winners,
  });
};
