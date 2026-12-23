import {
  STUDIO_FX_VARIANT_META,
  type StudioArt,
  type StudioArtCategory,
  type StudioBackground,
  type StudioFormat,
  type StudioFxLayerVariant,
  type StudioLayer,
  type StudioLayerAnim,
} from '../types/studio';
import { getStudioGraphicById } from './studioGraphics';
import { STUDIO_TEMPLATES_EXTRA } from './studioTemplatesExtra';
import { STUDIO_TEMPLATES_FLYER_PRO } from './studioTemplatesFlyerPro';
import { STUDIO_TEMPLATES_PHOTO_PACK } from './studioTemplatesPhotoPack';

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

const NO_ANIM: StudioLayerAnim = {
  entrance: 'fade',
  entranceDelayMs: 0,
  entranceDurationMs: 650,
  loop: 'none',
  loopDurationSec: 4,
};

function makeAnim(
  entrance: StudioLayerAnim['entrance'],
  delay = 0,
  loop: StudioLayerAnim['loop'] = 'none',
  loopDurationSec = 4.5,
  entranceDurationMs = 650
): StudioLayerAnim {
  return {
    entrance,
    entranceDelayMs: delay,
    entranceDurationMs,
    loop,
    loopDurationSec,
  };
}

function themeBg(themeId: string, scrimOpacity = 0.42, motionSpeed = 0.85): StudioBackground {
  return {
    kind: 'theme',
    themeId,
    solidColor: '#090d16',
    gradientColors: ['#060d1f', '#0e2859', '#193d7a'],
    gradientAngle: 135,
    gradientStyle: 'linear',
    gradientAnimated: true,
    mediaId: null,
    scrimOpacity,
    blurPx: 0,
    motionSpeed,
  };
}

