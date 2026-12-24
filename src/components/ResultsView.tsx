import { useEffect, useMemo, useState } from 'react';
import { Trophy, Award, Medal, Search, Lock, Sparkles, Clock } from 'lucide-react';
import type { EvaluationWindowInfo } from '@/lib/event-window';

interface ShortlistItem {
  id: string;
  team_name: string;
  team_code: string;
  college: string;
  project_title: string;
  category_name: string;
  status: string;
}

interface WinnerItem {
  id: string;
  prize_category: 'first_prize' | 'second_prize' | 'third_prize' | 'special_award';
  award_title: string;
  prize_amount: string;
  team_name: string;
  college: string;
  project_title: string;
  team_members: string[];
  project_description: string;
  project_image_url?: string | null;
}

interface Props {
  evaluationWindow: EvaluationWindowInfo;
  timezone: string;
  shortlistPublished: boolean;
  winnersPublished: boolean;
  shortlisted: ShortlistItem[];
  winners: WinnerItem[];
}

export default function ResultsView({
  evaluationWindow,
  timezone,
  shortlistPublished,
  winnersPublished,
  shortlisted,
  winners,
}: Props) {
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('all');
  const [countdownText, setCountdownText] = useState('');

  useEffect(() => {
    const update = () => {
      const target = evaluationWindow.state === 'not_started'
        ? evaluationWindow.startMs
        : evaluationWindow.endMs;
      const diff = target - Date.now();
      if (!Number.isFinite(target) || diff <= 0) {
        setCountdownText('00h 00m 00s');
        return;
      }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff / 3600000) % 24);
      const m = Math.floor((diff / 60000) % 60);
      const s = Math.floor((diff / 1000) % 60);
      setCountdownText(
        `${d > 0 ? `${d}d ` : ''}${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`,
      );
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [evaluationWindow.state, evaluationWindow.startMs, evaluationWindow.endMs]);

  const startFormatted = (() => {
    try {
      return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone }).format(new Date(evaluationWindow.startIso));
    } catch { return evaluationWindow.startIso; }
  })();
  const endFormatted = (() => {
    try {
      return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone }).format(new Date(evaluationWindow.endIso));
    } catch { return evaluationWindow.endIso; }
  })();

  const categories = useMemo(
    () => Array.from(new Set(shortlisted.map((s) => s.category_name))).sort(),
    [shortlisted],
  );

  const filteredShortlist = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shortlisted.filter((s) => {
      if (cat !== 'all' && s.category_name !== cat) return false;
      if (!q) return true;
      return (
        s.team_name.toLowerCase().includes(q) ||
        s.team_code.toLowerCase().includes(q) ||
        s.college.toLowerCase().includes(q) ||
        s.project_title.toLowerCase().includes(q)
      );
    });
  }, [shortlisted, search, cat]);

  const first = winners.find((w) => w.prize_category === 'first_prize');
  const second = winners.find((w) => w.prize_category === 'second_prize');
  const third = winners.find((w) => w.prize_category === 'third_prize');
  const specials = winners.filter((w) => w.prize_category === 'special_award');

  return (
    <div className="space-y-12">
      {/* Live Evaluation Window Status Banner */}
      <div className="glass-card glow-border flex flex-col items-start justify-between gap-4 rounded-2xl p-6 md:flex-row md:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#0EA5E9]/40 bg-[#0EA5E9]/10 text-[#38BDF8]">
            {evaluationWindow.isOpen ? <Clock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
          </div>
          <div>
            <p className="badge-mono text-[#38BDF8]">
              {evaluationWindow.state === 'open'
                ? `Evaluation Portal Open (${evaluationWindow.durationHours}H Live Event)`
                : evaluationWindow.state === 'not_started'
                  ? 'Evaluation Portal Locked — Opens on Event Start Date'
                  : 'Evaluation Window Ended'}
            </p>
            <p className="mt-1 text-sm text-[#F0F9FF]">{evaluationWindow.message}</p>
            <p className="mt-1 font-mono text-xs text-[#BAE6FD]">
              Window: {startFormatted} → {endFormatted} ({timezone})
            </p>
          </div>
        </div>
        {evaluationWindow.state !== 'ended' && (
          <div className="rounded-xl border border-[#0EA5E9]/35 bg-[#060B14]/80 px-4 py-2.5 text-center">
            <p className="badge-mono text-[#E0F2FE]">
              {evaluationWindow.state === 'not_started' ? 'Opens In' : 'Closes In'}
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#7DD3FC]">
              {countdownText || '—'}
            </p>
          </div>
        )}
      </div>

      {/* Winners Podium */}
      <section>
        <div className="mb-6 flex items-center gap-2.5">
          <Trophy className="h-6 w-6 text-[#38BDF8]" />
          <h2 className="text-2xl font-bold text-[#FFFFFF] sm:text-3xl">Winners Showcase</h2>
        </div>

        {!winnersPublished ? (
          <div className="glass-card flex flex-col items-center justify-center gap-3 rounded-2xl p-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#1E3A5F] bg-[#0B1322] text-[#0EA5E9]">
              <Lock className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold text-[#FFFFFF]">Final Winners Not Published Yet</h3>
            <p className="max-w-lg text-sm text-[#BAE6FD]">
              Final evaluation results require explicit administrator authorization before being published here.
              Check back after the judging and valedictory ceremony!
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid items-end gap-6 lg:grid-cols-3">
              {/* 2nd Prize */}
              {second && (
                <div className="glass-card order-2 rounded-2xl border-[#E0F2FE]/45 p-6 lg:order-1">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="badge-mono inline-flex items-center gap-1 text-[#7DD3FC]">
                      <Medal className="h-4 w-4" /> Second Prize
                    </span>
                    <span className="font-mono text-sm font-bold text-[#FFFFFF]">{second.prize_amount}</span>
                  </div>
                  <h3 className="text-xl font-bold text-[#FFFFFF]">{second.team_name}</h3>
                  <p className="text-xs text-[#BAE6FD]">{second.college}</p>
                  <p className="mt-3 text-sm font-semibold text-[#F0F9FF]">{second.project_title}</p>
                  <p className="mt-2 text-xs leading-relaxed text-[#BAE6FD]">{second.project_description}</p>
                  <p className="mt-3 font-mono text-[11px] text-[#7DD3FC]">
                    Team: {second.team_members.join(', ')}
                  </p>
                </div>
              )}

              {/* 1st Prize */}
              {first && (
                <div className="glass-card glow-border order-1 rounded-2xl p-7 lg:order-2 lg:-translate-y-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="badge-mono inline-flex items-center gap-1 text-[#38BDF8]">
                      <Trophy className="h-4 w-4" /> First Prize
                    </span>
                    <span className="font-mono text-base font-bold text-[#38BDF8]">{first.prize_amount}</span>
                  </div>
                  <h3 className="text-gradient-brand text-2xl font-bold">{first.team_name}</h3>
                  <p className="text-xs text-[#E0F2FE]">{first.college}</p>
                  <p className="mt-3 text-base font-semibold text-[#7DD3FC]">{first.project_title}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[#E0F2FE]">{first.project_description}</p>
                  <p className="mt-4 font-mono text-[11px] text-[#BAE6FD]">
                    Team: {first.team_members.join(', ')}
                  </p>
                </div>
              )}

              {/* 3rd Prize */}
              {third && (
                <div className="glass-card order-3 rounded-2xl border-[#0284C7]/45 p-6">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="badge-mono inline-flex items-center gap-1 text-[#F0F9FF]">
                      <Award className="h-4 w-4" /> Third Prize
                    </span>
                    <span className="font-mono text-sm font-bold text-[#FFFFFF]">{third.prize_amount}</span>
                  </div>
                  <h3 className="text-xl font-bold text-[#FFFFFF]">{third.team_name}</h3>
                  <p className="text-xs text-[#BAE6FD]">{third.college}</p>
                  <p className="mt-3 text-sm font-semibold text-[#7DD3FC]">{third.project_title}</p>
                  <p className="mt-2 text-xs leading-relaxed text-[#BAE6FD]">{third.project_description}</p>
                  <p className="mt-3 font-mono text-[11px] text-[#7DD3FC]">
                    Team: {third.team_members.join(', ')}
                  </p>
                </div>
              )}
            </div>

            {specials.length > 0 && (
              <div className="grid gap-4 md:grid-cols-2">
                {specials.map((s) => (
                  <div key={s.id} className="glass-card rounded-2xl p-5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="badge-mono inline-flex items-center gap-1 text-[#38BDF8]">
                        <Sparkles className="h-3.5 w-3.5" /> {s.award_title}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#38BDF8]">{s.prize_amount}</span>
                    </div>
                    <h4 className="text-lg font-bold text-[#FFFFFF]">
                      {s.team_name} <span className="text-xs font-normal text-[#BAE6FD]">· {s.college}</span>
                    </h4>
                    <p className="mt-1 text-sm font-medium text-[#7DD3FC]">{s.project_title}</p>
                    <p className="mt-1.5 text-xs text-[#BAE6FD]">{s.project_description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Shortlisted Teams */}
      <section>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-2xl font-bold text-[#FFFFFF]">Shortlisted Teams</h2>
          {shortlistPublished && (
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7DD3FC]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search team or college..."
                  className="input-cyber !w-60 pl-9 !py-2"
                />
              </div>
              <select
                value={cat}
                onChange={(e) => setCat(e.target.value)}
                className="input-cyber !w-auto !py-2"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {!shortlistPublished ? (
          <div className="glass-card flex flex-col items-center gap-2.5 rounded-2xl p-10 text-center">
            <Lock className="h-5 w-5 text-[#E0F2FE]" />
            <p className="font-semibold text-[#FFFFFF]">Preliminary Shortlist Under Review</p>
            <p className="max-w-md text-xs text-[#BAE6FD]">
              Shortlisted teams will appear here once approved and published by the event administrators.
            </p>
          </div>
        ) : (
          <div className="glass-card overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#1E3A5F] bg-[#0B1322]/80 text-xs uppercase text-[#BAE6FD]">
                  <tr>
                    <th className="px-4 py-3 font-mono">Team ID</th>
                    <th className="px-4 py-3">Team Name</th>
                    <th className="px-4 py-3">College</th>
                    <th className="px-4 py-3">Project Title</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A5F]/60">
                  {filteredShortlist.map((row) => (
                    <tr key={row.id} className="hover:bg-[#0F1B2E]/50">
                      <td className="px-4 py-3 font-mono text-xs text-[#7DD3FC]">{row.team_code}</td>
                      <td className="px-4 py-3 font-semibold text-[#FFFFFF]">{row.team_name}</td>
                      <td className="px-4 py-3 text-[#E0F2FE]">{row.college}</td>
                      <td className="px-4 py-3 text-[#E0F2FE]">{row.project_title}</td>
                      <td className="px-4 py-3 text-xs text-[#BAE6FD]">{row.category_name}</td>
                      <td className="px-4 py-3">
                        <span className="badge-mono rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2.5 py-0.5 text-[#38BDF8]">
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {filteredShortlist.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#BAE6FD]">
                        No shortlisted teams match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
