import type { APIRoute } from 'astro';
import { generateId, getStore, logAudit, persistStore } from '@/lib/store';
import { checkRateLimit, hashIp, hashPassword, randomToken, sha256 } from '@/lib/security';
import { jsonResponse, setSessionCookie } from '@/lib/auth';
import { formatZodError, registerSchema } from '@/lib/validation';
import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseServerClient } from '@/lib/supabase';

export const POST: APIRoute = async ({ request, cookies, clientAddress }) => {
  const ipKey = `reg:${hashIp(clientAddress || 'local')}`;
  if (!checkRateLimit(ipKey, 15, 60_000)) {
    return jsonResponse({ error: 'Too many registration attempts. Please try again shortly.' }, 429);
  }

  const db = getStore();
  if (!db.event_settings.registrations_open) {
    return jsonResponse({ error: 'Registrations are currently closed.' }, 403);
  }
  const deadline = new Date(db.event_settings.registration_deadline).getTime();
  if (Number.isFinite(deadline) && Date.now() > deadline) {
    return jsonResponse({ error: 'Registration deadline has passed.' }, 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ error: formatZodError(parsed.error) }, 400);
  }

  const email = parsed.data.email.toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServerClient(request, cookies);
    if (supabase) {
      const { error } = await supabase.auth.signUp({
        email,
        password: parsed.data.password,
        options: {
          data: {
            full_name: parsed.data.full_name,
            phone: parsed.data.phone,
            college: parsed.data.college,
            department: parsed.data.department,
            year_of_study: parsed.data.year_of_study,
            student_id: parsed.data.student_id,
          },
        },
      });
      if (error) return jsonResponse({ error: error.message }, 400);
    }
  }

  if (db.profiles.some((p) => p.email.toLowerCase() === email)) {
    return jsonResponse({ error: 'An account with this email already exists.' }, 409);
  }

  const now = new Date().toISOString();
  const newUserId = generateId('u');
  const profile = {
    id: newUserId,
    full_name: parsed.data.full_name,
    email,
    password_hash: hashPassword(parsed.data.password),
    phone: parsed.data.phone,
    college: parsed.data.college,
    department: parsed.data.department,
    year_of_study: parsed.data.year_of_study,
    student_id: parsed.data.student_id,
    roles: ['participant' as const],
    is_verified: true,
    is_active: true,
    created_at: now,
    updated_at: now,
  };

  db.profiles.push(profile);
  const verifyToken = randomToken(16);
  db.verify_tokens.push({
    token_hash: sha256(verifyToken),
    user_id: newUserId,
    expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
  });
  logAudit(db, {
    id: newUserId,
    full_name: profile.full_name,
    email: profile.email,
    roles: profile.roles,
    college: profile.college,
    department: profile.department,
    is_verified: true,
  }, 'USER_REGISTERED', 'profiles', newUserId, { college: profile.college });
  persistStore(db);

  setSessionCookie(cookies, newUserId);
  return jsonResponse({
    ok: true,
    redirectTo: '/dashboard',
    user: { id: newUserId, full_name: profile.full_name, email: profile.email, roles: profile.roles },
  }, 201);
};
