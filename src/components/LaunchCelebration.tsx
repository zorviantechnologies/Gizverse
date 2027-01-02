import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, Trophy, CalendarClock } from 'lucide-react';

interface LaunchCelebrationProps {
  targetDateIso: string;
  eventTitle: string;
  wordmarkUrl?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  colorIdx: number;
  alpha: number;
  decay: number;
  gravity: number;
  drag: number;
  kind: 0 | 1 | 2; // 0 = glow spark, 1 = confetti, 2 = star
  rotation: number;
  vRot: number;
  tilt: number;
  vTilt: number;
}

const CELEBRATION_DURATION_MS = 7000;
const FADE_OUT_MS = 750;
const REDUCED_DURATION_MS = 5000;

const PALETTE = [
  '#38BDF8', // electric cyan
  '#7DD3FC', // sky ice
  '#E0F2FE', // frost white
  '#FFFFFF', // chrome white
  '#0EA5E9', // azure
  '#FDE68A', // champagne gold
  '#34D399', // live emerald
];

function sessionKeyFor(targetDateIso: string): string {
  return `gizverse_celebration_seen_${targetDateIso}`;
}

/**
 * Pre-renders crisp luminous sprites onto tiny offscreen canvases once so the
 * animation loop draws them with fast drawImage() calls (zero shadowBlur per frame).
 */
function buildGlowSprites(): HTMLCanvasElement[] {
  return PALETTE.map((color) => {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const g = c.getContext('2d');
    if (g) {
      const grad = g.createRadialGradient(16, 16, 1, 16, 16, 15);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.28, color);
      grad.addColorStop(0.65, `${color}55`);
      grad.addColorStop(1, `${color}00`);
      g.fillStyle = grad;
      g.fillRect(0, 0, 32, 32);
    }
    return c;
  });
}

function buildStarSprites(): HTMLCanvasElement[] {
  return PALETTE.map((color) => {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const g = c.getContext('2d');
    if (g) {
      const grad = g.createRadialGradient(16, 16, 0, 16, 16, 14);
      grad.addColorStop(0, `${color}AA`);
      grad.addColorStop(1, `${color}00`);
      g.fillStyle = grad;
      g.fillRect(0, 0, 32, 32);

      g.fillStyle = '#FFFFFF';
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        const outer = (i * Math.PI) / 2;
        const inner = outer + Math.PI / 4;
        const ox = 16 + Math.cos(outer) * 11;
        const oy = 16 + Math.sin(outer) * 11;
        const ix = 16 + Math.cos(inner) * 2.8;
        const iy = 16 + Math.sin(inner) * 2.8;
        if (i === 0) g.moveTo(ox, oy);
        else g.lineTo(ox, oy);
        g.lineTo(ix, iy);
      }
      g.closePath();
      g.fill();
    }
    return c;
  });
}

