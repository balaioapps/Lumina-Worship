import { useEffect, useRef, useState } from 'react';
import type { BackgroundEffect, ThemePreset } from '../../types/worship';

interface AtmosphericCanvasProps {
  theme: ThemePreset;
  motionSpeed: number;
  smokeIntensity?: number;
  smokeSpeed?: number;
  scrimOpacity: number;
  customMediaUrl?: string | null;
  customMediaKind?: 'image' | 'video' | null;
  customMediaFilter?: string;
  customMediaPosition?: string;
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
  smokeIntensity: number;
  smokeSpeed: number;
  hasBackdropImage: boolean;
  hasCustomMedia: boolean;
}

const ALL_EFFECTS: BackgroundEffect[] = [
  'fog',
  'rays',
  'particles',
  'aurora',
  'starfield',
  'geometric',
  'cross',
  'fire',
  'clouds',
  'prism',
  'liquid',
  'halo',
  'topo',
  'mosaic',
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
  smokeIntensity = 0.55,
  smokeSpeed = 0.85,
  scrimOpacity,
  customMediaUrl,
  customMediaKind,
  customMediaFilter,
  customMediaPosition,
  isPreview = false,
}: AtmosphericCanvasProps) {
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const backdropMotionRef = useRef<HTMLDivElement | null>(null);
  const backdropLightRef = useRef<HTMLDivElement | null>(null);
  const [failedBackdropUrl, setFailedBackdropUrl] = useState<string | null>(null);

  const activeBackdropUrl =
    theme.backdropImageUrl && theme.backdropImageUrl !== failedBackdropUrl
      ? theme.backdropImageUrl
      : null;

  const targetRef = useRef<TargetVisuals>({
    effect: theme.effect ?? 'fog',
    baseRgb: hexToRgb(theme.baseColor),
    midRgb: hexToRgb(theme.midColor),
    glowRgb: hexToRgb(theme.glowColor),
    accentRgb: hexToRgb(theme.accentColor),
    cloudOpacity: theme.minimal ? 0.08 : theme.cloudOpacity,
    vignetteStrength: theme.vignetteStrength,
    motionSpeed,
    smokeIntensity: Math.max(0, Math.min(1, smokeIntensity)),
    smokeSpeed: Math.max(0, Math.min(2, smokeSpeed)),
    hasBackdropImage: Boolean(activeBackdropUrl),
    hasCustomMedia: Boolean(customMediaUrl),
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
      smokeIntensity: Math.max(0, Math.min(1, smokeIntensity)),
      smokeSpeed: Math.max(0, Math.min(2, smokeSpeed)),
      hasBackdropImage: Boolean(activeBackdropUrl),
      hasCustomMedia: Boolean(customMediaUrl),
    };
  }, [theme, motionSpeed, smokeIntensity, smokeSpeed, activeBackdropUrl, customMediaUrl]);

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
      smokeIntensity: targetRef.current.smokeIntensity,
      weights: {
        fog: targetRef.current.effect === 'fog' ? 1 : 0,
        rays: targetRef.current.effect === 'rays' ? 1 : 0,
        particles: targetRef.current.effect === 'particles' ? 1 : 0,
        aurora: targetRef.current.effect === 'aurora' ? 1 : 0,
        starfield: targetRef.current.effect === 'starfield' ? 1 : 0,
        geometric: targetRef.current.effect === 'geometric' ? 1 : 0,
        cross: targetRef.current.effect === 'cross' ? 1 : 0,
        fire: targetRef.current.effect === 'fire' ? 1 : 0,
        clouds: targetRef.current.effect === 'clouds' ? 1 : 0,
        prism: targetRef.current.effect === 'prism' ? 1 : 0,
        liquid: targetRef.current.effect === 'liquid' ? 1 : 0,
        halo: targetRef.current.effect === 'halo' ? 1 : 0,
        topo: targetRef.current.effect === 'topo' ? 1 : 0,
        mosaic: targetRef.current.effect === 'mosaic' ? 1 : 0,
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
    let smokeElapsed = 18;

    interface SmokePlume {
      baseX: number;
      baseY: number;
      rx: number;
      ry: number;
      speed: number;
      direction: 1 | -1;
      bobAmp: number;
      bobFreq: number;
      phase: number;
      layer: 'ground' | 'mid' | 'veil';
      mode: 'screen' | 'source-over';
      opacity: number;
      tilt: number;
    }

    const smokeRand = seededRandom(91373);
    const smokePlumeCount = isPreview ? 14 : 26;
    const smokePlumes: SmokePlume[] = Array.from({ length: smokePlumeCount }, (_, i) => {
      const layer: SmokePlume['layer'] =
        i % 5 === 0 ? 'veil' : i % 2 === 0 ? 'ground' : 'mid';
      const isGround = layer === 'ground';
      const isVeil = layer === 'veil';
      const rx = isVeil
        ? 0.36 + smokeRand() * 0.16
        : isGround
          ? 0.27 + smokeRand() * 0.16
          : 0.22 + smokeRand() * 0.15;
      const ry = isVeil
        ? 0.16 + smokeRand() * 0.08
        : isGround
          ? 0.14 + smokeRand() * 0.08
          : 0.11 + smokeRand() * 0.07;
      return {
        baseX: smokeRand() * 1.6,
        baseY: isGround
          ? 0.68 + smokeRand() * 0.28
          : isVeil
            ? 0.28 + smokeRand() * 0.44
            : 0.18 + smokeRand() * 0.56,
        rx,
        ry,
        speed: isGround
          ? 0.022 + smokeRand() * 0.024
          : isVeil
            ? 0.012 + smokeRand() * 0.016
            : 0.018 + smokeRand() * 0.022,
        direction: i % 2 === 0 ? 1 : -1,
        bobAmp: 0.025 + smokeRand() * 0.038,
        bobFreq: 0.16 + smokeRand() * 0.2,
        phase: smokeRand() * Math.PI * 2,
        layer,
        mode: i % 3 === 0 ? 'source-over' : 'screen',
        opacity: isVeil
          ? 0.09 + smokeRand() * 0.08
          : isGround
            ? 0.16 + smokeRand() * 0.12
            : 0.09 + smokeRand() * 0.08,
        tilt: (smokeRand() - 0.5) * 0.18,
      };
    });

    // Pure volumetric drifting smoke/mist banks — zero circular dots or rising particles
    const renderVolumetricSmoke = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      intensity: number
    ) => {
      if (intensity <= 0.01) return;
      const [br, bg, bb] = current.baseRgb.map(Math.round);
      const [mr, mg, mb] = current.midRgb.map(Math.round);
      const [gr, gg, gb] = current.glowRgb.map(Math.round);
      const [ar, ag, ab] = current.accentRgb.map(Math.round);

      ctx.save();

      // Subtle rolling low-stage mist bed so ground fog reads as one continuous volume
      const bedPulse = 0.85 + 0.15 * Math.sin(t * 0.22);
      const bedShiftX = w * (0.5 + Math.sin(t * 0.14) * 0.14);
      const bedGrad = ctx.createLinearGradient(bedShiftX * 0.25, h * 1.04, bedShiftX * 0.25, h * 0.42);
      bedGrad.addColorStop(0, `rgba(${gr}, ${gg}, ${gb}, ${(0.24 * intensity * bedPulse).toFixed(3)})`);
      bedGrad.addColorStop(0.45, `rgba(${mr}, ${mg}, ${mb}, ${(0.14 * intensity * bedPulse).toFixed(3)})`);
      bedGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = bedGrad;
      ctx.fillRect(0, h * 0.4, w, h * 0.62);

      // Multi-plane billowing smoke banks with opposing parallax drift & organic breathing
      for (let i = 0; i < smokePlumes.length; i++) {
        const plume = smokePlumes[i];
        const span = 1.72;
        const wrapped = (((plume.baseX + t * plume.speed * plume.direction) % span) + span) % span;
        const cx = (wrapped - 0.36) * w;
        const cy =
          (plume.baseY +
            Math.sin(t * plume.bobFreq + plume.phase) * plume.bobAmp +
            Math.cos(t * (plume.bobFreq * 0.62) + plume.phase * 1.7) * (plume.bobAmp * 0.48)) *
          h;

        const breath = 0.88 + 0.18 * Math.sin(t * (plume.bobFreq * 1.15) + plume.phase);
        const rx = w * plume.rx * breath;
        const ry = h * plume.ry * (0.9 + 0.14 * Math.cos(t * (plume.bobFreq * 0.9) + plume.phase));

        const alphaFade = 0.72 + 0.28 * Math.sin(t * 0.21 + plume.phase * 1.3);
        const alpha = plume.opacity * alphaFade * intensity * 1.35;
        if (alpha <= 0.008) continue;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(plume.tilt + Math.sin(t * 0.09 + plume.phase) * 0.05);
        ctx.scale(1, ry / rx);

        ctx.globalCompositeOperation = plume.mode;
        const grad = ctx.createRadialGradient(0, 0, rx * 0.04, 0, 0, rx);

        if (plume.mode === 'screen') {
          const isLitCore = plume.layer !== 'veil' && i % 4 === 1;
          const r0 = isLitCore ? Math.round(lerp(gr, ar, 0.55)) : gr;
          const g0 = isLitCore ? Math.round(lerp(gg, ag, 0.55)) : gg;
          const b0 = isLitCore ? Math.round(lerp(gb, ab, 0.55)) : gb;
          grad.addColorStop(0, `rgba(${r0}, ${g0}, ${b0}, ${Math.min(0.65, alpha).toFixed(3)})`);
          grad.addColorStop(0.38, `rgba(${gr}, ${gg}, ${gb}, ${(alpha * 0.52).toFixed(3)})`);
          grad.addColorStop(0.7, `rgba(${mr}, ${mg}, ${mb}, ${(alpha * 0.18).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${mr}, ${mg}, ${mb}, 0)`);
        } else {
          grad.addColorStop(0, `rgba(${mr}, ${mg}, ${mb}, ${Math.min(0.55, alpha * 0.9).toFixed(3)})`);
          grad.addColorStop(0.5, `rgba(${br}, ${bg}, ${bb}, ${(alpha * 0.52).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Delicate slow diagonal backlit vapor wisps across upper-mid scene
      ctx.globalCompositeOperation = 'screen';
      const wispCount = isPreview ? 3 : 5;
      for (let i = 0; i < wispCount; i++) {
        const wX = ((((i * 0.31 + t * (0.015 + i * 0.004) * (i % 2 === 0 ? 1 : -1)) % 1.6) + 1.6) % 1.6 - 0.3) * w;
        const wY = h * (0.28 + (i % 3) * 0.17 + Math.sin(t * 0.18 + i * 2.1) * 0.045);
        const wR = w * (0.28 + (i % 2) * 0.1);
        const wRy = h * 0.085;
        const wAlpha = (0.075 + 0.04 * Math.sin(t * 0.29 + i * 1.4)) * intensity;
        ctx.save();
        ctx.translate(wX, wY);
        ctx.rotate((i % 2 === 0 ? -0.14 : 0.12) + Math.sin(t * 0.1 + i) * 0.04);
        ctx.scale(1, wRy / wR);
        const wg = ctx.createRadialGradient(0, 0, wR * 0.05, 0, 0, wR);
        wg.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${wAlpha.toFixed(3)})`);
        wg.addColorStop(0.42, `rgba(${gr}, ${gg}, ${gb}, ${(wAlpha * 0.45).toFixed(3)})`);
        wg.addColorStop(1, `rgba(${gr}, ${gg}, ${gb}, 0)`);
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.arc(0, 0, wR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    };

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

    // -----------------------------------------------------------------------
    // 8 NEW CHURCH MOTION GRAPHICS (CMG) REAL-TIME 60FPS ENGINES
    // -----------------------------------------------------------------------

    const renderCross = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      weight: number
    ) => {
      const [br, bg, bb] = current.baseRgb.map(Math.round);
      const [mr, mg, mb] = current.midRgb.map(Math.round);
      const [gr, gg, gb] = current.glowRgb.map(Math.round);
      const [ar, ag, ab] = current.accentRgb.map(Math.round);
      const cx = w * 0.5;
      const cy = h * 0.36;
      const breath = 0.88 + 0.12 * Math.sin(t * 0.52);
      const hasPhoto = targetRef.current.hasBackdropImage;

      ctx.save();

      // 1. Soft atmospheric god rays fanning behind the cross intersection
      ctx.globalCompositeOperation = 'screen';
      const rayCount = isPreview ? 8 : 14;
      const rayStrength = hasPhoto ? 0.62 : 1.0;
      for (let i = 0; i < rayCount; i++) {
        const angle = (i / rayCount) * Math.PI * 2 + Math.sin(t * 0.08 + i * 0.7) * 0.08 + t * 0.018;
        const spread = 0.055 + 0.035 * Math.sin(t * 0.31 + i * 1.47);
        const rayLen = Math.max(w, h) * 0.88;
        const pulse = 0.5 + 0.5 * Math.sin(t * 0.48 + i * 2.13);
        const alpha = (0.032 + 0.042 * pulse) * weight * breath * rayStrength;

        const grad = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.015, cx, cy, rayLen);
        grad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${(alpha * 2.2).toFixed(3)})`);
        grad.addColorStop(0.32, `rgba(${gr}, ${gg}, ${gb}, ${(alpha * 0.95).toFixed(3)})`);
        grad.addColorStop(0.75, `rgba(${mr}, ${mg}, ${mb}, ${(alpha * 0.25).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${gr}, ${gg}, ${gb}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(angle - spread) * rayLen, cy + Math.sin(angle - spread) * rayLen);
        ctx.lineTo(cx + Math.cos(angle + spread) * rayLen, cy + Math.sin(angle + spread) * rayLen);
        ctx.closePath();
        ctx.fill();
      }

      // 2. Soft breathing backlit halo bloom behind the cross intersection
      const auraR = Math.min(w, h) * (hasPhoto ? 0.42 : 0.52) * breath;
      const aura = ctx.createRadialGradient(cx, cy, 0, cx, cy, auraR);
      aura.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${((hasPhoto ? 0.16 : 0.36) * weight).toFixed(3)})`);
      aura.addColorStop(0.38, `rgba(${gr}, ${gg}, ${gb}, ${((hasPhoto ? 0.11 : 0.22) * weight).toFixed(3)})`);
      aura.addColorStop(1, `rgba(${gr}, ${gg}, ${gb}, 0)`);
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
      ctx.fill();

      // 3. Fallback silhouette cross (only drawn when no photographic artwork is loaded)
      if (!hasPhoto) {
        ctx.globalCompositeOperation = 'source-over';
        const vTop = h * 0.11;
        const vBottom = h * 0.85;
        const vWidth = Math.max(8, w * 0.026);
        const hHalf = Math.min(w * 0.135, h * 0.24);
        const hHeight = Math.max(8, h * 0.044);

        // Rim-lit silhouette outline
        ctx.shadowColor = `rgba(${ar}, ${ag}, ${ab}, ${(0.72 * weight * breath).toFixed(3)})`;
        ctx.shadowBlur = isPreview ? 10 : 28;
        ctx.fillStyle = `rgba(${br}, ${bg}, ${bb}, ${(0.92 * weight).toFixed(3)})`;
        ctx.fillRect(cx - vWidth * 0.5, vTop, vWidth, vBottom - vTop);
        ctx.fillRect(cx - hHalf, cy - hHeight * 0.5, hHalf * 2, hHeight);
        ctx.shadowBlur = 0;

        // Crisp subtle rim highlight
        ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${(0.36 * weight * breath).toFixed(3)})`;
        ctx.lineWidth = Math.max(1, w * 0.0014);
        ctx.strokeRect(cx - vWidth * 0.5, vTop, vWidth, vBottom - vTop);
        ctx.strokeRect(cx - hHalf, cy - hHeight * 0.5, hHalf * 2, hHeight);
      }

      // 4. Multi-plane drifting volumetric smoke banks (zero circular rising particles)
      renderVolumetricSmoke(ctx, w, h, smokeElapsed, Math.max(0.35, current.smokeIntensity) * weight);

      // 5. Gentle optical depth-of-field edge darkening around the perimeter
      ctx.globalCompositeOperation = 'source-over';
      const dofGrad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.4,
        Math.min(w, h) * 0.24,
        w * 0.5,
        h * 0.48,
        Math.max(w, h) * 0.68
      );
      dofGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      dofGrad.addColorStop(0.62, `rgba(${br}, ${bg}, ${bb}, ${(0.22 * weight).toFixed(3)})`);
      dofGrad.addColorStop(1, `rgba(0, 0, 0, ${(0.72 * weight).toFixed(3)})`);
      ctx.fillStyle = dofGrad;
      ctx.fillRect(0, 0, w, h);

      ctx.restore();
    };

    const renderFire = (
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

      // Bottom thermal glow bed
      const baseGlow = ctx.createLinearGradient(0, h, 0, h * 0.22);
      baseGlow.addColorStop(0, `rgba(${gr}, ${gg}, ${gb}, ${(0.45 * weight).toFixed(3)})`);
      baseGlow.addColorStop(0.5, `rgba(${gr}, ${gg}, ${gb}, ${(0.18 * weight).toFixed(3)})`);
      baseGlow.addColorStop(1, `rgba(${gr}, ${gg}, ${gb}, 0)`);
      ctx.fillStyle = baseGlow;
      ctx.fillRect(0, h * 0.22, w, h * 0.78);

      // Rising fluid flame tongues
      const plumes = isPreview ? 5 : 9;
      for (let i = 0; i < plumes; i++) {
        const u = (i + 0.5) / plumes;
        const baseX = u * w + Math.sin(t * 0.7 + i * 1.9) * (w * 0.035);
        const plumeH = h * (0.46 + 0.24 * Math.sin(t * 0.9 + i * 2.3));
        const plumeW = w * (0.14 + 0.05 * Math.cos(t * 0.6 + i));
        const sway = Math.sin(t * 1.15 + i * 1.4) * (w * 0.055);

        const grad = ctx.createLinearGradient(baseX, h, baseX + sway, h - plumeH);
        grad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${(0.34 * weight).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(${gr}, ${gg}, ${gb}, ${(0.24 * weight).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${gr}, ${gg}, ${gb}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(baseX - plumeW, h);
        ctx.quadraticCurveTo(
          baseX - plumeW * 0.35 + sway * 0.6,
          h - plumeH * 0.55,
          baseX + sway,
          h - plumeH
        );
        ctx.quadraticCurveTo(
          baseX + plumeW * 0.35 + sway * 0.6,
          h - plumeH * 0.55,
          baseX + plumeW,
          h
        );
        ctx.closePath();
        ctx.fill();
      }

      // Ascending embers & glowing sparks
      const emberCount = isPreview ? 22 : 56;
      for (let i = 0; i < emberCount; i++) {
        const p = particles[i % particles.length];
        const yNorm = (((p.y - t * (p.speedY * 2.1 + 0.03)) % 1.12) + 1.12) % 1.12 - 0.06;
        const xNorm = p.x + Math.sin(t * 1.2 + p.phase + yNorm * 4) * (p.driftAmp * 1.3);
        const fadeOut = Math.max(0, Math.min(1, yNorm * 1.35));
        const r = Math.max(1.1, p.radius * w * (p.bokeh ? 0.55 : 0.75));
        const alpha = p.alpha * fadeOut * 0.9 * weight;

        const g = ctx.createRadialGradient(xNorm * w, yNorm * h, 0, xNorm * w, yNorm * h, r * 2.6);
        g.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${alpha.toFixed(3)})`);
        g.addColorStop(0.45, `rgba(${gr}, ${gg}, ${gb}, ${(alpha * 0.5).toFixed(3)})`);
        g.addColorStop(1, `rgba(${gr}, ${gg}, ${gb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(xNorm * w, yNorm * h, r * 2.6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const renderClouds = (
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

      // Soft upper celestial sun/glory wash breaking through clouds
      const sunX = w * (0.5 + Math.sin(t * 0.08) * 0.12);
      const sunY = h * 0.16;
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, w * 0.62);
      sunGrad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${(0.34 * weight).toFixed(3)})`);
      sunGrad.addColorStop(0.42, `rgba(${gr}, ${gg}, ${gb}, ${(0.18 * weight).toFixed(3)})`);
      sunGrad.addColorStop(1, `rgba(${gr}, ${gg}, ${gb}, 0)`);
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, w, h);

      // Multi-layered drifting backlit volumetric cloud banks
      const bankCount = isPreview ? 10 : 18;
      for (let i = 0; i < bankCount; i++) {
        const layer = i % 3;
        const speed = 0.012 + layer * 0.008;
        const xNorm = ((((i * 0.217 + t * speed) % 1.45) + 1.45) % 1.45) - 0.22;
        const yNorm = 0.18 + layer * 0.26 + Math.sin(i * 1.7 + t * 0.14) * 0.06;
        const rx = w * (0.24 + (i % 4) * 0.065);
        const ry = h * (0.14 + (i % 3) * 0.045);
        const cx = xNorm * w;
        const cy = yNorm * h;

        const alpha = (0.13 + layer * 0.045) * weight;
        const useAccent = layer === 0;
        const cr = useAccent ? ar : gr;
        const cg = useAccent ? ag : gg;
        const cb = useAccent ? ab : gb;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        const grad = ctx.createRadialGradient(0, -rx * 0.12, rx * 0.05, 0, 0, rx);
        grad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${(alpha * 1.15).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(${cr}, ${cg}, ${cb}, ${(alpha * 0.72).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    };

    const renderPrism = (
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

      // Fluted vertical glass columns refracting gliding diagonal light waves
      const flutes = isPreview ? 18 : 34;
      const colW = w / flutes;

      for (let i = 0; i < flutes; i++) {
        const u = i / flutes;
        const wave1 = Math.sin(u * Math.PI * 3.2 - t * 0.42) * 0.5 + 0.5;
        const wave2 = Math.cos(u * Math.PI * 5.0 + t * 0.28) * 0.5 + 0.5;
        const intensity = (wave1 * 0.65 + wave2 * 0.35) * weight;
        const x = i * colW;

        const colGrad = ctx.createLinearGradient(x, 0, x + colW, 0);
        colGrad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${(0.04 + intensity * 0.24).toFixed(3)})`);
        colGrad.addColorStop(0.32, `rgba(${gr}, ${gg}, ${gb}, ${(0.08 + intensity * 0.32).toFixed(3)})`);
        colGrad.addColorStop(0.78, `rgba(${gr}, ${gg}, ${gb}, ${(0.02 + intensity * 0.08).toFixed(3)})`);
        colGrad.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, ${(0.05 + intensity * 0.16).toFixed(3)})`);

        ctx.fillStyle = colGrad;
        ctx.fillRect(x, 0, colW + 0.5, h);

        // Crisp glass rib highlight
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.035 + intensity * 0.08).toFixed(3)})`;
        ctx.fillRect(x, 0, Math.max(1, colW * 0.08), h);
      }

      // Soft diagonal light sweep refracted across the fluted glass
      const sweepX = ((t * 0.09) % 1.6 - 0.3) * w;
      const sweep = ctx.createLinearGradient(sweepX - w * 0.22, 0, sweepX + w * 0.22, h);
      sweep.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0)`);
      sweep.addColorStop(0.5, `rgba(${ar}, ${ag}, ${ab}, ${(0.22 * weight).toFixed(3)})`);
      sweep.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0)`);
      ctx.fillStyle = sweep;
      ctx.fillRect(0, 0, w, h);

      ctx.restore();
    };

    const renderLiquid = (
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

      const ribbons = isPreview ? 5 : 8;
      const steps = isPreview ? 18 : 34;

      for (let r = 0; r < ribbons; r++) {
        const yBase = h * (0.12 + (r / (ribbons - 1)) * 0.76);
        const thickness = h * (0.09 + (r % 3) * 0.035);
        const phase = r * 1.15;
        const speed = 0.28 + (r % 3) * 0.09;

        const topPts: [number, number][] = [];
        const botPts: [number, number][] = [];

        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const x = u * w;
          const wave =
            Math.sin(u * Math.PI * 2.2 + t * speed + phase) * (h * 0.095) +
            Math.cos(u * Math.PI * 3.7 - t * speed * 0.65 + phase) * (h * 0.045);
          const pinch = 0.55 + 0.45 * Math.sin(u * Math.PI * 2.8 + t * 0.35 + r);
          topPts.push([x, yBase + wave - thickness * pinch * 0.5]);
          botPts.push([x, yBase + wave + thickness * pinch * 0.5]);
        }

        const grad = ctx.createLinearGradient(0, yBase - thickness, w, yBase + thickness);
        grad.addColorStop(0, `rgba(${gr}, ${gg}, ${gb}, 0)`);
        grad.addColorStop(0.28, `rgba(${gr}, ${gg}, ${gb}, ${(0.22 * weight).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(${ar}, ${ag}, ${ab}, ${(0.28 * weight).toFixed(3)})`);
        grad.addColorStop(0.85, `rgba(${gr}, ${gg}, ${gb}, ${(0.16 * weight).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${gr}, ${gg}, ${gb}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        topPts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        for (let i = botPts.length - 1; i >= 0; i--) {
          ctx.lineTo(botPts[i][0], botPts[i][1]);
        }
        ctx.closePath();
        ctx.fill();

        // Specular glossy silk ridge line
        ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${(0.34 * weight).toFixed(3)})`;
        ctx.lineWidth = isPreview ? 0.9 : 1.5;
        ctx.beginPath();
        topPts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
      }

      ctx.restore();
    };

    const renderHalo = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      weight: number
    ) => {
      const [gr, gg, gb] = current.glowRgb.map(Math.round);
      const [ar, ag, ab] = current.accentRgb.map(Math.round);
      const cx = w * (0.5 + Math.sin(t * 0.16) * 0.035);
      const cy = h * (0.5 + Math.cos(t * 0.13) * 0.025);
      const minDim = Math.min(w, h);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Concentric glowing halo rings
      const rings = [
        { r: minDim * (0.28 + 0.025 * Math.sin(t * 0.45)), lw: minDim * 0.028, alpha: 0.32 },
        { r: minDim * (0.42 + 0.03 * Math.cos(t * 0.35 + 1)), lw: minDim * 0.018, alpha: 0.24 },
        { r: minDim * (0.58 + 0.035 * Math.sin(t * 0.28 + 2)), lw: minDim * 0.01, alpha: 0.16 },
      ];

      for (const ring of rings) {
        ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${(ring.alpha * weight).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.5, ring.lw);
        ctx.beginPath();
        ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(${gr}, ${gg}, ${gb}, ${(ring.alpha * 0.55 * weight).toFixed(3)})`;
        ctx.lineWidth = Math.max(3, ring.lw * 2.8);
        ctx.beginPath();
        ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Cinematic horizontal anamorphic lens flare streak
      const flareH = Math.max(4, h * 0.048);
      const flareGrad = ctx.createLinearGradient(0, cy, w, cy);
      flareGrad.addColorStop(0, `rgba(${gr}, ${gg}, ${gb}, 0)`);
      flareGrad.addColorStop(0.25, `rgba(${gr}, ${gg}, ${gb}, ${(0.22 * weight).toFixed(3)})`);
      flareGrad.addColorStop(0.5, `rgba(${ar}, ${ag}, ${ab}, ${(0.48 * weight).toFixed(3)})`);
      flareGrad.addColorStop(0.75, `rgba(${gr}, ${gg}, ${gb}, ${(0.22 * weight).toFixed(3)})`);
      flareGrad.addColorStop(1, `rgba(${gr}, ${gg}, ${gb}, 0)`);
      ctx.fillStyle = flareGrad;
      ctx.fillRect(0, cy - flareH * 0.5, w, flareH);

      // Sharp central anamorphic glint line
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.28 * weight).toFixed(3)})`;
      ctx.fillRect(w * 0.12, cy - 1, w * 0.76, isPreview ? 1 : 2);

      ctx.restore();
    };

    const renderTopo = (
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

      const contourCount = isPreview ? 11 : 20;
      const samples = isPreview ? 24 : 44;

      for (let c = 0; c < contourCount; c++) {
        const v = c / (contourCount - 1);
        const baseY = h * (0.08 + v * 0.88);
        const peakAlpha = (0.14 + 0.28 * Math.sin(v * Math.PI)) * weight;
        const isHighlight = c % 4 === 0;

        ctx.strokeStyle = isHighlight
          ? `rgba(${ar}, ${ag}, ${ab}, ${(peakAlpha * 1.15).toFixed(3)})`
          : `rgba(${gr}, ${gg}, ${gb}, ${peakAlpha.toFixed(3)})`;
        ctx.lineWidth = isHighlight ? (isPreview ? 1.1 : 1.75) : (isPreview ? 0.75 : 1.1);

        ctx.beginPath();
        for (let s = 0; s <= samples; s++) {
          const u = s / samples;
          const x = u * w;
          const ridge =
            Math.sin(u * Math.PI * 2.4 + t * 0.22 + c * 0.26) * (h * 0.055) +
            Math.cos(u * Math.PI * 4.1 - t * 0.16 + c * 0.18) * (h * 0.028) +
            Math.sin((u - 0.5) * Math.PI * 1.6 + c * 0.12) * (h * 0.04);
          const y = baseY + ridge;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      ctx.restore();
    };

    const renderMosaic = (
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

      // Breathing contemporary cathedral stained-glass diamond grid
      const cols = isPreview ? 8 : 14;
      const rows = isPreview ? 5 : 8;
      const cellW = w / cols;
      const cellH = h / rows;

      for (let r = -1; r <= rows + 1; r++) {
        for (let c = -1; c <= cols + 1; c++) {
          const offsetX = r % 2 === 0 ? 0 : cellW * 0.5;
          const cx = c * cellW + offsetX;
          const cy = r * cellH;
          const wave =
            Math.sin(c * 0.65 + r * 0.85 + t * 0.55) * 0.5 +
            Math.cos(c * 0.4 - r * 0.55 - t * 0.35) * 0.5;
          const norm = Math.max(0, (wave + 1) * 0.5);
          const useAccent = (c + r) % 3 === 0;
          const fillAlpha = (0.04 + norm * 0.2) * weight;
          const strokeAlpha = (0.08 + norm * 0.18) * weight;

          ctx.beginPath();
          ctx.moveTo(cx, cy - cellH * 0.62);
          ctx.lineTo(cx + cellW * 0.56, cy);
          ctx.lineTo(cx, cy + cellH * 0.62);
          ctx.lineTo(cx - cellW * 0.56, cy);
          ctx.closePath();

          ctx.fillStyle = useAccent
            ? `rgba(${ar}, ${ag}, ${ab}, ${(fillAlpha * 0.85).toFixed(3)})`
            : `rgba(${gr}, ${gg}, ${gb}, ${fillAlpha.toFixed(3)})`;
          ctx.fill();

          ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${strokeAlpha.toFixed(3)})`;
          ctx.lineWidth = isPreview ? 0.6 : 1.0;
          ctx.stroke();
        }
      }

      ctx.restore();
    };

    let rafRunning = true;
    let lastDrawTime = 0;
    const renderFrame = (now: number) => {
      if (!rafRunning) return;
      if (isPreview && typeof document !== 'undefined' && document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(renderFrame);
        return;
      }
      if (isPreview && now - lastDrawTime < 42) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }
      lastDrawTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      const target = targetRef.current;

      const isStatic = prefersReduced || target.motionSpeed <= 0;
      const blend = isStatic ? 1 : 1 - Math.exp(-dt * 3.4);
      for (let i = 0; i < 3; i++) {
        current.baseRgb[i] = lerp(current.baseRgb[i], target.baseRgb[i], blend);
        current.midRgb[i] = lerp(current.midRgb[i], target.midRgb[i], blend);
        current.glowRgb[i] = lerp(current.glowRgb[i], target.glowRgb[i], blend);
        current.accentRgb[i] = lerp(current.accentRgb[i], target.accentRgb[i], blend);
      }
      current.cloudOpacity = lerp(current.cloudOpacity, target.cloudOpacity, blend);
      current.vignetteStrength = lerp(current.vignetteStrength, target.vignetteStrength, blend);
      current.smokeIntensity = lerp(current.smokeIntensity, target.smokeIntensity, blend);

      for (const eff of ALL_EFFECTS) {
        const goal = target.effect === eff ? 1 : 0;
        current.weights[eff] = lerp(current.weights[eff], goal, blend);
      }

      if (!isStatic) {
        elapsed += dt * target.motionSpeed;
        smokeElapsed += dt * target.smokeSpeed;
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

      // 1.5. Smooth cinematic Ken Burns drift + gentle light breathing on photorealistic backdrops
      if (target.hasBackdropImage) {
        if (backdropMotionRef.current) {
          if (isStatic) {
            backdropMotionRef.current.style.transform = 'translate3d(0%, 0%, 0) scale(1)';
          } else {
            const scale = 1.05 + 0.048 * (0.5 + 0.5 * Math.sin(elapsed * 0.14));
            const tx = Math.sin(elapsed * 0.11) * 1.4;
            const ty = Math.cos(elapsed * 0.085) * 0.85;
            backdropMotionRef.current.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(${scale.toFixed(4)})`;
          }
        }
        if (backdropLightRef.current) {
          const lightPulse = isStatic
            ? 0.28
            : 0.2 + 0.22 * (0.5 + 0.5 * Math.sin(elapsed * 0.24));
          backdropLightRef.current.style.opacity = lightPulse.toFixed(3);
        }
        // Layered volumetric drifting smoke on ALL photorealistic backdrops (zero circular dots/particles)
        fxCtx.clearRect(0, 0, fxW, fxH);
        if (!target.hasCustomMedia && current.smokeIntensity > 0.01) {
          renderVolumetricSmoke(fxCtx, fxW, fxH, smokeElapsed, current.smokeIntensity);
        }
      } else {
        // 2. Fallback generative FX Layer (only when no photo backdrop is active)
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
        if (current.weights.cross > 0.015) {
          renderCross(fxCtx, fxW, fxH, elapsed, current.weights.cross);
        }
        if (current.weights.fire > 0.015) {
          renderFire(fxCtx, fxW, fxH, elapsed, current.weights.fire);
        }
        if (current.weights.clouds > 0.015) {
          renderClouds(fxCtx, fxW, fxH, elapsed, current.weights.clouds);
        }
        if (current.weights.prism > 0.015) {
          renderPrism(fxCtx, fxW, fxH, elapsed, current.weights.prism);
        }
        if (current.weights.liquid > 0.015) {
          renderLiquid(fxCtx, fxW, fxH, elapsed, current.weights.liquid);
        }
        if (current.weights.halo > 0.015) {
          renderHalo(fxCtx, fxW, fxH, elapsed, current.weights.halo);
        }
        if (current.weights.topo > 0.015) {
          renderTopo(fxCtx, fxW, fxH, elapsed, current.weights.topo);
        }
        if (current.weights.mosaic > 0.015) {
          renderMosaic(fxCtx, fxW, fxH, elapsed, current.weights.mosaic);
        }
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

      {/* Layer 1.5: Bundled 16:9 photorealistic artwork for ALL themes with smooth GPU cinema drift */}
      <div
        ref={backdropMotionRef}
        className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-700 ease-out will-change-transform ${
          activeBackdropUrl && !customMediaUrl ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ transform: 'translate3d(0%, 0%, 0) scale(1.05)' }}
      >
        {activeBackdropUrl && (
          <img
            key={activeBackdropUrl}
            src={activeBackdropUrl}
            alt={theme.name}
            referrerPolicy="no-referrer"
            onError={() => setFailedBackdropUrl(activeBackdropUrl)}
            className="h-full w-full object-cover object-center"
            style={
              theme.effect === 'cross' || theme.preserveColor
                ? theme.photoFilter || theme.objectPosition
                  ? {
                      filter: theme.photoFilter,
                      objectPosition: theme.objectPosition,
                    }
                  : undefined
                : {
                    filter: theme.minimal
                      ? 'grayscale(0.75) contrast(1.1) brightness(0.42)'
                      : 'grayscale(0.45) contrast(1.1) brightness(0.88)',
                    opacity: theme.minimal ? 0.56 : 1,
                    objectPosition: theme.objectPosition,
                  }
            }
          />
        )}
        {/* Palette color grading preserves realistic grain, highlights, haze, and depth */}
        {activeBackdropUrl && theme.effect !== 'cross' && !theme.preserveColor && (
          <>
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `linear-gradient(135deg, ${theme.midColor} 0%, ${theme.glowColor} 58%, ${theme.accentColor} 100%)`,
                mixBlendMode: 'color',
                opacity: theme.minimal ? 0.55 : 0.86,
              }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(ellipse 78% 70% at 50% 38%, ${theme.accentColor}4d 0%, ${theme.glowColor}30 48%, transparent 82%)`,
                mixBlendMode: 'soft-light',
                opacity: theme.minimal ? 0.36 : 0.78,
              }}
            />
          </>
        )}
        {/* Soft cinematic breathing light modulation */}
        <div
          ref={backdropLightRef}
          className="pointer-events-none absolute inset-0 transition-opacity duration-700"
          style={{
            background: `radial-gradient(ellipse 68% 60% at 50% 34%, ${theme.accentColor}66 0%, ${theme.glowColor}26 45%, transparent 78%)`,
            mixBlendMode: 'screen',
            opacity: 0.25,
          }}
        />
        {/* Measured photographic vignette for crisp lyrics readability */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(ellipse 74% 72% at 50% 46%, transparent 28%, ${theme.baseColor}${theme.minimal ? 'ee' : 'b8'} 100%)`,
          }}
        />
      </div>

      {/* Layer 2: Volumetric drifting smoke overlay for photo backdrops (or fallback FX) */}
      <canvas
        ref={fxCanvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />

      {/* Layer 2.5: Subtle optical depth-of-field edge blur for photorealistic backdrops */}
      {activeBackdropUrl && !customMediaUrl && !theme.minimal && (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            backdropFilter: isPreview ? 'blur(1.5px)' : 'blur(4.5px)',
            WebkitBackdropFilter: isPreview ? 'blur(1.5px)' : 'blur(4.5px)',
            maskImage:
              'radial-gradient(ellipse 68% 66% at 50% 42%, transparent 48%, rgba(0,0,0,0.85) 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 68% 66% at 50% 42%, transparent 48%, rgba(0,0,0,0.85) 100%)',
          }}
        />
      )}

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
            style={{
              filter: customMediaFilter,
              objectPosition: customMediaPosition,
            }}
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
