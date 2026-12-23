import React, { useEffect, useRef } from 'react';

export default function CyberGlobe() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let angle = 0;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 400;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    // Fibonacci sphere points
    const points: { x: number; y: number; z: number; accent: boolean }[] = [];
    const total = 180;
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < total; i++) {
      const y = 1 - (i / (total - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = golden * i;
      points.push({
        x: Math.cos(theta) * r,
        y,
        z: Math.sin(theta) * r,
        accent: i % 11 === 0,
      });
    }

    const draw = () => {
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const radius = 142;

      // Ambient radial glow (Light Gold & Silver)
      const glow = ctx.createRadialGradient(cx, cy, 18, cx, cy, 195);
      glow.addColorStop(0, 'rgba(229, 193, 88, 0.24)');
      glow.addColorStop(0.55, 'rgba(203, 213, 225, 0.12)');
      glow.addColorStop(1, 'rgba(8, 9, 14, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 195, 0, Math.PI * 2);
      ctx.fill();

      // Orbital rings
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.32);
      ctx.strokeStyle = 'rgba(229, 193, 88, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 178, 52, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(0.68);
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 168, 44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const projected = points.map((p) => {
        const x1 = p.x * cosA - p.z * sinA;
        const z1 = p.x * sinA + p.z * cosA;
        const tilt = 0.26;
        const y2 = p.y * Math.cos(tilt) - z1 * Math.sin(tilt);
        const z2 = p.y * Math.sin(tilt) + z1 * Math.cos(tilt);
        return {
          sx: cx + x1 * radius,
          sy: cy + y2 * radius,
          z: z2,
          accent: p.accent,
        };
      });

      // Subtle wireframe arcs between close front points
      for (let i = 0; i < projected.length; i++) {
        const a = projected[i];
        if (a.z < -0.15) continue;
        for (let j = i + 1; j < projected.length; j += 3) {
          const b = projected[j];
          if (b.z < -0.15) continue;
          const dist = Math.hypot(a.sx - b.sx, a.sy - b.sy);
          if (dist < 42) {
            ctx.strokeStyle = `rgba(229, 193, 88, ${(a.z + 0.3) * 0.16})`;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.stroke();
          }
        }
      }

      // Draw dots sorted by depth
      projected.sort((a, b) => a.z - b.z);
      for (const p of projected) {
        const depth = (p.z + 1) / 2;
        const dotR = p.accent ? 2.6 + depth * 1.4 : 1.1 + depth * 1.1;
        ctx.fillStyle = p.accent
          ? `rgba(245, 208, 97, ${0.5 + depth * 0.5})`
          : `rgba(226, 232, 240, ${0.22 + depth * 0.72})`;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, dotR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Core badge ring
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      if (!prefersReduced) {
        angle += 0.0045;
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="relative mx-auto flex h-[340px] w-[340px] items-center justify-center sm:h-[420px] sm:w-[420px]">
      <canvas
        ref={canvasRef}
        className="h-full w-full"
        aria-label="Animated digital globe illustration"
      />
      {/* Floating tech micro-badges */}
      <div className="animate-float glass-card absolute -left-2 top-14 rounded-xl px-3 py-1.5 text-xs sm:-left-6">
        <span className="badge-mono text-[#F5D061]">● 10 Tracks</span>
      </div>
      <div className="animate-float glass-card absolute -right-2 bottom-20 rounded-xl px-3 py-1.5 text-xs sm:-right-6" style={{ animationDelay: '1.5s' }}>
        <span className="badge-mono text-[#E2E8F0]">8H Finale</span>
      </div>
    </div>
  );
}
