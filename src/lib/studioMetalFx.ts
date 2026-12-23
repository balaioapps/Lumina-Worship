import type { StudioMetalPreset } from '../types/studio';

export interface StudioMetalSpec {
  id: StudioMetalPreset;
  label: string;
  gradientStops: [string, string, string, string];
  angle: number;
  extrudeColor: string;
  glowColor: string;
  strokeColor: string;
  swatch: string;
}

export const STUDIO_METAL_SPECS: Record<Exclude<StudioMetalPreset, 'none'>, StudioMetalSpec> = {
  gold: {
    id: 'gold',
    label: 'Ouro 3D',
    gradientStops: ['#fff9db', '#fde047', '#d97706', '#fef08a'],
    angle: 175,
    extrudeColor: '#451a03',
    glowColor: '#f59e0b',
    strokeColor: '#78350f',
    swatch: 'linear-gradient(175deg, #fff9db 0%, #fde047 38%, #d97706 72%, #fef08a 100%)',
  },
  fire: {
    id: 'fire',
    label: 'Fogo Gradiente',
    gradientStops: ['#fef08a', '#fb923c', '#ea580c', '#9a3412'],
    angle: 180,
    extrudeColor: '#2a0802',
    glowColor: '#f97316',
    strokeColor: '#431407',
    swatch: 'linear-gradient(180deg, #fef08a 0%, #fb923c 42%, #ea580c 78%, #9a3412 100%)',
  },
  ice: {
    id: 'ice',
    label: 'Ciano Gelo',
    gradientStops: ['#ffffff', '#bae6fd', '#38bdf8', '#0284c7'],
    angle: 180,
    extrudeColor: '#082f49',
    glowColor: '#38bdf8',
    strokeColor: '#0c4a6e',
    swatch: 'linear-gradient(180deg, #ffffff 0%, #bae6fd 35%, #38bdf8 72%, #0284c7 100%)',
  },
  chrome: {
    id: 'chrome',
    label: 'Prata Cromada',
    gradientStops: ['#ffffff', '#e2e8f0', '#64748b', '#f8fafc'],
    angle: 172,
    extrudeColor: '#0f172a',
    glowColor: '#cbd5e1',
    strokeColor: '#334155',
    swatch: 'linear-gradient(172deg, #ffffff 0%, #e2e8f0 42%, #64748b 68%, #f8fafc 100%)',
  },
  'rose-gold': {
    id: 'rose-gold',
    label: 'Ouro Rosé',
    gradientStops: ['#fff1f2', '#fecdd3', '#be123c', '#fda4af'],
    angle: 175,
    extrudeColor: '#4c0519',
    glowColor: '#fb7185',
    strokeColor: '#881337',
    swatch: 'linear-gradient(175deg, #fff1f2 0%, #fecdd3 38%, #be123c 72%, #fda4af 100%)',
  },
};

export function getStudioMetalSpec(preset: StudioMetalPreset | undefined): StudioMetalSpec | null {
  if (!preset || preset === 'none') return null;
  return STUDIO_METAL_SPECS[preset] ?? null;
}

/** deterministic PRNG for offline procedural stars/embers */
export const FX_PARTICLE_SEEDS = [
  { x: 0.08, y: 0.22, r: 2.2, alpha: 0.85 },
  { x: 0.16, y: 0.68, r: 3.1, alpha: 0.72 },
  { x: 0.24, y: 0.34, r: 1.8, alpha: 0.9 },
  { x: 0.33, y: 0.82, r: 2.6, alpha: 0.8 },
  { x: 0.41, y: 0.15, r: 2.9, alpha: 0.76 },
  { x: 0.49, y: 0.56, r: 2.0, alpha: 0.88 },
  { x: 0.58, y: 0.27, r: 3.4, alpha: 0.92 },
  { x: 0.66, y: 0.74, r: 2.1, alpha: 0.7 },
  { x: 0.73, y: 0.18, r: 2.5, alpha: 0.86 },
  { x: 0.81, y: 0.61, r: 3.0, alpha: 0.78 },
  { x: 0.89, y: 0.39, r: 2.2, alpha: 0.9 },
  { x: 0.94, y: 0.79, r: 2.7, alpha: 0.65 },
  { x: 0.12, y: 0.88, r: 2.4, alpha: 0.82 },
  { x: 0.29, y: 0.52, r: 1.7, alpha: 0.75 },
  { x: 0.54, y: 0.89, r: 2.9, alpha: 0.88 },
  { x: 0.77, y: 0.46, r: 1.9, alpha: 0.8 },
  { x: 0.62, y: 0.12, r: 2.3, alpha: 0.85 },
  { x: 0.86, y: 0.14, r: 2.8, alpha: 0.74 },
];
