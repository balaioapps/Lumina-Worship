import { STUDIO_FX_VARIANT_META } from '../types/studio';
import type {
  StudioArt,
  StudioArtCategory,
  StudioBackground,
  StudioBlendMode,
  StudioFontFamily,
  StudioFormat,
  StudioFxLayerVariant,
  StudioImageMask,
  StudioLayer,
  StudioLayerAnim,
  StudioLayerStyle,
  StudioMetalPreset,
  StudioOverlayEffectId,
} from '../types/studio';
import type { StudioTemplateDef } from './studioTemplates';

function fuid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function fAnim(
  entrance: StudioLayerAnim['entrance'],
  delay = 0,
  loop: StudioLayerAnim['loop'] = 'none',
  loopDurationSec = 5.5
): StudioLayerAnim {
  return {
    entrance,
    entranceDelayMs: delay,
    entranceDurationMs: 650,
    entranceEasing: 'smooth',
    loop,
    loopDurationSec,
  };
}

function buildFlyerBg(opts: {
  mediaId: string;
  scrimOpacity?: number;
  vignetteStrength?: number;
  blurPx?: number;
  overlayEffect?: StudioOverlayEffectId;
  overlayColor?: string;
  overlayIntensity?: number;
  frontEffect?: StudioBackground['frontEffect'];
  frontEffectColor?: string;
  frontEffectIntensity?: number;
}): StudioBackground {
  return {
    kind: 'media',
    themeId: 'cmg-cruz-gloria-dourada',
    solidColor: '#090d16',
    gradientColors: ['#090d16', '#1e293b', '#0f172a'],
    gradientAngle: 135,
    gradientStyle: 'linear',
    gradientAnimated: false,
    patternId: 'none',
    patternColor: '#ffffff',
    patternOpacity: 0.1,
    patternScale: 1,
    overlayEffect: opts.overlayEffect ?? 'none',
    overlayColor: opts.overlayColor ?? '#fde68a',
    overlayIntensity: opts.overlayIntensity ?? 0.48,
    frontEffect: opts.frontEffect ?? 'none',
    frontEffectColor: opts.frontEffectColor ?? '#e2e8f0',
    frontEffectIntensity: opts.frontEffectIntensity ?? 0.72,
    textureId: 'film-grain',
    textureOpacity: 0.14,
    vignetteStrength: opts.vignetteStrength ?? 0.56,
    mediaId: opts.mediaId,
    mediaKind: 'image',
    mediaFit: 'cover',
    scrimOpacity: opts.scrimOpacity ?? 0.34,
    blurPx: opts.blurPx ?? 0,
    motionSpeed: 0.85,
  };
}

function buildFlyerArt(
  name: string,
  category: StudioArtCategory,
  format: StudioFormat,
  accentColor: string,
  background: StudioBackground,
  layers: StudioLayer[]
): StudioArt {
  const now = Date.now();
  return {
    id: fuid('art'),
    name,
    category,
    format,
    accentColor,
    background,
    layers: layers.map((l, idx) => ({ ...l, zIndex: idx + 1 })),
    defaultDurationSec: 12,
    transition: 'fade',
    createdAt: now,
    updatedAt: now,
  };
}

function portraitLayer(opts: {
  name: string;
  mediaId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  mask?: StudioImageMask;
  cutout?: boolean;
  tolerance?: number;
  softness?: number;
  mode?: 'auto-edge' | 'dark-stage' | 'light-studio';
  rimColor?: string;
  rimSize?: number;
  posX?: number;
  posY?: number;
  tintColor?: string;
  tintOpacity?: number;
  tintBlend?: StudioBlendMode;
}): StudioLayer {
  return {
    id: fuid('ly'),
    name: opts.name,
    kind: 'image',
    mediaId: opts.mediaId,
    x: opts.x,
    y: opts.y,
    width: opts.w,
    height: opts.h,
    rotation: 0,
    opacity: 1,
    zIndex: 1,
    visible: true,
    locked: false,
    imageMask: opts.mask ?? 'fade-bottom',
    imagePosX: opts.posX ?? 50,
    imagePosY: opts.posY ?? 18,
    imageScale: 1,
    imageAutoCutout: opts.cutout ?? true,
    imageCutoutMode: opts.mode ?? 'auto-edge',
    imageCutoutTolerance: opts.tolerance ?? 27,
    imageCutoutSoftness: opts.softness ?? 2,
    imageRimColor: opts.rimColor,
    imageRimSize: opts.rimSize ?? 0,
    imageTintColor: opts.tintColor,
    imageTintOpacity: opts.tintOpacity ?? 0,
    imageTintBlend: opts.tintBlend ?? 'overlay',
    style: {
      mediaFit: 'cover',
    },
    anim: fAnim('fade', 60, 'none'),
  };
}

