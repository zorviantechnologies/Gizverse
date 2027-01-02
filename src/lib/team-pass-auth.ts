import crypto from 'node:crypto';
import type { AstroCookies } from 'astro';
import { getSessionSecret, isSupabaseConfigured } from './env';
import { getSupabaseAdminClient } from './supabase';
import { getStore } from './store';
import type { ScheduleTeamInfo } from './team-pass-types';

export const SCHEDULE_TEAM_COOKIE = 'gizverse_schedule_team';

// Server-only test account ID: grants unlimited QR scans & anytime PPT submission
const TEST_LOGIN_ID = 'GZVTEST@LOGIN';

// Format: GZV-27-001-770@4
//   001 = team registered number (accepts 1–4 digits, e.g. 001 or 0001)
//   770 = team leader's last 3 mobile digits
//   4   = total registered team size
const LOGIN_ID_REGEX = /^GZV-27-(\d{1,4})-(\d{3})@(\d{1,2})$/i;

export interface ParsedTeamLoginId {
  regNumber: number;
  lastThreeDigits: string;
  teamSize: number;
}

export function parseTeamLoginId(raw: string): ParsedTeamLoginId | null {
  const cleaned = raw.trim().replace(/\s+/g, '');
  const match = cleaned.match(LOGIN_ID_REGEX);
  if (!match) return null;
  const regNumber = Number.parseInt(match[1], 10);
  const lastThreeDigits = match[2];
  const teamSize = Number.parseInt(match[3], 10);
  if (!Number.isFinite(regNumber) || regNumber <= 0) return null;
  if (!Number.isFinite(teamSize) || teamSize <= 0) return null;
  return { regNumber, lastThreeDigits, teamSize };
}

