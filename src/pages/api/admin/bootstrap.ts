import type { APIRoute } from 'astro';
import { getStore, getTeamRankings } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import { ADMIN_PANEL_ROLES } from '@/lib/types';

export const GET: APIRoute = async ({ locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ADMIN_PANEL_ROLES)) {
    return forbiddenResponse('Admin panel role required.');
  }

  const db = getStore();
  const isSuper = hasAnyRole(user, ['super_admin']);
  const isAdmin = hasAnyRole(user, ['super_admin', 'admin']);
  const isRegMgr = hasAnyRole(user, ['super_admin', 'admin', 'registration_manager']);
  const isCheckIn = hasAnyRole(user, ['super_admin', 'admin', 'check_in_staff']);

  const stats = {
    totalParticipants: db.team_members.length,
    totalTeams: db.teams.length,
    pendingRegistrations: db.registrations.filter((r) => r.status === 'pending').length,
    approvedRegistrations: db.registrations.filter((r) => r.status === 'approved').length,
    shortlistedTeams: db.shortlisted_teams.filter((s) => s.status === 'shortlisted').length,
    totalSubmissions: db.submissions.filter((s) => s.status !== 'draft' && s.status !== 'not_started').length,
    pendingEvaluations: Math.max(0, db.judge_assignments.length - db.evaluations.filter((e) => e.status === 'finalized').length),
    checkedInParticipants: db.check_ins
      .filter((c) => c.status === 'checked_in')
      .reduce((acc, c) => acc + db.team_members.filter((m) => m.team_id === c.team_id).length, 0),
    checkedInTeams: db.check_ins.filter((c) => c.status === 'checked_in').length,
    totalJudges: db.judges.filter((j) => j.is_active).length,
    publishedResults: db.event_settings.winners_published
      ? db.winners.filter((w) => w.is_published).length
      : db.event_settings.shortlist_published
        ? db.shortlisted_teams.filter((s) => s.is_published && s.status === 'shortlisted').length
        : 0,
  };

  // Real chart series calculated from database records
  const regByDateMap = new Map<string, { teams: number; participants: number }>();
  const sortedRegs = [...db.registrations].sort((a, b) => a.created_at.localeCompare(b.created_at));
  let cumTeams = 0;
  let cumParticipants = 0;
  for (const r of sortedRegs) {
    const day = r.created_at.slice(5, 10);
    cumTeams += 1;
    cumParticipants += db.team_members.filter((m) => m.team_id === r.team_id).length;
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
    { name: 'Checked In', count: db.check_ins.filter((c) => c.status === 'checked_in').length, color: '#F5D061' },
    { name: 'Pending', count: db.check_ins.filter((c) => c.status === 'pending').length, color: '#F59E0B' },
    { name: 'Closed', count: db.check_ins.filter((c) => c.status === 'closed').length, color: '#64748B' },
  ];

  const registrationsEnriched = isRegMgr
    ? db.registrations.map((r) => {
        const team = db.teams.find((t) => t.id === r.team_id);
        const members = db.team_members.filter((m) => m.team_id === r.team_id);
        return { ...r, team, members };
      })
    : [];

  const checkInsEnriched = isCheckIn
    ? db.check_ins.map((c) => {
        const reg = db.registrations.find((r) => r.id === c.registration_id);
        const team = db.teams.find((t) => t.id === c.team_id);
        const members = db.team_members.filter((m) => m.team_id === c.team_id);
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

  return jsonResponse({
    user,
    permissions: { isSuper, isAdmin, isRegMgr, isCheckIn },
    stats,
    charts: { growthChart, submissionStatusChart, checkInChart },
    registrations: registrationsEnriched,
    checkIns: checkInsEnriched,
    rooms: isAdmin ? db.rooms : [],
    roomAllocations: isAdmin ? db.room_allocations : [],
    teams: db.teams,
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
    timeline: isAdmin ? db.timeline_events : [],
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
