import {
  type StudioArt,
  type StudioArtCategory,
  type StudioBackground,
  type StudioFontFamily,
  type StudioFormat,
  type StudioLayer,
  type StudioLayerAnim,
  type StudioLayerStyle,
} from '../types/studio';

export interface StudioTemplateDef {
  id: string;
  name: string;
  description: string;
  category: StudioArtCategory;
  accentColor: string;
  previewBgCss: string;
  build: (format: StudioFormat) => StudioArt;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function makeAnim(
  entrance: StudioLayerAnim['entrance'] = 'fade',
  delay = 0,
  loop: StudioLayerAnim['loop'] = 'none',
  loopDurationSec = 4.5,
  entranceDurationMs = 600
): StudioLayerAnim {
  return {
    entrance,
    entranceDelayMs: delay,
    entranceDurationMs,
    loop,
    loopDurationSec,
  };
}

function photoBg(
  mediaId: string,
  scrimOpacity = 0.45,
  solidFallback = '#070b14',
  vignetteStrength = 0.4
): StudioBackground {
  return {
    kind: 'media',
    themeId: 'cmg-cruz-azul-celestial',
    solidColor: solidFallback,
    gradientColors: [solidFallback, '#101d36', '#1e293b'],
    gradientAngle: 135,
    gradientStyle: 'linear',
    gradientAnimated: false,
    mediaId,
    mediaKind: 'image',
    mediaFit: 'cover',
    scrimOpacity,
    blurPx: 0,
    motionSpeed: 0.8,
    vignetteStrength,
    patternId: 'none',
    frontEffect: 'none',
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
    id: makeId('art'),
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
  shadow?: StudioLayerStyle['textShadowStyle'];
  guidedRole?: StudioLayer['guidedRole'];
  delay?: number;
}): StudioLayer {
  return {
    id: makeId('ly'),
    name: opts.name,
    kind: 'text',
    guidedRole: opts.guidedRole,
    x: opts.x,
    y: opts.y,
    width: opts.w,
    height: opts.h,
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
      textShadow: true,
      textShadowStyle: opts.shadow ?? 'deep',
    },
    anim: makeAnim('rise', opts.delay ?? 100, 'none'),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4 MODELOS PROFISSIONAIS PADRÃO DE AGÊNCIA (Elevation / Hillsong / Bethel)
// Limpos, legíveis, sem sobreposição, com respiro e harmonia de proporções
// ─────────────────────────────────────────────────────────────────────────────

export const STUDIO_TEMPLATES_AGENCY: StudioTemplateDef[] = [
  // ───────────────────────────────────────────────────────────────────────────
  // 1. Conferência & Celebração (Modern High-Impact Agency)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'agency-conferencia-celebracao',
    name: 'Conferência & Grande Celebração',
    description: 'Design moderno de alto impacto para congressos e cultos especiais. Tipografia firme e contraste límpido.',
    category: 'culto',
    accentColor: '#60a5fa',
    previewBgCss: 'linear-gradient(145deg, #050b18 0%, #0d2552 55%, #1d4ed8 100%)',
    build: (format) => {
      const is916 = format === '9:16';
      const is45 = format === '4:5';
      const is11 = format === '1:1';
      const sc = is916 ? 1.45 : is45 ? 1.25 : is11 ? 1.08 : 0.72;

      const titleY = is916 ? 34 : is45 ? 30 : is11 ? 28 : 26;
      const titleH = is916 ? 24 : is45 ? 26 : is11 ? 26 : 30;

      return baseArt(
        'Conferência & Grande Celebração',
        'culto',
        format,
        '#60a5fa',
        photoBg('asset:photo-adoracao-palco', 0.52, '#040914', 0.48),
        [
          // Kicker superior
          textLayer({
            name: 'Kicker do Evento',
            text: 'IGREJA DA CIDADE APRESENTA',
            x: 8,
            y: is916 ? 20 : is45 ? 16 : is11 ? 14 : 12,
            w: 84,
            h: 4.5,
            font: 'montserrat',
            size: 1.5 * sc,
            weight: 600,
            uppercase: true,
            letterSpacing: 0.22,
            color: '#93c5fd',
            guidedRole: 'badge',
            delay: 40,
          }),

          // Título principal de grande impacto (sem quebra feia, sem overlap)
          textLayer({
            name: 'Título Principal',
            text: 'CONFERÊNCIA DE AVIVAMENTO',
            x: 5,
            y: titleY,
            w: 90,
            h: titleH,
            font: 'bebas',
            size: 7.2 * sc,
            weight: 700,
            letterSpacing: 0.04,
            lineHeight: 0.96,
            color: '#ffffff',
            guidedRole: 'headline',
            delay: 100,
          }),

          // Lema / Subtítulo
          textLayer({
            name: 'Lema / Tema',
            text: 'UMA GERAÇÃO MARCADA PELA PRESENÇA',
            x: 10,
            y: titleY + titleH + 1,
            w: 80,
            h: 6,
            font: 'montserrat',
            size: 1.85 * sc,
            weight: 500,
            letterSpacing: 0.12,
            color: '#e2e8f0',
            guidedRole: 'subtitle',
            delay: 160,
          }),

          // Data & Horário
          textLayer({
            name: 'Data e Horário',
            text: '24 A 26 DE OUTUBRO · 19H30',
            x: 8,
            y: is916 ? 74 : is45 ? 72 : is11 ? 72 : 70,
            w: 84,
            h: 6,
            font: 'montserrat',
            size: 2.4 * sc,
            weight: 700,
            letterSpacing: 0.08,
            color: '#60a5fa',
            guidedRole: 'dateTime',
            delay: 220,
          }),

          // Local / Entrada
          textLayer({
            name: 'Endereço e Informações',
            text: 'TEMPLO PRINCIPAL · ENTRADA FRANCA',
            x: 10,
            y: is916 ? 82 : is45 ? 80 : is11 ? 80 : 79,
            w: 80,
            h: 4.5,
            font: 'montserrat',
            size: 1.55 * sc,
            weight: 500,
            letterSpacing: 0.14,
            color: '#94a3b8',
            guidedRole: 'location',
            delay: 260,
          }),
        ]
      );
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 2. Santa Ceia & Culto de Aliança (Solene Sacral Elegance)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'agency-santa-ceia-solene',
    name: 'Santa Ceia & Culto de Aliança',
    description: 'Estética solene, calorosa e reverente. Tipografia serifada clássica com detalhes em ouro contido.',
    category: 'culto',
    accentColor: '#f59e0b',
    previewBgCss: 'linear-gradient(145deg, #160408 0%, #4a0d1e 55%, #7f1d35 100%)',
    build: (format) => {
      const is916 = format === '9:16';
      const is45 = format === '4:5';
      const is11 = format === '1:1';
      const sc = is916 ? 1.45 : is45 ? 1.25 : is11 ? 1.08 : 0.72;

      const titleY = is916 ? 32 : is45 ? 28 : is11 ? 26 : 24;

      return baseArt(
        'Santa Ceia & Culto de Aliança',
        'culto',
        format,
        '#f59e0b',
        photoBg('asset:photo-santa-ceia-pao-vinho', 0.54, '#120306', 0.52),
        [
          // Kicker solene
          textLayer({
            name: 'Kicker Sacro',
            text: 'MEMORIAL DA ALIANÇA',
            x: 8,
            y: is916 ? 18 : is45 ? 14 : is11 ? 12 : 10,
            w: 84,
            h: 4,
            font: 'montserrat',
            size: 1.45 * sc,
            weight: 600,
            uppercase: true,
            letterSpacing: 0.24,
            color: '#fde68a',
            guidedRole: 'badge',
            delay: 40,
          }),

          // Título principal em serifada nobre
          textLayer({
            name: 'Título Principal',
            text: 'SANTA CEIA DO SENHOR',
            x: 6,
            y: titleY,
            w: 88,
            h: is916 ? 22 : is45 ? 24 : is11 ? 24 : 28,
            font: 'cormorant',
            size: 6.8 * sc,
            weight: 700,
            letterSpacing: 0.02,
            lineHeight: 1.02,
            color: '#ffffff',
            guidedRole: 'headline',
            delay: 100,
          }),

          // Versículo bíblico
          textLayer({
            name: 'Versículo Bíblico',
            text: '“Fazei isto em memória de mim.” · 1 Coríntios 11:24',
            x: 8,
            y: is916 ? 56 : is45 ? 54 : is11 ? 52 : 54,
            w: 84,
            h: 5.5,
            font: 'serif',
            italic: true,
            size: 1.85 * sc,
            weight: 400,
            color: '#fef3c7',
            guidedRole: 'verse',
            delay: 160,
          }),

          // Horários dos cultos
          textLayer({
            name: 'Horários do Domingo',
            text: 'DOMINGO · 10H00 E 18H00',
            x: 8,
            y: is916 ? 74 : is45 ? 72 : is11 ? 72 : 71,
            w: 84,
            h: 5.5,
            font: 'montserrat',
            size: 2.2 * sc,
            weight: 700,
            letterSpacing: 0.1,
            color: '#fbbf24',
            guidedRole: 'dateTime',
            delay: 220,
          }),

          // Informações de acolhimento
          textLayer({
            name: 'Comunhão da Família',
            text: 'CELEBRAÇÃO PRESENCIAL COM TODA A FAMÍLIA',
            x: 10,
            y: is916 ? 81 : is45 ? 79 : is11 ? 79 : 78,
            w: 80,
            h: 4,
            font: 'montserrat',
            size: 1.4 * sc,
            weight: 500,
            letterSpacing: 0.14,
            color: '#fed7aa',
            guidedRole: 'location',
            delay: 260,
          }),
        ]
      );
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 3. Noite da Palavra & Oração (Impacto Noturno Profundo)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'agency-palavra-oracao',
    name: 'Noite da Palavra & Oração',
    description: 'Minimalismo cinematográfico escuro com foco absoluto no estudo bíblico e intercessão.',
    category: 'culto',
    accentColor: '#fbbf24',
    previewBgCss: 'linear-gradient(145deg, #09090b 0%, #1c1917 55%, #78350f 100%)',
    build: (format) => {
      const is916 = format === '9:16';
      const is45 = format === '4:5';
      const is11 = format === '1:1';
      const sc = is916 ? 1.45 : is45 ? 1.25 : is11 ? 1.08 : 0.72;

      const titleY = is916 ? 32 : is45 ? 28 : is11 ? 26 : 24;

      return baseArt(
        'Noite da Palavra & Oração',
        'culto',
        format,
        '#fbbf24',
        photoBg('asset:photo-biblia-luz-santuario', 0.52, '#0c0a09', 0.46),
        [
          // Kicker da série
          textLayer({
            name: 'Kicker do Estudo',
            text: 'ESTUDO BÍBLICO EXPOSITIVO',
            x: 8,
            y: is916 ? 18 : is45 ? 14 : is11 ? 12 : 10,
            w: 84,
            h: 4,
            font: 'montserrat',
            size: 1.45 * sc,
            weight: 600,
            uppercase: true,
            letterSpacing: 0.22,
            color: '#fde68a',
            guidedRole: 'badge',
            delay: 40,
          }),

          // Título principal imponente
          textLayer({
            name: 'Título Principal',
            text: 'FUNDAMENTOS DA GRAÇA',
            x: 5,
            y: titleY,
            w: 90,
            h: is916 ? 24 : is45 ? 26 : is11 ? 26 : 28,
            font: 'archivo-black',
            size: 6.2 * sc,
            weight: 700,
            letterSpacing: 0.02,
            lineHeight: 1.04,
            color: '#ffffff',
            guidedRole: 'headline',
            delay: 100,
          }),

          // Tema explicativo
          textLayer({
            name: 'Tema da Série',
            text: 'UMA JORNADA PROFUNDA NA CARTA AOS ROMANOS',
            x: 8,
            y: is916 ? 58 : is45 ? 56 : is11 ? 54 : 54,
            w: 84,
            h: 5.5,
            font: 'montserrat',
            size: 1.7 * sc,
            weight: 500,
            letterSpacing: 0.1,
            color: '#e7e5e4',
            guidedRole: 'subtitle',
            delay: 160,
          }),

          // Horário semanal
          textLayer({
            name: 'Dia e Horário',
            text: 'TODAS AS QUARTAS · 20H00',
            x: 8,
            y: is916 ? 74 : is45 ? 72 : is11 ? 72 : 71,
            w: 84,
            h: 5.5,
            font: 'montserrat',
            size: 2.3 * sc,
            weight: 700,
            letterSpacing: 0.08,
            color: '#fbbf24',
            guidedRole: 'dateTime',
            delay: 220,
          }),

          // Transmissão / Local
          textLayer({
            name: 'Transmissão e Endereço',
            text: 'PRESENCIAL & AO VIVO NO YOUTUBE',
            x: 10,
            y: is916 ? 81 : is45 ? 79 : is11 ? 79 : 78,
            w: 80,
            h: 4,
            font: 'montserrat',
            size: 1.45 * sc,
            weight: 500,
            letterSpacing: 0.14,
            color: '#a8a29e',
            guidedRole: 'location',
            delay: 260,
          }),
        ]
      );
    },
  },

  // ───────────────────────────────────────────────────────────────────────────
  // 4. Comunidade & Série Semanal (Clean Contemporary Editorial)
  // ───────────────────────────────────────────────────────────────────────────
  {
    id: 'agency-comunidade-serie',
    name: 'Comunidade & Série Semanal',
    description: 'Layout contemporâneo com arrojada tipografia editorial, ar limpo e acolhedor para a igreja local.',
    category: 'culto',
    accentColor: '#34d399',
    previewBgCss: 'linear-gradient(145deg, #020617 0%, #0f172a 55%, #064e3b 100%)',
    build: (format) => {
      const is916 = format === '9:16';
      const is45 = format === '4:5';
      const is11 = format === '1:1';
      const sc = is916 ? 1.45 : is45 ? 1.25 : is11 ? 1.08 : 0.72;

      const titleY = is916 ? 30 : is45 ? 26 : is11 ? 24 : 22;

      return baseArt(
        'Comunidade & Série Semanal',
        'culto',
        format,
        '#34d399',
        photoBg('asset:photo-congregacao-louvor', 0.58, '#030712', 0.44),
        [
          // Kicker contemporâneo
          textLayer({
            name: 'Kicker da Série',
            text: 'NOVA SÉRIE DE MENSAGENS',
            x: 8,
            y: is916 ? 18 : is45 ? 14 : is11 ? 12 : 10,
            w: 84,
            h: 4,
            font: 'montserrat',
            size: 1.45 * sc,
            weight: 600,
            uppercase: true,
            letterSpacing: 0.22,
            color: '#a7f3d0',
            guidedRole: 'badge',
            delay: 40,
          }),

          // Título principal editorial contemporâneo
          textLayer({
            name: 'Título Principal',
            text: 'VIVER EM COMUNHÃO',
            x: 5,
            y: titleY,
            w: 90,
            h: is916 ? 24 : is45 ? 26 : is11 ? 26 : 28,
            font: 'outfit',
            size: 6.4 * sc,
            weight: 800,
            letterSpacing: 0.01,
            lineHeight: 1.02,
            color: '#ffffff',
            guidedRole: 'headline',
            delay: 100,
          }),

          // Frase de acolhimento
          textLayer({
            name: 'Frase de Acolhimento',
            text: 'Caminhando juntos com fé, generosidade e propósito.',
            x: 8,
            y: is916 ? 56 : is45 ? 54 : is11 ? 52 : 52,
            w: 84,
            h: 5.5,
            font: 'montserrat',
            size: 1.75 * sc,
            weight: 400,
            color: '#cbd5e1',
            guidedRole: 'subtitle',
            delay: 160,
          }),

          // Horários dos cultos da semana
          textLayer({
            name: 'Horários dos Cultos',
            text: 'DOMINGO 10H & 18H · QUARTA 19H30',
            x: 8,
            y: is916 ? 74 : is45 ? 72 : is11 ? 72 : 71,
            w: 84,
            h: 5.5,
            font: 'montserrat',
            size: 2.2 * sc,
            weight: 700,
            letterSpacing: 0.08,
            color: '#34d399',
            guidedRole: 'dateTime',
            delay: 220,
          }),

          // Convite à comunidade
          textLayer({
            name: 'Convite Especial',
            text: 'VOCÊ E SUA FAMÍLIA SÃO NOSSOS CONVIDADOS DE HONRA',
            x: 10,
            y: is916 ? 81 : is45 ? 79 : is11 ? 79 : 78,
            w: 80,
            h: 4,
            font: 'montserrat',
            size: 1.4 * sc,
            weight: 500,
            letterSpacing: 0.12,
            color: '#94a3b8',
            guidedRole: 'location',
            delay: 260,
          }),
        ]
      );
    },
  },
];
