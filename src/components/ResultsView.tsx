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
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E5C158]/40 bg-[#E5C158]/10 text-[#F5D061]">
            {evaluationWindow.isOpen ? <Clock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
          </div>
          <div>
            <p className="badge-mono text-[#F5D061]">
              {evaluationWindow.state === 'open'
                ? `Evaluation Portal Open (${evaluationWindow.durationHours}H Live Event)`
                : evaluationWindow.state === 'not_started'
                  ? 'Evaluation Portal Locked — Opens on Event Start Date'
                  : 'Evaluation Window Ended'}
            </p>
            <p className="mt-1 text-sm text-[#E2E8F0]">{evaluationWindow.message}</p>
            <p className="mt-1 font-mono text-xs text-[#94A3B8]">
              Window: {startFormatted} → {endFormatted} ({timezone})
            </p>
          </div>
        </div>
        {evaluationWindow.state !== 'ended' && (
          <div className="rounded-xl border border-[#E5C158]/35 bg-[#08090E]/80 px-4 py-2.5 text-center">
            <p className="badge-mono text-[#CBD5E1]">
              {evaluationWindow.state === 'not_started' ? 'Opens In' : 'Closes In'}
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#FDE68A]">
              {countdownText || '—'}
            </p>
          </div>
        )}
      </div>

      {/* Winners Podium */}
      <section>
        <div className="mb-6 flex items-center gap-2.5">
          <Trophy className="h-6 w-6 text-[#F5D061]" />
          <h2 className="text-2xl font-bold text-[#F1F5F9] sm:text-3xl">Winners Showcase</h2>
        </div>

        {!winnersPublished ? (
          <div className="glass-card flex flex-col items-center justify-center gap-3 rounded-2xl p-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#2F3545] bg-[#0F131D] text-[#E5C158]">
              <Lock className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold text-[#F1F5F9]">Final Winners Not Published Yet</h3>
            <p className="max-w-lg text-sm text-[#94A3B8]">
              Final evaluation results require explicit administrator authorization before being published here.
              Check back after the judging and valedictory ceremony!
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid items-end gap-6 lg:grid-cols-3">
              {/* 2nd Prize */}
              {second && (
                <div className="glass-card order-2 rounded-2xl border-[#CBD5E1]/45 p-6 lg:order-1">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="badge-mono inline-flex items-center gap-1 text-[#FDE68A]">
                      <Medal className="h-4 w-4" /> Second Prize
                    </span>
                    <span className="font-mono text-sm font-bold text-[#F1F5F9]">{second.prize_amount}</span>
                  </div>
                  <h3 className="text-xl font-bold text-[#F1F5F9]">{second.team_name}</h3>
                  <p className="text-xs text-[#94A3B8]">{second.college}</p>
                  <p className="mt-3 text-sm font-semibold text-[#E2E8F0]">{second.project_title}</p>
                  <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{second.project_description}</p>
                  <p className="mt-3 font-mono text-[11px] text-[#64748B]">
                    Team: {second.team_members.join(', ')}
                  </p>
                </div>
              )}

              {/* 1st Prize */}
              {first && (
                <div className="glass-card glow-border order-1 rounded-2xl p-7 lg:order-2 lg:-translate-y-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="badge-mono inline-flex items-center gap-1 text-[#F5D061]">
                      <Trophy className="h-4 w-4" /> First Prize
                    </span>
                    <span className="font-mono text-base font-bold text-[#F5D061]">{first.prize_amount}</span>
                  </div>
                  <h3 className="text-gradient-brand text-2xl font-bold">{first.team_name}</h3>
                  <p className="text-xs text-[#CBD5E1]">{first.college}</p>
                  <p className="mt-3 text-base font-semibold text-[#FDE68A]">{first.project_title}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">{first.project_description}</p>
                  <p className="mt-4 font-mono text-[11px] text-[#94A3B8]">
                    Team: {first.team_members.join(', ')}
                  </p>
                </div>
              )}

              {/* 3rd Prize */}
              {third && (
                <div className="glass-card order-3 rounded-2xl border-[#D4AF37]/45 p-6">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="badge-mono inline-flex items-center gap-1 text-[#E2E8F0]">
                      <Award className="h-4 w-4" /> Third Prize
                    </span>
                    <span className="font-mono text-sm font-bold text-[#F1F5F9]">{third.prize_amount}</span>
                  </div>
                  <h3 className="text-xl font-bold text-[#F1F5F9]">{third.team_name}</h3>
                  <p className="text-xs text-[#94A3B8]">{third.college}</p>
                  <p className="mt-3 text-sm font-semibold text-[#FDE68A]">{third.project_title}</p>
                  <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{third.project_description}</p>
                  <p className="mt-3 font-mono text-[11px] text-[#64748B]">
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
                      <span className="badge-mono inline-flex items-center gap-1 text-[#F5D061]">
                        <Sparkles className="h-3.5 w-3.5" /> {s.award_title}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#F5D061]">{s.prize_amount}</span>
                    </div>
                    <h4 className="text-lg font-bold text-[#F1F5F9]">
                      {s.team_name} <span className="text-xs font-normal text-[#94A3B8]">· {s.college}</span>
                    </h4>
                    <p className="mt-1 text-sm font-medium text-[#FDE68A]">{s.project_title}</p>
                    <p className="mt-1.5 text-xs text-[#94A3B8]">{s.project_description}</p>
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
          <h2 className="text-2xl font-bold text-[#F1F5F9]">Shortlisted Teams</h2>
          {shortlistPublished && (
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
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
            <Lock className="h-5 w-5 text-[#CBD5E1]" />
            <p className="font-semibold text-[#F1F5F9]">Preliminary Shortlist Under Review</p>
            <p className="max-w-md text-xs text-[#94A3B8]">
              Shortlisted teams will appear here once approved and published by the Tech Titans Association administrators.
            </p>
          </div>
        ) : (
          <div className="glass-card overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#2F3545] bg-[#0F131D]/80 text-xs uppercase text-[#94A3B8]">
                  <tr>
                    <th className="px-4 py-3 font-mono">Team ID</th>
                    <th className="px-4 py-3">Team Name</th>
                    <th className="px-4 py-3">College</th>
                    <th className="px-4 py-3">Project Title</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2F3545]/60">
                  {filteredShortlist.map((row) => (
                    <tr key={row.id} className="hover:bg-[#161B29]/50">
                      <td className="px-4 py-3 font-mono text-xs text-[#FDE68A]">{row.team_code}</td>
                      <td className="px-4 py-3 font-semibold text-[#F1F5F9]">{row.team_name}</td>
                      <td className="px-4 py-3 text-[#CBD5E1]">{row.college}</td>
                      <td className="px-4 py-3 text-[#CBD5E1]">{row.project_title}</td>
                      <td className="px-4 py-3 text-xs text-[#94A3B8]">{row.category_name}</td>
                      <td className="px-4 py-3">
                        <span className="badge-mono rounded-full border border-[#F5D061]/40 bg-[#F5D061]/10 px-2.5 py-0.5 text-[#F5D061]">
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {filteredShortlist.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#94A3B8]">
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
