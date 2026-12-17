import { useEffect, useRef } from 'react';
import type { ThemePreset } from '../../types/worship';

interface AtmosphericCanvasProps {
  theme: ThemePreset;
  motionSpeed: number;
  scrimOpacity: number;
  customMediaUrl?: string | null;
  customMediaKind?: 'image' | 'video' | null;
  /** Render lighter cadence for small previews */
  isPreview?: boolean;
}

interface CloudPuff {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  phase: number;
  layer: 0 | 1 | 2;
}

interface TargetVisuals {
  baseRgb: [number, number, number];
  midRgb: [number, number, number];
  glowRgb: [number, number, number];
  cloudOpacity: number;
  vignetteStrength: number;
  motionSpeed: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function AtmosphericCanvas({
  theme,
  motionSpeed,
  scrimOpacity,
  customMediaUrl,
  customMediaKind,
  isPreview = false,
}: AtmosphericCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Store latest target colors/parameters in a ref so the animation loop never restarts on theme switch!
  const targetRef = useRef<TargetVisuals>({
    baseRgb: hexToRgb(theme.baseColor),
    midRgb: hexToRgb(theme.midColor),
    glowRgb: hexToRgb(theme.glowColor),
    cloudOpacity: theme.minimal ? 0.08 : theme.cloudOpacity,
    vignetteStrength: theme.vignetteStrength,
    motionSpeed,
  });

  useEffect(() => {
    targetRef.current = {
      baseRgb: hexToRgb(theme.baseColor),
      midRgb: hexToRgb(theme.midColor),
      glowRgb: hexToRgb(theme.glowColor),
      cloudOpacity: theme.minimal ? 0.08 : theme.cloudOpacity,
      vignetteStrength: theme.vignetteStrength,
      motionSpeed,
    };
  }, [theme, motionSpeed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const width = isPreview ? 240 : 480;
    const height = isPreview ? 135 : 270;
    canvas.width = width;
    canvas.height = height;

    // Live interpolated state starts at initial theme colors
    const current = {
      baseRgb: [...targetRef.current.baseRgb] as [number, number, number],
      midRgb: [...targetRef.current.midRgb] as [number, number, number],
      glowRgb: [...targetRef.current.glowRgb] as [number, number, number],
      cloudOpacity: targetRef.current.cloudOpacity,
      vignetteStrength: targetRef.current.vignetteStrength,
    };

    const clouds: CloudPuff[] = [
      { x: 0.18, y: 0.25, radius: 0.62, vx: 0.012, vy: 0.005, phase: 0.0, layer: 0 },
      { x: 0.82, y: 0.32, radius: 0.58, vx: -0.01, vy: 0.006, phase: 1.4, layer: 0 },
      { x: 0.48, y: 0.72, radius: 0.68, vx: 0.008, vy: -0.007, phase: 2.8, layer: 0 },
      { x: 0.3, y: 0.55, radius: 0.48, vx: 0.016, vy: -0.009, phase: 0.7, layer: 1 },
      { x: 0.68, y: 0.46, radius: 0.5, vx: -0.014, vy: 0.008, phase: 2.1, layer: 1 },
      { x: 0.52, y: 0.28, radius: 0.44, vx: 0.011, vy: 0.011, phase: 3.9, layer: 1 },
      { x: 0.22, y: 0.78, radius: 0.42, vx: -0.013, vy: -0.006, phase: 4.5, layer: 2 },
      { x: 0.78, y: 0.74, radius: 0.45, vx: 0.01, vy: -0.01, phase: 5.2, layer: 2 },
      { x: 0.5, y: 0.5, radius: 0.36, vx: -0.009, vy: 0.007, phase: 1.1, layer: 2 },
    ];

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 12;

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      const target = targetRef.current;

      // Smooth exponential color interpolation (~900ms settle time)
      const blend = prefersReduced ? 1 : 1 - Math.exp(-dt * 3.4);
      for (let i = 0; i < 3; i++) {
        current.baseRgb[i] = lerp(current.baseRgb[i], target.baseRgb[i], blend);
        current.midRgb[i] = lerp(current.midRgb[i], target.midRgb[i], blend);
        current.glowRgb[i] = lerp(current.glowRgb[i], target.glowRgb[i], blend);
      }
      current.cloudOpacity = lerp(current.cloudOpacity, target.cloudOpacity, blend);
      current.vignetteStrength = lerp(current.vignetteStrength, target.vignetteStrength, blend);

      if (!prefersReduced) {
        elapsed += dt * target.motionSpeed;
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgb(${Math.round(current.baseRgb[0])}, ${Math.round(current.baseRgb[1])}, ${Math.round(current.baseRgb[2])})`;
      ctx.fillRect(0, 0, width, height);

      if (current.cloudOpacity > 0.02) {
        for (const puff of clouds) {
          const driftX =
            Math.sin(elapsed * 0.28 + puff.phase) * 0.16 +
            Math.cos(elapsed * 0.14 + puff.phase * 1.7) * 0.09;
          const driftY = Math.cos(elapsed * 0.22 + puff.phase * 1.3) * 0.14;
          const cx = (((puff.x + driftX + elapsed * puff.vx * 0.12) % 1.4) + 1.4) % 1.4 - 0.2;
          const cy = (((puff.y + driftY + elapsed * puff.vy * 0.12) % 1.4) + 1.4) % 1.4 - 0.2;
          const r =
            puff.radius *
            Math.max(width, height) *
            (0.9 + 0.12 * Math.sin(elapsed * 0.35 + puff.phase));

          const px = cx * width;
          const py = cy * height;

          const grad = ctx.createRadialGradient(px, py, r * 0.04, px, py, r);
          const color = puff.layer === 2 ? current.glowRgb : current.midRgb;
          const alpha =
            (puff.layer === 2 ? 0.34 : puff.layer === 1 ? 0.42 : 0.52) * current.cloudOpacity;

          const cr = Math.round(color[0]);
          const cg = Math.round(color[1]);
          const cb = Math.round(color[2]);

          grad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${alpha})`);
          grad.addColorStop(0.45, `rgba(${cr}, ${cg}, ${cb}, ${alpha * 0.45})`);
          grad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);

          ctx.globalCompositeOperation = puff.layer === 2 ? 'screen' : 'lighter';
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalCompositeOperation = 'source-over';
      const vignette = ctx.createRadialGradient(
        width * 0.5,
        height * 0.48,
        width * 0.15,
        width * 0.5,
        height * 0.5,
        width * 0.72
      );
      vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vignette.addColorStop(0.65, `rgba(0, 0, 0, ${current.vignetteStrength * 0.35})`);
      vignette.addColorStop(1, `rgba(0, 0, 0, ${current.vignetteStrength})`);
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [isPreview]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-black">
      {/* Persistent continuously-morphing atmospheric shader layer */}
      <canvas
        ref={canvasRef}
        className="h-full w-full object-cover"
        style={{ filter: 'blur(18px) saturate(1.12)', transform: 'scale(1.08)' }}
      />

      {/* Smooth cross-fading custom media overlay (video or image) */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ease-out ${
          customMediaUrl ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {customMediaUrl && customMediaKind === 'video' ? (
          <video
            key={customMediaUrl}
            src={customMediaUrl}
            autoPlay
            loop
            muted
            playsInline
            className="h-full w-full object-cover"
          />
        ) : customMediaUrl && customMediaKind === 'image' ? (
          <img
            src={customMediaUrl}
            alt="Fundo da projeção"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : null}
      </div>

      {/* Measured contrast scrim */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          background: `radial-gradient(circle at 50% 48%, rgba(0,0,0,${(scrimOpacity * 0.45).toFixed(2)}) 0%, rgba(0,0,0,${scrimOpacity.toFixed(2)}) 100%)`,
        }}
      />
    </div>
  );
}
