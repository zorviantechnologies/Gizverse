import type { APIRoute } from 'astro';
import QRCode from 'qrcode';
import { generateCode, generateId, getStore, logAudit, persistStore } from '@/lib/store';
import { checkRateLimit, createQrPayload, hashIp, hashPassword, randomToken } from '@/lib/security';
import { jsonResponse } from '@/lib/auth';
import { formatZodError, registerSchema } from '@/lib/validation';
import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseAdminClient } from '@/lib/supabase';

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const ipKey = `reg:${hashIp(clientAddress || 'local')}`;
  if (!checkRateLimit(ipKey, 25, 60_000)) {
    return jsonResponse({ error: 'Too many registration attempts. Please try again shortly.' }, 429);
  }

  const db = getStore();
  if (!db.event_settings.registrations_open) {
    return jsonResponse({ error: 'Registrations are currently closed.' }, 403);
  }
  const deadline = new Date(db.event_settings.registration_deadline).getTime();
  if (Number.isFinite(deadline) && Date.now() > deadline) {
    return jsonResponse({ error: 'Registration deadline has passed.' }, 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ error: formatZodError(parsed.error) }, 400);
  }

  const data = parsed.data;
  const isSolo = data.participation_type === 'solo';
  const leaderEmail = data.email.toLowerCase();
  const extraMembers = isSolo ? [] : (data.members ?? []);
  const totalCount = 1 + extraMembers.length;

  if (!isSolo) {
    if (!data.team_name?.trim() || data.team_name.trim().length < 2) {
      return jsonResponse({ error: 'Team name is required for Team registration.' }, 400);
    }
    if (totalCount < 2 || totalCount > 5) {
      return jsonResponse({ error: 'Team size must be between 2 and 5 members (including team leader).' }, 400);
    }
  }

  // Validate duplicate emails/roll numbers inside the payload
  const seenEmails = new Set<string>([leaderEmail]);
  const seenIds = new Set<string>([data.student_id.toLowerCase()]);
  for (const m of extraMembers) {
    const mEmail = m.email.toLowerCase();
    const mId = m.student_id.toLowerCase();
    if (seenEmails.has(mEmail)) {
      return jsonResponse({ error: `Duplicate email inside team: ${m.email}` }, 400);
    }
    if (seenIds.has(mId)) {
      return jsonResponse({ error: `Duplicate roll/register number inside team: ${m.student_id}` }, 400);
    }
    seenEmails.add(mEmail);
    seenIds.add(mId);
  }

  const teamName = isSolo ? `${data.full_name} (Solo)` : data.team_name.trim();

  // Resolve problem statement label (dropdown or custom text)
  let selectedProblemLabel = data.custom_problem?.trim() || '';
  let resolvedProblemId = '';
  if (data.problem_statement_id) {
    const prob = db.problem_statements.find((p) => p.id === data.problem_statement_id);
    if (prob) {
      resolvedProblemId = prob.id;
      selectedProblemLabel = selectedProblemLabel || `${prob.problem_code} — ${prob.title}`;
    }
  }

  const now = new Date().toISOString();
  const internalRandomPassword = `${randomToken(18)}!Aa1`;
  const uniqueSuffix = randomToken(2).toUpperCase();
  let teamCode = `GZV-T${db.teams.length + 101}-${uniqueSuffix}`;
  let regCode = `GZV27-${String(db.registrations.length + 1).padStart(4, '0')}-${uniqueSuffix}`;
  const qrToken = `GZVQR-${uniqueSuffix}-${randomToken(3).toUpperCase()}`;

  // 1) PRIMARY WRITE: Live Supabase PostgreSQL when configured
  let syncedToSupabase = false;
  let supaUserId: string | null = null;
  let supaTeamId: string | null = null;
  let supaRegId: string | null = null;

  if (isSupabaseConfigured()) {
    const admin = getSupabaseAdminClient();
    if (!admin) {
      return jsonResponse(
        { error: 'Supabase service key is missing on the server. Check SUPABASE_SERVICE_ROLE_KEY in .env.' },
        500,
      );
    }

    try {
      // Check duplicates directly against live Supabase DB
      const { data: existingTeam } = await admin
        .from('teams')
        .select('id')
        .ilike('name', teamName)
        .maybeSingle();
      if (existingTeam) {
        return jsonResponse({ error: `Team name "${teamName}" is already registered.` }, 409);
      }

      const { data: existingMember } = await admin
        .from('team_members')
        .select('email')
        .in('email', Array.from(seenEmails))
        .limit(1);
      if (existingMember && existingMember.length > 0) {
        return jsonResponse(
          { error: `Email already registered in another team: ${existingMember[0].email}` },
          409,
        );
      }

      // Compute clean sequential codes from live Supabase count
      const { count: supaRegCount } = await admin
        .from('registrations')
        .select('id', { count: 'exact', head: true });
      const seqNum = (supaRegCount ?? 0) + 1;
      regCode = generateCode('GZV27', seqNum);
      teamCode = `GZV-T${100 + seqNum}`;

      // Create internal auth UUID (unshared random password) to satisfy profiles FK cleanly
      const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
        email: leaderEmail,
        password: internalRandomPassword,
        email_confirm: true,
        user_metadata: {
          full_name: data.full_name,
          degree: data.degree,
          department: data.department,
          student_id: data.student_id,
          participation_type: data.participation_type,
        },
      });
      if (authErr || !createdAuth?.user?.id) {
        const msg = authErr?.message || 'Unable to register participant record in Supabase.';
        const status = /already/i.test(msg) ? 409 : 500;
        return jsonResponse({ error: msg }, status);
      }
      supaUserId = createdAuth.user.id;

      const { error: profErr } = await admin.from('profiles').upsert({
        id: supaUserId,
        full_name: data.full_name,
        email: leaderEmail,
        phone: data.phone,
        college: data.college,
        department: `${data.degree} - ${data.department}`,
        year_of_study: data.year_of_study,
        student_id: data.student_id,
        is_verified: true,
        is_active: true,
      });
      if (profErr) throw new Error(`Profile save failed: ${profErr.message}`);

      const { data: supaTeam, error: teamErr } = await admin
        .from('teams')
        .insert({
          team_code: teamCode,
          name: teamName,
          leader_id: supaUserId,
          college: data.college,
          department: `${data.degree} - ${data.department}`,
          tagline: selectedProblemLabel
            ? `${isSolo ? 'Solo' : `Team (${totalCount})`} | ${selectedProblemLabel}`
            : isSolo
              ? 'Solo Participant'
              : `Team (${totalCount})`,
        })
        .select('id')
        .single();
      if (teamErr || !supaTeam?.id) {
        throw new Error(`Team save failed: ${teamErr?.message ?? 'no id returned'}`);
      }
      supaTeamId = supaTeam.id;

      const memberRows = [
        {
          team_id: supaTeamId,
          user_id: supaUserId,
          full_name: data.full_name,
          email: leaderEmail,
          phone: data.phone,
          college: data.college,
          department: `${data.degree} - ${data.department}`,
          year_of_study: data.year_of_study,
          student_id: data.student_id,
          is_leader: true,
          confirmed: true,
        },
        ...extraMembers.map((m) => ({
          team_id: supaTeamId,
          user_id: null,
          full_name: m.full_name,
          email: m.email.toLowerCase(),
          phone: m.phone,
          college: m.college?.trim() || data.college,
          department: `${m.degree?.trim() || data.degree} - ${m.department?.trim() || data.department}`,
          year_of_study: m.year_of_study?.trim() || data.year_of_study,
          student_id: m.student_id,
          is_leader: false,
          confirmed: true,
        })),
      ];
      const { error: memErr } = await admin.from('team_members').insert(memberRows);
      if (memErr) throw new Error(`Team members save failed: ${memErr.message}`);

      const { data: supaReg, error: regErr } = await admin
        .from('registrations')
        .insert({
          registration_code: regCode,
          team_id: supaTeamId,
          submitted_by: supaUserId,
          status: 'pending',
          reviewer_notes: selectedProblemLabel ? `Problem: ${selectedProblemLabel}` : '',
        })
        .select('id')
        .single();
      if (regErr || !supaReg?.id) {
        throw new Error(`Registration save failed: ${regErr?.message ?? 'no id returned'}`);
      }
      supaRegId = supaReg.id;

      const { error: chkErr } = await admin.from('check_ins').insert({
        registration_id: supaRegId,
        team_id: supaTeamId,
        qr_token: qrToken,
        status: 'pending',
        venue: 'Main Auditorium Lobby',
      });
      if (chkErr) throw new Error(`Check-in pass save failed: ${chkErr.message}`);

      await admin.from('audit_logs').insert({
        actor_id: supaUserId,
        actor_email: leaderEmail,
        action: isSolo ? 'SOLO_REGISTRATION' : 'TEAM_REGISTRATION',
        entity_type: 'registrations',
        entity_id: supaRegId,
        metadata: {
          team: teamName,
          code: regCode,
          members: totalCount,
          degree: data.degree,
          problem: selectedProblemLabel,
        },
      });

      syncedToSupabase = true;
    } catch (err) {
      // Roll back partial Supabase records cleanly so no orphan data remains
      if (supaTeamId) await admin.from('teams').delete().eq('id', supaTeamId);
      if (supaUserId) await admin.auth.admin.deleteUser(supaUserId);
      const message = err instanceof Error ? err.message : 'Database save failed.';
      console.error('[gizverse-register] Supabase write failed & rolled back:', message);
      return jsonResponse({ error: `Failed to save registration to Supabase: ${message}` }, 500);
    }
  } else {
    // Local-only duplicate checks when Supabase is not configured
    if (db.team_members.some((m) => seenEmails.has(m.email.toLowerCase()))) {
      return jsonResponse({ error: 'One or more email addresses are already registered.' }, 409);
    }
    if (db.teams.some((t) => t.name.toLowerCase() === teamName.toLowerCase())) {
      return jsonResponse({ error: `Team name "${teamName}" is already registered.` }, 409);
    }
  }

  // 2) Keep local mirror in sync using matching IDs/codes
  const localUserId = supaUserId ?? generateId('u');
  const localTeamId = supaTeamId ?? generateId('team');
  const localRegId = supaRegId ?? generateId('reg');

  const profile = {
    id: localUserId,
    full_name: data.full_name,
    email: leaderEmail,
    password_hash: hashPassword(internalRandomPassword),
    phone: data.phone,
    college: data.college,
    department: data.department,
    degree: data.degree,
    year_of_study: data.year_of_study,
    student_id: data.student_id,
    roles: ['participant' as const],
    is_verified: true,
    is_active: true,
    created_at: now,
    updated_at: now,
  };
  db.profiles.push(profile);

  db.teams.push({
    id: localTeamId,
    team_code: teamCode,
    name: teamName,
    leader_id: localUserId,
    college: data.college,
    department: data.department,
    tagline: isSolo ? 'Solo Participant' : `Team of ${totalCount}`,
    participation_type: data.participation_type,
    custom_problem: selectedProblemLabel,
    is_locked: false,
    created_at: now,
    updated_at: now,
  });

  db.team_members.push({
    id: generateId('tm'),
    team_id: localTeamId,
    user_id: localUserId,
    full_name: data.full_name,
    email: leaderEmail,
    phone: data.phone,
    college: data.college,
    department: data.department,
    degree: data.degree,
    year_of_study: data.year_of_study,
    student_id: data.student_id,
    is_leader: true,
    confirmed: true,
    created_at: now,
    updated_at: now,
  });

  for (const m of extraMembers) {
    db.team_members.push({
      id: generateId('tm'),
      team_id: localTeamId,
      user_id: null,
      full_name: m.full_name,
      email: m.email.toLowerCase(),
      phone: m.phone,
      college: m.college?.trim() || data.college,
      department: m.department?.trim() || data.department,
      degree: m.degree?.trim() || data.degree,
      year_of_study: m.year_of_study?.trim() || data.year_of_study,
      student_id: m.student_id,
      is_leader: false,
      confirmed: true,
      created_at: now,
      updated_at: now,
    });
  }

  if (resolvedProblemId) {
    db.team_problem_selections.push({
      id: generateId('sel'),
      team_id: localTeamId,
      problem_statement_id: resolvedProblemId,
      selected_by: localUserId,
      is_active: true,
      selected_at: now,
      updated_at: now,
    });
  }

  db.registrations.push({
    id: localRegId,
    registration_code: regCode,
    team_id: localTeamId,
    submitted_by: localUserId,
    status: 'pending',
    reviewer_notes: selectedProblemLabel ? `Problem: ${selectedProblemLabel}` : '',
    reviewed_by: null,
    reviewed_at: null,
    created_at: now,
    updated_at: now,
  });

  db.check_ins.push({
    id: generateId('chk'),
    registration_id: localRegId,
    team_id: localTeamId,
    member_id: null,
    qr_token: qrToken,
    status: 'pending',
    venue: 'Main Auditorium Lobby',
    checked_in_at: null,
    verified_by: null,
    notes: '',
    created_at: now,
    updated_at: now,
  });

  logAudit(
    db,
    {
      id: localUserId,
      full_name: profile.full_name,
      email: profile.email,
      roles: profile.roles,
      college: profile.college,
      department: profile.department,
      is_verified: true,
    },
    isSolo ? 'SOLO_REGISTRATION' : 'TEAM_REGISTRATION',
    'registrations',
    localRegId,
    { team: teamName, code: regCode, members: totalCount, supabase: syncedToSupabase },
  );
  persistStore(db);

  let qrDataUrl: string | null = null;
  try {
    qrDataUrl = await QRCode.toDataURL(createQrPayload(qrToken), {
      width: 240,
      margin: 1,
      color: { dark: '#08090E', light: '#F1F5F9' },
    });
  } catch {
    qrDataUrl = null;
  }

  return jsonResponse(
    {
      ok: true,
      synced_to_supabase: syncedToSupabase,
      participation_type: data.participation_type,
      registration_code: regCode,
      team_code: teamCode,
      team_name: teamName,
      leader_name: profile.full_name,
      leader_email: profile.email,
      degree: data.degree,
      department: data.department,
      student_id: data.student_id,
      members_count: totalCount,
      selected_problem: selectedProblemLabel || null,
      qr_token: qrToken,
      qrDataUrl,
    },
    201,
  );
};
