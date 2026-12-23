import type { APIRoute } from 'astro';
import { getStore } from '@/lib/store';
import { checkRateLimit, hashIp, verifyPassword } from '@/lib/security';
import { getHomeRouteForRoles, jsonResponse, setSessionCookie } from '@/lib/auth';
import { formatZodError, loginSchema } from '@/lib/validation';
import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseServerClient } from '@/lib/supabase';

export const POST: APIRoute = async ({ request, cookies, clientAddress }) => {
  const ipKey = `login:${hashIp(clientAddress || 'local')}`;
  if (!checkRateLimit(ipKey, 20, 60_000)) {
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

  const email = parsed.data.email.toLowerCase();
  const password = parsed.data.password;

  // Check Supabase Auth first when configured
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServerClient(request, cookies);
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error && data.user) {
        return jsonResponse({
          ok: true,
          redirectTo: '/dashboard',
          user: { id: data.user.id, email: data.user.email },
        });
      }
    }
  }

  // Local demo-mode authenticated lookup
  const db = getStore();
  const profile = db.profiles.find((p) => p.email.toLowerCase() === email);
  if (!profile || !profile.password_hash || !verifyPassword(password, profile.password_hash)) {
    return jsonResponse({ error: 'Invalid email or password.' }, 401);
  }
  if (!profile.is_active) {
    return jsonResponse({ error: 'This account has been deactivated. Contact event organizers.' }, 403);
  }

  setSessionCookie(cookies, profile.id);
  return jsonResponse({
    ok: true,
    redirectTo: getHomeRouteForRoles(profile.roles),
    user: {
      id: profile.id,
      full_name: profile.full_name,
      email: profile.email,
      roles: profile.roles,
    },
  });
};
