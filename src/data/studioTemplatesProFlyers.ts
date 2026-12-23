import {
  type StudioArt,
  type StudioArtCategory,
  type StudioBackground,
  type StudioFormat,
  type StudioFxLayerVariant,
  type StudioLayer,
  type StudioLayerAnim,
  type StudioLayerStyle,
} from '../types/studio';
import type { StudioTemplateDef } from './studioTemplatesAgency';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function makeAnim(
  entrance: StudioLayerAnim['entrance'] = 'fade',
  delayMs = 0,
  loop: StudioLayerAnim['loop'] = 'none',
  loopSec = 5,
  durMs = 700
): StudioLayerAnim {
  return {
    entrance,
    entranceDelayMs: delayMs,
    entranceDurationMs: durMs,
    entranceEasing: 'smooth',
    loop,
    loopDurationSec: loopSec,
  };
}

function richBg(opts: {
  kind?: StudioBackground['kind'];
  gradientColors: [string, string, string?];
  gradientStyle?: StudioBackground['gradientStyle'];
  gradientAngle?: number;
  meshColors?: [string, string, string, string];
  textureId?: StudioBackground['textureId'];
  textureOpacity?: number;
  vignetteStrength?: number;
  scrimOpacity?: number;
  atmosphereIntensity?: number;
  colorGradingColors?: [string, string];
  smokeFrontColor?: string;
  frontFlareColor?: string;
}): StudioBackground {
  return {
    kind: opts.kind ?? 'gradient',
    themeId: 'cmg-cruz-minimal-led',
    solidColor: opts.gradientColors[0],
    gradientColors: opts.gradientColors,
    gradientAngle: opts.gradientAngle ?? 180,
    gradientStyle: opts.gradientStyle ?? 'radial',
    gradientAnimated: false,
    meshColors: opts.meshColors,
    patternId: 'none',
    textureId: opts.textureId ?? 'film-grain',
    textureOpacity: opts.textureOpacity ?? 0.24,
    vignetteStrength: opts.vignetteStrength ?? 0.72,
    scrimOpacity: opts.scrimOpacity ?? 0.06,
    atmosphereIntensity: opts.atmosphereIntensity ?? 0.78,
    colorGradingColors: opts.colorGradingColors,
    smokeFrontColor: opts.smokeFrontColor,
    frontFlareColor: opts.frontFlareColor,
    mediaId: null,
    blurPx: 0,
    motionSpeed: 0.75,
    frontEffect: 'none',
  };
}

function textLy(opts: {
  name: string;
  guidedRole?: StudioLayer['guidedRole'];
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  opacity?: number;
  rotation?: number;
  style: StudioLayerStyle;
  anim?: StudioLayerAnim;
}): StudioLayer {
  return {
    id: uid('pf-tx'),
    name: opts.name,
    kind: 'text',
    guidedRole: opts.guidedRole,
    x: opts.x,
    y: opts.y,
    width: opts.w,
    height: opts.h,
    rotation: opts.rotation ?? 0,
    opacity: opts.opacity ?? 1,
    zIndex: 1,
    visible: true,
    locked: false,
    text: opts.text,
    style: opts.style,
    anim: opts.anim ?? makeAnim('rise', 80),
  };
}

function fxLy(opts: {
  name: string;
  variant: StudioFxLayerVariant;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  intensity?: number;
  opacity?: number;
  rotation?: number;
  blendMode?: StudioLayerStyle['blendMode'];
  loop?: StudioLayerAnim['loop'];
  locked?: boolean;
}): StudioLayer {
  return {
    id: uid('pf-fx'),
    name: opts.name,
    kind: 'effect',
    x: opts.x,
    y: opts.y,
    width: opts.w,
    height: opts.h,
    rotation: opts.rotation ?? 0,
    opacity: opts.opacity ?? 1,
    zIndex: 1,
    visible: true,
    locked: opts.locked ?? false,
    style: {
      fxVariant: opts.variant,
      fxColor: opts.color,
      fxIntensity: opts.intensity ?? 1,
      blendMode: opts.blendMode ?? 'screen',
    },
    anim: makeAnim('fade', 40, opts.loop ?? 'none', 6, 800),
  };
}

function portraitLy(opts: {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rimColor: string;
  rimSize: number;
  coreColor: string;
}): StudioLayer {
  return {
    id: uid('pf-img'),
    name: opts.name,
    kind: 'image',
    x: opts.x,
    y: opts.y,
    width: opts.w,
    height: opts.h,
    rotation: 0,
    opacity: 1,
    zIndex: 1,
    visible: true,
    locked: false,
    mediaId: null,
    mediaKind: 'image',
    imageMask: 'fade-bottom',
    imageRimColor: opts.rimColor,
    imageRimSize: opts.rimSize,
    imagePosX: 50,
    imagePosY: 16,
    style: {
      mediaFit: 'contain',
      accentColor: opts.rimColor,
      bgColor: opts.coreColor,
      clipMask: 'fade-bottom',
    },
    anim: makeAnim('zoom', 90, 'none', 5, 850),
  };
}

function lineLy(opts: {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  opacity?: number;
}): StudioLayer {
  return {
    id: uid('pf-ln'),
    name: opts.name,
    kind: 'shape',
    x: opts.x,
    y: opts.y,
    width: opts.w,
    height: opts.h,
    rotation: 0,
    opacity: opts.opacity ?? 0.65,
    zIndex: 1,
    visible: true,
    locked: false,
    style: {
      shapeVariant: 'line',
      bgColor: opts.color,
      bgOpacity: 1,
    },
    anim: makeAnim('fade', 120),
  };
}

function graphicLy(opts: {
  name: string;
  graphicId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  opacity?: number;
  blendMode?: StudioLayerStyle['blendMode'];
}): StudioLayer {
  return {
    id: uid('pf-gr'),
    name: opts.name,
    kind: 'graphic',
    graphicId: opts.graphicId,
    x: opts.x,
    y: opts.y,
    width: opts.w,
    height: opts.h,
    rotation: 0,
    opacity: opts.opacity ?? 0.72,
    zIndex: 1,
    visible: true,
    locked: false,
    style: {
      color: opts.color,
      graphicFillMode: 'solid',
      blendMode: opts.blendMode ?? 'normal',
    },
    anim: makeAnim('fade', 60, 'none', 5, 800),
  };
}

