import type { APIRoute } from 'astro';
import { generateId, getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin'])) return forbiddenResponse();

  let body: {
    action: 'create' | 'update' | 'delete';
    id?: string;
    title?: string;
    body?: string;
    audience?: 'all' | 'participants' | 'judges' | 'admins';
    priority?: 'normal' | 'important' | 'urgent';
    is_pinned?: boolean;
    is_published?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  const db = getStore();
  const now = new Date().toISOString();

  if (body.action === 'create') {
    if (!body.title?.trim() || !body.body?.trim()) {
      return jsonResponse({ error: 'Title and message body are required.' }, 400);
    }
    const ann = {
      id: generateId('ann'),
      title: body.title.trim(),
      body: body.body.trim(),
      audience: body.audience ?? 'all',
      priority: body.priority ?? 'normal',
      is_pinned: Boolean(body.is_pinned),
      is_published: body.is_published !== false,
      created_by: user.id,
      created_at: now,
      updated_at: now,
    };
    db.announcements.unshift(ann);
    logAudit(db, user, 'ANNOUNCEMENT_CREATED', 'announcements', ann.id, { title: ann.title });
    persistStore(db);
    return jsonResponse({ ok: true, announcement: ann }, 201);
  }

  if (body.action === 'update' && body.id) {
    const ann = db.announcements.find((a) => a.id === body.id);
    if (!ann) return jsonResponse({ error: 'Announcement not found.' }, 404);
    if (body.title?.trim()) ann.title = body.title.trim();
    if (body.body?.trim()) ann.body = body.body.trim();
    if (body.audience) ann.audience = body.audience;
    if (body.priority) ann.priority = body.priority;
    if (body.is_pinned !== undefined) ann.is_pinned = body.is_pinned;
    if (body.is_published !== undefined) ann.is_published = body.is_published;
    ann.updated_at = now;
    logAudit(db, user, 'ANNOUNCEMENT_UPDATED', 'announcements', ann.id, {});
    persistStore(db);
    return jsonResponse({ ok: true, announcement: ann });
  }

  if (body.action === 'delete' && body.id) {
    db.announcements = db.announcements.filter((a) => a.id !== body.id);
    logAudit(db, user, 'ANNOUNCEMENT_DELETED', 'announcements', body.id, {});
    persistStore(db);
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: 'Invalid announcement action.' }, 400);
};
