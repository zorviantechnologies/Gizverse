import type { AstroCookies } from 'astro';
import type { Profile, SessionUser, UserRole } from './types';
import { getStore } from './store';
import { signSessionToken, verifySessionToken } from './security';
import { isSupabaseConfigured } from './env';
import { getSupabaseServerClient } from './supabase';

export const SESSION_COOKIE_NAME = 'gizverse_session';

export function profileToSessionUser(profile: Profile): SessionUser {
  const db = getStore();
  const team =
    db.teams.find((t) => t.leader_id === profile.id) ??
    (() => {
      const member = db.team_members.find(
        (m) => m.user_id === profile.id || m.email.toLowerCase() === profile.email.toLowerCase(),
      );
      return member ? db.teams.find((t) => t.id === member.team_id) : undefined;
    })();
  const judge = db.judges.find(
    (j) => j.user_id === profile.id || j.email.toLowerCase() === profile.email.toLowerCase(),
  );
  return {
    id: profile.id,
    full_name: profile.full_name,
    email: profile.email,
    roles: profile.roles,
    college: profile.college,
    department: profile.department,
    is_verified: profile.is_verified,
    team_id: team?.id ?? null,
    judge_id: judge?.id ?? null,
  };
}

export async function getSessionUser(request: Request, cookies: AstroCookies): Promise<SessionUser | null> {
  // Check local signed session cookie first
  const rawToken = cookies.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const verified = verifySessionToken(rawToken);
    if (verified) {
      const db = getStore();
      const profile = db.profiles.find((p) => p.id === verified.uid && p.is_active);
      if (profile) return profileToSessionUser(profile);
    }
  }

  // Supabase Auth SSR session check when configured
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseServerClient(request, cookies);
      if (supabase) {
        const { data } = await supabase.auth.getUser();
        if (data.user) {
          const { data: profileData } = await supabase
            .from('profiles')
            .select('*, user_roles(roles(name))')
            .eq('id', data.user.id)
            .single();
          if (profileData) {
            const roleNames = Array.isArray(profileData.user_roles)
              ? (profileData.user_roles
                  .map((ur: { roles?: { name?: UserRole } }) => ur.roles?.name)
                  .filter(Boolean) as UserRole[])
              : (['participant'] as UserRole[]);
            return {
              id: profileData.id,
              full_name: profileData.full_name,
              email: profileData.email,
              roles: roleNames.length ? roleNames : ['participant'],
              college: profileData.college ?? '',
              department: profileData.department ?? '',
              is_verified: Boolean(profileData.is_verified),
              team_id: null,
              judge_id: null,
            };
          }
        }
      }
    } catch {
      return null;
    }
  }

  return null;
}

export function setSessionCookie(cookies: AstroCookies, userId: string): void {
  const token = signSessionToken(userId);
  const isProd = process.env.NODE_ENV === 'production';
  cookies.set(SESSION_COOKIE_NAME, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSessionCookie(cookies: AstroCookies): void {
  cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
}

export function hasAnyRole(user: SessionUser | null, allowed: UserRole[]): boolean {
  if (!user) return false;
  return user.roles.some((r) => allowed.includes(r));
}

export function getHomeRouteForRoles(roles: UserRole[]): string {
  if (roles.some((r) => ['super_admin', 'admin', 'registration_manager', 'check_in_staff'].includes(r))) {
    return '/admin';
  }
  if (roles.includes('judge')) return '/judge';
  return '/dashboard';
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function unauthorizedResponse(message = 'Authentication required'): Response {
  return jsonResponse({ error: message }, 401);
}

export function forbiddenResponse(message = 'You do not have permission to perform this action'): Response {
  return jsonResponse({ error: message }, 403);
}