function buildArt(
  name: string,
  category: StudioArtCategory,
  format: StudioFormat,
  accentColor: string,
  background: StudioBackground,
  layers: StudioLayer[]
): StudioArt {
  const now = Date.now();
  return {
    id: uid('art'),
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

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * 3 PRO EVENT FLYER TEMPLATES — CINEMA / PHOTOSHOP GRADE
 * 100% self-contained procedural textures, film grain, 3-depth particles,
 * block-justified headlines & fully editable Z-index layers.
 * ═══════════════════════════════════════════════════════════════════════════
 */

// ─── Template 1: Campanha / Fogo & Impacto (Vermelho Carmesim + Brasa) ────────
function buildFogoImpacto(format: StudioFormat): StudioArt {
  const isWide = format === '16:9';
  const isTall = format === '9:16';
  const isSq = format === '1:1';
  const fScale = isWide ? 0.62 : isTall ? 1.06 : isSq ? 0.92 : 1;

  // Deep crimson red + charcoal black (zero brown cast)
  const bg = richBg({
    kind: 'gradient',
    gradientStyle: 'radial',
    gradientColors: ['#A80D0D', '#6E0404', '#0A0202'],
    textureId: 'film-grain',
    textureOpacity: 0.24,
    vignetteStrength: 0.72,
    scrimOpacity: 0.05,
    atmosphereIntensity: 0.78,
    colorGradingColors: ['#FF5500', '#180303'],
    smokeFrontColor: '#FF6A2B',
    frontFlareColor: '#FF6A00',
  });

  const layers: StudioLayer[] = [
    // 1. Massive bleeding background title text (heavy crimson texture behind silhouette)
    textLy({
      name: 'Texto Fundo (Profetizando)',
      x: -22,
      y: isWide ? 2 : isTall ? 10 : 7,
      w: 144,
      h: isWide ? 84 : 58,
      text: 'PROFETIZANDO\nNO VALE',
      opacity: 0.29,
      style: {
        fontFamily: 'anton',
        fontSizeCqw: Number((isWide ? 22 : isSq ? 24 : 26.5).toFixed(2)),
        fontWeight: 400,
        lineHeight: 0.82,
        letterSpacingEm: 0.01,
        textAlign: 'center',
        uppercase: true,
        color: '#B81010',
        textBlockJustify: true,
        blendMode: 'screen',
      },
      anim: makeAnim('fade', 0, 'none', 6, 900),
    }),

    // 2. Wide atmospheric orange/crimson ambient glow (2x larger, illuminating entire scene)
    fxLy({
      name: 'Luz Ambiente Brasa (Ampla)',
      variant: 'radial-glow',
      x: isWide ? -6 : -32,
      y: isWide ? -24 : isTall ? -6 : -14,
      w: isWide ? 112 : 164,
      h: isWide ? 136 : 96,
      color: '#FF4800',
      intensity: 1.05,
      opacity: 0.74,
      blendMode: 'screen',
      loop: 'pulse',
    }),

    // 3. Softer wide amber glow lift behind torso & shoulders
    fxLy({
      name: 'Glow Âmbar Aberto',
      variant: 'radial-glow',
      x: isWide ? 12 : -14,
      y: isWide ? -8 : isTall ? 6 : 2,
      w: isWide ? 76 : 128,
      h: isWide ? 100 : 70,
      color: '#FFB700',
      intensity: 0.65,
      opacity: 0.34,
      blendMode: 'screen',
    }),

    // 4. Cinema-scale speaker portrait slot (+38% larger, shoulders ~68–70% width, melts behind headline)
    portraitLy({
      name: 'Foto do Preletor (Recorte PNG)',
      x: isWide ? 18 : isTall ? -6 : isSq ? 4 : -4,
      y: isWide ? 0 : isTall ? 9 : isSq ? 6 : 6,
      w: isWide ? 64 : isTall ? 112 : isSq ? 92 : 108,
      h: isWide ? 94 : isTall ? 68 : isSq ? 78 : 78,
      rimColor: '#FF6A00',
      rimSize: 22,
      coreColor: '#120505',
    }),

    // 4b. Back organic fBm smoke dissolving the silhouette base behind the title
    fxLy({
      name: 'Fumaça Orgânica (Fundo)',
      variant: 'smoke-bottom',
      x: -14,
      y: 38,
      w: 128,
      h: 48,
      color: '#B81B08',
      intensity: 1.05,
      opacity: 0.72,
      blendMode: 'screen',
      locked: true,
    }),

    // 5. Dark bottom vignette rising behind lower headline & footer
    fxLy({
      name: 'Vinheta Inferior',
      variant: 'bottom-vignette',
      x: -2,
      y: 48,
      w: 104,
      h: 54,
      color: '#0A0202',
      intensity: 1,
      opacity: 0.96,
      blendMode: 'normal',
      locked: true,
    }),

    // 6. Top safe-margin date/time (max 68% width, never clips behind gallery eye icon)
    textLy({
      name: 'Data e Horário',
      guidedRole: 'dateTime',
      x: 16,
      y: isWide ? 5.2 : isTall ? 8.5 : 4.5,
      w: 68,
      h: 5,
      text: '24 E 25 DE MAIO  ·  19H30',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.35 * fScale).toFixed(2)),
        fontWeight: 700,
        letterSpacingEm: 0.24,
        textAlign: 'center',
        uppercase: true,
        color: '#FFF8E7',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('fade', 60),
    }),

    // 7. Speaker label ("PRELETOR") with comfortable shoulder breathing room
    textLy({
      name: 'Rótulo Preletor',
      x: isWide ? 72 : 71,
      y: isWide ? 28 : isTall ? 29 : 25.5,
      w: isWide ? 23 : 24,
      h: 3.6,
      text: 'PRELETOR',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((1.55 * fScale).toFixed(2)),
        fontWeight: 700,
        letterSpacingEm: 0.32,
        textAlign: 'left',
        uppercase: true,
        color: '#FFB700',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('slide-right', 140),
    }),

    // 8. Right side (shoulder height): Speaker/guest name clear of silhouette edge
    textLy({
      name: 'Nome do Preletor',
      x: isWide ? 72 : 71,
      y: isWide ? 32 : isTall ? 32.5 : 29,
      w: isWide ? 23 : 25,
      h: isWide ? 18 : 13,
      text: 'PR. CARLOS\nMENDONÇA',
      style: {
        fontFamily: 'anton',
        fontSizeCqw: Number((4.05 * fScale).toFixed(2)),
        fontWeight: 400,
        lineHeight: 0.92,
        letterSpacingEm: 0.02,
        textAlign: 'left',
        uppercase: true,
        color: '#FFFFFF',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('slide-right', 190),
    }),

    // 9. Hero overtitle ("CAMPANHA", wide tracked)
    textLy({
      name: 'Sobretítulo',
      guidedRole: 'subtitle',
      x: 10,
      y: isWide ? 43 : isTall ? 46.5 : isSq ? 43.5 : 44,
      w: 80,
      h: 4.5,
      text: 'CAMPANHA',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.65 * fScale).toFixed(2)),
        fontWeight: 700,
        letterSpacingEm: 0.48,
        textAlign: 'center',
        uppercase: true,
        color: '#FFF8E7',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('rise', 180),
    }),

    // 10. Hero 2-line BLOCK-JUSTIFIED title (84% width, matching line widths, tight 0.85 lh)
    textLy({
      name: 'Título Principal (Bloco)',
      guidedRole: 'headline',
      x: 8,
      y: isWide ? 48 : isTall ? 51 : isSq ? 48 : 49,
      w: 84,
      h: isWide ? 30 : isTall ? 26 : 30,
      text: 'PROFETIZANDO\nNO VALE',
      style: {
        fontFamily: 'anton',
        fontSizeCqw: Number((isWide ? 11 : 14).toFixed(2)),
        fontWeight: 400,
        lineHeight: 0.85,
        letterSpacingEm: 0.01,
        textAlign: 'center',
        uppercase: true,
        color: '#FFB700',
        textBlockJustify: true,
        textGradient: ['#FFE27A', '#FFB700', '#FF6A00', '#FF3800'],
        textGradientAngle: 180,
        textGlowColor: '#FF5500',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('zoom', 240, 'none', 5, 760),
    }),

    // 11. Foreground corner flares passing OVER base of photo & edges of headline (locked for hit-test safety)
    fxLy({
      name: 'Flare Laranja (Borda NO)',
      variant: 'corner-flare',
      x: -10,
      y: 60,
      w: 46,
      h: 38,
      color: '#FF5E00',
      intensity: 1.0,
      opacity: 0.56,
      blendMode: 'screen',
      locked: true,
    }),
    fxLy({
      name: 'Flare Canto Direito',
      variant: 'corner-flare',
      x: 60,
      y: 54,
      w: 68,
      h: 60,
      color: '#FF7300',
      intensity: 0.95,
      opacity: 0.52,
      blendMode: 'screen',
      locked: true,
    }),

    // 12. 3-Depth realistic ember particles (locked so text remains fully editable beneath)
    fxLy({
      name: 'Brasas 3D e Flares',
      variant: 'embers-front',
      x: 0,
      y: 0,
      w: 100,
      h: 100,
      color: '#FF7700',
      intensity: 1.12,
      opacity: 0.94,
      blendMode: 'screen',
      loop: 'drift',
      locked: true,
    }),

    // 13. Hero subtitle ("EZEQUIEL 37")
    textLy({
      name: 'Subtítulo Bíblico',
      guidedRole: 'verse',
      x: 12,
      y: isWide ? 77.5 : isTall ? 77.2 : isSq ? 78 : 79,
      w: 76,
      h: 4.5,
      text: 'EZEQUIEL 37',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.85 * fScale).toFixed(2)),
        fontWeight: 800,
        letterSpacingEm: 0.36,
        textAlign: 'center',
        uppercase: true,
        color: '#FFEBB8',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('rise', 300),
    }),

    // 14. Footer Venue (+35% larger, Montserrat 900)
    textLy({
      name: 'Local (Rodapé)',
      guidedRole: 'location',
      x: 5,
      y: isWide ? 84.5 : isTall ? 84 : isSq ? 85.2 : 86,
      w: 90,
      h: 4.8,
      text: 'IGREJA BATISTA DA PROMESSA',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((3.0 * fScale).toFixed(2)),
        fontWeight: 900,
        letterSpacingEm: 0.11,
        textAlign: 'center',
        uppercase: true,
        color: '#FFFFFF',
        textShadowStyle: 'soft',
      },
      anim: makeAnim('fade', 340),
    }),

    // 15. Footer Address (+35% larger, Montserrat 300)
    textLy({
      name: 'Endereço (Rodapé)',
      x: 5,
      y: isWide ? 90.2 : isTall ? 88.6 : isSq ? 90.5 : 91.2,
      w: 90,
      h: 4,
      opacity: 0.88,
      text: 'AV. PRINCIPAL, 1200  ·  CENTRO  ·  ENTRADA FRANCA',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.15 * fScale).toFixed(2)),
        fontWeight: 300,
        letterSpacingEm: 0.13,
        textAlign: 'center',
        uppercase: true,
        color: '#FFE0C2',
      },
      anim: makeAnim('fade', 380),
    }),
  ];

  return buildArt('Campanha / Fogo & Impacto', 'culto', format, '#FF4800', bg, layers);
}

