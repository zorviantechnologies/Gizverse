import type { APIRoute } from 'astro';
import { generateId, getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import { hashPassword } from '@/lib/security';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin'])) return forbiddenResponse();

  let body: {
    action: 'create' | 'update' | 'delete';
    judge_id?: string;
    full_name?: string;
    email?: string;
    organization?: string;
    designation?: string;
    expertise?: string[];
    assigned_category_ids?: string[];
    is_active?: boolean;
    password?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  const db = getStore();
  const now = new Date().toISOString();

  if (body.action === 'create') {
    if (!body.full_name?.trim() || !body.email?.trim()) {
      return jsonResponse({ error: 'Name and email are required.' }, 400);
    }
    const email = body.email.trim().toLowerCase();
    if (db.judges.some((j) => j.email.toLowerCase() === email)) {
      return jsonResponse({ error: 'Judge with this email already exists.' }, 409);
    }
    let userId: string | null = db.profiles.find((p) => p.email.toLowerCase() === email)?.id ?? null;
    if (!userId) {
      userId = generateId('u');
      db.profiles.push({
        id: userId,
        full_name: body.full_name.trim(),
        email,
        password_hash: hashPassword(body.password || 'Password@2026'),
        phone: '',
        college: String(body.organization ?? ''),
        department: String(body.designation ?? 'Judge'),
        year_of_study: 'Industry',
        student_id: `JDG-${String(db.judges.length + 1).padStart(3, '0')}`,
        roles: ['judge'],
        is_verified: true,
        is_active: true,
        created_at: now,
        updated_at: now,
      });
    }
    const judge = {
      id: generateId('jdg'),
      judge_code: `JDG-${String(db.judges.length + 1).padStart(3, '0')}`,
      user_id: userId,
      full_name: body.full_name.trim(),
      email,
      organization: String(body.organization ?? '').trim(),
      designation: String(body.designation ?? '').trim(),
      expertise: Array.isArray(body.expertise) ? body.expertise : [],
      assigned_category_ids: Array.isArray(body.assigned_category_ids) ? body.assigned_category_ids : [],
      is_active: true,
      created_at: now,
      updated_at: now,
    };
    db.judges.push(judge);
    logAudit(db, user, 'JUDGE_CREATED', 'judges', judge.id, { email });
    persistStore(db);
    return jsonResponse({ ok: true, judge }, 201);
  }

  if (body.action === 'update' && body.judge_id) {
    const judge = db.judges.find((j) => j.id === body.judge_id);
    if (!judge) return jsonResponse({ error: 'Judge not found.' }, 404);
    if (body.full_name?.trim()) judge.full_name = body.full_name.trim();
    if (body.organization !== undefined) judge.organization = body.organization.trim();
    if (body.designation !== undefined) judge.designation = body.designation.trim();
    if (Array.isArray(body.expertise)) judge.expertise = body.expertise;
    if (Array.isArray(body.assigned_category_ids)) judge.assigned_category_ids = body.assigned_category_ids;
    if (body.is_active !== undefined) judge.is_active = body.is_active;
    judge.updated_at = now;
    logAudit(db, user, 'JUDGE_UPDATED', 'judges', judge.id, {});
    persistStore(db);
    return jsonResponse({ ok: true, judge });
  }

  if (body.action === 'delete' && body.judge_id) {
    db.judges = db.judges.filter((j) => j.id !== body.judge_id);
    db.judge_assignments = db.judge_assignments.filter((a) => a.judge_id !== body.judge_id);
    logAudit(db, user, 'JUDGE_DELETED', 'judges', body.judge_id, {});
    persistStore(db);
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: 'Invalid judge action.' }, 400);
};
