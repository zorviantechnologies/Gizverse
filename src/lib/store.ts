import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { GizverseDatabase, AuditLog, SessionUser } from './types';
import { buildSeedDatabase } from './seed-data';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'gizverse-store.json');

let memoryStore: GizverseDatabase | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

const CANONICAL_TEAM_ID_REGEX = /^GZV-27-\d{3,}-\d{3}@\d+$/i;

export function extractTeamSequence(code?: string | null): number | null {
  if (!code) return null;
  const canonicalMatch = String(code).match(/^GZV-27-(\d{1,5})-\d{3}@\d+$/i);
  if (canonicalMatch) {
    const n = Number.parseInt(canonicalMatch[1], 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  const legacyMatch = String(code).match(/(\d{3,5})/);
  if (legacyMatch) {
    const n = Number.parseInt(legacyMatch[1], 10);
    // Legacy GZV-T101 -> 1, GZV-T102 -> 2
    if (/^GZV-T1\d{2}/i.test(String(code)) && n >= 101 && n < 1000) return n - 100;
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

export function formatTeamId(seq: number, leaderPhone?: string | null, teamSize = 1): string {
  const digits = String(leaderPhone ?? '').replace(/\D/g, '');
  const last3 = digits.length >= 3 ? digits.slice(-3) : digits.padStart(3, '0');
  const safeSeq = String(Math.max(1, seq)).padStart(3, '0');
  const safeSize = Math.max(1, teamSize);
  return `GZV-27-${safeSeq}-${last3}@${safeSize}`;
}

export function getNextTeamSequence(db: GizverseDatabase): number {
  let maxSeq = 0;
  for (const r of db.registrations) {
    const n = extractTeamSequence(r.registration_code);
    if (n && n > maxSeq) maxSeq = n;
  }
  for (const t of db.teams) {
    const n = extractTeamSequence(t.team_code);
    if (n && n > maxSeq) maxSeq = n;
  }
  return maxSeq + 1;
}

function normalizeExistingTeamIds(db: GizverseDatabase): boolean {
  let changed = false;
  const sortedRegs = [...db.registrations].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const usedSeqs = new Set<number>();

  sortedRegs.forEach((reg, idx) => {
    const team = db.teams.find((t) => t.id === reg.team_id);
    if (!team) return;
    const members = db.team_members.filter((m) => m.team_id === team.id);
    const leader = members.find((m) => m.is_leader) ?? members[0];
    const leaderProfile = db.profiles.find((p) => p.id === team.leader_id);
    const leaderPhone = leader?.phone || leaderProfile?.phone || '000';
    const teamSize = Math.max(1, members.length);

    let seq = extractTeamSequence(reg.registration_code) ?? extractTeamSequence(team.team_code) ?? idx + 1;
    while (usedSeqs.has(seq)) seq += 1;
    usedSeqs.add(seq);

    const canonical = formatTeamId(seq, leaderPhone, teamSize);
    if (team.team_code !== canonical || !CANONICAL_TEAM_ID_REGEX.test(team.team_code)) {
      team.team_code = canonical;
      changed = true;
    }
    if (reg.registration_code !== canonical || !CANONICAL_TEAM_ID_REGEX.test(reg.registration_code)) {
      reg.registration_code = canonical;
      changed = true;
    }
  });

  return changed;
}

export function getStore(): GizverseDatabase {
  if (memoryStore) return memoryStore;
  try {
    ensureDir();
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as GizverseDatabase;
      if (parsed && parsed.event_settings && Array.isArray(parsed.profiles)) {
        memoryStore = parsed;
        if (normalizeExistingTeamIds(memoryStore)) {
          persistStore(memoryStore);
        }
        return memoryStore;
      }
    }
  } catch (err) {
    console.warn('[gizverse-store] Failed to read local store, re-seeding:', err);
  }
  memoryStore = buildSeedDatabase();
  normalizeExistingTeamIds(memoryStore);
  persistStore(memoryStore);
  return memoryStore;
}

export function persistStore(db: GizverseDatabase = getStore()): void {
  try {
    ensureDir();
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.warn('[gizverse-store] Unable to persist store to disk:', err);
  }
}

export function generateId(prefix = 'id'): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function generateCode(prefix: string, seq: number): string {
  return `${prefix}-${String(seq).padStart(4, '0')}`;
}

export function logAudit(
  db: GizverseDatabase,
  actor: SessionUser | null,
  action: string,
  entity_type: string,
  entity_id: string,
  metadata: Record<string, unknown> = {},
): AuditLog {
  const entry: AuditLog = {
    id: generateId('log'),
    actor_id: actor?.id ?? null,
    actor_email: actor?.email ?? 'system',
    action,
    entity_type,
    entity_id,
    metadata,
    created_at: new Date().toISOString(),
  };
  db.audit_logs.unshift(entry);
  if (db.audit_logs.length > 500) {
    db.audit_logs = db.audit_logs.slice(0, 500);
  }
  return entry;
}

export function getPublicStats(db: GizverseDatabase = getStore()) {
  const totalParticipants = db.team_members.length;
  const totalTeams = db.teams.length;
  const problemCategories = db.problem_categories.filter((c) => c.is_active).length;
  const totalProblems = db.problem_statements.length;
  return {
    participants: totalParticipants,
    teams: totalTeams,
    categories: problemCategories,
    problems: totalProblems,
    prizePool: db.event_settings.prize_pool_label,
  };
}

export function calculateWeightedTotal(
  db: GizverseDatabase,
  scores: { criterion_id: string; score: number }[],
): number {
  const activeCriteria = db.evaluation_criteria.filter((c) => c.is_active);
  let total = 0;
  for (const crit of activeCriteria) {
    const found = scores.find((s) => s.criterion_id === crit.id);
    if (!found) continue;
    const clamped = Math.max(0, Math.min(crit.max_score, Number(found.score) || 0));
    total += (clamped / crit.max_score) * crit.weight_percent;
  }
  return Math.round(total * 100) / 100;
}

export function getTeamRankings(db: GizverseDatabase = getStore()) {
  const criteriaByName = (name: string) =>
    db.evaluation_criteria.find((c) => c.name.toLowerCase().includes(name.toLowerCase()))?.id;
  const innovId = criteriaByName('innovation');
  const techId = criteriaByName('technical');

  return db.submissions
    .filter((s) => s.status !== 'draft' && s.status !== 'not_started')
    .map((sub) => {
      const team = db.teams.find((t) => t.id === sub.team_id);
      const problem = db.problem_statements.find((p) => p.id === sub.problem_statement_id);
      const category = db.problem_categories.find((c) => c.id === problem?.category_id);
      const evals = db.evaluations.filter((e) => e.submission_id === sub.id && e.status === 'finalized');
      const avgScore =
        evals.length > 0
          ? Math.round((evals.reduce((acc, e) => acc + e.weighted_total, 0) / evals.length) * 100) / 100
          : 0;
      const avgInnov =
        innovId && evals.length > 0
          ? evals.reduce((acc, e) => acc + (e.scores.find((sc) => sc.criterion_id === innovId)?.score ?? 0), 0) /
            evals.length
          : 0;
      const avgTech =
        techId && evals.length > 0
          ? evals.reduce((acc, e) => acc + (e.scores.find((sc) => sc.criterion_id === techId)?.score ?? 0), 0) /
            evals.length
          : 0;
      const shortlist = db.shortlisted_teams.find((sh) => sh.team_id === sub.team_id);
      const winner = db.winners.find((w) => w.team_id === sub.team_id);
      return {
        submission_id: sub.id,
        team_id: sub.team_id,
        team_code: team?.team_code ?? '—',
        team_name: team?.name ?? 'Unknown',
        college: team?.college ?? '—',
        project_title: sub.project_title,
        problem_code: problem?.problem_code ?? '—',
        category_name: category?.name ?? '—',
        evaluation_count: evals.length,
        average_score: avgScore,
        innovation_score: Math.round(avgInnov * 100) / 100,
        technical_score: Math.round(avgTech * 100) / 100,
        submitted_at: sub.submitted_at ?? sub.updated_at,
        shortlist_status: shortlist?.status ?? 'pending',
        winner: winner ?? null,
        feedbacks: evals.map((e) => ({
          judge_name: db.judges.find((j) => j.id === e.judge_id)?.full_name ?? 'Judge',
          score: e.weighted_total,
          feedback: e.feedback,
        })),
      };
    })
    .sort((a, b) => {
      if (b.average_score !== a.average_score) return b.average_score - a.average_score;
      if (b.innovation_score !== a.innovation_score) return b.innovation_score - a.innovation_score;
      if (b.technical_score !== a.technical_score) return b.technical_score - a.technical_score;
      return new Date(a.submitted_at).getTime() - new Date(b.submitted_at).getTime();
    });
}
