import type { APIRoute } from 'astro';
import QRCode from 'qrcode';
import { getStore } from '@/lib/store';
import { jsonResponse, unauthorizedResponse } from '@/lib/auth';
import { createQrPayload } from '@/lib/security';

export const GET: APIRoute = async ({ locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();

  const db = getStore();
  const team =
    db.teams.find((t) => t.id === user.team_id) ??
    db.teams.find((t) => t.leader_id === user.id) ??
    (() => {
      const m = db.team_members.find(
        (x) => x.user_id === user.id || x.email.toLowerCase() === user.email.toLowerCase(),
      );
      return m ? db.teams.find((t) => t.id === m.team_id) : undefined;
    })() ??
    null;

  const members = team ? db.team_members.filter((m) => m.team_id === team.id) : [];
  const registration = team ? db.registrations.find((r) => r.team_id === team.id) ?? null : null;
  const selection = team
    ? db.team_problem_selections.find((s) => s.team_id === team.id && s.is_active) ?? null
    : null;
  const selectedProblem = selection
    ? db.problem_statements.find((p) => p.id === selection.problem_statement_id) ?? null
    : null;
  const submission = team ? db.submissions.find((s) => s.team_id === team.id) ?? null : null;
  const files = submission ? db.submission_files.filter((f) => f.submission_id === submission.id) : [];
  const checkIn = team ? db.check_ins.find((c) => c.team_id === team.id) ?? null : null;
  const roomAllocation = team ? db.room_allocations.find((ra) => ra.team_id === team.id) ?? null : null;
  const room = roomAllocation ? db.rooms.find((r) => r.id === roomAllocation.room_id) ?? null : null;

  let qrDataUrl: string | null = null;
  if (checkIn) {
    try {
      qrDataUrl = await QRCode.toDataURL(createQrPayload(checkIn.qr_token), {
        width: 240,
        margin: 1,
        color: { dark: '#08090E', light: '#F1F5F9' },
      });
    } catch {
      qrDataUrl = null;
    }
  }

  const announcements = db.announcements
    .filter((a) => a.is_published && (a.audience === 'all' || a.audience === 'participants'))
    .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned));

  return jsonResponse({
    user,
    settings: {
      min_team_size: db.event_settings.min_team_size,
      max_team_size: db.event_settings.max_team_size,
      registrations_open: db.event_settings.registrations_open,
      submissions_open: db.event_settings.submissions_open,
      check_in_open: db.event_settings.check_in_open,
      allow_problem_change: db.event_settings.allow_problem_change,
      registration_deadline: db.event_settings.registration_deadline,
      require_member_confirmation: db.event_settings.require_member_confirmation,
    },
    team,
    members,
    registration,
    selectedProblem,
    problems: db.problem_statements.filter((p) => p.is_available),
    categories: db.problem_categories.filter((c) => c.is_active),
    submission,
    files,
    checkIn: checkIn ? { ...checkIn, qrDataUrl } : null,
    room: room ? { ...room, seat_label: roomAllocation?.seat_label ?? '' } : null,
    announcements,
    isLeader: team ? team.leader_id === user.id : true,
  });
};
