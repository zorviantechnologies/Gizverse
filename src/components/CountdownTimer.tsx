import React, { useEffect, useState } from 'react';
import { Clock, AlertTriangle } from 'lucide-react';

interface CountdownProps {
  targetDateIso: string;
  timezone: string;
  label?: string;
}

interface Remaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

function computeRemaining(iso: string): Remaining {
  const target = new Date(iso).getTime();
  const diff = target - Date.now();
  if (!Number.isFinite(target) || diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, expired: false };
}

export default function CountdownTimer({
  targetDateIso,
  timezone,
  label = 'Registration Closes In',
}: CountdownProps) {
  const [rem, setRem] = useState<Remaining>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    expired: false,
  });

  useEffect(() => {
    setRem(computeRemaining(targetDateIso));
    const id = setInterval(() => setRem(computeRemaining(targetDateIso)), 1000);
    return () => clearInterval(id);
  }, [targetDateIso]);

  const formattedDeadline = (() => {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: timezone || 'Asia/Kolkata',
      }).format(new Date(targetDateIso));
    } catch {
      return targetDateIso;
    }
  })();

  if (rem.expired) {
    return (
      <div className="glass-card glow-border mx-auto flex max-w-2xl flex-col items-center gap-3 rounded-2xl p-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E5C158]/15 text-amber-400">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h3 className="text-xl font-bold text-[#F1F5F9]">Registration Closed</h3>
        <p className="text-sm text-[#94A3B8]">
          The deadline ({formattedDeadline}) has passed. Registered teams can log in to manage submissions.
        </p>
      </div>
    );
  }

  const cells = [
    { label: 'Days', value: String(rem.days).padStart(2, '0'), color: 'text-[#E2E8F0]' },
    { label: 'Hours', value: String(rem.hours).padStart(2, '0'), color: 'text-[#FDE68A]' },
    { label: 'Minutes', value: String(rem.minutes).padStart(2, '0'), color: 'text-[#F1F5F9]' },
    { label: 'Seconds', value: String(rem.seconds).padStart(2, '0'), color: 'text-[#F5D061]' },
  ];

  return (
    <div className="glass-card glow-border mx-auto max-w-3xl rounded-2xl p-6 sm:p-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-[#CBD5E1]" />
          <span className="badge-mono text-[#CBD5E1]">{label}</span>
        </div>
        <span className="font-mono text-xs text-[#94A3B8]">
          Deadline: {formattedDeadline} ({timezone})
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {cells.map((c) => (
          <div
            key={c.label}
            className="rounded-xl border border-[#2F3545] bg-[#08090E]/80 px-4 py-4 text-center"
          >
            <div className={`font-mono text-3xl font-bold tabular-nums sm:text-4xl ${c.color}`}>
              {c.value}
            </div>
            <div className="badge-mono mt-1.5 text-[#94A3B8]">{c.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
