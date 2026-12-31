import type { APIRoute } from 'astro';
import { getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import type { RegistrationStatus } from '@/lib/types';
import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseAdminClient } from '@/lib/supabase';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin', 'registration_manager'])) {
    return forbiddenResponse('Registration manager or admin role required.');
  }

  let body: {
    action: 'update_status' | 'bulk_status' | 'update_team' | 'verify_payment';
    registration_id?: string;
    registration_ids?: string[];
    status?: RegistrationStatus;
    payment_verified?: boolean;
    reviewer_notes?: string;
    team_name?: string;
    college?: string;
    department?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  const db = getStore();
  const now = new Date().toISOString();
  const validStatuses: RegistrationStatus[] = ['pending', 'approved', 'rejected', 'correction_requested'];

  if (body.action === 'verify_payment' && body.registration_id) {
    const reg = db.registrations.find((r) => r.id === body.registration_id);
    const nextVerified = body.payment_verified ?? !(reg?.payment_verified ?? false);

    if (isSupabaseConfigured()) {
      const admin = getSupabaseAdminClient();
      if (admin) {
        const { data: sReg } = await admin
          .from('registrations')
          .select('reviewer_notes')
          .eq('id', body.registration_id)
          .maybeSingle();
        const prevNotes = String(sReg?.reviewer_notes ?? reg?.reviewer_notes ?? '');
        const cleanNotes = prevNotes.replace(/\|\s*Payment:\s*(Verified|Pending)/gi, '').trim();
        const nextNotes = `${cleanNotes}${cleanNotes ? ' | ' : ''}Payment: ${nextVerified ? 'Verified' : 'Pending'}`;
        await admin
          .from('registrations')
          .update({ reviewer_notes: nextNotes, updated_at: now })
          .eq('id', body.registration_id);
      }
    }

    if (reg) {
      reg.payment_verified = nextVerified;
      reg.updated_at = now;
      logAudit(db, user, reg.payment_verified ? 'PAYMENT_VERIFIED' : 'PAYMENT_UNVERIFIED', 'registrations', reg.id, {
        code: reg.registration_code,
        upi: reg.upi_transaction_id ?? '',
      });
      persistStore(db);
    }
    return jsonResponse({ ok: true, registration: reg ?? { id: body.registration_id, payment_verified: nextVerified } });
  }

  if (body.action === 'update_status' && body.registration_id && body.status) {
    if (!validStatuses.includes(body.status)) return jsonResponse({ error: 'Invalid status.' }, 400);
    let emailNotification: { to: string; subject: string; message: string } | null = null;

    if (isSupabaseConfigured()) {
      const admin = getSupabaseAdminClient();
      if (admin) {
        const patch: Record<string, unknown> = { status: body.status, reviewed_at: now };
        if (body.reviewer_notes !== undefined) patch.reviewer_notes = String(body.reviewer_notes).slice(0, 600);
        const { data: sReg } = await admin
          .from('registrations')
          .update(patch)
          .eq('id', body.registration_id)
          .select('team_id')
          .maybeSingle();

        if (body.status === 'approved' && sReg?.team_id) {
          const { data: sLeader } = await admin
            .from('team_members')
            .select('email')
            .eq('team_id', sReg.team_id)
            .eq('is_leader', true)
            .maybeSingle();
          if (sLeader?.email) {
            emailNotification = {
              to: sLeader.email,
              subject: 'GIZVERSE 2027 — Registration Completed Successfully',
              message: 'Your registration completed successfully.',
            };
          }
        }
      }
    }
    const reg = db.registrations.find((r) => r.id === body.registration_id);

    if (reg) {
      reg.status = body.status;
      if (body.reviewer_notes !== undefined) reg.reviewer_notes = String(body.reviewer_notes).slice(0, 600);
      if (body.status === 'approved') {
        reg.payment_verified = true;
        reg.email_sent = true;
        reg.email_sent_at = now;
        const leader = db.team_members.find((m) => m.team_id === reg.team_id && m.is_leader);
        if (leader?.email && !emailNotification) {
          emailNotification = {
            to: leader.email,
            subject: 'GIZVERSE 2027 — Registration Completed Successfully',
            message: 'Your registration completed successfully.',
          };
        }
      }
      reg.reviewed_by = user.id;
      reg.reviewed_at = now;
      reg.updated_at = now;
      logAudit(db, user, `REGISTRATION_${body.status.toUpperCase()}`, 'registrations', reg.id, {
        code: reg.registration_code,
        emailSentTo: emailNotification?.to ?? '',
      });
      persistStore(db);
    }
    return jsonResponse({
      ok: true,
      registration: reg ?? { id: body.registration_id, status: body.status },
      emailNotification,
    });
  }

  if (body.action === 'bulk_status' && Array.isArray(body.registration_ids) && body.status) {
    if (!validStatuses.includes(body.status)) return jsonResponse({ error: 'Invalid status.' }, 400);
    if (isSupabaseConfigured()) {
      const admin = getSupabaseAdminClient();
      if (admin) {
        await admin
          .from('registrations')
          .update({ status: body.status, reviewed_at: now })
          .in('id', body.registration_ids);
      }
    }
    let updated = 0;
    for (const id of body.registration_ids) {
      const reg = db.registrations.find((r) => r.id === id);
      if (reg) {
        reg.status = body.status;
        if (body.status === 'approved') {
          reg.payment_verified = true;
          reg.email_sent = true;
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
    return jsonResponse({ ok: true, updated });
  }

  if (body.action === 'update_team' && body.registration_id) {
    const reg = db.registrations.find((r) => r.id === body.registration_id);
    if (!reg) return jsonResponse({ error: 'Registration not found.' }, 404);
    const team = db.teams.find((t) => t.id === reg.team_id);
    if (!team) return jsonResponse({ error: 'Team not found.' }, 404);
    if (body.team_name?.trim()) team.name = body.team_name.trim().slice(0, 80);
    if (body.college?.trim()) team.college = body.college.trim().slice(0, 180);
    if (body.department?.trim()) team.department = body.department.trim().slice(0, 120);
    team.updated_at = now;
    logAudit(db, user, 'TEAM_ADMIN_EDITED', 'teams', team.id, { name: team.name });
    persistStore(db);
    return jsonResponse({ ok: true, team });
  }

  return jsonResponse({ error: 'Invalid action.' }, 400);
};
