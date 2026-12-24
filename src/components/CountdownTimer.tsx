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

  const effectiveTargetIso = '2027-01-28T23:59:00+05:30';

  useEffect(() => {
    setRem(computeRemaining(effectiveTargetIso));
    const id = setInterval(() => setRem(computeRemaining(effectiveTargetIso)), 1000);
    return () => clearInterval(id);
  }, [targetDateIso]);

  const formattedDeadline = '28 Jan 2027';

  const cells = [
    { label: 'Days', value: String(rem.days).padStart(2, '0'), color: 'text-white' },
    { label: 'Hours', value: String(rem.hours).padStart(2, '0'), color: 'text-[#7DD3FC]' },
    { label: 'Minutes', value: String(rem.minutes).padStart(2, '0'), color: 'text-white' },
    { label: 'Seconds', value: String(rem.seconds).padStart(2, '0'), color: 'text-[#38BDF8]' },
  ];

  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className="mb-4 font-display text-lg font-bold tracking-wide text-white uppercase sm:text-xl">
        Registration Closed
      </p>
      <div className="grid grid-cols-4 gap-2 sm:gap-4">
        {cells.map((c) => (
          <div
            key={c.label}
            className="rounded-xl border border-[#1E3A5F] bg-[#060B14]/80 px-2 py-3 text-center sm:px-4 sm:py-4"
          >
            <div className={`font-mono text-2xl font-bold tabular-nums sm:text-4xl ${c.color}`}>
              {c.value}
            </div>
            <div className="badge-mono mt-1.5 text-[10px] text-[#BAE6FD] sm:text-[11px]">{c.label}</div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-center gap-2 font-mono text-xs text-[#BAE6FD]">
        <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />
        <span>Registration Closed Date: {formattedDeadline}</span>
      </div>
    </div>
  );
}