function extractRegSequence(registrationCode: string): number | null {
  // Matches e.g. "GZV27-0001", "GZV27-0007-AB", "GZV-27-001", "GZV26-0003"
  const match = registrationCode.match(/(\d{3,5})/);
  if (!match) return null;
  const n = Number.parseInt(match[1], 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function lastThreePhoneDigits(phone?: string | null): string {
  const digits = String(phone ?? '').replace(/\D/g, '');
  return digits.length >= 3 ? digits.slice(-3) : '';
}

function buildCanonicalLoginId(regNumber: number, last3: string, teamSize: number): string {
  return `GZV-27-${String(regNumber).padStart(3, '0')}-${last3}@${teamSize}`;
}

interface RawTeamRecord {
  id: string;
  team_code: string;
  name: string;
  leader_id?: string | null;
}

interface RawMemberRecord {
  team_id: string;
  is_leader?: boolean;
  phone?: string | null;
}

interface RawRegRecord {
  team_id: string;
  registration_code: string;
}

function matchTeamRecord(
  parsed: ParsedTeamLoginId,
  teams: RawTeamRecord[],
  members: RawMemberRecord[],
  registrations: RawRegRecord[],
  leaderPhoneLookup: (leaderId?: string | null) => string,
): ScheduleTeamInfo | null {
  const canonicalInput = buildCanonicalLoginId(
    parsed.regNumber,
    parsed.lastThreeDigits,
    parsed.teamSize,
  ).toLowerCase();

  // Direct match on canonical Team ID (GZV-27-001-770@4)
  for (const team of teams) {
    if (team.team_code?.trim().toLowerCase() === canonicalInput) {
      const reg = registrations.find((r) => r.team_id === team.id);
      const teamMembers = members.filter((m) => m.team_id === team.id);
      return {
        teamId: team.id,
        teamName: team.name,
        teamCode: team.team_code,
        registrationCode: reg?.registration_code || team.team_code,
        loginId: team.team_code,
        memberCount: teamMembers.length || parsed.teamSize,
      };
    }
  }

  for (const reg of registrations) {
    const seq = extractRegSequence(reg.registration_code);
    if (seq === null || seq !== parsed.regNumber) continue;

    const team = teams.find((t) => t.id === reg.team_id);
    if (!team) continue;

    const teamMembers = members.filter((m) => m.team_id === team.id);
    const totalSize = teamMembers.length;
    if (totalSize !== parsed.teamSize) continue;

    const leaderMember = teamMembers.find((m) => m.is_leader) ?? teamMembers[0];
    const leaderPhone = leaderMember?.phone || leaderPhoneLookup(team.leader_id);
    const last3 = lastThreePhoneDigits(leaderPhone);
    if (!last3 || last3 !== parsed.lastThreeDigits) continue;

    return {
      teamId: team.id,
      teamName: team.name,
      teamCode: team.team_code,
      registrationCode: reg.registration_code,
      loginId: buildCanonicalLoginId(seq, last3, totalSize),
      memberCount: totalSize,
    };
  }
  return null;
}

export async function verifyTeamLoginId(rawLoginId: string): Promise<{
  team: ScheduleTeamInfo | null;
  error?: string;
}> {
  const cleaned = rawLoginId.trim().replace(/\s+/g, '');
  if (cleaned.toUpperCase() === TEST_LOGIN_ID) {
    return {
      team: {
        teamId: 'team-test-gzv',
        teamName: 'Test Account',
        teamCode: 'GZV-TEST',
        registrationCode: 'GZV27-TEST',
        loginId: TEST_LOGIN_ID,
        memberCount: 1,
        isTestAccount: true,
      },
    };
  }

  const parsed = parseTeamLoginId(cleaned);
  if (!parsed) {
    return {
      team: null,
      error: 'Invalid format. Use GZV-27-<RegNo>-<Last3Phone>@<TeamSize>, e.g. GZV-27-001-770@4.',
    };
  }

  // 1) Try local store first
  const db = getStore();
  const localMatch = matchTeamRecord(
    parsed,
    db.teams,
    db.team_members,
    db.registrations,
    (leaderId) => db.profiles.find((p) => p.id === leaderId)?.phone ?? '',
  );
  if (localMatch) return { team: localMatch };

  // 2) Check live Supabase registrations when configured
  if (isSupabaseConfigured()) {
    const admin = getSupabaseAdminClient();
    if (admin) {
      try {
        const [tRes, mRes, rRes] = await Promise.all([
          admin.from('teams').select('id, team_code, name, leader_id'),
          admin.from('team_members').select('team_id, is_leader, phone'),
          admin.from('registrations').select('team_id, registration_code'),
        ]);
        if (!tRes.error && !mRes.error && !rRes.error) {
          const liveMatch = matchTeamRecord(
            parsed,
            tRes.data ?? [],
            mRes.data ?? [],
            rRes.data ?? [],
            () => '',
          );
          if (liveMatch) return { team: liveMatch };
        }
      } catch (err) {
        console.warn('[team-pass-auth] Supabase lookup skipped:', err);
      }
    }
  }

  return {
    team: null,
    error: 'No registered team matched that Login ID. Please check your number, phone digits, and team size.',
  };
}

interface SignedTeamPayload extends ScheduleTeamInfo {
  exp: number;
}

export function signScheduleTeamToken(team: ScheduleTeamInfo, ttlSeconds = 60 * 60 * 24 * 7): string {
  const payload: SignedTeamPayload = {
    ...team,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`sched-team:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyScheduleTeamToken(token: string | undefined): ScheduleTeamInfo | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`sched-team:${encoded}`)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedTeamPayload;
    if (!payload.teamId || !payload.loginId || typeof payload.exp !== 'number') return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return {
      teamId: payload.teamId,
      teamName: payload.teamName,
      teamCode: payload.teamCode,
      registrationCode: payload.registrationCode,
      loginId: payload.loginId,
      memberCount: payload.memberCount,
      isTestAccount: Boolean(payload.isTestAccount),
    };
  } catch {
    return null;
  }
}

export function setScheduleTeamCookie(
  request: Request,
  cookies: AstroCookies,
  team: ScheduleTeamInfo,
): void {
  const isHttps =
    request.url.startsWith('https://') ||
    request.headers.get('x-forwarded-proto') === 'https';
  cookies.set(SCHEDULE_TEAM_COOKIE, signScheduleTeamToken(team), {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function getScheduleTeamFromCookies(cookies: AstroCookies): ScheduleTeamInfo | null {
  const raw = cookies.get(SCHEDULE_TEAM_COOKIE)?.value;
  return verifyScheduleTeamToken(raw);
}

export function clearScheduleTeamCookie(cookies: AstroCookies): void {
  cookies.delete(SCHEDULE_TEAM_COOKIE, { path: '/' });
}