function fxLayer(opts: {
  name?: string;
  variant: StudioFxLayerVariant;
  x: number;
  y: number;
  w: number;
  h: number;
  color?: string;
  intensity?: number;
  opacity?: number;
  blendMode?: StudioBlendMode;
}): StudioLayer {
  const meta = STUDIO_FX_VARIANT_META[opts.variant];
  return {
    id: fuid('ly'),
    name: opts.name ?? meta.label,
    kind: 'effect',
    x: opts.x,
    y: opts.y,
    width: opts.w,
    height: opts.h,
    rotation: 0,
    opacity: opts.opacity ?? 0.9,
    zIndex: 1,
    visible: true,
    locked: false,
    style: {
      blendMode: opts.blendMode ?? meta.defaultBlend,
      fxVariant: opts.variant,
      fxColor: opts.color ?? meta.defaultColor,
      fxIntensity: opts.intensity ?? 1,
    },
    anim: fAnim('fade', 120, 'pulse', 5.2),
  };
}

function textLayer(opts: {
  name: string;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  font: StudioFontFamily;
  size: number;
  color?: string;
  weight?: 400 | 500 | 600 | 700 | 800;
  italic?: boolean;
  uppercase?: boolean;
  letterSpacing?: number;
  lineHeight?: number;
  align?: 'left' | 'center' | 'right';
  metal?: StudioMetalPreset;
  gradient?: [string, string, string?];
  glowColor?: string;
  glowSize?: number;
  shadow?: StudioLayerStyle['textShadowStyle'];
  opacity?: number;
  blendMode?: StudioBlendMode;
  curve?: number;
  curveMode?: 'arc' | 'circle';
  curveRadius?: number;
  guidedRole?: StudioLayer['guidedRole'];
  highlightColor?: string;
  highlightOpacity?: number;
  delay?: number;
}): StudioLayer {
  return {
    id: fuid('ly'),
    name: opts.name,
    kind: 'text',
    guidedRole: opts.guidedRole,
    x: opts.x,
    y: opts.y,
    width: opts.w,
    height: opts.h,
    rotation: 0,
    opacity: opts.opacity ?? 1,
    zIndex: 1,
    visible: true,
    locked: false,
    text: opts.text,
    style: {
      fontFamily: opts.font,
      fontSizeCqw: opts.size,
      fontWeight: opts.weight ?? 700,
      italic: opts.italic,
      uppercase: opts.uppercase,
      letterSpacingEm: opts.letterSpacing,
      lineHeight: opts.lineHeight ?? 1.04,
      textAlign: opts.align ?? 'center',
      color: opts.color ?? '#ffffff',
      blendMode: opts.blendMode,
      textMetalStyle: opts.metal,
      textGradient: opts.gradient,
      textGlowColor: opts.glowColor,
      textGlowSize: opts.glowSize,
      textShadowStyle: opts.shadow ?? 'deep',
      textCurve: opts.curve,
      textCurveMode: opts.curveMode,
      textCurveRadius: opts.curveRadius,
      textHighlightColor: opts.highlightColor,
      textHighlightOpacity: opts.highlightOpacity,
    },
    anim: fAnim('rise', opts.delay ?? 100, 'none'),
  };
}

function scrimRect(
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  bgColor: string,
  bgOpacity: number,
  borderColor?: string,
  radius = 0
): StudioLayer {
  return {
    id: fuid('ly'),
    name,
    kind: 'shape',
    x,
    y,
    width: w,
    height: h,
    rotation: 0,
    opacity: 1,
    zIndex: 1,
    visible: true,
    locked: false,
    style: {
      shapeVariant: 'rect',
      bgColor,
      bgOpacity,
      borderColor,
      borderWidth: borderColor ? 1 : 0,
      borderRadius: radius,
    },
    anim: fAnim('fade', 0, 'none'),
  };
}

/**
 * 6 Modelos "Flyer Gospel Pro" Multi-Formato (Composição Fotográfica + Texto Atrás + Metal 3D + Flares)
 * Criados 100% do zero com retratos próprios de estúdio — prontos para trocar foto em 1 toque.
 */
