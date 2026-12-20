import type { InstagramThemeId, PixThemeId } from '../types/worship';

export interface QrScreenThemeOption<TId extends string> {
  id: TId;
  name: string;
  description: string;
  backgroundCss: string;
  accentTextClass: string;
  accentHex: string;
  cardBgCss: string;
  cardBorderCss: string;
  qrFrameCss: string;
  headlineColor: string;
  subtitleColor: string;
  isLight?: boolean;
}

export const PIX_QR_THEMES: QrScreenThemeOption<PixThemeId>[] = [
  {
    id: 'global',
    name: 'Tema do Culto',
    description: 'Usa o fundo animado atual',
    backgroundCss: 'radial-gradient(circle at 28% 30%, #1d4ed855 0%, #0f172a 55%, #060911 100%)',
    accentTextClass: 'text-blue-300',
    accentHex: '#93c5fd',
    cardBgCss: 'rgba(0,0,0,0.45)',
    cardBorderCss: 'rgba(255,255,255,0.16)',
    qrFrameCss: 'transparent',
    headlineColor: '#FFFFFF',
    subtitleColor: 'rgba(255,255,255,0.85)',
  },
  {
    id: 'esmeralda-dourado',
    name: 'Esmeralda & Ouro',
    description: 'Verde nobre com brilho dourado',
    backgroundCss:
      'radial-gradient(circle at 76% 24%, rgba(217,178,94,0.28) 0%, transparent 45%), radial-gradient(circle at 18% 72%, rgba(16,185,129,0.34) 0%, transparent 50%), linear-gradient(135deg, #052e23 0%, #0a1f1b 52%, #07110e 100%)',
    accentTextClass: 'text-emerald-300',
    accentHex: '#6ee7b7',
    cardBgCss: 'rgba(4,24,18,0.62)',
    cardBorderCss: 'rgba(217,178,94,0.38)',
    qrFrameCss: 'linear-gradient(135deg, #d9b25e 0%, #10b981 100%)',
    headlineColor: '#FFFFFF',
    subtitleColor: 'rgba(236,253,245,0.86)',
  },
  {
    id: 'azul-nobre',
    name: 'Azul Nobre',
    description: 'Safira elegante e limpa',
    backgroundCss:
      'radial-gradient(circle at 22% 28%, rgba(56,189,248,0.28) 0%, transparent 46%), radial-gradient(circle at 82% 78%, rgba(37,99,235,0.38) 0%, transparent 52%), linear-gradient(135deg, #071739 0%, #0b1b3a 50%, #040914 100%)',
    accentTextClass: 'text-sky-300',
    accentHex: '#7dd3fc',
    cardBgCss: 'rgba(6,16,38,0.58)',
    cardBorderCss: 'rgba(125,211,252,0.32)',
    qrFrameCss: 'linear-gradient(135deg, #38bdf8 0%, #2563eb 100%)',
    headlineColor: '#FFFFFF',
    subtitleColor: 'rgba(224,242,254,0.86)',
  },
  {
    id: 'ouro-sagrado',
    name: 'Ouro Sagrado',
    description: 'Âmbar quente para oferta',
    backgroundCss:
      'radial-gradient(circle at 75% 22%, rgba(245,158,11,0.32) 0%, transparent 46%), radial-gradient(circle at 18% 82%, rgba(180,83,9,0.28) 0%, transparent 52%), linear-gradient(140deg, #1b1307 0%, #120d06 55%, #090704 100%)',
    accentTextClass: 'text-amber-300',
    accentHex: '#fcd34d',
    cardBgCss: 'rgba(24,16,6,0.62)',
    cardBorderCss: 'rgba(245,158,11,0.4)',
    qrFrameCss: 'linear-gradient(135deg, #fbbf24 0%, #b45309 100%)',
    headlineColor: '#FFFFFF',
    subtitleColor: 'rgba(254,243,199,0.86)',
  },
  {
    id: 'minimal-escuro',
    name: 'Minimal Escuro',
    description: 'Alto contraste sob fundo preto',
    backgroundCss:
      'radial-gradient(circle at 50% 45%, rgba(148,163,184,0.14) 0%, transparent 60%), linear-gradient(180deg, #0c1016 0%, #05070a 100%)',
    accentTextClass: 'text-slate-300',
    accentHex: '#cbd5e1',
    cardBgCss: 'rgba(255,255,255,0.06)',
    cardBorderCss: 'rgba(255,255,255,0.2)',
    qrFrameCss: 'linear-gradient(135deg, #e2e8f0 0%, #64748b 100%)',
    headlineColor: '#FFFFFF',
    subtitleColor: 'rgba(226,232,240,0.82)',
  },
  {
    id: 'claro-clean',
    name: 'Branco Clean',
    description: 'Visual claro e moderno',
    backgroundCss:
      'radial-gradient(circle at 80% 15%, rgba(16,185,129,0.16) 0%, transparent 45%), radial-gradient(circle at 12% 85%, rgba(59,130,246,0.14) 0%, transparent 50%), linear-gradient(135deg, #f8fafc 0%, #eef2f7 100%)',
    accentTextClass: 'text-emerald-700',
    accentHex: '#047857',
    cardBgCss: 'rgba(255,255,255,0.88)',
    cardBorderCss: 'rgba(15,23,42,0.12)',
    qrFrameCss: 'linear-gradient(135deg, #059669 0%, #0284c7 100%)',
    headlineColor: '#0f172a',
    subtitleColor: 'rgba(30,41,59,0.8)',
    isLight: true,
  },
];

