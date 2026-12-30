import React, { useEffect, useState } from 'react';
import { QrCode, Coffee, UtensilsCrossed, Download, Printer, Shield, Loader2, Unlock, CheckCircle2 } from 'lucide-react';
import type { PassEventType } from '@/lib/event-pass-types';

interface AdminQrPayload {
  type: PassEventType;
  label: string;
  tokenTitle: string;
  code: string;
  description: string;
  qrDataUrl: string;
  unlockVersion: number;
}

const THEME: Record<
  PassEventType,
  {
    border: string;
    bg: string;
    badge: string;
    iconBox: string;
    codeText: string;
    qrRing: string;
    accentHex: string;
    accentDarkHex: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  checkin: {
    border: 'border-[#38BDF8]/40',
    bg: 'bg-gradient-to-br from-[#06182C]/95 via-[#0B1F36]/90 to-[#060B14]/95',
    badge: 'border-[#38BDF8]/45 bg-[#38BDF8]/15 text-[#7DD3FC]',
    iconBox: 'border-[#38BDF8]/45 bg-[#38BDF8]/15 text-[#38BDF8]',
    codeText: 'text-[#38BDF8]',
    qrRing: 'ring-[#38BDF8]/50',
    accentHex: '#0EA5E9',
    accentDarkHex: '#0369A1',
    Icon: QrCode,
  },
  refreshments: {
    border: 'border-[#F59E0B]/45',
    bg: 'bg-gradient-to-br from-[#1F140A]/95 via-[#2A1B0E]/90 to-[#0D0906]/95',
    badge: 'border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#FCD34D]',
    iconBox: 'border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#FBBF24]',
    codeText: 'text-[#FBBF24]',
    qrRing: 'ring-[#F59E0B]/50',
    accentHex: '#F59E0B',
    accentDarkHex: '#B45309',
    Icon: Coffee,
  },
  food: {
    border: 'border-[#10B981]/45',
    bg: 'bg-gradient-to-br from-[#071F18]/95 via-[#0B2B21]/90 to-[#05100C]/95',
    badge: 'border-[#10B981]/50 bg-[#10B981]/15 text-[#6EE7B7]',
    iconBox: 'border-[#10B981]/50 bg-[#10B981]/15 text-[#34D399]',
    codeText: 'text-[#34D399]',
    qrRing: 'ring-[#10B981]/50',
    accentHex: '#10B981',
    accentDarkHex: '#047857',
    Icon: UtensilsCrossed,
  },
};

export function AdminEventQrCard({ type }: { type: PassEventType }) {
  const [data, setData] = useState<AdminQrPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockMsg, setUnlockMsg] = useState<string | null>(null);

  const theme = THEME[type];
  const Icon = theme.Icon;

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/admin/event-qr?type=${type}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Unable to load QR code.');
        if (active) setData(json);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load QR code.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [type]);

  /**
   * Builds a printable/downloadable PNG with the event token name ABOVE the QR code
   * and deliberately WITHOUT printing the permanent code text on the image.
   */
  const handleDownload = async () => {
    if (!data) return;
    setDownloading(true);
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load QR image'));
        img.src = data.qrDataUrl;
      });

      const width = 760;
      const height = 920;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      // White poster background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      // Top colored accent bar
      ctx.fillStyle = theme.accentHex;
      ctx.fillRect(0, 0, width, 18);

      // Outer border
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 4;
      ctx.strokeRect(18, 36, width - 36, height - 54);

      // Eyebrow label
      ctx.textAlign = 'center';
      ctx.fillStyle = '#64748B';
      ctx.font = '700 22px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText('GIZVERSE 2027', width / 2, 102);

      // QR Token Name ABOVE the QR (e.g. "FOOD TOKEN", "CHECK-IN TOKEN", "REFRESHMENTS TOKEN")
      ctx.fillStyle = theme.accentDarkHex;
      ctx.font = '900 44px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(data.tokenTitle, width / 2, 162);

      // Subtle divider line
      ctx.fillStyle = theme.accentHex;
      ctx.fillRect(width / 2 - 70, 186, 140, 5);

      // Crisp QR code in the center (NO code text anywhere)
      const qrSize = 540;
      const qrX = (width - qrSize) / 2;
      const qrY = 228;
      ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

      // Footer instruction only (no secret code)
      ctx.fillStyle = '#475569';
      ctx.font = '600 22px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText('Scan via the Event Schedule page', width / 2, 826);

      const pngUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = `${data.type}-token-qr.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      setDownloading(false);
    }
  };

  const handleUnlock = async () => {
    if (!data) return;
    setUnlocking(true);
    setUnlockMsg(null);
    try {
      const res = await fetch('/api/admin/event-qr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'unlock', type: data.type }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setUnlockMsg(json.error || 'Failed to unlock scanner.');
        return;
      }
      setData((prev) => (prev ? { ...prev, unlockVersion: json.unlockVersion } : prev));
      setUnlockMsg(`${data.label} scanner unlocked! Locked users can scan again.`);
      window.setTimeout(() => setUnlockMsg(null), 4500);
    } catch {
      setUnlockMsg('Failed to unlock scanner.');
    } finally {
      setUnlocking(false);
    }
  };

  const handlePrint = () => {
    if (!data) return;
    const win = window.open('', '_blank', 'width=520,height=640');
    if (!win) return;
    win.document.write(`<!doctype html>
