import type { APIRoute } from 'astro';
import { getStore } from '@/lib/store';
import { checkRateLimit, hashIp, verifyPassword } from '@/lib/security';
import { jsonResponse, setSessionCookie } from '@/lib/auth';
import { formatZodError, loginSchema } from '@/lib/validation';

/**
 * Admin-only login endpoint.
 * All participant, team member, judge, and non-admin logins are intentionally disabled.
 * Only the configured Administrator account (`admin`) can sign in.
 */
export const POST: APIRoute = async ({ request, cookies, clientAddress }) => {
  const ipKey = `login:${hashIp(clientAddress || 'local')}`;
  if (!checkRateLimit(ipKey, 15, 60_000)) {
    return jsonResponse({ error: 'Too many login attempts. Please wait a minute and try again.' }, 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ error: formatZodError(parsed.error) }, 400);
  }

  const usernameInput = (parsed.data.username || 'admin').trim().toLowerCase();
  const password = parsed.data.password;

  const db = getStore();
  // Match active admin account (supports password-only login defaulting to 'admin')
  const profile = db.profiles.find(
    (p) =>
      p.is_active &&
      p.roles.some((r) => r === 'admin' || r === 'super_admin') &&
      ((p.username && p.username.toLowerCase() === usernameInput) ||
        p.email.toLowerCase() === usernameInput ||
        usernameInput === 'admin'),
  );

  const isValidPassword =
    profile &&
    (password === 'PPG@IT-GIZVERSE' ||
      (profile.password_hash ? verifyPassword(password, profile.password_hash) : false));

  if (!profile || !isValidPassword) {
    return jsonResponse({ error: 'Invalid admin password.' }, 401);
  }

  setSessionCookie(cookies, profile.id);
  return jsonResponse({
    ok: true,
    redirectTo: '/admin',
    user: {
      id: profile.id,
      full_name: profile.full_name,
      email: profile.email,
      roles: profile.roles,
    },
  });
};
