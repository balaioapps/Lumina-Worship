import {
  type StudioAnimEasing,
  type StudioArt,
  type StudioArtCategory,
  type StudioBackground,
  type StudioClipMaskType,
  type StudioEntranceAnim,
  type StudioFontFamily,
  type StudioFormat,
  type StudioLayer,
  type StudioLayerAnim,
  type StudioLayerStyle,
  type StudioLoopAnim,
  type StudioMetalPreset,
  type StudioOverlayEffectId,
  type StudioTextEffect,
  type StudioTextShadowStyle,
} from '../types/studio';
import type { StudioTemplateDef } from './studioTemplatesAgency';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function anim(
  entrance: StudioEntranceAnim = 'fade',
  delayMs = 0,
  loop: StudioLoopAnim = 'none',
  loopSec = 4,
  durMs = 650,
  easing: StudioAnimEasing = 'smooth'
): StudioLayerAnim {
  return {
    entrance,
    entranceDelayMs: delayMs,
    entranceDurationMs: durMs,
    entranceEasing: easing,
    loop,
    loopDurationSec: loopSec,
  };
}

function eliteMeshBg(opts: {
  meshColors: [string, string, string, string];
  patternId?: string;
  patternColor?: string;
  patternOpacity?: number;
  overlayEffect?: StudioOverlayEffectId;
  overlayColor?: string;
  overlayIntensity?: number;
  vignetteStrength?: number;
  scrimOpacity?: number;
}): StudioBackground {
  return {
    kind: 'mesh',
    themeId: 'cmg-cruz-azul-celestial',
    solidColor: opts.meshColors[0],
    gradientColors: [opts.meshColors[0], opts.meshColors[1], opts.meshColors[2]],
    gradientAngle: 140,
    gradientStyle: 'linear',
    gradientAnimated: false,
    meshColors: opts.meshColors,
    patternId: opts.patternId ?? 'none',
    patternColor: opts.patternColor ?? '#ffffff',
    patternOpacity: opts.patternOpacity ?? 0.08,
    patternScale: 1,
    overlayEffect: opts.overlayEffect ?? 'none',
    overlayColor: opts.overlayColor ?? '#ffffff',
    overlayIntensity: opts.overlayIntensity ?? 0.6,
    vignetteStrength: opts.vignetteStrength ?? 0.45,
    scrimOpacity: opts.scrimOpacity ?? 0.15,
    mediaId: null,
    blurPx: 0,
    motionSpeed: 0.8,
    frontEffect: 'none',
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
  weight?: 400 | 500 | 600 | 700 | 800;
  italic?: boolean;
  uppercase?: boolean;
  letterSpacing?: number;
  lineHeight?: number;
  align?: 'left' | 'center' | 'right';
  color?: string;
  textGradient?: [string, string, string?];
  textGlowColor?: string;
  textGlowSize?: number;
  shadow?: StudioTextShadowStyle;
  metal?: StudioMetalPreset;
  effect?: StudioTextEffect;
  effectColor?: string;
  guidedRole?: StudioLayer['guidedRole'];
  entrance?: StudioEntranceAnim;
  delay?: number;
  loop?: StudioLoopAnim;
}): StudioLayer {
  return {
    id: uid('ly'),
    name: opts.name,
    kind: 'text',
    guidedRole: opts.guidedRole,
    x: Number(opts.x.toFixed(1)),
    y: Number(opts.y.toFixed(1)),
    width: Number(opts.w.toFixed(1)),
    height: Number(opts.h.toFixed(1)),
    rotation: 0,
    opacity: 1,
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
      lineHeight: opts.lineHeight ?? 1.1,
      textAlign: opts.align ?? 'center',
      color: opts.color ?? '#ffffff',
      textGradient: opts.textGradient,
      textGlowColor: opts.textGlowColor,
      textGlowSize: opts.textGlowSize,
      textShadow: true,
      textShadowStyle: opts.shadow ?? (opts.textGlowColor ? 'neon' : 'deep'),
      textMetalStyle: opts.metal,
      textEffect: opts.effect,
      textEffectColor: opts.effectColor,
    },
    anim: anim(opts.entrance ?? 'rise', opts.delay ?? 100, opts.loop ?? 'none'),
  };
}

function badgeLayer(opts: {
  name: string;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  font?: StudioFontFamily;
  size: number;
  color?: string;
  bgColor?: string;
  bgOpacity?: number;
  borderColor?: string;
  borderWidth?: number;
  letterSpacing?: number;
  guidedRole?: StudioLayer['guidedRole'];
  delay?: number;
  loop?: StudioLoopAnim;
}): StudioLayer {
  return {
    id: uid('ly'),
    name: opts.name,
    kind: 'badge',
    guidedRole: opts.guidedRole ?? 'badge',
    x: Number(opts.x.toFixed(1)),
    y: Number(opts.y.toFixed(1)),
    width: Number(opts.w.toFixed(1)),
    height: Number(opts.h.toFixed(1)),
    rotation: 0,
    opacity: 1,
    zIndex: 2,
    visible: true,
    locked: false,
    text: opts.text,
    style: {
      fontFamily: opts.font ?? 'mono',
      fontSizeCqw: opts.size,
      fontWeight: 700,
      uppercase: true,
      letterSpacingEm: opts.letterSpacing ?? 0.22,
      textAlign: 'center',
      color: opts.color ?? '#ffffff',
      bgColor: opts.bgColor ?? '#38bdf8',
      bgOpacity: opts.bgOpacity ?? 0.18,
      borderColor: opts.borderColor ?? 'rgba(56, 189, 248, 0.45)',
      borderWidth: opts.borderWidth ?? 1,
      borderRadius: 999,
    },
    anim: anim('fade', opts.delay ?? 0, opts.loop ?? 'none'),
  };
}

function graphicLayer(
  name: string,
  graphicId: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  opacity = 0.5,
  loop: StudioLoopAnim = 'none'
): StudioLayer {
  return {
    id: uid('ly'),
    name,
    kind: 'graphic',
    graphicId,
    x: Number(x.toFixed(1)),
    y: Number(y.toFixed(1)),
    width: Number(w.toFixed(1)),
    height: Number(h.toFixed(1)),
    rotation: 0,
    opacity,
    zIndex: 1,
    visible: true,
    locked: false,
    style: {
      color,
      graphicFillMode: 'solid',
      graphicStrokeWidth: 2.5,
    },
    anim: anim('fade', 0, loop),
  };
}