<html>
  <head>
    <title>${data.tokenTitle} — GIZVERSE 2027</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; text-align: center; padding: 36px; background: #ffffff; color: #060b14; }
      .card { border: 2px solid #cbd5e1; border-top: 10px solid ${theme.accentHex}; border-radius: 20px; padding: 32px; display: inline-block; }
      img { width: 320px; height: 320px; display: block; margin: 20px auto; }
      .tag { font-size: 13px; letter-spacing: 2px; text-transform: uppercase; font-weight: 700; color: #64748b; }
      h1 { margin: 8px 0 4px; font-size: 30px; color: ${theme.accentDarkHex}; letter-spacing: 1px; }
      p { font-size: 13px; color: #475569; max-width: 320px; margin: 8px auto 0; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="tag">GIZVERSE 2027</div>
      <h1>${data.tokenTitle}</h1>
      <img src="${data.qrDataUrl}" alt="${data.tokenTitle} QR Code" />
      <p>Scan using the Event Schedule page on your phone to receive your temporary token.</p>
    </div>
    <script>window.onload = function() { window.print(); };</script>
  </body>
</html>`);
    win.document.close();
  };

  return (
    <div className={`rounded-2xl border p-5 shadow-lg ${theme.border} ${theme.bg}`}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${theme.badge}`}>
              <Shield className="h-3 w-3" /> Admin Only · Permanent QR
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl border ${theme.iconBox}`}>
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                {data?.tokenTitle ?? `${type.toUpperCase()} TOKEN`}
              </h3>
              <p className="text-xs text-[#E0F2FE]/80">
                {data?.description ?? 'Display this QR code at the desk for participants to scan.'}
              </p>
            </div>
          </div>

          {data && (
            <div className="pt-1">
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#BAE6FD]/80">
                Permanent Code (Visible to Admin Only)
              </p>
              <p className={`mt-0.5 font-mono text-lg font-bold tracking-widest ${theme.codeText}`}>
                {data.code}
              </p>
            </div>
          )}

          {data && (
            <div className="space-y-2 pt-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={downloading}
                  className="btn-secondary cursor-pointer !py-1.5 !px-3 text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> {downloading ? 'Preparing...' : 'Download PNG'}
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="btn-primary cursor-pointer !py-1.5 !px-3 text-xs"
                >
                  <Printer className="h-3.5 w-3.5" /> Print QR
                </button>
                <button
                  type="button"
                  onClick={handleUnlock}
                  disabled={unlocking}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-400/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/25 hover:text-white disabled:opacity-60"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  {unlocking ? 'Unlocking...' : 'Unlock Scan Lock'}
                </button>
              </div>
              <p className="font-mono text-[10px] text-[#BAE6FD]/75">
                Unlock cycle: #{data.unlockVersion} · Only admins can unlock users who already scanned.
              </p>
              {unlockMsg && (
                <p className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  {unlockMsg}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-center">
          {loading ? (
            <div className="flex h-44 w-44 items-center justify-center rounded-2xl border border-white/15 bg-white/5">
              <Loader2 className="h-6 w-6 animate-spin text-[#7DD3FC]" />
            </div>
          ) : error ? (
            <div className="flex h-44 w-44 items-center justify-center rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-center text-xs text-rose-300">
              {error}
            </div>
          ) : (
            data && (
              <div className={`rounded-2xl bg-white p-2.5 shadow-xl ring-2 ${theme.qrRing}`}>
                <img
                  src={data.qrDataUrl}
                  alt={`${data.label} permanent QR code`}
                  className="h-40 w-40 object-contain"
                />
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
