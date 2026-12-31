import React, { useEffect, useState } from 'react';
import { Mail } from 'lucide-react';
import { TEAM_AUTH_EVENT, type ScheduleTeamInfo } from '@/lib/team-pass-types';

export default function SchedulePptUploadButton({
  initialTeam = null,
  contactEmail,
}: {
  initialTeam?: ScheduleTeamInfo | null;
  contactEmail: string;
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

  const subject = `GIZVERSE 2027 PPT Submission - ${team.teamName} (${team.registrationCode})`;
  const body = [
    'Hello GIZVERSE Team,',
    '',
    'Please find our team presentation (PPT / PPTX / PDF) attached.',
    '',
    `Team Name: ${team.teamName}`,
    `Team ID: ${team.isTestAccount ? 'test@id' : team.registrationCode}`,
    `Team Members: ${team.isTestAccount ? 4 : team.memberCount}`,
    '',
    'Project Title: ',
    'Problem Statement: ',
    '',
    'Thanks & Regards,',
    team.teamName,
  ].join('\n');

  const mailtoHref = `mailto:${encodeURIComponent(contactEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#1E3A5F]/70 pt-3.5">
      <span className="text-[11px] text-[#BAE6FD]/80">
        {team.isTestAccount
          ? `Test mode · Email PPT to ${contactEmail}`
          : `Email your PPT/PDF to ${contactEmail}`}
      </span>
      <a
        href={mailtoHref}
        className="inline-flex items-center gap-2 rounded-xl border border-[#38BDF8]/50 bg-[#0EA5E9]/15 px-3.5 py-2 text-xs font-semibold text-[#7DD3FC] shadow-[0_0_20px_-8px_rgba(56,189,248,0.65)] transition hover:bg-[#0EA5E9]/25 hover:text-white"
      >
        <Mail className="h-3.5 w-3.5" />
        Upload PPT
      </a>
    </div>
  );
}
