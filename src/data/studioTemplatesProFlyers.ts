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
    textureOpacity: opts.textureOpacity ?? 0.22,
    vignetteStrength: opts.vignetteStrength ?? 0.72,
    scrimOpacity: opts.scrimOpacity ?? 0.08,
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
    locked: false,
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
    imagePosY: 20,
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
 * 3 PRO EVENT FLYER TEMPLATES — 100% SELF-CONTAINED, 12–15 Z-INDEX LAYERS
 * ═══════════════════════════════════════════════════════════════════════════
 */

// ─── Template 1: Campanha / Fogo & Impacto (Cinema / Dramático) ──────────────
function buildFogoImpacto(format: StudioFormat): StudioArt {
  const isWide = format === '16:9';
  const isTall = format === '9:16';
  const isSq = format === '1:1';
  const fScale = isWide ? 0.62 : isTall ? 1.08 : isSq ? 0.92 : 1;

  const bg = richBg({
    kind: 'gradient',
    gradientStyle: 'radial',
    gradientColors: ['#7A0B0B', '#2A0505', '#090404'],
    textureId: 'film-grain',
    textureOpacity: 0.28,
    vignetteStrength: 0.78,
    scrimOpacity: 0.06,
  });

  const layers: StudioLayer[] = [
    // 1. Giant background title text (Anton, dark red, ~18% opacity, overlay)
    textLy({
      name: 'Texto Fundo (Profetizando)',
      x: -10,
      y: isWide ? 10 : isTall ? 18 : 14,
      w: 120,
      h: isWide ? 72 : 44,
      text: 'PROFETIZANDO\nNO VALE',
      opacity: 0.22,
      style: {
        fontFamily: 'anton',
        fontSizeCqw: Number(((isWide ? 15.5 : 21) * fScale * (isWide ? 1.35 : 1)).toFixed(2)),
        fontWeight: 400,
        lineHeight: 0.84,
        letterSpacingEm: 0.02,
        textAlign: 'center',
        uppercase: true,
        color: '#8f1212',
        blendMode: 'overlay',
      },
      anim: makeAnim('fade', 0, 'none', 6, 900),
    }),

    // 2. Intense orange/red rim light glow centered behind photo
    fxLy({
      name: 'Rim Light Laranja (Fundo)',
      variant: 'radial-glow',
      x: isWide ? 24 : 8,
      y: isWide ? -4 : isTall ? 14 : 8,
      w: isWide ? 52 : 84,
      h: isWide ? 96 : isTall ? 56 : 64,
      color: '#FF5500',
      intensity: 1.25,
      opacity: 0.92,
      blendMode: 'screen',
      loop: 'pulse',
    }),

    // 3. Hot amber inner glow core directly behind speaker shoulders/head
    fxLy({
      name: 'Glow Âmbar Central',
      variant: 'radial-glow',
      x: isWide ? 34 : 22,
      y: isWide ? 10 : isTall ? 20 : 14,
      w: isWide ? 32 : 56,
      h: isWide ? 60 : 38,
      color: '#FFAE00',
      intensity: 0.85,
      opacity: 0.52,
      blendMode: 'screen',
    }),

    // 4. Centered bust speaker photo slot with smooth bottom fade
    portraitLy({
      name: 'Foto do Preletor (Recorte PNG)',
      x: isWide ? 28 : isTall ? 10 : isSq ? 16 : 12,
      y: isWide ? 4 : isTall ? 16 : isSq ? 10 : 11,
      w: isWide ? 44 : isTall ? 80 : isSq ? 68 : 76,
      h: isWide ? 82 : isTall ? 54 : isSq ? 64 : 62,
      rimColor: '#FF8A00',
      rimSize: 20,
      coreColor: '#160908',
    }),

    // 5. Dark bottom vignette rising from bottom edge to 45% height
    fxLy({
      name: 'Vinheta Inferior (45%)',
      variant: 'bottom-vignette',
      x: -2,
      y: 55,
      w: 104,
      h: 47,
      color: '#090404',
      intensity: 1,
      opacity: 0.98,
      blendMode: 'normal',
    }),

    // 6. Diffused orange flare bottom-left corner (screen)
    fxLy({
      name: 'Flare Canto Esquerdo',
      variant: 'corner-flare',
      x: -24,
      y: 56,
      w: 62,
      h: 58,
      color: '#FF5500',
      intensity: 1.05,
      opacity: 0.72,
      blendMode: 'screen',
    }),

    // 7. Diffused orange/amber flare bottom-right corner (screen)
    fxLy({
      name: 'Flare Canto Direito',
      variant: 'corner-flare',
      x: 62,
      y: 54,
      w: 62,
      h: 58,
      color: '#FF6A00',
      intensity: 1.0,
      opacity: 0.68,
      blendMode: 'screen',
    }),

    // 8. Floating spark / ember particles over scene
    fxLy({
      name: 'Brasas e Faíscas',
      variant: 'embers-front',
      x: 0,
      y: 0,
      w: 100,
      h: 100,
      color: '#FFAE00',
      intensity: 1.15,
      opacity: 0.92,
      blendMode: 'screen',
      loop: 'drift',
    }),

    // 9. Top: Date and time in Montserrat Bold white
    textLy({
      name: 'Data e Horário',
      guidedRole: 'dateTime',
      x: 6,
      y: isWide ? 5.5 : isTall ? 9 : 4.5,
      w: 88,
      h: 5.5,
      text: '24 E 25 DE MAIO  ·  19H30',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.5 * fScale).toFixed(2)),
        fontWeight: 700,
        letterSpacingEm: 0.28,
        textAlign: 'center',
        uppercase: true,
        color: '#FFF8E7',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('fade', 60),
    }),

    // 10. Speaker label ("PRELETOR")
    textLy({
      name: 'Rótulo Preletor',
      x: isWide ? 68 : 65,
      y: isWide ? 31 : isTall ? 31 : 27,
      w: isWide ? 26 : 30,
      h: 4,
      text: 'PRELETOR',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((1.7 * fScale).toFixed(2)),
        fontWeight: 700,
        letterSpacingEm: 0.34,
        textAlign: 'left',
        uppercase: true,
        color: '#FFAE00',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('slide-right', 140),
    }),

    // 11. Right side (shoulder height): Speaker/guest name in condensed white Anton
    textLy({
      name: 'Nome do Preletor',
      x: isWide ? 68 : 65,
      y: isWide ? 35.5 : isTall ? 34.5 : 31,
      w: isWide ? 27 : 31,
      h: isWide ? 18 : 13,
      text: 'PR. CARLOS\nMENDONÇA',
      style: {
        fontFamily: 'anton',
        fontSizeCqw: Number((4.5 * fScale).toFixed(2)),
        fontWeight: 400,
        lineHeight: 0.90,
        letterSpacingEm: 0.03,
        textAlign: 'left',
        uppercase: true,
        color: '#FFFFFF',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('slide-right', 190),
    }),

    // 12. Hero overtitle: "CAMPANHA" (Montserrat 700, wide tracking)
    textLy({
      name: 'Sobretítulo',
      guidedRole: 'subtitle',
      x: 10,
      y: isWide ? 49 : isTall ? 53 : isSq ? 49 : 50,
      w: 80,
      h: 4.5,
      text: 'CAMPANHA',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.5 * fScale).toFixed(2)),
        fontWeight: 700,
        letterSpacingEm: 0.46,
        textAlign: 'center',
        uppercase: true,
        color: '#FFF8E7',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('rise', 180),
    }),

    // 13. Hero 2-line title: "PROFETIZANDO\nNO VALE" (Anton, 0.88 lh, vertical gradient + heavy shadow)
    textLy({
      name: 'Título Principal',
      guidedRole: 'headline',
      x: 4,
      y: isWide ? 54 : isTall ? 57.5 : isSq ? 54 : 55,
      w: 92,
      h: isWide ? 26 : isTall ? 20 : 25,
      text: 'PROFETIZANDO\nNO VALE',
      style: {
        fontFamily: 'anton',
        fontSizeCqw: Number(((isWide ? 10.2 : isSq ? 12.2 : 13.4) * (isTall ? 0.98 : 1)).toFixed(2)),
        fontWeight: 400,
        lineHeight: 0.88,
        letterSpacingEm: 0.015,
        textAlign: 'center',
        uppercase: true,
        color: '#FFAE00',
        textGradient: ['#FFAE00', '#FF6A00', '#FF4500'],
        textGradientAngle: 180,
        textShadowStyle: 'deep',
      },
      anim: makeAnim('zoom', 240, 'none', 5, 750),
    }),

    // 14. Hero subtitle: "EZEQUIEL 37" (Montserrat 800, spaced)
    textLy({
      name: 'Subtítulo Bíblico',
      guidedRole: 'verse',
      x: 12,
      y: isWide ? 80 : isTall ? 77.5 : isSq ? 79.5 : 80.5,
      w: 76,
      h: 4.5,
      text: 'EZEQUIEL 37',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.6 * fScale).toFixed(2)),
        fontWeight: 800,
        letterSpacingEm: 0.36,
        textAlign: 'center',
        uppercase: true,
        color: '#FFE6B3',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('rise', 300),
    }),

    // 15. Footer Venue (Montserrat 900)
    textLy({
      name: 'Local (Rodapé)',
      guidedRole: 'location',
      x: 6,
      y: isWide ? 87 : isTall ? 84.5 : isSq ? 87 : 88,
      w: 88,
      h: 4,
      text: 'IGREJA BATISTA DA PROMESSA',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.2 * fScale).toFixed(2)),
        fontWeight: 900,
        letterSpacingEm: 0.14,
        textAlign: 'center',
        uppercase: true,
        color: '#FFFFFF',
        textShadowStyle: 'soft',
      },
      anim: makeAnim('fade', 340),
    }),

    // 16. Footer Address (Montserrat 300)
    textLy({
      name: 'Endereço (Rodapé)',
      x: 6,
      y: isWide ? 91.2 : isTall ? 88 : isSq ? 91 : 92,
      w: 88,
      h: 3.5,
      text: 'AV. PRINCIPAL, 1200  ·  CENTRO  ·  ENTRADA FRANCA',
      opacity: 0.85,
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((1.65 * fScale).toFixed(2)),
        fontWeight: 300,
        letterSpacingEm: 0.16,
        textAlign: 'center',
        uppercase: true,
        color: '#FFE0C2',
      },
      anim: makeAnim('fade', 380),
    }),
  ];

  return buildArt('Campanha / Fogo & Impacto', 'culto', format, '#FF5500', bg, layers);
}

