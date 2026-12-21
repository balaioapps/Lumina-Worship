export type StudioFormat = '16:9' | '9:16';

export type StudioArtCategory =
  | 'aviso'
  | 'evento'
  | 'culto'
  | 'pix'
  | 'instagram'
  | 'contagem'
  | 'agenda'
  | 'boas-vindas'
  | 'versiculo'
  | 'ministerio';

export type StudioLayerKind =
  | 'text'
  | 'badge'
  | 'shape'
  | 'image'
  | 'video'
  | 'pix-qr'
  | 'instagram-qr'
  | 'countdown'
  | 'agenda'
  | 'logo'
  | 'ticker';

export type StudioGuidedRole =
  | 'badge'
  | 'headline'
  | 'subtitle'
  | 'dateTime'
  | 'body'
  | 'cta'
  | 'location'
  | 'verse'
  | 'pix'
  | 'instagram'
  | 'countdown'
  | 'agenda'
  | 'ticker';

export type StudioFontFamily =
  | 'sans'
  | 'serif'
  | 'classic'
  | 'script'
  | 'mono';

export type StudioEntranceAnim =
  | 'none'
  | 'fade'
  | 'rise'
  | 'slide-left'
  | 'slide-right'
  | 'zoom'
  | 'blur-in'
  | 'pop';

export type StudioLoopAnim =
  | 'none'
  | 'float'
  | 'pulse'
  | 'breathe'
  | 'sway'
  | 'shimmer'
  | 'drift';

export type StudioTransition = 'fade' | 'slide' | 'zoom' | 'none';

export type StudioBgKind = 'theme' | 'gradient' | 'solid' | 'media';

export type StudioShapeVariant = 'rect' | 'circle' | 'line' | 'pill-frame' | 'ring';

export interface StudioBackground {
  kind: StudioBgKind;
  /** Used when kind === 'theme' (Lumina THEME_PRESETS id) */
  themeId: string;
  /** Used when kind === 'solid' */
  solidColor: string;
  /** Used when kind === 'gradient' */
  gradientColors: [string, string, string?];
  gradientAngle: number; // degrees
  gradientStyle: 'linear' | 'radial';
  gradientAnimated: boolean;
  /** Used when kind === 'media' (IndexedDB mediaStorage id) */
  mediaId: string | null;
  mediaKind?: 'image' | 'video';
  mediaFit?: 'cover' | 'contain';
  /** Overlay scrim darkness 0..0.9 */
  scrimOpacity: number;
  /** Optional blur 0..24 px */
  blurPx: number;
  /** Motion speed multiplier 0.25..2.0 */
  motionSpeed: number;
}

export interface StudioLayerStyle {
  fontFamily?: StudioFontFamily;
  /** Font size in cqw units (relative to canvas width) */
  fontSizeCqw?: number;
  fontWeight?: 400 | 500 | 600 | 700 | 800;
  italic?: boolean;
  uppercase?: boolean;
  textAlign?: 'left' | 'center' | 'right';
  letterSpacingEm?: number;
  lineHeight?: number;
  color?: string;
  textShadow?: boolean;
  /** Container / card background */
  bgColor?: string;
  bgOpacity?: number; // 0..1
  backdropBlurPx?: number;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number; // in px at 1000px base (scaled with cqw)
  paddingCqw?: number;
  boxShadow?: boolean;
  /** Shape specific */
  shapeVariant?: StudioShapeVariant;
  accentColor?: string;
  /** Media fit */
  mediaFit?: 'cover' | 'contain';
}

export interface StudioLayerAnim {
  entrance: StudioEntranceAnim;
  entranceDelayMs: number;
  entranceDurationMs: number;
  loop: StudioLoopAnim;
  /** Loop cycle speed in seconds */
  loopDurationSec: number;
}

export interface StudioAgendaItem {
  id: string;
  time: string;
  label: string;
  detail?: string;
}

export interface StudioLayer {
  id: string;
  name: string;
  kind: StudioLayerKind;
  /** When set, appears cleanly in Modo Guiado */
  guidedRole?: StudioGuidedRole;
  /** Percentage geometry (0..100) relative to canvas width/height */
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  opacity: number; // 0..1
  zIndex: number;
  visible: boolean;
  locked: boolean;
  /** Primary text content (text, badge, ticker, countdown label, etc.) */
  text?: string;
  /** Media id from IndexedDB (image / video layers) */
  mediaId?: string | null;
  mediaKind?: 'image' | 'video';
  /** PIX block options */
  pixUseGlobal?: boolean;
  pixKeyOverride?: string;
  pixMerchantOverride?: string;
  pixCityOverride?: string;
  pixCaption?: string;
  pixShowKeyText?: boolean;
  /** Instagram block options */
  igUseGlobal?: boolean;
  igHandleOverride?: string;
  igCaption?: string;
  /** Countdown block options */
  countdownMode?: 'duration' | 'target-time';
  countdownDurationSec?: number;
  countdownTargetTime?: string; // HH:MM
  countdownFinishText?: string;
  /** Agenda block options */
  agendaItems?: StudioAgendaItem[];
  agendaTitle?: string;
  /** Ticker options */
  tickerSpeedSec?: number;
  tickerDirection?: 'left' | 'right';
  /** Style & motion */
  style: StudioLayerStyle;
  anim: StudioLayerAnim;
}

