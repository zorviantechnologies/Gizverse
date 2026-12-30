import type { APIRoute } from 'astro';
import { generateId, getStore, logAudit, persistStore } from '@/lib/store';
import { jsonResponse } from '@/lib/auth';
import { saveUploadedFile, validateUploadFile } from '@/lib/storage';
import { getScheduleTeamFromCookies } from '@/lib/team-pass-auth';

export const POST: APIRoute = async ({ request, cookies }) => {
  const db = getStore();
  const scheduleTeam = getScheduleTeamFromCookies(cookies);
  const isTestAccount = Boolean(scheduleTeam?.isTestAccount);

  if (!db.event_settings.submissions_open && !isTestAccount) {
    return jsonResponse({ error: 'PPT submissions are currently closed.' }, 403);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse({ error: 'Invalid form submission.' }, 400);
  }

  const teamCode = String(formData.get('team_code') ?? '').trim();
  const leaderEmail = String(formData.get('leader_email') ?? '').trim().toLowerCase();
  const problemId = String(formData.get('problem_statement_id') ?? '').trim();
  const projectTitle = String(formData.get('project_title') ?? '').trim();
  const abstract = String(formData.get('abstract') ?? '').trim();
  const pptLink = String(formData.get('ppt_link') ?? '').trim();
  const fileEntry = formData.get('presentation_file');
  const file = fileEntry instanceof File && fileEntry.size > 0 ? fileEntry : null;

  if (!teamCode || !leaderEmail || !projectTitle || !abstract) {
    return jsonResponse({ error: 'Please fill in all required fields.' }, 400);
  }
  if (!file && !pptLink) {
    return jsonResponse({ error: 'Please upload a PPT/PDF file or provide a presentation link.' }, 400);
  }

  const matchedTeam = db.teams.find(
    (t) =>
      t.team_code.toLowerCase() === teamCode.toLowerCase() ||
      t.name.toLowerCase() === teamCode.toLowerCase(),
  );
  const teamId = matchedTeam ? matchedTeam.id : `team-ppt-${Date.now()}`;

  let fileMeta = null;
  if (file) {
    const check = validateUploadFile(file, 'presentation');
    if (!check.ok) {
      return jsonResponse({ error: check.error || 'Invalid presentation file.' }, 400);
    }
    fileMeta = await saveUploadedFile(file, teamId, 'presentation');
  }

  const now = new Date().toISOString();
  const existing = db.submissions.find((s) => s.team_id === teamId);
  if (existing) {
    existing.problem_statement_id = problemId || existing.problem_statement_id;
    existing.project_title = projectTitle;
    existing.abstract = abstract;
    if (pptLink) existing.demo_video_url = pptLink;
    if (fileMeta) existing.presentation_file = fileMeta;
    existing.status = 'submitted';
    existing.submitted_at = now;
    existing.updated_at = now;
  } else {
    db.submissions.push({
      id: generateId('sub'),
      team_id: teamId,
      problem_statement_id: problemId || db.problem_statements[0]?.id || '',
      project_title: projectTitle,
      abstract,
      proposed_solution: abstract,
      tech_stack: 'PPT Submission',
      implementation_details: `Submitted by ${teamCode} (${leaderEmail})`,
      expected_impact: '',
      github_url: '',
      demo_video_url: pptLink,
      presentation_file: fileMeta,
      supporting_file: null,
      status: 'submitted',
      submitted_at: now,
      updated_at: now,
    });
  }

  logAudit(db, {
    actorId: null,
    actorEmail: leaderEmail,
    action: 'PUBLIC_PPT_SUBMITTED',
    entityType: 'submission',
    entityId: teamId,
    metadata: { teamCode, projectTitle },
  });
  persistStore();

  return jsonResponse({
    ok: true,
    message: `PPT "${projectTitle}" submitted successfully for ${matchedTeam ? matchedTeam.name : teamCode}.`,
  });
};