// ─── Template 2: Conferência / Adoração Night (Moderno / Neon Profundo) ───────
function buildAdoracaoNight(format: StudioFormat): StudioArt {
  const isWide = format === '16:9';
  const isTall = format === '9:16';
  const isSq = format === '1:1';
  const fScale = isWide ? 0.62 : isTall ? 1.06 : isSq ? 0.92 : 1;

  const bg = richBg({
    kind: 'mesh',
    gradientColors: ['#040814', '#081a44', '#0044b3'],
    meshColors: ['#040814', '#0066FF', '#071c4a', '#03060f'],
    textureId: 'led-scanline',
    textureOpacity: 0.16,
    vignetteStrength: 0.78,
    scrimOpacity: 0.12,
  });

  const layers: StudioLayer[] = [
    // 1. Giant hollow/outlined white background text (15% opacity)
    textLy({
      name: 'Texto Fundo Vazado',
      x: -12,
      y: isWide ? 8 : isTall ? 16 : 12,
      w: 124,
      h: isWide ? 74 : 48,
      text: 'ADORAÇÃO\nNIGHT',
      opacity: 0.16,
      style: {
        fontFamily: 'bebas',
        fontSizeCqw: Number((isWide ? 24 : isSq ? 24 : 26.5).toFixed(2)),
        fontWeight: 400,
        lineHeight: 0.84,
        letterSpacingEm: 0.04,
        textAlign: 'center',
        uppercase: true,
        color: '#FFFFFF',
        textEffect: 'hollow',
        textEffectThickness: 2,
      },
      anim: makeAnim('fade', 0, 'none', 6, 900),
    }),

    // 2. Left diagonal stage spotlight (screen)
    fxLy({
      name: 'Spotlight Diagonal Esquerdo',
      variant: 'diagonal-spotlight',
      x: -6,
      y: -14,
      w: 44,
      h: 98,
      color: '#0066FF',
      intensity: 0.95,
      opacity: 0.72,
      rotation: -24,
      blendMode: 'screen',
      loop: 'sway',
    }),

    // 3. Right diagonal stage spotlight (screen)
    fxLy({
      name: 'Spotlight Diagonal Direito',
      variant: 'diagonal-spotlight',
      x: 62,
      y: -14,
      w: 44,
      h: 98,
      color: '#00E5FF',
      intensity: 0.88,
      opacity: 0.68,
      rotation: 24,
      blendMode: 'screen',
      loop: 'sway',
    }),

    // 4. Cyan radial glow behind centered photo slot
    fxLy({
      name: 'Rim Light Ciano',
      variant: 'radial-glow',
      x: isWide ? 26 : 10,
      y: isWide ? 0 : isTall ? 16 : 10,
      w: isWide ? 48 : 80,
      h: isWide ? 90 : 52,
      color: '#00E5FF',
      intensity: 1.15,
      opacity: 0.86,
      blendMode: 'screen',
      loop: 'pulse',
    }),

    // 5. Centered bust photo slot with smooth bottom fade
    portraitLy({
      name: 'Foto Principal (Recorte PNG)',
      x: isWide ? 29 : isTall ? 10 : isSq ? 16 : 12,
      y: isWide ? 5 : isTall ? 16 : isSq ? 11 : 12,
      w: isWide ? 42 : isTall ? 80 : isSq ? 68 : 76,
      h: isWide ? 82 : isTall ? 54 : isSq ? 64 : 62,
      rimColor: '#00E5FF',
      rimSize: 22,
      coreColor: '#061126',
    }),

    // 6. Bluish smoke / mist at base
    fxLy({
      name: 'Névoa Azulada na Base',
      variant: 'smoke-bottom',
      x: -10,
      y: 44,
      w: 120,
      h: 48,
      color: '#0088FF',
      intensity: 1.0,
      opacity: 0.65,
      blendMode: 'screen',
    }),

    // 7. Dark bottom vignette for crisp text readability
    fxLy({
      name: 'Vinheta Inferior',
      variant: 'bottom-vignette',
      x: -2,
      y: 54,
      w: 104,
      h: 48,
      color: '#040814',
      intensity: 1,
      opacity: 0.94,
      blendMode: 'normal',
    }),

    // 8. Illuminated dust particles in foreground
    fxLy({
      name: 'Poeira Iluminada',
      variant: 'stars-front',
      x: 0,
      y: 0,
      w: 100,
      h: 100,
      color: '#00E5FF',
      intensity: 0.95,
      opacity: 0.85,
      blendMode: 'screen',
      loop: 'drift',
    }),

    // 9. Minimalist thin-line top rules flanking date/time badge
    lineLy({
      name: 'Linha Topo Esquerda',
      x: 8,
      y: isWide ? 8 : isTall ? 11.2 : 7.2,
      w: isWide ? 24 : 18,
      h: 0.16,
      color: '#00E5FF',
      opacity: 0.65,
    }),
    lineLy({
      name: 'Linha Topo Direita',
      x: isWide ? 68 : 74,
      y: isWide ? 8 : isTall ? 11.2 : 7.2,
      w: isWide ? 24 : 18,
      h: 0.16,
      color: '#00E5FF',
      opacity: 0.65,
    }),

    // 10. Top date & time (no box, pure editorial lines)
    textLy({
      name: 'Data e Horário',
      guidedRole: 'dateTime',
      x: isWide ? 33 : 27,
      y: isWide ? 5.6 : isTall ? 9 : 4.8,
      w: isWide ? 34 : 46,
      h: 4.8,
      text: '12 JULHO  ·  20H00',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.2 * fScale).toFixed(2)),
        fontWeight: 700,
        letterSpacingEm: 0.26,
        textAlign: 'center',
        uppercase: true,
        color: '#FFFFFF',
        textShadowStyle: 'soft',
      },
      anim: makeAnim('fade', 80),
    }),

    // 11. Hero overtitle
    textLy({
      name: 'Sobretítulo',
      guidedRole: 'subtitle',
      x: 10,
      y: isWide ? 47 : isTall ? 53.5 : 50,
      w: 80,
      h: 4.5,
      text: 'CONFERÊNCIA',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.4 * fScale).toFixed(2)),
        fontWeight: 700,
        letterSpacingEm: 0.48,
        textAlign: 'center',
        uppercase: true,
        color: '#00E5FF',
        textShadowStyle: 'deep',
      },
      anim: makeAnim('rise', 180),
    }),

    // 12. Ultra-bold central title (white-to-cyan gradient, Bebas Neue / Anton)
    textLy({
      name: 'Título Principal',
      guidedRole: 'headline',
      x: 4,
      y: isWide ? 52 : isTall ? 58 : 54.5,
      w: 92,
      h: isWide ? 28 : isTall ? 21 : 26,
      text: 'ADORAÇÃO\nNIGHT',
      style: {
        fontFamily: 'anton',
        fontSizeCqw: Number((isWide ? 11.5 : isSq ? 14 : 15.8).toFixed(2)),
        fontWeight: 400,
        lineHeight: 0.86,
        letterSpacingEm: 0.03,
        textAlign: 'center',
        uppercase: true,
        color: '#FFFFFF',
        textGradient: ['#FFFFFF', '#B8F5FF', '#00E5FF'],
        textGradientAngle: 180,
        textShadowStyle: 'deep',
      },
      anim: makeAnim('zoom', 240, 'none', 5, 760),
    }),

    // 13. Subtitle / theme verse
    textLy({
      name: 'Subtítulo',
      guidedRole: 'verse',
      x: 10,
      y: isWide ? 80 : isTall ? 79 : 80.5,
      w: 80,
      h: 4.2,
      text: 'EM ESPÍRITO E EM VERDADE  ·  JO 4:24',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.05 * fScale).toFixed(2)),
        fontWeight: 700,
        letterSpacingEm: 0.24,
        textAlign: 'center',
        uppercase: true,
        color: '#E0F7FF',
        textShadowStyle: 'soft',
      },
      anim: makeAnim('rise', 290),
    }),

    // 14. Footer Venue (Montserrat 900) & Address (Montserrat 300)
    textLy({
      name: 'Local (Rodapé)',
      guidedRole: 'location',
      x: 6,
      y: isWide ? 87 : isTall ? 85.2 : 87.5,
      w: 88,
      h: 4,
      text: 'ARENA DA GRAÇA',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((2.3 * fScale).toFixed(2)),
        fontWeight: 900,
        letterSpacingEm: 0.18,
        textAlign: 'center',
        uppercase: true,
        color: '#FFFFFF',
      },
      anim: makeAnim('fade', 340),
    }),
    textLy({
      name: 'Endereço (Rodapé)',
      x: 6,
      y: isWide ? 91.2 : isTall ? 88.6 : 91.5,
      w: 88,
      h: 3.4,
      text: 'RUA DAS LUZES, 450  ·  ENTRADA GRATUITA',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((1.6 * fScale).toFixed(2)),
        fontWeight: 300,
        letterSpacingEm: 0.20,
        textAlign: 'center',
        uppercase: true,
        color: '#93D8F5',
      },
      anim: makeAnim('fade', 380),
    }),
  ];

  return buildArt('Conferência / Adoração Night', 'evento', format, '#00E5FF', bg, layers);
}

