import type { APIRoute } from 'astro';
import fs from 'node:fs';
import { getStore } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import { resolveLocalFilePath } from '@/lib/storage';
import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseAdminClient } from '@/lib/supabase';

export const GET: APIRoute = async ({ params, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();

  const fileId = params.id ?? '';
  const db = getStore();
  const fileRecord = db.submission_files.find((f) => f.id === fileId);
  if (!fileRecord) return jsonResponse({ error: 'File not found.' }, 404);

  const sub = db.submissions.find((s) => s.id === fileRecord.submission_id);
  if (!sub) return jsonResponse({ error: 'Submission not found.' }, 404);

  // Strict authorization: Admin/Super, owning Team, or assigned Judge only
  const isAdmin = hasAnyRole(user, ['super_admin', 'admin']);
  const isOwner = user.team_id === sub.team_id;
  const isAssignedJudge =
    user.judge_id &&
    db.judge_assignments.some((a) => a.judge_id === user.judge_id && a.submission_id === sub.id);

  if (!isAdmin && !isOwner && !isAssignedJudge) {
    return forbiddenResponse('You are not authorized to download this document.');
  }

  if (isSupabaseConfigured()) {
    const admin = getSupabaseAdminClient();
    if (admin) {
      const { data } = await admin.storage
        .from(fileRecord.bucket)
        .createSignedUrl(fileRecord.file_path, 300);
      if (data?.signedUrl) {
        return new Response(null, { status: 302, headers: { Location: data.signedUrl } });
      }
    }
  }

  const localPath = resolveLocalFilePath(fileRecord.bucket, fileRecord.file_path);
  if (!localPath) return jsonResponse({ error: 'Stored file missing on server.' }, 404);

  const buf = fs.readFileSync(localPath);
  return new Response(buf, {
    status: 200,
    headers: {
      'Content-Type': fileRecord.mime_type || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${fileRecord.original_name}"`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
};
