import ExcelJS from 'exceljs';
import type { GizverseDatabase } from './types';
import { getTeamRankings } from './store';
import { neutralizeCsvCell } from './validation';

export type ReportType =
  | 'participants'
  | 'teams'
  | 'colleges'
  | 'departments'
  | 'problem_selections'
  | 'submissions'
  | 'shortlisting'
  | 'attendance'
  | 'room_allocation'
  | 'evaluations'
  | 'final_results'
  | 'feedback';

export interface ReportDataset {
  title: string;
  columns: string[];
  rows: (string | number)[][];
}

export function buildReportDataset(
  db: GizverseDatabase,
  type: ReportType,
  fromDate?: string,
  toDate?: string,
): ReportDataset {
  const inRange = (iso?: string | null) => {
    if (!iso) return true;
    const t = new Date(iso).getTime();
    if (fromDate && t < new Date(fromDate).getTime()) return false;
    if (toDate && t > new Date(`${toDate}T23:59:59Z`).getTime()) return false;
    return true;
  };

  switch (type) {
    case 'participants': {
      return {
        title: 'Participant Registration Report',
        columns: ['Team Code', 'Team Name', 'Member Name', 'Role', 'Email', 'Phone', 'College', 'Department', 'Year', 'Student ID', 'Created At'],
        rows: db.team_members
          .filter((m) => inRange(m.created_at))
          .map((m) => {
            const team = db.teams.find((t) => t.id === m.team_id);
            return [team?.team_code ?? '—', team?.name ?? '—', m.full_name, m.is_leader ? 'Leader' : 'Member', m.email, m.phone, m.college, m.department, m.year_of_study, m.student_id, m.created_at.slice(0, 10)];
          }),
      };
    }
    case 'teams': {
      return {
        title: 'Team Registration Report',
        columns: ['Reg ID', 'Team Code', 'Team Name', 'College', 'Department', 'Members', 'Status', 'Registered Date'],
        rows: db.registrations
          .filter((r) => inRange(r.created_at))
          .map((r) => {
            const t = db.teams.find((x) => x.id === r.team_id);
            const count = db.team_members.filter((m) => m.team_id === r.team_id).length;
            return [r.registration_code, t?.team_code ?? '—', t?.name ?? '—', t?.college ?? '—', t?.department ?? '—', count, r.status, r.created_at.slice(0, 10)];
          }),
      };
    }
    case 'colleges': {
      const map = new Map<string, { teams: number; members: number }>();
      for (const t of db.teams.filter((x) => inRange(x.created_at))) {
        const cur = map.get(t.college) ?? { teams: 0, members: 0 };
        cur.teams += 1;
        cur.members += db.team_members.filter((m) => m.team_id === t.id).length;
        map.set(t.college, cur);
      }
      return {
        title: 'College-wise Participation Report',
        columns: ['College', 'Registered Teams', 'Total Participants'],
        rows: Array.from(map.entries()).map(([c, v]) => [c, v.teams, v.members]),
      };
    }
    case 'departments': {
      const map = new Map<string, { teams: number; members: number }>();
      for (const t of db.teams.filter((x) => inRange(x.created_at))) {
        const cur = map.get(t.department) ?? { teams: 0, members: 0 };
        cur.teams += 1;
        cur.members += db.team_members.filter((m) => m.team_id === t.id).length;
        map.set(t.department, cur);
      }
      return {
        title: 'Department-wise Participation Report',
        columns: ['Department', 'Registered Teams', 'Total Participants'],
        rows: Array.from(map.entries()).map(([d, v]) => [d, v.teams, v.members]),
      };
    }
    case 'problem_selections': {
      return {
        title: 'Problem Statement Selection Report',
        columns: ['Problem ID', 'Title', 'Category', 'Difficulty', 'Selected Teams Count', 'Team Names'],
        rows: db.problem_statements.map((p) => {
          const cat = db.problem_categories.find((c) => c.id === p.category_id);
          const sels = db.team_problem_selections.filter((s) => s.problem_statement_id === p.id && s.is_active);
          const names = sels.map((s) => db.teams.find((t) => t.id === s.team_id)?.name ?? '').filter(Boolean).join(', ');
          return [p.problem_code, p.title, cat?.name ?? '—', p.difficulty, sels.length, names || 'None'];
        }),
      };
    }
    case 'submissions': {
      return {
        title: 'Project Submissions Report',
        columns: ['Team Code', 'Team Name', 'Project Title', 'Problem ID', 'Status', 'Version', 'GitHub URL', 'Demo URL', 'Submitted At'],
        rows: db.submissions
          .filter((s) => inRange(s.updated_at))
          .map((s) => {
            const t = db.teams.find((x) => x.id === s.team_id);
            const p = db.problem_statements.find((x) => x.id === s.problem_statement_id);
            return [t?.team_code ?? '—', t?.name ?? '—', s.project_title, p?.problem_code ?? '—', s.status, s.version, s.github_url || '—', s.demo_video_url || '—', s.submitted_at?.slice(0, 16).replace('T', ' ') ?? 'Draft'];
          }),
      };
    }
    case 'shortlisting': {
      return {
        title: 'Team Shortlisting Report',
        columns: ['Team Code', 'Team Name', 'College', 'Project Title', 'Shortlist Status', 'Published', 'Reviewer Notes'],
        rows: db.shortlisted_teams.map((sh) => {
          const t = db.teams.find((x) => x.id === sh.team_id);
          const s = db.submissions.find((x) => x.id === sh.submission_id);
          return [t?.team_code ?? '—', t?.name ?? '—', t?.college ?? '—', s?.project_title ?? '—', sh.status, sh.is_published ? 'Yes' : 'No', sh.reviewer_notes];
        }),
      };
    }
    case 'attendance': {
      return {
        title: 'Event-Day Attendance Report',
        columns: ['Reg ID', 'Team Code', 'Team Name', 'QR Token', 'Status', 'Venue', 'Checked In At'],
        rows: db.check_ins.map((c) => {
          const r = db.registrations.find((x) => x.id === c.registration_id);
          const t = db.teams.find((x) => x.id === c.team_id);
          return [r?.registration_code ?? '—', t?.team_code ?? '—', t?.name ?? '—', c.qr_token, c.status, c.venue, c.checked_in_at?.slice(0, 16).replace('T', ' ') ?? 'Pending'];
        }),
      };
    }
    case 'room_allocation': {
      return {
        title: 'Room Allocation Report',
        columns: ['Room Code', 'Room Name', 'Building', 'Floor', 'Capacity', 'Team Code', 'Team Name', 'Seat Label'],
        rows: db.room_allocations.map((ra) => {
          const room = db.rooms.find((r) => r.id === ra.room_id);
          const team = db.teams.find((t) => t.id === ra.team_id);
          return [room?.room_code ?? '—', room?.name ?? '—', room?.building ?? '—', room?.floor ?? '—', room?.capacity ?? 0, team?.team_code ?? '—', team?.name ?? '—', ra.seat_label];
        }),
      };
    }
    case 'evaluations': {
      return {
        title: 'Judge Evaluation Report',
        columns: ['Judge Code', 'Judge Name', 'Team Name', 'Project Title', 'Weighted Score', 'Status', 'Feedback'],
        rows: db.evaluations.map((e) => {
          const j = db.judges.find((x) => x.id === e.judge_id);
          const s = db.submissions.find((x) => x.id === e.submission_id);
          const t = db.teams.find((x) => x.id === s?.team_id);
          return [j?.judge_code ?? '—', j?.full_name ?? '—', t?.name ?? '—', s?.project_title ?? '—', e.weighted_total, e.status, e.feedback];
        }),
      };
    }
    case 'feedback': {
      return {
        title: 'Participant Feedback Report',
        columns: ['Date', 'Name', 'Email', 'Subject', 'Message', 'Status'],
        rows: db.contact_messages
          .filter((m) => inRange(m.created_at))
          .map((m) => [
            m.created_at.slice(0, 10),
            m.full_name,
            m.email,
            m.subject,
            m.message,
            m.status,
          ]),
      };
    }
    case 'final_results': {
      const rankings = getTeamRankings(db);
      return {
        title: 'Final Results & Rankings Report',
        columns: ['Rank', 'Team Code', 'Team Name', 'College', 'Project Title', 'Category', 'Avg Score', 'Evaluations', 'Award', 'Published'],
        rows: rankings.map((r, idx) => [
          idx + 1,
          r.team_code,
          r.team_name,
          r.college,
          r.project_title,
          r.category_name,
          r.average_score,
          r.evaluation_count,
          r.winner?.award_title ?? '—',
          r.winner?.is_published ? 'Yes' : 'No',
        ]),
      };
    }
  }
}

export function datasetToCsv(dataset: ReportDataset): string {
  const header = dataset.columns.map(neutralizeCsvCell).join(',');
  const body = dataset.rows.map((row) => row.map(neutralizeCsvCell).join(',')).join('\r\n');
  return `\uFEFF${header}\r\n${body}`;
}

export async function datasetToXlsxBuffer(dataset: ReportDataset): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'GIZVERSE 2027 Platform';
  const sheet = wb.addWorksheet(dataset.title.slice(0, 31));
  sheet.addRow([dataset.title]);
  sheet.mergeCells(1, 1, 1, Math.max(1, dataset.columns.length));
  const titleRow = sheet.getRow(1);
  titleRow.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
  titleRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF151E35' } };

  const headerRow = sheet.addRow(dataset.columns);
  headerRow.font = { bold: true, color: { argb: 'FFF8FAFC' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8B5CF6' } };

  for (const r of dataset.rows) {
    sheet.addRow(r);
  }
  sheet.columns.forEach((col) => {
    col.width = 22;
  });
  const arrBuf = await wb.xlsx.writeBuffer();
  return Buffer.from(arrBuf);
}