export const STUDIO_TEMPLATES_FLYER_PRO: StudioTemplateDef[] = [
  // 1. Campanha Fogo & Vigília ("Texto Atrás" + Metal Fogo 3D + Rim Laranja + Brasas)
  {
    id: 'flyer-campanha-fogo',
    name: 'Campanha Fogo & Vigília',
    description: 'Título atrás do preletor recortado, tipografia fogo 3D metálica, brasas e fumaça.',
    category: 'evento',
    accentColor: '#fb923c',
    previewBgCss: 'linear-gradient(155deg, #1b0502 0%, #6b1506 50%, #ea580c 100%)',
    build: (format) => {
      const fWide = format === '16:9';
      const fTall = format === '9:16';
      const sc = fWide ? 0.62 : fTall ? 1.05 : 1;

      return buildFlyerArt(
        'Campanha Fogo & Vigília',
        'evento',
        format,
        '#fb923c',
        buildFlyerBg({
          mediaId: 'asset:photo-fogo-brasas',
          scrimOpacity: 0.24,
          vignetteStrength: 0.62,
          overlayEffect: 'embers',
          overlayColor: '#fb923c',
          overlayIntensity: 0.65,
          frontEffect: 'stage-smoke',
          frontEffectColor: '#7c2d12',
          frontEffectIntensity: 0.68,
        }),
        [
          textLayer({
            name: 'Texto Atrás (Profundidade)',
            text: fWide ? 'AVIVAMENTO' : 'NOITE DE\nFOGO',
            x: fWide ? 4 : 3,
            y: fWide ? 10 : fTall ? 10 : 8,
            w: fWide ? 92 : 94,
            h: fWide ? 36 : 30,
            font: 'anton',
            size: fWide ? 14 : 15 * sc,
            color: '#fb923c',
            uppercase: true,
            lineHeight: 0.88,
            letterSpacing: 0.04,
            opacity: 0.36,
            shadow: 'none',
            blendMode: 'screen',
          }),
          portraitLayer({
            name: 'Preletor Recortado (Trocar Foto)',
            mediaId: 'asset:photo-portrait-pastor',
            x: fWide ? 28 : 11,
            y: fWide ? 6 : fTall ? 17 : 12,
            w: fWide ? 44 : 78,
            h: fWide ? 78 : fTall ? 52 : 60,
            mask: 'fade-bottom',
            cutout: true,
            tolerance: 27,
            rimColor: '#fb923c',
            rimSize: 18,
            tintColor: '#ea580c',
            tintOpacity: 0.16,
            tintBlend: 'soft-light',
          }),
          scrimRect('Sombra Base Título', 0, fTall ? 58 : 54, 100, fTall ? 42 : 46, '#090302', 0.58),
          textLayer({
            name: 'Header Data',
            text: 'MINI VIGÍLIA · TERÇAS-FEIRAS ÀS 19H30',
            x: 8,
            y: fTall ? 5.5 : 4,
            w: 84,
            h: 4.5,
            font: 'montserrat',
            size: 2.5 * sc,
            weight: 800,
            uppercase: true,
            letterSpacing: 0.16,
            color: '#fef3c7',
            guidedRole: 'dateTime',
          }),
          textLayer({
            name: 'Nome Preletor',
            text: 'PR. LUCAS\nOLIVEIRA',
            x: fWide ? 68 : 60,
            y: fWide ? 28 : fTall ? 30 : 28,
            w: fWide ? 26 : 34,
            h: 10,
            font: 'bebas',
            size: 3.8 * sc,
            align: 'left',
            uppercase: true,
            lineHeight: 0.96,
            color: '#ffffff',
            guidedRole: 'subtitle',
          }),
          textLayer({
            name: 'Selo Campanha',
            text: 'CAMPANHA PROFÉTICA',
            x: 18,
            y: fTall ? 56 : 53,
            w: 64,
            h: 4.5,
            font: 'montserrat',
            size: 2.7 * sc,
            weight: 800,
            uppercase: true,
            letterSpacing: 0.22,
            color: '#ffffff',
            highlightColor: '#ea580c',
            highlightOpacity: 0.92,
            guidedRole: 'badge',
          }),
          textLayer({
            name: 'Título Principal Fogo 3D',
            text: 'CHAMA VIVA',
            x: 4,
            y: fTall ? 61 : 58,
            w: 92,
            h: 22,
            font: 'anton',
            size: (fWide ? 11.5 : 13.8) * sc,
            uppercase: true,
            metal: 'fire',
            lineHeight: 0.94,
            guidedRole: 'headline',
          }),
          textLayer({
            name: 'Versículo Ref',
            text: 'ATOS 2:1-4 · COMUNIDADE FÉ & GRAÇA',
            x: 10,
            y: fTall ? 84 : 84,
            w: 80,
            h: 5,
            font: 'montserrat',
            size: 2.3 * sc,
            weight: 700,
            uppercase: true,
            letterSpacing: 0.14,
            color: '#fed7aa',
            guidedRole: 'location',
          }),
          fxLayer({
            name: 'Flare Laranja Lateral',
            variant: 'flare-fire',
            x: -14,
            y: 52,
            w: 58,
            h: 44,
            color: '#fb923c',
            intensity: 1.15,
            opacity: 0.9,
          }),
          fxLayer({
            name: 'Brasas em Destaque',
            variant: 'embers-front',
            x: 0,
            y: 30,
            w: 100,
            h: 70,
            color: '#fbbf24',
            intensity: 0.9,
            opacity: 0.85,
          }),
        ]
      );
    },
  },

  // 2. Conferência Monte & Glória (Texto Orbital 360° + Ouro 3D + Trio + Fumaça)
  {
    id: 'flyer-monte-gloria-ouro',
    name: 'Conferência Monte & Glória',
    description: 'Anel orbital 360° atrás do título ouro 3D, trio recortado e nuvens cinematográficas.',
    category: 'culto',
    accentColor: '#fbbf24',
    previewBgCss: 'linear-gradient(160deg, #071324 0%, #163254 55%, #b45309 100%)',
    build: (format) => {
      const fWide = format === '16:9';
      const fTall = format === '9:16';
      const sc = fWide ? 0.62 : fTall ? 1.04 : 1;

      return buildFlyerArt(
        'Conferência Monte & Glória',
        'culto',
        format,
        '#fbbf24',
        buildFlyerBg({
          mediaId: 'asset:photo-natureza-ceu',
          scrimOpacity: 0.28,
          vignetteStrength: 0.52,
          overlayEffect: 'sacred-glory',
          overlayColor: '#fbbf24',
          overlayIntensity: 0.35,
          frontEffect: 'stage-smoke',
          frontEffectColor: '#0f172a',
          frontEffectIntensity: 0.8,
        }),
        [
          textLayer({
            name: 'Texto Atrás Montanhas',
            text: 'NAS MONTANHAS',
            x: 4,
            y: fTall ? 18 : 16,
            w: 92,
            h: 24,
            font: 'bebas',
            size: (fWide ? 11 : 12) * sc,
            uppercase: true,
            color: '#ffffff',
            opacity: 0.22,
            shadow: 'none',
            letterSpacing: 0.14,
          }),
          portraitLayer({
            name: 'Ministério Trio (Trocar Foto)',
            mediaId: 'asset:photo-portrait-trio',
            x: fWide ? 24 : 5,
            y: fWide ? 8 : fTall ? 20 : 16,
            w: fWide ? 52 : 90,
            h: fWide ? 74 : fTall ? 50 : 58,
            mask: 'fade-bottom',
            cutout: true,
            tolerance: 29,
            rimColor: '#fde68a',
            rimSize: 16,
          }),
          textLayer({
            name: 'Anel Orbital 360°',
            text: '· CONFERÊNCIA MONTE & GLÓRIA · DEUS PROVERÁ ',
            x: fWide ? 34 : 24,
            y: fTall ? 54 : 51,
            w: fWide ? 32 : 52,
            h: fTall ? 31 : 36,
            font: 'montserrat',
            size: 2.0 * sc,
            weight: 700,
            uppercase: true,
            letterSpacing: 0.18,
            color: '#fef3c7',
            curveMode: 'circle',
            curveRadius: 42,
            opacity: 0.86,
            shadow: 'none',
          }),
          textLayer({
            name: 'Data Topo Direita',
            text: '18.DEZ · 19H\nSEXTA-FEIRA',
            x: 62,
            y: 4,
            w: 32,
            h: 7,
            font: 'bebas',
            size: 3.1 * sc,
            align: 'right',
            color: '#fef3c7',
            lineHeight: 0.98,
            guidedRole: 'dateTime',
          }),
          textLayer({
            name: 'Preletores Topo',
            text: 'MIN. LOUVOR · PR. JOÃO SILVA · CONVIDADOS',
            x: 16,
            y: 4.5,
            w: 68,
            h: 4.5,
            font: 'montserrat',
            size: 1.9 * sc,
            weight: 700,
            uppercase: true,
            letterSpacing: 0.12,
            color: '#e2e8f0',
          }),
          textLayer({
            name: 'Título Ouro 3D',
            text: 'DEUS',
            x: 12,
            y: fTall ? 61 : 58,
            w: 76,
            h: 16,
            font: 'classic',
            size: (fWide ? 10.5 : 13.5) * sc,
            uppercase: true,
            metal: 'gold',
            letterSpacing: 0.1,
            guidedRole: 'headline',
          }),
          textLayer({
            name: 'Assinatura Cursiva',
            text: 'Proverá',
            x: 18,
            y: fTall ? 74 : 71,
            w: 64,
            h: 10,
            font: 'great-vibes',
            size: (fWide ? 6.5 : 8.2) * sc,
            weight: 400,
            color: '#fffbeb',
            glowColor: '#fbbf24',
            glowSize: 14,
            guidedRole: 'subtitle',
          }),
          textLayer({
            name: 'Endereço Rodapé',
            text: 'RUA DOS MISSIONÁRIOS, 211 · BAIRRO SALVAÇÃO',
            x: 10,
            y: fTall ? 89 : 88,
            w: 80,
            h: 4.5,
            font: 'montserrat',
            size: 2.2 * sc,
            weight: 700,
            uppercase: true,
            letterSpacing: 0.12,
            color: '#fef3c7',
            guidedRole: 'location',
          }),
          fxLayer({
            name: 'Brilho Solar Dourado',
            variant: 'flare-gold',
            x: 26,
            y: 52,
            w: 48,
            h: 30,
            color: '#fbbf24',
            intensity: 1.05,
            opacity: 0.85,
          }),
        ]
      );
    },
  },

  // 3. Santa Ceia Solene Dourada (Duo Retratos + Mistura Clássica + Cursiva Dourada + Flares)
  {
    id: 'flyer-santa-ceia-sagrada',
    name: 'Santa Ceia Solene Dourada',
    description: 'Fusão quente sobre mesa da ceia com letra clássica + cursiva ouro e flares diagonais.',
    category: 'culto',
    accentColor: '#f59e0b',
    previewBgCss: 'linear-gradient(155deg, #2b1305 0%, #6d3209 55%, #d97706 100%)',
    build: (format) => {
      const fWide = format === '16:9';
      const fTall = format === '9:16';
      const sc = fWide ? 0.62 : fTall ? 1.04 : 1;

      return buildFlyerArt(
        'Santa Ceia Solene Dourada',
        'culto',
        format,
        '#f59e0b',
        buildFlyerBg({
          mediaId: 'asset:photo-santa-ceia-mesa',
          scrimOpacity: 0.32,
          vignetteStrength: 0.56,
          overlayEffect: 'gold-dust',
          overlayColor: '#fde68a',
          overlayIntensity: 0.55,
          frontEffect: 'stage-smoke',
          frontEffectColor: '#78350f',
          frontEffectIntensity: 0.55,
        }),
        [
          fxLayer({
            name: 'Feixe Glória Diagonal',
            variant: 'spotlight-cone',
            x: 20,
            y: -4,
            w: 85,
            h: 95,
            color: '#fbbf24',
            intensity: 0.85,
            opacity: 0.7,
          }),
          portraitLayer({
            name: 'Cantora Adoração (Trocar Foto)',
            mediaId: 'asset:photo-portrait-cantora',
            x: fWide ? 16 : 6,
            y: fWide ? 12 : fTall ? 20 : 18,
            w: fWide ? 28 : 48,
            h: fWide ? 62 : fTall ? 40 : 48,
            mask: 'fade-bottom',
            cutout: true,
            tolerance: 27,
            rimColor: '#fde68a',
            rimSize: 12,
            tintColor: '#d97706',
            tintOpacity: 0.2,
            tintBlend: 'soft-light',
          }),
          portraitLayer({
            name: 'Preletor Principal (Trocar Foto)',
            mediaId: 'asset:photo-portrait-pastor',
            x: fWide ? 42 : 34,
            y: fWide ? 8 : fTall ? 16 : 14,
            w: fWide ? 36 : 60,
            h: fWide ? 72 : fTall ? 46 : 54,
            mask: 'fade-bottom',
            cutout: true,
            tolerance: 27,
            rimColor: '#fbbf24',
            rimSize: 16,
            tintColor: '#b45309',
            tintOpacity: 0.16,
            tintBlend: 'soft-light',
          }),
          scrimRect('Caixa Data Topo', 34, 5, 32, 6, '#271104', 0.55, '#fde68a', 99),
          textLayer({
            name: 'Data Ceia',
            text: '04.DEZ · 19H30',
            x: 34,
            y: 5.8,
            w: 32,
            h: 4.5,
            font: 'montserrat',
            size: 2.5 * sc,
            weight: 800,
            letterSpacing: 0.16,
            color: '#fef3c7',
            guidedRole: 'dateTime',
          }),
          textLayer({
            name: 'Título Misto Linha 1',
            text: 'SANTA',
            x: 12,
            y: fTall ? 55 : 53,
            w: 36,
            h: 8,
            font: 'classic',
            size: 5.6 * sc,
            align: 'right',
            uppercase: true,
            color: '#fffbeb',
            metal: 'gold',
            guidedRole: 'badge',
          }),
          textLayer({
            name: 'Título Misto Cursiva 1',
            text: 'Ceia do',
            x: 49,
            y: fTall ? 53 : 51,
            w: 42,
            h: 11,
            font: 'great-vibes',
            size: 7.4 * sc,
            align: 'left',
            weight: 400,
            color: '#fef3c7',
            glowColor: '#f59e0b',
            glowSize: 12,
          }),
          textLayer({
            name: 'Título Misto Cursiva 2',
            text: 'Senhor',
            x: 10,
            y: fTall ? 60 : 59,
            w: 80,
            h: 16,
            font: 'great-vibes',
            size: (fWide ? 10 : 12.6) * sc,
            weight: 400,
            metal: 'gold',
            glowColor: '#fbbf24',
            glowSize: 14,
            guidedRole: 'headline',
          }),
          textLayer({
            name: 'Rodapé Igreja',
            text: 'NOME DA SUA IGREJA · ENDEREÇO COMPLETO',
            x: 12,
            y: fTall ? 84 : 83,
            w: 76,
            h: 5,
            font: 'montserrat',
            size: 2.2 * sc,
            weight: 700,
            uppercase: true,
            letterSpacing: 0.14,
            color: '#fef3c7',
            guidedRole: 'location',
          }),
          fxLayer({
            name: 'Brilho Dourado Frontal',
            variant: 'flare-gold',
            x: 46,
            y: 44,
            w: 50,
            h: 28,
            color: '#fde68a',
            intensity: 0.95,
            opacity: 0.88,
          }),
        ]
      );
    },
  },

  // 4. Editorial Branco & Ouro (Light Minimal Clean + Anel Orbital Escuro + Ouro 3D)
  {
    id: 'flyer-editorial-branco-ouro',
    name: 'Editorial Claro & Ouro 3D',
    description: 'Fundo claro editorial elegante com preletor recortado, texto circular e letras ouro 3D.',
    category: 'culto',
    accentColor: '#d97706',
    previewBgCss: 'linear-gradient(155deg, #f8f6f0 0%, #e7e0d2 62%, #d4c5ab 100%)',
    build: (format) => {
      const fWide = format === '16:9';
      const fTall = format === '9:16';
      const sc = fWide ? 0.62 : fTall ? 1.04 : 1;

      return buildFlyerArt(
        'Editorial Claro & Ouro 3D',
        'culto',
        format,
        '#d97706',
        buildFlyerBg({
          mediaId: 'asset:photo-editorial-papel',
          scrimOpacity: 0.04,
          vignetteStrength: 0.16,
          frontEffect: 'stage-smoke',
          frontEffectColor: '#1c1917',
          frontEffectIntensity: 0.45,
        }),
        [
          textLayer({
            name: 'Data Editorial Topo',
            text: '13 DE JANEIRO · INÍCIO 19H45',
            x: 14,
            y: fTall ? 8 : 6,
            w: 72,
            h: 5,
            font: 'classic',
            size: 2.5 * sc,
            weight: 700,
            uppercase: true,
            letterSpacing: 0.14,
            color: '#1c1917',
            shadow: 'none',
            guidedRole: 'dateTime',
          }),
          textLayer({
            name: 'Anel Editorial 360°',
            text: '· DEUS PODEROSO · TEMPO DE GRAÇA · ANO DO RENOVO ',
            x: fWide ? 24 : 11,
            y: fWide ? 10 : fTall ? 21 : 17,
            w: fWide ? 52 : 78,
            h: fWide ? 72 : fTall ? 48 : 58,
            font: 'montserrat',
            size: 2.0 * sc,
            weight: 700,
            uppercase: true,
            letterSpacing: 0.22,
            color: '#44403c',
            curveMode: 'circle',
            curveRadius: 43,
            opacity: 0.52,
            shadow: 'none',
          }),
          portraitLayer({
            name: 'Pastor Editorial (Trocar Foto)',
            mediaId: 'asset:photo-portrait-pregador',
            x: fWide ? 27 : 10,
            y: fWide ? 8 : fTall ? 18 : 15,
            w: fWide ? 46 : 80,
            h: fWide ? 82 : fTall ? 56 : 64,
            mask: 'fade-bottom',
            cutout: true,
            tolerance: 24,
            softness: 2,
            mode: 'auto-edge',
            rimColor: '#f59e0b',
            rimSize: 10,
          }),
          textLayer({
            name: 'Título Ouro 3D',
            text: 'DEUS',
            x: 12,
            y: fTall ? 65 : 62,
            w: 76,
            h: 15,
            font: 'classic',
            size: (fWide ? 10.5 : 13) * sc,
            uppercase: true,
            metal: 'gold',
            letterSpacing: 0.12,
            guidedRole: 'headline',
          }),
          textLayer({
            name: 'Subtítulo Cursivo',
            text: 'Poderoso',
            x: 18,
            y: fTall ? 77 : 74,
            w: 64,
            h: 9,
            font: 'great-vibes',
            size: (fWide ? 6.2 : 7.6) * sc,
            weight: 400,
            color: '#fffbeb',
            glowColor: '#d97706',
            glowSize: 12,
            guidedRole: 'subtitle',
          }),
          textLayer({
            name: 'Endereço Rodapé',
            text: 'RUA DA SALVAÇÃO, 120 · BAIRRO CENTRAL',
            x: 12,
            y: fTall ? 88 : 88,
            w: 76,
            h: 4.5,
            font: 'montserrat',
            size: 2.2 * sc,
            weight: 700,
            uppercase: true,
            letterSpacing: 0.12,
            color: '#f5f5f4',
            guidedRole: 'location',
          }),
          fxLayer({
            name: 'Flare Ouro Ombro',
            variant: 'flare-gold',
            x: 38,
            y: 40,
            w: 44,
            h: 26,
            color: '#fbbf24',
            intensity: 0.9,
            opacity: 0.8,
          }),
        ]
      );
    },
  },

  // 5. Sexta Profética Ciano Neon (Texto Atrás + Trio + Metal Gelo 3D + Anamorphic Cyan Flare)
  {
    id: 'flyer-sexta-profetica-ciano',
    name: 'Sexta Profética Ciano',
    description: 'Estilo moderno azul/ciano com trio recortado, título atrás, metal gelo e flare anamórfico.',
    category: 'culto',
    accentColor: '#22d3ee',
    previewBgCss: 'linear-gradient(155deg, #031522 0%, #083344 52%, #0284c7 100%)',
    build: (format) => {
      const fWide = format === '16:9';
      const fTall = format === '9:16';
      const sc = fWide ? 0.62 : fTall ? 1.04 : 1;

      return buildFlyerArt(
        'Sexta Profética Ciano',
        'culto',
        format,
        '#22d3ee',
        buildFlyerBg({
          mediaId: 'asset:photo-louvor-azul-telao',
          scrimOpacity: 0.28,
          vignetteStrength: 0.56,
          overlayEffect: 'aurora-veil',
          overlayColor: '#22d3ee',
          overlayIntensity: 0.45,
          frontEffect: 'stage-smoke',
          frontEffectColor: '#0e7490',
          frontEffectIntensity: 0.62,
        }),
        [
          textLayer({
            name: 'Texto Atrás Profética',
            text: 'PROFÉTICA',
            x: 3,
            y: fTall ? 16 : 14,
            w: 94,
            h: 20,
            font: 'anton',
            size: (fWide ? 11.5 : 13.5) * sc,
            uppercase: true,
            color: '#38bdf8',
            opacity: 0.28,
            shadow: 'none',
            blendMode: 'screen',
          }),
          portraitLayer({
            name: 'Ministério Trio (Trocar Foto)',
            mediaId: 'asset:photo-portrait-trio',
            x: fWide ? 24 : 5,
            y: fWide ? 6 : fTall ? 17 : 13,
            w: fWide ? 52 : 90,
            h: fWide ? 74 : fTall ? 49 : 58,
            mask: 'fade-bottom',
            cutout: true,
            tolerance: 29,
            rimColor: '#22d3ee',
            rimSize: 20,
            tintColor: '#0284c7',
            tintOpacity: 0.22,
            tintBlend: 'color-dodge',
          }),
          textLayer({
            name: 'Preletores Topo',
            text: 'PR. JOÃO SILVA  ·  EV. LUCAS  ·  MIN. ADORAÇÃO',
            x: 8,
            y: 5,
            w: 84,
            h: 4.5,
            font: 'montserrat',
            size: 2.0 * sc,
            weight: 700,
            uppercase: true,
            letterSpacing: 0.14,
            color: '#cffafe',
            guidedRole: 'subtitle',
          }),
          textLayer({
            name: 'Kicker Sexta',
            text: 'SEXTA',
            x: 20,
            y: fTall ? 46 : 45,
            w: 60,
            h: 6,
            font: 'bebas',
            size: 5.2 * sc,
            uppercase: true,
            letterSpacing: 0.16,
            color: '#ffffff',
            guidedRole: 'badge',
          }),
          textLayer({
            name: 'Título Gelo 3D',
            text: 'PROFÉTICA',
            x: 4,
            y: fTall ? 52 : 51,
            w: 92,
            h: 18,
            font: 'anton',
            size: (fWide ? 11 : 13.2) * sc,
            uppercase: true,
            metal: 'ice',
            guidedRole: 'headline',
          }),
          fxLayer({
            name: 'Risco Anamórfico Ciano',
            variant: 'flare-anamorphic',
            x: -6,
            y: fTall ? 54 : 53,
            w: 112,
            h: 14,
            color: '#22d3ee',
            intensity: 1.0,
            opacity: 0.85,
          }),
          scrimRect('Pílula Data', 22, fTall ? 73 : 72, 56, 5.5, '#083344', 0.65, '#38bdf8', 99),
          textLayer({
            name: 'Data Sexta',
            text: '04 DE OUTUBRO · SEXTA · 19H30',
            x: 22,
            y: fTall ? 73.6 : 72.6,
            w: 56,
            h: 4.5,
            font: 'montserrat',
            size: 2.3 * sc,
            weight: 700,
            uppercase: true,
            letterSpacing: 0.1,
            color: '#ecfeff',
            shadow: 'none',
            guidedRole: 'dateTime',
          }),
          textLayer({
            name: 'Rodapé Local',
            text: 'NOME DA SUA IGREJA · AV. CENTRAL, 400',
            x: 12,
            y: fTall ? 87 : 86,
            w: 76,
            h: 5,
            font: 'montserrat',
            size: 2.1 * sc,
            weight: 600,
            uppercase: true,
            letterSpacing: 0.14,
            color: '#bae6fd',
            guidedRole: 'location',
          }),
        ]
      );
    },
  },

  // 6. Noite Estelar & Milagres (Estrelas + Cantora Recortada + Rim Ciano + Serif Gelo 3D)
  {
    id: 'flyer-noite-estelar-avivamento',
    name: 'Noite Estelar & Milagres',
    description: 'Céu estrelado profundo, cantora com luz de recorte azul e serifada metálica brilhante.',
    category: 'culto',
    accentColor: '#38bdf8',
    previewBgCss: 'linear-gradient(155deg, #030712 0%, #0f172a 55%, #0369a1 100%)',
    build: (format) => {
      const fWide = format === '16:9';
      const fTall = format === '9:16';
      const sc = fWide ? 0.62 : fTall ? 1.04 : 1;

      return buildFlyerArt(
        'Noite Estelar & Milagres',
        'culto',
        format,
        '#38bdf8',
        buildFlyerBg({
          mediaId: 'asset:photo-noite-estrelada-monte',
          scrimOpacity: 0.24,
          vignetteStrength: 0.58,
          overlayEffect: 'twinkling-stars',
          overlayColor: '#bae6fd',
          overlayIntensity: 0.72,
          frontEffect: 'stage-smoke',
          frontEffectColor: '#0284c7',
          frontEffectIntensity: 0.45,
        }),
        [
          fxLayer({
            name: 'Luz Celestial Atrás',
            variant: 'flare-cyan',
            x: 18,
            y: 6,
            w: 64,
            h: 48,
            color: '#38bdf8',
            intensity: 1.0,
            opacity: 0.85,
          }),
          textLayer({
            name: 'Local Topo',
            text: 'AV. DA FÉ, 254 · AUDITÓRIO CENTRAL',
            x: 12,
            y: 5,
            w: 76,
            h: 4.5,
            font: 'montserrat',
            size: 2.0 * sc,
            weight: 700,
            uppercase: true,
            letterSpacing: 0.16,
            color: '#bae6fd',
            guidedRole: 'badge',
          }),
          portraitLayer({
            name: 'Cantora Principal (Trocar Foto)',
            mediaId: 'asset:photo-portrait-cantora',
            x: fWide ? 28 : 11,
            y: fWide ? 8 : fTall ? 15 : 12,
            w: fWide ? 44 : 78,
            h: fWide ? 76 : fTall ? 54 : 60,
            mask: 'fade-bottom',
            cutout: true,
            tolerance: 27,
            rimColor: '#38bdf8',
            rimSize: 22,
          }),
          fxLayer({
            name: 'Estrelas na Frente',
            variant: 'stars-front',
            x: 6,
            y: 12,
            w: 88,
            h: 72,
            color: '#e0f2fe',
            intensity: 0.95,
            opacity: 0.88,
          }),
          textLayer({
            name: 'Kicker Culto',
            text: 'NOITE DE ADORAÇÃO E',
            x: 14,
            y: fTall ? 58 : 56,
            w: 72,
            h: 4.5,
            font: 'montserrat',
            size: 2.6 * sc,
            weight: 700,
            uppercase: true,
            letterSpacing: 0.24,
            color: '#e0f2fe',
            guidedRole: 'subtitle',
          }),
          textLayer({
            name: 'Título Serifado Gelo 3D',
            text: 'MILAGRES',
            x: 6,
            y: fTall ? 63 : 61,
            w: 88,
            h: 16,
            font: 'classic',
            size: (fWide ? 9.8 : 11.8) * sc,
            uppercase: true,
            metal: 'ice',
            letterSpacing: 0.08,
            guidedRole: 'headline',
          }),
          textLayer({
            name: 'Datas Inferiores',
            text: '30/12 · 19H45      |      IGREJA LOCAL      |      31/12 · 19H45',
            x: 8,
            y: fTall ? 82 : 81,
            w: 84,
            h: 5,
            font: 'bebas',
            size: 3.0 * sc,
            letterSpacing: 0.1,
            color: '#ffffff',
            guidedRole: 'dateTime',
          }),
          textLayer({
            name: 'Save The Date',
            text: 'S A V E   T H E   D A T E',
            x: 18,
            y: fTall ? 89 : 88,
            w: 64,
            h: 4,
            font: 'montserrat',
            size: 1.9 * sc,
            weight: 700,
            letterSpacing: 0.22,
            color: '#7dd3fc',
            guidedRole: 'location',
          }),
        ]
      );
    },
  },
];