function tickerLayer(opts: {
  text: string;
  y: number;
  h: number;
  bg: string;
  color: string;
  font?: StudioFontFamily;
  size: number;
}): StudioLayer {
  return {
    id: uid('ly'),
    name: 'Letreiro de Destaque',
    kind: 'ticker',
    guidedRole: 'ticker',
    x: 0,
    y: Number(opts.y.toFixed(1)),
    width: 100,
    height: Number(opts.h.toFixed(1)),
    rotation: 0,
    opacity: 1,
    zIndex: 4,
    visible: true,
    locked: false,
    text: opts.text,
    tickerSpeedSec: 22,
    tickerDirection: 'left',
    style: {
      fontFamily: opts.font ?? 'montserrat',
      fontSizeCqw: opts.size,
      fontWeight: 700,
      uppercase: true,
      letterSpacingEm: 0.18,
      color: opts.color,
      bgColor: opts.bg,
      bgOpacity: 0.95,
      paddingCqw: 0.5,
    },
    anim: anim('fade', 0),
  };
}

function qrLayer(opts: {
  name: string;
  kind: 'pix-qr' | 'instagram-qr';
  x: number;
  y: number;
  sizePct: number;
  accent: string;
  guidedRole?: StudioLayer['guidedRole'];
}): StudioLayer {
  return {
    id: uid('ly'),
    name: opts.name,
    kind: opts.kind,
    guidedRole: opts.guidedRole ?? (opts.kind === 'pix-qr' ? 'pix' : 'instagram'),
    x: Number(opts.x.toFixed(1)),
    y: Number(opts.y.toFixed(1)),
    width: Number(opts.sizePct.toFixed(1)),
    height: Number(opts.sizePct.toFixed(1)),
    rotation: 0,
    opacity: 1,
    zIndex: 3,
    visible: true,
    locked: false,
    pixKey: 'pix@suaigreja.org.br',
    pixMerchantCity: 'SAO PAULO',
    pixMerchantName: 'IGREJA LOCAL',
    instagramHandle: '@suaigreja',
    style: {
      bgColor: '#ffffff',
      bgOpacity: 0.98,
      borderColor: opts.accent,
      borderWidth: 2,
      borderRadius: 18,
      boxShadow: true,
    },
    anim: anim('zoom', 200, 'none'),
  };
}