// ─── Template 2: Conferência / Adoração Night (Neon Profundo + Spotlights) ────
function buildAdoracaoNight(format: StudioFormat): StudioArt {
  const isWide = format === '16:9';
  const isTall = format === '9:16';
  const isSq = format === '1:1';
  const fScale = isWide ? 0.62 : isTall ? 1.04 : isSq ? 0.92 : 1;

  const bg = richBg({
    kind: 'gradient',
    gradientStyle: 'radial',
    gradientColors: ['#0055E6', '#041438', '#040814'],
    textureId: 'film-grain',
    textureOpacity: 0.22,
    vignetteStrength: 0.74,
    scrimOpacity: 0.08,
    atmosphereIntensity: 0.78,
    colorGradingColors: ['#00E5FF', '#050b1f'],
    smokeFrontColor: '#40C4FF',
    frontFlareColor: '#00D4FF',
  });

  const layers: StudioLayer[] = [
    // 1. Giant hollow/outlined white background text with proper accentuation (ADORAÇÃO)
    textLy({
      name: 'Texto Fundo Vazado',
      x: -16,
      y: isWide ? 4 : isTall ? 12 : 9,
      w: 132,
      h: isWide ? 82 : 56,
      text: 'ADORAÇÃO\nNIGHT',
      opacity: 0.18,
      style: {
        fontFamily: 'bebas',
        fontSizeCqw: Number((isWide ? 24 : isSq ? 24 : 26).toFixed(2)),
        fontWeight: 400,
        lineHeight: 0.85,
        letterSpacingEm: 0.03,
        textAlign: 'center',
        uppercase: true,
        color: '#FFFFFF',
        textBlockJustify: true,
        textEffect: 'hollow',
        textEffectThickness: 2,
      },
      anim: makeAnim('fade', 0, 'none', 6, 900),
    }),

    // 2. Dramatic defined diagonal stage spotlight left (screen)
    fxLy({
      name: 'Spotlight Diagonal Esquerdo',
      variant: 'diagonal-spotlight',
      x: -4,
      y: -14,
      w: 42,
      h: 108,
      color: '#0077FF',
      intensity: 1.25,
      opacity: 0.88,
      rotation: -22,
      blendMode: 'screen',
      loop: 'sway',
    }),

    // 3. Dramatic defined diagonal stage spotlight right (screen)
    fxLy({
      name: 'Spotlight Diagonal Direito',
      variant: 'diagonal-spotlight',
      x: 62,
      y: -14,
      w: 42,
      h: 108,
      color: '#00E5FF',
      intensity: 1.2,
      opacity: 0.84,
      rotation: 22,
      blendMode: 'screen',
      loop: 'sway',
    }),

    // 4. Wide open cyan ambient glow (2x larger) illuminating entire stage
    fxLy({
      name: 'Luz Ambiente Ciano (Ampla)',
      variant: 'radial-glow',
      x: isWide ? -4 : -30,
      y: isWide ? -20 : isTall ? -4 : -10,
      w: isWide ? 108 : 160,
      h: isWide ? 130 : 92,
      color: '#00B8FF',
      intensity: 0.96,
      opacity: 0.68,
      blendMode: 'screen',
      loop: 'pulse',
    }),

    // 5. Cinema-scale speaker portrait slot (+38% larger, shoulders ~68% width)
    portraitLy({
      name: 'Foto Principal (Recorte PNG)',
      x: isWide ? 18 : isTall ? -6 : isSq ? 4 : -4,
      y: isWide ? 2 : isTall ? 10 : isSq ? 7 : 7,
      w: isWide ? 64 : isTall ? 112 : isSq ? 92 : 108,
      h: isWide ? 92 : isTall ? 66 : isSq ? 76 : 76,
      rimColor: '#00E5FF',
      rimSize: 22,
      coreColor: '#051024',
    }),

    // 6. Organic bluish stage smoke / mist at base (behind headline)
    fxLy({
      name: 'Névoa Azulada na Base',
      variant: 'smoke-bottom',
      x: -14,
      y: 40,
      w: 128,
      h: 50,
      color: '#0088FF',
      intensity: 1.12,
      opacity: 0.72,
      blendMode: 'screen',
      locked: true,
    }),

    // 7. Dark bottom vignette for crisp title & footer contrast
    fxLy({
      name: 'Vinheta Inferior',
      variant: 'bottom-vignette',
      x: -2,
      y: 46,
      w: 104,
      h: 56,
      color: '#040814',
      intensity: 1,
      opacity: 0.94,
      blendMode: 'normal',
      locked: true,
    }),

    // 8. Minimalist thin-line top rules inside safe 70% header margin
    lineLy({
      name: 'Linha Topo Esquerda',
      x: 16,
      y: isWide ? 7.6 : isTall ? 10.7 : 6.9,
      w: isWide ? 16 : 12,
      h: 0.16,
      color: '#00E5FF',
      opacity: 0.7,
    }),
    lineLy({
      name: 'Linha Topo Direita',
      x: isWide ? 68 : 72,
      y: isWide ? 7.6 : isTall ? 10.7 : 6.9,
      w: isWide ? 16 : 12,
      h: 0.16,
      color: '#00E5FF',
      opacity: 0.7,
    }),

    // 9. Top safe-margin date/time (centered, max 42% inner width between hairlines)
    textLy({
      name: 'Data e Horário',
      guidedRole: 'dateTime',
      x: 29,
      y: isWide ? 5.2 : isTall ? 8.5 : 4.5,
      w: 42,
      h: 4.8,
      text: '12 JULHO  ·  20H00',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.15 * fScale).toFixed(2)),
        fontWeight: 700,
        letterSpacingEm: 0.22,
        textAlign: 'center',
        uppercase: true,
        color: '#FFFFFF',
        textShadowStyle: 'soft',
      },
      anim: makeAnim('fade', 80),
    }),

    // 10. Hero overtitle (lifted up to open generous gap below NIGHT)
    textLy({
      name: 'Sobretítulo',
      guidedRole: 'subtitle',
      x: 12,
      y: isWide ? 39.5 : isTall ? 43 : 40.5,
      w: 76,
      h: 4.5,
      text: 'CONFERÊNCIA',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.6 * fScale).toFixed(2)),
        fontWeight: 700,
        letterSpacingEm: 0.48,
        textAlign: 'center',
        uppercase: true,
        color: '#00E5FF',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('rise', 180),
    }),

    // 11. Hero 2-line BLOCK-JUSTIFIED title ("ADORAÇÃO\nNIGHT", Anton with crisp Ç/Ã)
    textLy({
      name: 'Título Principal (Bloco)',
      guidedRole: 'headline',
      x: 9,
      y: isWide ? 44 : isTall ? 47.2 : 45,
      w: 82,
      h: isWide ? 28.5 : isTall ? 25.5 : 28.5,
      text: 'ADORAÇÃO\nNIGHT',
      style: {
        fontFamily: 'anton',
        fontSizeCqw: Number((isWide ? 11.2 : 14).toFixed(2)),
        fontWeight: 400,
        lineHeight: 0.86,
        letterSpacingEm: 0.02,
        textAlign: 'center',
        uppercase: true,
        color: '#FFFFFF',
        textBlockJustify: true,
        textGradient: ['#FFFFFF', '#D2F8FF', '#4CEBFF', '#00B8FF'],
        textGradientAngle: 180,
        textGlowColor: '#00E5FF',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('zoom', 240, 'none', 5, 760),
    }),

    // 12. Subtle cyan corner flares grazing lower edges (locked for hit-test safety)
    fxLy({
      name: 'Flare Ciano Esquerdo',
      variant: 'corner-flare',
      x: -26,
      y: 60,
      w: 62,
      h: 56,
      color: '#0066FF',
      intensity: 0.85,
      opacity: 0.46,
      blendMode: 'screen',
      locked: true,
    }),
    fxLy({
      name: 'Flare Ciano Direito',
      variant: 'corner-flare',
      x: 64,
      y: 58,
      w: 62,
      h: 56,
      color: '#00E5FF',
      intensity: 0.82,
      opacity: 0.42,
      blendMode: 'screen',
      locked: true,
    }),

    // 13. 3-Depth lit dust particles (locked so headline stays clickable)
    fxLy({
      name: 'Poeira Iluminada 3D',
      variant: 'stars-front',
      x: 0,
      y: 0,
      w: 100,
      h: 100,
      color: '#00E5FF',
      intensity: 1.0,
      opacity: 0.9,
      blendMode: 'screen',
      loop: 'drift',
      locked: true,
    }),

    // 14. Subtitle / verse (generous breathing room below NIGHT)
    textLy({
      name: 'Subtítulo',
      guidedRole: 'verse',
      x: 8,
      y: isWide ? 79.5 : isTall ? 79.2 : 80.8,
      w: 84,
      h: 4.2,
      text: 'EM ESPÍRITO E EM VERDADE  ·  JO 4:24',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.2 * fScale).toFixed(2)),
        fontWeight: 700,
        letterSpacingEm: 0.24,
        textAlign: 'center',
        uppercase: true,
        color: '#E0F7FF',
        textShadowStyle: 'soft',
      },
      anim: makeAnim('rise', 290),
    }),

    // 15. Footer Venue (+35% larger, Montserrat 900)
    textLy({
      name: 'Local (Rodapé)',
      guidedRole: 'location',
      x: 5,
      y: isWide ? 85.6 : isTall ? 85 : 86.6,
      w: 90,
      h: 4.8,
      text: 'ARENA DA GRAÇA',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((3.1 * fScale).toFixed(2)),
        fontWeight: 900,
        letterSpacingEm: 0.16,
        textAlign: 'center',
        uppercase: true,
        color: '#FFFFFF',
      },
      anim: makeAnim('fade', 340),
    }),

    // 16. Footer Address (+35% larger, Montserrat 300)
    textLy({
      name: 'Endereço (Rodapé)',
      x: 5,
      y: isWide ? 91.0 : isTall ? 89.6 : 91.6,
      w: 90,
      h: 4,
      opacity: 0.88,
      text: 'RUA DAS LUZES, 450  ·  ENTRADA GRATUITA',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.15 * fScale).toFixed(2)),
        fontWeight: 300,
        letterSpacingEm: 0.16,
        textAlign: 'center',
        uppercase: true,
        color: '#9FE4FF',
      },
      anim: makeAnim('fade', 380),
    }),
  ];

  return buildArt('Conferência / Adoração Night', 'evento', format, '#00E5FF', bg, layers);
}

