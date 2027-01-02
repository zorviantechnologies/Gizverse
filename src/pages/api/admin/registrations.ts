import type { APIRoute } from 'astro';
import { extractTeamSequence, formatTeamId, generateId, getStore, logAudit, persistStore } from '@/lib/store';
import { hydrateStoreFromSupabase, saveStateSlice } from '@/lib/supabase-state';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import type { EmailOutboxEntry, RegistrationStatus, Team, TeamMember } from '@/lib/types';
import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseAdminClient } from '@/lib/supabase';

function buildVerificationEmails(
  registrationId: string,
  team: Team | undefined,
  regCode: string,
  members: TeamMember[],
  now: string,
): {
  entries: EmailOutboxEntry[];
  leaderEmail: EmailOutboxEntry | null;
  memberEmails: EmailOutboxEntry[];
} {
  const teamName = team?.name || 'Your Team';
  const leaderMember = members.find((m) => m.is_leader) ?? members[0];
  const rawTeamCode = team?.team_code || regCode;
  const teamIdForLeader = /^GZV-27-\d{3,}-\d{3}@\d+$/i.test(rawTeamCode)
    ? rawTeamCode
    : formatTeamId(
        extractTeamSequence(regCode) ?? extractTeamSequence(rawTeamCode) ?? 1,
        leaderMember?.phone ?? '000',
        Math.max(1, members.length),
      );
  const entries: EmailOutboxEntry[] = [];

  let leaderAssigned = false;
  members.forEach((m, idx) => {
    if (!m.email?.trim()) return;
    const isLeader = Boolean(m.is_leader) || (!leaderAssigned && !members.some((x) => x.is_leader) && idx === 0);
    if (isLeader) leaderAssigned = true;
    const subject = isLeader
      ? `GIZVERSE 2027 — Payment Verified & Team ID (${teamName})`
      : `GIZVERSE 2027 — Payment Verified (${teamName})`;
    const body = isLeader
      ? [
          `Hello ${m.full_name},`,
          '',
          `Your payment and registration for team "${teamName}" at GIZVERSE 2027 have been verified!`,
          '',
          `Team ID: ${teamIdForLeader}`,
          ...(regCode && regCode !== teamIdForLeader ? [`Registration Code: ${regCode}`] : []),
          `Total Members: ${members.length}`,
          '',
          'Please keep your Team ID safe for event check-in and schedule login.',
          '',
          'Best regards,',
          'GIZVERSE 2027 Team · PPG Institute of Technology',
        ].join('\n')
      : [
          `Hello ${m.full_name},`,
          '',
          `Your payment and registration for team "${teamName}" at GIZVERSE 2027 have been verified!`,
          '',
          `Team Name: ${teamName}`,
          '',
          'Please contact your Team Leader for any further event details.',
          '',
          'Best regards,',
          'GIZVERSE 2027 Team · PPG Institute of Technology',
        ].join('\n');

    entries.push({
      id: generateId('mail'),
      registration_id: registrationId,
      team_id: team?.id || '',
      to_email: m.email.trim(),
      to_name: m.full_name,
      role: isLeader ? 'leader' : 'member',
      includes_team_id: isLeader,
      subject,
      body,
      created_at: now,
    });
  });

  return {
    entries,
    leaderEmail: entries.find((e) => e.role === 'leader') ?? null,
    memberEmails: entries.filter((e) => e.role === 'member'),
  };
}

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin', 'registration_manager'])) {
    return forbiddenResponse('Registration manager or admin role required.');
  }

  let body: {
    action:
      | 'update_status'
      | 'bulk_status'
      | 'update_team'
      | 'verify_payment'
      | 'delete_team'
      | 'bulk_delete'
      | 'send_emails';
    registration_id?: string;
    registration_ids?: string[];
    status?: RegistrationStatus;
    payment_verified?: boolean;
    reviewer_notes?: string;
    team_name?: string;
    college?: string;
    department?: string;
    upi_transaction_id?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  const db = getStore();
  await hydrateStoreFromSupabase(db);
  const now = new Date().toISOString();
  const validStatuses: RegistrationStatus[] = ['pending', 'approved', 'rejected', 'correction_requested'];

  if (body.action === 'verify_payment' && body.registration_id) {
    const reg = db.registrations.find((r) => r.id === body.registration_id);
    const nextVerified = body.payment_verified ?? !(reg?.payment_verified ?? false);
    let supaTeam: Team | undefined;
    let supaMembers: TeamMember[] = [];
    let supaRegCode = reg?.registration_code || '';

    if (isSupabaseConfigured()) {
      const admin = getSupabaseAdminClient();
      if (admin) {
        try {
          const { data: sReg } = await admin
            .from('registrations')
            .select('team_id, registration_code, reviewer_notes')
            .eq('id', body.registration_id)
            .maybeSingle();
          const prevNotes = String(sReg?.reviewer_notes ?? reg?.reviewer_notes ?? '');
          const cleanNotes = prevNotes.replace(/\|\s*Payment:\s*(Verified|Pending)/gi, '').trim();
          const nextNotes = `${cleanNotes}${cleanNotes ? ' | ' : ''}Payment: ${nextVerified ? 'Verified' : 'Pending'}`;
          await admin
            .from('registrations')
            .update({ reviewer_notes: nextNotes, updated_at: now })
            .eq('id', body.registration_id);

          if (nextVerified && sReg?.team_id) {
            supaRegCode = sReg.registration_code || supaRegCode;
            const [{ data: tRow }, { data: mRows }] = await Promise.all([
              admin.from('teams').select('*').eq('id', sReg.team_id).maybeSingle(),
              admin.from('team_members').select('*').eq('team_id', sReg.team_id),
            ]);
            if (tRow) supaTeam = tRow as Team;
            if (mRows) supaMembers = mRows as TeamMember[];
          }
        } catch (err) {
          console.warn('[admin-registrations] Supabase verify_payment skipped:', err);
        }
      }
    }

    let emailNotifications: {
      leaderEmail: EmailOutboxEntry | null;
      memberEmails: EmailOutboxEntry[];
      totalQueued: number;
    } | null = null;

    if (reg) {
      reg.payment_verified = nextVerified;
      reg.updated_at = now;
      if (nextVerified) {
        const team = supaTeam ?? db.teams.find((t) => t.id === reg.team_id);
        const members =
          supaMembers.length > 0
            ? supaMembers
            : db.team_members.filter((m) => m.team_id === reg.team_id);
        const built = buildVerificationEmails(reg.id, team, supaRegCode || reg.registration_code, members, now);
        if (!db.email_outbox) db.email_outbox = [];
        db.email_outbox.unshift(...built.entries);
        if (db.email_outbox.length > 500) db.email_outbox = db.email_outbox.slice(0, 500);
        reg.email_sent = built.entries.length > 0;
        reg.email_sent_at = now;
        emailNotifications = {
          leaderEmail: built.leaderEmail,
          memberEmails: built.memberEmails,
          totalQueued: built.entries.length,
        };
      }
      logAudit(db, user, reg.payment_verified ? 'PAYMENT_VERIFIED' : 'PAYMENT_UNVERIFIED', 'registrations', reg.id, {
        code: reg.registration_code,
        upi: reg.upi_transaction_id ?? '',
        emailsQueued: emailNotifications?.totalQueued ?? 0,
      });
      persistStore(db);
      if (emailNotifications) await saveStateSlice('email_outbox', db.email_outbox ?? []);
    } else if (nextVerified && supaMembers.length > 0) {
      const built = buildVerificationEmails(body.registration_id, supaTeam, supaRegCode, supaMembers, now);
      if (!db.email_outbox) db.email_outbox = [];
      db.email_outbox.unshift(...built.entries);
      persistStore(db);
      await saveStateSlice('email_outbox', db.email_outbox);
      emailNotifications = {
        leaderEmail: built.leaderEmail,
        memberEmails: built.memberEmails,
        totalQueued: built.entries.length,
      };
    }

    return jsonResponse({
      ok: true,
      registration: reg ?? { id: body.registration_id, payment_verified: nextVerified },
      emailNotifications,
    });
  }

  if (body.action === 'update_status' && body.registration_id && body.status) {
    if (!validStatuses.includes(body.status)) return jsonResponse({ error: 'Invalid status.' }, 400);
    let emailNotifications: {
      leaderEmail: EmailOutboxEntry | null;
      memberEmails: EmailOutboxEntry[];
      totalQueued: number;
    } | null = null;
    let supaTeam: Team | undefined;
    let supaMembers: TeamMember[] = [];
    let supaRegCode = '';

    if (isSupabaseConfigured()) {
      const admin = getSupabaseAdminClient();
      if (admin) {
        try {
          const patch: Record<string, unknown> = { status: body.status, reviewed_at: now };
          if (body.reviewer_notes !== undefined) patch.reviewer_notes = String(body.reviewer_notes).slice(0, 600);
          const { data: sReg } = await admin
            .from('registrations')
            .update(patch)
            .eq('id', body.registration_id)
            .select('team_id, registration_code')
            .maybeSingle();

          if (body.status === 'approved' && sReg?.team_id) {
            supaRegCode = sReg.registration_code || '';
            const [{ data: tRow }, { data: mRows }] = await Promise.all([
              admin.from('teams').select('*').eq('id', sReg.team_id).maybeSingle(),
              admin.from('team_members').select('*').eq('team_id', sReg.team_id),
            ]);
            if (tRow) supaTeam = tRow as Team;
            if (mRows) supaMembers = mRows as TeamMember[];
          }
        } catch (err) {
          console.warn('[admin-registrations] Supabase update_status skipped:', err);
        }
      }
    }

    const reg = db.registrations.find((r) => r.id === body.registration_id);
    if (reg) {
      reg.status = body.status;
      if (body.reviewer_notes !== undefined) reg.reviewer_notes = String(body.reviewer_notes).slice(0, 600);
      if (body.status === 'approved') {
        reg.payment_verified = true;
        const team = supaTeam ?? db.teams.find((t) => t.id === reg.team_id);
        const members =
          supaMembers.length > 0
            ? supaMembers
            : db.team_members.filter((m) => m.team_id === reg.team_id);
        const built = buildVerificationEmails(reg.id, team, supaRegCode || reg.registration_code, members, now);
        if (!db.email_outbox) db.email_outbox = [];
        db.email_outbox.unshift(...built.entries);
        if (db.email_outbox.length > 500) db.email_outbox = db.email_outbox.slice(0, 500);
        reg.email_sent = built.entries.length > 0;
        reg.email_sent_at = now;
        emailNotifications = {
          leaderEmail: built.leaderEmail,
          memberEmails: built.memberEmails,
          totalQueued: built.entries.length,
        };
      }
      reg.reviewed_by = user.id;
      reg.reviewed_at = now;
      reg.updated_at = now;
      logAudit(db, user, `REGISTRATION_${body.status.toUpperCase()}`, 'registrations', reg.id, {
        code: reg.registration_code,
        emailsQueued: emailNotifications?.totalQueued ?? 0,
      });
      persistStore(db);
      if (emailNotifications) await saveStateSlice('email_outbox', db.email_outbox ?? []);
    }

    return jsonResponse({
      ok: true,
      registration: reg ?? { id: body.registration_id, status: body.status },
      emailNotifications,
    });
  }

  if (body.action === 'bulk_status' && Array.isArray(body.registration_ids) && body.status) {
    if (!validStatuses.includes(body.status)) return jsonResponse({ error: 'Invalid status.' }, 400);
    if (isSupabaseConfigured()) {
      const admin = getSupabaseAdminClient();
      if (admin) {
        try {
          await admin
            .from('registrations')
            .update({ status: body.status, reviewed_at: now })
            .in('id', body.registration_ids);
        } catch (err) {
          console.warn('[admin-registrations] Supabase bulk_status skipped:', err);
        }
      }
    }
    let updated = 0;
    for (const id of body.registration_ids) {
      const reg = db.registrations.find((r) => r.id === id);
      if (reg) {
        reg.status = body.status;
        if (body.status === 'approved') {
          reg.payment_verified = true;
          const team = db.teams.find((t) => t.id === reg.team_id);
          const members = db.team_members.filter((m) => m.team_id === reg.team_id);
          const built = buildVerificationEmails(reg.id, team, reg.registration_code, members, now);
          if (!db.email_outbox) db.email_outbox = [];
          db.email_outbox.unshift(...built.entries);
          reg.email_sent = built.entries.length > 0;
          reg.email_sent_at = now;
        }
        reg.reviewed_by = user.id;
        reg.reviewed_at = now;
        reg.updated_at = now;
      }
      updated += 1;
    }
    logAudit(db, user, 'REGISTRATION_BULK_UPDATE', 'registrations', 'bulk', {
      status: body.status,
      count: updated,
    });
    persistStore(db);
    if (body.status === 'approved') await saveStateSlice('email_outbox', db.email_outbox ?? []);
    return jsonResponse({ ok: true, updated });
  }

  if (body.action === 'update_team' && body.registration_id) {
    const reg = db.registrations.find((r) => r.id === body.registration_id);
    const team = reg ? db.teams.find((t) => t.id === reg.team_id) : undefined;

    if (isSupabaseConfigured()) {
      const admin = getSupabaseAdminClient();
      if (admin) {
        try {
          const { data: sReg } = await admin
            .from('registrations')
            .select('team_id')
            .eq('id', body.registration_id)
            .maybeSingle();
          const targetTeamId = sReg?.team_id || team?.id;
          if (targetTeamId) {
            const teamPatch: Record<string, unknown> = { updated_at: now };
            if (body.team_name?.trim()) teamPatch.name = body.team_name.trim().slice(0, 80);
            if (body.college?.trim()) teamPatch.college = body.college.trim().slice(0, 180);
            if (body.department?.trim()) teamPatch.department = body.department.trim().slice(0, 120);
            await admin.from('teams').update(teamPatch).eq('id', targetTeamId);
          }
        } catch (err) {
          console.warn('[admin-registrations] Supabase update_team skipped:', err);
        }
      }
    }

    if (!reg || !team) {
      return jsonResponse({ ok: true, note: 'Updated in Supabase if configured.' });
    }
    if (body.team_name?.trim()) team.name = body.team_name.trim().slice(0, 80);
    if (body.college?.trim()) team.college = body.college.trim().slice(0, 180);
    if (body.department?.trim()) team.department = body.department.trim().slice(0, 120);
    if (body.upi_transaction_id !== undefined) {
      reg.upi_transaction_id = String(body.upi_transaction_id).trim().slice(0, 80);
      reg.updated_at = now;
    }
    team.updated_at = now;
    logAudit(db, user, 'TEAM_ADMIN_EDITED', 'teams', team.id, { name: team.name });
    persistStore(db);
    return jsonResponse({ ok: true, team, registration: reg });
  }

  if (
    (body.action === 'delete_team' && body.registration_id) ||
    (body.action === 'bulk_delete' && Array.isArray(body.registration_ids))
  ) {
    const targetIds =
      body.action === 'delete_team'
        ? [body.registration_id!]
        : body.registration_ids!.filter(Boolean);

    if (targetIds.length === 0) return jsonResponse({ error: 'No registrations selected.' }, 400);

    if (isSupabaseConfigured()) {
      const admin = getSupabaseAdminClient();
      if (admin) {
        try {
          const { data: sRegs } = await admin
            .from('registrations')
            .select('id, team_id')
            .in('id', targetIds);
          const supaTeamIds = (sRegs ?? []).map((r) => r.team_id).filter(Boolean);
          await admin.from('check_ins').delete().in('registration_id', targetIds);
          await admin.from('registrations').delete().in('id', targetIds);
          if (supaTeamIds.length > 0) {
            await admin.from('team_members').delete().in('team_id', supaTeamIds);
            await admin.from('teams').delete().in('id', supaTeamIds);
          }
        } catch (err) {
          console.warn('[admin-registrations] Supabase delete skipped:', err);
        }
      }
    }

    const removedRegs = db.registrations.filter((r) => targetIds.includes(r.id));
    const removedTeamIds = new Set(removedRegs.map((r) => r.team_id));

    db.registrations = db.registrations.filter((r) => !targetIds.includes(r.id));
    db.check_ins = db.check_ins.filter((c) => !targetIds.includes(c.registration_id) && !removedTeamIds.has(c.team_id));
    db.team_members = db.team_members.filter((m) => !removedTeamIds.has(m.team_id));
    db.teams = db.teams.filter((t) => !removedTeamIds.has(t.id));
    db.room_allocations = db.room_allocations.filter((ra) => !removedTeamIds.has(ra.team_id));
    db.team_problem_selections = db.team_problem_selections.filter((s) => !removedTeamIds.has(s.team_id));
    db.submissions = db.submissions.filter((s) => !removedTeamIds.has(s.team_id));
    db.shortlisted_teams = db.shortlisted_teams.filter((s) => !removedTeamIds.has(s.team_id));

    // Clean refreshment & food maps
    if (db.refreshment_claims) {
      for (const tid of removedTeamIds) delete db.refreshment_claims[tid];
    }
    if (db.food_claims) {
      for (const tid of removedTeamIds) delete db.food_claims[tid];
    }

    // Recalculate room full/available statuses
    for (const room of db.rooms) {
      if (room.status !== 'maintenance') {
        const count = db.room_allocations.filter((ra) => ra.room_id === room.id).length;
        room.status = count >= room.capacity ? 'full' : 'available';
      }
    }

    logAudit(db, user, 'TEAM_DELETED', 'registrations', targetIds.join(','), {
      count: targetIds.length,
    });
    persistStore(db);
    await Promise.all([
      saveStateSlice('rooms', db.rooms),
      saveStateSlice('room_allocations', db.room_allocations),
      saveStateSlice('refreshment_claims', db.refreshment_claims ?? {}),
      saveStateSlice('food_claims', db.food_claims ?? {}),
    ]);
    return jsonResponse({ ok: true, deleted: targetIds.length });
  }

  if (body.action === 'send_emails') {
    const targetRegs = body.registration_id
      ? db.registrations.filter((r) => r.id === body.registration_id)
      : Array.isArray(body.registration_ids) && body.registration_ids.length > 0
        ? db.registrations.filter((r) => body.registration_ids!.includes(r.id))
        : [...db.registrations];

    if (targetRegs.length === 0) {
      return jsonResponse({ error: 'No matching registered teams found.' }, 404);
    }

    if (!db.email_outbox) db.email_outbox = [];
    const groups: {
      teamName: string;
      teamCode: string;
      leaderEmail: EmailOutboxEntry | null;
      memberEmails: EmailOutboxEntry[];
      totalQueued: number;
    }[] = [];
    let totalQueued = 0;

    for (const reg of targetRegs) {
      const team = db.teams.find((t) => t.id === reg.team_id);
      const members = db.team_members.filter((m) => m.team_id === reg.team_id);
      const built = buildVerificationEmails(reg.id, team, reg.registration_code, members, now);
      if (built.entries.length > 0) {
        db.email_outbox.unshift(...built.entries);
        reg.email_sent = true;
        reg.email_sent_at = now;
        reg.updated_at = now;
        totalQueued += built.entries.length;
      }
      groups.push({
        teamName: team?.name || reg.registration_code,
        teamCode: team?.team_code || reg.registration_code,
        leaderEmail: built.leaderEmail,
        memberEmails: built.memberEmails,
        totalQueued: built.entries.length,
      });
    }

    if (db.email_outbox.length > 500) {
      db.email_outbox = db.email_outbox.slice(0, 500);
    }

    logAudit(db, user, 'TEAM_EMAILS_QUEUED', 'email_outbox', 'batch', {
      teams: targetRegs.length,
      emails: totalQueued,
    });
    persistStore(db);
    await saveStateSlice('email_outbox', db.email_outbox ?? []);

    return jsonResponse({
      ok: true,
      totalTeams: targetRegs.length,
      totalQueued,
      smtpConfigured: false,
      groups,
      // Keep single-team shape compatible with existing modal state
      leaderEmail: groups.length === 1 ? groups[0].leaderEmail : null,
      memberEmails: groups.length === 1 ? groups[0].memberEmails : [],
    });
  }

  return jsonResponse({ error: 'Invalid action.' }, 400);
};
