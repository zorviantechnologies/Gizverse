import React, { useEffect, useState } from 'react';
import { FileUp } from 'lucide-react';
import { TEAM_AUTH_EVENT, type ScheduleTeamInfo } from '@/lib/team-pass-types';

export default function SchedulePptUploadButton({
  initialTeam = null,
}: {
  initialTeam?: ScheduleTeamInfo | null;
}) {
  const [team, setTeam] = useState<ScheduleTeamInfo | null>(initialTeam);

  useEffect(() => {
    const onAuth = (ev: Event) => {
      const custom = ev as CustomEvent<ScheduleTeamInfo | null>;
      setTeam(custom.detail ?? null);
    };
    window.addEventListener(TEAM_AUTH_EVENT, onAuth);
    return () => window.removeEventListener(TEAM_AUTH_EVENT, onAuth);
  }, []);

  // Only displayed after logging in with a valid Team Login ID
  if (!team) return null;

  const href = `/ppt-submission?team=${encodeURIComponent(team.teamCode)}`;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#1E3A5F]/70 pt-3.5">
      <span className="text-[11px] text-[#BAE6FD]/80">
        {team.isTestAccount
          ? 'Test mode · Anytime PPT submission enabled'
          : 'Submit your presentation deck (PPT / PPTX / PDF)'}
      </span>
      <a
        href={href}
        className="inline-flex items-center gap-2 rounded-xl border border-[#38BDF8]/50 bg-[#0EA5E9]/15 px-3.5 py-2 text-xs font-semibold text-[#7DD3FC] shadow-[0_0_20px_-8px_rgba(56,189,248,0.65)] transition hover:bg-[#0EA5E9]/25 hover:text-white"
      >
        <FileUp className="h-3.5 w-3.5" />
        Upload PPT
      </a>
    </div>
  );
}