// ─── Template 3: Congresso / Gala Solene (Ouro Metálico + Luxo Editorial) ─────
function buildGalaSolene(format: StudioFormat): StudioArt {
  const isWide = format === '16:9';
  const isTall = format === '9:16';
  const isSq = format === '1:1';
  const fScale = isWide ? 0.62 : isTall ? 1.04 : isSq ? 0.90 : 1;

  const bg = richBg({
    kind: 'gradient',
    gradientStyle: 'radial',
    gradientColors: ['#2B251B', '#141316', '#0A0A0C'],
    textureId: 'film-grain',
    textureOpacity: 0.24,
    vignetteStrength: 0.76,
    scrimOpacity: 0.06,
    atmosphereIntensity: 0.72,
    colorGradingColors: ['#F5D78E', '#14110b'],
    smokeFrontColor: '#D4AF37',
    frontFlareColor: '#F5D78E',
  });

  const layers: StudioLayer[] = [
    // 1. Giant subtle Cinzel watermark typography (8% opacity)
    textLy({
      name: 'Marca d’Água Cinzel',
      x: -14,
      y: isWide ? 14 : isTall ? 18 : 16,
      w: 128,
      h: isWide ? 62 : 42,
      text: 'GLÓRIA',
      opacity: 0.09,
      style: {
        fontFamily: 'classic',
        fontSizeCqw: Number((isWide ? 24 : 26).toFixed(2)),
        fontWeight: 700,
        lineHeight: 0.88,
        letterSpacingEm: 0.14,
        textAlign: 'center',
        uppercase: true,
        color: '#F5D78E',
      },
      anim: makeAnim('fade', 0, 'none', 6, 1000),
    }),

    // 2. Wide open soft volumetric amber lighting (2x larger)
    fxLy({
      name: 'Luz Volumétrica Âmbar (Ampla)',
      variant: 'radial-glow',
      x: isWide ? -4 : -26,
      y: isWide ? -22 : isTall ? -4 : -10,
      w: isWide ? 108 : 152,
      h: isWide ? 132 : 90,
      color: '#D4AF37',
      intensity: 0.72,
      opacity: 0.56,
      blendMode: 'screen',
      loop: 'breathe',
    }),

    // 3. Cinema-scale speaker portrait slot (+38% larger, shoulders ~68% width)
    portraitLy({
      name: 'Foto Principal (Recorte PNG)',
      x: isWide ? 20 : isTall ? -4 : isSq ? 6 : -2,
      y: isWide ? 2 : isTall ? 10 : isSq ? 7 : 7,
      w: isWide ? 60 : isTall ? 108 : isSq ? 88 : 104,
      h: isWide ? 88 : isTall ? 64 : isSq ? 74 : 74,
      rimColor: '#F5D78E',
      rimSize: 18,
      coreColor: '#121012',
    }),

    // 3b. Subtle golden organic smoke dissolving silhouette base behind title
    fxLy({
      name: 'Fumaça Dourada (Fundo)',
      variant: 'smoke-bottom',
      x: -14,
      y: 38,
      w: 128,
      h: 48,
      color: '#C49A3A',
      intensity: 0.85,
      opacity: 0.52,
      blendMode: 'screen',
      locked: true,
    }),

    // 4. Cinematic bottom vignette
    fxLy({
      name: 'Vinheta Cinematográfica',
      variant: 'bottom-vignette',
      x: -2,
      y: 46,
      w: 104,
      h: 56,
      color: '#0A0A0C',
      intensity: 1,
      opacity: 0.96,
      blendMode: 'normal',
      locked: true,
    }),

    // 5. Subtle blurred gold bokeh particles at edges (locked so text remains editable)
    fxLy({
      name: 'Bokeh Dourado',
      variant: 'bokeh-gold',
      x: 0,
      y: 0,
      w: 100,
      h: 100,
      color: '#F5D78E',
      intensity: 1.05,
      opacity: 0.88,
      blendMode: 'screen',
      loop: 'drift',
      locked: true,
    }),

    // 6. Ultra-thin 1px gold geometric frame with open corners
    graphicLy({
      name: 'Moldura Editorial Aberta (1px)',
      graphicId: 'frm-editorial-aberta',
      x: 4,
      y: isWide ? 4.5 : isTall ? 6.5 : 3.5,
      w: 92,
      h: isWide ? 91 : isTall ? 87 : 93,
      color: '#D4AF37',
      opacity: 0.72,
    }),

    // 7. Top safe-margin overtitle (max 68% width, avoids gallery eye button)
    textLy({
      name: 'Sobretítulo',
      guidedRole: 'subtitle',
      x: 16,
      y: isWide ? 8.5 : isTall ? 10.2 : 7.6,
      w: 68,
      h: 4.5,
      text: 'CONGRESSO ANUAL  ·  GALA',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((1.95 * fScale).toFixed(2)),
        fontWeight: 700,
        letterSpacingEm: 0.34,
        textAlign: 'center',
        uppercase: true,
        color: '#F5D78E',
        textShadowStyle: 'soft',
      },
      anim: makeAnim('fade', 80),
    }),

    // 8. Imposing main title — BLOCK-JUSTIFIED with richer 5-stop metallic gold sheen
    textLy({
      name: 'Título Principal (Ouro)',
      guidedRole: 'headline',
      x: 9,
      y: isWide ? 48 : isTall ? 51.5 : 49,
      w: 82,
      h: isWide ? 25 : isTall ? 22 : 24,
      text: 'NOITE DE\nGALA & HONRA',
      style: {
        fontFamily: 'classic',
        fontSizeCqw: Number((isWide ? 7.6 : isSq ? 9.2 : 9.8).toFixed(2)),
        fontWeight: 900,
        lineHeight: 0.88,
        letterSpacingEm: 0.04,
        textAlign: 'center',
        uppercase: true,
        color: '#F5D78E',
        textBlockJustify: true,
        textGradient: ['#FFF9E2', '#F7D884', '#C48E1F', '#FDE5A0', '#9E6F0A'],
        textGradientAngle: 175,
        textGlowColor: '#E5BE5C',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('zoom', 200, 'none', 5, 820),
    }),

    // 9. Soft gold corner glints over bottom frame edge (locked for hit-test safety)
    fxLy({
      name: 'Flare Ouro Esquerdo',
      variant: 'corner-flare',
      x: -26,
      y: 66,
      w: 58,
      h: 50,
      color: '#D4AF37',
      intensity: 0.58,
      opacity: 0.34,
      blendMode: 'screen',
      locked: true,
    }),
    fxLy({
      name: 'Flare Ouro Direito',
      variant: 'corner-flare',
      x: 68,
      y: 64,
      w: 58,
      h: 50,
      color: '#F5D78E',
      intensity: 0.54,
      opacity: 0.32,
      blendMode: 'screen',
      locked: true,
    }),

    // 10. Ultra-thin horizontal gold divider
    lineLy({
      name: 'Divisor Dourado',
      x: 12,
      y: isWide ? 75.5 : isTall ? 75 : 75,
      w: 76,
      h: 0.14,
      color: '#D4AF37',
      opacity: 0.55,
    }),

    // 11. Symmetric 3-column editorial grid hairlines
    lineLy({
      name: 'Separador Esquerdo',
      x: 34,
      y: isWide ? 79 : isTall ? 78 : 78.5,
      w: 0.12,
      h: isWide ? 8 : 6.4,
      color: '#D4AF37',
      opacity: 0.44,
    }),
    lineLy({
      name: 'Separador Direito',
      x: 66,
      y: isWide ? 79 : isTall ? 78 : 78.5,
      w: 0.12,
      h: isWide ? 8 : 6.4,
      color: '#D4AF37',
      opacity: 0.44,
    }),

    // 12. Grid Column 1 — Data
    textLy({
      name: 'Grid · Data',
      guidedRole: 'dateTime',
      x: 9,
      y: isWide ? 78.5 : isTall ? 77.6 : 78,
      w: 24,
      h: 7.5,
      text: '18 OUT\n20H00',
      style: {
        fontFamily: 'oswald',
        fontSizeCqw: Number((2.75 * fScale).toFixed(2)),
        fontWeight: 500,
        lineHeight: 1.05,
        letterSpacingEm: 0.12,
        textAlign: 'center',
        uppercase: true,
        color: '#FFF8E7',
      },
      anim: makeAnim('rise', 260),
    }),

    // 13. Grid Column 2 — Convidado
    textLy({
      name: 'Grid · Convidado',
      x: 35.5,
      y: isWide ? 78.5 : isTall ? 77.6 : 78,
      w: 29,
      h: 7.5,
      text: 'CONVIDADO\nPR. H. ALMEIDA',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.1 * fScale).toFixed(2)),
        fontWeight: 700,
        lineHeight: 1.22,
        letterSpacingEm: 0.13,
        textAlign: 'center',
        uppercase: true,
        color: '#F5D78E',
      },
      anim: makeAnim('rise', 300),
    }),

    // 14. Grid Column 3 — Local
    textLy({
      name: 'Grid · Local',
      guidedRole: 'location',
      x: 67,
      y: isWide ? 78.5 : isTall ? 77.6 : 78,
      w: 24,
      h: 7.5,
      text: 'SALÃO\nIMPERIAL',
      style: {
        fontFamily: 'oswald',
        fontSizeCqw: Number((2.75 * fScale).toFixed(2)),
        fontWeight: 500,
        lineHeight: 1.05,
        letterSpacingEm: 0.12,
        textAlign: 'center',
        uppercase: true,
        color: '#FFF8E7',
      },
      anim: makeAnim('rise', 340),
    }),

    // 15. Luxury editorial footer address (+35% larger, Montserrat 300)
    textLy({
      name: 'Endereço (Rodapé)',
      x: 8,
      y: isWide ? 89 : isTall ? 87.2 : 89.2,
      w: 84,
      h: 4.2,
      opacity: 0.84,
      text: 'AV. PAULISTA, 900  ·  SÃO PAULO  ·  TRAJE ESPORTE FINO',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.05 * fScale).toFixed(2)),
        fontWeight: 300,
        letterSpacingEm: 0.18,
        textAlign: 'center',
        uppercase: true,
        color: '#FFF8E7',
      },
      anim: makeAnim('fade', 380),
    }),
  ];

  return buildArt('Congresso / Gala Solene', 'solene', format, '#F5D78E', bg, layers);
}