export default function LaunchCelebration({
  targetDateIso,
  eventTitle,
  wordmarkUrl,
}: LaunchCelebrationProps) {
  const [active, setActive] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [durationMs, setDurationMs] = useState(CELEBRATION_DURATION_MS);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const secLabelRef = useRef<HTMLSpanElement | null>(null);
  const hasPlayedRef = useRef(false);

  // Trigger celebration when countdown ends live OR once per session for a newly expired deadline
  useEffect(() => {
    hasPlayedRef.current = false;

    const trigger = (force: boolean) => {
      if (hasPlayedRef.current) return;
      const key = sessionKeyFor(targetDateIso);
      if (!force) {
        try {
          if (sessionStorage.getItem(key) === '1') {
            window.dispatchEvent(new CustomEvent('gizverse:celebration-complete'));
            return;
          }
        } catch {
          // ignore storage errors
        }
      }
      hasPlayedRef.current = true;
      try {
        sessionStorage.setItem(key, '1');
      } catch {
        // ignore storage errors
      }
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setDurationMs(prefersReduced ? REDUCED_DURATION_MS : CELEBRATION_DURATION_MS);
      setExiting(false);
      setActive(true);
    };

    const onCountdownEnded = (ev: Event) => {
      const detail = (ev as CustomEvent<{ liveTransition?: boolean }>).detail;
      trigger(Boolean(detail?.liveTransition));
    };

    window.addEventListener('gizverse:countdown-ended', onCountdownEnded);

    const deadlineMs = new Date(targetDateIso).getTime();
    if (Number.isFinite(deadlineMs) && deadlineMs <= Date.now()) {
      trigger(false);
    }

    return () => {
      window.removeEventListener('gizverse:countdown-ended', onCountdownEnded);
    };
  }, [targetDateIso]);

  // Run GPU-friendly sprite canvas + zero-rerender countdown label
  useEffect(() => {
    if (!active) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const totalMs = prefersReduced ? REDUCED_DURATION_MS : CELEBRATION_DURATION_MS;
    const startTs = performance.now();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Update seconds text directly via DOM ref (zero React re-renders during animation)
    let lastSec = -1;
    const updateSecText = (nowTs: number) => {
      const sec = Math.max(1, Math.ceil((totalMs - (nowTs - startTs)) / 1000));
      if (sec !== lastSec && secLabelRef.current) {
        lastSec = sec;
        secLabelRef.current.textContent = `${sec}s`;
      }
    };
    updateSecText(startTs);
    const secTimer = window.setInterval(() => updateSecText(performance.now()), 250);

    // Reveal Event Schedule right as fade-out starts
    const fadeTimer = window.setTimeout(() => {
      setExiting(true);
      window.dispatchEvent(new CustomEvent('gizverse:celebration-complete'));
    }, totalMs - FADE_OUT_MS);

    const endTimer = window.setTimeout(() => {
      setActive(false);
      setExiting(false);
      document.body.style.overflow = prevOverflow;
    }, totalMs);

    let rafId = 0;
    const burstTimers: number[] = [];
    const canvas = canvasRef.current;

    if (canvas && !prefersReduced) {
      const ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });
      const glowSprites = buildGlowSprites();
      const starSprites = buildStarSprites();

      const cores = navigator.hardwareConcurrency || 4;
      const isCompactOrLowSpec = window.innerWidth < 768 || cores <= 4;
      const maxParticles = isCompactOrLowSpec ? 115 : 210;
      const dprCap = isCompactOrLowSpec ? 1.15 : 1.5;

      let w = window.innerWidth;
      let h = window.innerHeight;
      let currentDpr = Math.min(window.devicePixelRatio || 1, dprCap);

      const resize = () => {
        currentDpr = Math.min(window.devicePixelRatio || 1, dprCap);
        w = window.innerWidth;
        h = window.innerHeight;
        canvas.width = Math.floor(w * currentDpr);
        canvas.height = Math.floor(h * currentDpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        ctx?.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);
      };
      resize();
      window.addEventListener('resize', resize, { passive: true });

      const particles: Particle[] = [];

      const pushParticle = (p: Particle) => {
        if (particles.length >= maxParticles) {
          particles.shift();
        }
        particles.push(p);
      };

      const spawnFirework = (cx: number, cy: number, baseCount: number, speedScale = 1) => {
        const count = Math.round(baseCount * (isCompactOrLowSpec ? 0.58 : 1));
        const mainColor = Math.floor(Math.random() * PALETTE.length);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.24;
          const speed = (2.4 + Math.random() * 5.8) * speedScale;
          const isStar = i % 5 === 0;
          const colorIdx = Math.random() < 0.6 ? mainColor : Math.floor(Math.random() * PALETTE.length);
          pushParticle({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.35,
            size: isStar ? 14 + Math.random() * 10 : 12 + Math.random() * 10,
            colorIdx,
            alpha: 1,
            decay: 0.011 + Math.random() * 0.011,
            gravity: 0.075,
            drag: 0.966,
            kind: isStar ? 2 : 0,
            rotation: 0,
            vRot: 0,
            tilt: 0,
            vTilt: 0,
          });
        }
      };

      const spawnConfetti = (ox: number, oy: number, dirX: number, baseCount: number) => {
        const count = Math.round(baseCount * (isCompactOrLowSpec ? 0.55 : 1));
        for (let i = 0; i < count; i++) {
          const baseAngle = dirX > 0 ? -Math.PI * 0.33 : -Math.PI * 0.67;
          const angle = baseAngle + (Math.random() - 0.5) * 0.9;
          const speed = 7.5 + Math.random() * 10.5;
          pushParticle({
            x: ox,
            y: oy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 6 + Math.random() * 5,
            colorIdx: Math.floor(Math.random() * PALETTE.length),
            alpha: 1,
            decay: 0.005 + Math.random() * 0.004,
            gravity: 0.2,
            drag: 0.976,
            kind: 1,
            rotation: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.22,
            tilt: Math.random() * Math.PI,
            vTilt: 0.09 + Math.random() * 0.14,
          });
        }
      };

      // Staggered multi-wave celebration bursts
      spawnFirework(w * 0.5, h * 0.42, 42, 1.25);
      spawnConfetti(0, h * 0.92, 1, 34);
      spawnConfetti(w, h * 0.92, -1, 34);

      burstTimers.push(
        window.setTimeout(() => {
          spawnFirework(w * 0.2, h * 0.26, 32, 1.0);
          spawnFirework(w * 0.8, h * 0.24, 32, 1.0);
        }, 780),
        window.setTimeout(() => {
          spawnFirework(w * 0.16, h * 0.52, 28, 0.95);
          spawnFirework(w * 0.84, h * 0.5, 28, 0.95);
          spawnConfetti(w * 0.06, h * 0.98, 1, 24);
          spawnConfetti(w * 0.94, h * 0.98, -1, 24);
        }, 1700),
        window.setTimeout(() => {
          spawnFirework(w * 0.32, h * 0.2, 32, 1.0);
          spawnFirework(w * 0.68, h * 0.22, 32, 1.0);
        }, 2800),
        window.setTimeout(() => {
          spawnFirework(w * 0.22, h * 0.34, 36, 1.1);
          spawnFirework(w * 0.78, h * 0.32, 36, 1.1);
          spawnConfetti(0, h * 0.88, 1, 26);
          spawnConfetti(w, h * 0.88, -1, 26);
        }, 3950),
        window.setTimeout(() => {
          spawnFirework(w * 0.5, h * 0.18, 40, 1.15);
        }, 5050),
      );

      let lastFrame = performance.now();

      const render = (now: number) => {
        if (!ctx) return;
        // Delta-time normalized to 60fps so speed stays identical on 30/60/90/120Hz screens
        const dt = Math.min(Math.max((now - lastFrame) / 16.6667, 0.25), 2.5);
        lastFrame = now;

        ctx.clearRect(0, 0, w, h);

        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          const dragFactor = Math.pow(p.drag, dt);
          p.vx *= dragFactor;
          p.vy = p.vy * dragFactor + p.gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.alpha -= p.decay * dt;

          if (p.alpha <= 0.03 || p.y > h + 50 || p.x < -50 || p.x > w + 50) {
            particles.splice(i, 1);
            continue;
          }

          ctx.globalAlpha = p.alpha;

          if (p.kind === 1) {
            // Fast 2D tumbling confetti ribbon (no save/restore overhead except transform)
            p.rotation += p.vRot * dt;
            p.tilt += p.vTilt * dt;
            const sy = Math.cos(p.tilt);
            const hw = p.size * 0.5;
            const hh = p.size * 0.28 * sy;
            ctx.fillStyle = PALETTE[p.colorIdx];
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
            ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);
          } else {
            // Ultra-fast pre-rendered sprite draw (zero shadowBlur!)
            const sprite = p.kind === 2 ? starSprites[p.colorIdx] : glowSprites[p.colorIdx];
            const half = p.size * 0.5;
            ctx.drawImage(sprite, p.x - half, p.y - half, p.size, p.size);
          }
        }

        ctx.globalAlpha = 1;
        rafId = requestAnimationFrame(render);
      };

      rafId = requestAnimationFrame(render);

      return () => {
        window.clearInterval(secTimer);
        window.clearTimeout(fadeTimer);
        window.clearTimeout(endTimer);
        burstTimers.forEach((t) => window.clearTimeout(t));
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
        document.body.style.overflow = prevOverflow;
      };
    }

    return () => {
      window.clearInterval(secTimer);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(endTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, [active]);

  if (!active || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={`celebration-overlay fixed inset-0 z-[9998] flex items-center justify-center overflow-hidden transition-opacity duration-700 ${
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(ellipse 85% 75% at 50% 44%, #0C2544 0%, #061326 48%, #02060D 100%)',
      }}
      role="status"
      aria-live="polite"
      aria-label={`${eventTitle} is now live`}
    >
      {/* Lightweight ambient cyber grid (no blur filter, pure linear-gradient) */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(rgba(56,189,248,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.18) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
        aria-hidden="true"
      />

      {/* Lightweight radial spotlight accents (no blur-3xl!) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle 42vw at 18% 14%, rgba(56,189,248,0.16), transparent 70%), radial-gradient(circle 38vw at 84% 18%, rgba(253,230,138,0.11), transparent 70%)',
        }}
        aria-hidden="true"
      />

      {/* GPU-composited expanding shockwave rings */}
      <div
        className="celebration-ring-1 pointer-events-none absolute left-1/2 top-1/2 h-60 w-60 rounded-full border-2 border-[#7DD3FC]/75"
        aria-hidden="true"
      />
      <div
        className="celebration-ring-2 pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 rounded-full border border-[#FDE68A]/55"
        aria-hidden="true"
      />

      {/* Counter-rotating precision HUD orbital rings */}
      <div
        className="celebration-orbit-cw pointer-events-none absolute left-1/2 top-1/2 h-[320px] w-[320px] rounded-full border border-dashed border-[#38BDF8]/35 sm:h-[450px] sm:w-[450px]"
        aria-hidden="true"
      >
        <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-[#7DD3FC]" />
        <span className="absolute -bottom-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[#FDE68A]" />
      </div>
      <div
        className="celebration-orbit-ccw pointer-events-none absolute left-1/2 top-1/2 h-[390px] w-[390px] rounded-full border border-[#7DD3FC]/18 sm:h-[540px] sm:w-[540px]"
        aria-hidden="true"
      >
        <span className="absolute left-0 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-300" />
        <span className="absolute right-0 top-1/2 h-2 w-2 translate-x-1/2 -translate-y-1/2 rounded-full bg-[#38BDF8]" />
      </div>

      {/* High-FPS Sprite Fireworks & Metallic Confetti Canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        aria-hidden="true"
      />

      {/* Centerpiece Celebration Card (no backdrop-blur for 60fps mobile) */}
      <div className="celebration-emblem-pop relative z-20 mx-4 w-full max-w-xl">
        <div className="celebration-float relative overflow-hidden rounded-3xl border border-[#7DD3FC]/45 bg-gradient-to-b from-[#0C1D36] via-[#071326] to-[#040A14] p-7 text-center shadow-[0_18px_60px_-18px_rgba(56,189,248,0.45),inset_0_1px_0_rgba(255,255,255,0.2)] sm:p-10">
          {/* GPU shimmer sweep */}
          <div className="celebration-card-shimmer pointer-events-none absolute inset-0 overflow-hidden rounded-3xl" aria-hidden="true" />

          {/* Corner HUD reticle brackets */}
          <span className="pointer-events-none absolute left-3 top-3 h-5 w-5 rounded-tl-lg border-l-2 border-t-2 border-[#7DD3FC]/80" aria-hidden="true" />
          <span className="pointer-events-none absolute right-3 top-3 h-5 w-5 rounded-tr-lg border-r-2 border-t-2 border-[#FDE68A]/80" aria-hidden="true" />
          <span className="pointer-events-none absolute bottom-3 left-3 h-5 w-5 rounded-bl-lg border-b-2 border-l-2 border-[#38BDF8]/80" aria-hidden="true" />
          <span className="pointer-events-none absolute bottom-3 right-3 h-5 w-5 rounded-br-lg border-b-2 border-r-2 border-emerald-300/80" aria-hidden="true" />

          <div className="relative z-10 flex flex-col items-center space-y-5">
            {/* Glowing Crest */}
            <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-[#7DD3FC]/60 bg-gradient-to-br from-[#0EA5E9]/35 via-[#38BDF8]/15 to-[#FDE68A]/20 shadow-[0_0_28px_rgba(56,189,248,0.4),inset_0_1px_0_rgba(255,255,255,0.3)]">
              <Trophy className="h-9 w-9 text-[#FDE68A]" />
              <Sparkles className="absolute -right-2 -top-2 h-5 w-5 text-[#7DD3FC]" />
              <Sparkles className="absolute -bottom-1.5 -left-2 h-4 w-4 text-emerald-300" />
            </div>

            {/* Status Pill */}
            <span className="badge-mono inline-flex items-center gap-2 rounded-full border border-emerald-400/55 bg-emerald-500/15 px-4 py-1 text-[11px] font-bold tracking-[0.2em] text-emerald-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              Countdown Complete
            </span>

            {/* Wordmark or Event Title */}
            {wordmarkUrl ? (
              <img
                src={wordmarkUrl}
                alt={eventTitle}
                className="h-auto w-full max-w-[260px] sm:max-w-[320px]"
              />
            ) : (
              <p className="font-display text-2xl font-black tracking-wider text-white sm:text-3xl">
                {eventTitle}
              </p>
            )}

            {/* Grand Headline */}
            <div className="space-y-1.5">
              <h2
                className="font-display text-3xl font-black uppercase tracking-tight sm:text-5xl"
                style={{
                  background:
                    'linear-gradient(100deg, #FFFFFF 0%, #7DD3FC 30%, #FDE68A 62%, #FFFFFF 100%)',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  color: 'transparent',
                }}
              >
                We Are Live!
              </h2>
              <p className="mx-auto max-w-sm text-xs leading-relaxed text-[#E0F2FE] sm:text-sm">
                The wait is over — welcome to the arena. Opening the official Event Schedule now.
              </p>
            </div>

            {/* Pure GPU scaleX progress bar (zero React re-renders) */}
            <div className="w-full max-w-xs space-y-2 pt-2">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#BAE6FD]">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5 text-[#38BDF8]" />
                  Revealing Schedule
                </span>
                <span ref={secLabelRef} className="tabular-nums text-[#7DD3FC]">
                  {Math.ceil(durationMs / 1000)}s
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full border border-[#1E3A5F] bg-[#060B14]">
                <div
                  className="celebration-progress-bar h-full w-full rounded-full bg-gradient-to-r from-[#0EA5E9] via-[#7DD3FC] to-[#FDE68A]"
                  style={{ animationDuration: `${durationMs}ms` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
