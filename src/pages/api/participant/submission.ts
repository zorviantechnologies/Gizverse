import type { APIRoute } from 'astro';
import { generateId, getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import { formatZodError, submissionSchema } from '@/lib/validation';
import { saveUploadedFile, validateUploadFile } from '@/lib/storage';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();

  const db = getStore();
  if (!db.event_settings.submissions_open) {
    return jsonResponse({ error: 'Submissions are currently closed.' }, 403);
  }

  const team =
    db.teams.find((t) => t.leader_id === user.id) ??
    (() => {
      const m = db.team_members.find(
        (x) => x.user_id === user.id || x.email.toLowerCase() === user.email.toLowerCase(),
      );
      return m ? db.teams.find((t) => t.id === m.team_id) : undefined;
    })();
  if (!team) {
    return forbiddenResponse('Please create or join a team before submitting a project.');
  }

  const memberCount = db.team_members.filter((m) => m.team_id === team.id).length;
  const contentType = request.headers.get('content-type') ?? '';
  let fields: Record<string, unknown> = {};
  let presentationFile: File | null = null;
  let supportingFile: File | null = null;

  if (contentType.includes('multipart/form-data')) {
    const formData = await request.formData();
    fields = {
      problem_statement_id: String(formData.get('problem_statement_id') ?? ''),
      project_title: String(formData.get('project_title') ?? ''),
      abstract: String(formData.get('abstract') ?? ''),
      proposed_solution: String(formData.get('proposed_solution') ?? ''),
      tech_stack: String(formData.get('tech_stack') ?? ''),
      implementation_details: String(formData.get('implementation_details') ?? ''),
      expected_impact: String(formData.get('expected_impact') ?? ''),
      github_url: String(formData.get('github_url') ?? ''),
      demo_video_url: String(formData.get('demo_video_url') ?? ''),
      mode: String(formData.get('mode') ?? 'draft'),
    };
    const p = formData.get('presentation_file');
    if (p instanceof File && p.size > 0) presentationFile = p;
    const s = formData.get('supporting_file');
    if (s instanceof File && s.size > 0) supportingFile = s;
  } else {
    try {
      fields = (await request.json()) as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: 'Invalid request payload.' }, 400);
    }
  }

  const parsed = submissionSchema.safeParse(fields);
  if (!parsed.success) {
    return jsonResponse({ error: formatZodError(parsed.error) }, 400);
  }

  if (parsed.data.mode === 'submit' && memberCount < db.event_settings.min_team_size) {
    return jsonResponse(
      { error: `Team must have at least ${db.event_settings.min_team_size} members before final submission.` },
      400,
    );
  }

  const problem = db.problem_statements.find((p) => p.id === parsed.data.problem_statement_id);
  if (!problem) return jsonResponse({ error: 'Problem statement not found.' }, 404);

  if (problem.submission_deadline && Date.now() > new Date(problem.submission_deadline).getTime()) {
    return jsonResponse({ error: 'Submission deadline for this problem statement has passed.' }, 403);
  }

  // Validate uploaded files before writing
  if (presentationFile) {
    const err = validateUploadFile(presentationFile, 'presentation');
    if (err) return jsonResponse({ error: `Presentation file: ${err}` }, 400);
  }
  if (supportingFile) {
    const err = validateUploadFile(supportingFile, 'supporting');
    if (err) return jsonResponse({ error: `Supporting file: ${err}` }, 400);
  }

  const now = new Date().toISOString();
  let submission = db.submissions.find((s) => s.team_id === team.id);
  const nextStatus = parsed.data.mode === 'submit' ? 'submitted' : 'draft';

  if (submission) {
    if (['shortlisted', 'rejected'].includes(submission.status)) {
      return jsonResponse({ error: 'This submission has already been reviewed and locked.' }, 403);
    }
    submission.problem_statement_id = parsed.data.problem_statement_id;
    submission.project_title = parsed.data.project_title;
    submission.abstract = parsed.data.abstract;
    submission.proposed_solution = parsed.data.proposed_solution;
    submission.tech_stack = parsed.data.tech_stack;
    submission.implementation_details = parsed.data.implementation_details;
    submission.expected_impact = parsed.data.expected_impact;
    submission.github_url = parsed.data.github_url;
    submission.demo_video_url = parsed.data.demo_video_url;
    submission.status = nextStatus;
    submission.version += 1;
    submission.submitted_at = nextStatus === 'submitted' ? now : submission.submitted_at;
    submission.updated_at = now;
  } else {
    submission = {
      id: generateId('sub'),
      team_id: team.id,
      problem_statement_id: parsed.data.problem_statement_id,
      project_title: parsed.data.project_title,
      abstract: parsed.data.abstract,
      proposed_solution: parsed.data.proposed_solution,
      tech_stack: parsed.data.tech_stack,
      implementation_details: parsed.data.implementation_details,
      expected_impact: parsed.data.expected_impact,
      github_url: parsed.data.github_url,
      demo_video_url: parsed.data.demo_video_url,
      status: nextStatus,
      version: 1,
      internal_notes: '',
      submitted_at: nextStatus === 'submitted' ? now : null,
      created_at: now,
      updated_at: now,
    };
    db.submissions.push(submission);
  }

  // Ensure shortlist tracking row exists once submitted
  if (nextStatus === 'submitted' && !db.shortlisted_teams.some((sh) => sh.team_id === team.id)) {
    db.shortlisted_teams.push({
      id: generateId('sh'),
      team_id: team.id,
      submission_id: submission.id,
      status: 'pending',
      reviewer_notes: '',
      is_published: false,
      updated_by: null,
      updated_at: now,
    });
  }

  // Persist files cleanly
  if (presentationFile) {
    const saved = await saveUploadedFile(presentationFile, 'project-presentations', team.id);
    db.submission_files.push({
      id: generateId('file'),
      submission_id: submission.id,
      bucket: 'project-presentations',
      file_path: saved.file_path,
      original_name: saved.original_name,
      mime_type: saved.mime_type,
      file_size_bytes: saved.file_size_bytes,
      file_kind: 'presentation',
      uploaded_by: user.id,
      created_at: now,
    });
  }
  if (supportingFile) {
    const saved = await saveUploadedFile(supportingFile, 'supporting-documents', team.id);
    db.submission_files.push({
      id: generateId('file'),
      submission_id: submission.id,
      bucket: 'supporting-documents',
      file_path: saved.file_path,
      original_name: saved.original_name,
      mime_type: saved.mime_type,
      file_size_bytes: saved.file_size_bytes,
      file_kind: 'supporting',
      uploaded_by: user.id,
      created_at: now,
    });
  }

  logAudit(db, user, nextStatus === 'submitted' ? 'SUBMISSION_SUBMITTED' : 'SUBMISSION_DRAFT_SAVED', 'submissions', submission.id, {
    team: team.name,
    version: submission.version,
  });
  persistStore(db);

  return jsonResponse({
    ok: true,
    submission,
    files: db.submission_files.filter((f) => f.submission_id === submission.id),
  });
};