// ─── Template 4: Culto das Rosas (Lilás & Violeta Real — Recriado do PSD) ─────
function buildCultoDasRosas(format: StudioFormat): StudioArt {
  const isWide = format === '16:9';
  const isTall = format === '9:16';
  const isSq = format === '1:1';
  const fScale = isWide ? 0.64 : isTall ? 1.04 : isSq ? 0.92 : 1;

  // Palette extracted directly from PSD Blueprint: #290053, #36004F, #B923FF, #E1A2FF, #E8B3FE, #F7CBFE
  const bg = richBg({
    kind: 'gradient',
    gradientStyle: 'radial',
    gradientColors: ['#E8B3FE', '#B923FF', '#36004F'],
    textureId: 'film-grain',
    textureOpacity: 0.18,
    vignetteStrength: 0.62,
    scrimOpacity: 0.04,
    atmosphereIntensity: 0.68,
    colorGradingColors: ['#E1A2FF', '#290053'],
    smokeFrontColor: '#D694FF',
    frontFlareColor: '#E1A2FF',
  });

  const layers: StudioLayer[] = [
    // 1. Soft atmospheric luminous halo behind portrait & top (PSD Z8: LUZ)
    fxLy({
      name: 'Luz Lilás Central (Fundo)',
      variant: 'radial-glow',
      x: isWide ? 6 : -14,
      y: isWide ? -16 : -6,
      w: isWide ? 88 : 128,
      h: isWide ? 116 : 92,
      color: '#F7CBFE',
      intensity: 1.05,
      opacity: 0.88,
      blendMode: 'screen',
      loop: 'breathe',
      locked: true,
    }),

    // 2. Decorative botanical floral silhouettes echoing PSD rose clusters (Z4 / Z19 / Z20)
    graphicLy({
      name: 'Floral Esquerda (Fundo)',
      graphicId: 'bot-flor-lotus',
      x: isWide ? -8 : -16,
      y: isWide ? 12 : 18,
      w: isWide ? 36 : 56,
      h: isWide ? 56 : 46,
      color: '#F7CBFE',
      opacity: 0.24,
      blendMode: 'screen',
    }),
    graphicLy({
      name: 'Floral Direita (Fundo)',
      graphicId: 'bot-flor-lotus',
      x: isWide ? 72 : 62,
      y: isWide ? 10 : 12,
      w: isWide ? 36 : 54,
      h: isWide ? 54 : 44,
      color: '#E8B3FE',
      opacity: 0.20,
      blendMode: 'screen',
    }),

    // 3. Soft diagonal ambient sheen (left & right top lights)
    fxLy({
      name: 'Luz Suave Superior',
      variant: 'corner-flare',
      x: -20,
      y: -18,
      w: 62,
      h: 52,
      color: '#FFFFFF',
      intensity: 0.72,
      opacity: 0.42,
      blendMode: 'screen',
      locked: true,
    }),

    // 4. Main portrait cutout slot matching PSD Z10 bounds (x: 0.5, y: 8.6, w: 89.2, h: 82.7)
    portraitLy({
      name: 'Foto da Preletora (Recorte PNG)',
      x: isWide ? 20 : isTall ? -2 : isSq ? 8 : 1,
      y: isWide ? 4 : isTall ? 10 : 8.5,
      w: isWide ? 60 : isTall ? 104 : isSq ? 84 : 98,
      h: isWide ? 90 : isTall ? 66 : 78,
      rimColor: '#F7CBFE',
      rimSize: 20,
      coreColor: '#290053',
    }),

    // 5. Organic violet back smoke dissolving portrait base behind script headline
    fxLy({
      name: 'Névoa Violeta (Base)',
      variant: 'smoke-bottom',
      x: -14,
      y: 40,
      w: 128,
      h: 48,
      color: '#B923FF',
      intensity: 0.92,
      opacity: 0.62,
      blendMode: 'screen',
      locked: true,
    }),

    // 6. Deep royal purple bottom shadow gradient (PSD Z12-Z14: SOMBRA #36004F)
    fxLy({
      name: 'Sombra Violeta Profunda',
      variant: 'bottom-vignette',
      x: -2,
      y: 39,
      w: 104,
      h: 63,
      color: '#36004F',
      intensity: 1,
      opacity: 0.94,
      blendMode: 'normal',
      locked: true,
    }),

    // 7. Deeper royal base anchor (#290053) for crisp white footer legibility
    fxLy({
      name: 'Vinheta Base Real',
      variant: 'bottom-vignette',
      x: -2,
      y: 58,
      w: 104,
      h: 44,
      color: '#290053',
      intensity: 1,
      opacity: 0.88,
      blendMode: 'normal',
      locked: true,
    }),

    // 8. Botanical accent curve peeking gently behind headline edges
    graphicLy({
      name: 'Ramo Botânico (Apoio)',
      graphicId: 'bot-ramo-curvo',
      x: isWide ? 60 : 66,
      y: isWide ? 24 : 38,
      w: isWide ? 24 : 32,
      h: isWide ? 14 : 12,
      color: '#F7CBFE',
      opacity: 0.28,
      blendMode: 'screen',
    }),

    // 9. Top date (PSD Z30: x:18.6 y:4.1 w:66.9 | Brume-Italic -> Playfair Display Italic | #36004F)
    textLy({
      name: 'Data e Horário',
      guidedRole: 'dateTime',
      x: 16,
      y: isWide ? 4.8 : isTall ? 8.2 : 4.2,
      w: 68,
      h: 5.2,
      text: '24 AGOSTO - 18H30MIN',
      style: {
        fontFamily: 'serif',
        fontSizeCqw: Number((4.55 * fScale).toFixed(2)),
        fontWeight: 700,
        italic: true,
        letterSpacingEm: 0.04,
        textAlign: 'center',
        uppercase: true,
        color: '#36004F',
        textGlowColor: '#F7CBFE',
        textGlowSize: 10,
      },
      anim: makeAnim('fade', 60),
    }),

    // 10. Right side speaker name (PSD Z22: x:77.4 y:24.9 w:15.6 | Bekind -> Fraunces | #36004F)
    textLy({
      name: 'Nome da Pastora',
      x: isWide ? 71 : 73,
      y: isWide ? 24 : isTall ? 26 : 24.5,
      w: isWide ? 23 : 22,
      h: 10,
      text: 'NOME DA\nPASTORA',
      style: {
        fontFamily: 'fraunces',
        fontSizeCqw: Number((3.25 * fScale).toFixed(2)),
        fontWeight: 700,
        lineHeight: 1.08,
        letterSpacingEm: 0.02,
        textAlign: 'left',
        uppercase: true,
        color: '#36004F',
        textGlowColor: '#FFFFFF',
        textGlowSize: 8,
      },
      anim: makeAnim('slide-right', 140),
    }),

    // 11. Hero script title "Rosas" (PSD Z16: x:-1.4 y:45.3 w:90.4 Rot:-4° Gradient #B923FF->#E1A2FF)
    textLy({
      name: 'Título Principal (Rosas)',
      guidedRole: 'headline',
      x: isWide ? 6 : 1,
      y: isWide ? 42 : isTall ? 47 : 44.5,
      w: isWide ? 68 : 82,
      h: isWide ? 34 : 34,
      rotation: -4,
      text: 'Rosas',
      style: {
        fontFamily: 'great-vibes',
        fontSizeCqw: Number((isWide ? 18.5 : isSq ? 24 : 25.5).toFixed(2)),
        fontWeight: 400,
        lineHeight: 0.92,
        letterSpacingEm: 0.01,
        textAlign: 'center',
        uppercase: false,
        color: '#E1A2FF',
        textGradient: ['#FFFFFF', '#F7CBFE', '#E1A2FF', '#B923FF'],
        textGradientAngle: 173,
        textGlowColor: '#B923FF',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('zoom', 210, 'none', 5, 820),
    }),

    // 12. Stacked companion title "Culto\ndas" (PSD Z17: x:69.6 y:50.1 w:20.6 Rot:-4° #FFFFFF)
    textLy({
      name: 'Sobretítulo (Culto das)',
      guidedRole: 'subtitle',
      x: isWide ? 64 : 66,
      y: isWide ? 45 : isTall ? 49 : 48.5,
      w: isWide ? 24 : 25,
      h: isWide ? 16 : 14,
      rotation: -4,
      text: 'Culto\ndas',
      style: {
        fontFamily: 'fraunces',
        fontSizeCqw: Number((7.2 * fScale).toFixed(2)),
        fontWeight: 700,
        lineHeight: 0.88,
        letterSpacingEm: -0.01,
        textAlign: 'left',
        uppercase: false,
        color: '#FFFFFF',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('rise', 180),
    }),

    // 13. Soft edge light flares (PSD Z27-Z28: screen, locked for hit-test safety)
    fxLy({
      name: 'Flare Lilás Direito',
      variant: 'corner-flare',
      x: 56,
      y: -14,
      w: 68,
      h: 62,
      color: '#E1A2FF',
      intensity: 0.82,
      opacity: 0.44,
      blendMode: 'screen',
      locked: true,
    }),
    fxLy({
      name: 'Flare Rosa Inferior',
      variant: 'corner-flare',
      x: -24,
      y: 52,
      w: 62,
      h: 52,
      color: '#F37291',
      intensity: 0.72,
      opacity: 0.34,
      blendMode: 'screen',
      locked: true,
    }),

    // 14. Subtle floating starlight dust particles (locked)
    fxLy({
      name: 'Brilhos Flutuantes',
      variant: 'stars-front',
      x: 0,
      y: 0,
      w: 100,
      h: 100,
      color: '#F7CBFE',
      intensity: 0.78,
      opacity: 0.68,
      blendMode: 'screen',
      loop: 'drift',
      locked: true,
    }),

    // 15. Location Pin Icon (PSD Z25: chr-local #FFFFFF)
    graphicLy({
      name: 'Ícone Localização',
      graphicId: 'chr-local',
      x: isWide ? 29 : 15.5,
      y: isWide ? 86.2 : isTall ? 88.0 : 88.8,
      w: isWide ? 3.2 : 5.2,
      h: isWide ? 6.2 : 5.2,
      color: '#FFFFFF',
      opacity: 0.96,
    }),

    // 16. Footer address (PSD Z24: x:22.8 y:90.6 w:52.8 Poppins-SemiBold #FFFFFF)
    textLy({
      name: 'Endereço (Rodapé)',
      guidedRole: 'location',
      x: isWide ? 33.2 : 22.2,
      y: isWide ? 87.2 : isTall ? 88.8 : 89.6,
      w: isWide ? 50 : 64,
      h: 4.5,
      text: 'Escreva o endereço da igreja aqui',
      style: {
        fontFamily: 'poppins',
        fontSizeCqw: Number((3.15 * fScale).toFixed(2)),
        fontWeight: 600,
        letterSpacingEm: 0.01,
        textAlign: 'left',
        uppercase: false,
        color: '#FFFFFF',
        textShadowStyle: 'soft',
      },
      anim: makeAnim('fade', 320),
    }),
  ];

  return buildArt('Culto das Rosas (Lilás Real)', 'culto', format, '#B923FF', bg, layers);
}

export const STUDIO_TEMPLATES_PRO_FLYERS: StudioTemplateDef[] = [
  {
    id: 'tpl-pro-culto-das-rosas',
    name: 'Culto das Rosas (Lilás Real)',
    description: 'Recriado do PSD: paleta lilás/violeta real, script inclinado com degradê, floral suave e pino de endereço.',
    category: 'culto',
    accentColor: '#B923FF',
    previewBgCss: 'radial-gradient(ellipse at 50% 24%, #E8B3FE 0%, #B923FF 40%, #290053 92%)',
    build: buildCultoDasRosas,
  },
  {
    id: 'tpl-pro-fogo-impacto',
    name: 'Campanha / Fogo & Impacto',
    description: 'Cinema carmesim com film grain, fumaça, brasas 3D, título em bloco e silhueta heroica.',
    category: 'culto',
    accentColor: '#FF4800',
    previewBgCss: 'radial-gradient(ellipse at 50% 42%, #FF4800 0%, #6E0404 42%, #0A0202 92%)',
    build: buildFogoImpacto,
  },
  {
    id: 'tpl-pro-adoracao-night',
    name: 'Conferência / Adoração Night',
    description: 'Neon profundo com spotlights dramáticos, film grain, ADORAÇÃO em bloco e névoa azul.',
    category: 'evento',
    accentColor: '#00E5FF',
    previewBgCss: 'radial-gradient(ellipse at 50% 40%, #00E5FF 0%, #0055E6 34%, #040814 88%)',
    build: buildAdoracaoNight,
  },
  {
    id: 'tpl-pro-gala-solene',
    name: 'Congresso / Gala Solene',
    description: 'Editorial de luxo em ônix com ouro metálico 5 tons, moldura 1px aberta e film grain.',
    category: 'solene',
    accentColor: '#F5D78E',
    previewBgCss: 'radial-gradient(ellipse at 50% 38%, #7a5c1d 0%, #1C1C22 44%, #0A0A0C 92%)',
    build: buildGalaSolene,
  },
];
