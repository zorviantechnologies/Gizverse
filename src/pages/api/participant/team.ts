import type { APIRoute } from 'astro';
import { generateCode, generateId, getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import { formatZodError, teamCreateSchema, teamMemberSchema } from '@/lib/validation';
import { randomToken } from '@/lib/security';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();

  let body: { action: string; [key: string]: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
  }

  const db = getStore();
  const settings = db.event_settings;
  const now = new Date().toISOString();

  if (body.action === 'create_team') {
    if (!settings.registrations_open) {
      return jsonResponse({ error: 'Registration is currently closed.' }, 403);
    }
    const existing = db.teams.find((t) => t.leader_id === user.id) ??
      db.teams.find((t) =>
        db.team_members.some(
          (m) => m.team_id === t.id && (m.user_id === user.id || m.email.toLowerCase() === user.email.toLowerCase()),
        ),
      );
    if (existing) {
      return jsonResponse({ error: 'You already belong to a team.' }, 409);
    }
    const parsed = teamCreateSchema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: formatZodError(parsed.error) }, 400);

    if (db.teams.some((t) => t.name.toLowerCase() === parsed.data.name.toLowerCase())) {
      return jsonResponse({ error: 'A team with this name already exists.' }, 409);
    }

    const profile = db.profiles.find((p) => p.id === user.id);
    const seq = db.teams.length + 101;
    const teamId = generateId('team');
    const team = {
      id: teamId,
      team_code: `GZV-T${seq}`,
      name: parsed.data.name,
      leader_id: user.id,
      college: parsed.data.college,
      department: parsed.data.department,
      tagline: parsed.data.tagline,
      is_locked: false,
      created_at: now,
      updated_at: now,
    };
    db.teams.push(team);

    db.team_members.push({
      id: generateId('tm'),
      team_id: teamId,
      user_id: user.id,
      full_name: profile?.full_name ?? user.full_name,
      email: user.email.toLowerCase(),
      phone: profile?.phone ?? '',
      college: profile?.college ?? parsed.data.college,
      department: profile?.department ?? parsed.data.department,
      year_of_study: profile?.year_of_study ?? '3rd Year',
      student_id: profile?.student_id ?? 'PENDING',
      is_leader: true,
      confirmed: true,
      created_at: now,
      updated_at: now,
    });

    const regId = generateId('reg');
    const reg = {
      id: regId,
      registration_code: generateCode('GZV26', db.registrations.length + 1),
      team_id: teamId,
      submitted_by: user.id,
      status: 'pending' as const,
      reviewer_notes: '',
      reviewed_by: null,
      reviewed_at: null,
      created_at: now,
      updated_at: now,
    };
    db.registrations.push(reg);

    db.check_ins.push({
      id: generateId('chk'),
      registration_id: regId,
      team_id: teamId,
      member_id: null,
      qr_token: `GZVQR-T${seq}-${randomToken(2).toUpperCase()}`,
      status: 'pending',
      venue: 'Main Auditorium Lobby',
      checked_in_at: null,
      verified_by: null,
      notes: '',
      created_at: now,
      updated_at: now,
    });

    logAudit(db, user, 'TEAM_CREATED', 'teams', teamId, { name: team.name, reg: reg.registration_code });
    persistStore(db);
    return jsonResponse({ ok: true, team, registration: reg }, 201);
  }

  // Operations on existing team
  const team = db.teams.find((t) => t.leader_id === user.id);
  if (!team) {
    return forbiddenResponse('Only a designated Team Leader can modify team details.');
  }
  if (team.is_locked || !settings.registrations_open) {
    return jsonResponse({ error: 'Team roster is locked after registration closure.' }, 403);
  }

  if (body.action === 'update_team') {
    const parsed = teamCreateSchema.safeParse(body);
    if (!parsed.success) return jsonResponse({ error: formatZodError(parsed.error) }, 400);
    team.name = parsed.data.name;
    team.college = parsed.data.college;
    team.department = parsed.data.department;
    team.tagline = parsed.data.tagline;
    team.updated_at = now;
    logAudit(db, user, 'TEAM_UPDATED', 'teams', team.id, { name: team.name });
    persistStore(db);
    return jsonResponse({ ok: true, team });
  }

  if (body.action === 'add_member') {
    const current = db.team_members.filter((m) => m.team_id === team.id);
    if (current.length >= settings.max_team_size) {
      return jsonResponse({ error: `Maximum team size of ${settings.max_team_size} reached.` }, 400);
    }
    const parsed = teamMemberSchema.safeParse(body.member);
    if (!parsed.success) return jsonResponse({ error: formatZodError(parsed.error) }, 400);

    const emailLower = parsed.data.email.toLowerCase();
    // Prevent duplicate team memberships globally
    const dupGlobal = db.team_members.find((m) => m.email.toLowerCase() === emailLower);
    if (dupGlobal) {
      return jsonResponse({ error: 'This email is already registered in a team.' }, 409);
    }
    const dupId = current.find((m) => m.student_id.toLowerCase() === parsed.data.student_id.toLowerCase());
    if (dupId) {
      return jsonResponse({ error: 'Duplicate student ID in this team.' }, 409);
    }

    const member = {
      id: generateId('tm'),
      team_id: team.id,
      user_id: db.profiles.find((p) => p.email.toLowerCase() === emailLower)?.id ?? null,
      full_name: parsed.data.full_name,
      email: emailLower,
      phone: parsed.data.phone,
      college: parsed.data.college,
      department: parsed.data.department,
      year_of_study: parsed.data.year_of_study,
      student_id: parsed.data.student_id,
      is_leader: false,
      confirmed: !settings.require_member_confirmation,
      created_at: now,
      updated_at: now,
    };
    db.team_members.push(member);
    logAudit(db, user, 'MEMBER_ADDED', 'team_members', member.id, { team: team.name, email: member.email });
    persistStore(db);
    return jsonResponse({ ok: true, member }, 201);
  }

  if (body.action === 'remove_member') {
    const memberId = String(body.member_id ?? '');
    const member = db.team_members.find((m) => m.id === memberId && m.team_id === team.id);
    if (!member) return jsonResponse({ error: 'Member not found.' }, 404);
    if (member.is_leader) return jsonResponse({ error: 'Team leader cannot be removed.' }, 400);
    db.team_members = db.team_members.filter((m) => m.id !== memberId);
    logAudit(db, user, 'MEMBER_REMOVED', 'team_members', memberId, { team: team.name });
    persistStore(db);
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: 'Unsupported action.' }, 400);
};