export const INSTAGRAM_QR_THEMES: QrScreenThemeOption<InstagramThemeId>[] = [
  {
    id: 'insta-vibrante',
    name: 'Instagram Clássico',
    description: 'Gradiente vibrante oficial',
    backgroundCss:
      'radial-gradient(circle at 16% 85%, rgba(254,218,117,0.34) 0%, transparent 42%), radial-gradient(circle at 82% 20%, rgba(221,42,123,0.46) 0%, transparent 48%), linear-gradient(135deg, #3b1053 0%, #6d1c5a 45%, #190d24 100%)',
    accentTextClass: 'text-pink-300',
    accentHex: '#f9a8d4',
    cardBgCss: 'rgba(18,8,28,0.58)',
    cardBorderCss: 'rgba(244,114,182,0.4)',
    qrFrameCss: 'linear-gradient(135deg, #f58529 0%, #dd2a7b 52%, #8134af 100%)',
    headlineColor: '#FFFFFF',
    subtitleColor: 'rgba(255,241,242,0.88)',
  },
  {
    id: 'global',
    name: 'Tema do Culto',
    description: 'Usa o fundo animado atual',
    backgroundCss: 'radial-gradient(circle at 28% 30%, #dd2a7b44 0%, #111320 55%, #07080f 100%)',
    accentTextClass: 'text-pink-300',
    accentHex: '#f9a8d4',
    cardBgCss: 'rgba(0,0,0,0.45)',
    cardBorderCss: 'rgba(244,114,182,0.35)',
    qrFrameCss: 'linear-gradient(135deg, #f58529 0%, #dd2a7b 52%, #8134af 100%)',
    headlineColor: '#FFFFFF',
    subtitleColor: 'rgba(255,255,255,0.86)',
  },
  {
    id: 'rosa-editorial',
    name: 'Sunset Editorial',
    description: 'Pêssego, coral e magenta',
    backgroundCss:
      'radial-gradient(circle at 80% 18%, rgba(251,146,60,0.42) 0%, transparent 48%), radial-gradient(circle at 18% 82%, rgba(236,72,153,0.42) 0%, transparent 50%), linear-gradient(140deg, #3c0f24 0%, #1e0a1c 62%, #0e0610 100%)',
    accentTextClass: 'text-orange-200',
    accentHex: '#fed7aa',
    cardBgCss: 'rgba(28,8,18,0.58)',
    cardBorderCss: 'rgba(251,146,60,0.38)',
    qrFrameCss: 'linear-gradient(135deg, #fb923c 0%, #ec4899 100%)',
    headlineColor: '#FFFFFF',
    subtitleColor: 'rgba(255,237,213,0.88)',
  },
  {
    id: 'noite-neon',
    name: 'Noite Violeta',
    description: 'Roxo profundo com azul neon',
    backgroundCss:
      'radial-gradient(circle at 22% 24%, rgba(168,85,247,0.4) 0%, transparent 48%), radial-gradient(circle at 82% 76%, rgba(59,130,246,0.34) 0%, transparent 48%), linear-gradient(135deg, #130826 0%, #0d102b 56%, #05060f 100%)',
    accentTextClass: 'text-violet-300',
    accentHex: '#c4b5fd',
    cardBgCss: 'rgba(13,10,32,0.62)',
    cardBorderCss: 'rgba(167,139,250,0.38)',
    qrFrameCss: 'linear-gradient(135deg, #a855f7 0%, #3b82f6 100%)',
    headlineColor: '#FFFFFF',
    subtitleColor: 'rgba(237,233,254,0.86)',
  },
  {
    id: 'dourado-moderno',
    name: 'Preto & Dourado',
    description: 'Sofisticado e atemporal',
    backgroundCss:
      'radial-gradient(circle at 75% 24%, rgba(234,179,8,0.28) 0%, transparent 44%), radial-gradient(circle at 20% 80%, rgba(161,98,7,0.22) 0%, transparent 48%), linear-gradient(140deg, #14110b 0%, #0a0908 100%)',
    accentTextClass: 'text-amber-300',
    accentHex: '#fcd34d',
    cardBgCss: 'rgba(18,14,8,0.68)',
    cardBorderCss: 'rgba(234,179,8,0.38)',
    qrFrameCss: 'linear-gradient(135deg, #fde047 0%, #b45309 100%)',
    headlineColor: '#FFFFFF',
    subtitleColor: 'rgba(254,249,195,0.85)',
  },
  {
    id: 'minimal-claro',
    name: 'Claro Moderno',
    description: 'Branco elegante com aro IG',
    backgroundCss:
      'radial-gradient(circle at 86% 16%, rgba(221,42,123,0.16) 0%, transparent 44%), radial-gradient(circle at 12% 84%, rgba(245,133,41,0.18) 0%, transparent 44%), linear-gradient(135deg, #fffafb 0%, #f5f3ff 100%)',
    accentTextClass: 'text-pink-700',
    accentHex: '#be185d',
    cardBgCss: 'rgba(255,255,255,0.9)',
    cardBorderCss: 'rgba(190,24,93,0.18)',
    qrFrameCss: 'linear-gradient(135deg, #f58529 0%, #dd2a7b 52%, #8134af 100%)',
    headlineColor: '#0f172a',
    subtitleColor: 'rgba(51,65,85,0.82)',
    isLight: true,
  },
];

export function getPixQrTheme(id?: PixThemeId): QrScreenThemeOption<PixThemeId> {
  return PIX_QR_THEMES.find((t) => t.id === id) ?? PIX_QR_THEMES[0];
}

export function getInstagramQrTheme(id?: InstagramThemeId): QrScreenThemeOption<InstagramThemeId> {
  return INSTAGRAM_QR_THEMES.find((t) => t.id === id) ?? INSTAGRAM_QR_THEMES[0];
}