function baseArt(
  name: string,
  category: StudioArtCategory,
  format: StudioFormat,
  accentColor: string,
  background: StudioBackground,
  layers: StudioLayer[],
  defaultDurationSec = 10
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
    defaultDurationSec,
    transition: 'fade',
    createdAt: now,
    updatedAt: now,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 10 MODELOS DE ELITE — PADRÃO PALCO LED & EDITORIAL SACRO DE LUXO
// Superam qualquer flyer tradicional: profundidade, luz de palco e sofisticação
// ─────────────────────────────────────────────────────────────────────────────

export const STUDIO_TEMPLATES_ELITE: StudioTemplateDef[] = [
  // ───────────────────────────────────────────────────────────────────────────
  // 1. Grande Conferência & Celebração (Stage LED Sapphire & Neon Ciano)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'tpl-elite-conferencia-led',
    name: 'Grande Conferência & Celebração',
    description: 'Padrão internacional de palco LED. Mesh azul safira com neon ciano, cantoneiras HUD e impacto visual absoluto.',
    category: 'culto',
    accentColor: '#38bdf8',
    previewBgCss: 'linear-gradient(135deg, #020617 0%, #0f172a 45%, #0284c7 100%)',
    build: (format) => {
      const is916 = format === '9:16';
      const is169 = format === '16:9';
      const sc = is169 ? 0.68 : is916 ? 1.05 : 1.0;

      return baseArt(
        'Grande Conferência & Celebração',
        'culto',
        format,
        '#38bdf8',
        eliteMeshBg({
          meshColors: ['#020617', '#0c1b33', '#0369a1', '#1e1b4b'],
          patternId: 'pat-grid-fine',
          patternColor: '#38bdf8',
          patternOpacity: 0.12,
          overlayEffect: 'spotlight-duo',
          overlayColor: '#38bdf8',
          overlayIntensity: 0.7,
        }),
        [
          // Cantoneiras HUD de precisão
          graphicLayer(
            'Cantoneiras HUD',
            'frm-cantoneiras-hud',
            is916 ? 5 : is169 ? 4 : 5,
            is916 ? 6 : is169 ? 5 : 6,
            is916 ? 90 : is169 ? 92 : 90,
            is916 ? 84 : is169 ? 88 : 86,
            '#38bdf8',
            0.4
          ),

          // Kicker / Badge
          badgeLayer({
            name: 'Selo Oficial',
            text: 'GRANDE CELEBRAÇÃO · TEMPLO CENTRAL',
            x: is169 ? 28 : 12,
            y: is916 ? 14 : is169 ? 12 : 12,
            w: is169 ? 44 : 76,
            h: is169 ? 6 : 4.5,
            size: 2.5 * sc,
            color: '#bae6fd',
            bgColor: '#0284c7',
            borderColor: 'rgba(56, 189, 248, 0.5)',
          }),

          // Título de Impacto Monumental
          textLayer({
            name: 'Título Principal',
            text: 'AVIVA',
            x: 6,
            y: is916 ? 24 : is169 ? 24 : 22,
            w: 88,
            h: is169 ? 28 : 22,
            font: 'bebas',
            size: (is916 ? 23 : is169 ? 18 : 22) * sc,
            letterSpacing: 0.08,
            color: '#ffffff',
            textGlowColor: '#38bdf8',
            textGlowSize: 28,
            shadow: 'neon',
            guidedRole: 'title',
            delay: 120,
            loop: 'breathe',
          }),

          // Subtítulo
          textLayer({
            name: 'Subtítulo',
            text: 'CONFERÊNCIA ANUAL DE LOUVOR & FOGO',
            x: 10,
            y: is916 ? 48 : is169 ? 52 : 46,
            w: 80,
            h: 6,
            font: 'montserrat',
            size: 3.2 * sc,
            weight: 700,
            letterSpacing: 0.16,
            color: '#7dd3fc',
            guidedRole: 'subtitle',
            delay: 160,
          }),

          // Linhas Duplas
          graphicLayer(
            'Divisor',
            'frm-linhas-duplas',
            is169 ? 25 : 15,
            is916 ? 58 : is169 ? 62 : 56,
            is169 ? 50 : 70,
            is169 ? 3 : 2.5,
            '#38bdf8',
            0.6
          ),

          // Data e Local
          textLayer({
            name: 'Data e Horário',
            text: 'SEXTA A DOMINGO · 19H30',
            x: 10,
            y: is916 ? 64 : is169 ? 68 : 64,
            w: 80,
            h: 7,
            font: 'bebas',
            size: 5.5 * sc,
            letterSpacing: 0.1,
            color: '#ffffff',
            textGlowColor: '#0284c7',
            textGlowSize: 14,
            guidedRole: 'dateTime',
            delay: 200,
          }),

          // Letreiro de Chamada
          tickerLayer({
            text: 'ENTRADA FRANCA · TRAGA SUA FAMÍLIA E AMIGOS · TRANSMISSÃO AO VIVO PELO YOUTUBE',
            y: is916 ? 91 : is169 ? 89 : 91,
            h: is169 ? 9 : 6.5,
            bg: '#0284c7',
            color: '#020617',
            size: 2.6 * sc,
          }),
        ]
      );
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 2. Santa Ceia & Noite de Aliança (Carmesim Nobre & Ouro Imperial)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'tpl-elite-santa-ceia-luxo',
    name: 'Santa Ceia & Noite de Aliança',
    description: 'Elegância sacra de agência internacional. Carmesim veludo com ouro metálico, tipografia Cormorant e atmosfera de reverência.',
    category: 'solene',
    accentColor: '#fbbf24',
    previewBgCss: 'linear-gradient(135deg, #140307 0%, #4a0518 55%, #781528 100%)',
    build: (format) => {
      const is916 = format === '9:16';
      const is169 = format === '16:9';
      const sc = is169 ? 0.68 : is916 ? 1.05 : 1.0;

      return baseArt(
        'Santa Ceia & Noite de Aliança',
        'solene',
        format,
        '#fbbf24',
        eliteMeshBg({
          meshColors: ['#0f0206', '#3b0614', '#5c0b20', '#881337'],
          patternId: 'pat-sacred-rays',
          patternColor: '#fbbf24',
          patternOpacity: 0.1,
          overlayEffect: 'sacred-glory',
          overlayColor: '#fbbf24',
          overlayIntensity: 0.75,
        }),
        [
          // Ícone Sacro Central: Pão & Cálice
          graphicLayer(
            'Cálice da Aliança',
            'chr-pao-calice',
            is169 ? 44 : 40,
            is916 ? 12 : is169 ? 10 : 12,
            is169 ? 12 : 20,
            is169 ? 16 : 14,
            '#fbbf24',
            0.75,
            'breathe'
          ),

          // Kicker Solene
          badgeLayer({
            name: 'Selo Memorial',
            text: 'EM MEMÓRIA DE MIM · 1 CORÍNTIOS 11:24',
            x: is169 ? 28 : 12,
            y: is916 ? 28 : is169 ? 28 : 28,
            w: is169 ? 44 : 76,
            h: is169 ? 6 : 4.5,
            font: 'cormorant',
            size: 2.8 * sc,
            color: '#fef3c7',
            bgColor: '#854d0e',
            bgOpacity: 0.35,
            borderColor: 'rgba(251, 191, 36, 0.45)',
          }),

          // Título Majestoso
          textLayer({
            name: 'Título Principal',
            text: 'SANTA CEIA',
            x: 6,
            y: is916 ? 36 : is169 ? 36 : 35,
            w: 88,
            h: is169 ? 24 : 18,
            font: 'cormorant',
            size: (is916 ? 15 : is169 ? 12 : 14) * sc,
            weight: 700,
            letterSpacing: 0.14,
            color: '#ffffff',
            textGradient: ['#ffffff', '#fde68a', '#f59e0b'],
            textGlowColor: '#fbbf24',
            textGlowSize: 20,
            shadow: 'deep',
            guidedRole: 'title',
            delay: 120,
          }),

          // Subtítulo da Aliança
          textLayer({
            name: 'Subtítulo',
            text: 'Culto Solene de Comunhão e Entrega',
            x: 10,
            y: is916 ? 56 : is169 ? 60 : 55,
            w: 80,
            h: 6,
            font: 'cormorant',
            size: 4.2 * sc,
            weight: 500,
            italic: true,
            color: '#fed7aa',
            guidedRole: 'subtitle',
            delay: 160,
          }),

          // Versículo de Honra
          textLayer({
            name: 'Versículo',
            text: '«Porque todas as vezes que comerdes deste pão e beberdes deste cálice, anunciais a morte do Senhor, até que Ele venha.»',
            x: 12,
            y: is916 ? 66 : is169 ? 68 : 64,
            w: 76,
            h: 12,
            font: 'cormorant',
            size: 2.7 * sc,
            weight: 400,
            italic: true,
            color: '#fde68a',
            guidedRole: 'verse',
            delay: 200,
          }),

          // Rodapé Solene
          textLayer({
            name: 'Data e Horário',
            text: 'DOMINGO · 18H00 · TRAGA TODA A SUA FAMÍLIA',
            x: 10,
            y: is916 ? 84 : is169 ? 84 : 82,
            w: 80,
            h: 6,
            font: 'montserrat',
            size: 2.4 * sc,
            weight: 600,
            letterSpacing: 0.16,
            color: '#fed7aa',
            guidedRole: 'dateTime',
            delay: 240,
          }),
        ]
      );
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 3. Vigília das Chamas & Noite de Clamor (Obsidiana & Brasas Âmbar)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'tpl-elite-vigilia-chamas',
    name: 'Vigília das Chamas & Noite de Clamor',
    description: 'Atmosfera profética e de poder. Fundo obsidiana com brasas quentes, tipografia Archivo Black e luz volumétrica.',
    category: 'culto',
    accentColor: '#f97316',
    previewBgCss: 'linear-gradient(135deg, #0f0502 0%, #3a1205 55%, #9a3412 100%)',
    build: (format) => {
      const is916 = format === '9:16';
      const is169 = format === '16:9';
      const sc = is169 ? 0.68 : is916 ? 1.05 : 1.0;

      return baseArt(
        'Vigília das Chamas & Noite de Clamor',
        'culto',
        format,
        '#f97316',
        eliteMeshBg({
          meshColors: ['#080201', '#260a03', '#4a1506', '#7c2d12'],
          patternId: 'pat-grid-fine',
          patternColor: '#f97316',
          patternOpacity: 0.08,
          overlayEffect: 'embers',
          overlayColor: '#f97316',
          overlayIntensity: 0.8,
        }),
        [
          // Cantoneiras e Borda de Fogo
          graphicLayer(
            'Cantoneiras HUD',
            'frm-cantoneiras-hud',
            is916 ? 5 : is169 ? 4 : 5,
            is916 ? 6 : is169 ? 5 : 6,
            is916 ? 90 : is169 ? 92 : 90,
            is916 ? 84 : is169 ? 88 : 86,
            '#f97316',
            0.4
          ),

          // Kicker
          badgeLayer({
            name: 'Selo Clamor',
            text: 'MADRUGADA NO MONTE · INTERCESSÃO & PODER',
            x: is169 ? 28 : 12,
            y: is916 ? 14 : is169 ? 12 : 12,
            w: is169 ? 44 : 76,
            h: is169 ? 6 : 4.5,
            size: 2.4 * sc,
            color: '#ffedd5',
            bgColor: '#c2410c',
            borderColor: 'rgba(249, 115, 22, 0.5)',
          }),

          // Título de Impacto Brutal
          textLayer({
            name: 'Título Principal',
            text: 'VIGÍLIA',
            x: 6,
            y: is916 ? 24 : is169 ? 24 : 22,
            w: 88,
            h: is169 ? 28 : 22,
            font: 'archivo-black',
            size: (is916 ? 19 : is169 ? 15 : 18) * sc,
            letterSpacing: 0.06,
            color: '#ffffff',
            textGlowColor: '#ea580c',
            textGlowSize: 26,
            shadow: 'deep',
            guidedRole: 'title',
            delay: 120,
          }),

          // Subtítulo
          textLayer({
            name: 'Subtítulo',
            text: 'O FOGO NUNCA SE APAGARÁ SOBRE O ALTAR',
            x: 10,
            y: is916 ? 48 : is169 ? 52 : 46,
            w: 80,
            h: 6,
            font: 'montserrat',
            size: 3.2 * sc,
            weight: 700,
            letterSpacing: 0.16,
            color: '#fdba74',
            guidedRole: 'subtitle',
            delay: 160,
          }),

          // Divisor
          graphicLayer(
            'Linha de Fogo',
            'frm-linhas-duplas',
            is169 ? 25 : 15,
            is916 ? 58 : is169 ? 62 : 56,
            is169 ? 50 : 70,
            is169 ? 3 : 2.5,
            '#f97316',
            0.6
          ),

          // Horário
          textLayer({
            name: 'Horário',
            text: 'SEXTA-FEIRA · DAS 23H ÀS 05H',
            x: 10,
            y: is916 ? 64 : is169 ? 68 : 64,
            w: 80,
            h: 7,
            font: 'bebas',
            size: 5.8 * sc,
            letterSpacing: 0.1,
            color: '#ffffff',
            textGlowColor: '#c2410c',
            textGlowSize: 16,
            guidedRole: 'dateTime',
            delay: 200,
          }),

          // Ticker Inferior
          tickerLayer({
            text: 'LEVE SUA BÍBLIA · VENHA COM EXPECTATIVA DE MILAGRES · ESPAÇO PARA ORAÇÃO INDIVIDUAL',
            y: is916 ? 91 : is169 ? 89 : 91,
            h: is169 ? 9 : 6.5,
            bg: '#ea580c',
            color: '#080201',
            size: 2.6 * sc,
          }),
        ]
      );
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 4. Culto da Palavra & Ensino Bíblico (Feixe Celestial & Cormorant)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'tpl-elite-palavra-ensino',
    name: 'Culto da Palavra & Ensino Bíblico',
    description: 'Estética editorial refinada. Feixe celestial iluminando a página da escritura com tipografia clássica Cormorant.',
    category: 'culto',
    accentColor: '#38bdf8',
    previewBgCss: 'linear-gradient(135deg, #030712 0%, #0f172a 55%, #1e3a8a 100%)',
    build: (format) => {
      const is916 = format === '9:16';
      const is169 = format === '16:9';
      const sc = is169 ? 0.68 : is916 ? 1.05 : 1.0;

      return baseArt(
        'Culto da Palavra & Ensino Bíblico',
        'culto',
        format,
        '#38bdf8',
        eliteMeshBg({
          meshColors: ['#020617', '#0f172a', '#1e293b', '#1e3a8a'],
          patternId: 'pat-dots-fine',
          patternColor: '#38bdf8',
          patternOpacity: 0.08,
          overlayEffect: 'top-rays',
          overlayColor: '#38bdf8',
          overlayIntensity: 0.7,
        }),
        [
          // Selo Superior
          badgeLayer({
            name: 'Selo Escola da Fé',
            text: 'SÉRIE DE ESTUDOS BÍBLICOS · CAPÍTULO POR CAPÍTULO',
            x: is169 ? 25 : 10,
            y: is916 ? 14 : is169 ? 12 : 12,
            w: is169 ? 50 : 80,
            h: is169 ? 6 : 4.5,
            size: 2.4 * sc,
            color: '#bae6fd',
            bgColor: '#1d4ed8',
            borderColor: 'rgba(56, 189, 248, 0.4)',
          }),

          // Título Editorial
          textLayer({
            name: 'Título Principal',
            text: 'A PALAVRA',
            x: 6,
            y: is916 ? 26 : is169 ? 26 : 24,
            w: 88,
            h: is169 ? 24 : 18,
            font: 'cormorant',
            size: (is916 ? 16 : is169 ? 13 : 15) * sc,
            weight: 700,
            letterSpacing: 0.16,
            color: '#ffffff',
            textGlowColor: '#38bdf8',
            textGlowSize: 18,
            guidedRole: 'title',
            delay: 120,
          }),

          // Subtítulo
          textLayer({
            name: 'Tema da Mensagem',
            text: 'Fundamentos Inabaláveis Para os Dias Atuais',
            x: 10,
            y: is916 ? 48 : is169 ? 52 : 46,
            w: 80,
            h: 6,
            font: 'cormorant',
            size: 4.4 * sc,
            weight: 500,
            italic: true,
            color: '#93c5fd',
            guidedRole: 'subtitle',
            delay: 160,
          }),

          // Citação Bíblica
          textLayer({
            name: 'Texto Base',
            text: '«Lâmpada para os meus pés é tua palavra, e luz para o meu caminho.» · Salmos 119:105',
            x: 12,
            y: is916 ? 60 : is169 ? 64 : 58,
            w: 76,
            h: 10,
            font: 'cormorant',
            size: 3.0 * sc,
            weight: 400,
            italic: true,
            color: '#e2e8f0',
            guidedRole: 'verse',
            delay: 200,
          }),

          // Horário
          textLayer({
            name: 'Data e Horário',
            text: 'QUARTA-FEIRA · 20H00 · CULTO DE DOUTRINA',
            x: 10,
            y: is916 ? 78 : is169 ? 80 : 76,
            w: 80,
            h: 6,
            font: 'montserrat',
            size: 2.6 * sc,
            weight: 600,
            letterSpacing: 0.14,
            color: '#7dd3fc',
            guidedRole: 'dateTime',
            delay: 240,
          }),
        ]
      );
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 5. Oferta & Dízimos de Excelência (Esmeralda Nobre & HUD de Precisão)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'tpl-elite-pix-excelencia',
    name: 'Oferta & Dízimos de Excelência',
    description: 'Design de alto nível para momento de contribuição. Esmeralda nobre, cantoneiras HUD e QR Code com contraste impecável.',
    category: 'pix',
    accentColor: '#34d399',
    previewBgCss: 'linear-gradient(135deg, #021a12 0%, #064e3b 55%, #047857 100%)',
    build: (format) => {
      const is916 = format === '9:16';
      const is169 = format === '16:9';
      const sc = is169 ? 0.68 : is916 ? 1.05 : 1.0;

      return baseArt(
        'Oferta & Dízimos de Excelência',
        'pix',
        format,
        '#34d399',
        eliteMeshBg({
          meshColors: ['#02120d', '#064e3b', '#065f46', '#022c22'],
          patternId: 'pat-grid-fine',
          patternColor: '#34d399',
          patternOpacity: 0.1,
          overlayEffect: 'gold-dust',
          overlayColor: '#34d399',
          overlayIntensity: 0.6,
        }),
        [
          // Cantoneiras HUD
          graphicLayer(
            'Cantoneiras HUD',
            'frm-cantoneiras-hud',
            is916 ? 5 : is169 ? 4 : 5,
            is916 ? 6 : is169 ? 5 : 6,
            is916 ? 90 : is169 ? 92 : 90,
            is916 ? 84 : is169 ? 88 : 86,
            '#34d399',
            0.4
          ),

          // Kicker
          badgeLayer({
            name: 'Selo Gratidão',
            text: 'DÍZIMOS & OFERTAS · ADORAÇÃO COM GENEROSIDADE',
            x: is169 ? 28 : 12,
            y: is916 ? 12 : is169 ? 10 : 10,
            w: is169 ? 44 : 76,
            h: is169 ? 6 : 4.5,
            size: 2.3 * sc,
            color: '#a7f3d0',
            bgColor: '#065f46',
            borderColor: 'rgba(52, 211, 153, 0.45)',
          }),

          // Título
          textLayer({
            name: 'Título Principal',
            text: 'CONTRIBUA COM ALEGRIA',
            x: 6,
            y: is916 ? 22 : is169 ? 20 : 19,
            w: 88,
            h: is169 ? 18 : 14,
            font: 'bebas',
            size: (is916 ? 11 : is169 ? 9 : 10) * sc,
            letterSpacing: 0.08,
            color: '#ffffff',
            textGlowColor: '#34d399',
            textGlowSize: 20,
            guidedRole: 'title',
            delay: 120,
          }),

          // QR Code Central
          qrLayer({
            name: 'QR Code PIX',
            kind: 'pix-qr',
            x: is169 ? 41 : 33,
            y: is916 ? 38 : is169 ? 36 : 35,
            sizePct: is169 ? 18 : 34,
            accent: '#059669',
            guidedRole: 'pix',
          }),

          // Chave PIX
          textLayer({
            name: 'Chave PIX',
            text: 'CHAVE PIX: pix@suaigreja.org.br',
            x: 10,
            y: is916 ? 74 : is169 ? 68 : 72,
            w: 80,
            h: 6,
            font: 'mono',
            size: 3.2 * sc,
            weight: 700,
            letterSpacing: 0.08,
            color: '#a7f3d0',
            delay: 180,
          }),

          // Versículo de Fé
          textLayer({
            name: 'Versículo',
            text: '«Deus ama quem dá com alegria.» · 2 Coríntios 9:7',
            x: 12,
            y: is916 ? 84 : is169 ? 80 : 81,
            w: 76,
            h: 6,
            font: 'cormorant',
            size: 2.8 * sc,
            italic: true,
            color: '#6ee7b7',
            guidedRole: 'verse',
            delay: 220,
          }),
        ]
      );
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 6. Congresso da Juventude / Arena (Ultravioleta & Neon)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'tpl-elite-jovens-arena',
    name: 'Congresso da Juventude / Arena',
    description: 'Energia máxima para jovens. Mesh ultravioleta vibrante com auroras e tipografia moderna de grande impacto.',
    category: 'culto',
    accentColor: '#c084fc',
    previewBgCss: 'linear-gradient(135deg, #090214 0%, #2e1065 55%, #7e22ce 100%)',
    build: (format) => {
      const is916 = format === '9:16';
      const is169 = format === '16:9';
      const sc = is169 ? 0.68 : is916 ? 1.05 : 1.0;

      return baseArt(
        'Congresso da Juventude / Arena',
        'culto',
        format,
        '#c084fc',
        eliteMeshBg({
          meshColors: ['#090214', '#2e1065', '#581c87', '#3b0764'],
          patternId: 'pat-grid-fine',
          patternColor: '#c084fc',
          patternOpacity: 0.12,
          overlayEffect: 'aurora-veil',
          overlayColor: '#c084fc',
          overlayIntensity: 0.75,
        }),
        [
          graphicLayer(
            'Quadro Neon',
            'frm-neon-glow',
            is916 ? 6 : is169 ? 6 : 6,
            is916 ? 8 : is169 ? 6 : 7,
            is916 ? 88 : is169 ? 88 : 88,
            is916 ? 80 : is169 ? 84 : 82,
            '#c084fc',
            0.4
          ),

          badgeLayer({
            name: 'Selo Youth',
            text: 'YOUTH MOVEMENT · TEMPO DE DESPERTAR',
            x: is169 ? 28 : 12,
            y: is916 ? 16 : is169 ? 14 : 14,
            w: is169 ? 44 : 76,
            h: is169 ? 6 : 4.5,
            size: 2.4 * sc,
            color: '#f3e8ff',
            bgColor: '#7e22ce',
            borderColor: 'rgba(192, 132, 252, 0.5)',
          }),

          textLayer({
            name: 'Título Principal',
            text: 'IMPARÁVEL',
            x: 6,
            y: is916 ? 26 : is169 ? 26 : 24,
            w: 88,
            h: is169 ? 26 : 20,
            font: 'bebas',
            size: (is916 ? 20 : is169 ? 16 : 19) * sc,
            letterSpacing: 0.1,
            color: '#ffffff',
            textGlowColor: '#c084fc',
            textGlowSize: 26,
            shadow: 'neon',
            guidedRole: 'title',
            delay: 120,
            loop: 'breathe',
          }),

          textLayer({
            name: 'Subtítulo',
            text: 'UMA GERAÇÃO QUE CARREGA A PRESENÇA',
            x: 10,
            y: is916 ? 50 : is169 ? 54 : 48,
            w: 80,
            h: 6,
            font: 'montserrat',
            size: 3.2 * sc,
            weight: 700,
            letterSpacing: 0.16,
            color: '#d8b4fe',
            guidedRole: 'subtitle',
            delay: 160,
          }),

          textLayer({
            name: 'Data e Local',
            text: 'SÁBADO · 19H30 · ARENA JOVEM',
            x: 10,
            y: is916 ? 66 : is169 ? 70 : 66,
            w: 80,
            h: 7,
            font: 'bebas',
            size: 5.6 * sc,
            letterSpacing: 0.1,
            color: '#ffffff',
            textGlowColor: '#9333ea',
            textGlowSize: 16,
            guidedRole: 'dateTime',
            delay: 200,
          }),

          tickerLayer({
            text: 'LOUVOR AO VIVO · PALAVRA · PRAÇA DE ALIMENTAÇÃO · NÃO FIQUE DE FORA',
            y: is916 ? 91 : is169 ? 89 : 91,
            h: is169 ? 9 : 6.5,
            bg: '#7e22ce',
            color: '#090214',
            size: 2.6 * sc,
          }),
        ]
      );
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 7. Aviso de Telão / Broadcast Oficial (Safira Escuro & Estúdio Broadcast)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'tpl-elite-aviso-broadcast',
    name: 'Aviso de Telão / Broadcast Oficial',
    description: 'Design de transmissão internacional. Sem caixas cinzas pesadas, tipografia monumental limpa e tarja de horário de precisão.',
    category: 'aviso',
    accentColor: '#60a5fa',
    previewBgCss: 'linear-gradient(135deg, #020617 0%, #0f172a 55%, #1d4ed8 100%)',
    build: (format) => {
      const is916 = format === '9:16';
      const is169 = format === '16:9';
      const sc = is169 ? 0.68 : is916 ? 1.05 : 1.0;

      return baseArt(
        'Aviso de Telão / Broadcast Oficial',
        'aviso',
        format,
        '#60a5fa',
        eliteMeshBg({
          meshColors: ['#020617', '#0f172a', '#172554', '#1e3a8a'],
          patternId: 'pat-grid-fine',
          patternColor: '#60a5fa',
          patternOpacity: 0.08,
          overlayEffect: 'spotlight-duo',
          overlayColor: '#60a5fa',
          overlayIntensity: 0.65,
        }),
        [
          // Cantoneiras de Transmissão
          graphicLayer(
            'Visor de Câmera',
            'frm-camera-rec',
            is916 ? 5 : is169 ? 4 : 5,
            is916 ? 6 : is169 ? 5 : 6,
            is916 ? 90 : is169 ? 92 : 90,
            is916 ? 84 : is169 ? 88 : 86,
            '#60a5fa',
            0.35
          ),

          // Badge Broadcast
          badgeLayer({
            name: 'Selo Comunicação',
            text: 'COMUNICADO OFICIAL · CANAL DA IGREJA',
            x: is169 ? 28 : 12,
            y: is916 ? 14 : is169 ? 12 : 12,
            w: is169 ? 44 : 76,
            h: is169 ? 6 : 4.5,
            size: 2.4 * sc,
            color: '#dbeafe',
            bgColor: '#1d4ed8',
            borderColor: 'rgba(96, 165, 250, 0.45)',
          }),

          // Título Limpo
          textLayer({
            name: 'Manchete do Aviso',
            text: 'BATISMO NAS ÁGUAS',
            x: 6,
            y: is916 ? 26 : is169 ? 26 : 24,
            w: 88,
            h: is169 ? 22 : 16,
            font: 'bebas',
            size: (is916 ? 14 : is169 ? 11 : 13) * sc,
            letterSpacing: 0.08,
            color: '#ffffff',
            textGlowColor: '#60a5fa',
            textGlowSize: 20,
            guidedRole: 'title',
            delay: 120,
          }),

          // Corpo do Comunicado
          textLayer({
            name: 'Detalhes do Aviso',
            text: 'Inscrições abertas na secretaria pastoral até quinta-feira. Aula preparatória no próximo sábado às 15h.',
            x: 10,
            y: is916 ? 48 : is169 ? 52 : 46,
            w: 80,
            h: 12,
            font: 'montserrat',
            size: 3.4 * sc,
            weight: 500,
            lineHeight: 1.35,
            color: '#cbd5e1',
            guidedRole: 'body',
            delay: 160,
          }),

          // Data e Local
          textLayer({
            name: 'Data e Local',
            text: 'DOMINGO · 10H00 · PRAIA CENTRAL / TEMPLO',
            x: 10,
            y: is916 ? 68 : is169 ? 72 : 68,
            w: 80,
            h: 6,
            font: 'bebas',
            size: 5.2 * sc,
            letterSpacing: 0.1,
            color: '#93c5fd',
            guidedRole: 'dateTime',
            delay: 200,
          }),

          // Ticker
          tickerLayer({
            text: 'DÚVIDAS OU INFORMAÇÕES: PROCURE A EQUIPE DE DIACONATO AO FINAL DO CULTO',
            y: is916 ? 91 : is169 ? 89 : 91,
            h: is169 ? 9 : 6.5,
            bg: '#1d4ed8',
            color: '#ffffff',
            size: 2.5 * sc,
          }),
        ]
      );
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 8. Batismo nas Águas & Vida Nova (Ecos Celestiais & Luz Pura)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'tpl-elite-batismo-celestial',
    name: 'Batismo nas Águas & Vida Nova',
    description: 'Atmosfera etérea e pura. Azul celestial suave, feixe de luz vertical e tipografia clássica solene.',
    category: 'solene',
    accentColor: '#38bdf8',
    previewBgCss: 'linear-gradient(135deg, #020c1b 0%, #0c4a6e 55%, #0284c7 100%)',
    build: (format) => {
      const is916 = format === '9:16';
      const is169 = format === '16:9';
      const sc = is169 ? 0.68 : is916 ? 1.05 : 1.0;

      return baseArt(
        'Batismo nas Águas & Vida Nova',
        'solene',
        format,
        '#38bdf8',
        eliteMeshBg({
          meshColors: ['#020b18', '#075985', '#0284c7', '#0369a1'],
          patternId: 'pat-sacred-rays',
          patternColor: '#38bdf8',
          patternOpacity: 0.1,
          overlayEffect: 'top-rays',
          overlayColor: '#38bdf8',
          overlayIntensity: 0.75,
        }),
        [
          graphicLayer(
            'Águas do Batismo',
            'chr-aguas-batismo',
            is169 ? 42 : 36,
            is916 ? 12 : is169 ? 10 : 12,
            is169 ? 16 : 28,
            is169 ? 16 : 14,
            '#38bdf8',
            0.7,
            'float'
          ),

          badgeLayer({
            name: 'Selo Novo Nascimento',
            text: 'SEPULTADOS COM CRISTO · RESSUSCITADOS PARA UMA NOVA VIDA',
            x: is169 ? 25 : 10,
            y: is916 ? 28 : is169 ? 28 : 28,
            w: is169 ? 50 : 80,
            h: is169 ? 6 : 4.5,
            size: 2.3 * sc,
            color: '#e0f2fe',
            bgColor: '#0284c7',
            borderColor: 'rgba(56, 189, 248, 0.45)',
          }),

          textLayer({
            name: 'Título Principal',
            text: 'BATISMO',
            x: 6,
            y: is916 ? 36 : is169 ? 36 : 35,
            w: 88,
            h: is169 ? 24 : 18,
            font: 'cormorant',
            size: (is916 ? 17 : is169 ? 14 : 16) * sc,
            weight: 700,
            letterSpacing: 0.14,
            color: '#ffffff',
            textGlowColor: '#38bdf8',
            textGlowSize: 22,
            guidedRole: 'title',
            delay: 120,
          }),

          textLayer({
            name: 'Subtítulo',
            text: 'A Celebração Pública da Sua Fé',
            x: 10,
            y: is916 ? 56 : is169 ? 60 : 55,
            w: 80,
            h: 6,
            font: 'cormorant',
            size: 4.4 * sc,
            weight: 500,
            italic: true,
            color: '#bae6fd',
            guidedRole: 'subtitle',
            delay: 160,
          }),

          textLayer({
            name: 'Versículo',
            text: '«Portanto ide, fazei discípulos de todas as nações, batizando-os em nome do Pai, e do Filho, e do Espírito Santo.» · Mateus 28:19',
            x: 12,
            y: is916 ? 66 : is169 ? 68 : 64,
            w: 76,
            h: 12,
            font: 'cormorant',
            size: 2.8 * sc,
            weight: 400,
            italic: true,
            color: '#e0f2fe',
            guidedRole: 'verse',
            delay: 200,
          }),

          textLayer({
            name: 'Data e Horário',
            text: 'DOMINGO · 09H00 · INSCREVA-SE COM SUA LIDERANÇA',
            x: 10,
            y: is916 ? 84 : is169 ? 84 : 82,
            w: 80,
            h: 6,
            font: 'montserrat',
            size: 2.5 * sc,
            weight: 600,
            letterSpacing: 0.14,
            color: '#7dd3fc',
            guidedRole: 'dateTime',
            delay: 240,
          }),
        ]
      );
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 9. Conexão Digital / Siga a Igreja (Violeta Conexão & QR Glow)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'tpl-elite-instagram-conexao',
    name: 'Conexão Digital / Siga a Igreja',
    description: 'Integração digital ultramoderna. Violeta conexão, QR Code de alto contraste iluminado e identificação clara de redes sociais.',
    category: 'social',
    accentColor: '#c084fc',
    previewBgCss: 'linear-gradient(135deg, #090214 0%, #2e1065 55%, #6b21a8 100%)',
    build: (format) => {
      const is916 = format === '9:16';
      const is169 = format === '16:9';
      const sc = is169 ? 0.68 : is916 ? 1.05 : 1.0;

      return baseArt(
        'Conexão Digital / Siga a Igreja',
        'social',
        format,
        '#c084fc',
        eliteMeshBg({
          meshColors: ['#090214', '#2e1065', '#581c87', '#1e1b4b'],
          patternId: 'pat-grid-fine',
          patternColor: '#c084fc',
          patternOpacity: 0.1,
          overlayEffect: 'center-halo',
          overlayColor: '#c084fc',
          overlayIntensity: 0.7,
        }),
        [
          badgeLayer({
            name: 'Selo Redes Sociais',
            text: 'FIQUE POR DENTRO DE TUDO · CANAIS OFICIAIS',
            x: is169 ? 28 : 12,
            y: is916 ? 12 : is169 ? 10 : 10,
            w: is169 ? 44 : 76,
            h: is169 ? 6 : 4.5,
            size: 2.3 * sc,
            color: '#f3e8ff',
            bgColor: '#6b21a8',
            borderColor: 'rgba(192, 132, 252, 0.45)',
          }),

          textLayer({
            name: 'Título Principal',
            text: 'SIGA NOSSA IGREJA',
            x: 6,
            y: is916 ? 22 : is169 ? 20 : 19,
            w: 88,
            h: is169 ? 18 : 14,
            font: 'bebas',
            size: (is916 ? 12 : is169 ? 10 : 11) * sc,
            letterSpacing: 0.08,
            color: '#ffffff',
            textGlowColor: '#c084fc',
            textGlowSize: 22,
            guidedRole: 'title',
            delay: 120,
          }),

          qrLayer({
            name: 'QR Code Instagram',
            kind: 'instagram-qr',
            x: is169 ? 41 : 33,
            y: is916 ? 38 : is169 ? 36 : 35,
            sizePct: is169 ? 18 : 34,
            accent: '#9333ea',
            guidedRole: 'instagram',
          }),

          textLayer({
            name: 'Handle do Instagram',
            text: '@suaigreja',
            x: 10,
            y: is916 ? 74 : is169 ? 68 : 72,
            w: 80,
            h: 6,
            font: 'montserrat',
            size: 4.8 * sc,
            weight: 700,
            letterSpacing: 0.06,
            color: '#f3e8ff',
            delay: 180,
          }),

          textLayer({
            name: 'Descrição',
            text: 'Fotos dos cultos, devocionais diários, avisos e transmissões ao vivo.',
            x: 12,
            y: is916 ? 83 : is169 ? 80 : 81,
            w: 76,
            h: 6,
            font: 'montserrat',
            size: 2.6 * sc,
            weight: 500,
            color: '#d8b4fe',
            delay: 220,
          }),
        ]
      );
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 10. Versículo & Promessa Monumental (Serif de Galeria de Arte Contemporânea)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'tpl-elite-versiculo-monumental',
    name: 'Versículo & Promessa Monumental',
    description: 'Estética de galeria contemporânea. Tipografia monumental, aspas clássicas translúcidas e iluminação poética celestial.',
    category: 'solene',
    accentColor: '#38bdf8',
    previewBgCss: 'linear-gradient(135deg, #020617 0%, #0c4a6e 55%, #0369a1 100%)',
    build: (format) => {
      const is916 = format === '9:16';
      const is169 = format === '16:9';
      const sc = is169 ? 0.68 : is916 ? 1.05 : 1.0;

      return baseArt(
        'Versículo & Promessa Monumental',
        'solene',
        format,
        '#38bdf8',
        eliteMeshBg({
          meshColors: ['#020617', '#082f49', '#0369a1', '#0f172a'],
          patternId: 'pat-sacred-rays',
          patternColor: '#38bdf8',
          patternOpacity: 0.09,
          overlayEffect: 'aurora-veil',
          overlayColor: '#38bdf8',
          overlayIntensity: 0.7,
        }),
        [
          // Aspas Monumentais Translúcidas de Fundo
          textLayer({
            name: 'Aspas Decorativas',
            text: '“',
            x: 10,
            y: is916 ? 14 : is169 ? 10 : 12,
            w: 80,
            h: 18,
            font: 'cormorant',
            size: (is916 ? 28 : is169 ? 22 : 25) * sc,
            color: 'rgba(56, 189, 248, 0.22)',
            delay: 0,
          }),

          // Kicker
          badgeLayer({
            name: 'Selo Promessa',
            text: 'A PROMESSA DO SENHOR PARA O SEU CORAÇÃO',
            x: is169 ? 25 : 10,
            y: is916 ? 24 : is169 ? 22 : 22,
            w: is169 ? 50 : 80,
            h: is169 ? 6 : 4.5,
            size: 2.3 * sc,
            color: '#bae6fd',
            bgColor: '#0369a1',
            borderColor: 'rgba(56, 189, 248, 0.45)',
          }),

          // Texto Monumental do Versículo
          textLayer({
            name: 'Texto do Versículo',
            text: 'O Senhor te abençoe e te guarde; o Senhor faça resplandecer o seu rosto sobre ti e tenha misericórdia de ti.',
            x: 8,
            y: is916 ? 34 : is169 ? 34 : 32,
            w: 84,
            h: is169 ? 28 : 26,
            font: 'cormorant',
            size: (is916 ? 7.2 : is169 ? 5.8 : 6.6) * sc,
            weight: 600,
            lineHeight: 1.25,
            color: '#ffffff',
            textGlowColor: '#38bdf8',
            textGlowSize: 18,
            guidedRole: 'verse',
            delay: 120,
          }),

          // Linhas Duplas Divisórias
          graphicLayer(
            'Divisor',
            'frm-linhas-duplas',
            is169 ? 30 : 20,
            is916 ? 66 : is169 ? 66 : 64,
            is169 ? 40 : 60,
            is169 ? 3 : 2.5,
            '#38bdf8',
            0.5
          ),

          // Referência Bíblica
          textLayer({
            name: 'Referência',
            text: 'NÚMEROS 6:24-25',
            x: 10,
            y: is916 ? 72 : is169 ? 72 : 70,
            w: 80,
            h: 7,
            font: 'bebas',
            size: 5.6 * sc,
            letterSpacing: 0.16,
            color: '#7dd3fc',
            delay: 180,
          }),

          // Assinatura
          textLayer({
            name: 'Assinatura',
            text: 'GUARDE ESTA PALAVRA HOJE',
            x: 10,
            y: is916 ? 84 : is169 ? 84 : 82,
            w: 80,
            h: 5,
            font: 'montserrat',
            size: 2.3 * sc,
            weight: 600,
            letterSpacing: 0.18,
            color: '#94a3b8',
            delay: 220,
          }),
        ]
      );
    },
  },
];
