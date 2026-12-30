import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CheckCircle2,
  Coffee,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
  Sparkles,
  Timer,
  UtensilsCrossed,
  X,
  AlertCircle,
} from 'lucide-react';
import type { PassEventType } from '@/lib/event-pass-types';
import { TEAM_AUTH_EVENT, type ScheduleTeamInfo } from '@/lib/team-pass-types';

const CLAIMED_STORAGE_KEY = 'gizverse_event_pass_claimed_v1';

interface IssuedToken {
  eventType: PassEventType;
  label: string;
  tokenTitle: string;
  tokenCode: string;
  locationNote: string;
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
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  checkin: {
    btn: 'border-[#38BDF8]/50 bg-[#0EA5E9]/15 text-[#7DD3FC] hover:bg-[#0EA5E9]/25 hover:text-white shadow-[0_0_20px_-8px_rgba(56,189,248,0.65)]',
    label: 'Scan Check-in QR',
    accentText: 'text-[#38BDF8]',
    frameBorder: 'border-[#38BDF8]',
    scanLine: 'bg-[#38BDF8] shadow-[0_0_14px_#38BDF8]',
    Icon: QrCode,
  },
  refreshments: {
    btn: 'border-[#F59E0B]/55 bg-[#F59E0B]/15 text-[#FCD34D] hover:bg-[#F59E0B]/25 hover:text-white shadow-[0_0_20px_-8px_rgba(245,158,11,0.65)]',
    label: 'Scan Refreshments QR',
    accentText: 'text-[#FBBF24]',
    frameBorder: 'border-[#FBBF24]',
    scanLine: 'bg-[#FBBF24] shadow-[0_0_14px_#FBBF24]',
    Icon: Coffee,
  },
  food: {
    btn: 'border-[#10B981]/55 bg-[#10B981]/15 text-[#6EE7B7] hover:bg-[#10B981]/25 hover:text-white shadow-[0_0_20px_-8px_rgba(16,185,129,0.65)]',
    label: 'Scan Food QR',
    accentText: 'text-[#34D399]',
    frameBorder: 'border-[#34D399]',
    scanLine: 'bg-[#34D399] shadow-[0_0_14px_#34D399]',
    Icon: UtensilsCrossed,
  },
};