function gradientBg(
  c1: string,
  c2: string,
  c3: string,
  angle = 135,
  animated = true
): StudioBackground {
  return {
    kind: 'gradient',
    themeId: 'cmg-cruz-azul-celestial',
    solidColor: c1,
    gradientColors: [c1, c2, c3],
    gradientAngle: angle,
    gradientStyle: 'linear',
    gradientAnimated: animated,
    mediaId: null,
    scrimOpacity: 0.15,
    blurPx: 0,
    motionSpeed: 0.9,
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

export const STUDIO_TEMPLATES: StudioTemplateDef[] = [
  ...STUDIO_TEMPLATES_FLYER_PRO,
  ...STUDIO_TEMPLATES_PHOTO_PACK,
  {
    id: 'tpl-aviso-geral',
    name: 'Aviso Geral',
    description: 'Comunicado limpo e legível com título, detalhe e faixa inferior.',
    category: 'aviso',
    accentColor: '#60a5fa',
    previewBgCss: 'linear-gradient(135deg, #071022 0%, #102a5c 55%, #1d4ed8 100%)',
    build: (format) => {
      const v = format === '9:16';
      return baseArt(
        'Aviso Geral',
        'aviso',
        format,
        '#60a5fa',
        themeBg('cmg-cruz-azul-celestial', 0.44, 0.8),
        [
          {
            id: makeId('ly'),
            name: 'Moldura de destaque',
            kind: 'shape',
            x: v ? 7 : 6,
            y: v ? 14 : 11,
            width: v ? 86 : 88,
            height: v ? 72 : 78,
            rotation: 0,
            opacity: 1,
            zIndex: 1,
            visible: true,
            locked: false,
            style: {
              shapeVariant: 'rect',
              bgColor: '#0f172a',
              bgOpacity: 0.42,
              backdropBlurPx: 14,
              borderColor: 'rgba(147,197,253,0.28)',
              borderWidth: 1,
              borderRadius: 28,
            },
            anim: makeAnim('fade', 0, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Selo',
            kind: 'badge',
            guidedRole: 'badge',
            x: v ? 20 : 34,
            y: v ? 20 : 20,
            width: v ? 60 : 32,
            height: v ? 4.5 : 7,
            rotation: 0,
            opacity: 1,
            zIndex: 2,
            visible: true,
            locked: false,
            text: 'AVISO IMPORTANTE',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 3.2 : 1.55,
              fontWeight: 700,
              uppercase: true,
              letterSpacingEm: 0.22,
              textAlign: 'center',
              color: '#93c5fd',
              bgColor: '#1d4ed8',
              bgOpacity: 0.24,
              borderColor: 'rgba(147,197,253,0.4)',
              borderWidth: 1,
              borderRadius: 999,
            },
            anim: makeAnim('rise', 80, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Título principal',
            kind: 'text',
            guidedRole: 'headline',
            x: v ? 11 : 11,
            y: v ? 29 : 31,
            width: v ? 78 : 78,
            height: v ? 18 : 22,
            rotation: 0,
            opacity: 1,
            zIndex: 3,
            visible: true,
            locked: false,
            text: 'Reunião Geral da Igreja',
            style: {
              fontFamily: 'serif',
              italic: true,
              fontSizeCqw: v ? 9.5 : 5.4,
              fontWeight: 700,
              lineHeight: 1.08,
              textAlign: 'center',
              color: '#ffffff',
              textShadow: true,
            },
            anim: makeAnim('blur-in', 160, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Linha divisória',
            kind: 'shape',
            x: v ? 32 : 42,
            y: v ? 49 : 55,
            width: v ? 36 : 16,
            height: v ? 0.45 : 0.65,
            rotation: 0,
            opacity: 0.9,
            zIndex: 4,
            visible: true,
            locked: false,
            style: {
              shapeVariant: 'line',
              bgColor: '#60a5fa',
              bgOpacity: 0.95,
              borderRadius: 99,
            },
            anim: makeAnim('zoom', 260, 'shimmer', 4),
          },
          {
            id: makeId('ly'),
            name: 'Detalhes do aviso',
            kind: 'text',
            guidedRole: 'body',
            x: v ? 12 : 17,
            y: v ? 53 : 60,
            width: v ? 76 : 66,
            height: v ? 15 : 16,
            rotation: 0,
            opacity: 1,
            zIndex: 5,
            visible: true,
            locked: false,
            text: 'Neste domingo após o culto da noite, teremos um breve encontro no salão principal. Participe com a sua família!',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 4.3 : 2.15,
              fontWeight: 500,
              lineHeight: 1.42,
              textAlign: 'center',
              color: 'rgba(241,245,249,0.92)',
              textShadow: true,
            },
            anim: makeAnim('rise', 320, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Data e local',
            kind: 'text',
            guidedRole: 'dateTime',
            x: v ? 12 : 20,
            y: v ? 72 : 78,
            width: v ? 76 : 60,
            height: v ? 6 : 7,
            rotation: 0,
            opacity: 1,
            zIndex: 6,
            visible: true,
            locked: false,
            text: 'Domingo · 20h30 · Salão Principal',
            style: {
              fontFamily: 'mono',
              fontSizeCqw: v ? 3.2 : 1.45,
              fontWeight: 600,
              letterSpacingEm: 0.08,
              textAlign: 'center',
              color: '#bfdbfe',
            },
            anim: makeAnim('fade', 420, 'pulse', 3.8),
          },
        ],
        10
      );
    },
  },
  {
    id: 'tpl-cartaz-evento',
    name: 'Cartaz de Evento',
    description: 'Visual editorial impactante em dourado para conferências e congressos.',
    category: 'evento',
    accentColor: '#fbbf24',
    previewBgCss: 'linear-gradient(135deg, #140a02 0%, #4b2507 52%, #b45309 100%)',
    build: (format) => {
      const v = format === '9:16';
      return baseArt(
        'Cartaz de Evento',
        'evento',
        format,
        '#fbbf24',
        themeBg('cmg-cruz-gloria-dourada', 0.42, 0.75),
        [
          {
            id: makeId('ly'),
            name: 'Aro de luz',
            kind: 'shape',
            x: v ? 8 : 56,
            y: v ? 10 : 8,
            width: v ? 84 : 42,
            height: v ? 47 : 84,
            rotation: 0,
            opacity: 0.42,
            zIndex: 1,
            visible: true,
            locked: false,
            style: {
              shapeVariant: 'ring',
              borderColor: '#fbbf24',
              borderWidth: 2,
              bgOpacity: 0,
            },
            anim: makeAnim('zoom', 0, 'breathe', 6.5),
          },
          {
            id: makeId('ly'),
            name: 'Logotipo da igreja',
            kind: 'logo',
            x: v ? 38 : 7,
            y: v ? 13 : 11,
            width: v ? 24 : 11,
            height: v ? 8 : 11,
            rotation: 0,
            opacity: 0.92,
            zIndex: 2,
            visible: true,
            locked: false,
            style: { mediaFit: 'contain' },
            anim: makeAnim('fade', 0, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Selo do evento',
            kind: 'badge',
            guidedRole: 'badge',
            x: v ? 18 : 7,
            y: v ? 24 : 26,
            width: v ? 64 : 34,
            height: v ? 4.2 : 6.5,
            rotation: 0,
            opacity: 1,
            zIndex: 3,
            visible: true,
            locked: false,
            text: 'CONFERÊNCIA ANUAL 2026',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 3.1 : 1.4,
              fontWeight: 700,
              uppercase: true,
              letterSpacingEm: 0.24,
              textAlign: v ? 'center' : 'left',
              color: '#fde68a',
              bgColor: '#f59e0b',
              bgOpacity: 0.2,
              borderColor: 'rgba(251,191,36,0.45)',
              borderWidth: 1,
              borderRadius: 999,
            },
            anim: makeAnim('slide-left', 80, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Nome do evento',
            kind: 'text',
            guidedRole: 'headline',
            x: v ? 8 : 7,
            y: v ? 31 : 35,
            width: v ? 84 : 60,
            height: v ? 20 : 28,
            rotation: 0,
            opacity: 1,
            zIndex: 4,
            visible: true,
            locked: false,
            text: 'Tempo de Renovo',
            style: {
              fontFamily: 'classic',
              fontSizeCqw: v ? 10.5 : 6.1,
              fontWeight: 700,
              lineHeight: 1.05,
              textAlign: v ? 'center' : 'left',
              color: '#fffbeb',
              textShadow: true,
            },
            anim: makeAnim('blur-in', 180, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Subtítulo',
            kind: 'text',
            guidedRole: 'subtitle',
            x: v ? 10 : 7,
            y: v ? 53 : 62,
            width: v ? 80 : 54,
            height: v ? 11 : 13,
            rotation: 0,
            opacity: 1,
            zIndex: 5,
            visible: true,
            locked: false,
            text: 'Três noites de adoração, palavra e comunhão com toda a igreja.',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 4.2 : 2.05,
              fontWeight: 500,
              lineHeight: 1.4,
              textAlign: v ? 'center' : 'left',
              color: 'rgba(254,243,199,0.9)',
              textShadow: true,
            },
            anim: makeAnim('rise', 280, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Data e horário',
            kind: 'text',
            guidedRole: 'dateTime',
            x: v ? 12 : 7,
            y: v ? 67 : 76,
            width: v ? 76 : 44,
            height: v ? 7 : 8,
            rotation: 0,
            opacity: 1,
            zIndex: 6,
            visible: true,
            locked: false,
            text: '24 A 26 DE ABRIL · 19H30',
            style: {
              fontFamily: 'mono',
              fontSizeCqw: v ? 3.8 : 1.75,
              fontWeight: 700,
              letterSpacingEm: 0.1,
              textAlign: v ? 'center' : 'left',
              color: '#fbbf24',
              textShadow: true,
            },
            anim: makeAnim('fade', 380, 'shimmer', 3.5),
          },
          {
            id: makeId('ly'),
            name: 'Chamada / Letreiro',
            kind: 'ticker',
            guidedRole: 'ticker',
            x: 0,
            y: v ? 88 : 90,
            width: 100,
            height: v ? 5.5 : 10,
            rotation: 0,
            opacity: 1,
            zIndex: 7,
            visible: true,
            locked: false,
            text: 'ENTRADA GRATUITA  ·  TRAGA UM CONVIDADO  ·  INSCRIÇÕES NA RECEPÇÃO  ·  TEMPO DE RENOVO',
            tickerSpeedSec: 22,
            tickerDirection: 'left',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 3.1 : 1.5,
              fontWeight: 700,
              uppercase: true,
              letterSpacingEm: 0.18,
              color: '#1c1205',
              bgColor: '#fbbf24',
              bgOpacity: 0.94,
            },
            anim: NO_ANIM,
          },
        ],
        12
      );
    },
  },
  {
    id: 'tpl-pix-oferta',
    name: 'Oferta & Dízimos (PIX)',
    description: 'Cartela nativa com QR Code PIX oficial (EMVCo) em tempo real.',
    category: 'pix',
    accentColor: '#34d399',
    previewBgCss: 'linear-gradient(135deg, #03150e 0%, #064e3b 55%, #059669 100%)',
    build: (format) => {
      const v = format === '9:16';
      return baseArt(
        'Oferta & Dízimos PIX',
        'pix',
        format,
        '#34d399',
        gradientBg('#03110d', '#063d2d', '#065f46', 140, true),
        [
          {
            id: makeId('ly'),
            name: 'Selo PIX',
            kind: 'badge',
            guidedRole: 'badge',
            x: v ? 24 : 7,
            y: v ? 11 : 14,
            width: v ? 52 : 28,
            height: v ? 4.2 : 6.5,
            rotation: 0,
            opacity: 1,
            zIndex: 1,
            visible: true,
            locked: false,
            text: 'DÍZIMOS E OFERTAS',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 3.1 : 1.35,
              fontWeight: 700,
              uppercase: true,
              letterSpacingEm: 0.22,
              textAlign: v ? 'center' : 'left',
              color: '#a7f3d0',
              bgColor: '#10b981',
              bgOpacity: 0.2,
              borderColor: 'rgba(52,211,153,0.45)',
              borderWidth: 1,
              borderRadius: 999,
            },
            anim: makeAnim('fade', 0, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Título',
            kind: 'text',
            guidedRole: 'headline',
            x: v ? 8 : 7,
            y: v ? 17 : 24,
            width: v ? 84 : 46,
            height: v ? 12 : 22,
            rotation: 0,
            opacity: 1,
            zIndex: 2,
            visible: true,
            locked: false,
            text: 'Contribua com a Obra',
            style: {
              fontFamily: 'serif',
              italic: true,
              fontSizeCqw: v ? 8.6 : 4.8,
              fontWeight: 700,
              lineHeight: 1.08,
              textAlign: v ? 'center' : 'left',
              color: '#ffffff',
              textShadow: true,
            },
            anim: makeAnim('rise', 100, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Versículo',
            kind: 'text',
            guidedRole: 'verse',
            x: v ? 10 : 7,
            y: v ? 74 : 50,
            width: v ? 80 : 44,
            height: v ? 12 : 20,
            rotation: 0,
            opacity: 0.92,
            zIndex: 3,
            visible: true,
            locked: false,
            text: '“Cada um contribua segundo propôs no seu coração, porque Deus ama ao que dá com alegria.” — 2 Co 9:7',
            style: {
              fontFamily: 'sans',
              italic: true,
              fontSizeCqw: v ? 3.5 : 1.75,
              fontWeight: 500,
              lineHeight: 1.45,
              textAlign: v ? 'center' : 'left',
              color: '#d1fae5',
            },
            anim: makeAnim('fade', 280, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'QR Code PIX Oficial',
            kind: 'pix-qr',
            guidedRole: 'pix',
            x: v ? 14 : 57,
            y: v ? 31 : 12,
            width: v ? 72 : 36,
            height: v ? 40 : 76,
            rotation: 0,
            opacity: 1,
            zIndex: 4,
            visible: true,
            locked: false,
            pixUseGlobal: true,
            pixCaption: 'Aponte a câmera do app do seu banco',
            pixShowKeyText: true,
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 3.1 : 1.35,
              color: '#064e3b',
              bgColor: '#ffffff',
              bgOpacity: 0.98,
              borderColor: '#34d399',
              borderWidth: 2,
              borderRadius: 28,
              boxShadow: true,
            },
            anim: makeAnim('zoom', 180, 'none'),
          },
        ],
        14
      );
    },
  },
  {
    id: 'tpl-instagram-qr',
    name: 'Siga no Instagram',
    description: 'Convite moderno com QR Code direto para o perfil da igreja.',
    category: 'instagram',
    accentColor: '#f472b6',
    previewBgCss: 'linear-gradient(135deg, #2e1065 0%, #9d174d 50%, #ea580c 100%)',
    build: (format) => {
      const v = format === '9:16';
      return baseArt(
        'Siga no Instagram',
        'instagram',
        format,
        '#f472b6',
        gradientBg('#1f0a3c', '#831843', '#c2410c', 135, true),
        [
          {
            id: makeId('ly'),
            name: 'Selo social',
            kind: 'badge',
            guidedRole: 'badge',
            x: v ? 22 : 7,
            y: v ? 12 : 16,
            width: v ? 56 : 30,
            height: v ? 4.2 : 6.5,
            rotation: 0,
            opacity: 1,
            zIndex: 1,
            visible: true,
            locked: false,
            text: 'CONECTE-SE CONOSCO',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 3 : 1.3,
              fontWeight: 700,
              uppercase: true,
              letterSpacingEm: 0.22,
              textAlign: v ? 'center' : 'left',
              color: '#fbcfe8',
              bgColor: '#ec4899',
              bgOpacity: 0.22,
              borderColor: 'rgba(249,168,212,0.42)',
              borderWidth: 1,
              borderRadius: 999,
            },
            anim: makeAnim('fade', 0, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Título',
            kind: 'text',
            guidedRole: 'headline',
            x: v ? 8 : 7,
            y: v ? 18 : 26,
            width: v ? 84 : 46,
            height: v ? 13 : 22,
            rotation: 0,
            opacity: 1,
            zIndex: 2,
            visible: true,
            locked: false,
            text: 'Siga nossa igreja',
            style: {
              fontFamily: 'serif',
              italic: true,
              fontSizeCqw: v ? 9.2 : 5.2,
              fontWeight: 700,
              lineHeight: 1.06,
              textAlign: v ? 'center' : 'left',
              color: '#ffffff',
              textShadow: true,
            },
            anim: makeAnim('rise', 100, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Chamada',
            kind: 'text',
            guidedRole: 'cta',
            x: v ? 10 : 7,
            y: v ? 75 : 53,
            width: v ? 80 : 44,
            height: v ? 10 : 18,
            rotation: 0,
            opacity: 0.94,
            zIndex: 3,
            visible: true,
            locked: false,
            text: 'Acompanhe fotos, cultos, avisos e devocionais toda semana. Marque a igreja nos seus stories!',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 3.8 : 1.9,
              fontWeight: 500,
              lineHeight: 1.42,
              textAlign: v ? 'center' : 'left',
              color: '#fce7f3',
            },
            anim: makeAnim('rise', 220, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'QR Code Instagram',
            kind: 'instagram-qr',
            guidedRole: 'instagram',
            x: v ? 16 : 58,
            y: v ? 32 : 12,
            width: v ? 68 : 34,
            height: v ? 40 : 76,
            rotation: 0,
            opacity: 1,
            zIndex: 4,
            visible: true,
            locked: false,
            igUseGlobal: true,
            igCaption: 'Aponte a câmera do celular',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 3.1 : 1.35,
              color: '#831843',
              bgColor: '#ffffff',
              bgOpacity: 0.98,
              borderColor: '#f472b6',
              borderWidth: 2,
              borderRadius: 28,
              boxShadow: true,
            },
            anim: makeAnim('pop', 160, 'float', 5.2),
          },
        ],
        12
      );
    },
  },
  {
    id: 'tpl-contagem-abertura',
    name: 'Contagem Regressiva',
    description: 'Cronômetro vivo de pré-culto (duração ou horário alvo HH:MM).',
    category: 'contagem',
    accentColor: '#38bdf8',
    previewBgCss: 'linear-gradient(135deg, #040914 0%, #0b2545 55%, #0284c7 100%)',
    build: (format) => {
      const v = format === '9:16';
      return baseArt(
        'Contagem de Abertura',
        'contagem',
        format,
        '#38bdf8',
        themeBg('aurora-celestial', 0.36, 1.0),
        [
          {
            id: makeId('ly'),
            name: 'Selo de abertura',
            kind: 'badge',
            guidedRole: 'badge',
            x: v ? 20 : 35,
            y: v ? 24 : 18,
            width: v ? 60 : 30,
            height: v ? 4.4 : 6.8,
            rotation: 0,
            opacity: 1,
            zIndex: 1,
            visible: true,
            locked: false,
            text: 'EM INSTANTES',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 3.3 : 1.45,
              fontWeight: 700,
              uppercase: true,
              letterSpacingEm: 0.28,
              textAlign: 'center',
              color: '#bae6fd',
              bgColor: '#0284c7',
              bgOpacity: 0.24,
              borderColor: 'rgba(125,211,252,0.42)',
              borderWidth: 1,
              borderRadius: 999,
            },
            anim: makeAnim('fade', 0, 'pulse', 3.4),
          },
          {
            id: makeId('ly'),
            name: 'Título',
            kind: 'text',
            guidedRole: 'headline',
            x: v ? 10 : 16,
            y: v ? 31 : 28,
            width: v ? 80 : 68,
            height: v ? 9 : 13,
            rotation: 0,
            opacity: 1,
            zIndex: 2,
            visible: true,
            locked: false,
            text: 'O culto começa em',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 6 : 3.1,
              fontWeight: 600,
              textAlign: 'center',
              color: 'rgba(240,249,255,0.92)',
              textShadow: true,
            },
            anim: makeAnim('rise', 100, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Relógio regressivo',
            kind: 'countdown',
            guidedRole: 'countdown',
            x: v ? 8 : 16,
            y: v ? 41 : 41,
            width: v ? 84 : 68,
            height: v ? 17 : 28,
            rotation: 0,
            opacity: 1,
            zIndex: 3,
            visible: true,
            locked: false,
            countdownMode: 'duration',
            countdownDurationSec: 300,
            countdownTargetTime: '19:30',
            countdownFinishText: 'SEJAM BEM-VINDOS!',
            style: {
              fontFamily: 'mono',
              fontSizeCqw: v ? 15.5 : 10.5,
              fontWeight: 700,
              textAlign: 'center',
              color: '#ffffff',
              textShadow: true,
            },
            anim: makeAnim('zoom', 180, 'breathe', 5.5),
          },
          {
            id: makeId('ly'),
            name: 'Rodapé',
            kind: 'text',
            guidedRole: 'subtitle',
            x: v ? 12 : 20,
            y: v ? 62 : 73,
            width: v ? 76 : 60,
            height: v ? 8 : 9,
            rotation: 0,
            opacity: 0.9,
            zIndex: 4,
            visible: true,
            locked: false,
            text: 'Prepare seu coração para um tempo especial de adoração.',
            style: {
              fontFamily: 'serif',
              italic: true,
              fontSizeCqw: v ? 4.3 : 2.15,
              fontWeight: 600,
              textAlign: 'center',
              color: '#e0f2fe',
            },
            anim: makeAnim('fade', 320, 'none'),
          },
        ],
        30
      );
    },
  },
  {
    id: 'tpl-agenda-culto',
    name: 'Agenda do Culto',
    description: 'Lista elegante de horários e programação da semana ou do culto.',
    category: 'agenda',
    accentColor: '#a78bfa',
    previewBgCss: 'linear-gradient(135deg, #0b0718 0%, #2e1065 55%, #6d28d9 100%)',
    build: (format) => {
      const v = format === '9:16';
      return baseArt(
        'Agenda da Semana',
        'agenda',
        format,
        '#a78bfa',
        gradientBg('#0a0617', '#1e1042', '#3b1c7a', 145, true),
        [
          {
            id: makeId('ly'),
            name: 'Selo',
            kind: 'badge',
            guidedRole: 'badge',
            x: v ? 22 : 8,
            y: v ? 11 : 12,
            width: v ? 56 : 26,
            height: v ? 4.2 : 6.4,
            rotation: 0,
            opacity: 1,
            zIndex: 1,
            visible: true,
            locked: false,
            text: 'PROGRAMAÇÃO',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 3 : 1.35,
              fontWeight: 700,
              uppercase: true,
              letterSpacingEm: 0.24,
              textAlign: v ? 'center' : 'left',
              color: '#ddd6fe',
              bgColor: '#7c3aed',
              bgOpacity: 0.26,
              borderColor: 'rgba(196,181,253,0.4)',
              borderWidth: 1,
              borderRadius: 999,
            },
            anim: makeAnim('fade', 0, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Título da agenda',
            kind: 'text',
            guidedRole: 'headline',
            x: v ? 8 : 8,
            y: v ? 17 : 21,
            width: v ? 84 : 36,
            height: v ? 10 : 28,
            rotation: 0,
            opacity: 1,
            zIndex: 2,
            visible: true,
            locked: false,
            text: 'Agenda da Semana',
            style: {
              fontFamily: 'serif',
              italic: true,
              fontSizeCqw: v ? 8.8 : 4.8,
              fontWeight: 700,
              lineHeight: 1.06,
              textAlign: v ? 'center' : 'left',
              color: '#ffffff',
              textShadow: true,
            },
            anim: makeAnim('slide-left', 80, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Itens da agenda',
            kind: 'agenda',
            guidedRole: 'agenda',
            x: v ? 8 : 44,
            y: v ? 31 : 14,
            width: v ? 84 : 48,
            height: v ? 54 : 72,
            rotation: 0,
            opacity: 1,
            zIndex: 3,
            visible: true,
            locked: false,
            agendaTitle: 'Participe conosco',
            agendaItems: [
              { id: makeId('ag'), time: 'DOM 09H', label: 'Escola Bíblica', detail: 'Salas por faixa etária' },
              { id: makeId('ag'), time: 'DOM 19H', label: 'Culto da Família', detail: 'Presencial e Live' },
              { id: makeId('ag'), time: 'QUA 20H', label: 'Culto de Ensino', detail: 'Estudo bíblico' },
              { id: makeId('ag'), time: 'SÁB 19H', label: 'Encontro de Jovens', detail: 'Louvor e comunhão' },
            ],
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 3.5 : 1.7,
              color: '#ffffff',
              accentColor: '#c4b5fd',
              bgColor: '#0f172a',
              bgOpacity: 0.48,
              backdropBlurPx: 14,
              borderColor: 'rgba(196,181,253,0.28)',
              borderWidth: 1,
              borderRadius: 24,
            },
            anim: makeAnim('rise', 180, 'none'),
          },
        ],
        14
      );
    },
  },
  {
    id: 'tpl-boas-vindas',
    name: 'Boas-Vindas',
    description: 'Acolhimento caloroso para visitantes e membros na abertura do culto.',
    category: 'boas-vindas',
    accentColor: '#f59e0b',
    previewBgCss: 'linear-gradient(135deg, #170a03 0%, #78350f 52%, #d97706 100%)',
    build: (format) => {
      const v = format === '9:16';
      return baseArt(
        'Boas-Vindas',
        'boas-vindas',
        format,
        '#f59e0b',
        themeBg('cmg-fogo-espirito', 0.48, 0.7),
        [
          {
            id: makeId('ly'),
            name: 'Logo',
            kind: 'logo',
            x: v ? 36 : 43,
            y: v ? 18 : 14,
            width: v ? 28 : 14,
            height: v ? 11 : 14,
            rotation: 0,
            opacity: 0.95,
            zIndex: 1,
            visible: true,
            locked: false,
            style: { mediaFit: 'contain' },
            anim: makeAnim('zoom', 0, 'float', 6),
          },
          {
            id: makeId('ly'),
            name: 'Saudação',
            kind: 'text',
            guidedRole: 'badge',
            x: v ? 10 : 20,
            y: v ? 34 : 31,
            width: v ? 80 : 60,
            height: v ? 6 : 8,
            rotation: 0,
            opacity: 1,
            zIndex: 2,
            visible: true,
            locked: false,
            text: 'QUE ALEGRIA TER VOCÊ AQUI',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 3.2 : 1.5,
              fontWeight: 700,
              uppercase: true,
              letterSpacingEm: 0.28,
              textAlign: 'center',
              color: '#fde68a',
            },
            anim: makeAnim('fade', 120, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Título principal',
            kind: 'text',
            guidedRole: 'headline',
            x: v ? 6 : 12,
            y: v ? 41 : 40,
            width: v ? 88 : 76,
            height: v ? 16 : 24,
            rotation: 0,
            opacity: 1,
            zIndex: 3,
            visible: true,
            locked: false,
            text: 'Seja Bem-Vindo!',
            style: {
              fontFamily: 'script',
              fontSizeCqw: v ? 13.5 : 8.5,
              fontWeight: 700,
              lineHeight: 1.08,
              textAlign: 'center',
              color: '#ffffff',
              textShadow: true,
            },
            anim: makeAnim('blur-in', 200, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Mensagem de acolhimento',
            kind: 'text',
            guidedRole: 'body',
            x: v ? 12 : 20,
            y: v ? 59 : 66,
            width: v ? 76 : 60,
            height: v ? 12 : 14,
            rotation: 0,
            opacity: 0.92,
            zIndex: 4,
            visible: true,
            locked: false,
            text: 'Esta é a casa do Pai. Fique à vontade, conecte-se com alguém ao seu lado e celebre conosco.',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 4 : 2,
              fontWeight: 500,
              lineHeight: 1.45,
              textAlign: 'center',
              color: 'rgba(255,251,235,0.92)',
              textShadow: true,
            },
            anim: makeAnim('rise', 320, 'none'),
          },
        ],
        10
      );
    },
  },
  {
    id: 'tpl-versiculo-destaque',
    name: 'Versículo em Destaque',
    description: 'Arte editorial para frase ou versículo tema do mês.',
    category: 'versiculo',
    accentColor: '#e2e8f0',
    previewBgCss: 'linear-gradient(135deg, #06080d 0%, #172030 55%, #334155 100%)',
    build: (format) => {
      const v = format === '9:16';
      return baseArt(
        'Versículo em Destaque',
        'versiculo',
        format,
        '#e2e8f0',
        themeBg('cmg-cruz-minimal-led', 0.4, 0.7),
        [
          {
            id: makeId('ly'),
            name: 'Tema',
            kind: 'badge',
            guidedRole: 'badge',
            x: v ? 22 : 36,
            y: v ? 24 : 20,
            width: v ? 56 : 28,
            height: v ? 4 : 6,
            rotation: 0,
            opacity: 0.9,
            zIndex: 1,
            visible: true,
            locked: false,
            text: 'PALAVRA DO MÊS',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 2.9 : 1.35,
              fontWeight: 700,
              uppercase: true,
              letterSpacingEm: 0.28,
              textAlign: 'center',
              color: '#cbd5e1',
            },
            anim: makeAnim('fade', 0, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Texto do versículo',
            kind: 'text',
            guidedRole: 'verse',
            x: v ? 10 : 14,
            y: v ? 32 : 31,
            width: v ? 80 : 72,
            height: v ? 28 : 34,
            rotation: 0,
            opacity: 1,
            zIndex: 2,
            visible: true,
            locked: false,
            text: '“O Senhor é a minha luz e a minha salvação; a quem temerei?”',
            style: {
              fontFamily: 'serif',
              italic: true,
              fontSizeCqw: v ? 7.6 : 4.4,
              fontWeight: 600,
              lineHeight: 1.24,
              textAlign: 'center',
              color: '#ffffff',
              textShadow: true,
            },
            anim: makeAnim('blur-in', 140, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Referência',
            kind: 'text',
            guidedRole: 'subtitle',
            x: v ? 18 : 30,
            y: v ? 64 : 69,
            width: v ? 64 : 40,
            height: v ? 6 : 8,
            rotation: 0,
            opacity: 0.95,
            zIndex: 3,
            visible: true,
            locked: false,
            text: 'SALMOS 27:1',
            style: {
              fontFamily: 'classic',
              fontSizeCqw: v ? 3.8 : 1.85,
              fontWeight: 700,
              letterSpacingEm: 0.22,
              textAlign: 'center',
              color: '#e2e8f0',
            },
            anim: makeAnim('rise', 280, 'none'),
          },
        ],
        12
      );
    },
  },
  {
    id: 'tpl-culto-especial',
    name: 'Culto Especial / Série',
    description: 'Estilo cinematográfico em vinho e ouro para Santa Ceia ou série.',
    category: 'culto',
    accentColor: '#fb7185',
    previewBgCss: 'linear-gradient(135deg, #160408 0%, #581024 55%, #9f1239 100%)',
    build: (format) => {
      const v = format === '9:16';
      return baseArt(
        'Culto Especial',
        'culto',
        format,
        '#fb7185',
        themeBg('cmg-cruz-calvario', 0.44, 0.72),
        [
          {
            id: makeId('ly'),
            name: 'Selo',
            kind: 'badge',
            guidedRole: 'badge',
            x: v ? 22 : 34,
            y: v ? 24 : 21,
            width: v ? 56 : 32,
            height: v ? 4.2 : 6.4,
            rotation: 0,
            opacity: 1,
            zIndex: 1,
            visible: true,
            locked: false,
            text: 'SÉRIE DE MENSAGENS',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 3 : 1.35,
              fontWeight: 700,
              uppercase: true,
              letterSpacingEm: 0.26,
              textAlign: 'center',
              color: '#fecdd3',
              bgColor: '#be123c',
              bgOpacity: 0.25,
              borderColor: 'rgba(251,113,133,0.45)',
              borderWidth: 1,
              borderRadius: 999,
            },
            anim: makeAnim('fade', 0, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Título da série',
            kind: 'text',
            guidedRole: 'headline',
            x: v ? 8 : 12,
            y: v ? 33 : 32,
            width: v ? 84 : 76,
            height: v ? 18 : 26,
            rotation: 0,
            opacity: 1,
            zIndex: 2,
            visible: true,
            locked: false,
            text: 'Graça Que Transforma',
            style: {
              fontFamily: 'classic',
              fontSizeCqw: v ? 10 : 5.8,
              fontWeight: 700,
              lineHeight: 1.08,
              textAlign: 'center',
              color: '#fff1f2',
              textShadow: true,
            },
            anim: makeAnim('blur-in', 140, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Subtítulo',
            kind: 'text',
            guidedRole: 'subtitle',
            x: v ? 12 : 20,
            y: v ? 54 : 61,
            width: v ? 76 : 60,
            height: v ? 9 : 10,
            rotation: 0,
            opacity: 0.92,
            zIndex: 3,
            visible: true,
            locked: false,
            text: 'Todos os domingos de maio',
            style: {
              fontFamily: 'serif',
              italic: true,
              fontSizeCqw: v ? 5 : 2.4,
              fontWeight: 600,
              textAlign: 'center',
              color: '#fde68a',
            },
            anim: makeAnim('rise', 260, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Horário e local',
            kind: 'text',
            guidedRole: 'dateTime',
            x: v ? 12 : 24,
            y: v ? 67 : 75,
            width: v ? 76 : 52,
            height: v ? 6 : 7,
            rotation: 0,
            opacity: 0.95,
            zIndex: 4,
            visible: true,
            locked: false,
            text: '19H00 · PRESENCIAL E TRANSMISSÃO AO VIVO',
            style: {
              fontFamily: 'mono',
              fontSizeCqw: v ? 2.9 : 1.35,
              fontWeight: 600,
              letterSpacingEm: 0.12,
              textAlign: 'center',
              color: '#fecdd3',
            },
            anim: makeAnim('fade', 380, 'none'),
          },
        ],
        12
      );
    },
  },
  {
    id: 'tpl-ministerio-jovens',
    name: 'Ministério / Encontro',
    description: 'Layout vibrante com partículas e cartão moderno para grupos.',
    category: 'ministerio',
    accentColor: '#34d399',
    previewBgCss: 'linear-gradient(135deg, #041016 0%, #0f3a4a 52%, #059669 100%)',
    build: (format) => {
      const v = format === '9:16';
      return baseArt(
        'Encontro de Jovens',
        'ministerio',
        format,
        '#34d399',
        themeBg('aurora-esmeralda', 0.42, 0.95),
        [
          {
            id: makeId('ly'),
            name: 'Selo',
            kind: 'badge',
            guidedRole: 'badge',
            x: v ? 22 : 8,
            y: v ? 18 : 18,
            width: v ? 56 : 28,
            height: v ? 4.4 : 6.8,
            rotation: 0,
            opacity: 1,
            zIndex: 1,
            visible: true,
            locked: false,
            text: 'REDE DE JOVENS',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 3.2 : 1.4,
              fontWeight: 700,
              uppercase: true,
              letterSpacingEm: 0.24,
              textAlign: v ? 'center' : 'left',
              color: '#a7f3d0',
              bgColor: '#059669',
              bgOpacity: 0.28,
              borderColor: 'rgba(110,231,183,0.45)',
              borderWidth: 1,
              borderRadius: 999,
            },
            anim: makeAnim('fade', 0, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Título',
            kind: 'text',
            guidedRole: 'headline',
            x: v ? 8 : 8,
            y: v ? 27 : 29,
            width: v ? 84 : 74,
            height: v ? 18 : 26,
            rotation: 0,
            opacity: 1,
            zIndex: 2,
            visible: true,
            locked: false,
            text: 'Noite de Louvor & Comunhão',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 9.4 : 5.3,
              fontWeight: 800,
              lineHeight: 1.05,
              textAlign: v ? 'center' : 'left',
              color: '#ffffff',
              textShadow: true,
            },
            anim: makeAnim('slide-left', 100, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Detalhes',
            kind: 'text',
            guidedRole: 'body',
            x: v ? 12 : 8,
            y: v ? 49 : 58,
            width: v ? 76 : 60,
            height: v ? 12 : 12,
            rotation: 0,
            opacity: 0.92,
            zIndex: 3,
            visible: true,
            locked: false,
            text: 'Música ao vivo, bate-papo sobre fé e café no final. Chame seus amigos!',
            style: {
              fontFamily: 'sans',
              fontSizeCqw: v ? 4.1 : 2.05,
              fontWeight: 500,
              lineHeight: 1.4,
              textAlign: v ? 'center' : 'left',
              color: '#ecfdf5',
            },
            anim: makeAnim('rise', 240, 'none'),
          },
          {
            id: makeId('ly'),
            name: 'Data e local',
            kind: 'text',
            guidedRole: 'dateTime',
            x: v ? 12 : 8,
            y: v ? 65 : 75,
            width: v ? 76 : 56,
            height: v ? 7 : 8,
            rotation: 0,
            opacity: 1,
            zIndex: 4,
            visible: true,
            locked: false,
            text: 'SÁBADO · 19H30 · AUDITÓRIO ANEXO',
            style: {
              fontFamily: 'mono',
              fontSizeCqw: v ? 3.3 : 1.55,
              fontWeight: 700,
              letterSpacingEm: 0.1,
              textAlign: v ? 'center' : 'left',
              color: '#6ee7b7',
            },
            anim: makeAnim('fade', 360, 'drift', 5),
          },
        ],
        10
      );
    },
  },
  ...STUDIO_TEMPLATES_EXTRA,
];

export function createArtFromTemplate(
  templateId: string,
  format: StudioFormat
): StudioArt {
  const tpl = STUDIO_TEMPLATES.find((t) => t.id === templateId) ?? STUDIO_TEMPLATES[0];
  if (format === '16:9' || format === '9:16') {
    return tpl.build(format);
  }
  const baseFormat: StudioFormat = format === '4:5' ? '9:16' : '16:9';
  const base = tpl.build(baseFormat);
  const adapted = convertArtFormat(base, format);
  return {
    ...adapted,
    id: base.id,
    name: base.name,
  };
}

const FORMAT_FONT_SCALE: Record<StudioFormat, number> = {
  '16:9': 1,
  '1:1': 1.28,
  '4:5': 1.45,
  '9:16': 1.75,
};

const FORMAT_SAFE_BOUNDS: Record<
  StudioFormat,
  { minX: number; maxX: number; minY: number; maxY: number }
> = {
  '16:9': { minX: 5, maxX: 95, minY: 6, maxY: 94 },
  '1:1': { minX: 7, maxX: 93, minY: 7, maxY: 93 },
  '4:5': { minX: 7, maxX: 93, minY: 8, maxY: 92 },
  '9:16': { minX: 6, maxX: 90, minY: 12, maxY: 69 },
};

/**
 * Duplicates an art into any other aspect ratio (16:9, 9:16, 1:1, 4:5),
 * smartly reflowing coordinates and font sizes into safe margins so the user
 * only needs to polish details.
 */
export function convertArtFormat(art: StudioArt, targetFormat: StudioFormat): StudioArt {
  const now = Date.now();
  if (art.format === targetFormat) {
    return {
      ...art,
      id: makeId('art'),
      name: `${art.name} (cópia)`,
      layers: art.layers.map((layer) => ({ ...layer, id: makeId('ly') })),
      createdAt: now,
      updatedAt: now,
    };
  }

  const fromScale = FORMAT_FONT_SCALE[art.format] ?? 1;
  const toScale = FORMAT_FONT_SCALE[targetFormat] ?? 1;
  const ratioScale = toScale / fromScale;

  const srcBounds = FORMAT_SAFE_BOUNDS[art.format] ?? FORMAT_SAFE_BOUNDS['16:9'];
  const dstBounds = FORMAT_SAFE_BOUNDS[targetFormat] ?? FORMAT_SAFE_BOUNDS['16:9'];
  const srcW = Math.max(10, srcBounds.maxX - srcBounds.minX);
  const srcH = Math.max(10, srcBounds.maxY - srcBounds.minY);
  const dstW = dstBounds.maxX - dstBounds.minX;
  const dstH = dstBounds.maxY - dstBounds.minY;

  const isTargetPortrait = targetFormat === '9:16' || targetFormat === '4:5';
  const isSourcePortrait = art.format === '9:16' || art.format === '4:5';
  const crossOrientation = isTargetPortrait !== isSourcePortrait;
  const srcAspect =
    art.format === '16:9' ? 16 / 9 : art.format === '9:16' ? 9 / 16 : art.format === '4:5' ? 0.8 : 1;
  const dstAspect =
    targetFormat === '16:9' ? 16 / 9 : targetFormat === '9:16' ? 9 / 16 : targetFormat === '4:5' ? 0.8 : 1;
  const aspectFactor = dstAspect / srcAspect;

  const layers: StudioLayer[] = art.layers.map((layer) => {
    const nextFontSize = layer.style.fontSizeCqw
      ? Number(Math.max(1.0, Math.min(20, layer.style.fontSizeCqw * ratioScale)).toFixed(2))
      : undefined;

    if (layer.kind === 'ticker') {
      return {
        ...layer,
        id: makeId('ly'),
        x: 0,
        y: targetFormat === '9:16' ? 65 : targetFormat === '4:5' ? 91 : targetFormat === '1:1' ? 91 : 90,
        width: 100,
        height: targetFormat === '9:16' ? 4.5 : targetFormat === '16:9' ? 9.5 : 7,
        style: { ...layer.style, fontSizeCqw: nextFontSize },
      };
    }

    // Preserve full-bleed / nearly full-bleed decorative frames proportionally
    const isLargeFrame = layer.kind === 'shape' && layer.width >= 76 && layer.height >= 68;
    if (isLargeFrame) {
      return {
        ...layer,
        id: makeId('ly'),
        x: dstBounds.minX,
        y: dstBounds.minY,
        width: dstW,
        height: dstH,
        style: { ...layer.style, fontSizeCqw: nextFontSize },
      };
    }

    // Map relative center within safe zone
    const cxNorm = Math.max(0, Math.min(1, (layer.x + layer.width / 2 - srcBounds.minX) / srcW));
    const cyNorm = Math.max(0, Math.min(1, (layer.y + layer.height / 2 - srcBounds.minY) / srcH));

    // Preserve intrinsic visual aspect for square/circular/QR/graphic/logo elements
    const preserveVisualAspect =
      layer.kind === 'pix-qr' ||
      layer.kind === 'instagram-qr' ||
      layer.kind === 'logo' ||
      layer.kind === 'graphic' ||
      (layer.kind === 'shape' &&
        (layer.style.shapeVariant === 'circle' || layer.style.shapeVariant === 'ring'));

    let nextWidth = layer.width;
    let nextHeight = layer.height;

    if (preserveVisualAspect) {
      const targetScale = Math.min(1.18, Math.max(0.75, Math.sqrt(toScale / fromScale) * 0.96));
      nextWidth = Math.max(4, Math.min(dstW * 0.88, layer.width * targetScale));
      nextHeight = Math.max(4, Math.min(dstH * 0.82, layer.height * aspectFactor * targetScale));
      // If height got clamped, scale width down proportionally
      if (layer.height * aspectFactor * targetScale > dstH * 0.82) {
        const shrink = (dstH * 0.82) / (layer.height * aspectFactor * targetScale);
        nextWidth = Math.max(4, nextWidth * shrink);
      }
    } else if (layer.kind === 'shape' && layer.style.shapeVariant === 'line') {
      nextWidth = Math.max(6, Math.min(dstW, layer.width * (isTargetPortrait ? 1.1 : 0.9)));
      nextHeight = Math.max(0.25, Math.min(2, layer.height * (aspectFactor > 1 ? 1.1 : 0.85)));
    } else {
      const wScale = crossOrientation ? (isTargetPortrait ? 1.08 : 0.82) : targetFormat === '4:5' ? 0.98 : 0.96;
      const hScale = crossOrientation ? (isTargetPortrait ? 0.72 : 1.18) : targetFormat === '4:5' ? 1.12 : 1.0;
      nextWidth = Math.max(12, Math.min(dstW, layer.width * wScale));
      nextHeight = Math.max(4.5, Math.min(dstH * 0.9, layer.height * hScale));
    }

    const rawCenterX = dstBounds.minX + cxNorm * dstW;
    const rawCenterY = dstBounds.minY + cyNorm * dstH;
    const nextX = Math.max(dstBounds.minX, Math.min(dstBounds.maxX - nextWidth, rawCenterX - nextWidth / 2));
    const nextY = Math.max(dstBounds.minY, Math.min(dstBounds.maxY - nextHeight, rawCenterY - nextHeight / 2));

    const shouldCenter =
      crossOrientation &&
      isTargetPortrait &&
      (layer.kind === 'text' || layer.kind === 'badge') &&
      Math.abs(cxNorm - 0.5) < 0.22;

    return {
      ...layer,
      id: makeId('ly'),
      x: Number(nextX.toFixed(2)),
      y: Number(nextY.toFixed(2)),
      width: Number(nextWidth.toFixed(2)),
      height: Number(nextHeight.toFixed(2)),
      style: {
        ...layer.style,
        fontSizeCqw: nextFontSize,
        textAlign: shouldCenter ? 'center' : layer.style.textAlign,
      },
    };
  });

  return {
    ...art,
    id: makeId('art'),
    name: `${art.name} (${targetFormat})`,
    format: targetFormat,
    layers,
    createdAt: now,
    updatedAt: now,
  };
}

export function createDefaultLayer(
  kind: StudioLayer['kind'],
  format: StudioFormat,
  zIndex: number
): StudioLayer {
  const v = format === '9:16';
  const baseAnim = makeAnim('rise', 80, 'none');

  switch (kind) {
    case 'text':
      return {
        id: makeId('ly'),
        name: 'Novo texto',
        kind: 'text',
        x: v ? 12 : 22,
        y: v ? 42 : 40,
        width: v ? 76 : 56,
        height: v ? 12 : 16,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        text: 'Seu texto aqui',
        style: {
          fontFamily: 'sans',
          fontSizeCqw: v ? 6.4 : 3.4,
          fontWeight: 700,
          lineHeight: 1.15,
          textAlign: 'center',
          color: '#ffffff',
          textShadow: true,
        },
        anim: baseAnim,
      };
    case 'badge':
      return {
        id: makeId('ly'),
        name: 'Selo',
        kind: 'badge',
        x: v ? 24 : 36,
        y: v ? 26 : 24,
        width: v ? 52 : 28,
        height: v ? 4.4 : 6.6,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        text: 'DESTAQUE',
        style: {
          fontFamily: 'sans',
          fontSizeCqw: v ? 3.1 : 1.4,
          fontWeight: 700,
          uppercase: true,
          letterSpacingEm: 0.22,
          textAlign: 'center',
          color: '#bfdbfe',
          bgColor: '#2563eb',
          bgOpacity: 0.28,
          borderColor: 'rgba(147,197,253,0.45)',
          borderWidth: 1,
          borderRadius: 999,
        },
        anim: makeAnim('fade', 0, 'none'),
      };
    case 'shape':
      return {
        id: makeId('ly'),
        name: 'Cartão / Forma',
        kind: 'shape',
        x: v ? 12 : 24,
        y: v ? 32 : 26,
        width: v ? 76 : 52,
        height: v ? 28 : 44,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        style: {
          shapeVariant: 'rect',
          bgColor: '#0f172a',
          bgOpacity: 0.5,
          backdropBlurPx: 14,
          borderColor: 'rgba(255,255,255,0.2)',
          borderWidth: 1,
          borderRadius: 24,
        },
        anim: makeAnim('fade', 0, 'none'),
      };
    case 'graphic':
      return createGraphicLayer('chr-cruz-gloria', format, zIndex);
    case 'image':
      return {
        id: makeId('ly'),
        name: 'Imagem',
        kind: 'image',
        x: v ? 16 : 30,
        y: v ? 28 : 22,
        width: v ? 68 : 40,
        height: v ? 30 : 48,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        mediaId: null,
        mediaKind: 'image',
        style: {
          mediaFit: 'cover',
          borderRadius: 20,
          boxShadow: true,
        },
        anim: makeAnim('zoom', 100, 'none'),
      };
    case 'video':
      return {
        id: makeId('ly'),
        name: 'Vídeo em loop',
        kind: 'video',
        x: v ? 14 : 28,
        y: v ? 28 : 22,
        width: v ? 72 : 44,
        height: v ? 30 : 48,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        mediaId: null,
        mediaKind: 'video',
        style: {
          mediaFit: 'cover',
          borderRadius: 20,
          boxShadow: true,
        },
        anim: makeAnim('fade', 0, 'none'),
      };
    case 'pix-qr':
      return {
        id: makeId('ly'),
        name: 'PIX QR Code',
        kind: 'pix-qr',
        guidedRole: 'pix',
        x: v ? 18 : 60,
        y: v ? 34 : 18,
        width: v ? 64 : 30,
        height: v ? 36 : 64,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        pixUseGlobal: true,
        pixCaption: 'Aponte a câmera do app do banco',
        pixShowKeyText: true,
        style: {
          fontFamily: 'sans',
          fontSizeCqw: v ? 3.0 : 1.3,
          color: '#064e3b',
          bgColor: '#ffffff',
          bgOpacity: 0.98,
          borderColor: '#34d399',
          borderWidth: 2,
          borderRadius: 26,
          boxShadow: true,
        },
        anim: makeAnim('zoom', 140, 'none'),
      };
    case 'instagram-qr':
      return {
        id: makeId('ly'),
        name: 'Instagram QR',
        kind: 'instagram-qr',
        guidedRole: 'instagram',
        x: v ? 18 : 60,
        y: v ? 34 : 18,
        width: v ? 64 : 30,
        height: v ? 36 : 64,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        igUseGlobal: true,
        igCaption: 'Aponte a câmera do celular',
        style: {
          fontFamily: 'sans',
          fontSizeCqw: v ? 3.0 : 1.3,
          color: '#831843',
          bgColor: '#ffffff',
          bgOpacity: 0.98,
          borderColor: '#f472b6',
          borderWidth: 2,
          borderRadius: 26,
          boxShadow: true,
        },
        anim: makeAnim('pop', 140, 'none'),
      };
    case 'countdown':
      return {
        id: makeId('ly'),
        name: 'Contagem regressiva',
        kind: 'countdown',
        guidedRole: 'countdown',
        x: v ? 10 : 20,
        y: v ? 40 : 38,
        width: v ? 80 : 60,
        height: v ? 15 : 24,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        countdownMode: 'duration',
        countdownDurationSec: 300,
        countdownTargetTime: '19:30',
        countdownFinishText: 'COMEÇANDO AGORA',
        style: {
          fontFamily: 'mono',
          fontSizeCqw: v ? 14 : 9.2,
          fontWeight: 700,
          textAlign: 'center',
          color: '#ffffff',
          textShadow: true,
        },
        anim: makeAnim('zoom', 100, 'breathe', 5),
      };
    case 'agenda':
      return {
        id: makeId('ly'),
        name: 'Agenda do culto',
        kind: 'agenda',
        guidedRole: 'agenda',
        x: v ? 8 : 30,
        y: v ? 32 : 20,
        width: v ? 84 : 46,
        height: v ? 46 : 60,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        agendaTitle: 'Programação',
        agendaItems: [
          { id: makeId('ag'), time: '19H00', label: 'Abertura e Oração' },
          { id: makeId('ag'), time: '19H15', label: 'Louvor e Adoração' },
          { id: makeId('ag'), time: '20H00', label: 'Palavra' },
        ],
        style: {
          fontFamily: 'sans',
          fontSizeCqw: v ? 3.5 : 1.7,
          color: '#ffffff',
          accentColor: '#93c5fd',
          bgColor: '#0f172a',
          bgOpacity: 0.5,
          backdropBlurPx: 14,
          borderColor: 'rgba(255,255,255,0.2)',
          borderWidth: 1,
          borderRadius: 24,
        },
        anim: makeAnim('rise', 140, 'none'),
      };
    case 'logo':
      return {
        id: makeId('ly'),
        name: 'Logotipo da igreja',
        kind: 'logo',
        x: v ? 36 : 42,
        y: v ? 12 : 10,
        width: v ? 28 : 16,
        height: v ? 10 : 14,
        rotation: 0,
        opacity: 0.92,
        zIndex,
        visible: true,
        locked: false,
        style: { mediaFit: 'contain' },
        anim: makeAnim('fade', 0, 'none'),
      };
    case 'ticker':
      return {
        id: makeId('ly'),
        name: 'Letreiro deslizante',
        kind: 'ticker',
        guidedRole: 'ticker',
        x: 0,
        y: v ? 88 : 90,
        width: 100,
        height: v ? 5.5 : 9.5,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        text: 'SEJAM BEM-VINDOS  ·  CULTO DE DOMINGO ÀS 19H  ·  SIGA NOSSO INSTAGRAM',
        tickerSpeedSec: 22,
        tickerDirection: 'left',
        style: {
          fontFamily: 'sans',
          fontSizeCqw: v ? 3.1 : 1.5,
          fontWeight: 700,
          uppercase: true,
          letterSpacingEm: 0.16,
          color: '#ffffff',
          bgColor: '#1d4ed8',
          bgOpacity: 0.92,
        },
        anim: NO_ANIM,
      };
    case 'effect':
      return createEffectLayer('flare-gold', format, zIndex);
  }
}

export function createEffectLayer(
  variant: StudioFxLayerVariant,
  format: StudioFormat,
  zIndex: number,
  customColor?: string
): StudioLayer {
  const v = format === '9:16';
  const meta = STUDIO_FX_VARIANT_META[variant];
  const isFullBackdropFx =
    variant === 'smoke-bottom' ||
    variant === 'smoke-wisps' ||
    variant === 'embers-front' ||
    variant === 'stars-front';
  const width = isFullBackdropFx ? 100 : variant === 'flare-anamorphic' ? 96 : v ? 56 : 42;
  const height =
    variant === 'smoke-bottom'
      ? 42
      : variant === 'flare-anamorphic'
        ? 16
        : isFullBackdropFx
          ? 70
          : v
            ? 30
            : 36;
  return {
    id: makeId('ly'),
    name: meta.label,
    kind: 'effect',
    x: isFullBackdropFx || variant === 'flare-anamorphic' ? Math.round((100 - width) / 2) : 28,
    y: variant === 'smoke-bottom' ? 58 : variant === 'spotlight-cone' ? 0 : 28,
    width,
    height,
    rotation: 0,
    opacity: 0.92,
    zIndex,
    visible: true,
    locked: false,
    style: {
      blendMode: meta.defaultBlend,
      fxVariant: variant,
      fxColor: customColor ?? meta.defaultColor,
      fxIntensity: 1,
    },
    anim: makeAnim('fade', 80, 'pulse', 5.2),
  };
}

export function createGraphicLayer(
  graphicId: string,
  format: StudioFormat,
  zIndex: number,
  accentColor = '#fbbf24'
): StudioLayer {
  const v = format === '9:16';
  const item = getStudioGraphicById(graphicId);
  const baseW = item ? item.defaultW : 18;
  const baseH = item ? item.defaultH : 22;
  const width = v ? Math.min(92, Math.round(baseW * 1.35)) : baseW;
  const height = v ? Math.min(82, Math.round(baseH * 0.78)) : baseH;
  return {
    id: makeId('ly'),
    name: item?.name ?? 'Elemento vetorial',
    kind: 'graphic',
    graphicId,
    x: Math.max(4, Math.round((100 - width) / 2)),
    y: Math.max(6, Math.round((100 - height) / 2)),
    width,
    height,
    rotation: 0,
    opacity: item?.category === 'molduras' ? 0.55 : 0.95,
    zIndex,
    visible: true,
    locked: false,
    style: {
      color: accentColor,
      graphicFillMode: 'solid',
      graphicGradient: [accentColor, '#ffffff'],
    },
    anim: makeAnim('zoom', 60, 'none'),
  };
}

