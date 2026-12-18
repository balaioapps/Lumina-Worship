import { useEffect, useRef } from 'react';
import type { BackgroundEffect, ThemePreset } from '../../types/worship';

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

interface FloatingParticle {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftAmp: number;
  phase: number;
  bokeh: boolean;
  alpha: number;
}

interface StarPoint {
  x: number;
  y: number;
  size: number;
  phase: number;
  twinkleSpeed: number;
  depth: number;
  tinted: boolean;
}

interface TargetVisuals {
  effect: BackgroundEffect;
  baseRgb: [number, number, number];
  midRgb: [number, number, number];
  glowRgb: [number, number, number];
  accentRgb: [number, number, number];
  cloudOpacity: number;
  vignetteStrength: number;
  motionSpeed: number;
}

const ALL_EFFECTS: BackgroundEffect[] = [
  'fog',
  'rays',
  'particles',
  'aurora',
  'starfield',
  'geometric',
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function AtmosphericCanvas({
  theme,
  motionSpeed,
  scrimOpacity,
  customMediaUrl,
  customMediaKind,
  isPreview = false,
}: AtmosphericCanvasProps) {
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const targetRef = useRef<TargetVisuals>({
    effect: theme.effect ?? 'fog',
    baseRgb: hexToRgb(theme.baseColor),
    midRgb: hexToRgb(theme.midColor),
    glowRgb: hexToRgb(theme.glowColor),
    accentRgb: hexToRgb(theme.accentColor),
    cloudOpacity: theme.minimal ? 0.08 : theme.cloudOpacity,
    vignetteStrength: theme.vignetteStrength,
    motionSpeed,
  });

  useEffect(() => {
    targetRef.current = {
      effect: theme.effect ?? 'fog',
      baseRgb: hexToRgb(theme.baseColor),
      midRgb: hexToRgb(theme.midColor),
      glowRgb: hexToRgb(theme.glowColor),
      accentRgb: hexToRgb(theme.accentColor),
      cloudOpacity: theme.minimal ? 0.08 : theme.cloudOpacity,
      vignetteStrength: theme.vignetteStrength,
      motionSpeed,
    };
  }, [theme, motionSpeed]);

  useEffect(() => {
    const baseCanvas = baseCanvasRef.current;
    const fxCanvas = fxCanvasRef.current;
    if (!baseCanvas || !fxCanvas) return;
    const baseCtx = baseCanvas.getContext('2d');
    const fxCtx = fxCanvas.getContext('2d');
    if (!baseCtx || !fxCtx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const baseW = isPreview ? 240 : 480;
    const baseH = isPreview ? 135 : 270;
    baseCanvas.width = baseW;
    baseCanvas.height = baseH;

    const fxW = isPreview ? 320 : 960;
    const fxH = isPreview ? 180 : 540;
    fxCanvas.width = fxW;
    fxCanvas.height = fxH;

    const current = {
      baseRgb: [...targetRef.current.baseRgb] as [number, number, number],
      midRgb: [...targetRef.current.midRgb] as [number, number, number],
      glowRgb: [...targetRef.current.glowRgb] as [number, number, number],
      accentRgb: [...targetRef.current.accentRgb] as [number, number, number],
      cloudOpacity: targetRef.current.cloudOpacity,
      vignetteStrength: targetRef.current.vignetteStrength,
      weights: {
        fog: targetRef.current.effect === 'fog' ? 1 : 0,
        rays: targetRef.current.effect === 'rays' ? 1 : 0,
        particles: targetRef.current.effect === 'particles' ? 1 : 0,
        aurora: targetRef.current.effect === 'aurora' ? 1 : 0,
        starfield: targetRef.current.effect === 'starfield' ? 1 : 0,
        geometric: targetRef.current.effect === 'geometric' ? 1 : 0,
      } as Record<BackgroundEffect, number>,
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

    const rand = seededRandom(42071);
    const particleCount = isPreview ? 28 : 68;
    const particles: FloatingParticle[] = Array.from({ length: particleCount }, (_, i) => {
      const bokeh = i % 4 === 0;
      return {
        x: rand(),
        y: rand(),
        radius: bokeh ? 0.012 + rand() * 0.022 : 0.002 + rand() * 0.0045,
        speedY: bokeh ? 0.018 + rand() * 0.022 : 0.028 + rand() * 0.045,
        driftAmp: 0.012 + rand() * 0.028,
        phase: rand() * Math.PI * 2,
        bokeh,
        alpha: bokeh ? 0.18 + rand() * 0.24 : 0.4 + rand() * 0.45,
      };
    });

    const starCount = isPreview ? 50 : 125;
    const stars: StarPoint[] = Array.from({ length: starCount }, () => ({
      x: rand(),
      y: rand(),
      size: 0.7 + rand() * 2.1,
      phase: rand() * Math.PI * 2,
      twinkleSpeed: 0.7 + rand() * 1.9,
      depth: 0.35 + rand() * 0.65,
      tinted: rand() > 0.58,
    }));

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 12;

    const renderRays = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      weight: number
    ) => {
      const [gr, gg, gb] = current.glowRgb.map(Math.round);
      const [ar, ag, ab] = current.accentRgb.map(Math.round);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const beams = [
        { ox: 0.16, angle: 0.28, spread: 0.16, speed: 0.24, phase: 0.2, strength: 0.36 },
        { ox: 0.34, angle: 0.12, spread: 0.19, speed: 0.19, phase: 1.5, strength: 0.42 },
        { ox: 0.5, angle: 0.0, spread: 0.24, speed: 0.16, phase: 2.6, strength: 0.48 },
        { ox: 0.68, angle: -0.14, spread: 0.18, speed: 0.22, phase: 3.8, strength: 0.4 },
        { ox: 0.85, angle: -0.28, spread: 0.15, speed: 0.25, phase: 5.1, strength: 0.34 },
      ];

      for (const b of beams) {
        const sway = Math.sin(t * b.speed + b.phase) * 0.085;
        const pulse = 0.78 + 0.22 * Math.sin(t * (b.speed * 1.6) + b.phase);
        const topX = b.ox * w;
        const topY = -h * 0.08;
        const bottomCenter = topX + Math.sin(b.angle + sway) * h * 1.1;
        const halfWidth = w * b.spread * (0.85 + 0.15 * Math.cos(t * 0.3 + b.phase));

        const grad = ctx.createLinearGradient(topX, topY, bottomCenter, h * 1.05);
        const a = b.strength * pulse * weight;
        grad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${(a * 0.95).toFixed(3)})`);
        grad.addColorStop(0.42, `rgba(${gr}, ${gg}, ${gb}, ${(a * 0.48).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${gr}, ${gg}, ${gb}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(topX - w * 0.015, topY);
        ctx.lineTo(topX + w * 0.015, topY);
        ctx.lineTo(bottomCenter + halfWidth, h * 1.08);
        ctx.lineTo(bottomCenter - halfWidth, h * 1.08);
        ctx.closePath();
        ctx.fill();
      }

      // Soft upper stage halo
      const halo = ctx.createRadialGradient(w * 0.5, -h * 0.05, 0, w * 0.5, h * 0.1, w * 0.62);
      halo.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${(0.4 * weight).toFixed(3)})`);
      halo.addColorStop(0.5, `rgba(${gr}, ${gg}, ${gb}, ${(0.14 * weight).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // Fine floating dust caught in stage beams
      for (let i = 0; i < Math.min(26, particles.length); i++) {
        const p = particles[i];
        const py = (((p.y - t * p.speedY * 0.38) % 1) + 1) % 1;
        const px = p.x + Math.sin(t * 0.35 + p.phase) * 0.02;
        const r = Math.max(1, p.radius * w * 0.45);
        const fade = Math.sin(py * Math.PI) * 0.55 * weight;
        ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, ${fade.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px * w, py * h, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const renderParticles = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      weight: number
    ) => {
      const [gr, gg, gb] = current.glowRgb.map(Math.round);
      const [ar, ag, ab] = current.accentRgb.map(Math.round);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (const p of particles) {
        const rawY = (((p.y - t * p.speedY) % 1.16) + 1.16) % 1.16 - 0.08;
        const px = (p.x + Math.sin(t * 0.42 + p.phase) * p.driftAmp) * w;
        const py = rawY * h;
        const edgeFade = Math.max(0, Math.min(1, Math.sin(Math.max(0, Math.min(1, rawY)) * Math.PI) * 1.4));
        const twinkle = 0.65 + 0.35 * Math.sin(t * 1.2 + p.phase * 2.1);
        const alpha = p.alpha * edgeFade * twinkle * weight;
        if (alpha <= 0.01) continue;

        const rad = Math.max(1.2, p.radius * w);
        const grad = ctx.createRadialGradient(px, py, 0, px, py, rad);
        if (p.bokeh) {
          grad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${(alpha * 0.65).toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(${gr}, ${gg}, ${gb}, ${(alpha * 0.32).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${gr}, ${gg}, ${gb}, 0)`);
        } else {
          grad.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.95).toFixed(3)})`);
          grad.addColorStop(0.45, `rgba(${ar}, ${ag}, ${ab}, ${(alpha * 0.6).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${gr}, ${gg}, ${gb}, 0)`);
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const renderAurora = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      weight: number
    ) => {
      const [mr, mg, mb] = current.midRgb.map(Math.round);
      const [gr, gg, gb] = current.glowRgb.map(Math.round);
      const [ar, ag, ab] = current.accentRgb.map(Math.round);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const ribbons = [
        { yBase: 0.34, amp: 0.1, freq: 1.9, speed: 0.42, height: 0.34, phase: 0.0, alpha: 0.46 },
        { yBase: 0.48, amp: 0.12, freq: 1.4, speed: -0.32, height: 0.38, phase: 2.1, alpha: 0.42 },
        { yBase: 0.64, amp: 0.09, freq: 2.3, speed: 0.28, height: 0.32, phase: 4.2, alpha: 0.36 },
      ];

      const steps = isPreview ? 24 : 56;
      for (let rIdx = 0; rIdx < ribbons.length; rIdx++) {
        const rb = ribbons[rIdx];
        const pts: Array<[number, number]> = [];
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const x = u * w;
          const wave =
            Math.sin(u * Math.PI * rb.freq + t * rb.speed + rb.phase) * rb.amp +
            Math.cos(u * Math.PI * (rb.freq * 1.7) - t * rb.speed * 0.65 + rb.phase) * (rb.amp * 0.45);
          const y = (rb.yBase + wave) * h;
          pts.push([x, y]);
        }

        const ribbonH = rb.height * h;
        const grad = ctx.createLinearGradient(0, (rb.yBase - 0.18) * h, 0, (rb.yBase + rb.height + 0.14) * h);
        const a = rb.alpha * weight;
        grad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0)`);
        grad.addColorStop(0.28, `rgba(${ar}, ${ag}, ${ab}, ${(a * 0.85).toFixed(3)})`);
        grad.addColorStop(0.58, `rgba(${gr}, ${gg}, ${gb}, ${(a * 0.6).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${mr}, ${mg}, ${mb}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1] - ribbonH * 0.22);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i][0], pts[i][1] - ribbonH * 0.22);
        }
        for (let i = pts.length - 1; i >= 0; i--) {
          const spread = ribbonH * (0.72 + 0.28 * Math.sin((i / steps) * Math.PI + t * 0.35 + rIdx));
          ctx.lineTo(pts[i][0], pts[i][1] + spread);
        }
        ctx.closePath();
        ctx.fill();

        // Crisp luminous silk crest line
        ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${(a * 0.55).toFixed(3)})`;
        ctx.lineWidth = isPreview ? 1 : 1.8;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i][0], pts[i][1]);
        }
        ctx.stroke();
      }

      ctx.restore();
    };

    const renderStarfield = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      weight: number
    ) => {
      const [gr, gg, gb] = current.glowRgb.map(Math.round);
      const [ar, ag, ab] = current.accentRgb.map(Math.round);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Subtle diagonal milky nebula band
      const neb = ctx.createLinearGradient(0, h * 0.85, w, h * 0.15);
      neb.addColorStop(0, 'rgba(0,0,0,0)');
      neb.addColorStop(0.35, `rgba(${gr}, ${gg}, ${gb}, ${(0.22 * weight).toFixed(3)})`);
      neb.addColorStop(0.65, `rgba(${ar}, ${ag}, ${ab}, ${(0.18 * weight).toFixed(3)})`);
      neb.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, w, h);

      const scaleFactor = isPreview ? 0.55 : 1;
      for (const s of stars) {
        const px = (((s.x + t * 0.0025 * s.depth) % 1) + 1) % 1 * w;
        const py = (((s.y - t * 0.0012 * s.depth) % 1) + 1) % 1 * h;
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.twinkleSpeed + s.phase));
        const alpha = twinkle * (0.45 + 0.55 * s.depth) * weight;
        const r = s.size * scaleFactor;

        if (r > 1.45 * scaleFactor) {
          const glow = ctx.createRadialGradient(px, py, 0, px, py, r * 3.4);
          glow.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.95).toFixed(3)})`);
          glow.addColorStop(0.4, `rgba(${ar}, ${ag}, ${ab}, ${(alpha * 0.4).toFixed(3)})`);
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(px, py, r * 3.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = s.tinted
            ? `rgba(${ar}, ${ag}, ${ab}, ${alpha.toFixed(3)})`
            : `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Delicate slow shooting star every ~9 seconds
      const cycle = (t * 0.11) % 1;
      if (cycle < 0.16 && !isPreview) {
        const p = cycle / 0.16;
        const sx = w * (0.78 - p * 0.42);
        const sy = h * (0.12 + p * 0.24);
        const tailX = sx + w * 0.09;
        const tailY = sy - h * 0.052;
        const fade = Math.sin(p * Math.PI) * 0.75 * weight;
        const sg = ctx.createLinearGradient(sx, sy, tailX, tailY);
        sg.addColorStop(0, `rgba(255, 255, 255, ${fade.toFixed(3)})`);
        sg.addColorStop(0.4, `rgba(${ar}, ${ag}, ${ab}, ${(fade * 0.5).toFixed(3)})`);
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.strokeStyle = sg;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
      }

      ctx.restore();
    };

    const renderGeometric = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      weight: number
    ) => {
      const [gr, gg, gb] = current.glowRgb.map(Math.round);
      const [ar, ag, ab] = current.accentRgb.map(Math.round);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Flowing perspective wireframe wave lines
      const rows = isPreview ? 7 : 12;
      const cols = isPreview ? 14 : 26;
      ctx.lineWidth = isPreview ? 0.8 : 1.15;

      for (let r = 0; r < rows; r++) {
        const v = r / (rows - 1);
        const baseY = h * (0.14 + v * 0.78);
        const rowAlpha = (0.12 + 0.18 * Math.sin(v * Math.PI)) * weight;
        ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${rowAlpha.toFixed(3)})`;
        ctx.beginPath();
        for (let c = 0; c <= cols; c++) {
          const u = c / cols;
          const x = u * w;
          const offset =
            Math.sin(u * Math.PI * 2.5 + t * 0.55 + r * 0.5) * (h * 0.032) +
            Math.cos(u * Math.PI * 1.4 - t * 0.35 + r * 0.35) * (h * 0.02);
          const y = baseY + offset;
          if (c === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Rotating translucent geometric rings / diamonds centered for conference energy
      const cx = w * 0.5;
      const cy = h * 0.5;
      const shapes = [
        { radius: Math.min(w, h) * 0.34, sides: 6, rot: t * 0.08, alpha: 0.24 },
        { radius: Math.min(w, h) * 0.52, sides: 6, rot: -t * 0.055 + 0.5, alpha: 0.18 },
        { radius: Math.min(w, h) * 0.72, sides: 4, rot: t * 0.04 + 0.78, alpha: 0.14 },
      ];

      for (const sh of shapes) {
        ctx.strokeStyle = `rgba(${gr}, ${gg}, ${gb}, ${(sh.alpha * 1.45 * weight).toFixed(3)})`;
        ctx.lineWidth = isPreview ? 1 : 1.5;
        ctx.beginPath();
        for (let i = 0; i <= sh.sides; i++) {
          const ang = sh.rot + (i / sh.sides) * Math.PI * 2;
          const px = cx + Math.cos(ang) * sh.radius;
          const py = cy + Math.sin(ang) * sh.radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }

      // Subtle glowing diagonal accent lines
      ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${(0.18 * weight).toFixed(3)})`;
      ctx.lineWidth = isPreview ? 0.8 : 1.2;
      for (let i = -2; i <= 4; i++) {
        const shift = ((t * 0.035) % 1) * w * 0.28;
        const startX = i * w * 0.28 + shift - w * 0.1;
        ctx.beginPath();
        ctx.moveTo(startX, 0);
        ctx.lineTo(startX - h * 0.55, h);
        ctx.stroke();
      }

      ctx.restore();
    };

    let rafRunning = true;
    const renderFrame = (now: number) => {
      if (!rafRunning) return;
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      const target = targetRef.current;

      const blend = prefersReduced ? 1 : 1 - Math.exp(-dt * 3.4);
      for (let i = 0; i < 3; i++) {
        current.baseRgb[i] = lerp(current.baseRgb[i], target.baseRgb[i], blend);
        current.midRgb[i] = lerp(current.midRgb[i], target.midRgb[i], blend);
        current.glowRgb[i] = lerp(current.glowRgb[i], target.glowRgb[i], blend);
        current.accentRgb[i] = lerp(current.accentRgb[i], target.accentRgb[i], blend);
      }
      current.cloudOpacity = lerp(current.cloudOpacity, target.cloudOpacity, blend);
      current.vignetteStrength = lerp(current.vignetteStrength, target.vignetteStrength, blend);

      for (const eff of ALL_EFFECTS) {
        const goal = target.effect === eff ? 1 : 0;
        current.weights[eff] = lerp(current.weights[eff], goal, blend);
      }

      if (!prefersReduced) {
        elapsed += dt * target.motionSpeed;
      }

      // 1. Base Atmospheric Layer (smooth volumetric fog + interpolated palette)
      baseCtx.globalCompositeOperation = 'source-over';
      baseCtx.fillStyle = `rgb(${Math.round(current.baseRgb[0])}, ${Math.round(current.baseRgb[1])}, ${Math.round(current.baseRgb[2])})`;
      baseCtx.fillRect(0, 0, baseW, baseH);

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
            Math.max(baseW, baseH) *
            (0.9 + 0.12 * Math.sin(elapsed * 0.35 + puff.phase));

          const px = cx * baseW;
          const py = cy * baseH;

          const grad = baseCtx.createRadialGradient(px, py, r * 0.04, px, py, r);
          const color = puff.layer === 2 ? current.glowRgb : current.midRgb;
          const alpha =
            (puff.layer === 2 ? 0.34 : puff.layer === 1 ? 0.42 : 0.52) * current.cloudOpacity;

          const cr = Math.round(color[0]);
          const cg = Math.round(color[1]);
          const cb = Math.round(color[2]);

          grad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${alpha})`);
          grad.addColorStop(0.45, `rgba(${cr}, ${cg}, ${cb}, ${alpha * 0.45})`);
          grad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);

          baseCtx.globalCompositeOperation = puff.layer === 2 ? 'screen' : 'lighter';
          baseCtx.fillStyle = grad;
          baseCtx.beginPath();
          baseCtx.arc(px, py, r, 0, Math.PI * 2);
          baseCtx.fill();
        }
      }

      baseCtx.globalCompositeOperation = 'source-over';
      const vignette = baseCtx.createRadialGradient(
        baseW * 0.5,
        baseH * 0.48,
        baseW * 0.15,
        baseW * 0.5,
        baseH * 0.5,
        baseW * 0.72
      );
      vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vignette.addColorStop(0.65, `rgba(0, 0, 0, ${current.vignetteStrength * 0.35})`);
      vignette.addColorStop(1, `rgba(0, 0, 0, ${current.vignetteStrength})`);
      baseCtx.fillStyle = vignette;
      baseCtx.fillRect(0, 0, baseW, baseH);

      // 2. Crisp Foreground Generative FX Layer
      fxCtx.clearRect(0, 0, fxW, fxH);
      if (current.weights.rays > 0.015) {
        renderRays(fxCtx, fxW, fxH, elapsed, current.weights.rays);
      }
      if (current.weights.particles > 0.015) {
        renderParticles(fxCtx, fxW, fxH, elapsed, current.weights.particles);
      }
      if (current.weights.aurora > 0.015) {
        renderAurora(fxCtx, fxW, fxH, elapsed, current.weights.aurora);
      }
      if (current.weights.starfield > 0.015) {
        renderStarfield(fxCtx, fxW, fxH, elapsed, current.weights.starfield);
      }
      if (current.weights.geometric > 0.015) {
        renderGeometric(fxCtx, fxW, fxH, elapsed, current.weights.geometric);
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      rafRunning = false;
      cancelAnimationFrame(rafId);
    };
  }, [isPreview]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-black">
      {/* Layer 1: Soft continuously-morphing atmospheric shader backdrop */}
      <canvas
        ref={baseCanvasRef}
        className="h-full w-full object-cover"
        style={{ filter: 'blur(18px) saturate(1.12)', transform: 'scale(1.08)' }}
      />

      {/* Layer 2: Crisp 60fps generative FX overlay (rays, particles, aurora, starfield, geometric) */}
      <canvas
        ref={fxCanvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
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
