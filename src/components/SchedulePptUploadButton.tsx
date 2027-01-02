import React, { useEffect, useState } from 'react';
import { Mail, Clock, Lock } from 'lucide-react';
import { TEAM_AUTH_EVENT, type ScheduleTeamInfo } from '@/lib/team-pass-types';
import { formatDurationShort, getWindowState } from '@/lib/timeline-status';

export default function SchedulePptUploadButton({
  initialTeam = null,
  contactEmail,
  startAt = null,
  endAt = null,
}: {
  initialTeam?: ScheduleTeamInfo | null;
  contactEmail: string;
  startAt?: string | null;
  endAt?: string | null;
}) {
  const [team, setTeam] = useState<ScheduleTeamInfo | null>(initialTeam);
  const [windowInfo, setWindowInfo] = useState(() => getWindowState(startAt, endAt));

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

  // Only displayed after logging in with a valid Team Login ID
  if (!team) return null;

  const isTest = Boolean(team.isTestAccount);
  const isOpen = isTest || windowInfo.state === 'open';

  const subject = `GIZVERSE 2027 PPT Submission - ${team.teamName} (${team.registrationCode})`;
  const body = [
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
  ].join('\n');

  const mailtoHref = `mailto:${encodeURIComponent(contactEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const hasSchedule = Boolean(startAt || endAt);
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

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#1E3A5F]/70 pt-3.5">
      <span className="text-[11px] text-[#BAE6FD]/80">
        {isTest
          ? `Test mode · Email PPT anytime to ${contactEmail}`
          : windowInfo.state === 'before'
            ? 'PPT submission has not started yet'
            : windowInfo.state === 'ended'
              ? 'PPT submission window ended'
              : `Email your PPT/PDF to ${contactEmail}`}
      </span>

      <div className="flex flex-wrap items-center gap-2">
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
      </div>
    </div>
  );
}
