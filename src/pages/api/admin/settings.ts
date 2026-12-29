import type { APIRoute } from 'astro';
import { generateId, getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import type { ContactStatus, DifficultyLevel, TimelineRound, TimelineStatus, UserRole } from '@/lib/types';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin'])) return forbiddenResponse();

  let body: { action: string; [key: string]: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  const db = getStore();
  const now = new Date().toISOString();

  if (body.action === 'update_settings') {
    const patch = (body.settings ?? {}) as Record<string, unknown>;
    const allowedStringKeys = [
      'event_title', 'event_tagline', 'hero_subheading', 'hero_description',
      'college_name', 'department_name', 'association_name', 'college_logo_url',
      'registration_deadline', 'hackathon_start_date', 'hackathon_end_date', 'timezone', 'prize_pool_label',
      'tie_breaker_policy',
    ];
    for (const k of allowedStringKeys) {
      if (typeof patch[k] === 'string') {
        (db.event_settings as unknown as Record<string, unknown>)[k] = patch[k];
      }
    }
    if (typeof patch.hackathon_duration_hours === 'number') {
      db.event_settings.hackathon_duration_hours = Math.max(1, Math.min(72, patch.hackathon_duration_hours));
    }
    const allowedBoolKeys = [
      'allow_problem_change', 'require_member_confirmation', 'show_splash_screen',
      'registrations_open', 'submissions_open', 'check_in_open',
    ];
    for (const k of allowedBoolKeys) {
      if (typeof patch[k] === 'boolean') {
        (db.event_settings as unknown as Record<string, unknown>)[k] = patch[k];
      }
    }
    if (typeof patch.min_team_size === 'number') db.event_settings.min_team_size = Math.max(1, Math.min(10, patch.min_team_size));
    if (typeof patch.max_team_size === 'number') db.event_settings.max_team_size = Math.max(db.event_settings.min_team_size, Math.min(12, patch.max_team_size));
    if (Array.isArray(patch.rules)) db.event_settings.rules = patch.rules.map(String).filter(Boolean);
    if (patch.eligibility && typeof patch.eligibility === 'object') {
      db.event_settings.eligibility = { ...db.event_settings.eligibility, ...(patch.eligibility as Record<string, string>) };
    }
    db.event_settings.updated_at = now;
    logAudit(db, user, 'EVENT_SETTINGS_UPDATED', 'event_settings', 'default', {});
    persistStore(db);
    return jsonResponse({ ok: true, settings: db.event_settings });
  }

  if (body.action === 'upsert_problem') {
    const p = body.problem as Record<string, unknown>;
    if (!p?.title || !p?.category_id) return jsonResponse({ error: 'Title and category required.' }, 400);
    const existing = p.id ? db.problem_statements.find((x) => x.id === p.id) : undefined;
    if (existing) {
      existing.title = String(p.title);
      existing.short_description = String(p.short_description ?? existing.short_description);
      existing.category_id = String(p.category_id);
      existing.difficulty = (p.difficulty as DifficultyLevel) ?? existing.difficulty;
      existing.is_available = p.is_available !== false;
      existing.updated_at = now;
    } else {
      db.problem_statements.push({
        id: generateId('ps'),
        problem_code: String(p.problem_code || `GZ-NEW-${db.problem_statements.length + 1}`),
        category_id: String(p.category_id),
        title: String(p.title),
        short_description: String(p.short_description ?? ''),
        background: String(p.background ?? p.short_description ?? ''),
        problem_description: String(p.problem_description ?? p.short_description ?? ''),
        existing_challenges: [],
        expected_solution: String(p.expected_solution ?? 'Working prototype demonstrating measurable impact.'),
        deliverables: ['Working demo', 'Source repository', 'Presentation deck'],
        technical_requirements: ['Clean architecture', 'Clear README'],
        evaluation_criteria: ['Innovation', 'Implementation', 'Feasibility'],
        reference_resources: [],
        technologies: Array.isArray(p.technologies) ? (p.technologies as string[]) : ['TypeScript'],
        difficulty: (p.difficulty as DifficultyLevel) ?? 'Intermediate',
        is_available: true,
        max_teams: null,
        submission_deadline: db.event_settings.registration_deadline,
        created_at: now,
        updated_at: now,
      });
    }
    logAudit(db, user, 'PROBLEM_UPSERTED', 'problem_statements', String(p.id ?? 'new'), { title: p.title });
    persistStore(db);
    return jsonResponse({ ok: true, problems: db.problem_statements });
  }

  if (body.action === 'delete_problem' && typeof body.id === 'string') {
    db.problem_statements = db.problem_statements.filter((p) => p.id !== body.id);
    logAudit(db, user, 'PROBLEM_DELETED', 'problem_statements', body.id, {});
    persistStore(db);
    return jsonResponse({ ok: true });
  }

  if (body.action === 'upsert_timeline') {
    const t = body.event as Record<string, unknown>;
    if (!t?.title || !t?.event_date) return jsonResponse({ error: 'Title and date required.' }, 400);
    const validRound = (r: unknown): TimelineRound =>
      r === 'round_1_online' || r === 'round_2_offline' ? r : 'round_1_online';
    const validStatus = (s: unknown): TimelineStatus =>
      s === 'completed' || s === 'active' || s === 'upcoming' ? s : 'upcoming';

    const existing = t.id ? db.timeline_events.find((x) => x.id === t.id) : undefined;
    if (existing) {
      existing.title = String(t.title).trim();
      existing.description = String(t.description ?? existing.description);
      existing.instructions = String(t.instructions ?? existing.instructions);
      existing.event_date = String(t.event_date).trim();
      existing.event_time = String(t.event_time ?? existing.event_time).trim();
      existing.status = t.status ? validStatus(t.status) : existing.status;
      existing.round = t.round ? validRound(t.round) : existing.round;
      if (typeof t.sort_order === 'number' && Number.isFinite(t.sort_order)) {
        existing.sort_order = Math.max(1, Math.round(t.sort_order));
      }
      if (typeof t.is_visible === 'boolean') {
        existing.is_visible = t.is_visible;
      }
      if (typeof t.icon === 'string') {
        existing.icon = t.icon.trim() || existing.icon;
      }
    } else {
      db.timeline_events.push({
        id: generateId('tl'),
        round: validRound(t.round),
        title: String(t.title).trim(),
        description: String(t.description ?? ''),
        instructions: String(t.instructions ?? ''),
        event_date: String(t.event_date).trim(),
        event_time: String(t.event_time ?? 'TBD').trim(),
        status: validStatus(t.status),
        sort_order:
          typeof t.sort_order === 'number' && Number.isFinite(t.sort_order)
            ? Math.max(1, Math.round(t.sort_order))
            : db.timeline_events.reduce((m, e) => Math.max(m, e.sort_order), 0) + 1,
        is_visible: typeof t.is_visible === 'boolean' ? t.is_visible : true,
        icon: typeof t.icon === 'string' && t.icon.trim() ? t.icon.trim() : undefined,
      });
    }
    db.timeline_events.sort((a, b) => a.sort_order - b.sort_order);
    logAudit(db, user, 'TIMELINE_UPDATED', 'timeline_events', String(t.id ?? 'new'), { title: t.title });
    persistStore(db);
    return jsonResponse({ ok: true, timeline: db.timeline_events });
  }

  if (body.action === 'delete_timeline' && typeof body.id === 'string') {
    db.timeline_events = db.timeline_events.filter((e) => e.id !== body.id);
    logAudit(db, user, 'TIMELINE_DELETED', 'timeline_events', body.id, {});
    persistStore(db);
    return jsonResponse({ ok: true, timeline: db.timeline_events });
  }

  if (body.action === 'update_contact_status' && typeof body.id === 'string' && typeof body.status === 'string') {
    const msg = db.contact_messages.find((m) => m.id === body.id);
    if (!msg) return jsonResponse({ error: 'Inquiry not found.' }, 404);
    msg.status = body.status as ContactStatus;
    msg.updated_at = now;
    logAudit(db, user, 'CONTACT_STATUS_UPDATED', 'contact_messages', msg.id, { status: body.status });
    persistStore(db);
    return jsonResponse({ ok: true });
  }

  if (body.action === 'update_user_roles') {
    if (!hasAnyRole(user, ['super_admin'])) {
      return forbiddenResponse('Only Super Admins can modify user roles.');
    }
    const target = db.profiles.find((p) => p.id === body.user_id);
    if (!target || !Array.isArray(body.roles)) return jsonResponse({ error: 'Invalid user or roles.' }, 400);
    target.roles = body.roles as UserRole[];
    if (typeof body.is_active === 'boolean') target.is_active = body.is_active;
    target.updated_at = now;
    logAudit(db, user, 'USER_ROLES_UPDATED', 'profiles', target.id, { roles: target.roles });
    persistStore(db);
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: 'Unsupported settings action.' }, 400);
};
