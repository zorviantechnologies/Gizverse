import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Mail, Clock, Lock, Eye, X, Lightbulb } from 'lucide-react';
import { TEAM_AUTH_EVENT, type ScheduleTeamInfo } from '@/lib/team-pass-types';
import { formatDurationShort, getWindowState } from '@/lib/timeline-status';

export interface ScheduleProblemItem {
  id: string;
  problem_code: string;
  title: string;
  short_description: string;
  category_name: string;
  difficulty: string;
}

export default function SchedulePptUploadButton({
  initialTeam = null,
  contactEmail,
  startAt = null,
  endAt = null,
  problems = [],
}: {
  initialTeam?: ScheduleTeamInfo | null;
  contactEmail: string;
  startAt?: string | null;
  endAt?: string | null;
  problems?: ScheduleProblemItem[];
}) {
  const [team, setTeam] = useState<ScheduleTeamInfo | null>(initialTeam);
  const [windowInfo, setWindowInfo] = useState(() => getWindowState(startAt, endAt));
  const [viewOpen, setViewOpen] = useState(false);

  useEffect(() => {
    const onAuth = (ev: Event) => {
      const custom = ev as CustomEvent<ScheduleTeamInfo | null>;
      setTeam(custom.detail ?? null);
    };
    window.addEventListener(TEAM_AUTH_EVENT, onAuth);
    return () => window.removeEventListener(TEAM_AUTH_EVENT, onAuth);
  }, []);

  useEffect(() => {
    if (!startAt && !endAt) return;
    setWindowInfo(getWindowState(startAt, endAt));
    const id = window.setInterval(() => {
      setWindowInfo(getWindowState(startAt, endAt));
    }, 1000);
    return () => window.clearInterval(id);
  }, [startAt, endAt]);

  useEffect(() => {
    if (!viewOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [viewOpen]);

  const isTest = Boolean(team?.isTestAccount);
  const isOpen = isTest || windowInfo.state === 'open';
  const hasSchedule = Boolean(startAt || endAt);

  const subject = team
    ? `GIZVERSE 2027 PPT Submission - ${team.teamName} (${team.registrationCode})`
    : 'GIZVERSE 2027 PPT Submission';
  const body = team
    ? [
        'Hello GIZVERSE Team,',
        '',
        'Please find our team presentation (PPT / PPTX / PDF) attached.',
        '',
        `Team Name: ${team.teamName}`,
        `Team ID: ${isTest ? 'test@id' : team.registrationCode}`,
        `Team Members: ${isTest ? 4 : team.memberCount}`,
        '',
        'Project Title: ',
        'Problem Statement: ',
        '',
        'Thanks & Regards,',
        team.teamName,
      ].join('\n')
    : '';

  const mailtoHref = `mailto:${encodeURIComponent(contactEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const timerBadge = (() => {
    if (!hasSchedule) return null;
    if (windowInfo.state === 'before') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-yellow-400/45 bg-yellow-400/12 px-3 py-2 font-mono text-[11px] font-semibold tabular-nums text-yellow-300">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          Opens in {formatDurationShort(windowInfo.remainingMs)}
        </span>
      );
    }
    if (windowInfo.state === 'open' && endAt) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/12 px-3 py-2 font-mono text-[11px] font-semibold tabular-nums text-emerald-300 shadow-[0_0_16px_-8px_rgba(16,185,129,0.65)]">
          <Clock className="h-3.5 w-3.5 shrink-0 animate-pulse" />
          {formatDurationShort(windowInfo.remainingMs)}
        </span>
      );
    }
    if (windowInfo.state === 'ended') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#38BDF8]/45 bg-[#38BDF8]/12 px-3 py-2 font-mono text-[11px] font-semibold text-[#7DD3FC]">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          00h 00m 00s
        </span>
      );
    }
    return null;
  })();

  const viewButton = (
    <button
      type="button"
      onClick={() => setViewOpen(true)}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#7DD3FC]/45 bg-[#0B1F36]/80 px-3.5 py-2 text-xs font-semibold text-[#E0F2FE] transition hover:border-[#38BDF8] hover:bg-[#0EA5E9]/20 hover:text-white"
    >
      <Eye className="h-3.5 w-3.5 text-[#38BDF8]" />
      View
    </button>
  );

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#1E3A5F]/70 pt-3.5">
        <span className="text-[11px] text-[#BAE6FD]/80">
          {!team
            ? `${problems.length} problem statement${problems.length === 1 ? '' : 's'} available`
            : isTest
              ? `Test mode · Email PPT anytime to ${contactEmail}`
              : windowInfo.state === 'before'
                ? 'PPT submission has not started yet'
                : windowInfo.state === 'ended'
                  ? 'PPT submission window ended'
                  : `Email your PPT/PDF to ${contactEmail}`}
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {viewButton}
          {team && (
            <>
              {timerBadge}
              {isOpen ? (
                <a
                  href={mailtoHref}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#38BDF8]/50 bg-[#0EA5E9]/15 px-3.5 py-2 text-xs font-semibold text-[#7DD3FC] shadow-[0_0_20px_-8px_rgba(56,189,248,0.65)] transition hover:bg-[#0EA5E9]/25 hover:text-white"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Upload PPT
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className={`inline-flex cursor-not-allowed items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold opacity-90 ${
                    windowInfo.state === 'before'
                      ? 'border-yellow-400/40 bg-yellow-400/10 text-yellow-300'
                      : 'border-[#38BDF8]/40 bg-[#0B1F36]/90 text-[#7DD3FC]'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" />
                  {windowInfo.state === 'before' ? 'Not Started' : 'Ended'}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Live Problem Statements Viewer Modal */}
      {viewOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Problem Statements"
          onClick={() => setViewOpen(false)}
        >
          <div
            className="glass-card max-h-[85vh] w-full max-w-4xl space-y-5 overflow-y-auto rounded-3xl border border-[#38BDF8]/45 bg-[#060B14] p-6 shadow-[0_0_60px_-15px_rgba(56,189,248,0.45)] sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#1E3A5F] pb-4">
              <div>
                <p className="badge-mono text-[#38BDF8]">GIZVERSE 2027 Challenges</p>
                <h3 className="mt-1 font-display text-2xl font-bold text-white">
                  Problem Statements
                </h3>
                <p className="text-xs text-[#BAE6FD]">
                  Synced live with the Admin Panel ({problems.length} available).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewOpen(false)}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#1E3A5F] bg-[#0B1322] text-[#BAE6FD] transition hover:border-[#38BDF8] hover:text-white"
                aria-label="Close problem statements"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {problems.length === 0 ? (
              <div className="rounded-2xl border border-[#1E3A5F] bg-[#0B1322]/70 p-8 text-center text-sm text-[#BAE6FD]">
                No problem statements have been published yet.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {problems.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-[#1E3A5F] bg-[#0B1322]/85 p-5 space-y-2.5 transition hover:border-[#38BDF8]/50"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="badge-mono text-[#38BDF8]">
                        {p.problem_code} · {p.category_name}
                      </span>
                      <span className="rounded-full border border-[#1E3A5F] bg-[#060B14] px-2.5 py-0.5 font-mono text-[10px] text-[#7DD3FC]">
                        {p.difficulty}
                      </span>
                    </div>
                    <h4 className="flex items-start gap-2 text-base font-bold text-white">
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
                      {p.title}
                    </h4>
                    <p className="text-xs leading-relaxed text-[#E0F2FE]">
                      {p.short_description}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
