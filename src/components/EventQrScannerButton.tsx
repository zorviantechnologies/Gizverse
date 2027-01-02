import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import jsQR from 'jsqr';
import {
  Camera,
  CheckCircle2,
  Clock,
  Coffee,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
  Sparkles,
  Timer,
  Users,
  UtensilsCrossed,
  X,
  AlertCircle,
} from 'lucide-react';
import type { PassEventType } from '@/lib/event-pass-types';
import { TEAM_AUTH_EVENT, type ScheduleTeamInfo } from '@/lib/team-pass-types';
import { formatDurationShort, getWindowState } from '@/lib/timeline-status';

const CLAIMED_STORAGE_KEY = 'gizverse_event_pass_claimed_v1';

interface IssuedToken {
  eventType: PassEventType;
  label: string;
  tokenTitle: string;
  tokenCode: string;
  locationNote: string;
  teamIdDisplay: string;
  teamMemberCount: number;
  isTestAccount?: boolean;
  issuedAt: number;
  expiresAt: number;
  durationSeconds: number;
  unlockVersion?: number;
}

type ClaimedEntry = {
  claimedAt: number;
  unlockVersion?: number;
};

type ClaimedMap = Record<string, ClaimedEntry>;

function storageKeyFor(eventType: PassEventType, loginId: string): string {
  return `${loginId.toUpperCase()}:${eventType}`;
}

function readClaimedMap(): ClaimedMap {
  try {
    const raw = localStorage.getItem(CLAIMED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ClaimedMap) : {};
  } catch {
    return {};
  }
}

