import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface SplashProps {
  enabled: boolean;
  collegeName: string;
  departmentName: string;
  associationName: string;
  eventTitle: string;
  tagline: string;
  collegeLogoUrl?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  size: number;
  color: string;
  alpha: number;
  delay: number;
  shimmerOffset: number;
}

interface AmbientSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  gold: boolean;
}

declare global {
  interface Window {
    __GIZVERSE_SPLASH_SHOWN__?: boolean;
  }
}

const TOTAL_DURATION_MS = 4300;
const GOLD_SILVER_PALETTE = [
  '#F5D061',
  '#FDE68A',
  '#E5C158',
  '#F1F5F9',
  '#E2E8F0',
  '#CBD5E1',
];

export default function SplashScreen({
  enabled,
  collegeName,
  departmentName,
  associationName,
  eventTitle,
  tagline,
}: SplashProps) {
  const [visible, setVisible] = useState(false);
  const [phase, setPhase] = useState<'burst' | 'assemble' | 'reveal' | 'done'>('burst');
  const [progress, setProgress] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mouseRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });

  useEffect(() => {
    if (!enabled) return;
    // Play on EVERY fresh page open & browser refresh, but NOT on internal ClientRouter navigations
    if (window.__GIZVERSE_SPLASH_SHOWN__) return;
    window.__GIZVERSE_SPLASH_SHOWN__ = true;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setVisible(true);

    if (prefersReduced) {
      setPhase('reveal');
      setProgress(100);
      const quickTimer = window.setTimeout(() => setVisible(false), 1200);
      return () => window.clearTimeout(quickTimer);
    }

    const startTime = performance.now();
    const pTimer = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / (TOTAL_DURATION_MS - 350)) * 100));
      setProgress(pct);
    }, 45);

    const t1 = window.setTimeout(() => setPhase('assemble'), 650);
    const t2 = window.setTimeout(() => setPhase('reveal'), 2200);
    const t3 = window.setTimeout(() => {
      setPhase('done');
      setVisible(false);
    }, TOTAL_DURATION_MS);

    return () => {
      window.clearInterval(pTimer);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [enabled]);

  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const displayWord = (eventTitle || 'GIZVERSE 2027').toUpperCase();
    const cx = width / 2;
    const cy = height * 0.44;

    // Sample offscreen text pixels into magnetic particle targets
    const off = document.createElement('canvas');
    off.width = width;
    off.height = height;
    const offCtx = off.getContext('2d');
    const particles: Particle[] = [];

    if (offCtx) {
      const charFactor = Math.max(7.2, displayWord.length * 0.86);
      const fontSize = Math.max(32, Math.min(126, Math.floor(width / charFactor)));
      offCtx.clearRect(0, 0, width, height);
      offCtx.fillStyle = '#ffffff';
      offCtx.textAlign = 'center';
      offCtx.textBaseline = 'middle';
      offCtx.font = `700 ${fontSize}px "Space Grotesk", "Inter", system-ui, sans-serif`;
      offCtx.fillText(displayWord, cx, cy);

      const img = offCtx.getImageData(0, 0, width, height).data;
      const step = width < 640 ? 4 : width < 1024 ? 5 : 5;
      let idx = 0;

      for (let y = Math.max(0, Math.floor(cy - fontSize)); y < Math.min(height, Math.ceil(cy + fontSize)); y += step) {
        for (let x = 0; x < width; x += step) {
          const alpha = img[(y * width + x) * 4 + 3];
          if (alpha > 140) {
            // Split outward radially like an exploding energy core
            const angle = Math.random() * Math.PI * 2;
            const spread = Math.min(width, height) * (0.28 + Math.random() * 0.48);
            const sx = cx + Math.cos(angle) * (10 + Math.random() * 32);
            const sy = cy + Math.sin(angle) * (10 + Math.random() * 32);
            const isGold = (x / width + Math.sin(y * 0.03) * 0.08) < 0.56 ? Math.random() < 0.78 : Math.random() < 0.35;
            const color = isGold
              ? GOLD_SILVER_PALETTE[idx % 3]
              : GOLD_SILVER_PALETTE[3 + (idx % 3)];
            particles.push({
              x: sx,
              y: sy,
              vx: Math.cos(angle) * (spread * 0.022),
              vy: Math.sin(angle) * (spread * 0.022),
              tx: x,
              ty: y,
              size: width < 640 ? 1.7 + Math.random() * 1.1 : 1.9 + Math.random() * 1.35,
              color,
              alpha: 0.7 + Math.random() * 0.3,
              delay: 620 + Math.random() * 520,
              shimmerOffset: Math.random() * Math.PI * 2,
            });
            idx++;
          }
        }
      }
    }

    // Subtle floating metallic sparks
    const sparks: AmbientSpark[] = Array.from({ length: 65 }).map(() => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -0.15 - Math.random() * 0.45,
      r: 0.8 + Math.random() * 1.8,
      alpha: 0.15 + Math.random() * 0.45,
      gold: Math.random() > 0.42,
    }));

    const start = performance.now();
    let rafId = 0;

    const render = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);

      // Subtle central energy aura
      const auraR = Math.min(width, height) * (0.28 + Math.min(0.14, elapsed / 15000));
      const aura = ctx.createRadialGradient(cx, cy, 12, cx, cy, auraR);
      aura.addColorStop(0, 'rgba(245, 208, 97, 0.14)');
      aura.addColorStop(0.55, 'rgba(203, 213, 225, 0.07)');
      aura.addColorStop(1, 'rgba(8, 9, 14, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, width, height);

      // Expanding gaming boot shockwave rings during first 1.2s
      if (elapsed < 1400) {
        const ringT = elapsed / 1400;
        const ringR = 24 + ringT * Math.min(width, height) * 0.48;
        ctx.save();
        ctx.strokeStyle = `rgba(245, 208, 97, ${(1 - ringT) * 0.55})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(203, 213, 225, ${(1 - ringT) * 0.35})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR * 0.72, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Ambient drifting sparks
      for (const s of sparks) {
        s.x += s.vx;
        s.y += s.vy;
        if (s.y < -8) {
          s.y = height + 8;
          s.x = Math.random() * width;
        }
        if (s.x < -8) s.x = width + 8;
        if (s.x > width + 8) s.x = -8;
        ctx.fillStyle = s.gold
          ? `rgba(245, 208, 97, ${s.alpha})`
          : `rgba(226, 232, 240, ${s.alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Magnetic particles split -> swirl -> attract & lock onto text
      const mouse = mouseRef.current;
      const lockedStrength = elapsed > 1800 ? 0.16 : 0.085;
      const shimmerSweepX = ((elapsed - 2100) / 1400) * width;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (elapsed < p.delay) {
          // Burst / split outward with slight drag
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.965;
          p.vy *= 0.965;
        } else {
          // Magnetic spring attraction to exact letter target
          const dx = p.tx - p.x;
          const dy = p.ty - p.y;
          p.vx += dx * lockedStrength;
          p.vy += dy * lockedStrength;

          // Subtle magnetic cursor push-pull interaction
          if (mouse.active) {
            const mdx = p.x - mouse.x;
            const mdy = p.y - mouse.y;
            const mdist = Math.hypot(mdx, mdy);
            if (mdist < 90 && mdist > 0.1) {
              const force = (1 - mdist / 90) * 1.4;
              p.vx += (mdx / mdist) * force;
              p.vy += (mdy / mdist) * force;
            }
          }

          p.vx *= 0.78;
          p.vy *= 0.78;
          p.x += p.vx;
          p.y += p.vy;
        }

        // Light sweep gleam once letters assemble
        let glowBoost = 0;
        if (elapsed > 2100 && elapsed < 3650) {
          const distSweep = Math.abs(p.x - shimmerSweepX);
          if (distSweep < 52) glowBoost = (1 - distSweep / 52) * 0.9;
        }

        const pulse = 0.85 + Math.sin(elapsed * 0.005 + p.shimmerOffset) * 0.15;
        ctx.globalAlpha = Math.min(1, p.alpha * pulse + glowBoost * 0.4);
        ctx.fillStyle = glowBoost > 0.45 ? '#FFFFFF' : p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size + glowBoost * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    const onResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const onMouseMove = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    const onMouseLeave = () => {
      mouseRef.current.active = false;
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseleave', onMouseLeave);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseleave', onMouseLeave);
    };
  }, [visible, eventTitle]);

  const skip = () => {
    setPhase('done');
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.5, ease: 'easeInOut' }}
          className="fixed inset-0 z-[120] overflow-hidden bg-[#08090E] select-none"
          aria-label="GIZVERSE Splash Screen"
        >
          {/* Metallic corner grid & radial depth */}
          <div className="cyber-grid opacity-55" />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_25%,rgba(4,5,9,0.88)_100%)]" />

          {/* Full-screen magnetic particle canvas */}
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

          {/* Subtle gaming HUD corners */}
          <div className="pointer-events-none absolute left-5 top-5 h-7 w-7 border-l-2 border-t-2 border-[#E5C158]/55" />
          <div className="pointer-events-none absolute right-5 top-5 h-7 w-7 border-r-2 border-t-2 border-[#CBD5E1]/45" />
          <div className="pointer-events-none absolute bottom-5 left-5 h-7 w-7 border-b-2 border-l-2 border-[#CBD5E1]/45" />
          <div className="pointer-events-none absolute bottom-5 right-5 h-7 w-7 border-b-2 border-r-2 border-[#E5C158]/55" />

          {/* Skip button */}
          <button
            onClick={skip}
            className="badge-mono absolute right-7 top-7 z-20 cursor-pointer rounded-full border border-[#CBD5E1]/30 bg-[#0F131D]/80 px-3.5 py-1.5 text-[#CBD5E1] transition hover:border-[#F5D061] hover:text-[#F5D061]"
          >
            Skip ▸
          </button>

          {/* Department, College & Loading HUD positioned under the magnetic particle wordmark */}
          <div className="pointer-events-none absolute inset-x-0 bottom-[16%] z-10 flex flex-col items-center px-6 text-center sm:bottom-[18%]">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{
                opacity: phase === 'reveal' ? 1 : 0,
                y: phase === 'reveal' ? 0 : 14,
              }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
              className="space-y-2"
            >
              <p className="font-mono text-xs tracking-[0.26em] text-[#F5D061] uppercase sm:text-sm">
                {departmentName}
              </p>
              <p className="text-[11px] font-medium tracking-[0.18em] text-[#CBD5E1] uppercase sm:text-xs">
                {collegeName}
              </p>
              <p className="pt-1 font-mono text-[10px] tracking-[0.22em] text-[#94A3B8] uppercase">
                {associationName} · {tagline}
              </p>
            </motion.div>

            {/* Gaming-style loading progress bar */}
            <div className="mt-7 w-64 max-w-[75vw] space-y-2">
              <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#1E2433]">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] via-[#FDE68A] to-[#E2E8F0] shadow-[0_0_12px_rgba(245,208,97,0.75)]"
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.08 }}
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[10px] tracking-widest text-[#94A3B8] uppercase">
                <span>
                  {phase === 'burst'
                    ? 'Initializing Core...'
                    : phase === 'assemble'
                      ? 'Assembling Field...'
                      : 'Launching Arena'}
                </span>
                <span className="tabular-nums text-[#FDE68A]">{progress}%</span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
