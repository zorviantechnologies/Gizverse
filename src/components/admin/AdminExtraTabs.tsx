import React, { useEffect, useState } from 'react';
import {
  Coffee,
  UtensilsCrossed,
  MessageSquareHeart,
  Lightbulb,
  CheckCircle2,
  Circle,
  Download,
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
} from 'lucide-react';
import type {
  DifficultyLevel,
  ProblemCategory,
  ProblemStatement,
  Team,
  TeamProblemSelection,
} from '@/lib/types';
import { AdminEventQrCard } from './AdminEventQrCard';

type TeamWithSize = Team & { member_count?: number };

export function ProblemStatementsTab({
  problems,
  categories,
  teamProblemSelections = [],
  onRefresh,
  flash,
}: {
  problems: ProblemStatement[];
  categories: ProblemCategory[];
  teams?: TeamWithSize[];
  teamProblemSelections?: TeamProblemSelection[];
  onRefresh?: () => Promise<void>;
  flash?: (type: 'ok' | 'err', text: string) => void;
}) {
  const [editing, setEditing] = useState<{
    id?: string;
    problem_code: string;
    title: string;
    short_description: string;
    category_id: string;
    difficulty: DifficultyLevel;
    is_available: boolean;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing({
      problem_code: `GZ-NEW-${problems.length + 1}`,
      title: '',
      short_description: '',
      category_id: categories[0]?.id ?? '',
      difficulty: 'Intermediate',
      is_available: true,
    });
  };

  const openEdit = (p: ProblemStatement) => {
    setEditing({
      id: p.id,
      problem_code: p.problem_code,
      title: p.title,
      short_description: p.short_description,
      category_id: p.category_id,
      difficulty: p.difficulty,
      is_available: p.is_available,
    });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upsert_problem', problem: editing }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        flash?.('err', j.error || 'Failed to save problem statement.');
      } else {
        flash?.('ok', editing.id ? 'Problem statement updated! Event Schedule view synced.' : 'Problem statement added!');
        setEditing(null);
        await onRefresh?.();
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = async (p: ProblemStatement) => {
    if (!confirm(`Delete problem statement "${p.title}"?`)) return;
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_problem', id: p.id }),
    });
    if (!res.ok) {
      flash?.('err', 'Failed to delete problem statement.');
    } else {
      flash?.('ok', 'Problem statement deleted.');
      await onRefresh?.();
    }
  };

  return (
    <div className="space-y-4">
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-white">Problem Statements</h2>
          <p className="text-xs text-[#BAE6FD]">
            Add or edit problem statements — changes immediately appear on the Event Schedule View button.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge-mono rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1 text-[#38BDF8]">
            {problems.length} Challenges
          </span>
          <button
            type="button"
            onClick={openCreate}
            className="btn-primary cursor-pointer !py-1.5 !px-3.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> Add Problem
          </button>
        </div>
      </div>

      {editing && (
        <form onSubmit={save} className="glass-card space-y-4 rounded-2xl border border-[#38BDF8]/45 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              {editing.id ? 'Edit Problem Statement' : 'Add New Problem Statement'}
            </h3>
            <button type="button" onClick={() => setEditing(null)} className="cursor-pointer text-[#BAE6FD] hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs text-[#BAE6FD]">Problem Code</label>
              <input
                required
                className="input-cyber font-mono text-xs"
                value={editing.problem_code}
                onChange={(e) => setEditing({ ...editing, problem_code: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#BAE6FD]">Category</label>
              <select
                required
                className="input-cyber text-xs"
                value={editing.category_id}
                onChange={(e) => setEditing({ ...editing, category_id: e.target.value })}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#BAE6FD]">Difficulty</label>
              <select
                className="input-cyber text-xs"
                value={editing.difficulty}
                onChange={(e) => setEditing({ ...editing, difficulty: e.target.value as DifficultyLevel })}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div className="flex items-end pb-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#E0F2FE]">
                <input
                  type="checkbox"
                  checked={editing.is_available}
                  onChange={(e) => setEditing({ ...editing, is_available: e.target.checked })}
                />
                Available on Event Schedule
              </label>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#BAE6FD]">Title</label>
            <input
              required
              className="input-cyber text-xs"
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#BAE6FD]">Short Description / Summary</label>
            <textarea
              required
              rows={3}
              className="input-cyber text-xs"
              value={editing.short_description}
              onChange={(e) => setEditing({ ...editing, short_description: e.target.value })}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={saving} className="btn-primary cursor-pointer !py-2 !px-4 text-xs">
              <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Problem Statement'}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="btn-secondary cursor-pointer !py-2 !px-4 text-xs">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {problems.map((p) => {
          const cat = categories.find((c) => c.id === p.category_id);
          const count = teamProblemSelections.filter(
            (s) => s.problem_statement_id === p.id && s.is_active,
          ).length;
          return (
            <div key={p.id} className="glass-card flex flex-col justify-between gap-3 rounded-2xl p-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="badge-mono text-[#38BDF8]">
                    {p.problem_code} · {cat?.name ?? 'General'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full border border-[#1E3A5F] bg-[#060B14] px-2 py-0.5 font-mono text-[10px] text-[#7DD3FC]">
                      {p.difficulty}
                    </span>
                    <span className="rounded-full border border-[#1E3A5F] bg-[#060B14] px-2 py-0.5 font-mono text-[10px] text-[#BAE6FD]">
                      {count} Teams
                    </span>
                  </div>
                </div>
                <h3 className="flex items-start gap-2 text-base font-bold text-white">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
                  {p.title}
                </h3>
                <p className="text-xs leading-relaxed text-[#BAE6FD]">{p.short_description}</p>
              </div>
              <div className="flex items-center justify-between border-t border-[#1E3A5F]/60 pt-3">
                <span className={`font-mono text-[10px] uppercase ${p.is_available ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {p.is_available ? 'Visible' : 'Hidden'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="btn-secondary cursor-pointer !py-1 !px-2.5 text-xs"
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(p)}
                    className="inline-flex cursor-pointer items-center rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                    title="Delete problem statement"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function useServerDistribution(
  type: 'refreshments' | 'food',
  initialClaims: Record<string, Record<string, boolean>>,
  flash?: (type: 'ok' | 'err', text: string) => void,
) {
  const [map, setMap] = useState<Record<string, Record<string, boolean>>>(initialClaims ?? {});

  useEffect(() => {
    setMap(initialClaims ?? {});
  }, [initialClaims]);

  const toggle = async (teamId: string, itemKey: string) => {
    const nextVal = !(map[teamId]?.[itemKey] ?? false);
    setMap((prev) => ({
      ...prev,
      [teamId]: {
        ...(prev[teamId] ?? {}),
        [itemKey]: nextVal,
      },
    }));

    try {
      const res = await fetch('/api/admin/distribution', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, team_id: teamId, slot: itemKey, checked: nextVal }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        flash?.('err', j.error || 'Failed to save to database.');
        // revert optimistic update
        setMap((prev) => ({
          ...prev,
          [teamId]: { ...(prev[teamId] ?? {}), [itemKey]: !nextVal },
        }));
      }
    } catch {
      flash?.('err', 'Network error saving distribution status.');
      setMap((prev) => ({
        ...prev,
        [teamId]: { ...(prev[teamId] ?? {}), [itemKey]: !nextVal },
      }));
    }
  };

  const collectedTeamsCount = Object.values(map).filter((slots) =>
    Object.values(slots || {}).some(Boolean),
  ).length;

  return { map, toggle, collectedTeamsCount };
}

export function RefreshmentsTab({
  teams,
  initialClaims = {},
  flash,
}: {
  teams: TeamWithSize[];
  initialClaims?: Record<string, Record<string, boolean>>;
  flash?: (type: 'ok' | 'err', text: string) => void;
}) {
  const slots = ['Morning Tea & Snacks', 'Afternoon Juice / Coffee', 'Evening Snacks'];
  const { map, toggle, collectedTeamsCount } = useServerDistribution('refreshments', initialClaims, flash);

  return (
    <div className="space-y-4">
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <Coffee className="h-5 w-5 text-[#38BDF8]" />
          <div>
            <h2 className="font-display text-lg font-bold text-white">Refreshments Tracking</h2>
            <p className="text-xs text-[#BAE6FD]">Mark team refreshments distribution — saved directly to database.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge-mono rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1 text-[#7DD3FC]">
            Total Available Teams: {teams.length}
          </span>
          <span className="badge-mono rounded-full border border-emerald-400/50 bg-emerald-500/15 px-3 py-1 text-emerald-300">
            Collected: {collectedTeamsCount} / {teams.length}
          </span>
        </div>
      </div>

      {/* Permanent Admin-Only Refreshments QR Code */}
      <AdminEventQrCard type="refreshments" />

      <div className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#1E3A5F] bg-[#0B1322] text-xs uppercase text-[#BAE6FD]">
              <tr>
                <th className="px-4 py-3 font-mono">Team Code</th>
                <th className="px-4 py-3">Team Name</th>
                <th className="px-4 py-3 text-center font-mono">Team Size</th>
                {slots.map((s) => (
                  <th key={s} className="px-4 py-3 text-center">{s}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/60">
              {teams.map((t) => (
                <tr key={t.id} className="hover:bg-[#0F1B2E]/60">
                  <td className="px-4 py-3 font-mono text-xs text-[#38BDF8]">{t.team_code}</td>
                  <td className="px-4 py-3 font-semibold text-white">{t.name}</td>
                  <td className="px-4 py-3 text-center font-mono text-xs text-[#7DD3FC]">
                    {t.member_count ?? 0}
                  </td>
                  {slots.map((s) => {
                    const checked = Boolean(map[t.id]?.[s]);
                    return (
                      <td key={s} className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggle(t.id, s)}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-medium transition ${
                            checked
                              ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                              : 'border-[#1E3A5F] bg-[#060B14] text-[#BAE6FD] hover:border-[#38BDF8]/40'
                          }`}
                        >
                          {checked ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
                          {checked ? 'Issued' : 'Pending'}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function FoodTab({
  teams,
  initialClaims = {},
  flash,
}: {
  teams: TeamWithSize[];
  initialClaims?: Record<string, Record<string, boolean>>;
  flash?: (type: 'ok' | 'err', text: string) => void;
}) {
  const meals = ['Breakfast', 'Lunch', 'Dinner'];
  const { map, toggle, collectedTeamsCount } = useServerDistribution('food', initialClaims, flash);

  return (
    <div className="space-y-4">
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <UtensilsCrossed className="h-5 w-5 text-[#38BDF8]" />
          <div>
            <h2 className="font-display text-lg font-bold text-white">Food &amp; Meal Distribution</h2>
            <p className="text-xs text-[#BAE6FD]">Track Breakfast, Lunch, and Dinner coupons — saved directly to database.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge-mono rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1 text-[#7DD3FC]">
            Total Available Teams: {teams.length}
          </span>
          <span className="badge-mono rounded-full border border-emerald-400/50 bg-emerald-500/15 px-3 py-1 text-emerald-300">
            Collected: {collectedTeamsCount} / {teams.length}
          </span>
        </div>
      </div>

      {/* Permanent Admin-Only Food QR Code */}
      <AdminEventQrCard type="food" />

      <div className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#1E3A5F] bg-[#0B1322] text-xs uppercase text-[#BAE6FD]">
              <tr>
                <th className="px-4 py-3 font-mono">Team Code</th>
                <th className="px-4 py-3">Team Name</th>
                <th className="px-4 py-3 text-center font-mono">Team Size</th>
                {meals.map((m) => (
                  <th key={m} className="px-4 py-3 text-center">{m}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/60">
              {teams.map((t) => (
                <tr key={t.id} className="hover:bg-[#0F1B2E]/60">
                  <td className="px-4 py-3 font-mono text-xs text-[#38BDF8]">{t.team_code}</td>
                  <td className="px-4 py-3 font-semibold text-white">{t.name}</td>
                  <td className="px-4 py-3 text-center font-mono text-xs text-[#7DD3FC]">
                    {t.member_count ?? 0}
                  </td>
                  {meals.map((m) => {
                    const checked = Boolean(map[t.id]?.[m]);
                    return (
                      <td key={m} className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggle(t.id, m)}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-medium transition ${
                            checked
                              ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                              : 'border-[#1E3A5F] bg-[#060B14] text-[#BAE6FD] hover:border-[#38BDF8]/40'
                          }`}
                        >
                          {checked ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
                          {checked ? 'Served' : 'Pending'}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function FeedbackTab({
  messages,
}: {
  messages: { id: string; full_name: string; email: string; subject: string; message: string; created_at: string }[];
}) {
  return (
    <div className="space-y-4">
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <MessageSquareHeart className="h-5 w-5 text-[#38BDF8]" />
          <div>
            <h2 className="font-display text-lg font-bold text-white">Participant Feedback &amp; Queries</h2>
            <p className="text-xs text-[#BAE6FD]">All feedback and contact submissions from the website.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge-mono rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1 text-[#7DD3FC]">
            {messages.length} Responses
          </span>
          <a
            href="/api/admin/reports?type=feedback&format=xlsx"
            className="btn-primary !py-1.5 !px-3.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" /> Download Excel
          </a>
        </div>
      </div>

      {messages.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-[#BAE6FD]">
          No feedback submitted yet.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {messages.map((m) => (
            <div key={m.id} className="glass-card rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="badge-mono text-[#38BDF8]">{m.subject}</span>
                <span className="font-mono text-[11px] text-[#7DD3FC]">{m.created_at.slice(0, 10)}</span>
              </div>
              <p className="text-sm font-bold text-white">{m.full_name}</p>
              <p className="font-mono text-xs text-[#BAE6FD]">{m.email}</p>
              <p className="pt-1 text-xs leading-relaxed text-[#E0F2FE]">{m.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
