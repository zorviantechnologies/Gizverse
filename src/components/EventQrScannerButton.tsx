import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CheckCircle2,
  Coffee,
  ImagePlus,
  Loader2,
  QrCode,
  ShieldCheck,
  Sparkles,
  Timer,
  UtensilsCrossed,
  X,
  AlertCircle,
} from 'lucide-react';
import type { PassEventType } from '@/lib/event-pass-types';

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
}

type ClaimedMap = Partial<Record<PassEventType, { claimedAt: number }>>;

function readClaimedMap(): ClaimedMap {
  try {
    const raw = localStorage.getItem(CLAIMED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ClaimedMap) : {};
  } catch {
    return {};
  }
}

function markEventClaimed(eventType: PassEventType): void {
  try {
    const map = readClaimedMap();
    map[eventType] = { claimedAt: Date.now() };
    localStorage.setItem(CLAIMED_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota / privacy mode errors
  }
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

function TokenCard({
  token,
  remainingMs,
  onClose,
}: {
  token: IssuedToken;
  remainingMs: number;
  onClose: () => void;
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
    // Design 1: Electric Cyan / Deep Navy Boarding Entry Pass
    return (
      <div className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-[#38BDF8]/60 bg-gradient-to-br from-[#06182C] via-[#0B2340] to-[#050C17] shadow-[0_24px_80px_rgba(14,165,233,0.45)]">
        {/* Top glowing bar */}
        <div className="h-2 w-full bg-gradient-to-r from-[#0EA5E9] via-[#7DD3FC] to-[#38BDF8]" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close token"
          className="absolute right-3.5 top-4 z-10 cursor-pointer rounded-full bg-black/30 p-1.5 text-[#BAE6FD] transition hover:bg-black/50 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="space-y-4 p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#38BDF8]/60 bg-[#0EA5E9]/20 text-[#38BDF8] shadow-[0_0_24px_rgba(56,189,248,0.45)]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7DD3FC]">
                GIZVERSE 2027 · Entry Pass
              </p>
              <h3 className="font-display text-xl font-black tracking-wide text-white">
                {token.tokenTitle}
              </h3>
            </div>
          </div>

          <div className="relative rounded-2xl border border-[#38BDF8]/35 bg-[#060F1D]/85 p-4 text-center">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#7DD3FC]">
              <CheckCircle2 className="h-3 w-3" /> Entry Verified
            </span>
            <p className="mt-3 font-mono text-2xl font-black tracking-[0.18em] text-[#E0F2FE]">
              {token.tokenCode}
            </p>
            <p className="mt-1 text-[11px] text-[#7DD3FC]/85">{token.locationNote}</p>
            {/* Decorative boarding-pass stripes */}
            <div className="mx-auto mt-3 flex h-6 w-44 items-center justify-center gap-[3px] opacity-70" aria-hidden="true">
              {[2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 1, 3, 1].map((w, i) => (
                <span
                  key={i}
                  className="h-full rounded-sm bg-[#7DD3FC]"
                  style={{ width: `${w * 2}px`, opacity: i % 3 === 0 ? 1 : 0.55 }}
                />
              ))}
            </div>
          </div>

          {/* Notched ticket divider */}
          <div className="relative flex items-center">
            <span className="absolute -left-9 h-6 w-6 rounded-full border border-[#38BDF8]/40 bg-[#060B14]" />
            <div className="w-full border-t border-dashed border-[#38BDF8]/40" />
            <span className="absolute -right-9 h-6 w-6 rounded-full border border-[#38BDF8]/40 bg-[#060B14]" />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[#BAE6FD]/80">Issued {issuedTime}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#38BDF8]/20 px-2.5 py-0.5 font-mono font-bold text-[#7DD3FC]">
                <Timer className="h-3.5 w-3.5" /> {secondsLeft}s left
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#0F2742]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0EA5E9] to-[#7DD3FC] transition-all duration-100"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-center text-[11px] text-[#BAE6FD]/75">
              Show this pass at the Check-in desk. Disappears automatically in {secondsLeft}s.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (token.eventType === 'refreshments') {
    // Design 2: Warm Amber / Espresso Café Voucher Ticket
    return (
      <div className="relative w-full max-w-sm overflow-hidden rounded-[28px] border-2 border-[#F59E0B]/65 bg-gradient-to-b from-[#2A1A0B] via-[#1C1209] to-[#120B05] p-2 shadow-[0_24px_80px_rgba(245,158,11,0.42)]">
        <div className="relative rounded-[20px] border border-dashed border-[#FBBF24]/50 p-5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close token"
            className="absolute right-3 top-3 cursor-pointer rounded-full bg-black/35 p-1.5 text-[#FDE68A] transition hover:bg-black/55 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#FBBF24]/70 bg-gradient-to-br from-[#F59E0B]/35 to-[#B45309]/25 text-[#FCD34D] shadow-[0_0_28px_rgba(251,191,36,0.45)]">
              <Coffee className="h-8 w-8" />
            </div>
            <span className="mt-3 inline-flex items-center gap-1 rounded-full border border-[#F59E0B]/45 bg-[#F59E0B]/15 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#FDE68A]">
              <Sparkles className="h-3 w-3" /> Café Voucher
            </span>
            <h3 className="mt-2 font-display text-2xl font-black tracking-wide text-[#FEF3C7]">
              {token.tokenTitle}
            </h3>
            <p className="mt-0.5 text-xs text-[#FDE68A]/80">Beverage &amp; Snacks Break Pass</p>
          </div>

          <div className="mt-5 rounded-2xl border border-[#F59E0B]/40 bg-[#120A04]/90 px-4 py-3.5 text-center">
            <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#FBBF24]/80">
              One-Time Token ID
            </p>
            <p className="mt-1 font-mono text-2xl font-black tracking-[0.18em] text-[#FCD34D]">
              {token.tokenCode}
            </p>
            <p className="mt-1 text-[11px] text-[#FDE68A]/75">{token.locationNote}</p>
          </div>

          <div className="mt-5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[#FDE68A]/80">Issued {issuedTime}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B]/25 px-2.5 py-0.5 font-mono font-bold text-[#FCD34D]">
                <Timer className="h-3.5 w-3.5" /> {secondsLeft}s left
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#3B2410]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#D97706] via-[#F59E0B] to-[#FDE68A] transition-all duration-100"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-center text-[11px] text-[#FDE68A]/75">
              Redeem at the Refreshments counter before the timer ends.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Design 3: Vibrant Emerald / Deep Forest Dining Meal Pass
  return (
    <div className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-[#10B981]/65 bg-[#061812] shadow-[0_24px_80px_rgba(16,185,129,0.42)]">
      {/* Header banner */}
      <div className="relative bg-gradient-to-r from-[#059669] via-[#10B981] to-[#34D399] px-6 pb-6 pt-5 text-[#042419]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close token"
          className="absolute right-3.5 top-3.5 cursor-pointer rounded-full bg-[#042419]/20 p-1.5 text-[#042419] transition hover:bg-[#042419]/35"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#042419]/15 text-[#042419]">
            <UtensilsCrossed className="h-6 w-6" />
          </div>
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#042419]/80">
              Official Meal Pass
            </p>
            <h3 className="font-display text-2xl font-black tracking-wide text-[#031B12]">
              {token.tokenTitle}
            </h3>
          </div>
        </div>
      </div>

      {/* Perforated edge circles */}
      <div className="relative -mt-3 flex justify-between px-2" aria-hidden="true">
        {Array.from({ length: 14 }).map((_, i) => (
          <span key={i} className="h-3.5 w-3.5 rounded-full bg-[#061812]" />
        ))}
      </div>

      <div className="space-y-4 px-6 pb-6 pt-3">
        <div className="flex items-center justify-between rounded-2xl border border-[#10B981]/35 bg-[#0A261C] px-4 py-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#6EE7B7]">
              Meal Token
            </p>
            <p className="mt-1 font-mono text-2xl font-black tracking-[0.14em] text-[#D1FAE5]">
              {token.tokenCode}
            </p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#34D399]/50 bg-[#10B981]/20 text-[#34D399]">
            <CheckCircle2 className="h-6 w-6" />
          </span>
        </div>

        <p className="text-center text-xs text-[#A7F3D0]/85">{token.locationNote}</p>

        <div className="space-y-2.5 border-t border-[#10B981]/25 pt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-[#A7F3D0]/80">Issued {issuedTime}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/20 px-2.5 py-0.5 font-mono font-bold text-[#6EE7B7]">
              <Timer className="h-3.5 w-3.5" /> {secondsLeft}s left
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0B3023]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#059669] via-[#10B981] to-[#6EE7B7] transition-all duration-100"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-center text-[11px] text-[#A7F3D0]/75">
            Present this pass at the dining hall. Auto-closes in {secondsLeft}s.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function EventQrScannerButton({
  eventType,
  eventTitle,
}: {
  eventType: PassEventType;
  eventTitle: string;
}) {
  const [hydrated, setHydrated] = useState(false);
  const [claimed, setClaimed] = useState(false);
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const style = EVENT_BUTTON_STYLE[eventType];
  const Icon = style.Icon;

  useEffect(() => {
    const map = readClaimedMap();
    if (map[eventType]) setClaimed(true);
    setHydrated(true);
  }, [eventType]);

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
          // Brief cooldown before re-scanning so user sees feedback cleanly
          setTimeout(() => {
            verifyingRef.current = false;
            setVerifying(false);
          }, 1200);
          return;
        }
        // Success! Stop camera, remove scanner permanently for this event, show 20s token.
        stopCamera();
        setScannerOpen(false);
        markEventClaimed(eventType);
        setClaimed(true);
        const issued = json.token as IssuedToken;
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
    [eventTitle, eventType, stopCamera],
  );

  // Start live camera scanning when modal opens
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
        setCameraError('Live camera is unavailable in this browser. Use "Scan from Photo" below.');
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
            'Camera permission was denied or no camera was detected. Use "Scan from Photo" below.',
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

  // 20-second strict auto-expiry timer for the displayed token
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

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanError(null);
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = canvasRef.current ?? document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(bitmap, 0, 0);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(img.data, img.width, img.height, {
        inversionAttempts: 'attemptBoth',
      });
      if (!decoded?.data) {
        setScanError('No QR code detected in that image. Try a clearer photo.');
        return;
      }
      await verifyScannedValue(decoded.data);
    } catch {
      setScanError('Could not read the selected image. Please try another photo.');
    }
  };

  if (!hydrated) return null;

  return (
    <>
      {/* Card-end action: remove the scanner button permanently after one successful scan */}
      {!claimed ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#1E3A5F]/70 pt-3.5">
          <span className="text-[11px] text-[#BAE6FD]/80">
            Temporary one-time QR scanner for {eventTitle}
          </span>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${style.btn}`}
          >
            <Camera className="h-3.5 w-3.5" />
            {style.label}
          </button>
        </div>
      ) : !token ? (
        <div className="mt-4 flex items-center justify-end border-t border-[#1E3A5F]/60 pt-3">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#BAE6FD]/70">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#38BDF8]" />
            Token claimed (one-time scan completed)
          </span>
        </div>
      ) : null}

      {/* Hidden canvas for QR decoding */}
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

      {/* Temporary QR Scanner Modal */}
      {scannerOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={`Scan ${eventTitle} QR Code`}
        >
          <div className="glass-card relative w-full max-w-md space-y-4 rounded-3xl border border-[#1E3A5F] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 ${style.accentText}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-white">{eventTitle} QR Scanner</h3>
                  <p className="text-[11px] text-[#BAE6FD]">
                    Scan the official QR code displayed by the admin
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScannerOpen(false)}
                aria-label="Close scanner"
                className="cursor-pointer rounded-xl border border-[#1E3A5F] bg-[#0B1322] p-2 text-[#BAE6FD] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Camera viewport (never displays any scanned code text) */}
            <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-[#1E3A5F] bg-[#040810]">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />

              {/* Scanning frame overlay */}
              {!cameraError && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="relative h-56 w-56">
                    <span className={`absolute left-0 top-0 h-8 w-8 rounded-tl-xl border-l-4 border-t-4 ${style.frameBorder}`} />
                    <span className={`absolute right-0 top-0 h-8 w-8 rounded-tr-xl border-r-4 border-t-4 ${style.frameBorder}`} />
                    <span className={`absolute bottom-0 left-0 h-8 w-8 rounded-bl-xl border-b-4 border-l-4 ${style.frameBorder}`} />
                    <span className={`absolute bottom-0 right-0 h-8 w-8 rounded-br-xl border-b-4 border-r-4 ${style.frameBorder}`} />
                    <span
                      className={`absolute left-3 right-3 top-1/2 h-0.5 -translate-y-1/2 animate-pulse rounded-full ${style.scanLine}`}
                    />
                  </div>
                </div>
              )}

              {cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <Camera className="h-9 w-9 text-[#BAE6FD]/60" />
                  <p className="text-xs leading-relaxed text-[#BAE6FD]">{cameraError}</p>
                </div>
              )}

              {verifying && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/65 backdrop-blur-sm">
                  <Loader2 className="h-7 w-7 animate-spin text-[#38BDF8]" />
                  <p className="text-xs font-semibold text-white">Verifying QR...</p>
                </div>
              )}
            </div>

            {scanError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                <span>{scanError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handlePhotoSelect}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-secondary cursor-pointer !py-2 !px-3.5 text-xs"
              >
                <ImagePlus className="h-3.5 w-3.5" /> Scan from Photo
              </button>
              <button
                type="button"
                onClick={() => setScannerOpen(false)}
                className="cursor-pointer rounded-xl px-3 py-2 text-xs text-[#BAE6FD] hover:text-white"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 20-Second Designed Token Modal */}
      {token && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={token.tokenTitle}
        >
          <TokenCard
            token={token}
            remainingMs={remainingMs}
            onClose={() => setToken(null)}
          />
        </div>
      )}
    </>
  );
}
