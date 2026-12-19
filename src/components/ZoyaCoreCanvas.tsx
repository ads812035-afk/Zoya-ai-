import { useEffect, useRef, type RefObject } from 'react';
import type { AudioStreamer } from '../services/AudioStreamer';

export type CoreVisualState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface ZoyaCoreCanvasProps {
  coreState: CoreVisualState;
  size?: 'sm' | 'md' | 'lg';
  audioRef?: RefObject<AudioStreamer | null>;
  onClick?: () => void;
  ariaLabel?: string;
}

interface NeuralNode {
  baseAngle: number;
  baseDist: number;
  speed: number;
  phase: number;
  radius: number;
}

/**
 * Futuristic ZOYA AI Core:
 * - Obsidian black circular center
 * - Golden animated neural-network graph & pulsing synapses
 * - Glowing pink circular border & rotating futuristic rings
 * - Reacts live to idle, listening, thinking, and speaking states
 */
export function ZoyaCoreCanvas({
  coreState,
  size = 'lg',
  audioRef,
  onClick,
  ariaLabel = 'Zoya AI Core',
}: ZoyaCoreCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<CoreVisualState>(coreState);
  stateRef.current = coreState;

  const sizeClass =
    size === 'sm'
      ? 'h-44 w-44'
      : size === 'md'
        ? 'h-56 w-56 sm:h-64 sm:w-64'
        : 'h-60 w-60 sm:h-72 sm:w-72';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const nodes: NeuralNode[] = Array.from({ length: 16 }, (_, i) => {
      if (i === 0) {
        return { baseAngle: 0, baseDist: 0, speed: 0, phase: 0, radius: 4.2 };
      }
      const ring = i <= 6 ? 0.36 : 0.68;
      const count = i <= 6 ? 6 : 9;
      const idx = i <= 6 ? i - 1 : i - 7;
      return {
        baseAngle: (idx / count) * Math.PI * 2 + (ring > 0.5 ? 0.25 : 0),
        baseDist: ring + (i % 3 === 0 ? 0.06 : -0.04),
        speed: (ring > 0.5 ? -1 : 1) * (0.28 + (i % 4) * 0.08),
        phase: i * 1.15,
        radius: ring > 0.5 ? 2.2 + (i % 2) * 0.8 : 3.0,
      };
    });

    const motes = Array.from({ length: 20 }, (_, i) => ({
      angle: (i / 20) * Math.PI * 2,
      dist: 0.78 + (i % 4) * 0.055,
      speed: (i % 2 === 0 ? 1 : -1) * (0.24 + (i % 5) * 0.06),
      r: i % 3 === 0 ? 2.2 : 1.5,
      pink: i % 2 === 0,
    }));

    let dim = 260;
    let dpr = 1;
    let rafId = 0;
    let time = 0;
    let energy = 0;
    let lastTs = performance.now();

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      dim = Math.max(160, Math.round(rect.width || 260));
      canvas.width = Math.floor(dim * dpr);
      canvas.height = Math.floor(dim * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      const s = stateRef.current;
      const audio = audioRef?.current;
      let targetEnergy = 0.06;
      let speedMul = 0.65;

      if (s === 'listening') {
        const mic = audio?.getInputLevel() ?? 0.25;
        targetEnergy = Math.max(0.22, mic);
        speedMul = 1.25;
      } else if (s === 'thinking') {
        targetEnergy = 0.42 + Math.sin(time * 5.2) * 0.12;
        speedMul = 2.4;
      } else if (s === 'speaking') {
        const out = audio?.getOutputLevel() ?? 0.35;
        targetEnergy = Math.max(0.32, out);
        speedMul = 1.75;
      }

      energy = energy + (targetEnergy - energy) * Math.min(1, dt * 8);
      time += prefersReducedMotion ? dt * 0.12 : dt * speedMul;

      ctx.clearRect(0, 0, dim, dim);

      const cx = dim / 2;
      const cy = dim / 2;
      const coreR = dim * (0.31 + energy * 0.025);

      // Soft outer glowing pink halo
      const halo = ctx.createRadialGradient(cx, cy, coreR * 0.85, cx, cy, dim * 0.5);
      halo.addColorStop(0, `rgba(255, 77, 141, ${0.34 + energy * 0.26})`);
      halo.addColorStop(0.45, `rgba(255, 133, 179, ${0.14 + energy * 0.12})`);
      halo.addColorStop(1, 'rgba(255, 77, 141, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, dim * 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Rotating outer futuristic segmented ring (pink)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 0.55);
      const outerR = coreR * 1.28;
      for (let i = 0; i < 3; i++) {
        const start = i * ((Math.PI * 2) / 3) + 0.18;
        ctx.strokeStyle =
          s === 'thinking' ? 'rgba(245, 185, 66, 0.85)' : 'rgba(255, 77, 141, 0.55)';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, outerR, start, start + 1.38);
        ctx.stroke();
      }
      ctx.restore();

      // Counter-rotating dashed gold ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-time * 0.42);
      ctx.setLineDash([4, 9]);
      ctx.strokeStyle = `rgba(245, 185, 66, ${0.38 + energy * 0.42})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 1.16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Orbiting particles around the AI core
      for (const m of motes) {
        const a = m.angle + time * m.speed;
        const rr = dim * 0.5 * (m.dist + Math.sin(time * 2 + m.angle) * 0.02 + energy * 0.04);
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr;
        ctx.fillStyle = m.pink
          ? `rgba(255, 77, 141, ${0.42 + energy * 0.42})`
          : `rgba(245, 185, 66, ${0.5 + energy * 0.4})`;
        ctx.beginPath();
        ctx.arc(px, py, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glowing pink circular border framing the obsidian black core
      const borderGrad = ctx.createLinearGradient(
        cx - coreR,
        cy - coreR,
        cx + coreR,
        cy + coreR
      );
      borderGrad.addColorStop(0, '#FF4D8D');
      borderGrad.addColorStop(0.5, s === 'thinking' ? '#FFD166' : '#FF8AB8');
      borderGrad.addColorStop(1, '#FF4D8D');
      ctx.strokeStyle = borderGrad;
      ctx.lineWidth = 4.5 + energy * 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR + 2, 0, Math.PI * 2);
      ctx.stroke();

      // Obsidian black circular center
      const coreGrad = ctx.createRadialGradient(
        cx - coreR * 0.25,
        cy - coreR * 0.28,
        coreR * 0.05,
        cx,
        cy,
        coreR
      );
      coreGrad.addColorStop(0, '#232534');
      coreGrad.addColorStop(0.52, '#0E1018');
      coreGrad.addColorStop(1, '#05060A');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();

      // Inner warm golden aura inside obsidian core
      const innerGold = ctx.createRadialGradient(cx, cy, 2, cx, cy, coreR * 0.92);
      innerGold.addColorStop(0, `rgba(255, 209, 102, ${0.24 + energy * 0.26})`);
      innerGold.addColorStop(0.6, `rgba(245, 185, 66, ${0.06 + energy * 0.1})`);
      innerGold.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = innerGold;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();

      // Compute golden neural-network node positions inside the black core
      const pts = nodes.map((n) => {
        if (n.baseDist === 0) {
          return { x: cx, y: cy, r: n.radius + energy * 2.2 };
        }
        const a = n.baseAngle + time * n.speed;
        const wobble = Math.sin(time * 2.2 + n.phase) * (3 + energy * 6);
        const rDist = coreR * n.baseDist + wobble;
        return {
          x: cx + Math.cos(a) * rDist,
          y: cy + Math.sin(a) * rDist,
          r: n.radius + energy * 1.1,
        };
      });

      // Draw golden neural edges
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dx = pts[i].x - pts[j].x;
          const dy = pts[i].y - pts[j].y;
          const d = Math.hypot(dx, dy);
          const maxD = coreR * 0.88;
          if (d < maxD) {
            const alpha = (1 - d / maxD) * (0.48 + energy * 0.42);
            ctx.strokeStyle = `rgba(255, 209, 102, ${alpha})`;
            ctx.lineWidth = i === 0 ? 1.45 : 0.95;
            ctx.beginPath();
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[j].x, pts[j].y);
            ctx.stroke();
          }
        }
      }

      // Draw golden neural nodes with bright centers
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const glowR = p.r * 2.7;
        const ng = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, glowR);
        ng.addColorStop(0, 'rgba(255, 224, 130, 0.95)');
        ng.addColorStop(0.5, `rgba(245, 185, 66, ${0.42 + energy * 0.25})`);
        ng.addColorStop(1, 'rgba(245, 185, 66, 0)');
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = i === 0 ? '#FFF3C4' : '#FFD166';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle glass specular highlight across top-left of core
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR - 4, Math.PI * 1.08, Math.PI * 1.56);
      ctx.stroke();

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [audioRef]);

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        className={`group relative flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FF4D8D]/40 transition-transform duration-200 hover:scale-[1.03] active:scale-[0.97] ${sizeClass}`}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-4 rounded-full bg-[#FF4D8D]/20 blur-2xl ${
            coreState !== 'idle' ? 'animate-pink-breathe' : ''
          }`}
        />
        <canvas
          ref={canvasRef}
          data-testid="zoya-core-canvas"
          className="relative h-full w-full"
        />
      </button>
    );
  }

  return (
    <div className={`relative flex items-center justify-center ${sizeClass}`}>
      <canvas
        ref={canvasRef}
        data-testid="zoya-core-canvas"
        aria-hidden="true"
        className="h-full w-full"
      />
    </div>
  );
}
