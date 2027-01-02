import type { APIRoute } from 'astro';
import { extractTeamSequence, formatTeamId, getStore, getTeamRankings } from '@/lib/store';
import { hydrateStoreFromSupabase } from '@/lib/supabase-state';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import { ADMIN_PANEL_ROLES } from '@/lib/types';
import { computeTimelineStatus } from '@/lib/timeline-status';
import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseAdminClient } from '@/lib/supabase';

export const GET: APIRoute = async ({ locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ADMIN_PANEL_ROLES)) {
    return forbiddenResponse('Admin panel role required.');
  }

  const db = getStore();
  const stateHydration = await hydrateStoreFromSupabase(db);
  const isSuper = hasAnyRole(user, ['super_admin']);
  const isAdmin = hasAnyRole(user, ['super_admin', 'admin']);
  const isRegMgr = hasAnyRole(user, ['super_admin', 'admin', 'registration_manager']);
  const isCheckIn = hasAnyRole(user, ['super_admin', 'admin', 'check_in_staff']);

  // Hydrate live Supabase registrations, teams, members & check-ins when configured!
  let liveTeams = db.teams;
  let liveMembers = db.team_members;
  let liveRegs = db.registrations;
  let liveCheckIns = db.check_ins;

  let supabaseConfigured = isSupabaseConfigured();
  let supabaseConnected = false;
  let supabaseError: string | null = null;

  if (supabaseConfigured) {
    const admin = getSupabaseAdminClient();
    if (admin) {
      try {
        const queryPromise = Promise.all([
          admin.from('teams').select('*').order('created_at', { ascending: false }),
          admin.from('team_members').select('*'),
          admin.from('registrations').select('*').order('created_at', { ascending: false }),
          admin.from('check_ins').select('*'),
        ]);
        const timeoutPromise = new Promise<null>((resolve) =>
          setTimeout(() => resolve(null), 3500),
        );
        const result = await Promise.race([queryPromise, timeoutPromise]);
        if (result) {
          const [tRes, mRes, rRes, cRes] = result;
          if (!tRes.error && !mRes.error && !rRes.error && !cRes.error) {
            supabaseConnected = true;
            if ((rRes.data?.length ?? 0) > 0 || (tRes.data?.length ?? 0) > 0) {
              liveTeams = tRes.data ?? [];
              liveMembers = mRes.data ?? [];
              liveRegs = rRes.data ?? [];
              liveCheckIns = cRes.data ?? [];
            }
          } else {
            supabaseError = tRes.error?.message || mRes.error?.message || rRes.error?.message || cRes.error?.message || 'Query error';
          }
        } else {
          supabaseError = 'Connection timed out (using local store)';
        }
      } catch (err) {
        supabaseError = err instanceof Error ? err.message : 'Unable to reach Supabase';
        console.warn('[admin-bootstrap] Supabase live fetch skipped:', err);
      }
    }
  }

  // Ensure displayed team_code / registration_code always use canonical format: GZV-27-001-770@4
  const sortedLiveRegs = [...liveRegs].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const usedDisplaySeqs = new Set<number>();
  const canonicalByTeamId = new Map<string, string>();
  sortedLiveRegs.forEach((reg, idx) => {
    const team = liveTeams.find((t) => t.id === reg.team_id);
    if (!team) return;
    const teamMembers = liveMembers.filter((m) => m.team_id === team.id);
    const leader = teamMembers.find((m) => m.is_leader) ?? teamMembers[0];
    const leaderPhone = leader?.phone || db.profiles.find((p) => p.id === team.leader_id)?.phone || '000';
    let seq = extractTeamSequence(reg.registration_code) ?? extractTeamSequence(team.team_code) ?? idx + 1;
    while (usedDisplaySeqs.has(seq)) seq += 1;
    usedDisplaySeqs.add(seq);
    const canonical = formatTeamId(seq, leaderPhone, Math.max(1, teamMembers.length));
    canonicalByTeamId.set(team.id, canonical);
  });

  liveTeams = liveTeams.map((t) => ({
    ...t,
    team_code: canonicalByTeamId.get(t.id) ?? t.team_code,
  }));
  liveRegs = liveRegs.map((r) => ({
    ...r,
    registration_code: canonicalByTeamId.get(r.team_id) ?? r.registration_code,
  }));

  const refreshmentClaims = db.refreshment_claims ?? {};
  const foodClaims = db.food_claims ?? {};
  const refreshmentCollected = Object.values(refreshmentClaims).filter((slots) =>
    Object.values(slots || {}).some(Boolean),
  ).length;
  const foodCollected = Object.values(foodClaims).filter((meals) =>
    Object.values(meals || {}).some(Boolean),
  ).length;

  const stats = {
    totalParticipants: liveMembers.length,
    totalTeams: liveTeams.length,
    pendingRegistrations: liveRegs.filter((r) => r.status === 'pending').length,
    approvedRegistrations: liveRegs.filter((r) => r.status === 'approved').length,
    shortlistedTeams: db.shortlisted_teams.filter((s) => s.status === 'shortlisted').length,
    totalSubmissions: db.submissions.filter((s) => s.status !== 'draft' && s.status !== 'not_started').length,
    pendingEvaluations: Math.max(0, db.judge_assignments.length - db.evaluations.filter((e) => e.status === 'finalized').length),
    checkedInParticipants: liveCheckIns
      .filter((c) => c.status === 'checked_in')
      .reduce((acc, c) => acc + liveMembers.filter((m) => m.team_id === c.team_id).length, 0),
    checkedInTeams: liveCheckIns.filter((c) => c.status === 'checked_in').length,
    refreshmentCollected,
    foodCollected,
    feedbackSubmitted: db.contact_messages.length,
    totalJudges: db.judges.filter((j) => j.is_active).length,
    publishedResults: db.event_settings.winners_published
      ? db.winners.filter((w) => w.is_published).length
      : db.event_settings.shortlist_published
        ? db.shortlisted_teams.filter((s) => s.is_published && s.status === 'shortlisted').length
        : 0,
  };

  // Real chart series calculated from database records
  const regByDateMap = new Map<string, { teams: number; participants: number }>();
  const sortedRegs = [...liveRegs].sort((a, b) => a.created_at.localeCompare(b.created_at));
  let cumTeams = 0;
  let cumParticipants = 0;
  for (const r of sortedRegs) {
    const day = r.created_at.slice(5, 10);
    cumTeams += 1;
    cumParticipants += liveMembers.filter((m) => m.team_id === r.team_id).length;
    regByDateMap.set(day, { teams: cumTeams, participants: cumParticipants });
  }
  const growthChart = Array.from(regByDateMap.entries()).map(([date, v]) => ({
    date,
    teams: v.teams,
    participants: v.participants,
  }));

  const submissionStatusChart = [
    { name: 'Draft', count: db.submissions.filter((s) => s.status === 'draft').length, color: '#94A3B8' },
    { name: 'Submitted', count: db.submissions.filter((s) => s.status === 'submitted').length, color: '#CBD5E1' },
    { name: 'Under Review', count: db.submissions.filter((s) => s.status === 'under_review').length, color: '#E5C158' },
    { name: 'Shortlisted', count: db.submissions.filter((s) => s.status === 'shortlisted').length, color: '#F5D061' },
    { name: 'Rejected', count: db.submissions.filter((s) => s.status === 'rejected').length, color: '#F43F5E' },
  ];

  const checkInChart = [
    { name: 'Checked In', count: liveCheckIns.filter((c) => c.status === 'checked_in').length, color: '#F5D061' },
    { name: 'Pending', count: liveCheckIns.filter((c) => c.status === 'pending').length, color: '#F59E0B' },
    { name: 'Closed', count: liveCheckIns.filter((c) => c.status === 'closed').length, color: '#64748B' },
  ];

  const registrationsEnriched = isRegMgr
    ? liveRegs.map((r) => {
        const team = liveTeams.find((t) => t.id === r.team_id);
        const members = liveMembers.filter((m) => m.team_id === r.team_id);
        const notes = r.reviewer_notes || '';
        const upiMatch = notes.match(/UPI Transaction ID:\s*([^|\n]+)/i);
        const upi_transaction_id = r.upi_transaction_id || (upiMatch ? upiMatch[1].trim() : undefined);
        const payment_verified =
          r.payment_verified ?? (r.status === 'approved' || /Payment:\s*Verified/i.test(notes));
        return { ...r, upi_transaction_id, payment_verified, team, members };
      })
    : [];

  const checkInsEnriched = isCheckIn
    ? liveCheckIns.map((c) => {
        const reg = liveRegs.find((r) => r.id === c.registration_id);
        const team = liveTeams.find((t) => t.id === c.team_id);
        const members = liveMembers.filter((m) => m.team_id === c.team_id);
        return { ...c, registration_code: reg?.registration_code ?? '—', registration_status: reg?.status ?? 'pending', team, members };
      })
    : [];

  const submissionsEnriched = isAdmin
    ? db.submissions.map((s) => {
        const team = db.teams.find((t) => t.id === s.team_id);
        const problem = db.problem_statements.find((p) => p.id === s.problem_statement_id);
        const category = db.problem_categories.find((c) => c.id === problem?.category_id);
        const files = db.submission_files.filter((f) => f.submission_id === s.id);
        const assignedJudgeIds = db.judge_assignments.filter((a) => a.submission_id === s.id).map((a) => a.judge_id);
        const evals = db.evaluations.filter((e) => e.submission_id === s.id);
        return { ...s, team, problem, category, files, assignedJudgeIds, evals };
      })
    : [];

  const shortlistEnriched = isAdmin
    ? db.shortlisted_teams.map((sh) => {
        const team = db.teams.find((t) => t.id === sh.team_id);
        const sub = db.submissions.find((s) => s.id === sh.submission_id);
        const prob = db.problem_statements.find((p) => p.id === sub?.problem_statement_id);
        const cat = db.problem_categories.find((c) => c.id === prob?.category_id);
        return { ...sh, team, submission: sub, problem: prob, category: cat };
      })
    : [];

  const teamsEnriched = liveTeams.map((t) => ({
    ...t,
    member_count: liveMembers.filter((m) => m.team_id === t.id).length,
  }));

  return jsonResponse({
    user,
    permissions: { isSuper, isAdmin, isRegMgr, isCheckIn },
    dbStatus: {
      localStoreOk: true,
      supabaseConfigured,
      supabaseConnected,
      supabaseError,
      appStateHydrated: stateHydration.hydrated,
      appStateError: stateHydration.error ?? null,
    },
    stats,
    charts: { growthChart, submissionStatusChart, checkInChart },
    registrations: registrationsEnriched,
    checkIns: checkInsEnriched,
    rooms: isAdmin ? db.rooms : [],
    roomAllocations: isAdmin ? db.room_allocations : [],
    teams: teamsEnriched,
    refreshmentClaims: isCheckIn ? refreshmentClaims : {},
    foodClaims: isCheckIn ? foodClaims : {},
    teamProblemSelections: isAdmin ? db.team_problem_selections : [],
    submissions: submissionsEnriched,
    shortlist: shortlistEnriched,
    judges: isAdmin
      ? db.judges.map((j) => {
          const assignedCount = db.judge_assignments.filter((a) => a.judge_id === j.id).length;
          const completedCount = db.evaluations.filter((e) => e.judge_id === j.id && e.status === 'finalized').length;
          return { ...j, assignedCount, completedCount };
        })
      : [],
    judgeAssignments: isAdmin ? db.judge_assignments : [],
    criteria: isAdmin ? db.evaluation_criteria : [],
    evaluations: isAdmin ? db.evaluations : [],
    rankings: isAdmin ? getTeamRankings(db) : [],
    winners: isAdmin ? db.winners : [],
    announcements: isAdmin ? db.announcements : [],
    contactMessages: isAdmin ? db.contact_messages : [],
    categories: isAdmin ? db.problem_categories : [],
    problems: isAdmin ? db.problem_statements : [],
    timeline: isAdmin
      ? [...db.timeline_events]
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((ev) => ({ ...ev, status: computeTimelineStatus(ev) }))
      : [],
    settings: isAdmin ? db.event_settings : { event_title: db.event_settings.event_title, shortlist_published: db.event_settings.shortlist_published, winners_published: db.event_settings.winners_published },
    auditLogs: isAdmin ? db.audit_logs.slice(0, 80) : [],
    users: isSuper
      ? db.profiles.map((p) => ({
          id: p.id,
          full_name: p.full_name,
          email: p.email,
          college: p.college,
          roles: p.roles,
          is_active: p.is_active,
        }))
      : [],
  });
};
