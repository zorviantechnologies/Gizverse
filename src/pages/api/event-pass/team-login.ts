import type { APIRoute } from 'astro';
import { jsonResponse } from '@/lib/auth';
import { setScheduleTeamCookie, verifyTeamLoginId } from '@/lib/team-pass-auth';

export const POST: APIRoute = async ({ request, cookies }) => {
  let body: { loginId?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid request payload.' }, 400);
  }

  const raw = typeof body.loginId === 'string' ? body.loginId : '';
  const { team, error } = await verifyTeamLoginId(raw);
  if (!team) {
    return jsonResponse({ ok: false, error: error || 'Invalid Team Login ID.' }, 401);
  }

  setScheduleTeamCookie(request, cookies, team);
  return jsonResponse({ ok: true, team });
};