function markEventClaimed(eventType: PassEventType, loginId: string, unlockVersion: number): void {
  try {
    const map = readClaimedMap();
    map[storageKeyFor(eventType, loginId)] = { claimedAt: Date.now(), unlockVersion };
    localStorage.setItem(CLAIMED_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

function clearEventClaimed(eventType: PassEventType, loginId: string): void {
  try {
    const map = readClaimedMap();
    const scopedKey = storageKeyFor(eventType, loginId);
    let changed = false;
    if (map[scopedKey]) {
      delete map[scopedKey];
      changed = true;
    }
    if (map[eventType]) {
      delete map[eventType];
      changed = true;
    }
    if (changed) {
      localStorage.setItem(CLAIMED_STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

function isLockedForVersion(entry: ClaimedEntry | undefined, serverVersion: number): boolean {
  if (!entry) return false;
  // Entries created before unlock versioning default to version 1 so they stay locked until admin unlocks (version 2+).
  const lockedVersion = typeof entry.unlockVersion === 'number' ? entry.unlockVersion : 1;
  return serverVersion <= lockedVersion;
}

const EVENT_BUTTON_STYLE: Record<
  PassEventType,
  {
    btn: string;
    label: string;
    accentText: string;
    frameBorder: string;
    scanLine: string;
    panelBg: string;
    orbGlow: string;
    dividerLine: string;
    pillClass: string;
    dotClass: string;
    iconShell: string;
    haloBg: string;
    reticleGlow: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  checkin: {
    btn: 'border-[#38BDF8]/50 bg-[#0EA5E9]/15 text-[#7DD3FC] hover:bg-[#0EA5E9]/25 hover:text-white shadow-[0_0_20px_-8px_rgba(56,189,248,0.65)]',
    label: 'Scan Check-in QR',
    accentText: 'text-[#38BDF8]',
    frameBorder: 'border-[#38BDF8]',
    scanLine: 'bg-gradient-to-r from-transparent via-[#7DD3FC] to-transparent shadow-[0_0_18px_rgba(56,189,248,0.95)]',
    panelBg: 'bg-gradient-to-b from-[#071A30] via-[#081526] to-[#040B14]',
    orbGlow: 'bg-[#38BDF8]/25',
    dividerLine: 'bg-gradient-to-r from-transparent via-[#38BDF8] to-transparent shadow-[0_0_20px_#38BDF8]',
    pillClass: 'border-[#38BDF8]/45 bg-[#38BDF8]/12 text-[#BAE6FD]',
    dotClass: 'bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]',
    iconShell: 'border-[#38BDF8]/60 bg-[#0EA5E9]/20 text-[#7DD3FC] shadow-[0_0_32px_rgba(56,189,248,0.45)]',
    haloBg: 'bg-[#38BDF8]/30',
    reticleGlow: 'shadow-[0_0_0_9999px_rgba(3,8,16,0.42),0_0_32px_rgba(56,189,248,0.22)]',
    Icon: QrCode,
  },
  refreshments: {
    btn: 'border-[#F59E0B]/55 bg-[#F59E0B]/15 text-[#FCD34D] hover:bg-[#F59E0B]/25 hover:text-white shadow-[0_0_20px_-8px_rgba(245,158,11,0.65)]',
    label: 'Scan Refreshments QR',
    accentText: 'text-[#FBBF24]',
    frameBorder: 'border-[#FBBF24]',
    scanLine: 'bg-gradient-to-r from-transparent via-[#FDE68A] to-transparent shadow-[0_0_18px_rgba(251,191,36,0.95)]',
    panelBg: 'bg-gradient-to-b from-[#2A1908] via-[#1C1107] to-[#0C0805]',
    orbGlow: 'bg-[#F59E0B]/25',
    dividerLine: 'bg-gradient-to-r from-transparent via-[#FBBF24] to-transparent shadow-[0_0_20px_#F59E0B]',
    pillClass: 'border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#FDE68A]',
    dotClass: 'bg-[#FBBF24] shadow-[0_0_8px_#FBBF24]',
    iconShell: 'border-[#FBBF24]/60 bg-[#F59E0B]/20 text-[#FCD34D] shadow-[0_0_32px_rgba(245,158,11,0.45)]',
    haloBg: 'bg-[#F59E0B]/30',
    reticleGlow: 'shadow-[0_0_0_9999px_rgba(12,7,3,0.44),0_0_32px_rgba(245,158,11,0.25)]',
    Icon: Coffee,
  },
  food: {
    btn: 'border-[#10B981]/55 bg-[#10B981]/15 text-[#6EE7B7] hover:bg-[#10B981]/25 hover:text-white shadow-[0_0_20px_-8px_rgba(16,185,129,0.65)]',
    label: 'Scan Food QR',
    accentText: 'text-[#34D399]',
    frameBorder: 'border-[#34D399]',
    scanLine: 'bg-gradient-to-r from-transparent via-[#A7F3D0] to-transparent shadow-[0_0_18px_rgba(52,211,153,0.95)]',
    panelBg: 'bg-gradient-to-b from-[#07241A] via-[#061812] to-[#040B09]',
    orbGlow: 'bg-[#10B981]/25',
    dividerLine: 'bg-gradient-to-r from-transparent via-[#34D399] to-transparent shadow-[0_0_20px_#10B981]',
    pillClass: 'border-[#10B981]/50 bg-[#10B981]/15 text-[#A7F3D0]',
    dotClass: 'bg-[#34D399] shadow-[0_0_8px_#34D399]',
    iconShell: 'border-[#34D399]/60 bg-[#10B981]/20 text-[#6EE7B7] shadow-[0_0_32px_rgba(16,185,129,0.45)]',
    haloBg: 'bg-[#10B981]/30',
    reticleGlow: 'shadow-[0_0_0_9999px_rgba(3,12,9,0.44),0_0_32px_rgba(16,185,129,0.25)]',
    Icon: UtensilsCrossed,
  },
};

function FullScreenToken({
  token,
  remainingMs,
  onClose,
}: {
  token: IssuedToken;
  remainingMs: number;
  onClose: () => void;
}) {
  const isUnlimited = Boolean(token.isTestAccount);
  const totalMs = token.durationSeconds * 1000;
  const pct = Math.max(0, Math.min(100, (remainingMs / totalMs) * 100));
  const secondsLeft = Math.max(0, Math.ceil(remainingMs / 1000));
  const issuedTime = new Date(token.issuedAt).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  if (token.eventType === 'checkin') {
    // Ticket Design 1: Electric Cyan / Deep Navy Check-in Boarding Ticket (no close/cancel, no token code or venue text)
    return (
      <div className="relative flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#040D1A] via-[#071A30] to-[#030912] p-5 sm:p-8">
        {/* Ambient background glow */}
        <div className="qr-halo-pulse pointer-events-none absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#38BDF8]/20 blur-[110px]" aria-hidden="true" />

        {/* Outer Ticket Silhouette */}
        <div className="relative w-full max-w-sm drop-shadow-[0_28px_65px_rgba(14,165,233,0.42)]">
          <div className="relative overflow-hidden rounded-[28px] border-2 border-[#38BDF8]/60 bg-gradient-to-b from-[#0A2544] via-[#07182D] to-[#050F1E]">
            {/* Top stub bar */}
            <div className="relative bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#38BDF8] px-6 pb-6 pt-6 text-center text-[#041426]">
              {isUnlimited && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close token"
                  className="absolute right-3.5 top-3.5 cursor-pointer rounded-full bg-[#041426]/20 p-2 text-[#041426] transition hover:bg-[#041426]/35"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#041426]/15 text-[#041426] shadow-inner">
                <ShieldCheck className="h-9 w-9" />
              </div>
              <p className="mt-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.26em] text-[#041426]/80">
                GIZVERSE 2027 · Entry Ticket
              </p>
              <h2 className="mt-1 font-display text-3xl font-black tracking-wide text-[#03101F]">
                {token.tokenTitle}
              </h2>
            </div>

            {/* Perforated tear-off divider with real left & right ticket notches */}
            <div className="relative flex items-center bg-[#07182D]">
              <span className=" -ml-4 h-8 w-8 shrink-0 rounded-full border-r-2 border-[#38BDF8]/60 bg-[#051224]" />
              <div className="w-full border-t-2 border-dashed border-[#38BDF8]/50" />
              <span className=" -mr-4 h-8 w-8 shrink-0 rounded-full border-l-2 border-[#38BDF8]/60 bg-[#051224]" />
            </div>

            {/* Ticket Body */}
            <div className="space-y-5 px-6 pb-6 pt-3 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-4 py-1 font-mono text-[11px] font-bold uppercase tracking-widest text-[#7DD3FC]">
                <CheckCircle2 className="h-3.5 w-3.5" /> Entry Verified
              </span>

              {/* Team ID & Team Members */}
              <div className="grid grid-cols-2 gap-3 text-left">
                <div className="rounded-2xl border border-[#38BDF8]/35 bg-[#0B223C]/90 px-4 py-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#7DD3FC]/85">
                    Team ID
                  </p>
                  <p className="mt-1 truncate font-mono text-base font-black text-white">
                    {token.teamIdDisplay}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#38BDF8]/35 bg-[#0B223C]/90 px-4 py-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#7DD3FC]/85">
                    Team Members
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-base font-black text-white">
                    <Users className="h-4 w-4 text-[#38BDF8]" />
                    {token.teamMemberCount}
                  </p>
                </div>
              </div>

              {/* Ticket barcode graphic */}
              <div className="mx-auto flex h-8 w-52 items-center justify-center gap-[3px] opacity-75" aria-hidden="true">
                {[2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 1, 3, 1].map((w, i) => (
                  <span
                    key={i}
                    className="h-full rounded-sm bg-[#7DD3FC]"
                    style={{ width: `${w * 2}px`, opacity: i % 3 === 0 ? 1 : 0.5 }}
                  />
                ))}
              </div>
            </div>

            {/* Ticket Bottom Stub with Countdown (or manual Close for test login only) */}
            <div className="space-y-2.5 border-t border-dashed border-[#38BDF8]/40 bg-[#040C18]/90 px-6 py-5">
              {isUnlimited ? (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[#BAE6FD]/80">Issued {issuedTime}</span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#38BDF8]/45 bg-[#38BDF8]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#7DD3FC]">
                      Test Mode · No Timer
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/55 bg-[#0EA5E9]/20 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#0EA5E9]/35"
                  >
                    <X className="h-3.5 w-3.5" /> Close Token
                  </button>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[#BAE6FD]/80">Issued {issuedTime}</span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#38BDF8]/20 px-3 py-0.5 font-mono font-bold text-[#7DD3FC]">
                      <Timer className="h-3.5 w-3.5" /> {secondsLeft}s left
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0F2742]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0EA5E9] to-[#7DD3FC] transition-all duration-100"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-center text-[11px] text-[#BAE6FD]/70">
                    Closes automatically when the timer ends.
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Bottom scalloped ticket teeth */}
          <div className="relative -mt-2 flex justify-around px-4" aria-hidden="true">
            {Array.from({ length: 11 }).map((_, i) => (
              <span key={i} className="h-4 w-4 rounded-full bg-[#040E1C]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (token.eventType === 'refreshments') {
    // Ticket Design 2: Warm Amber / Espresso Refreshments Voucher Ticket (no close/cancel, no token code or venue text)
    return (
      <div className="relative flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#160D05] via-[#261609] to-[#0E0804] p-5 sm:p-8">
        {/* Ambient background glow */}
        <div className="qr-halo-pulse pointer-events-none absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F59E0B]/20 blur-[110px]" aria-hidden="true" />

        {/* Outer Ticket Silhouette */}
        <div className="relative w-full max-w-sm drop-shadow-[0_28px_65px_rgba(245,158,11,0.42)]">
          <div className="relative overflow-hidden rounded-[28px] border-2 border-[#FBBF24]/65 bg-gradient-to-b from-[#2E1B0A] via-[#1F1207] to-[#120A04]">
            {/* Top stub banner */}
            <div className="relative bg-gradient-to-r from-[#D97706] via-[#F59E0B] to-[#FBBF24] px-6 pb-6 pt-6 text-center text-[#241203]">
              {isUnlimited && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close token"
                  className="absolute right-3.5 top-3.5 cursor-pointer rounded-full bg-[#241203]/20 p-2 text-[#241203] transition hover:bg-[#241203]/35"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#241203]/15 text-[#241203] shadow-inner">
                <Coffee className="h-9 w-9" />
              </div>
              <p className="mt-2.5 inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.26em] text-[#241203]/85">
                <Sparkles className="h-3 w-3" /> GIZVERSE 2027 · Café Ticket
              </p>
              <h2 className="mt-1 font-display text-3xl font-black tracking-wide text-[#1C0D02]">
                {token.tokenTitle}
              </h2>
            </div>

            {/* Perforated tear-off divider with real left & right ticket notches */}
            <div className="relative flex items-center bg-[#1F1207]">
              <span className="-ml-4 h-8 w-8 shrink-0 rounded-full border-r-2 border-[#FBBF24]/65 bg-[#190F06]" />
              <div className="w-full border-t-2 border-dashed border-[#FBBF24]/55" />
              <span className="-mr-4 h-8 w-8 shrink-0 rounded-full border-l-2 border-[#FBBF24]/65 bg-[#190F06]" />
            </div>

            {/* Ticket Body */}
            <div className="space-y-5 px-6 pb-6 pt-3 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/55 bg-[#F59E0B]/15 px-4 py-1 font-mono text-[11px] font-bold uppercase tracking-widest text-[#FDE68A]">
                <CheckCircle2 className="h-3.5 w-3.5" /> Valid Ticket
              </span>

              {/* Team ID & Team Members */}
              <div className="grid grid-cols-2 gap-3 text-left">
                <div className="rounded-2xl border border-[#F59E0B]/40 bg-[#2A1909]/95 px-4 py-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#FBBF24]/90">
                    Team ID
                  </p>
                  <p className="mt-1 truncate font-mono text-base font-black text-[#FEF3C7]">
                    {token.teamIdDisplay}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#F59E0B]/40 bg-[#2A1909]/95 px-4 py-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#FBBF24]/90">
                    Team Members
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-base font-black text-[#FEF3C7]">
                    <Users className="h-4 w-4 text-[#FBBF24]" />
                    {token.teamMemberCount}
                  </p>
                </div>
              </div>

              <p className="text-xs text-[#FDE68A]/80">Beverage &amp; Snacks Break Pass</p>
            </div>

            {/* Ticket Bottom Stub with Countdown (or manual Close for test login only) */}
            <div className="space-y-2.5 border-t border-dashed border-[#FBBF24]/45 bg-[#120A03]/90 px-6 py-5">
              {isUnlimited ? (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[#FDE68A]/80">Issued {issuedTime}</span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#F59E0B]/50 bg-[#F59E0B]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#FCD34D]">
                      Test Mode · No Timer
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#F59E0B]/55 bg-[#F59E0B]/20 px-4 py-2.5 text-xs font-bold text-[#FEF3C7] transition hover:bg-[#F59E0B]/35"
                  >
                    <X className="h-3.5 w-3.5" /> Close Token
                  </button>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[#FDE68A]/80">Issued {issuedTime}</span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F59E0B]/25 px-3 py-0.5 font-mono font-bold text-[#FCD34D]">
                      <Timer className="h-3.5 w-3.5" /> {secondsLeft}s left
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#3B2410]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#D97706] via-[#F59E0B] to-[#FDE68A] transition-all duration-100"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-center text-[11px] text-[#FDE68A]/70">
                    Closes automatically when the timer ends.
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Bottom scalloped ticket teeth */}
          <div className="relative -mt-2 flex justify-around px-4" aria-hidden="true">
            {Array.from({ length: 11 }).map((_, i) => (
              <span key={i} className="h-4 w-4 rounded-full bg-[#150C05]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Ticket Design 3: Vibrant Emerald / Deep Forest Food Meal Ticket (no close/cancel, no token code or venue text)
  return (
    <div className="relative flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#03120D] via-[#062218] to-[#020D09] p-5 sm:p-8">
      {/* Ambient background glow */}
      <div className="qr-halo-pulse pointer-events-none absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#10B981]/20 blur-[110px]" aria-hidden="true" />

      {/* Outer Ticket Silhouette */}
      <div className="relative w-full max-w-sm drop-shadow-[0_28px_65px_rgba(16,185,129,0.42)]">
        <div className="relative overflow-hidden rounded-[28px] border-2 border-[#34D399]/65 bg-gradient-to-b from-[#0A2B20] via-[#071F17] to-[#04140F]">
          {/* Top stub banner */}
          <div className="relative bg-gradient-to-r from-[#059669] via-[#10B981] to-[#34D399] px-6 pb-6 pt-6 text-center text-[#031B12]">
            {isUnlimited && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close token"
                className="absolute right-3.5 top-3.5 cursor-pointer rounded-full bg-[#031B12]/20 p-2 text-[#031B12] transition hover:bg-[#031B12]/35"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#031B12]/15 text-[#031B12] shadow-inner">
              <UtensilsCrossed className="h-9 w-9" />
            </div>
            <p className="mt-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.26em] text-[#031B12]/80">
              GIZVERSE 2027 · Meal Ticket
            </p>
            <h2 className="mt-1 font-display text-3xl font-black tracking-wide text-[#02150E]">
              {token.tokenTitle}
            </h2>
          </div>

          {/* Perforated tear-off divider with real left & right ticket notches */}
          <div className="relative flex items-center bg-[#071F17]">
            <span className="-ml-4 h-8 w-8 shrink-0 rounded-full border-r-2 border-[#34D399]/65 bg-[#041610]" />
            <div className="w-full border-t-2 border-dashed border-[#34D399]/55" />
            <span className="-mr-4 h-8 w-8 shrink-0 rounded-full border-l-2 border-[#34D399]/65 bg-[#041610]" />
          </div>

          {/* Ticket Body */}
          <div className="space-y-5 px-6 pb-6 pt-3 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/55 bg-[#10B981]/15 px-4 py-1 font-mono text-[11px] font-bold uppercase tracking-widest text-[#6EE7B7]">
              <CheckCircle2 className="h-3.5 w-3.5" /> Valid Meal Pass
            </span>

            {/* Team ID & Team Members */}
            <div className="grid grid-cols-2 gap-3 text-left">
              <div className="rounded-2xl border border-[#10B981]/40 bg-[#0B2D22]/95 px-4 py-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#6EE7B7]/90">
                  Team ID
                </p>
                <p className="mt-1 truncate font-mono text-base font-black text-[#D1FAE5]">
                  {token.teamIdDisplay}
                </p>
              </div>
              <div className="rounded-2xl border border-[#10B981]/40 bg-[#0B2D22]/95 px-4 py-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#6EE7B7]/90">
                  Team Members
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-base font-black text-[#D1FAE5]">
                  <Users className="h-4 w-4 text-[#34D399]" />
                  {token.teamMemberCount}
                </p>
              </div>
            </div>

            <p className="text-xs text-[#A7F3D0]/80">One-Time Dining Pass</p>
          </div>

          {/* Ticket Bottom Stub with Countdown (or manual Close for test login only) */}
          <div className="space-y-2.5 border-t border-dashed border-[#34D399]/40 bg-[#03110C]/90 px-6 py-5">
            {isUnlimited ? (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[#A7F3D0]/80">Issued {issuedTime}</span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/50 bg-[#10B981]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#6EE7B7]">
                    Test Mode · No Timer
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#10B981]/55 bg-[#10B981]/20 px-4 py-2.5 text-xs font-bold text-[#D1FAE5] transition hover:bg-[#10B981]/35"
                >
                  <X className="h-3.5 w-3.5" /> Close Token
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[#A7F3D0]/80">Issued {issuedTime}</span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/20 px-3 py-0.5 font-mono font-bold text-[#6EE7B7]">
                    <Timer className="h-3.5 w-3.5" /> {secondsLeft}s left
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0B3023]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#059669] via-[#10B981] to-[#6EE7B7] transition-all duration-100"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-center text-[11px] text-[#A7F3D0]/70">
                  Closes automatically when the timer ends.
                </p>
              </>
            )}
          </div>
        </div>

        {/* Bottom scalloped ticket teeth */}
        <div className="relative -mt-2 flex justify-around px-4" aria-hidden="true">
          {Array.from({ length: 11 }).map((_, i) => (
            <span key={i} className="h-4 w-4 rounded-full bg-[#03140E]" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function EventQrScannerButton({
  eventType,
  eventTitle,
  initialUnlockVersion = 1,
  initialTeam = null,
  startAt = null,
  endAt = null,
}: {
  eventType: PassEventType;
  eventTitle: string;
  initialUnlockVersion?: number;
  initialTeam?: ScheduleTeamInfo | null;
  startAt?: string | null;
  endAt?: string | null;
}) {
  const [team, setTeam] = useState<ScheduleTeamInfo | null>(initialTeam);
  const [claimed, setClaimed] = useState(false);
  const [unlockVersion, setUnlockVersion] = useState(initialUnlockVersion);
  const [windowInfo, setWindowInfo] = useState(() => getWindowState(startAt, endAt));
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [token, setToken] = useState<IssuedToken | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const verifyingRef = useRef(false);

  const style = EVENT_BUTTON_STYLE[eventType];
  const Icon = style.Icon;

  // Live start/end window countdown timer for QR scanner
  useEffect(() => {
    if (!startAt && !endAt) return;
    setWindowInfo(getWindowState(startAt, endAt));
    const id = window.setInterval(() => {
      setWindowInfo(getWindowState(startAt, endAt));
    }, 1000);
    return () => window.clearInterval(id);
  }, [startAt, endAt]);

  // Listen to Team Login / Logout events dispatched from Registration & Payment card
  useEffect(() => {
    const onAuth = (ev: Event) => {
      const custom = ev as CustomEvent<ScheduleTeamInfo | null>;
      const next = custom.detail ?? null;
      setTeam(next);
      if (!next) {
        setScannerOpen(false);
      }
    };
    window.addEventListener(TEAM_AUTH_EVENT, onAuth);
    return () => window.removeEventListener(TEAM_AUTH_EVENT, onAuth);
  }, []);

  const syncLockWithServer = useCallback(async () => {
    if (!team || team.isTestAccount) {
      setClaimed(false);
      return;
    }
    try {
      const res = await fetch('/api/event-pass/status', { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      const serverVersion = Number(json?.versions?.[eventType]) || initialUnlockVersion;
      setUnlockVersion(serverVersion);
      const map = readClaimedMap();
      const entry = map[storageKeyFor(eventType, team.loginId)] ?? map[eventType];
      if (isLockedForVersion(entry, serverVersion)) {
        setClaimed(true);
      } else {
        if (entry) clearEventClaimed(eventType, team.loginId);
        setClaimed(false);
      }
    } catch {
      // fall back to local lock state if offline
    }
  }, [eventType, initialUnlockVersion, team]);

  useEffect(() => {
    if (!team || team.isTestAccount) {
      setClaimed(false);
      return;
    }
    // Hydrate immediately using SSR unlock version, then sync live with server.
    const map = readClaimedMap();
    const entry = map[storageKeyFor(eventType, team.loginId)] ?? map[eventType];
    if (isLockedForVersion(entry, initialUnlockVersion)) {
      setClaimed(true);
    } else if (entry) {
      clearEventClaimed(eventType, team.loginId);
      setClaimed(false);
    }
    syncLockWithServer();

    const onFocus = () => { syncLockWithServer(); };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncLockWithServer();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [eventType, initialUnlockVersion, syncLockWithServer, team]);

  // Lock background scroll while full-screen scanner or token is open
  useEffect(() => {
    if (!scannerOpen && !token) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [scannerOpen, token]);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const verifyScannedValue = useCallback(
    async (rawValue: string) => {
      if (verifyingRef.current) return;
      verifyingRef.current = true;
      setVerifying(true);
      setScanError(null);
      try {
        const res = await fetch('/api/event-pass/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ eventType, scannedCode: rawValue }),
        });
        const json = await res.json();
        if (!res.ok || !json.ok) {
          setScanError(
            json.error || `Invalid QR code for ${eventTitle}. Please scan the official QR code.`,
          );
          setTimeout(() => {
            verifyingRef.current = false;
            setVerifying(false);
          }, 1200);
          return;
        }
        // Success! Stop camera, lock normal teams until admin unlocks (test ID stays unlimited), show full-screen 20s token.
        stopCamera();
        setScannerOpen(false);
        const issued = json.token as IssuedToken;
        const version = Number(issued.unlockVersion) || unlockVersion;
        setUnlockVersion(version);
        if (team && !team.isTestAccount) {
          markEventClaimed(eventType, team.loginId, version);
          setClaimed(true);
        } else {
          setClaimed(false);
        }
        setToken(issued);
        setRemainingMs(Math.max(0, issued.expiresAt - Date.now()));
        verifyingRef.current = false;
        setVerifying(false);
      } catch {
        setScanError('Unable to verify QR right now. Please try again.');
        setTimeout(() => {
          verifyingRef.current = false;
          setVerifying(false);
        }, 1200);
      }
    },
    [eventTitle, eventType, stopCamera, team, unlockVersion],
  );

  // Start live camera scanning when scanner opens
  useEffect(() => {
    if (!scannerOpen) {
      stopCamera();
      return;
    }

    let cancelled = false;
    setCameraError(null);
    setScanError(null);
    verifyingRef.current = false;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Live camera is unavailable in this browser. Please open this page on a camera-enabled mobile browser over HTTPS.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const BarcodeDetectorCtor = (window as any).BarcodeDetector;
        const detector = BarcodeDetectorCtor
          ? new BarcodeDetectorCtor({ formats: ['qr_code'] })
          : null;

        const tick = async () => {
          if (cancelled || !videoRef.current) return;
          const v = videoRef.current;
          if (!verifyingRef.current && v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
            try {
              if (detector) {
                const barcodes = await detector.detect(v);
                if (barcodes?.length > 0 && barcodes[0].rawValue) {
                  await verifyScannedValue(String(barcodes[0].rawValue));
                }
              } else {
                const canvas = canvasRef.current;
                if (canvas) {
                  canvas.width = v.videoWidth;
                  canvas.height = v.videoHeight;
                  const ctx = canvas.getContext('2d', { willReadFrequently: true });
                  if (ctx) {
                    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
                    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
                    const code = jsQR(img.data, img.width, img.height, {
                      inversionAttempts: 'attemptBoth',
                    });
                    if (code?.data) {
                      await verifyScannedValue(code.data);
                    }
                  }
                }
              }
            } catch {
              // ignore single-frame decode errors
            }
          }
          if (!cancelled) {
            rafRef.current = requestAnimationFrame(tick);
          }
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch {
        if (!cancelled) {
          setCameraError(
            'Camera permission was denied or no camera was detected. Please allow camera access and try again.',
          );
        }
      }
    };

    start();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [scannerOpen, stopCamera, verifyScannedValue]);

  // Strict 20-second auto-expiry timer for normal teams; NO timer for test login (manual close only)
  useEffect(() => {
    if (!token || token.isTestAccount) return;
    const interval = window.setInterval(() => {
      const left = token.expiresAt - Date.now();
      if (left <= 0) {
        setRemainingMs(0);
        setToken(null);
        window.clearInterval(interval);
      } else {
        setRemainingMs(left);
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [token]);

  // Only displayed after logging in with a valid Team Login ID (unless showing active 20s token)
  if (!team && !token) return null;

  const isTest = Boolean(team?.isTestAccount);
  const isWindowOpen = isTest || windowInfo.state === 'open';
  const canScan = isTest || (!claimed && isWindowOpen);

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
    <>
      {/* Always-visible QR scan control gated by start/end timer and one-time lock (test ID bypasses both) */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#1E3A5F]/70 pt-3.5">
        {canScan ? (
          <>
            <span className="text-[11px] text-[#BAE6FD]/80">
              {isTest
                ? `Test mode · Unlimited QR scanner for ${eventTitle}`
                : `Temporary one-time QR scanner for ${eventTitle}`}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {timerBadge}
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${style.btn}`}
              >
                <Camera className="h-3.5 w-3.5" />
                {style.label}
              </button>
            </div>
          </>
        ) : claimed ? (
          <>
            <span className="text-[11px] text-[#BAE6FD]/75">
              Token claimed · Only admin can unlock
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {timerBadge}
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl border border-[#334155]/80 bg-[#0B1322]/90 px-3.5 py-2 text-xs font-semibold text-[#94A3B8] opacity-90"
              >
                <Lock className="h-3.5 w-3.5" />
                Locked
              </button>
            </div>
          </>
        ) : (
          <>
            <span className="text-[11px] text-[#BAE6FD]/80">
              {windowInfo.state === 'before'
                ? 'Scanner window has not started yet'
                : 'Scanner window ended'}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {timerBadge}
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
                {windowInfo.state === 'before' ? 'Upcoming' : 'Ended'}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Hidden canvas for QR decoding */}
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

      {/* Full-Screen QR Scanner (75% live camera on top + 25% premium glowing purpose panel on bottom) rendered in document.body */}
      {scannerOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#040810]"
          role="dialog"
          aria-modal="true"
          aria-label={`Scan ${eventTitle} QR Code`}
        >
          {/* Top 75% — Live Camera Scanning Area */}
          <div className="relative h-[75dvh] w-full flex-1 overflow-hidden bg-[#040810]">
            {/* Top-right close X button floating over camera */}
            <button
              type="button"
              onClick={() => setScannerOpen(false)}
              aria-label="Close scanner"
              className="absolute right-4 top-4 z-20 cursor-pointer rounded-xl border border-white/25 bg-black/50 p-2 text-white backdrop-blur-md transition hover:border-white/50 hover:bg-black/70"
            >
              <X className="h-4 w-4" />
            </button>

            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full object-cover"
            />

            {/* Vignette + Glowing Reticle with smooth sweeping laser */}
            {!cameraError && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-6">
                <div className={`relative h-60 w-60 overflow-hidden rounded-2xl sm:h-64 sm:w-64 ${style.reticleGlow}`}>
                  <span className={`absolute left-0 top-0 h-9 w-9 rounded-tl-2xl border-l-4 border-t-4 ${style.frameBorder}`} />
                  <span className={`absolute right-0 top-0 h-9 w-9 rounded-tr-2xl border-r-4 border-t-4 ${style.frameBorder}`} />
                  <span className={`absolute bottom-0 left-0 h-9 w-9 rounded-bl-2xl border-b-4 border-l-4 ${style.frameBorder}`} />
                  <span className={`absolute bottom-0 right-0 h-9 w-9 rounded-br-2xl border-b-4 border-r-4 ${style.frameBorder}`} />
                  <span className={`qr-laser-line absolute inset-x-3 h-[3px] rounded-full ${style.scanLine}`} />
                </div>

                <span className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-medium backdrop-blur-md ${style.pillClass}`}>
                  <Camera className="h-3.5 w-3.5" />
                  Align official QR inside the frame
                </span>
              </div>
            )}

            {cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <Camera className="h-10 w-10 text-[#BAE6FD]/60" />
                <p className="max-w-xs text-xs leading-relaxed text-[#BAE6FD]">{cameraError}</p>
              </div>
            )}

            {verifying && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 backdrop-blur-md">
                <Loader2 className={`h-9 w-9 animate-spin ${style.accentText}`} />
                <p className="font-display text-sm font-bold tracking-wide text-white">
                  Verifying Official QR...
                </p>
              </div>
            )}

            {scanError && (
              <div className="absolute inset-x-4 bottom-6 mx-auto flex max-w-md items-start gap-2 rounded-xl border border-rose-500/55 bg-[#1B0A10]/95 px-4 py-3 text-xs text-rose-200 shadow-2xl backdrop-blur-md">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                <span>{scanError}</span>
              </div>
            )}
          </div>

          {/* Bottom 25% — Premium Glowing Purpose Panel */}
          <div className={`relative flex h-[25dvh] min-h-[150px] w-full shrink-0 flex-col items-center justify-center overflow-hidden px-5 text-center ${style.panelBg}`}>
            {/* Glowing separator line along top edge between camera and purpose panel */}
            <div className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${style.dividerLine}`} aria-hidden="true" />

            {/* Ambient glowing orbs */}
            <div className={`qr-halo-pulse pointer-events-none absolute -bottom-14 left-1/2 h-44 w-72 -translate-x-1/2 rounded-full blur-3xl ${style.orbGlow}`} aria-hidden="true" />
            <div
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)',
                backgroundSize: '36px 36px',
                maskImage: 'radial-gradient(ellipse 75% 80% at 50% 50%, #000 20%, transparent 100%)',
              }}
              aria-hidden="true"
            />

            <div className="relative z-10 flex flex-col items-center gap-2 sm:gap-2.5">
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] backdrop-blur-sm ${style.pillClass}`}>
                <span className={`h-1.5 w-1.5 animate-pulse rounded-full ${style.dotClass}`} />
                Live QR Scanner
              </span>

              <div className="flex items-center justify-center gap-3">
                <div className="relative flex items-center justify-center">
                  <span className={`qr-halo-pulse absolute inset-0 rounded-2xl blur-md ${style.haloBg}`} aria-hidden="true" />
                  <span className={`relative flex h-11 w-11 items-center justify-center rounded-2xl border backdrop-blur-sm sm:h-12 sm:w-12 ${style.iconShell}`}>
                    <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
                  </span>
                </div>
                <h3 className="font-display text-xl font-black tracking-tight text-white drop-shadow-[0_2px_18px_rgba(255,255,255,0.2)] sm:text-3xl">
                  {eventTitle} QR Scanner
                </h3>
              </div>

              <p className="max-w-md text-xs font-medium text-[#E0F2FE]/85 sm:text-sm">
                Point camera at the official QR code
              </p>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* Full-Screen 20-Second Token rendered via portal directly in document.body — cannot be closed before timer expires */}
      {token && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[10000] h-[100dvh] w-screen overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label={token.tokenTitle}
        >
          <FullScreenToken token={token} remainingMs={remainingMs} onClose={() => setToken(null)} />
        </div>,
        document.body,
      )}
    </>
  );
}
