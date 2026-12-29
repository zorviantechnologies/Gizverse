import React, { useEffect, useState } from 'react';
import { Coffee, UtensilsCrossed, MessageSquareHeart, Lightbulb, CheckCircle2, Circle } from 'lucide-react';
import type { ProblemCategory, ProblemStatement, Team } from '@/lib/types';
import { AdminEventQrCard } from './AdminEventQrCard';

export function ProblemStatementsTab({
  problems,
  categories,
  teams,
}: {
  problems: ProblemStatement[];
  categories: ProblemCategory[];
  teams: Team[];
}) {
  return (
    <div className="space-y-4">
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-white">Problem Statements</h2>
          <p className="text-xs text-[#BAE6FD]">All active problem statements and team selection counts.</p>
        </div>
        <span className="badge-mono rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1 text-[#38BDF8]">
          {problems.length} Challenges
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {problems.map((p) => {
          const cat = categories.find((c) => c.id === p.category_id);
          const count = teams.filter((t) => t.problem_statement_id === p.id).length;
          return (
            <div key={p.id} className="glass-card rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="badge-mono text-[#38BDF8]">{p.code} · {cat?.name ?? 'General'}</span>
                <span className="rounded-full border border-[#1E3A5F] bg-[#060B14] px-2.5 py-0.5 font-mono text-[11px] text-[#7DD3FC]">
                  {count} Teams
                </span>
              </div>
              <h3 className="flex items-start gap-2 text-base font-bold text-white">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
                {p.title}
              </h3>
              <p className="text-xs leading-relaxed text-[#BAE6FD]">{p.summary}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function useChecklistState(storageKey: string) {
  const [map, setMap] = useState<Record<string, Record<string, boolean>>>({});

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) setMap(JSON.parse(saved));
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  const toggle = (teamId: string, itemKey: string) => {
    setMap((prev) => {
      const next = {
        ...prev,
        [teamId]: {
          ...(prev[teamId] ?? {}),
          [itemKey]: !(prev[teamId]?.[itemKey] ?? false),
        },
      };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  return { map, toggle };
}

export function RefreshmentsTab({ teams }: { teams: Team[] }) {
  const slots = ['Morning Tea & Snacks', 'Afternoon Juice / Coffee', 'Evening Snacks'];
  const { map, toggle } = useChecklistState('gizverse_refreshments_v1');

  return (
    <div className="space-y-4">
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <Coffee className="h-5 w-5 text-[#38BDF8]" />
          <div>
            <h2 className="font-display text-lg font-bold text-white">Refreshments Tracking</h2>
            <p className="text-xs text-[#BAE6FD]">Mark team refreshments distribution during the event.</p>
          </div>
        </div>
        <span className="badge-mono text-[#7DD3FC]">{teams.length} Teams</span>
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
                  {slots.map((s) => {
                    const checked = Boolean(map[t.id]?.[s]);
                    return (
                      <td key={s} className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggle(t.id, s)}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-medium transition ${
                            checked
                              ? 'border-[#38BDF8]/60 bg-[#38BDF8]/15 text-[#38BDF8]'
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

export function FoodTab({ teams }: { teams: Team[] }) {
  const meals = ['Breakfast', 'Lunch', 'Dinner'];
  const { map, toggle } = useChecklistState('gizverse_food_v1');

  return (
    <div className="space-y-4">
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <UtensilsCrossed className="h-5 w-5 text-[#38BDF8]" />
          <div>
            <h2 className="font-display text-lg font-bold text-white">Food & Meal Distribution</h2>
            <p className="text-xs text-[#BAE6FD]">Track Breakfast, Lunch, and Dinner coupons per team.</p>
          </div>
        </div>
        <span className="badge-mono text-[#7DD3FC]">{teams.length} Teams</span>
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
                  {meals.map((m) => {
                    const checked = Boolean(map[t.id]?.[m]);
                    return (
                      <td key={m} className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggle(t.id, m)}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-medium transition ${
                            checked
                              ? 'border-[#38BDF8]/60 bg-[#38BDF8]/15 text-[#38BDF8]'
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
            <h2 className="font-display text-lg font-bold text-white">Participant Feedback & Queries</h2>
            <p className="text-xs text-[#BAE6FD]">All feedback and contact submissions from the website.</p>
          </div>
        </div>
        <span className="badge-mono text-[#7DD3FC]">{messages.length} Responses</span>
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