function FullScreenToken({
  token,
  remainingMs,
}: {
  token: IssuedToken;
  remainingMs: number;
}) {
  const totalMs = token.durationSeconds * 1000;
  const pct = Math.max(0, Math.min(100, (remainingMs / totalMs) * 100));
  const secondsLeft = Math.max(0, Math.ceil(remainingMs / 1000));
  const issuedTime = new Date(token.issuedAt).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  if (token.eventType === 'checkin') {
    // Full-screen Design 1: Electric Cyan / Deep Navy Boarding Entry Pass (no close/cancel)
    return (
      <div className="flex h-[100dvh] w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#06182C] via-[#0B2340] to-[#050C17]">
        <div className="h-2.5 w-full shrink-0 bg-gradient-to-r from-[#0EA5E9] via-[#7DD3FC] to-[#38BDF8]" />

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-6 py-8">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-[#38BDF8]/60 bg-[#0EA5E9]/20 text-[#38BDF8] shadow-[0_0_36px_rgba(56,189,248,0.5)]">
              <ShieldCheck className="h-10 w-10" />
            </div>
            <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-[0.26em] text-[#7DD3FC]">
              GIZVERSE 2027 · Entry Pass
            </p>
            <h2 className="mt-1 font-display text-3xl font-black tracking-wide text-white sm:text-4xl">
              {token.tokenTitle}
            </h2>
          </div>

          <div className="relative w-full rounded-3xl border border-[#38BDF8]/40 bg-[#060F1D]/85 p-6 text-center shadow-[0_20px_60px_rgba(14,165,233,0.35)]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#38BDF8]/45 bg-[#38BDF8]/15 px-3.5 py-1 font-mono text-[11px] font-bold uppercase tracking-widest text-[#7DD3FC]">
              <CheckCircle2 className="h-3.5 w-3.5" /> Entry Verified
            </span>
            <p className="mt-4 font-mono text-3xl font-black tracking-[0.2em] text-[#E0F2FE] sm:text-4xl">
              {token.tokenCode}
            </p>
            <p className="mt-2 text-xs text-[#7DD3FC]/90">{token.locationNote}</p>
            {/* Decorative boarding-pass stripes */}
            <div className="mx-auto mt-5 flex h-8 w-52 items-center justify-center gap-[3px] opacity-75" aria-hidden="true">
              {[2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 1, 3, 1].map((w, i) => (
                <span
                  key={i}
                  className="h-full rounded-sm bg-[#7DD3FC]"
                  style={{ width: `${w * 2}px`, opacity: i % 3 === 0 ? 1 : 0.55 }}
                />
              ))}
            </div>
          </div>

          <p className="font-mono text-xs text-[#BAE6FD]/80">Issued at {issuedTime}</p>
        </div>

        <div className="mx-auto w-full max-w-md shrink-0 space-y-2.5 border-t border-[#38BDF8]/25 bg-[#040B14]/70 px-6 pb-8 pt-5 backdrop-blur-sm">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#BAE6FD]/85">Show at Check-in desk</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#38BDF8]/20 px-3 py-1 font-mono font-bold text-[#7DD3FC]">
              <Timer className="h-3.5 w-3.5" /> {secondsLeft}s remaining
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0F2742]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#0EA5E9] to-[#7DD3FC] transition-all duration-100"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-center text-[11px] text-[#BAE6FD]/70">
            This pass closes automatically when the timer ends.
          </p>
        </div>
      </div>
    );
  }

  if (token.eventType === 'refreshments') {
    // Full-screen Design 2: Warm Amber / Espresso Café Voucher Ticket (no close/cancel)
    return (
      <div className="flex h-[100dvh] w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#2A1A0B] via-[#1C1209] to-[#120B05] p-3 sm:p-5">
        <div className="flex flex-1 flex-col justify-between rounded-[26px] border-2 border-dashed border-[#FBBF24]/50 p-5 sm:p-8">
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 text-center">
            <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#FBBF24]/75 bg-gradient-to-br from-[#F59E0B]/35 to-[#B45309]/25 text-[#FCD34D] shadow-[0_0_40px_rgba(251,191,36,0.45)]">
              <Coffee className="h-12 w-12" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/50 bg-[#F59E0B]/15 px-3.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#FDE68A]">
                <Sparkles className="h-3.5 w-3.5" /> Café Voucher
              </span>
              <h2 className="mt-3 font-display text-3xl font-black tracking-wide text-[#FEF3C7] sm:text-4xl">
                {token.tokenTitle}
              </h2>
              <p className="mt-1 text-sm text-[#FDE68A]/85">Beverage &amp; Snacks Break Pass</p>
            </div>

            <div className="w-full rounded-3xl border border-[#F59E0B]/45 bg-[#120A04]/90 px-6 py-5 shadow-[0_20px_60px_rgba(245,158,11,0.3)]">
              <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#FBBF24]/85">
                One-Time Token ID
              </p>
              <p className="mt-2 font-mono text-3xl font-black tracking-[0.2em] text-[#FCD34D] sm:text-4xl">
                {token.tokenCode}
              </p>
              <p className="mt-2 text-xs text-[#FDE68A]/80">{token.locationNote}</p>
            </div>

            <p className="font-mono text-xs text-[#FDE68A]/75">Issued at {issuedTime}</p>
          </div>

          <div className="mx-auto w-full max-w-md shrink-0 space-y-2.5 pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#FDE68A]/85">Redeem at Refreshments counter</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F59E0B]/25 px-3 py-1 font-mono font-bold text-[#FCD34D]">
                <Timer className="h-3.5 w-3.5" /> {secondsLeft}s remaining
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#3B2410]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#D97706] via-[#F59E0B] to-[#FDE68A] transition-all duration-100"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-center text-[11px] text-[#FDE68A]/70">
              This voucher closes automatically when the timer ends.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Full-screen Design 3: Vibrant Emerald / Deep Forest Dining Meal Pass (no close/cancel)
  return (
    <div className="flex h-[100dvh] w-full flex-col justify-between overflow-hidden bg-[#061812]">
      {/* Header banner */}
      <div className="shrink-0 bg-gradient-to-r from-[#059669] via-[#10B981] to-[#34D399] px-6 pb-8 pt-10 text-center text-[#042419]">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-[#042419]/15 text-[#042419]">
          <UtensilsCrossed className="h-10 w-10" />
        </div>
        <p className="mt-3 font-mono text-xs font-bold uppercase tracking-[0.24em] text-[#042419]/80">
          Official Meal Pass
        </p>
        <h2 className="mt-1 font-display text-3xl font-black tracking-wide text-[#031B12] sm:text-4xl">
          {token.tokenTitle}
        </h2>
      </div>

      {/* Perforated edge circles */}
      <div className="relative -mt-2.5 flex shrink-0 justify-between px-1" aria-hidden="true">
        {Array.from({ length: 18 }).map((_, i) => (
          <span key={i} className="h-4 w-4 rounded-full bg-[#061812]" />
        ))}
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-6 py-6">
        <div className="flex w-full items-center justify-between gap-4 rounded-3xl border border-[#10B981]/45 bg-[#0A261C] px-6 py-6 shadow-[0_20px_60px_rgba(16,185,129,0.28)]">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#6EE7B7]">
              Meal Token
            </p>
            <p className="mt-1.5 font-mono text-3xl font-black tracking-[0.14em] text-[#D1FAE5] sm:text-4xl">
              {token.tokenCode}
            </p>
          </div>
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[#34D399]/55 bg-[#10B981]/20 text-[#34D399]">
            <CheckCircle2 className="h-8 w-8" />
          </span>
        </div>

        <p className="text-center text-sm text-[#A7F3D0]/90">{token.locationNote}</p>
        <p className="font-mono text-xs text-[#A7F3D0]/75">Issued at {issuedTime}</p>
      </div>

      <div className="mx-auto w-full max-w-md shrink-0 space-y-2.5 border-t border-[#10B981]/25 px-6 pb-8 pt-5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#A7F3D0]/85">Present at Dining Hall</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/20 px-3 py-1 font-mono font-bold text-[#6EE7B7]">
            <Timer className="h-3.5 w-3.5" /> {secondsLeft}s remaining
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0B3023]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#059669] via-[#10B981] to-[#6EE7B7] transition-all duration-100"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-center text-[11px] text-[#A7F3D0]/70">
          This meal pass closes automatically when the timer ends.
        </p>
      </div>
    </div>
  );
}

export default function EventQrScannerButton({
  eventType,
  eventTitle,
  initialUnlockVersion = 1,
  initialTeam = null,
}: {
  eventType: PassEventType;
  eventTitle: string;
  initialUnlockVersion?: number;
  initialTeam?: ScheduleTeamInfo | null;
}) {
  const [team, setTeam] = useState<ScheduleTeamInfo | null>(initialTeam);
  const [claimed, setClaimed] = useState(false);
  const [unlockVersion, setUnlockVersion] = useState(initialUnlockVersion);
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

  // Strict 20-second auto-expiry timer (user cannot dismiss early)
  useEffect(() => {
    if (!token) return;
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

  return (
    <>
      {/* Always-visible QR scan control: active when unlocked, locked until admin unlocks after one scan */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#1E3A5F]/70 pt-3.5">
        {!claimed || team?.isTestAccount ? (
          <>
            <span className="text-[11px] text-[#BAE6FD]/80">
              {team?.isTestAccount
                ? `Test mode · Unlimited QR scanner for ${eventTitle}`
                : `Temporary one-time QR scanner for ${eventTitle}`}
            </span>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${style.btn}`}
            >
              <Camera className="h-3.5 w-3.5" />
              {style.label}
            </button>
          </>
        ) : (
          <>
            <span className="text-[11px] text-[#BAE6FD]/75">
              Token claimed · Only admin can unlock
            </span>
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl border border-[#334155]/80 bg-[#0B1322]/90 px-3.5 py-2 text-xs font-semibold text-[#94A3B8] opacity-90"
            >
              <Lock className="h-3.5 w-3.5" />
              Locked
            </button>
          </>
        )}
      </div>

      {/* Hidden canvas for QR decoding */}
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

      {/* Full-Screen QR Scanner on mobile; centered card on desktop. Top-right X only (no gallery upload or bottom cancel). */}
      {scannerOpen && (
        <div
          className="fixed inset-0 z-[100] flex h-[100dvh] w-full items-center justify-center bg-[#040810] sm:bg-black/85 sm:p-4 sm:backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={`Scan ${eventTitle} QR Code`}
        >
          <div className="relative flex h-[100dvh] w-full flex-col bg-[#060B14] sm:h-auto sm:max-w-md sm:rounded-3xl sm:border sm:border-[#1E3A5F] sm:p-5">
            {/* Header with top-right close X button */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#1E3A5F]/70 bg-[#060B14]/95 px-4 py-3.5 backdrop-blur-sm sm:border-0 sm:bg-transparent sm:px-0 sm:pb-4 sm:pt-0">
              <div className="flex items-center gap-2.5">
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 ${style.accentText}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-white">{eventTitle} QR Scanner</h3>
                  <p className="text-[11px] text-[#BAE6FD]">
                    Point camera at the official QR code
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScannerOpen(false)}
                aria-label="Close scanner"
                className="cursor-pointer rounded-xl border border-[#1E3A5F] bg-[#0B1322] p-2 text-[#BAE6FD] transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Camera viewport — fills the rest of the screen on mobile */}
            <div className="relative flex-1 overflow-hidden bg-[#040810] sm:aspect-square sm:flex-none sm:rounded-2xl sm:border sm:border-[#1E3A5F]">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />

              {/* Scanning frame overlay */}
              {!cameraError && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-5">
                  <div className="relative h-64 w-64 sm:h-56 sm:w-56">
                    <span className={`absolute left-0 top-0 h-9 w-9 rounded-tl-xl border-l-4 border-t-4 ${style.frameBorder}`} />
                    <span className={`absolute right-0 top-0 h-9 w-9 rounded-tr-xl border-r-4 border-t-4 ${style.frameBorder}`} />
                    <span className={`absolute bottom-0 left-0 h-9 w-9 rounded-bl-xl border-b-4 border-l-4 ${style.frameBorder}`} />
                    <span className={`absolute bottom-0 right-0 h-9 w-9 rounded-br-xl border-b-4 border-r-4 ${style.frameBorder}`} />
                    <span
                      className={`absolute left-3 right-3 top-1/2 h-0.5 -translate-y-1/2 animate-pulse rounded-full ${style.scanLine}`}
                    />
                  </div>
                  <p className="rounded-full bg-black/55 px-4 py-1.5 text-xs font-medium text-[#E0F2FE] backdrop-blur-sm">
                    Align QR code inside the frame
                  </p>
                </div>
              )}

              {cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <Camera className="h-10 w-10 text-[#BAE6FD]/60" />
                  <p className="max-w-xs text-xs leading-relaxed text-[#BAE6FD]">{cameraError}</p>
                </div>
              )}

              {verifying && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/65 backdrop-blur-sm">
                  <Loader2 className="h-8 w-8 animate-spin text-[#38BDF8]" />
                  <p className="text-sm font-semibold text-white">Verifying QR...</p>
                </div>
              )}

              {scanError && (
                <div className="absolute inset-x-4 bottom-6 flex items-start gap-2 rounded-xl border border-rose-500/50 bg-[#1B0A10]/95 px-3.5 py-2.5 text-xs text-rose-200 shadow-lg backdrop-blur-sm sm:bottom-3">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                  <span>{scanError}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen 20-Second Token — cannot be closed or cancelled before timer expires */}
      {token && (
        <div
          className="fixed inset-0 z-[110] h-[100dvh] w-full overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label={token.tokenTitle}
        >
          <FullScreenToken token={token} remainingMs={remainingMs} />
        </div>
      )}
    </>
  );
}
