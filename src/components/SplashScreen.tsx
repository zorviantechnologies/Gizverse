import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface SplashProps {
  enabled: boolean;
  collegeName: string;
  departmentName: string;
  associationName?: string;
  eventTitle: string;
  tagline: string;
  collegeLogoUrl?: string;
  techTitansLogoUrl?: string;
  gizverseWordmarkUrl?: string;
}

interface AmbientSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  sky: boolean;
}

declare global {
  interface Window {
    __GIZVERSE_SPLASH_SHOWN__?: boolean;
  }
}

type SplashPhase = 'ppg' | 'tech-titans' | 'gizverse' | 'done';

const TECH_TITANS_START_MS = 2100;
const GIZVERSE_START_MS = 4200;
const TOTAL_DURATION_MS = 7400;

export default function SplashScreen({
  enabled,
  collegeName,
  departmentName,
  eventTitle,
  tagline,
  collegeLogoUrl = '/images/ppg-logo.jpeg',
  techTitansLogoUrl = '/images/tech-titans.jpeg',
  gizverseWordmarkUrl = '',
}: SplashProps) {
  const [visible, setVisible] = useState(false);
  const [phase, setPhase] = useState<SplashPhase>('ppg');
  const [progress, setProgress] = useState(0);
  const [transparentPpgUrl, setTransparentPpgUrl] = useState<string>(collegeLogoUrl);
  const [transparentWordmarkUrl, setTransparentWordmarkUrl] = useState<string>(gizverseWordmarkUrl);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Helper to strip black/near-black background pixels so only the logo/wordmark shows
  useEffect(() => {
    const stripBlack = (src: string, setter: (v: string) => void) => {
      if (!src) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = img.naturalWidth || img.width;
          c.height = img.naturalHeight || img.height;
          const cctx = c.getContext('2d');
          if (!cctx) return;
          cctx.drawImage(img, 0, 0);
          const frame = cctx.getImageData(0, 0, c.width, c.height);
          const d = frame.data;
          for (let i = 0; i < d.length; i += 4) {
            const maxCh = Math.max(d[i], d[i + 1], d[i + 2]);
            if (maxCh < 28) {
              d[i + 3] = 0;
            } else if (maxCh < 54) {
              d[i + 3] = Math.round(((maxCh - 28) / 26) * 255);
            }
          }
          cctx.putImageData(frame, 0, 0);
          setter(c.toDataURL('image/png'));
        } catch {
          setter(src);
        }
      };
      img.src = src;
    };

    stripBlack(collegeLogoUrl, setTransparentPpgUrl);
    stripBlack(gizverseWordmarkUrl, setTransparentWordmarkUrl);
  }, [collegeLogoUrl, gizverseWordmarkUrl]);

  useEffect(() => {
    if (!enabled) return;
    // Play ONLY on a fresh load or browser refresh of the Home page ('/').
    // Refreshing any other page goes directly to that page without splash.
    if (window.__GIZVERSE_SPLASH_SHOWN__) return;
    window.__GIZVERSE_SPLASH_SHOWN__ = true;
    if (window.location.pathname !== '/') return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setVisible(true);

    if (prefersReduced) {
      setPhase('gizverse');
      setProgress(100);
      const quickTimer = window.setTimeout(() => setVisible(false), 1200);
      return () => window.clearTimeout(quickTimer);
    }

    const startTime = performance.now();
    const pTimer = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / (TOTAL_DURATION_MS - 300)) * 100));
      setProgress(pct);
    }, 45);

    const t1 = window.setTimeout(() => setPhase('tech-titans'), TECH_TITANS_START_MS);
    const t2 = window.setTimeout(() => setPhase('gizverse'), GIZVERSE_START_MS);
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

    const sparks: AmbientSpark[] = Array.from({ length: 75 }).map(() => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -0.2 - Math.random() * 0.5,
      r: 0.8 + Math.random() * 1.8,
      alpha: 0.2 + Math.random() * 0.5,
      sky: Math.random() > 0.35,
    }));

    const start = performance.now();
    let rafId = 0;

    const render = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height * 0.45;
      const auraR = Math.min(width, height) * (0.3 + Math.min(0.14, elapsed / 15000));
      const aura = ctx.createRadialGradient(cx, cy, 12, cx, cy, auraR);
      aura.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
      aura.addColorStop(0.55, 'rgba(255, 255, 255, 0.06)');
      aura.addColorStop(1, 'rgba(6, 11, 20, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, width, height);

      for (const s of sparks) {
        s.x += s.vx;
        s.y += s.vy;
        if (s.y < -8) {
          s.y = height + 8;
          s.x = Math.random() * width;
        }
        if (s.x < -8) s.x = width + 8;
        if (s.x > width + 8) s.x = -8;
        ctx.fillStyle = s.sky
          ? `rgba(56, 189, 248, ${s.alpha})`
          : `rgba(255, 255, 255, ${s.alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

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

    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [visible]);

  const handleSkip = () => {
    setPhase('done');
    setVisible(false);
  };

  const titleParts = (eventTitle || 'GIZVERSE 2027').toUpperCase().split(' ');
  const mainWord = titleParts[0] || 'GIZVERSE';
  const yearWord = titleParts.slice(1).join(' ');

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.55, ease: 'easeInOut' }}
          className="fixed inset-0 z-[120] overflow-hidden bg-[#060B14] select-none"
          aria-label="GIZVERSE Splash Screen"
        >
          {/* Sky-blue & white grid & radial depth */}
          <div className="cyber-grid opacity-60" />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_25%,rgba(4,8,16,0.9)_100%)]" />

          {/* Ambient sky-blue & white starfield canvas */}
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

          {/* Skip Intro button */}
          <button
            type="button"
            onClick={handleSkip}
            className="absolute right-7 top-7 z-30 cursor-pointer rounded-full border border-[#38BDF8]/40 bg-[#0A1324]/80 px-3.5 py-1.5 font-mono text-[11px] tracking-wider text-white/90 uppercase backdrop-blur transition hover:border-[#38BDF8] hover:text-[#7DD3FC]"
          >
            Skip Intro →
          </button>

          {/* Center Stage: 1. PPG Logo -> 2. Tech Titans Logo -> 3. GIZVERSE Orbitron Kinetic Reveal */}
          <div className="pointer-events-none relative z-10 flex h-full w-full flex-col items-center justify-center px-6 pb-20">
            <AnimatePresence mode="wait">
              {phase === 'ppg' && (
                <motion.div
                  key="stage-ppg"
                  initial={{ opacity: 0, scale: 0.72, y: 18 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 1.08, y: -12 }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col items-center text-center"
                >
                  <div className="relative flex items-center justify-center">
                    <motion.div
                      animate={{
                        filter: [
                          'drop-shadow(0 0 14px rgba(56,189,248,0.65)) drop-shadow(0 0 30px rgba(14,165,233,0.4))',
                          'drop-shadow(0 0 24px rgba(125,211,252,0.95)) drop-shadow(0 0 48px rgba(56,189,248,0.65))',
                          'drop-shadow(0 0 14px rgba(56,189,248,0.65)) drop-shadow(0 0 30px rgba(14,165,233,0.4))',
                        ],
                      }}
                      transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                      className="relative h-44 w-44 sm:h-52 sm:w-52"
                    >
                      <img
                        src={transparentPpgUrl}
                        alt={collegeName}
                        className="h-full w-full object-contain"
                      />
                    </motion.div>
                  </div>
                  <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25, duration: 0.45 }}
                    className="mt-7 font-mono text-xs tracking-[0.28em] text-[#7DD3FC] uppercase sm:text-sm"
                  >
                    Proudly Presented By
                  </motion.p>
                  <motion.h2
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.38, duration: 0.45 }}
                    className="mt-2 font-display text-xl font-bold tracking-wide text-white sm:text-3xl"
                  >
                    {collegeName}
                  </motion.h2>
                </motion.div>
              )}

              {phase === 'tech-titans' && (
                <motion.div
                  key="stage-tech-titans"
                  initial={{ opacity: 0, scale: 0.72, y: 18 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 1.08, y: -12 }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col items-center text-center"
                >
                  <div className="relative flex items-center justify-center">
                    <motion.div
                      animate={{ rotate: -360 }}
                      transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
                      className="absolute -inset-4 rounded-full border border-dashed border-white/50"
                    />
                    <motion.div
                      animate={{ scale: [1, 1.08, 1], opacity: [0.6, 0.95, 0.6] }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                      className="absolute -inset-2 rounded-full bg-[#0EA5E9]/25 blur-xl"
                    />
                    <div className="relative h-44 w-44 overflow-hidden rounded-full border-2 border-[#38BDF8]/80 bg-black p-1.5 shadow-[0_0_50px_rgba(56,189,248,0.55)] sm:h-52 sm:w-52">
                      <img
                        src={techTitansLogoUrl}
                        alt="Tech Titans"
                        className="h-full w-full rounded-full object-cover"
                      />
                    </div>
                  </div>
                  <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.22, duration: 0.45 }}
                    className="mt-7 font-mono text-xs tracking-[0.26em] text-[#38BDF8] uppercase sm:text-sm"
                  >
                    {departmentName}
                  </motion.p>
                  <motion.h2
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.35, duration: 0.45 }}
                    className="mt-2 font-display text-xl font-bold tracking-wide text-white sm:text-3xl"
                  >
                    Tech Titans
                  </motion.h2>
                </motion.div>
              )}

              {phase === 'gizverse' && (
                <motion.div
                  key="stage-gizverse"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 1.06 }}
                  transition={{ duration: 0.45 }}
                  className="relative flex flex-col items-center text-center"
                >
                  {/* Expanding cyber shockwave ring */}
                  <motion.div
                    initial={{ scale: 0.25, opacity: 0.9 }}
                    animate={{ scale: 2.4, opacity: 0 }}
                    transition={{ duration: 1.4, ease: 'easeOut' }}
                    className="pointer-events-none absolute h-40 w-40 rounded-full border-2 border-[#38BDF8]"
                  />

                  {/* GIZVERSE Wordmark Image (black background removed) */}
                  <div className="relative overflow-hidden px-4 py-3" style={{ perspective: '900px' }}>
                    {transparentWordmarkUrl ? (
                      <motion.div
                        initial={{ opacity: 0, rotateX: 55, scale: 0.72, y: 24 }}
                        animate={{ opacity: 1, rotateX: 0, scale: 1, y: 0 }}
                        transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                        className="relative mx-auto w-[290px] sm:w-[440px] md:w-[540px]"
                      >
                        <img
                          src={transparentWordmarkUrl}
                          alt="GIZVERSE"
                          className="h-auto w-full object-contain drop-shadow-[0_0_24px_rgba(56,189,248,0.6)]"
                        />
                      </motion.div>
                    ) : (
                      <motion.div
                        initial={{ opacity: 0, rotateX: 65, scale: 0.72, y: 24 }}
                        animate={{ opacity: 1, rotateX: 0, scale: 1, y: 0 }}
                        transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                        className="bg-gradient-to-b from-white via-[#7DD3FC] to-[#0EA5E9] bg-clip-text text-5xl font-black tracking-[0.14em] text-transparent sm:text-7xl"
                        style={{ fontFamily: '"Audiowide", "Orbitron", sans-serif' }}
                      >
                        {mainWord}
                      </motion.div>
                    )}

                    {/* Sweeping sky-blue & white light beam */}
                    <motion.div
                      initial={{ x: '-120%', opacity: 0 }}
                      animate={{ x: '130%', opacity: [0, 0.95, 0] }}
                      transition={{ delay: 0.7, duration: 1.1, ease: 'easeInOut' }}
                      className="pointer-events-none absolute inset-y-0 w-24 -skew-x-12 bg-gradient-to-r from-transparent via-white/75 to-transparent blur-sm"
                    />
                  </div>

                  {yearWord && (
                    <motion.div
                      initial={{ opacity: 0, letterSpacing: '0.7em', scale: 0.9 }}
                      animate={{ opacity: 1, letterSpacing: '0.45em', scale: 1 }}
                      transition={{ delay: 0.65, duration: 0.6, ease: 'easeOut' }}
                      className="mt-2 text-xl font-normal text-white sm:text-3xl"
                      style={{ fontFamily: '"Audiowide", "Orbitron", sans-serif' }}
                    >
                      {yearWord}
                    </motion.div>
                  )}

                  <motion.div
                    initial={{ scaleX: 0, opacity: 0 }}
                    animate={{ scaleX: 1, opacity: 1 }}
                    transition={{ delay: 0.85, duration: 0.55 }}
                    className="mt-5 h-[2px] w-48 bg-gradient-to-r from-transparent via-[#38BDF8] to-transparent sm:w-64"
                  />

                  <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 1.0, duration: 0.5 }}
                    className="mt-4 font-mono text-xs tracking-[0.26em] text-white uppercase sm:text-sm"
                  >
                    THINK BUILD INNOVATE
                  </motion.p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Bottom HUD: Sky-Blue & White Progress Bar */}
          <div className="pointer-events-none absolute inset-x-0 bottom-[10%] z-10 flex flex-col items-center px-6 text-center sm:bottom-[12%]">
            <div className="w-64 max-w-[75vw] space-y-2">
              <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#132238]">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[#0EA5E9] via-[#38BDF8] to-[#FFFFFF] shadow-[0_0_12px_rgba(56,189,248,0.85)]"
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.08 }}
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[10px] tracking-widest text-[#BAE6FD] uppercase">
                <span>
                  {phase === 'ppg'
                    ? 'PPG Institute...'
                    : phase === 'tech-titans'
                      ? 'Tech Titans...'
                      : 'Launching GIZVERSE'}
                </span>
                <span className="tabular-nums text-white">{progress}%</span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
