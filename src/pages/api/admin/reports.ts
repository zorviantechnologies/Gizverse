import type { APIRoute } from 'astro';
import { getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import { buildReportDataset, datasetToCsv, datasetToXlsxBuffer, type ReportType } from '@/lib/exports';

const ALLOWED_REPORTS: ReportType[] = [
  'participants', 'teams', 'colleges', 'departments', 'problem_selections',
  'submissions', 'shortlisting', 'attendance', 'room_allocation', 'evaluations', 'final_results', 'feedback',
];

export const GET: APIRoute = async ({ url, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin', 'registration_manager'])) {
    return forbiddenResponse('Authorized admin role required to export reports.');
  }

  const type = (url.searchParams.get('type') ?? 'teams') as ReportType;
  const format = (url.searchParams.get('format') ?? 'csv').toLowerCase();
  const from = url.searchParams.get('from') ?? undefined;
  const to = url.searchParams.get('to') ?? undefined;

  if (!ALLOWED_REPORTS.includes(type)) {
    return jsonResponse({ error: 'Unsupported report type.' }, 400);
  }

  const db = getStore();
  const dataset = buildReportDataset(db, type, from, to);

  logAudit(db, user, 'REPORT_EXPORTED', 'reports', type, { format, rows: dataset.rows.length });
  persistStore(db);

  if (format === 'json') {
    return jsonResponse(dataset);
  }

  if (format === 'xlsx' || format === 'excel') {
    const buf = await datasetToXlsxBuffer(dataset);
    return new Response(new Uint8Array(buf), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="gizverse-${type}-report.xlsx"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  const csv = datasetToCsv(dataset);
  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="gizverse-${type}-report.csv"`,
      'Cache-Control': 'no-store',
    },
  });
};