// ─── Template 3: Congresso / Gala Solene (Luxo / Editorial) ───────────────────
function buildGalaSolene(format: StudioFormat): StudioArt {
  const isWide = format === '16:9';
  const isTall = format === '9:16';
  const isSq = format === '1:1';
  const fScale = isWide ? 0.62 : isTall ? 1.04 : isSq ? 0.90 : 1;

  const bg = richBg({
    kind: 'gradient',
    gradientStyle: 'radial',
    gradientColors: ['#24211D', '#121216', '#0B0B0D'],
    textureId: 'editorial-paper',
    textureOpacity: 0.20,
    vignetteStrength: 0.78,
    scrimOpacity: 0.08,
  });

  const layers: StudioLayer[] = [
    // 1. Giant background Cinzel typography (8% opacity)
    textLy({
      name: 'Marca d’Água Cinzel',
      x: -10,
      y: isWide ? 18 : isTall ? 20 : 18,
      w: 120,
      h: isWide ? 60 : 40,
      text: 'GLÓRIA',
      opacity: 0.08,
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

    // 2. Soft central volumetric amber lighting
    fxLy({
      name: 'Luz Volumétrica Âmbar',
      variant: 'radial-glow',
      x: isWide ? 20 : 6,
      y: isWide ? -4 : isTall ? 14 : 8,
      w: isWide ? 60 : 88,
      h: isWide ? 96 : 58,
      color: '#D4AF37',
      intensity: 0.78,
      opacity: 0.58,
      blendMode: 'screen',
      loop: 'breathe',
    }),

    // 3. Centered bust photo slot with cinematic bottom fade
    portraitLy({
      name: 'Foto Principal (Recorte PNG)',
      x: isWide ? 30 : isTall ? 12 : isSq ? 17 : 13,
      y: isWide ? 6 : isTall ? 17 : isSq ? 12 : 12,
      w: isWide ? 40 : isTall ? 76 : isSq ? 66 : 74,
      h: isWide ? 78 : isTall ? 50 : isSq ? 60 : 58,
      rimColor: '#F5D78E',
      rimSize: 16,
      coreColor: '#121113',
    }),

    // 4. Cinematic bottom vignette
    fxLy({
      name: 'Vinheta Cinematográfica',
      variant: 'bottom-vignette',
      x: -2,
      y: 50,
      w: 104,
      h: 52,
      color: '#0B0B0D',
      intensity: 1,
      opacity: 0.96,
      blendMode: 'normal',
    }),

    // 5. Subtle blurred gold bokeh particles on edges
    fxLy({
      name: 'Bokeh Dourado',
      variant: 'bokeh-gold',
      x: 0,
      y: 0,
      w: 100,
      h: 100,
      color: '#F5D78E',
      intensity: 1.0,
      opacity: 0.85,
      blendMode: 'screen',
      loop: 'drift',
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

    // 7. Top overtitle: "CONGRESSO ANUAL"
    textLy({
      name: 'Sobretítulo',
      guidedRole: 'subtitle',
      x: 10,
      y: isWide ? 9 : isTall ? 10.5 : 8,
      w: 80,
      h: 4.5,
      text: 'CONGRESSO ANUAL  ·  EDIÇÃO DE GALA',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((1.9 * fScale).toFixed(2)),
        fontWeight: 700,
        letterSpacingEm: 0.36,
        textAlign: 'center',
        uppercase: true,
        color: '#F5D78E',
        textShadowStyle: 'soft',
      },
      anim: makeAnim('fade', 80),
    }),

    // 8. Imposing main title in Cinzel with metallic gold gradient
    textLy({
      name: 'Título Principal (Ouro)',
      guidedRole: 'headline',
      x: 7,
      y: isWide ? 52 : isTall ? 55.5 : 53.5,
      w: 86,
      h: isWide ? 22 : isTall ? 18 : 20,
      text: 'NOITE DE\nGALA & HONRA',
      style: {
        fontFamily: 'classic',
        fontSizeCqw: Number((isWide ? 7.2 : isSq ? 8.8 : 9.4).toFixed(2)),
        fontWeight: 900,
        lineHeight: 0.90,
        letterSpacingEm: 0.06,
        textAlign: 'center',
        uppercase: true,
        color: '#F5D78E',
        textGradient: ['#FFF4C8', '#F5D78E', '#B8860B'],
        textGradientAngle: 180,
        textShadowStyle: 'deep',
      },
      anim: makeAnim('zoom', 200, 'none', 5, 820),
    }),

    // 9. Ultra-thin horizontal gold divider
    lineLy({
      name: 'Divisor Dourado',
      x: 14,
      y: isWide ? 76 : isTall ? 75.5 : 75.5,
      w: 72,
      h: 0.14,
      color: '#D4AF37',
      opacity: 0.52,
    }),

    // 10. Symmetric 3-column editorial grid: vertical hairlines
    lineLy({
      name: 'Separador Esquerdo',
      x: 34,
      y: isWide ? 79.5 : isTall ? 78.5 : 79,
      w: 0.12,
      h: isWide ? 8 : 6.2,
      color: '#D4AF37',
      opacity: 0.42,
    }),
    lineLy({
      name: 'Separador Direito',
      x: 66,
      y: isWide ? 79.5 : isTall ? 78.5 : 79,
      w: 0.12,
      h: isWide ? 8 : 6.2,
      color: '#D4AF37',
      opacity: 0.42,
    }),

    // 11. Grid Column 1 — Data
    textLy({
      name: 'Grid · Data',
      guidedRole: 'dateTime',
      x: 9,
      y: isWide ? 79 : isTall ? 78 : 78.5,
      w: 24,
      h: 7.5,
      text: '18 OUT\n20H00',
      style: {
        fontFamily: 'oswald',
        fontSizeCqw: Number((2.6 * fScale).toFixed(2)),
        fontWeight: 500,
        lineHeight: 1.05,
        letterSpacingEm: 0.12,
        textAlign: 'center',
        uppercase: true,
        color: '#FFF8E7',
      },
      anim: makeAnim('rise', 260),
    }),

    // 12. Grid Column 2 — Convidado
    textLy({
      name: 'Grid · Convidado',
      x: 35.5,
      y: isWide ? 79 : isTall ? 78 : 78.5,
      w: 29,
      h: 7.5,
      text: 'CONVIDADO\nPR. H. ALMEIDA',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((1.95 * fScale).toFixed(2)),
        fontWeight: 700,
        lineHeight: 1.22,
        letterSpacingEm: 0.14,
        textAlign: 'center',
        uppercase: true,
        color: '#F5D78E',
      },
      anim: makeAnim('rise', 300),
    }),

    // 13. Grid Column 3 — Local
    textLy({
      name: 'Grid · Local',
      guidedRole: 'location',
      x: 67,
      y: isWide ? 79 : isTall ? 78 : 78.5,
      w: 24,
      h: 7.5,
      text: 'SALÃO\nIMPERIAL',
      style: {
        fontFamily: 'oswald',
        fontSizeCqw: Number((2.6 * fScale).toFixed(2)),
        fontWeight: 500,
        lineHeight: 1.05,
        letterSpacingEm: 0.12,
        textAlign: 'center',
        uppercase: true,
        color: '#FFF8E7',
      },
      anim: makeAnim('rise', 340),
    }),

    // 14. Clean luxury editorial footer address
    textLy({
      name: 'Endereço (Rodapé)',
      x: 10,
      y: isWide ? 89.2 : isTall ? 87.2 : 89,
      w: 80,
      h: 3.6,
      opacity: 0.76,
      text: 'AV. PAULISTA, 900  ·  SÃO PAULO  ·  TRAJE ESPORTE FINO',
      style: {
        fontFamily: 'montserrat',
        fontSizeCqw: Number((1.55 * fScale).toFixed(2)),
        fontWeight: 300,
        letterSpacingEm: 0.22,
        textAlign: 'center',
        uppercase: true,
        color: '#FFF8E7',
      },
      anim: makeAnim('fade', 380),
    }),
  ];

  return buildArt('Congresso / Gala Solene', 'solene', format, '#F5D78E', bg, layers);
}

export const STUDIO_TEMPLATES_PRO_FLYERS: StudioTemplateDef[] = [
  {
    id: 'tpl-pro-fogo-impacto',
    name: 'Campanha / Fogo & Impacto',
    description: 'Cinema dramático com rim light de fogo, brasas, gradiente âmbar e foto recortada.',
    category: 'culto',
    accentColor: '#FF5500',
    previewBgCss: 'radial-gradient(circle at 50% 42%, #FF5500 0%, #7A0B0B 38%, #090404 90%)',
    build: buildFogoImpacto,
  },
  {
    id: 'tpl-pro-adoracao-night',
    name: 'Conferência / Adoração Night',
    description: 'Neon profundo com spotlights diagonais, texto vazado, névoa azul e gradiente ciano.',
    category: 'evento',
    accentColor: '#00E5FF',
    previewBgCss: 'radial-gradient(circle at 50% 40%, #00E5FF 0%, #0066FF 32%, #040814 86%)',
    build: buildAdoracaoNight,
  },
  {
    id: 'tpl-pro-gala-solene',
    name: 'Congresso / Gala Solene',
    description: 'Editorial de luxo em ônix e ouro metálico com moldura 1px aberta e bokeh dourado.',
    category: 'solene',
    accentColor: '#F5D78E',
    previewBgCss: 'radial-gradient(circle at 50% 38%, #6d5420 0%, #1C1C22 44%, #0B0B0D 92%)',
    build: buildGalaSolene,
  },
];
