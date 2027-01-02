import type { APIRoute } from 'astro';
import QRCode from 'qrcode';
import {
  extractTeamSequence,
  formatTeamId,
  generateId,
  getNextTeamSequence,
  getStore,
  logAudit,
  persistStore,
} from '@/lib/store';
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
  const leaderEmail = data.email.trim().toLowerCase();
  const leaderDept = data.leader_department.trim();
  const leaderYear = data.leader_year.trim();
  const teamName = data.team_name.trim();
  const extraMembers = data.members ?? [];
  const totalCount = 1 + extraMembers.length;
  const upiTxId = data.upi_transaction_id.trim();

  // Check duplicate emails inside team
  const seenEmails = new Set<string>([leaderEmail]);
  for (const m of extraMembers) {
    const mEmail = m.email.trim().toLowerCase();
    if (seenEmails.has(mEmail)) {
      return jsonResponse({ error: `Duplicate email inside team: ${m.email}` }, 400);
    }
    seenEmails.add(mEmail);
  }

  // Check duplicate team name or UPI Transaction ID in local store
  if (db.teams.some((t) => t.name.toLowerCase() === teamName.toLowerCase())) {
    return jsonResponse({ error: `Team name "${teamName}" is already registered.` }, 409);
  }
  if (db.registrations.some((r) => r.upi_transaction_id?.toLowerCase() === upiTxId.toLowerCase())) {
    return jsonResponse({ error: `UPI Transaction ID "${upiTxId}" has already been used.` }, 409);
  }

  const now = new Date().toISOString();
  const internalRandomPassword = `${randomToken(18)}!Aa1`;
  const uniqueSuffix = randomToken(2).toUpperCase();
  let nextSeq = getNextTeamSequence(db);

  if (isSupabaseConfigured()) {
    const admin = getSupabaseAdminClient();
    if (admin) {
      try {
        const { data: sRegs } = await admin.from('registrations').select('registration_code');
        for (const sr of sRegs ?? []) {
          const n = extractTeamSequence(sr.registration_code);
          if (n && n >= nextSeq) nextSeq = n + 1;
        }
      } catch {
        // fallback to local sequence
      }
    }
  }

  // Canonical Team ID format: GZV-27-001-770@4
  const teamCode = formatTeamId(nextSeq, data.phone.trim(), totalCount);
  const regCode = teamCode;
  const qrToken = `GZVQR-${uniqueSuffix}-${randomToken(3).toUpperCase()}`;

  let syncedToSupabase = false;
  if (isSupabaseConfigured()) {
    const admin = getSupabaseAdminClient();
    if (admin) {
      try {
        const { data: existingTeam } = await admin
          .from('teams')
          .select('id')
          .ilike('name', teamName)
          .maybeSingle();
        if (existingTeam) {
          return jsonResponse({ error: `Team name "${teamName}" is already registered.` }, 409);
        }

        // Find or create leader profile in Supabase
        let supaUserId: string | null = null;
        const { data: existingProfile } = await admin
          .from('profiles')
          .select('id')
          .eq('email', leaderEmail)
          .maybeSingle();

        if (existingProfile?.id) {
          supaUserId = existingProfile.id;
        } else {
          const { data: authCreated } = await admin.auth.admin.createUser({
            email: leaderEmail,
            password: internalRandomPassword,
            email_confirm: true,
            user_metadata: { full_name: data.full_name.trim() },
          });
          if (authCreated?.user?.id) {
            supaUserId = authCreated.user.id;
            await admin.from('profiles').upsert({
              id: supaUserId,
              full_name: data.full_name.trim(),
              email: leaderEmail,
              phone: data.phone.trim(),
              college: data.college.trim(),
              department: leaderDept,
              year_of_study: leaderYear,
              student_id: `${teamCode}-L1`,
              is_verified: true,
              is_active: true,
            });
          }
        }

        if (supaUserId) {
          const { data: tRow } = await admin
            .from('teams')
            .insert({
              team_code: teamCode,
              name: teamName,
              leader_id: supaUserId,
              college: data.college.trim(),
              department: leaderDept,
              tagline: `Year ${leaderYear} · UPI: ${upiTxId}`,
            })
            .select('id')
            .single();

          if (tRow?.id) {
            const memberRows = [
              {
                team_id: tRow.id,
                user_id: supaUserId,
                full_name: data.full_name.trim(),
                email: leaderEmail,
                phone: data.phone.trim(),
                college: data.college.trim(),
                department: leaderDept,
                year_of_study: leaderYear,
                student_id: `${teamCode}-P1`,
                is_leader: true,
                confirmed: true,
              },
              ...extraMembers.map((m, idx) => ({
                team_id: tRow.id,
                user_id: null,
                full_name: m.full_name.trim(),
                email: m.email.trim().toLowerCase(),
                phone: m.phone.trim(),
                college: data.college.trim(),
                department: m.department.trim(),
                year_of_study: m.year_of_study.trim(),
                student_id: `${teamCode}-P${idx + 2}`,
                is_leader: false,
                confirmed: true,
              })),
            ];
            await admin.from('team_members').insert(memberRows);

            const { data: rRow } = await admin
              .from('registrations')
              .insert({
                registration_code: regCode,
                team_id: tRow.id,
                submitted_by: supaUserId,
                status: 'pending',
                reviewer_notes: `UPI Transaction ID: ${upiTxId} | Amount: ₹300 | Payment: Pending`,
              })
              .select('id')
              .single();

            if (rRow?.id) {
              await admin.from('check_ins').insert({
                registration_id: rRow.id,
                team_id: tRow.id,
                qr_token: qrToken,
                status: 'pending',
                venue: 'Main Auditorium Lobby',
              });
            }
            syncedToSupabase = true;
          }
        }
      } catch (err) {
        console.warn('[register] Supabase sync skipped:', err);
      }
    }
  }

  const localUserId = generateId('u');
  const localTeamId = generateId('team');
  const localRegId = generateId('reg');

  const profile = {
    id: localUserId,
    full_name: data.full_name.trim(),
    email: leaderEmail,
    password_hash: hashPassword(internalRandomPassword),
    phone: data.phone.trim(),
    college: data.college.trim(),
    department: leaderDept,
    degree: 'UG/PG',
    year_of_study: leaderYear,
    student_id: `${teamCode}-L1`,
    roles: ['participant'] as const,
    is_verified: true,
    is_active: true,
    created_at: now,
    updated_at: now,
  };
  db.profiles.push({ ...profile, roles: ['participant'] });

  db.teams.push({
    id: localTeamId,
    team_code: teamCode,
    name: teamName,
    leader_id: localUserId,
    college: data.college.trim(),
    department: leaderDept,
    tagline: `Year ${leaderYear}`,
    is_locked: false,
    created_at: now,
    updated_at: now,
  });

  // Leader
  db.team_members.push({
    id: generateId('tm'),
    team_id: localTeamId,
    user_id: localUserId,
    full_name: data.full_name.trim(),
    email: leaderEmail,
    phone: data.phone.trim(),
    college: data.college.trim(),
    department: leaderDept,
    degree: 'UG/PG',
    year_of_study: leaderYear,
    student_id: `${teamCode}-P1`,
    is_leader: true,
    confirmed: true,
    created_at: now,
    updated_at: now,
  });

  // Participants 2, 3, and optional 4
  extraMembers.forEach((m, idx) => {
    db.team_members.push({
      id: generateId('tm'),
      team_id: localTeamId,
      user_id: null,
      full_name: m.full_name.trim(),
      email: m.email.trim().toLowerCase(),
      phone: m.phone.trim(),
      college: data.college.trim(),
      department: m.department.trim(),
      degree: 'UG/PG',
      year_of_study: m.year_of_study.trim(),
      student_id: `${teamCode}-P${idx + 2}`,
      is_leader: false,
      confirmed: true,
      created_at: now,
      updated_at: now,
    });
  });

  db.registrations.push({
    id: localRegId,
    registration_code: regCode,
    team_id: localTeamId,
    submitted_by: localUserId,
    status: 'pending',
    payment_amount: 300,
    upi_transaction_id: upiTxId,
    payment_verified: false,
    email_sent: false,
    email_sent_at: null,
    reviewer_notes: `UPI Transaction ID: ${upiTxId} | Amount: ₹300`,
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
      roles: ['participant'],
      college: profile.college,
      department: profile.department,
      is_verified: true,
    },
    'TEAM_REGISTRATION',
    'registrations',
    localRegId,
    { team: teamName, code: regCode, members: totalCount, upi: upiTxId, amount: 300 },
  );
  persistStore(db);

  let qrDataUrl: string | null = null;
  try {
    qrDataUrl = await QRCode.toDataURL(createQrPayload(qrToken), {
      width: 240,
      margin: 1,
      color: { dark: '#060B14', light: '#FFFFFF' },
    });
  } catch {
    qrDataUrl = null;
  }

  return jsonResponse(
    {
      ok: true,
      synced_to_supabase: syncedToSupabase,
      registration_code: regCode,
      team_code: teamCode,
      team_name: teamName,
      college: data.college.trim(),
      department: data.department.trim(),
      year_of_study: data.year_of_study,
      leader_name: profile.full_name,
      leader_email: profile.email,
      members_count: totalCount,
      upi_transaction_id: upiTxId,
      payment_amount: 300,
      qr_token: qrToken,
      qrDataUrl,
    },
    201,
  );
};