export interface StudioArt {
  id: string;
  name: string;
  category: StudioArtCategory;
  format: StudioFormat;
  accentColor: string;
  background: StudioBackground;
  layers: StudioLayer[];
  /** Default time in seconds when played inside a loop playlist */
  defaultDurationSec: number;
  transition: StudioTransition;
  createdAt: number;
  updatedAt: number;
}

export interface StudioPlaylistItem {
  id: string;
  artId: string;
  durationSec: number;
  transition?: StudioTransition;
}

export interface StudioPlaylist {
  id: string;
  name: string;
  format: StudioFormat;
  items: StudioPlaylistItem[];
  repeat: boolean;
  defaultTransition: StudioTransition;
  createdAt: number;
  updatedAt: number;
}

export interface StudioArtRecord {
  id: string;
  draft: StudioArt;
  /** Immutable snapshot available inside the main Lumina program */
  published: StudioArt | null;
  publishedAt: number | null;
  updatedAt: number;
}

export interface StudioPlaylistRecord {
  id: string;
  draft: StudioPlaylist;
  /** Immutable snapshot available inside the main Lumina program */
  published: StudioPlaylist | null;
  publishedAt: number | null;
  updatedAt: number;
}

export interface StudioCatalogState {
  arts: StudioArtRecord[];
  playlists: StudioPlaylistRecord[];
}

export interface StudioLiveLoopState {
  active: boolean;
  paused: boolean;
  playlistId: string | null;
  playlistName: string;
  format: StudioFormat;
  currentIndex: number;
  totalItems: number;
  slideStartedAt: number;
  durationSec: number;
}

export const STUDIO_CATEGORY_LABELS: Record<StudioArtCategory, string> = {
  aviso: 'Aviso',
  evento: 'Evento',
  culto: 'Culto Especial',
  pix: 'PIX Oferta',
  instagram: 'Instagram',
  contagem: 'Contagem',
  agenda: 'Agenda',
  'boas-vindas': 'Boas-Vindas',
  versiculo: 'Versículo',
  ministerio: 'Ministério',
};

export const STUDIO_ENTRANCE_LABELS: Record<StudioEntranceAnim, string> = {
  none: 'Nenhuma',
  fade: 'Esmaecer',
  rise: 'Subir suave',
  'slide-left': 'Entrar da esquerda',
  'slide-right': 'Entrar da direita',
  zoom: 'Zoom suave',
  'blur-in': 'Desfocar e revelar',
  pop: 'Salto elástico',
};

export const STUDIO_LOOP_LABELS: Record<StudioLoopAnim, string> = {
  none: 'Parado',
  float: 'Flutuar',
  pulse: 'Pulso suave',
  breathe: 'Respirar (escala)',
  sway: 'Balanço leve',
  shimmer: 'Brilho vivo',
  drift: 'Deriva lenta',
};

export const STUDIO_TRANSITION_LABELS: Record<StudioTransition, string> = {
  fade: 'Esmaecer',
  slide: 'Deslizar',
  zoom: 'Zoom suave',
  none: 'Corte direto',
};

export const STUDIO_FONT_LABELS: Record<StudioFontFamily, string> = {
  sans: 'Plus Jakarta Sans',
  serif: 'Playfair Display',
  classic: 'Cinzel',
  script: 'Dancing Script',
  mono: 'JetBrains Mono',
};

export const STUDIO_COLOR_PALETTES: Array<{
  id: string;
  name: string;
  accent: string;
  gradient: [string, string, string];
  text: string;
  muted: string;
  themeId: string;
}> = [
  {
    id: 'noite-azul',
    name: 'Azul Celestial',
    accent: '#60a5fa',
    gradient: ['#050b18', '#0d2552', '#173e82'],
    text: '#f8fafc',
    muted: '#cbd5e1',
    themeId: 'cmg-cruz-azul-celestial',
  },
  {
    id: 'ouro-gloria',
    name: 'Ouro & Âmbar',
    accent: '#fbbf24',
    gradient: ['#120a03', '#3b2106', '#6b3b09'],
    text: '#fffbeb',
    muted: '#fde68a',
    themeId: 'cmg-cruz-gloria-dourada',
  },
  {
    id: 'esmeralda',
    name: 'Esmeralda',
    accent: '#34d399',
    gradient: ['#03110d', '#063729', '#0a5a42'],
    text: '#ecfdf5',
    muted: '#a7f3d0',
    themeId: 'aurora-esmeralda',
  },
  {
    id: 'carmesim',
    name: 'Vinho & Luz',
    accent: '#fb7185',
    gradient: ['#140307', '#4c0d1f', '#7f1d35'],
    text: '#fff1f2',
    muted: '#fecdd3',
    themeId: 'cmg-cruz-calvario',
  },
  {
    id: 'ardosia-led',
    name: 'Minimal LED',
    accent: '#e2e8f0',
    gradient: ['#070a0f', '#141c28', '#243244'],
    text: '#f8fafc',
    muted: '#cbd5e1',
    themeId: 'cmg-cruz-minimal-led',
  },
  {
    id: 'fogo-vivo',
    name: 'Fogo & Cobre',
    accent: '#fb923c',
    gradient: ['#140602', '#521a06', '#9a3412'],
    text: '#fff7ed',
    muted: '#fed7aa',
    themeId: 'cmg-fogo-espirito',
  },
];
