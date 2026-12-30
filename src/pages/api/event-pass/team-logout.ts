import type { APIRoute } from 'astro';
import { jsonResponse } from '@/lib/auth';
import { clearScheduleTeamCookie } from '@/lib/team-pass-auth';

export const POST: APIRoute = async ({ cookies }) => {
  clearScheduleTeamCookie(cookies);
  return jsonResponse({ ok: true });
};
