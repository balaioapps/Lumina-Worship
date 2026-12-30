import {
  readPsd,
  type Color,
  type Layer,
  type LayerEffectGradientOverlay,
  type LayerEffectsInfo,
  type Psd,
} from 'ag-psd';
import { collectPsdEntriesFromFiles, isValidPsdBuffer } from './studioPsdZipExtractor';
import {
  loadPresentationMediaMeta,
  saveMediaBlob,
  savePresentationMediaMeta,
} from './mediaStorage';
import { resolveStudioFontCss, resolveStudioFontLabel } from '../data/studioFonts';
import { detectFontGlyphIssue } from './studioFontCoverage';
import { matchClosestStudioFormat } from './studioFormats';
import { normalizeTextAccentRuns } from './studioTextRuns';
import {
  findMatchingUserFontByPsdName,
  getPsdFontOverride,
  normalizePsdFontKey,
} from './userFontLibrary';
import type {
  StudioArt,
  StudioArtRecord,
  StudioBlendMode,
  StudioFontFamily,
  StudioFormat,
  StudioLayer,
  StudioLayerStyle,
  StudioPsdTextData,
  StudioTextAccentRun,
} from '../types/studio';

export type PsdImportMode = 'fidelity' | 'editable';

export interface PsdFontReportEntry {
  psdFontName: string;
  mappedFont: StudioFontFamily;
  mappedLabel: string;
  status: 'exact' | 'user' | 'fallback' | 'glyph-gap';
  reason?: string;
  layerCount: number;
}

export interface PsdFidelitySummary {
  clippingMasks: number;
  layerMasks: number;
  groupsComposited: number;
  effectsBaked: number;
}

export interface PsdImportProgress {
  phase: 'reading' | 'parsing' | 'rendering-layers' | 'saving' | 'done';
  current: number;
  total: number;
  label: string;
}

export interface PsdImportResult {
  records: StudioArtRecord[];
  stats: {
    fileName: string;
    format: StudioFormat;
    width: number;
    height: number;
    imageLayers: number;
    textLayers: number;
    mediaCount: number;
    fidelity?: PsdFidelitySummary;
  }[];
  errors: { fileName: string; message: string }[];
  discardedCount?: number;
  fonts?: PsdFontReportEntry[];
  fidelity?: PsdFidelitySummary;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function clamp255(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function toHexByte(v: number): string {
  return clamp255(v).toString(16).padStart(2, '0').toUpperCase();
}

function hsbToRgb(h: number, s: number, b: number): [number, number, number] {
  const hue = ((h % 360) + 360) % 360;
  const sat = s > 1 ? s / 100 : s;
  const bri = b > 1 ? b / 100 : b;
  const c = bri * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = bri - c;
  let r1 = 0, g1 = 0, b1 = 0;
  if (hue < 60) [r1, g1, b1] = [c, x, 0];
  else if (hue < 120) [r1, g1, b1] = [x, c, 0];
  else if (hue < 180) [r1, g1, b1] = [0, c, x];
  else if (hue < 240) [r1, g1, b1] = [0, x, c];
  else if (hue < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return [(r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255];
}

function psdColorToHex(color: Color | undefined): string | null {
  if (!color || typeof color !== 'object') return null;
  const c = color as unknown as Record<string, number>;
  if (typeof c.r === 'number' && typeof c.g === 'number' && typeof c.b === 'number') {
    return `#${toHexByte(c.r)}${toHexByte(c.g)}${toHexByte(c.b)}`;
  }
  if (typeof c.fr === 'number' && typeof c.fg === 'number' && typeof c.fb === 'number') {
    return `#${toHexByte(c.fr * 255)}${toHexByte(c.fg * 255)}${toHexByte(c.fb * 255)}`;
  }
  if (typeof c.h === 'number' && typeof c.s === 'number' && typeof c.b === 'number') {
    const [r, g, b] = hsbToRgb(c.h, c.s, c.b);
    return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
  }
  if (
    typeof c.c === 'number' &&
    typeof c.m === 'number' &&
    typeof c.y === 'number' &&
    typeof c.k === 'number'
  ) {
    const cc = c.c > 1 ? c.c / 100 : c.c;
    const cm = c.m > 1 ? c.m / 100 : c.m;
    const cy = c.y > 1 ? c.y / 100 : c.y;
    const ck = c.k > 1 ? c.k / 100 : c.k;
    return `#${toHexByte(255 * (1 - cc) * (1 - ck))}${toHexByte(255 * (1 - cm) * (1 - ck))}${toHexByte(255 * (1 - cy) * (1 - ck))}`;
  }
  if (typeof c.k === 'number') {
    const lum = 255 - (c.k > 1 ? (c.k / 100) * 255 : c.k * 255);
    return `#${toHexByte(lum)}${toHexByte(lum)}${toHexByte(lum)}`;
  }
  return null;
}

function mapStudioFormat(w: number, h: number): StudioFormat {
  return matchClosestStudioFormat(w, h);
}

function mapStudioBlendMode(mode: string | undefined): StudioBlendMode {
  switch ((mode ?? 'normal').toLowerCase()) {
    case 'screen':
    case 'linear dodge':
    case 'plus lighter':
      return 'screen';
    case 'overlay':
      return 'overlay';
    case 'multiply':
    case 'darken':
      return 'multiply';
    case 'soft light':
    case 'hard light':
      return 'soft-light';
    case 'lighten':
      return 'lighten';
    case 'color dodge':
      return 'color-dodge';
    default:
      return 'normal';
  }
}

function mapCanvasCompositeOp(mode: string | undefined): GlobalCompositeOperation {
  switch ((mode ?? 'normal').toLowerCase()) {
    case 'screen':
      return 'screen';
    case 'linear dodge':
      return 'lighter';
    case 'color dodge':
      return 'color-dodge';
    case 'multiply':
      return 'multiply';
    case 'darken':
      return 'darken';
    case 'lighten':
      return 'lighten';
    case 'overlay':
      return 'overlay';
    case 'soft light':
      return 'soft-light';
    case 'hard light':
      return 'hard-light';
    case 'luminosity':
      return 'luminosity';
    case 'hue':
      return 'hue';
    case 'saturation':
      return 'saturation';
    case 'color':
      return 'color';
    case 'difference':
      return 'difference';
    case 'exclusion':
      return 'exclusion';
    default:
      return 'source-over';
  }
}

export function mapPsdFontToStudio(
  psdFontName: string | undefined,
  fauxItalic = false
): { fontFamily: StudioFontFamily; weight: StudioLayerStyle['fontWeight']; italic: boolean } {
  const raw = (psdFontName ?? '').toLowerCase();
  const italic = fauxItalic || raw.includes('italic') || raw.includes('oblique');

  let weight: StudioLayerStyle['fontWeight'] = 400;
  if (raw.includes('extralight') || raw.includes('extra-light') || raw.includes('extra light') || raw.includes('ultralight') || raw.includes('ultra-light') || raw.includes('semilight') || raw.includes('semi-light') || raw.includes('thin') || raw.includes('light') || raw.includes('book')) weight = 300;
  else if (raw.includes('black') || raw.includes('heavy') || raw.includes('ultra') || raw.includes('super')) weight = 900;
  else if (raw.includes('extrabold') || raw.includes('extra-bold') || raw.includes('extra')) weight = 800;
  else if (raw.includes('demibold') || raw.includes('semibold') || raw.includes('semi') || raw.includes('demi')) weight = 600;
  else if (raw.includes('bold')) weight = 700;
  else if (raw.includes('medium')) weight = 500;

  // Real uploaded ultra-condensed display (TuskerGrotesk, Akhand)
  if (raw.includes('tusker')) {
    if (raw.includes('2800')) return { fontFamily: 'tusker-narrow', weight: 800, italic };
    if (raw.includes('3800')) return { fontFamily: 'tusker-narrow', weight: 900, italic };
    if (raw.includes('5800')) return { fontFamily: 'tusker-wide', weight: 900, italic };
    if (raw.includes('5500') || raw.includes('medium')) return { fontFamily: 'tusker-4800', weight: 500, italic };
    if (raw.includes('3600') || raw.includes('semi')) return { fontFamily: 'tusker-4800', weight: 600, italic };
    if (raw.includes('3700') || raw.includes('bold')) return { fontFamily: 'tusker-4800', weight: 700, italic };
    return { fontFamily: 'tusker-4800', weight: 900, italic };
  }
  if (raw.includes('akhand')) {
    if (raw.includes('black') || raw.includes('heavy') || raw.includes('ultra')) {
      return { fontFamily: 'akhand', weight: 900, italic };
    }
    return { fontFamily: 'antonio', weight: raw.includes('light') || raw.includes('thin') ? 300 : raw.includes('bold') ? 700 : 400, italic: false };
  }
  if (raw.includes('humane') || raw.includes('bonwick')) {
    const w: StudioLayerStyle['fontWeight'] =
      raw.includes('super') || raw.includes('black') || raw.includes('bold')
        ? 900
        : raw.includes('semi')
          ? 800
          : 700;
    return { fontFamily: 'big-shoulders', weight: w, italic };
  }

  // Real uploaded ultra-wide extended geometric display (MonumentExtended, StretchPro, StrretchSans)
  if (raw.includes('monument')) {
    const w: StudioLayerStyle['fontWeight'] =
      raw.includes('ultra') || raw.includes('black') || raw.includes('bold') ? 900 : 400;
    return { fontFamily: 'monument', weight: w, italic };
  }
  if (raw.includes('stretch') || raw.includes('strretch')) {
    return { fontFamily: 'stretch-pro', weight: 400, italic };
  }
  if (raw.includes('unbounded')) {
    return { fontFamily: 'unbounded', weight: raw.includes('light') ? 300 : raw.includes('ultra') || raw.includes('black') ? 900 : 400, italic };
  }

  // Exact bundled Google Fonts present in PSDs
  if (raw.includes('sora')) {
    return { fontFamily: 'sora', weight: Math.max(400, Math.min(800, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('robotomono') || raw.includes('roboto mono') || raw.includes('roboto-mono')) {
    return { fontFamily: 'roboto-mono', weight: Math.max(400, Math.min(700, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('antonellie')) {
    return { fontFamily: 'billy-ohio', weight: 400, italic: false };
  }
  if (raw.includes('anton')) return { fontFamily: 'anton', weight: 400, italic };
  if (raw.includes('bebas') || raw.includes('guldenz')) return { fontFamily: 'bebas', weight: 400, italic };
  if (raw.includes('oswald')) return { fontFamily: 'oswald', weight: weight >= 600 ? 700 : 500, italic };
  if (raw.includes('archivo')) return { fontFamily: 'archivo-black', weight: 400, italic };
  if (raw.includes('barlow')) return { fontFamily: 'barlow-condensed', weight: Math.max(400, Math.min(800, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('montserrat')) return { fontFamily: 'montserrat', weight, italic };
  if (raw.includes('poppins')) return { fontFamily: 'poppins', weight: Math.max(400, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('raleway')) return { fontFamily: 'raleway', weight: Math.max(400, Math.min(800, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('outfit')) return { fontFamily: 'outfit', weight: Math.max(400, Math.min(800, weight)) as StudioLayerStyle['fontWeight'], italic };

  // Kids / playful rounded display (real KomikaTitle-Axis + HappySeason/Kidsco fallback)
  if (raw.includes('komika')) {
    return { fontFamily: 'komika-title', weight: 400, italic };
  }
  if (raw.includes('happyseason') || raw.includes('kidsco') || raw.includes('fredoka')) {
    return { fontFamily: 'fredoka', weight: raw.includes('black') ? 700 : 600, italic };
  }

  // Real bundled Gotham family (Book/Medium/Bold/Black + Rounded + XNarrow — full PT & digits)
  if (raw.includes('gotham')) {
    const family: StudioFontFamily = raw.includes('rounded')
      ? 'gotham-rounded'
      : raw.includes('xnarrow') || raw.includes('narrow')
        ? 'gotham-xnarrow'
        : 'gotham';
    return { fontFamily: family, weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('urbane')) {
    const w: StudioLayerStyle['fontWeight'] = italic
      ? 300
      : raw.includes('bold') && !raw.includes('demi')
        ? 700
        : raw.includes('demi') || raw.includes('semi')
          ? 600
          : 500;
    return { fontFamily: 'urbane', weight: w, italic };
  }
  if (raw.includes('myriad')) {
    const w: StudioLayerStyle['fontWeight'] = raw.includes('bold') && !raw.includes('semi') ? 700 : raw.includes('semi') ? 600 : 400;
    return { fontFamily: 'myriad-pro', weight: w, italic };
  }
  // Exact bundled extra-pack fonts
  if (raw.includes('segoe') && !raw.includes('script')) {
    const segW = raw.includes('black') ? 900 : weight === 800 ? 900 : Math.max(300, Math.min(900, weight));
    return { fontFamily: 'segoe-ui', weight: segW as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('futura')) {
    return { fontFamily: 'futura-lt', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('roboto')) {
    if (raw.includes('slab')) return { fontFamily: 'roboto-slab', weight: Math.max(300, Math.min(700, weight)) as StudioLayerStyle['fontWeight'], italic };
    if (raw.includes('condensed')) return { fontFamily: 'roboto-condensed', weight: Math.max(300, Math.min(700, weight)) as StudioLayerStyle['fontWeight'], italic };
    return { fontFamily: 'roboto', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('sourcesans') || raw.includes('source sans')) {
    return { fontFamily: 'source-sans-pro', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('sofiapro') || raw.includes('sofia pro')) {
    return { fontFamily: 'sofia-pro', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('ubuntu')) {
    return { fontFamily: raw.includes('condensed') ? 'ubuntu-condensed' : 'ubuntu', weight: Math.max(300, Math.min(700, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('quicksand')) return { fontFamily: 'quicksand', weight: Math.max(300, Math.min(700, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('exo')) return { fontFamily: 'exo', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('ptsans') || raw.includes('pt sans')) return { fontFamily: 'pt-sans', weight: Math.max(400, Math.min(700, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('klavika')) return { fontFamily: 'klavika-ch', weight: Math.max(300, Math.min(700, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('termina')) return { fontFamily: 'termina', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('titillium')) return { fontFamily: 'titillium', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('gentona')) return { fontFamily: 'gentona', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('geogrotesque')) return { fontFamily: 'geogrotesque', weight: Math.max(300, Math.min(700, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('avantgard')) return { fontFamily: 'avantgarde', weight: 400, italic };
  if (raw.includes('benguiat')) return { fontFamily: 'itc-benguiat', weight: 700, italic };
  if (raw.includes('freestyle')) return { fontFamily: 'freestyle-script', weight: 400, italic: false };
  if (raw.includes('amatic')) return { fontFamily: 'amatic-sc', weight: weight >= 600 ? 700 : 400, italic: false };
  if (raw.includes('cocogoose')) return { fontFamily: 'cocogoose', weight: 400, italic };
  if (raw.includes('cocogothic') || raw.includes('coco gothic')) return { fontFamily: 'coco-gothic', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('hipster')) return { fontFamily: 'hipster-script-pro', weight: 400, italic: false };
  if (raw.includes('aleo')) return { fontFamily: 'aleo', weight: Math.max(300, Math.min(700, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('alegreya')) return { fontFamily: 'alegreya-sans', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('kanit')) return { fontFamily: 'kanit', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('studiogothic') || raw.includes('studio gothic')) return { fontFamily: 'studio-gothic', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('unisans') || raw.includes('uni sans')) return { fontFamily: 'uni-sans', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };

  if (raw.includes('graphik') || raw.includes('neuemontreal') || raw.includes('stara')) {
    return { fontFamily: 'montserrat', weight: Math.max(400, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('kilura')) {
    return { fontFamily: 'dm-serif', weight: 400, italic };
  }
  if (
    raw.includes('aktvariable') ||
    raw.includes('rooftop') ||
    raw.includes('carbona') ||
    raw.includes('exotic') ||
    raw.includes('fanlste')
  ) {
    return { fontFamily: 'outfit', weight: Math.max(400, Math.min(800, weight)) as StudioLayerStyle['fontWeight'], italic };
  }

  // Classic / sacred / titling serifs (real Perpetua + Cinzel fallback)
  if (raw.includes('perpetua')) {
    return { fontFamily: 'perpetua', weight: weight >= 700 ? 700 : 400, italic };
  }
  if (
    raw.includes('cinzel') ||
    raw.includes('trajan') ||
    raw.includes('optim') ||
    (raw.includes('roman') && !raw.includes('montserrat')) ||
    raw.includes('alstoria') ||
    raw.includes('bakerstreet')
  ) {
    if (raw.includes('flourish')) return { fontFamily: 'great-vibes', weight: 400, italic: false };
    return { fontFamily: 'classic', weight: weight >= 700 ? 900 : weight <= 300 ? 400 : 700, italic };
  }

  // Real uploaded high-contrast editorial & display fonts (Dirtyline, Classy Vogue, Vogue)
  if (raw.includes('dirtyline')) {
    return { fontFamily: 'dirtyline', weight: 400, italic };
  }
  if (raw.includes('classyvogue')) {
    return { fontFamily: 'classy-vogue', weight: 400, italic };
  }
  if (raw.includes('vogue')) {
    return { fontFamily: 'vogue', weight: 400, italic };
  }
  if (
    raw.includes('playfair') ||
    raw.includes('chelon') ||
    raw.includes('dahirus') ||
    raw.includes('brume') ||
    raw.includes('bodoni') ||
    raw.includes('didot') ||
    raw.includes('baskerville') ||
    raw.includes('caslon') ||
    raw.includes('times') ||
    raw.includes('georgia') ||
    raw.includes('merriweather')
  ) {
    return { fontFamily: 'serif', weight: weight >= 600 ? Math.min(800, weight) as StudioLayerStyle['fontWeight'] : 600, italic };
  }
  if (raw.includes('cormorant') || raw.includes('garamond') || raw.includes('bookman') || raw.includes('berliana')) {
    return { fontFamily: 'cormorant', weight: weight >= 600 ? 700 : 600, italic };
  }
  if (raw.includes('bekind') || raw.includes('fraunces') || raw.includes('serif') || raw.includes('cooper') || raw.includes('raks')) {
    return { fontFamily: 'fraunces', weight: weight >= 500 ? Math.min(800, weight) as StudioLayerStyle['fontWeight'] : 700, italic };
  }
  if (raw.includes('lora')) return { fontFamily: 'lora', weight: Math.max(400, weight) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('dmserif') || raw.includes('dm serif')) return { fontFamily: 'dm-serif', weight: 400, italic };
  if (raw.includes('abril')) return { fontFamily: 'abril', weight: 400, italic };

  // Signature / brush / luxury scripts
  if (
    raw.includes('blacksignature') ||
    raw.includes('photographsignature') ||
    raw.includes('brittanysignature') ||
    raw.includes('funkysignature') ||
    raw.includes('antrovectra') ||
    raw.includes('clairepalmer') ||
    raw.includes('antrilla') ||
    raw.includes('casella') ||
    raw.includes('aurora') ||
    raw.includes('automali') ||
    raw.includes('afterschool') ||
    raw.includes('lunery') ||
    raw.includes('sunroll') ||
    raw.includes('alex')
  ) {
    return { fontFamily: 'alex-brush', weight: 400, italic: false };
  }
  // Bold hand-brush fonts (distinct from delicate calligraphy like great-vibes)
  if (
    raw.includes('amigosbrush') ||
    raw.includes('fusterdbrush') ||
    raw.includes('bellsmorebrush') ||
    raw.includes('dkcinnabarbrush')
  ) {
    return { fontFamily: 'syabab-brush-script', weight: 400, italic: false };
  }
  if (raw.includes('goldbrush') || raw.includes('gloriantbrush')) {
    return { fontFamily: 'billy-ohio', weight: 400, italic: false };
  }
  if (
    raw.includes('buttain') ||
    raw.includes('script') ||
    raw.includes('vibes') ||
    raw.includes('signature') ||
    raw.includes('brush') ||
    raw.includes('callig') ||
    raw.includes('hand') ||
    raw.includes('allura') ||
    raw.includes('cursive') ||
    raw.includes('amsterdam') ||
    raw.includes('sacramento') ||
    raw.includes('parisienne')
  ) {
    return { fontFamily: 'great-vibes', weight: 400, italic: false };
  }
  if (raw.includes('dancing')) return { fontFamily: 'script', weight: 700, italic: false };
  if (raw.includes('caveat')) return { fontFamily: 'caveat', weight: 700, italic: false };
  if (raw.includes('pacifico')) return { fontFamily: 'pacifico', weight: 400, italic: false };

  // Technical Mono (BBManualMonoProTX, JetBrains Mono, Consolas)
  if (raw.includes('bbmanual') || raw.includes('manualmono')) {
    const w: StudioLayerStyle['fontWeight'] =
      raw.includes('super') || raw.includes('bold') ? 700 : raw.includes('medium') ? 500 : 400;
    return { fontFamily: 'roboto-mono', weight: w, italic };
  }
  if (raw.includes('mono') || raw.includes('jetbrains') || raw.includes('consolas')) {
    return { fontFamily: 'mono', weight: weight >= 600 ? 700 : 500, italic };
  }
  if (raw.includes('depressionist')) {
    return { fontFamily: 'traveling-typewriter', weight: 400, italic };
  }

  // Extra-pack brush, graffiti, vintage & chalk display (all verified full PT accent coverage)
  if (raw.includes('thefridaystroke') || raw.includes('bushcraft') || raw.includes('adventure')) {
    return { fontFamily: 'chasing-embers', weight: 400, italic: false };
  }
  if (raw.includes('autogate')) {
    return { fontFamily: 'the-blacklist', weight: 400, italic: false };
  }
  if (raw.includes('backtoblack') || raw.includes('sandiago') || raw.includes('elrotexbasic') || raw === 'elrotex') {
    return { fontFamily: 'the-blacklist', weight: 400, italic: false };
  }
  if (raw.includes('fusterdbonus') || raw.includes('elrotexswash')) {
    return { fontFamily: 'billy-ohio', weight: 400, italic: false };
  }
  if (raw.includes('soulmate')) {
    return { fontFamily: 'syabab-brush-script', weight: 400, italic: false };
  }
  if (raw.includes('underland')) {
    return { fontFamily: 'brightside-typeface', weight: 400, italic: false };
  }
  if (raw.includes('surfingcapital') || raw.includes('dopestyle')) {
    return { fontFamily: 'edo', weight: 400, italic: false };
  }
  if (raw.includes('fuister') || raw.includes('morsal')) {
    return { fontFamily: 'billy-ohio', weight: 400, italic: false };
  }
  if (raw.includes('buckwheat')) {
    return { fontFamily: 'silver-forte-grunge', weight: 400, italic: false };
  }
  if (raw.includes('fibrevintage')) {
    return { fontFamily: 'silver-forte-grunge', weight: 400, italic: false };
  }
  if (raw.includes('carnivalee')) {
    return { fontFamily: 'face-your-fears', weight: 400, italic: false };
  }
  if (raw.includes('superstarx')) {
    return { fontFamily: 'cocogoose', weight: 400, italic: false };
  }
  if (raw.includes('goodmorningafternoon')) {
    return { fontFamily: 'sunset-hill', weight: 400, italic: false };
  }

  // Extra-pack calligraphic, signature & handwritten scripts (all verified full PT accent coverage)
  if (raw.includes('america')) {
    return { fontFamily: 'autarquica', weight: 400, italic: false };
  }
  if (raw.includes('nickainley')) {
    return { fontFamily: 'autarquica', weight: 400, italic: false };
  }
  if (raw.includes('aqualita')) {
    return { fontFamily: 'arabella', weight: 400, italic: true };
  }
  if (raw.includes('allema')) {
    return { fontFamily: 'challista-script', weight: 400, italic: false };
  }
  if (raw.includes('malina') || raw.includes('rochella')) {
    return { fontFamily: 'hello-august', weight: 400, italic: false };
  }
  if (raw.includes('xtreem')) {
    return { fontFamily: 'alex-brush', weight: 400, italic: false };
  }
  if (raw.includes('androgyne')) {
    return { fontFamily: 'sofia', weight: 400, italic: false };
  }
  if (raw.includes('harbala')) {
    return { fontFamily: 'chasing-embers', weight: 400, italic: false };
  }
  if (raw.includes('parlour') || raw.includes('wakeup')) {
    return { fontFamily: 'hello-august', weight: 400, italic: false };
  }
  if (raw.includes('cheguevara')) {
    return { fontFamily: 'desire-script', weight: 400, italic: false };
  }
  if (raw.includes('goodnight') || raw.includes('oliverquin')) {
    return { fontFamily: 'caveat', weight: 700, italic: false };
  }
  if (raw.includes('thefeeling') || raw.includes('perla')) {
    return { fontFamily: 'buttercup', weight: 400, italic: false };
  }
  if (raw.includes('guthenbloots')) {
    return { fontFamily: 'angelface', weight: 400, italic: false };
  }
  if (raw.includes('mochary')) {
    return { fontFamily: 'finesse', weight: 400, italic: false };
  }
  if (raw.includes('ayearwithoutrain')) {
    return { fontFamily: 'walking-in-sunlight', weight: 400, italic: false };
  }
  if (raw.includes('sweet_pea') || raw.includes('sweetpea')) {
    return { fontFamily: 'strawberry', weight: 400, italic: false };
  }
  if (raw.includes('dkchocolatte') || raw.includes('chocoleta')) {
    return { fontFamily: 'debby', weight: 400, italic: false };
  }
  if (raw.includes('sand-beach') || raw.includes('sandbeach')) {
    return { fontFamily: 'summer-love', weight: 400, italic: false };
  }

  // Extra-pack condensed, geometric, editorial serif & slab fonts
  if (raw.includes('bison')) {
    return { fontFamily: 'barlow-condensed', weight: 700, italic };
  }
  if (raw.includes('moonshiner')) {
    return { fontFamily: 'antonio', weight: 400, italic: true };
  }
  if (raw.includes('niagara')) {
    return { fontFamily: 'big-shoulders', weight: 700, italic };
  }
  if (raw.includes('northead')) {
    return { fontFamily: 'antonio', weight: 700, italic: false };
  }
  if (raw.includes('boldoa') || raw.includes('helvetica-black') || raw.includes('helveticablack')) {
    return { fontFamily: 'archivo-black', weight: 400, italic };
  }
  if (raw.includes('university')) {
    return { fontFamily: 'oswald', weight: 500, italic };
  }
  if (raw.includes('gebody')) {
    return { fontFamily: 'outfit', weight: 700, italic };
  }
  if (raw.includes('maddox')) {
    return { fontFamily: 'simplifica', weight: 400, italic };
  }
  if (raw.includes('expert') || raw.includes('amelia')) {
    return { fontFamily: 'coco-gothic', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('gistupright') || raw.includes('gistline')) {
    return { fontFamily: 'caviar-dreams', weight: 400, italic };
  }
  if (raw.includes('232mksd')) {
    return { fontFamily: 'arciform-sans', weight: 400, italic };
  }
  if (raw.includes('bigjohn')) {
    return { fontFamily: 'cocogoose', weight: 400, italic };
  }
  if (raw === 'adam' || raw.includes('adamcg')) {
    return { fontFamily: 'futura-lt', weight: 500, italic };
  }
  if (raw.includes('kiona')) {
    return { fontFamily: 'coves', weight: 300, italic };
  }
  if (raw.includes('baskoldface')) {
    return { fontFamily: 'sys-baskerville', weight: 400, italic };
  }
  if (raw.includes('nextart')) {
    return { fontFamily: 'montserrat', weight: Math.max(400, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('objectivity')) {
    return { fontFamily: 'sofia-pro', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('cosmonaut')) {
    return { fontFamily: 'exo', weight: 700, italic };
  }
  if (raw.includes('advent')) {
    return { fontFamily: 'raleway', weight: 400, italic };
  }
  if (raw.includes('calibri')) {
    return { fontFamily: 'source-sans-pro', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('arial')) {
    return { fontFamily: 'roboto', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw === 'regular') {
    return { fontFamily: 'anton', weight: 400, italic };
  }
  if (raw.includes('californian')) {
    return { fontFamily: 'lora', weight: Math.max(400, Math.min(700, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('paulslab')) {
    return { fontFamily: 'aleo', weight: 300, italic };
  }
  if (raw.includes('znikomit')) {
    return { fontFamily: 'bitter', weight: Math.max(400, Math.min(700, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('rnscamelia')) {
    return { fontFamily: 'fraunces', weight: Math.max(300, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  if (raw.includes('anaphora')) {
    return { fontFamily: 'cormorant', weight: Math.max(400, Math.min(700, weight)) as StudioLayerStyle['fontWeight'], italic: true };
  }

  if (raw.includes('condensed') || raw.includes('narrow') || raw.includes('compact')) {
    return { fontFamily: 'barlow-condensed', weight: Math.max(400, Math.min(800, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  return { fontFamily: 'sans', weight, italic };
}

interface ResolvedPsdFontMatch {
  fontFamily: StudioFontFamily;
  weight: StudioLayerStyle['fontWeight'];
  italic: boolean;
  status: PsdFontReportEntry['status'];
  reason?: string;
}

const KNOWN_EXACT_FONT_TOKENS = [
  'tusker',
  'akhand',
  'monument',
  'stretch',
  'strretch',
  'unbounded',
  'sora',
  'robotomono',
  'roboto mono',
  'roboto-mono',
  'anton',
  'bebas',
  'oswald',
  'archivo',
  'barlow',
  'komika',
  'fredoka',
  'montserrat',
  'poppins',
  'raleway',
  'outfit',
  'urbane',
  'myriad',
  'perpetua',
  'cinzel',
  'dirtyline',
  'classyvogue',
  'vogue',
  'playfair',
  'cormorant',
  'fraunces',
  'lora',
  'dmserif',
  'dm serif',
  'abril',
  'alexbrush',
  'greatvibes',
  'dancing',
  'caveat',
  'pacifico',
  'jetbrains',
  'consolas',
];

function resolvePsdFontWithUserLibrary(
  psdFontName: string | undefined,
  fauxItalic = false,
  sampleText?: string
): ResolvedPsdFontMatch {
  const baseMapped = mapPsdFontToStudio(psdFontName, fauxItalic);
  const override = getPsdFontOverride(psdFontName);
  if (override) {
    return {
      fontFamily: override,
      weight: baseMapped.weight,
      italic: baseMapped.italic,
      status: 'user',
    };
  }

  const userMatch = findMatchingUserFontByPsdName(psdFontName);
  if (userMatch) {
    return {
      fontFamily: userMatch.id,
      weight: baseMapped.weight,
      italic: baseMapped.italic,
      status: 'user',
    };
  }

  const raw = (psdFontName ?? '').toLowerCase();
  const isKnownExact = KNOWN_EXACT_FONT_TOKENS.some((tok) => raw.includes(tok));
  if (raw.includes('gotham')) {
    return {
      ...baseMapped,
      status: 'glyph-gap',
      reason: 'Gotham embutida não possui números/acentos PT; substituída por Montserrat.',
    };
  }
  if (sampleText) {
    const gap = detectFontGlyphIssue(baseMapped.fontFamily, sampleText, false);
    if (gap && gap.kind === 'missing-glyphs') {
      return {
        ...baseMapped,
        status: 'glyph-gap',
        reason: gap.message,
      };
    }
  }
  return {
    ...baseMapped,
    status: isKnownExact ? 'exact' : 'fallback',
    reason: isKnownExact ? undefined : 'Fonte não embutida no app; substituta automática aplicada.',
  };
}

function releaseCanvas(canvas: HTMLCanvasElement | null | undefined): void {
  if (!canvas) return;
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch {
    // ignore
  }
}

function unitPx(v: unknown): number {
  if (typeof v === 'number') return v;
  if (v && typeof v === 'object' && 'value' in v) {
    return Number((v as { value: number }).value) || 0;
  }
  return 0;
}

function normOpacity(v: number | undefined): number {
  if (typeof v !== 'number') return 1;
  return Math.max(0, Math.min(1, v > 1 ? v / 255 : v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

// ─── Canvas Rendering & Effects Baking ───────────────────────────────────────

export function slugifyTemplateName(raw: string): string {
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\.psd$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned.slice(0, 64) || 'template';
}

function extractDominantPalette(
  canvas: HTMLCanvasElement | null,
  maxColors = 6
): { hex: string; pct: number }[] {
  if (!canvas || canvas.width === 0 || canvas.height === 0) return [];
  const sample = document.createElement('canvas');
  const sw = 72;
  const sh = Math.max(1, Math.round((canvas.height / canvas.width) * sw));
  sample.width = sw;
  sample.height = sh;
  const ctx = sample.getContext('2d');
  if (!ctx) {
    releaseCanvas(sample);
    return [];
  }
  ctx.drawImage(canvas, 0, 0, sw, sh);
  const data = ctx.getImageData(0, 0, sw, sh).data;
  releaseCanvas(sample);
  const buckets = new Map<string, number>();
  let total = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 120) continue;
    // Quantize to 24-step RGB grid to group similar tones
    const r = Math.min(255, Math.round(data[i] / 24) * 24);
    const g = Math.min(255, Math.round(data[i + 1] / 24) * 24);
    const b = Math.min(255, Math.round(data[i + 2] / 24) * 24);
    const hex = `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
    buckets.set(hex, (buckets.get(hex) ?? 0) + 1);
    total++;
  }
  if (total === 0) return [];
  return Array.from(buckets.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxColors)
    .map(([hex, count]) => ({ hex, pct: Math.max(1, Math.round((count / total) * 100)) }));
}

export function canvasToBlob(canvas: HTMLCanvasElement, mime = 'image/webp', quality = 0.88): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Falha ao converter camada em imagem.'));
      },
      mime,
      quality
    );
  });
}

export function downscaleCanvas(src: HTMLCanvasElement, maxEdge = 1600): HTMLCanvasElement {
  const maxDim = Math.max(src.width, src.height);
  if (maxDim <= maxEdge) return src;
  const scale = maxEdge / maxDim;
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(src.width * scale));
  out.height = Math.max(1, Math.round(src.height * scale));
  const ctx = out.getContext('2d');
  if (!ctx) return src;
  ctx.drawImage(src, 0, 0, out.width, out.height);
  return out;
}

/**
 * Returns true if opaque pixels in the canvas already contain real shading/bevel/gradient
 * variation (so we don't accidentally paint a flat ColorOverlay over 3D gold text or shaded art).
 */
function hasColorVariance(src: HTMLCanvasElement): boolean {
  const ctx = src.getContext('2d');
  if (!ctx) return false;
  const w = src.width;
  const h = src.height;
  const stepX = Math.max(1, Math.floor(w / 48));
  const stepY = Math.max(1, Math.floor(h / 48));
  const data = ctx.getImageData(0, 0, w, h).data;

  let minLum = 255;
  let maxLum = 0;
  let minR = 255;
  let maxR = 0;
  let count = 0;

  for (let y = 0; y < h; y += stepY) {
    const rowOff = y * w * 4;
    for (let x = 0; x < w; x += stepX) {
      const idx = rowOff + x * 4;
      if (data[idx + 3] < 200) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
      count++;
    }
  }
  if (count < 12) return false;
  return maxLum - minLum > 32 || maxR - minR > 38;
}

function parseHexWithAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}

function buildCanvasGradientFromPsd(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: {
    type?: string;
    angle?: number;
    scale?: number;
    reverse?: boolean;
    offsetX?: number;
    offsetY?: number;
    colorStops?: { color: Color; location?: number }[];
    opacityStops?: { opacity?: number; location?: number }[];
  }
): CanvasGradient | null {
  const rawStops = opts.colorStops ?? [];
  if (rawStops.length < 2) return null;

  const cx = w * 0.5 + ((opts.offsetX ?? 0) / 100) * w;
  const cy = h * 0.5 + ((opts.offsetY ?? 0) / 100) * h;
  const scaleFactor = Math.max(0.15, Math.min(3, (opts.scale ?? 100) / 100));
  const style = (opts.type ?? 'linear').toLowerCase();

  let grad: CanvasGradient;
  if (style === 'radial') {
    const r = Math.hypot(w, h) * 0.5 * scaleFactor;
    grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, r));
  } else if (style === 'angle' && typeof ctx.createConicGradient === 'function') {
    const startRad = (((opts.angle ?? 90) - 90) * Math.PI) / 180;
    grad = ctx.createConicGradient(startRad, cx, cy);
  } else {
    const rad = (((opts.angle ?? 90) - 90) * Math.PI) / 180;
    const half = Math.hypot(w, h) * 0.5 * scaleFactor;
    grad = ctx.createLinearGradient(
      cx - Math.cos(rad) * half,
      cy - Math.sin(rad) * half,
      cx + Math.cos(rad) * half,
      cy + Math.sin(rad) * half
    );
  }

  const opacityStops = opts.opacityStops ?? [];
  const sampleOpacityAt = (loc: number): number => {
    if (opacityStops.length === 0) return 1;
    const sorted = [...opacityStops].sort((a, b) => (a.location ?? 0) - (b.location ?? 0));
    if (loc <= (sorted[0].location ?? 0)) return normOpacity(sorted[0].opacity);
    const last = sorted[sorted.length - 1];
    if (loc >= (last.location ?? 1)) return normOpacity(last.opacity);
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i];
      const b = sorted[i + 1];
      const la = a.location ?? 0;
      const lb = b.location ?? 1;
      if (loc >= la && loc <= lb) {
        const t = lb > la ? (loc - la) / (lb - la) : 0;
        return normOpacity(a.opacity) * (1 - t) + normOpacity(b.opacity) * t;
      }
    }
    return 1;
  };

  const mapped = rawStops
    .map((cs) => {
      const col = psdColorToHex(cs.color);
      if (!col) return null;
      const rawLoc = Math.max(0, Math.min(1, cs.location ?? 0));
      const loc = opts.reverse ? 1 - rawLoc : rawLoc;
      return { col, loc };
    })
    .filter((item): item is { col: string; loc: number } => Boolean(item))
    .sort((a, b) => a.loc - b.loc);

  if (mapped.length < 2) return null;

  if (style === 'reflected') {
    for (const s of mapped) {
      grad.addColorStop(Math.max(0, Math.min(1, 0.5 - s.loc * 0.5)), parseHexWithAlpha(s.col, sampleOpacityAt(s.loc)));
    }
    for (const s of mapped) {
      grad.addColorStop(Math.max(0, Math.min(1, 0.5 + s.loc * 0.5)), parseHexWithAlpha(s.col, sampleOpacityAt(s.loc)));
    }
  } else {
    for (const s of mapped) {
      grad.addColorStop(s.loc, parseHexWithAlpha(s.col, sampleOpacityAt(s.loc)));
    }
  }

  return grad;
}

function drawBlendedOverlayWithinAlpha(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  srcCanvas: HTMLCanvasElement,
  fillStyle: string | CanvasGradient,
  opacity: number,
  blendMode: string | undefined
): void {
  const op = mapCanvasCompositeOp(blendMode);
  if (op === 'source-over') {
    targetCtx.save();
    targetCtx.globalCompositeOperation = 'source-atop';
    targetCtx.globalAlpha = opacity;
    targetCtx.fillStyle = fillStyle;
    targetCtx.fillRect(0, 0, w, h);
    targetCtx.restore();
    return;
  }

  // Blend overlay against source pixels, then clip cleanly to source alpha
  const temp = document.createElement('canvas');
  temp.width = w;
  temp.height = h;
  const tCtx = temp.getContext('2d');
  if (tCtx) {
    tCtx.drawImage(srcCanvas, 0, 0);
    tCtx.globalCompositeOperation = op;
    tCtx.globalAlpha = opacity;
    tCtx.fillStyle = fillStyle;
    tCtx.fillRect(0, 0, w, h);
    tCtx.globalCompositeOperation = 'destination-in';
    tCtx.globalAlpha = 1;
    tCtx.drawImage(srcCanvas, 0, 0);

    targetCtx.save();
    targetCtx.globalCompositeOperation = 'source-over';
    targetCtx.clearRect(0, 0, w, h);
    targetCtx.drawImage(temp, 0, 0);
    targetCtx.restore();
  }
  releaseCanvas(temp);
}

/**
 * Applies Photoshop ColorOverlay, GradientOverlay, InnerShadow & InnerGlow onto a layer's
 * raster canvas respecting blend modes, opacity stops, and gradient styles.
 * Skips flattening layers whose pixels already contain baked 3D bevel/shading.
 */
function bakeLayerEffectsOntoCanvas(
  src: HTMLCanvasElement,
  effects: LayerEffectsInfo | undefined,
  isTextLayer = false,
  fillOpacity = 1
): { canvas: HTMLCanvasElement; bakedCount: number } {
  const safeFillOp = Math.max(0, Math.min(1, fillOpacity));
  if (!effects || effects.disabled) {
    if (safeFillOp >= 0.999) return { canvas: src, bakedCount: 0 };
    const out = document.createElement('canvas');
    out.width = src.width;
    out.height = src.height;
    const ctx = out.getContext('2d');
    if (!ctx) return { canvas: src, bakedCount: 0 };
    ctx.globalAlpha = safeFillOp;
    ctx.drawImage(src, 0, 0);
    return { canvas: out, bakedCount: 0 };
  }

  const solidFills = (effects.solidFill ?? []).filter((sf) => sf.enabled !== false);
  const gradOverlays = ((effects.gradientOverlay ?? []) as LayerEffectGradientOverlay[]).filter(
    (g) => g.enabled !== false && g.gradient?.type === 'solid'
  );
  const innerShadows = (effects.innerShadow ?? []).filter((s) => s.enabled !== false);
  const innerGlow = effects.innerGlow && effects.innerGlow.enabled !== false ? effects.innerGlow : undefined;

  if (
    solidFills.length === 0 &&
    gradOverlays.length === 0 &&
    innerShadows.length === 0 &&
    !innerGlow &&
    safeFillOp >= 0.999
  ) {
    return { canvas: src, bakedCount: 0 };
  }

  // If Photoshop already rasterized rich shading/bevel/emboss into this text layer, preserve it!
  if (isTextLayer && hasColorVariance(src) && safeFillOp >= 0.999) {
    return { canvas: src, bakedCount: 0 };
  }

  const w = src.width;
  const h = src.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return { canvas: src, bakedCount: 0 };

  let bakedCount = 0;
  ctx.save();
  ctx.globalAlpha = safeFillOp;
  ctx.drawImage(src, 0, 0);
  ctx.restore();

  // Solid color overlays (respecting blend mode inside original alpha)
  for (const sf of solidFills) {
    const hex = psdColorToHex(sf.color);
    if (!hex) continue;
    drawBlendedOverlayWithinAlpha(ctx, w, h, src, hex, normOpacity(sf.opacity), sf.blendMode);
    bakedCount += 1;
  }

  // Gradient overlays (linear, radial, reflected, angle + opacity stops + blend mode)
  for (const go of gradOverlays) {
    if (!go.gradient || go.gradient.type !== 'solid') continue;
    const g = buildCanvasGradientFromPsd(ctx, w, h, {
      type: go.type,
      angle: go.angle,
      scale: go.scale,
      reverse: go.reverse,
      offsetX: go.offset?.x,
      offsetY: go.offset?.y,
      colorStops: go.gradient.colorStops,
      opacityStops: go.gradient.opacityStops,
    });
    if (!g) continue;
    drawBlendedOverlayWithinAlpha(ctx, w, h, src, g, normOpacity(go.opacity), go.blendMode);
    bakedCount += 1;
  }

  // Inner shadow approximation clipped to original silhouette
  for (const sh of innerShadows) {
    const hex = psdColorToHex(sh.color) ?? '#000000';
    const dist = unitPx(sh.distance);
    const blur = Math.max(0, unitPx(sh.size));
    const rad = (((sh.angle ?? 90) - 180) * Math.PI) / 180;
    const ox = Math.cos(rad) * dist;
    const oy = Math.sin(rad) * dist;
    const shCanvas = document.createElement('canvas');
    shCanvas.width = w;
    shCanvas.height = h;
    const sCtx = shCanvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = parseHexWithAlpha(hex, normOpacity(sh.opacity));
      sCtx.fillRect(0, 0, w, h);
      sCtx.globalCompositeOperation = 'destination-out';
      sCtx.drawImage(src, ox, oy);
      if (blur > 0.5) {
        const blurred = document.createElement('canvas');
        blurred.width = w;
        blurred.height = h;
        const bCtx = blurred.getContext('2d');
        if (bCtx) {
          bCtx.filter = `blur(${Math.min(24, blur * 0.6)}px)`;
          bCtx.drawImage(shCanvas, 0, 0);
          ctx.save();
          ctx.globalCompositeOperation = mapCanvasCompositeOp(sh.blendMode);
          ctx.drawImage(blurred, 0, 0);
          ctx.globalCompositeOperation = 'destination-in';
          ctx.drawImage(src, 0, 0);
          ctx.restore();
        }
        releaseCanvas(blurred);
      } else {
        ctx.save();
        ctx.globalCompositeOperation = mapCanvasCompositeOp(sh.blendMode);
        ctx.drawImage(shCanvas, 0, 0);
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(src, 0, 0);
        ctx.restore();
      }
      bakedCount += 1;
    }
    releaseCanvas(shCanvas);
  }

  // Subtle InnerGlow clipped inside alpha
  if (innerGlow) {
    const col = psdColorToHex(innerGlow.color);
    const size = Math.max(0, unitPx(innerGlow.size));
    if (col && size > 0.5) {
      const igCanvas = document.createElement('canvas');
      igCanvas.width = w;
      igCanvas.height = h;
      const gCtx = igCanvas.getContext('2d');
      if (gCtx) {
        gCtx.fillStyle = parseHexWithAlpha(col, normOpacity(innerGlow.opacity) * 0.65);
        gCtx.fillRect(0, 0, w, h);
        gCtx.globalCompositeOperation = 'destination-out';
        gCtx.filter = `blur(${Math.min(20, size * 0.5)}px)`;
        gCtx.drawImage(src, 0, 0);
        ctx.save();
        ctx.globalCompositeOperation = 'source-atop';
        ctx.drawImage(igCanvas, 0, 0);
        ctx.restore();
        bakedCount += 1;
      }
      releaseCanvas(igCanvas);
    }
  }

  return { canvas: out, bakedCount };
}

function applySinglePsdMask(
  targetCtx: CanvasRenderingContext2D,
  mask: NonNullable<Layer['mask']>,
  docW: number,
  docH: number
): boolean {
  if (mask.disabled) return false;
  const maskCanvas = mask.canvas;
  if (!maskCanvas || maskCanvas.width <= 0 || maskCanvas.height <= 0) return false;

  const mOut = document.createElement('canvas');
  mOut.width = docW;
  mOut.height = docH;
  const mCtx = mOut.getContext('2d');
  if (!mCtx) {
    releaseCanvas(mOut);
    return false;
  }

  const defCol = mask.defaultColor ?? 0;
  mCtx.fillStyle = defCol > 127 ? 'rgb(255,255,255)' : 'rgb(0,0,0)';
  mCtx.fillRect(0, 0, docW, docH);

  const feather = Math.max(0, Math.min(60, mask.userMaskFeather ?? mask.vectorMaskFeather ?? 0));
  if (feather > 0.4) {
    mCtx.save();
    mCtx.filter = `blur(${feather.toFixed(1)}px)`;
    mCtx.drawImage(maskCanvas, mask.left ?? 0, mask.top ?? 0);
    mCtx.restore();
  } else {
    mCtx.drawImage(maskCanvas, mask.left ?? 0, mask.top ?? 0);
  }

  const rawDensity = mask.userMaskDensity ?? mask.vectorMaskDensity;
  const density =
    typeof rawDensity === 'number'
      ? Math.max(0, Math.min(1, rawDensity > 1 ? rawDensity / 255 : rawDensity))
      : 1;

  const imgData = mCtx.getImageData(0, 0, docW, docH);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = d[i];
    const alpha = density < 0.999 ? Math.round(lum * density + 255 * (1 - density)) : lum;
    d[i + 3] = alpha;
    d[i] = 255;
    d[i + 1] = 255;
    d[i + 2] = 255;
  }
  mCtx.putImageData(imgData, 0, 0);

  targetCtx.save();
  targetCtx.globalCompositeOperation = 'destination-in';
  targetCtx.drawImage(mOut, 0, 0);
  targetCtx.restore();

  releaseCanvas(mOut);
  return true;
}

function applyPsdMasksToCanvas(
  ctx: CanvasRenderingContext2D,
  node: Layer,
  docW: number,
  docH: number
): number {
  let applied = 0;
  if (node.mask && applySinglePsdMask(ctx, node.mask, docW, docH)) {
    applied += 1;
  }
  const realMask = (node as unknown as { realMask?: Layer['mask'] }).realMask;
  if (realMask && applySinglePsdMask(ctx, realMask, docW, docH)) {
    applied += 1;
  }
  return applied;
}

function applyOuterEffectsToDocCanvas(
  layerDocCanvas: HTMLCanvasElement,
  effects: LayerEffectsInfo | undefined,
  docW: number,
  docH: number,
  isTextLayer = false
): { canvas: HTMLCanvasElement; bakedCount: number } {
  if (!effects || effects.disabled) return { canvas: layerDocCanvas, bakedCount: 0 };

  const strokes = (effects.stroke ?? []).filter((st) => st.enabled !== false && unitPx(st.size) > 0.3);
  const outerGlow =
    effects.outerGlow && effects.outerGlow.enabled !== false && unitPx(effects.outerGlow.size) > 0.5
      ? effects.outerGlow
      : undefined;
  const dropShadows = (effects.dropShadow ?? []).filter((ds) => ds.enabled !== false);

  if (strokes.length === 0 && !outerGlow && dropShadows.length === 0) {
    return { canvas: layerDocCanvas, bakedCount: 0 };
  }

  // If PSD text already contains rich variance (3D bevel/glow baked), avoid double-shadowing
  if (isTextLayer && hasColorVariance(layerDocCanvas)) {
    return { canvas: layerDocCanvas, bakedCount: 0 };
  }

  const out = document.createElement('canvas');
  out.width = docW;
  out.height = docH;
  const ctx = out.getContext('2d');
  if (!ctx) return { canvas: layerDocCanvas, bakedCount: 0 };

  let bakedCount = 0;

  // 1. Drop shadows behind the layer
  for (const ds of dropShadows) {
    const col = psdColorToHex(ds.color) ?? '#000000';
    const dist = unitPx(ds.distance);
    const blur = Math.max(0, Math.min(48, unitPx(ds.size)));
    const rad = (((ds.angle ?? 90) - 180) * Math.PI) / 180;
    const ox = Math.cos(rad) * dist;
    const oy = Math.sin(rad) * dist;

    ctx.save();
    ctx.globalCompositeOperation = mapCanvasCompositeOp(ds.blendMode);
    ctx.globalAlpha = normOpacity(ds.opacity);
    ctx.shadowColor = col;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = ox;
    ctx.shadowOffsetY = oy;
    ctx.drawImage(layerDocCanvas, 0, 0);
    ctx.restore();
    bakedCount += 1;
  }

  // 2. Outer glow behind the layer
  if (outerGlow) {
    const col = psdColorToHex(outerGlow.color) ?? '#FFFFFF';
    const size = Math.max(1, Math.min(60, unitPx(outerGlow.size)));
    ctx.save();
    ctx.globalCompositeOperation = mapCanvasCompositeOp(outerGlow.blendMode ?? 'screen');
    ctx.globalAlpha = normOpacity(outerGlow.opacity);
    ctx.shadowColor = col;
    ctx.shadowBlur = size;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.drawImage(layerDocCanvas, 0, 0);
    ctx.drawImage(layerDocCanvas, 0, 0);
    ctx.restore();
    bakedCount += 1;
  }

  // 3. Outer/center stroke (drawn via radial stamp ring for crisp edges without extra deps)
  for (const st of strokes) {
    const col = psdColorToHex(st.color) ?? '#000000';
    const sz = Math.max(1, Math.min(18, unitPx(st.size)));
    const strokeBuf = document.createElement('canvas');
    strokeBuf.width = docW;
    strokeBuf.height = docH;
    const sCtx = strokeBuf.getContext('2d');
    if (sCtx) {
      const steps = sz <= 3 ? 8 : 12;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        sCtx.drawImage(layerDocCanvas, Math.cos(a) * sz, Math.sin(a) * sz);
      }
      sCtx.globalCompositeOperation = 'source-in';
      sCtx.fillStyle = col;
      sCtx.fillRect(0, 0, docW, docH);
      ctx.save();
      ctx.globalCompositeOperation = mapCanvasCompositeOp(st.blendMode);
      ctx.globalAlpha = normOpacity(st.opacity);
      ctx.drawImage(strokeBuf, 0, 0);
      ctx.restore();
      bakedCount += 1;
    }
    releaseCanvas(strokeBuf);
  }

  // 4. Original layer pixels cleanly on top
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(layerDocCanvas, 0, 0);
  ctx.restore();

  releaseCanvas(layerDocCanvas);
  return { canvas: out, bakedCount };
}

/**
 * Renders a PSD node's raw pixels (or solid/gradient vector fill) into a document-space canvas
 * with mask (incl. density, feather, realMask) & layer effects baked in. Returns null if empty/unsupported.
 */
function renderSingleLayerToDocCanvas(
  node: Layer,
  docW: number,
  docH: number,
  fidelityAcc?: PsdFidelitySummary
): HTMLCanvasElement | null {
  const vf = (
    node as unknown as {
      vectorFill?: {
        type?: string;
        color?: Color;
        style?: string;
        angle?: number;
        scale?: number;
        reverse?: boolean;
        colorStops?: { color: Color; location?: number }[];
        opacityStops?: { opacity?: number; location?: number }[];
      };
    }
  ).vectorFill;
  const hasSolidFill = vf?.type === 'color' && Boolean(vf.color);
  const hasGradientFill =
    vf?.type === 'gradient' && Array.isArray(vf.colorStops) && vf.colorStops.length >= 2;
  const fillOpacity = normOpacity(node.fillOpacity);

  if (!node.canvas && !hasSolidFill && !hasGradientFill) return null;

  let docCanvas = document.createElement('canvas');
  docCanvas.width = docW;
  docCanvas.height = docH;
  const ctx = docCanvas.getContext('2d');
  if (!ctx) {
    releaseCanvas(docCanvas);
    return null;
  }

  if (node.canvas && node.canvas.width > 0 && node.canvas.height > 0) {
    const baked = bakeLayerEffectsOntoCanvas(node.canvas, node.effects, Boolean(node.text), fillOpacity);
    if (fidelityAcc) fidelityAcc.effectsBaked += baked.bakedCount;
    const left = node.left ?? 0;
    const top = node.top ?? 0;
    ctx.drawImage(baked.canvas, left, top);
    if (baked.canvas !== node.canvas) releaseCanvas(baked.canvas);
  } else if (hasSolidFill && vf?.color) {
    const col = psdColorToHex(vf.color);
    if (!col) {
      releaseCanvas(docCanvas);
      return null;
    }
    ctx.globalAlpha = fillOpacity;
    ctx.fillStyle = col;
    ctx.fillRect(0, 0, docW, docH);
  } else if (hasGradientFill && vf) {
    const grad = buildCanvasGradientFromPsd(ctx, docW, docH, {
      type: vf.style,
      angle: vf.angle,
      scale: vf.scale,
      reverse: vf.reverse,
      colorStops: vf.colorStops,
      opacityStops: vf.opacityStops,
    });
    if (!grad) {
      releaseCanvas(docCanvas);
      return null;
    }
    ctx.globalAlpha = fillOpacity;
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, docW, docH);
  }

  const masksApplied = applyPsdMasksToCanvas(ctx, node, docW, docH);
  if (fidelityAcc) fidelityAcc.layerMasks += masksApplied;

  const withOuter = applyOuterEffectsToDocCanvas(docCanvas, node.effects, docW, docH, Boolean(node.text));
  docCanvas = withOuter.canvas;
  if (fidelityAcc) fidelityAcc.effectsBaked += withOuter.bakedCount;

  return docCanvas;
}

/**
 * Crops a document-space canvas tightly to its non-transparent pixels so
 * exported foreground layers have accurate Studio bounding boxes for dragging/resizing!
 */
function cropCanvasToOpaqueBounds(
  canvas: HTMLCanvasElement
): { canvas: HTMLCanvasElement; x: number; y: number; w: number; h: number } | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const { width: cw, height: ch } = canvas;
  const data = ctx.getImageData(0, 0, cw, ch).data;

  // Sample every 2px for speed on high-res flyers
  let minX = cw, minY = ch, maxX = -1, maxY = -1;
  for (let y = 0; y < ch; y += 2) {
    const rowOff = y * cw * 4;
    for (let x = 0; x < cw; x += 2) {
      if (data[rowOff + x * 4 + 3] > 6) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  minX = Math.max(0, minX - 2);
  minY = Math.max(0, minY - 2);
  maxX = Math.min(cw - 1, maxX + 3);
  maxY = Math.min(ch - 1, maxY + 3);

  const tw = Math.max(1, maxX - minX + 1);
  const th = Math.max(1, maxY - minY + 1);
  if (tw === cw && th === ch) {
    return { canvas, x: 0, y: 0, w: cw, h: ch };
  }

  const cropped = document.createElement('canvas');
  cropped.width = tw;
  cropped.height = th;
  const cCtx = cropped.getContext('2d');
  if (!cCtx) return null;
  cCtx.drawImage(canvas, minX, minY, tw, th, 0, 0, tw, th);
  return { canvas: cropped, x: minX, y: minY, w: tw, h: th };
}

function isCurvedOrPathText(node: Layer): boolean {
  const td = node.text as unknown as Record<string, unknown> | undefined;
  if (!td) return false;
  if (td.warp && typeof td.warp === 'object') {
    const style = (td.warp as Record<string, unknown>).style;
    if (typeof style === 'string' && style.toLowerCase() !== 'none') return true;
  }
  if (td.orientation === 'vertical') return true;
  if (typeof td.shapeType === 'string' && td.shapeType.toLowerCase().includes('path')) return true;
  // Text on path often sits in a much taller bounding box relative to single line height
  const raw = typeof td.text === 'string' ? td.text.trim() : '';
  const lineCount = raw.split(/\r\n?|\n/).length;
  const w = (node.right ?? 0) - (node.left ?? 0);
  const h = (node.bottom ?? 0) - (node.top ?? 0);
  const baseStyle = (node.text?.style ?? node.text?.styleRuns?.[0]?.style) as
    | { fontSize?: number }
    | undefined;
  const rawFs = baseStyle?.fontSize ?? 0;
  if (lineCount === 1 && rawFs > 0 && w > 0 && h > rawFs * 3.8 && raw.length >= 16) {
    return true;
  }
  return false;
}

function hasComplexTextEffects(node: Layer): boolean {
  const eff = node.effects as unknown as Record<string, unknown> | undefined;
  if (eff && !eff.disabled) {
    if (eff.bevel && (eff.bevel as { enabled?: boolean }).enabled !== false) return true;
    if (eff.bevelEmboss && (eff.bevelEmboss as { enabled?: boolean }).enabled !== false) return true;
    if (eff.innerGlow && (eff.innerGlow as { enabled?: boolean }).enabled !== false) return true;
    if (eff.satin && (eff.satin as { enabled?: boolean }).enabled !== false) return true;
    if (eff.patternFill && (eff.patternFill as { enabled?: boolean }).enabled !== false) return true;
  }
  return false;
}

let measureCanvasCtx: CanvasRenderingContext2D | null | undefined;
function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (measureCanvasCtx !== undefined) return measureCanvasCtx;
  if (typeof document === 'undefined') {
    measureCanvasCtx = null;
    return null;
  }
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  measureCanvasCtx = c.getContext('2d');
  return measureCanvasCtx;
}

/**
 * Measures actual Studio font glyph width/height using Canvas 2D so converted editable
 * PSD text fits accurately inside its original bounding box (no 2x-3x blowups or overlaps).
 */
function extractPsdTextCurve(
  td: Layer['text'],
  opts?: { isCurved?: boolean; boxW?: number; boxH?: number; effSizePx?: number; textLen?: number }
): {
  textCurve?: number;
  textCurveMode?: 'arc' | 'circle';
  textCurveRadius?: number;
} {
  const warp = (td as unknown as { warp?: { style?: string; value?: number } } | undefined)?.warp;
  if (warp && typeof warp.style === 'string' && warp.style.toLowerCase() !== 'none') {
    const styleKey = warp.style.toLowerCase();
    const bend = typeof warp.value === 'number' && Number.isFinite(warp.value) ? warp.value : 0;
    if (Math.abs(bend) >= 2) {
      if (
        styleKey.includes('arc') ||
        styleKey.includes('arch') ||
        styleKey.includes('bulge') ||
        styleKey.includes('shell') ||
        styleKey.includes('rise')
      ) {
        const sign = styleKey.includes('lower') ? -1 : 1;
        const clamped = Math.max(-100, Math.min(100, Math.round(bend * sign)));
        if (Math.abs(clamped) >= 2) {
          return { textCurveMode: 'arc', textCurve: clamped };
        }
      }
    }
  }

  // Detect circular text-on-path (Photoshop vector circle path without Warp)
  if (opts?.isCurved && opts.boxW && opts.boxH && opts.effSizePx) {
    const aspect = Math.min(opts.boxW, opts.boxH) / Math.max(opts.boxW, opts.boxH);
    const shapeType = String((td as unknown as { shapeType?: string } | undefined)?.shapeType ?? '').toLowerCase();
    if (
      (shapeType.includes('path') || opts.boxH > opts.effSizePx * 2.8) &&
      aspect >= 0.65 &&
      (opts.textLen ?? 0) >= 12
    ) {
      return { textCurveMode: 'circle', textCurve: 0, textCurveRadius: 43 };
    }
  }
  return {};
}

function measureFittedFontSizeCqw(opts: {
  text: string;
  boxW: number;
  boxH: number;
  docW: number;
  fontFamily: StudioFontFamily;
  fontWeight: number;
  italic: boolean;
  uppercase: boolean;
  letterSpacingEm: number;
  lineHeight: number;
  fallbackPx: number;
  rotation?: number;
}): number {
  const {
    text,
    docW,
    fontFamily,
    fontWeight,
    italic,
    uppercase,
    letterSpacingEm,
    lineHeight,
    fallbackPx,
    rotation = 0,
  } = opts;
  const isNear90 = Math.abs(Math.abs(rotation) - 90) <= 15;
  const swapDims = isNear90 && opts.boxH > opts.boxW * 1.4;
  const boxW = swapDims ? opts.boxH : opts.boxW;
  const boxH = swapDims ? opts.boxW : opts.boxH;
  const lines = (uppercase ? text.toUpperCase() : text)
    .split('\n')
    .map((l) => l.trimEnd());
  const lineCount = Math.max(1, lines.length);

  // Height-based upper bound from PSD rendered glyph box.
  // For single-line text, ignore PSD leading/lineHeight so extreme leading (e.g. 2.0)
  // never crushes fontSizeCqw to half of the actual glyph height.
  const hasDescenders = /[gjpqy,;()]/.test(uppercase ? text.toUpperCase() : text);
  const singleLineHeightDivisor = uppercase && !hasDescenders ? 0.78 : 0.9;
  const hBoundPx =
    boxH > 8
      ? lineCount === 1
        ? boxH / singleLineHeightDivisor
        : boxH / ((lineCount - 1) * Math.max(0.85, lineHeight) + 0.88)
      : fallbackPx;

  let wBoundPx = fallbackPx;
  const ctx = getMeasureCtx();
  if (ctx && boxW > 12) {
    const refPx = 100;
    const cssFont = resolveStudioFontCss(fontFamily);
    ctx.font = `${italic ? 'italic ' : ''}${fontWeight} ${refPx}px ${cssFont}`;
    let maxLineW = 0;
    for (const line of lines) {
      if (!line) continue;
      const baseW = ctx.measureText(line).width;
      const trackExtra = Math.max(0, line.length - 1) * letterSpacingEm * refPx;
      const total = baseW + trackExtra;
      if (total > maxLineW) maxLineW = total;
    }
    if (maxLineW > 1) {
      wBoundPx = (boxW * 0.96 * refPx) / maxLineW;
    }
  }

  // Pick the tightest safe fit against actual rendered box dimensions so text matches
  // the PSD size without overflowing horizontally or vertically.
  const boxFitPx = Math.min(hBoundPx * 1.04, wBoundPx);
  const fittedPx = Math.max(
    10,
    Math.min(docW * 0.42, boxFitPx)
  );
  return Math.max(1.2, Math.min(42, round2((fittedPx / docW) * 100)));
}

function extractPsdLayerFonts(td: NonNullable<Layer['text']>): {
  primaryFont?: string;
  allFonts: string[];
  primaryStyle: NonNullable<NonNullable<Layer['text']>['style']>;
} {
  const baseStyle = td.style ?? {};
  const runs = td.styleRuns ?? [];
  const weightByFont = new Map<string, number>();
  const orderedFonts: string[] = [];

  const registerFont = (rawName: string | undefined, weight: number) => {
    const clean = rawName?.trim();
    if (!clean) return;
    if (!weightByFont.has(clean)) orderedFonts.push(clean);
    weightByFont.set(clean, (weightByFont.get(clean) ?? 0) + Math.max(1, weight));
  };

  let bestRunStyle: NonNullable<NonNullable<Layer['text']>['style']> | undefined;
  let bestRunLen = -1;

  for (const run of runs) {
    const runFont = run.style?.font?.name?.trim();
    const runLen = typeof run.length === 'number' && run.length > 0 ? run.length : 1;
    if (runFont) {
      registerFont(runFont, runLen);
      if (runLen > bestRunLen) {
        bestRunLen = runLen;
        bestRunStyle = run.style;
      }
    } else if (bestRunLen < 0 && run.style) {
      bestRunStyle = run.style;
    }
  }

  const baseFont = baseStyle.font?.name?.trim();
  if (baseFont && orderedFonts.length === 0) {
    registerFont(baseFont, Math.max(1, td.text?.trim().length ?? 1));
  } else if (baseFont && !weightByFont.has(baseFont)) {
    orderedFonts.push(baseFont);
  }

  let primaryFont: string | undefined;
  let maxWeight = -1;
  for (const [fontName, totalWeight] of weightByFont.entries()) {
    if (totalWeight > maxWeight) {
      maxWeight = totalWeight;
      primaryFont = fontName;
    }
  }
  if (!primaryFont && baseFont) {
    primaryFont = baseFont;
  }

  const primaryStyle = bestRunStyle ? { ...baseStyle, ...bestRunStyle } : baseStyle;
  return {
    primaryFont,
    allFonts: orderedFonts,
    primaryStyle,
  };
}

function recordPsdFontReport(
  map: Map<string, PsdFontReportEntry> | undefined,
  psdFontName: string | undefined,
  resolved: ResolvedPsdFontMatch
): void {
  if (!map) return;
  const clean = psdFontName?.trim();
  if (!clean) return;
  const key = normalizePsdFontKey(clean);
  const existing = map.get(key);
  if (existing) {
    existing.layerCount += 1;
    // Escalate status only if a real glyph gap was newly detected
    if (existing.status === 'exact' && resolved.status === 'glyph-gap') {
      existing.status = resolved.status;
      existing.reason = resolved.reason;
    }
    return;
  }
  map.set(key, {
    psdFontName: clean,
    mappedFont: resolved.fontFamily,
    mappedLabel: resolveStudioFontLabel(resolved.fontFamily),
    status: resolved.status,
    reason: resolved.reason,
    layerCount: 1,
  });
}

/**
 * Maps a raw UTF-16 offset in PSD text (which may contain `\r` or `\r\n`)
 * to the normalized UTF-16 offset in `cleanText` (`\n`).
 */
function buildRawToCleanOffsetMapper(rawText: string): (rawIdx: number) => number {
  const table = new Int32Array(rawText.length + 1);
  let cleanPos = 0;
  for (let i = 0; i < rawText.length; i++) {
    table[i] = cleanPos;
    const ch = rawText.charCodeAt(i);
    if (ch === 13 && rawText.charCodeAt(i + 1) === 10) {
      // '\r\n' collapses to a single '\n'
      cleanPos += 1;
      i += 1;
      table[i] = cleanPos - 1;
    } else {
      cleanPos += 1;
    }
  }
  table[rawText.length] = cleanPos;
  return (rawIdx: number) => {
    if (rawIdx <= 0) return 0;
    if (rawIdx >= rawText.length) return cleanPos;
    return table[rawIdx];
  };
}

function buildTextStyleFromPsd(
  node: Layer,
  docW: number,
  docH: number,
  pixelBounds?: { x: number; y: number; w: number; h: number },
  fontReportMap?: Map<string, PsdFontReportEntry>
): StudioPsdTextData | null {
  const td = node.text;
  if (!td || !td.text?.trim()) return null;

  const rawText = td.text;
  const cleanText = rawText.replace(/\r\n?/g, '\n');
  const isCurved = isCurvedOrPathText(node);
  const isComplexFx = hasComplexTextEffects(node);
  const isSingleLine = !cleanText.includes('\n');

  const t = td.transform;
  const scaleX = t ? Math.hypot(t[0], t[1]) : 1;
  const scaleY = t ? Math.hypot(t[2], t[3]) : 1;
  const rawAngle = t ? Math.round((Math.atan2(t[1], t[0]) * 180) / Math.PI) : 0;
  // Ignore tiny skew rounding noise
  const rotation = Math.abs(rawAngle) <= 1 ? 0 : rawAngle;

  const { primaryFont, allFonts, primaryStyle: base } = extractPsdLayerFonts(td);
  const mappedFont = resolvePsdFontWithUserLibrary(
    primaryFont ?? base.font?.name,
    Boolean(base.fauxItalic),
    cleanText
  );
  recordPsdFontReport(fontReportMap, primaryFont ?? base.font?.name, mappedFont);

  const rawSize = base.fontSize ?? 36;
  const transformScale = Math.min(4, Math.max(0.25, scaleY || scaleX || 1));
  const effSizePx = rawSize * transformScale;

  const left = pixelBounds ? pixelBounds.x : (node.left ?? 0);
  const top = pixelBounds ? pixelBounds.y : (node.top ?? 0);
  const boxW = Math.max(24, pixelBounds ? pixelBounds.w : (node.right ?? left + 200) - left);
  const boxH = Math.max(18, pixelBounds ? pixelBounds.h : (node.bottom ?? top + 60) - top);

  const rawLineHeight =
    typeof base.leading === 'number' && base.leading > 0 && rawSize > 0
      ? Math.max(0.85, Math.min(2.0, round2(base.leading / rawSize)))
      : 1.08;
  // Single-line text should not carry huge PSD leading multipliers that shift edit boxes
  const lineHeight = isSingleLine ? Math.min(rawLineHeight, 1.25) : rawLineHeight;

  const alignRaw = (td.paragraphStyle?.justification ?? 'left').toLowerCase();
  const textAlign: 'left' | 'center' | 'right' = alignRaw.includes('center')
    ? 'center'
    : alignRaw.includes('right')
      ? 'right'
      : 'left';

  const uppercase = base.fontCaps === 2;
  const letterSpacingEm = typeof base.tracking === 'number' ? round2(base.tracking / 1000) : 0;
  const fontWeight = (base.fauxBold ? 700 : mappedFont.weight) as StudioLayerStyle['fontWeight'];

  const warpCurve = extractPsdTextCurve(td, {
    isCurved,
    boxW,
    boxH,
    effSizePx,
    textLen: cleanText.trim().length,
  });

  // For circular 360° path text, measuring against straight horizontal boxW crushes
  // fontSizeCqw by ~3x because glyphs wrap along the full circumference (π * D).
  const fontSizeCqw =
    warpCurve.textCurveMode === 'circle'
      ? Math.max(0.9, Math.min(18, round2((effSizePx / docW) * 100)))
      : measureFittedFontSizeCqw({
          text: cleanText,
          boxW,
          boxH,
          docW,
          fontFamily: mappedFont.fontFamily,
          fontWeight: fontWeight ?? 400,
          italic: mappedFont.italic,
          uppercase,
          letterSpacingEm,
          lineHeight,
          fallbackPx: effSizePx,
          rotation,
        });

  const fillColor = psdColorToHex(base.fillColor) ?? '#FFFFFF';

  // Extract multi-font / multi-color style runs onto cleanText UTF-16 offsets
  const rawRuns = td.styleRuns ?? [];
  let textAccentRuns: StudioTextAccentRun[] | undefined;
  if (rawRuns.length > 1) {
    const mapOffset = buildRawToCleanOffsetMapper(rawText);
    const baseStyleFallback = td.style ?? {};
    const collectedRuns: StudioTextAccentRun[] = [];
    let rawCursor = 0;

    for (const run of rawRuns) {
      const len = typeof run.length === 'number' && run.length > 0 ? run.length : 0;
      const runStartRaw = rawCursor;
      const runEndRaw = rawCursor + len;
      rawCursor = runEndRaw;
      if (len <= 0) continue;

      const start = mapOffset(runStartRaw);
      const end = mapOffset(runEndRaw);
      if (end <= start) continue;

      const rs = { ...baseStyleFallback, ...(run.style ?? {}) };
      const runRawFont = rs.font?.name?.trim();
      const sliceSample = cleanText.slice(start, end);
      const resolvedRunFont = runRawFont
        ? resolvePsdFontWithUserLibrary(runRawFont, Boolean(rs.fauxItalic), sliceSample)
        : mappedFont;

      if (runRawFont && normalizePsdFontKey(runRawFont) !== normalizePsdFontKey(primaryFont ?? '')) {
        recordPsdFontReport(fontReportMap, runRawFont, resolvedRunFont);
      }

      const runHex = psdColorToHex(rs.fillColor) ?? fillColor;
      const runCapsUpper = rs.fontCaps === 2;
      const fontDiff = resolvedRunFont.fontFamily !== mappedFont.fontFamily;
      const colorDiff = runHex.toUpperCase() !== fillColor.toUpperCase();
      const capsDiff = runCapsUpper && !uppercase;
      const rawFontDiff =
        Boolean(runRawFont) &&
        normalizePsdFontKey(runRawFont) !== normalizePsdFontKey(primaryFont ?? '');

      // For Dirtyline-style mixed-case fonts where the PSD encodes case directly in glyphs
      const isDirtylineBase = mappedFont.fontFamily === 'dirtyline';
      const isDirtylineRun = resolvedRunFont.fontFamily === 'dirtyline';
      let caseTransform: StudioTextAccentRun['caseTransform'];
      if (capsDiff) {
        caseTransform = 'upper';
      } else if (isDirtylineRun && !isDirtylineBase && sliceSample.trim().length > 0) {
        caseTransform = sliceSample === sliceSample.toLowerCase() ? 'lower' : undefined;
      }

      if (fontDiff || colorDiff || capsDiff || rawFontDiff) {
        collectedRuns.push({
          start,
          end,
          ...(fontDiff || rawFontDiff ? { fontFamily: resolvedRunFont.fontFamily } : {}),
          ...(colorDiff ? { color: runHex } : {}),
          ...(caseTransform ? { caseTransform } : {}),
          ...(runRawFont ? { psdFontName: runRawFont } : {}),
        });
      }
    }

    const normalized = normalizeTextAccentRuns(collectedRuns, cleanText.length);
    if (normalized.length > 0) {
      textAccentRuns = normalized;
    }
  }

  const effBoxHPct = (boxH / docH) * 100;
  const looksLikeWrappedParagraph = isSingleLine && cleanText.trim().length > 52 && effBoxHPct > 4.2;
  const style: StudioLayerStyle = {
    fontFamily: mappedFont.fontFamily,
    ...(primaryFont ? { psdFontName: primaryFont } : {}),
    ...(allFonts.length > 0 ? { psdFonts: allFonts } : {}),
    ...(textAccentRuns ? { textAccentRuns } : {}),
    ...(warpCurve.textCurveMode ? { textCurveMode: warpCurve.textCurveMode } : {}),
    ...(warpCurve.textCurve !== undefined ? { textCurve: warpCurve.textCurve } : {}),
    ...(warpCurve.textCurveRadius !== undefined
      ? { textCurveRadius: warpCurve.textCurveRadius }
      : {}),
    fontSizeCqw,
    fontWeight,
    italic: mappedFont.italic,
    uppercase,
    underline: Boolean(base.underline),
    strikethrough: Boolean(base.strikethrough),
    textAlign,
    lineHeight,
    letterSpacingEm,
    noWrap: isSingleLine && !isCurved && !looksLikeWrappedParagraph,
    color: fillColor,
    blendMode: mapStudioBlendMode(node.blendMode),
  };

  // GradientOverlay -> Studio native textGradient
  const go = ((node.effects?.gradientOverlay ?? []) as LayerEffectGradientOverlay[]).find(
    (g) => g.enabled !== false && g.gradient?.type === 'solid'
  );
  if (go && go.gradient && go.gradient.type === 'solid' && go.gradient.colorStops.length >= 2) {
    const stops = go.gradient.colorStops
      .map((cs) => psdColorToHex(cs.color))
      .filter((c): c is string => Boolean(c));
    if (stops.length >= 2) {
      style.textGradient = [stops[0], stops[1], ...stops.slice(2)];
      style.textGradientAngle = Math.round(go.angle ?? 180);
    }
  }

  // DropShadow -> Studio native shadow
  const ds = (node.effects?.dropShadow ?? []).find((s) => s.enabled !== false);
  if (ds) {
    const angleRad = (((ds.angle ?? 90) - 180) * Math.PI) / 180;
    const dist = unitPx(ds.distance);
    style.textShadowStyle = 'soft';
    style.textShadowColor = psdColorToHex(ds.color) ?? '#000000';
    style.textShadowOpacity = normOpacity(ds.opacity);
    style.textShadowBlur = Math.max(0, Math.round(unitPx(ds.size)));
    style.textShadowOffsetX = Math.round(Math.cos(angleRad) * dist);
    style.textShadowOffsetY = Math.round(Math.sin(angleRad) * dist);
  }

  // Stroke
  const st = (node.effects?.stroke ?? []).find((s) => s.enabled !== false);
  if (st) {
    style.textStrokeColor = psdColorToHex(st.color) ?? '#000000';
    style.textStrokeWidth = Math.max(0.5, Math.min(6, round2(unitPx(st.size) * 0.4)));
  }

  // OuterGlow
  const og = node.effects?.outerGlow;
  if (og && og.enabled !== false) {
    style.textGlowColor = psdColorToHex(og.color) ?? fillColor;
    style.textGlowSize = Math.max(4, Math.min(40, Math.round(unitPx(og.size))));
  }

  // ColorOverlay overrides base text color (only when no multi-color accent runs)
  const sf = (node.effects?.solidFill ?? []).find((s) => s.enabled !== false);
  if (sf && !textAccentRuns?.some((r) => Boolean(r.color))) {
    const sfCol = psdColorToHex(sf.color);
    if (sfCol) style.color = sfCol;
  }

  // Generous horizontal padding so edited text has breathing room without wrapping
  const isNear90 = Math.abs(Math.abs(rotation) - 90) <= 15;
  const shouldPreSwap = isNear90 && boxH > boxW * 1.4;
  const effBoxW = shouldPreSwap ? boxH : boxW;
  const effBoxH = shouldPreSwap ? boxW : boxH;
  const cxPx = left + boxW * 0.5;
  const cyPx = top + boxH * 0.5;
  const padX = Math.max(effBoxW * 0.08, 12);
  const padY = Math.max(effBoxH * 0.14, 8);
  const outW = Math.min(115, ((effBoxW + padX) / docW) * 100);
  const outH = Math.max(3, ((effBoxH + padY) / docH) * 100);
  const x = round2((cxPx / docW) * 100 - outW * 0.5);
  const y = round2((cyPx / docH) * 100 - outH * 0.5);
  const width = round2(outW);
  const height = round2(outH);

  return {
    text: cleanText,
    rotation,
    x,
    y,
    width,
    height,
    style,
    ...(primaryFont ? { psdFontName: primaryFont } : {}),
    ...(allFonts.length > 0 ? { psdFonts: allFonts } : {}),
    isCurved,
    isComplexFx,
  };
}

function upgradePsdStyleFallback(style: StudioLayerStyle, fallbackPsdFont?: string): StudioLayerStyle {
  const psdName = style.psdFontName ?? fallbackPsdFont;
  let nextStyle = style;

  if (psdName && (!style.fontFamily || style.fontFamily === 'sans')) {
    const remapped = mapPsdFontToStudio(psdName, Boolean(style.italic));
    if (remapped.fontFamily !== 'sans') {
      nextStyle = {
        ...nextStyle,
        fontFamily: remapped.fontFamily,
        fontWeight: remapped.weight ?? nextStyle.fontWeight,
        italic: remapped.italic,
      };
    }
  }

  if (nextStyle.textAccentRuns && nextStyle.textAccentRuns.length > 0) {
    let runsChanged = false;
    const upgradedRuns = nextStyle.textAccentRuns.map((run) => {
      const rFont = run.psdFontName ?? psdName;
      if (rFont && (!run.fontFamily || run.fontFamily === 'sans')) {
        const mappedRun = mapPsdFontToStudio(rFont, Boolean(nextStyle.italic));
        if (mappedRun.fontFamily !== 'sans') {
          runsChanged = true;
          return { ...run, fontFamily: mappedRun.fontFamily };
        }
      }
      return run;
    });
    if (runsChanged) {
      nextStyle = { ...nextStyle, textAccentRuns: upgradedRuns };
    }
  }

  return nextStyle;
}

/**
 * Converts a pixel-faithful imported PSD text layer (`kind: 'image'` with `psdTextData`)
 * into a properly fitted live editable `kind: 'text'` layer while keeping geometry intact.
 */
export function convertPsdImageLayerToTextLayer(layer: StudioLayer): StudioLayer {
  const data = layer.psdTextData;
  if (!data) return layer;
  const cx = layer.x + layer.width / 2;
  const cy = layer.y + layer.height / 2;
  const targetRot = data.rotation ?? layer.rotation ?? 0;
  const isNear90 = Math.abs(Math.abs(targetRot) - 90) <= 15 && Math.abs(layer.rotation ?? 0) < 2;
  const dataIsVertical = data.height > data.width * 1.4;
  const dataIsPreSwapped = data.width > data.height * 1.4;
  const layerIsVertical = layer.height > layer.width * 1.4;

  let nextW: number;
  let nextH: number;
  let swappedFromVertical = false;
  if (isNear90 && dataIsPreSwapped) {
    // Saved metadata is already horizontal-for-rotation (e.g. pack-005, pack-3quarta-profetica)
    nextW = data.width;
    nextH = data.height;
  } else if (isNear90 && dataIsVertical) {
    // Saved metadata was captured as the post-rotation vertical bounding box; swap around center
    swappedFromVertical = true;
    const baseW = layerIsVertical ? layer.height : layer.width;
    const baseH = layerIsVertical ? layer.width : layer.height;
    nextW = Math.max(baseW, data.height);
    nextH = Math.max(baseH, Math.min(data.width, baseH * 1.6 + 1.2));
  } else {
    nextW = Math.max(layer.width, data.width);
    nextH = Math.max(layer.height, data.height);
  }

  const preservedFontName = data.psdFontName ?? data.style.psdFontName;
  const preservedFonts = data.psdFonts ?? data.style.psdFonts;
  const baseStyle = upgradePsdStyleFallback(data.style, preservedFontName);
  const resolvedStyle: StudioLayerStyle = { ...baseStyle };
  const textLen = (data.text ?? '').trim().length;
  const hasNewline = (data.text ?? '').includes('\n');
  const isCircleMode = resolvedStyle.textCurveMode === 'circle';
  const hasArcCurve = Math.abs(resolvedStyle.textCurve ?? 0) >= 2;

  // Guard single-line layers from extreme PSD leading multipliers (e.g. lineHeight: 2)
  if (!hasNewline && !isCircleMode && (resolvedStyle.noWrap || textLen <= 36)) {
    if ((resolvedStyle.lineHeight ?? 1.18) > 1.25) {
      resolvedStyle.lineHeight = 1.1;
    }
  }
  // Prevent tall multi-line paragraphs accidentally flagged noWrap from overflowing horizontally
  if (!hasNewline && !isCircleMode && !hasArcCurve && textLen > 52 && nextH > 4.2 && resolvedStyle.noWrap) {
    resolvedStyle.noWrap = false;
  }
  // Recover readable size when an older un-swapped ±90° import crushed fontSizeCqw to the 1.2 floor
  if (swappedFromVertical && (resolvedStyle.fontSizeCqw ?? 0) <= 1.25) {
    const lineCount = Math.max(1, (data.text ?? '').split('\n').length);
    const estByH = (nextH * 0.72) / lineCount;
    const maxLineChars = Math.max(
      1,
      ...(data.text ?? '').split('\n').map((s) => s.trim().length)
    );
    const estByW = (nextW * 0.92) / (maxLineChars * 0.62);
    resolvedStyle.fontSizeCqw = Math.max(1.2, Math.min(28, round2(Math.min(estByH, estByW))));
  }

  const originSnapshot =
    layer.psdOriginSnapshot ??
    ({
      mediaId: layer.mediaId ?? null,
      mediaKind: layer.mediaKind,
      imageMask: layer.imageMask,
      x: layer.x,
      y: layer.y,
      width: layer.width,
      height: layer.height,
      rotation: layer.rotation,
      style: JSON.parse(JSON.stringify(layer.style)),
      psdTextData: JSON.parse(JSON.stringify(data)),
    });
  return {
    ...layer,
    kind: 'text',
    text: data.text,
    x: round2(cx - nextW / 2),
    y: round2(cy - nextH / 2),
    width: round2(nextW),
    height: round2(nextH),
    rotation: targetRot,
    mediaId: null,
    mediaKind: undefined,
    imageMask: undefined,
    psdTextData: undefined,
    psdOriginSnapshot: originSnapshot,
    style: {
      ...resolvedStyle,
      ...(preservedFontName ? { psdFontName: preservedFontName } : {}),
      ...(preservedFonts && preservedFonts.length > 0 ? { psdFonts: preservedFonts } : {}),
      blendMode: layer.style.blendMode ?? resolvedStyle.blendMode ?? 'normal',
    },
  };
}

/**
 * Restores a previously converted PSD text layer back to its original pixel-faithful
 * Photoshop rendering without losing layer id, visibility, lock, or zIndex.
 */
export function restorePsdLayerToOriginalImage(layer: StudioLayer): StudioLayer {
  const snap = layer.psdOriginSnapshot;
  if (!snap || !snap.mediaId) return layer;
  return {
    ...layer,
    kind: 'image',
    text: undefined,
    mediaId: snap.mediaId,
    mediaKind: snap.mediaKind ?? 'image',
    imageMask: snap.imageMask,
    x: snap.x,
    y: snap.y,
    width: snap.width,
    height: snap.height,
    rotation: snap.rotation,
    style: JSON.parse(JSON.stringify(snap.style)),
    psdTextData: JSON.parse(JSON.stringify(snap.psdTextData)),
    psdOriginSnapshot: undefined,
  };
}

/**
 * Reapplies the original PSD typography style (font, size, color, spacing, case, effects)
 * while preserving the user's edited text content.
 */
export function restorePsdLayerStyle(layer: StudioLayer): StudioLayer {
  const baseData = layer.psdOriginSnapshot?.psdTextData ?? layer.psdTextData;
  if (!baseData) return layer;
  const preservedFontName = baseData.psdFontName ?? baseData.style.psdFontName;
  const preservedFonts = baseData.psdFonts ?? baseData.style.psdFonts;
  const clonedStyle = upgradePsdStyleFallback(
    JSON.parse(JSON.stringify(baseData.style)) as StudioLayerStyle,
    preservedFontName
  );
  return {
    ...layer,
    style: {
      ...clonedStyle,
      ...(preservedFontName ? { psdFontName: preservedFontName } : {}),
      ...(preservedFonts && preservedFonts.length > 0 ? { psdFonts: preservedFonts } : {}),
      blendMode: layer.style.blendMode ?? clonedStyle.blendMode ?? 'normal',
    },
  };
}

// ─── Core PSD → StudioArtRecord Builder ──────────────────────────────────────

function isBgGroupName(name: string): boolean {
  const gUpper = name.toUpperCase();
  return (
    gUpper.includes('BG') ||
    gUpper.includes('FUNDO') ||
    gUpper.includes('BACK') ||
    gUpper.includes('CENARIO') ||
    gUpper.includes('CENÁRIO')
  );
}

function hasActiveNodeMask(node: Layer): boolean {
  const m = node.mask;
  if (m && !m.disabled && m.canvas && m.canvas.width > 0 && m.canvas.height > 0) return true;
  const rm = (node as unknown as { realMask?: Layer['mask'] }).realMask;
  if (rm && !rm.disabled && rm.canvas && rm.canvas.width > 0 && rm.canvas.height > 0) return true;
  return false;
}

function hasActiveEffects(effects: LayerEffectsInfo | undefined): boolean {
  if (!effects || effects.disabled) return false;
  if ((effects.dropShadow ?? []).some((e) => e.enabled !== false)) return true;
  if ((effects.innerShadow ?? []).some((e) => e.enabled !== false)) return true;
  if ((effects.solidFill ?? []).some((e) => e.enabled !== false)) return true;
  if ((effects.gradientOverlay ?? []).some((e) => e.enabled !== false)) return true;
  if ((effects.stroke ?? []).some((e) => e.enabled !== false)) return true;
  if (effects.outerGlow && effects.outerGlow.enabled !== false) return true;
  if (effects.innerGlow && effects.innerGlow.enabled !== false) return true;
  return false;
}

function containsVisibleTextLayer(nodes: Layer[] | undefined): boolean {
  if (!nodes) return false;
  for (const n of nodes) {
    if (n.hidden) continue;
    if (n.text?.text?.trim()) return true;
    if (n.children && containsVisibleTextLayer(n.children)) return true;
  }
  return false;
}

function collectFontsFromTree(
  nodes: Layer[] | undefined,
  fontsSet: Set<string>,
  fontReportMap: Map<string, PsdFontReportEntry>
): void {
  if (!nodes) return;
  for (const node of nodes) {
    if (node.hidden) continue;
    if (node.text?.text?.trim()) {
      const { primaryFont, allFonts, primaryStyle } = extractPsdLayerFonts(node.text);
      const cleanText = node.text.text.replace(/\r\n?/g, '\n');
      if (primaryFont) fontsSet.add(primaryFont);
      for (const f of allFonts) fontsSet.add(f);
      // Also record in report map only if caller won't double-count via buildTextStyleFromPsd
      if (fontReportMap.size === 0 && primaryFont) {
        // deferred; populated when actually emitting layers or fallback below
        void primaryStyle;
        void cleanText;
      }
    }
    if (node.children?.length) {
      collectFontsFromTree(node.children, fontsSet, fontReportMap);
    }
  }
}

/**
 * Applies a chain of Photoshop clipping-mask layers onto a base layer's doc-space canvas,
 * preserving BOTH the base alpha silhouette AND each clipped layer's blend mode & opacity.
 */
function applyClippingChainToDocCanvas(
  baseCanvas: HTMLCanvasElement,
  clippedNodes: Layer[],
  docW: number,
  docH: number,
  parentOpacity: number,
  fidelityAcc: PsdFidelitySummary
): HTMLCanvasElement {
  if (clippedNodes.length === 0) return baseCanvas;

  // Snapshot original base alpha so subsequent clipped layers clip to the base silhouette
  const alphaMask = document.createElement('canvas');
  alphaMask.width = docW;
  alphaMask.height = docH;
  const amCtx = alphaMask.getContext('2d');
  if (!amCtx) {
    releaseCanvas(alphaMask);
    return baseCanvas;
  }
  amCtx.drawImage(baseCanvas, 0, 0);

  const out = document.createElement('canvas');
  out.width = docW;
  out.height = docH;
  const outCtx = out.getContext('2d');
  if (!outCtx) {
    releaseCanvas(alphaMask);
    releaseCanvas(out);
    return baseCanvas;
  }
  outCtx.drawImage(baseCanvas, 0, 0);

  for (const clipNode of clippedNodes) {
    if (clipNode.hidden || clipNode.adjustment) continue;
    const clipDoc = compositeNodeToDocCanvas(clipNode, docW, docH, fidelityAcc);
    if (!clipDoc) continue;

    const blendOp = mapCanvasCompositeOp(clipNode.blendMode);
    const clipAlpha = parentOpacity * normOpacity(clipNode.opacity);

    if (blendOp === 'source-over') {
      const maskedClip = document.createElement('canvas');
      maskedClip.width = docW;
      maskedClip.height = docH;
      const mcCtx = maskedClip.getContext('2d');
      if (mcCtx) {
        mcCtx.drawImage(clipDoc, 0, 0);
        mcCtx.globalCompositeOperation = 'destination-in';
        mcCtx.drawImage(alphaMask, 0, 0);
        outCtx.save();
        outCtx.globalCompositeOperation = 'source-over';
        outCtx.globalAlpha = clipAlpha;
        outCtx.drawImage(maskedClip, 0, 0);
        outCtx.restore();
        fidelityAcc.clippingMasks += 1;
      }
      releaseCanvas(maskedClip);
    } else {
      // Blend clipped layer against current composite, then trim to base alpha mask
      const blended = document.createElement('canvas');
      blended.width = docW;
      blended.height = docH;
      const blCtx = blended.getContext('2d');
      if (blCtx) {
        blCtx.drawImage(out, 0, 0);
        blCtx.save();
        blCtx.globalCompositeOperation = blendOp;
        blCtx.globalAlpha = clipAlpha;
        blCtx.drawImage(clipDoc, 0, 0);
        blCtx.restore();
        blCtx.globalCompositeOperation = 'destination-in';
        blCtx.drawImage(alphaMask, 0, 0);
        outCtx.save();
        outCtx.globalCompositeOperation = 'source-over';
        outCtx.drawImage(blended, 0, 0);
        outCtx.restore();
        fidelityAcc.clippingMasks += 1;
      }
      releaseCanvas(blended);
    }

    releaseCanvas(clipDoc);
  }

  releaseCanvas(alphaMask);
  releaseCanvas(baseCanvas);
  return out;
}

/**
 * Composites a single layer OR an entire group (including nested clipping chains, masks,
 * blend modes, and outer effects) into a document-space canvas.
 */
function compositeNodeToDocCanvas(
  node: Layer,
  docW: number,
  docH: number,
  fidelityAcc: PsdFidelitySummary
): HTMLCanvasElement | null {
  if (node.hidden || node.adjustment) return null;

  if (!node.children || node.children.length === 0) {
    return renderSingleLayerToDocCanvas(node, docW, docH, fidelityAcc);
  }

  const groupCanvas = document.createElement('canvas');
  groupCanvas.width = docW;
  groupCanvas.height = docH;
  const gCtx = groupCanvas.getContext('2d');
  if (!gCtx) {
    releaseCanvas(groupCanvas);
    return null;
  }

  const children = node.children;
  let drewAny = false;
  let i = 0;
  while (i < children.length) {
    const child = children[i];
    i += 1;
    if (child.hidden || child.adjustment) continue;

    // Collect consecutive clipping-mask layers attached to this base sibling
    const clipped: Layer[] = [];
    while (i < children.length && children[i].clipping) {
      if (!children[i].hidden && !children[i].adjustment) {
        clipped.push(children[i]);
      }
      i += 1;
    }

    let childDoc = compositeNodeToDocCanvas(child, docW, docH, fidelityAcc);
    if (!childDoc) continue;
    if (clipped.length > 0) {
      childDoc = applyClippingChainToDocCanvas(childDoc, clipped, docW, docH, 1, fidelityAcc);
    }

    gCtx.save();
    gCtx.globalAlpha = normOpacity(child.opacity);
    gCtx.globalCompositeOperation = mapCanvasCompositeOp(child.blendMode);
    gCtx.drawImage(childDoc, 0, 0);
    gCtx.restore();
    releaseCanvas(childDoc);
    drewAny = true;
  }

  if (!drewAny) {
    releaseCanvas(groupCanvas);
    return null;
  }

  const masksApplied = applyPsdMasksToCanvas(gCtx, node, docW, docH);
  fidelityAcc.layerMasks += masksApplied;

  const withOuter = applyOuterEffectsToDocCanvas(groupCanvas, node.effects, docW, docH, false);
  fidelityAcc.effectsBaked += withOuter.bakedCount;
  return withOuter.canvas;
}

interface EmittedUnit {
  node: Layer;
  clipped: Layer[];
  name: string;
  opacity: number;
  groupName: string;
  compositeAsGroup: boolean;
  isText: boolean;
}

function shouldCompositeGroup(node: Layer): boolean {
  const children = node.children ?? [];
  if (hasActiveNodeMask(node)) return true;
  if (hasActiveEffects(node.effects)) return true;
  const bm = (node.blendMode ?? 'pass through').toLowerCase();
  if (bm !== 'pass through' && bm !== 'normal') return true;
  const visibleCount = children.filter((c) => !c.hidden && !c.adjustment).length;
  if (normOpacity(node.opacity) < 0.99 && visibleCount > 1 && !containsVisibleTextLayer(children)) {
    return true;
  }
  return false;
}

function collectVisibleUnits(
  nodes: Layer[] | undefined,
  parentOpacity = 1,
  groupName = ''
): EmittedUnit[] {
  if (!nodes) return [];
  const out: EmittedUnit[] = [];
  let i = 0;
  while (i < nodes.length) {
    const node = nodes[i];
    i += 1;
    if (node.hidden) continue;

    // Collect consecutive clipping masks sitting directly after this sibling
    const clipped: Layer[] = [];
    while (i < nodes.length && nodes[i].clipping) {
      if (!nodes[i].hidden && !nodes[i].adjustment) {
        clipped.push(nodes[i]);
      }
      i += 1;
    }

    const op = parentOpacity * normOpacity(node.opacity);
    const hasChildren = Boolean(node.children && node.children.length > 0);
    if (hasChildren) {
      const nextGroup = groupName || node.name?.trim() || '';
      if (shouldCompositeGroup(node) || clipped.length > 0) {
        out.push({
          node,
          clipped,
          name: node.name?.trim() || 'Grupo',
          opacity: op,
          groupName: nextGroup,
          compositeAsGroup: true,
          isText: false,
        });
      } else {
        out.push(...collectVisibleUnits(node.children, op, nextGroup));
      }
    } else {
      out.push({
        node,
        clipped,
        name: node.name?.trim() || 'Camada',
        opacity: op,
        groupName,
        compositeAsGroup: false,
        isText: Boolean(node.text),
      });
    }
  }
  return out;
}

function ensureMissingFontsRecorded(
  nodes: Layer[] | undefined,
  fontReportMap: Map<string, PsdFontReportEntry>
): void {
  if (!nodes) return;
  for (const node of nodes) {
    if (node.hidden) continue;
    if (node.text?.text?.trim()) {
      const { primaryFont, allFonts, primaryStyle } = extractPsdLayerFonts(node.text);
      const cleanText = node.text.text.replace(/\r\n?/g, '\n');
      const primaryKey = normalizePsdFontKey(primaryFont ?? '');
      if (primaryFont && !fontReportMap.has(primaryKey)) {
        const res = resolvePsdFontWithUserLibrary(primaryFont, Boolean(primaryStyle.fauxItalic), cleanText);
        recordPsdFontReport(fontReportMap, primaryFont, res);
      }
      for (const f of allFonts) {
        const k = normalizePsdFontKey(f);
        if (!fontReportMap.has(k)) {
          const res = resolvePsdFontWithUserLibrary(f, false, cleanText);
          recordPsdFontReport(fontReportMap, f, res);
        }
      }
    }
    if (node.children?.length) {
      ensureMissingFontsRecorded(node.children, fontReportMap);
    }
  }
}

async function storeCanvasAsMedia(
  canvas: HTMLCanvasElement,
  name: string,
  metaAcc: { id: string; name: string; mimeType: string }[],
  maxEdge = 1600,
  quality = 0.88
): Promise<string> {
  const scaled = downscaleCanvas(canvas, maxEdge);
  const blob = await canvasToBlob(scaled, 'image/webp', quality);
  if (scaled !== canvas) releaseCanvas(scaled);
  const mediaId = `psd-img-${uid('m')}`;
  await saveMediaBlob(mediaId, blob);
  metaAcc.push({ id: mediaId, name, mimeType: blob.type || 'image/webp' });
  return mediaId;
}

export interface ExtractedPsdLayerAsset {
  canvas: HTMLCanvasElement;
  fileName: string;
  name: string;
  maxEdge: number;
  quality: number;
  isReference?: boolean;
}

export interface ExtractedPsdTemplate {
  fileName: string;
  slug: string;
  title: string;
  docW: number;
  docH: number;
  format: StudioFormat;
  bgCanvas: HTMLCanvasElement | null;
  previewCanvas: HTMLCanvasElement | null;
  layers: StudioLayer[];
  layerAssets: Record<string, ExtractedPsdLayerAsset>;
  imageLayerCount: number;
  textLayerCount: number;
  fontsDetected: string[];
  fontsReport: PsdFontReportEntry[];
  fidelity: PsdFidelitySummary;
  dominantPalette: { hex: string; pct: number }[];
  accentColor: string;
}

export async function extractPsdTemplateAssets(
  fileName: string,
  buffer: ArrayBuffer,
  importMode: PsdImportMode = 'fidelity',
  onStatus?: (msg: string) => void
): Promise<ExtractedPsdTemplate> {
  const shortName = fileName.split('/').pop() ?? fileName;
  onStatus?.(`Lendo pixels de ${shortName}...`);

  const psd: Psd = readPsd(buffer, {
    skipLayerImageData: false,
    skipCompositeImageData: false,
    skipThumbnail: true,
  });

  const fallbackW = psd.canvas && psd.canvas.width > 0 ? psd.canvas.width : 1080;
  const fallbackH = psd.canvas && psd.canvas.height > 0 ? psd.canvas.height : 1350;
  const docW = Math.max(1, Math.round(psd.width > 0 ? psd.width : fallbackW));
  const docH = Math.max(1, Math.round(psd.height > 0 ? psd.height : fallbackH));
  const format = mapStudioFormat(docW, docH);
  const title = shortName.replace(/\.psd$/i, '').trim() || 'Template PSD';
  const slug = slugifyTemplateName(title);

  const fidelity: PsdFidelitySummary = {
    clippingMasks: 0,
    layerMasks: 0,
    groupsComposited: 0,
    effectsBaked: 0,
  };
  const fontsSet = new Set<string>();
  const fontReportMap = new Map<string, PsdFontReportEntry>();
  collectFontsFromTree(psd.children, fontsSet, fontReportMap);

  const units = collectVisibleUnits(psd.children);
  const layers: StudioLayer[] = [];
  const layerAssets: Record<string, ExtractedPsdLayerAsset> = {};

  // Find boundary of pure background stack at the bottom of the canvas
  let bgEndIdx = 0;
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    const hasBgName = isBgGroupName(u.groupName) || isBgGroupName(u.name);
    if (!u.isText && !containsVisibleTextLayer(u.node.children) && hasBgName) {
      bgEndIdx = i + 1;
    } else if (!u.isText && i === bgEndIdx && (u.node.adjustment || u.name.toUpperCase().includes('FUNDO'))) {
      bgEndIdx = i + 1;
    } else {
      break;
    }
  }

  // 1. Composite pure background stack with exact masks, clipping chains & blend modes
  let bgCanvas: HTMLCanvasElement | null = null;
  if (bgEndIdx > 0) {
    bgCanvas = document.createElement('canvas');
    bgCanvas.width = docW;
    bgCanvas.height = docH;
    const bCtx = bgCanvas.getContext('2d');
    if (bCtx) {
      let drewAny = false;
      for (let i = 0; i < bgEndIdx; i++) {
        const u = units[i];
        if (u.node.adjustment) continue;
        let c = compositeNodeToDocCanvas(u.node, docW, docH, fidelity);
        if (!c) continue;
        if (u.compositeAsGroup) fidelity.groupsComposited += 1;
        if (u.clipped.length > 0) {
          c = applyClippingChainToDocCanvas(c, u.clipped, docW, docH, 1, fidelity);
        }
        bCtx.save();
        bCtx.globalAlpha = u.opacity;
        bCtx.globalCompositeOperation = mapCanvasCompositeOp(u.node.blendMode);
        bCtx.drawImage(c, 0, 0);
        bCtx.restore();
        releaseCanvas(c);
        drewAny = true;
      }
      if (!drewAny) {
        releaseCanvas(bgCanvas);
        bgCanvas = null;
      }
    }
  }

  // 2. Process all remaining foreground layers/groups bottom-to-top
  let imageLayerCount = bgCanvas ? 1 : 0;
  let textLayerCount = 0;
  let zIdx = 1;

  for (let i = bgEndIdx; i < units.length; i++) {
    const u = units[i];
    const node = u.node;

    if (node.adjustment) continue;
    const nUpper = u.name.toUpperCase();
    const gUpper = u.groupName.toUpperCase();
    if ((nUpper.includes('CAMERA RAW') || gUpper.includes('CAMERA RAW')) && i === units.length - 1) {
      continue;
    }

    const zPad = String(zIdx).padStart(2, '0');
    const layerSlug = slugifyTemplateName(u.name).slice(0, 32);

    if (u.isText) {
      let docTextCanvas = renderSingleLayerToDocCanvas(node, docW, docH, fidelity);
      if (docTextCanvas && u.clipped.length > 0) {
        docTextCanvas = applyClippingChainToDocCanvas(docTextCanvas, u.clipped, docW, docH, 1, fidelity);
      }
      const croppedText = docTextCanvas ? cropCanvasToOpaqueBounds(docTextCanvas) : null;
      if (docTextCanvas && croppedText && croppedText.canvas !== docTextCanvas) {
        releaseCanvas(docTextCanvas);
      } else if (docTextCanvas && !croppedText) {
        releaseCanvas(docTextCanvas);
      }

      const parsed = buildTextStyleFromPsd(
        node,
        docW,
        docH,
        croppedText ? { x: croppedText.x, y: croppedText.y, w: croppedText.w, h: croppedText.h } : undefined,
        fontReportMap
      );

      const keepPixels =
        Boolean(croppedText) &&
        (importMode === 'fidelity' ||
          u.clipped.length > 0 ||
          Boolean(parsed?.isCurved) ||
          Boolean(parsed?.isComplexFx));

      if (keepPixels && croppedText) {
        const assetKey = `__asset_z${zPad}_${layerSlug}`;
        const assetFileName = `layers/z${zPad}-${layerSlug}.webp`;
        layerAssets[assetKey] = {
          canvas: croppedText.canvas,
          fileName: assetFileName,
          name: `${title} · ${u.name}`,
          maxEdge: 1400,
          quality: 0.9,
        };
        const bm = mapStudioBlendMode(node.blendMode);
        layers.push({
          id: `layer-z${zPad}-${layerSlug}`,
          name: u.name,
          kind: 'image',
          x: round2((croppedText.x / docW) * 100),
          y: round2((croppedText.y / docH) * 100),
          width: round2((croppedText.w / docW) * 100),
          height: round2((croppedText.h / docH) * 100),
          rotation: 0,
          opacity: round2(u.opacity),
          zIndex: zIdx++,
          visible: true,
          locked: false,
          mediaId: assetKey,
          mediaKind: 'image',
          imageMask: 'none',
          psdTextData: parsed ?? undefined,
          style: {
            mediaFit: 'contain',
            blendMode: bm,
          },
          anim: {
            entrance: 'none',
            entranceDelayMs: 0,
            entranceDurationMs: 0,
            entranceEasing: 'smooth',
            loop: 'none',
            loopDurationSec: 5,
          },
        });
        textLayerCount += 1;
        continue;
      }

      if (croppedText) releaseCanvas(croppedText.canvas);
      if (!parsed) continue;
      layers.push({
        id: `layer-z${zPad}-${layerSlug}`,
        name: u.name,
        kind: 'text',
        x: parsed.x,
        y: parsed.y,
        width: parsed.width,
        height: parsed.height,
        rotation: parsed.rotation,
        opacity: round2(u.opacity),
        zIndex: zIdx++,
        visible: true,
        locked: false,
        text: parsed.text,
        style: parsed.style,
        anim: {
          entrance: 'none',
          entranceDelayMs: 0,
          entranceDurationMs: 0,
          entranceEasing: 'smooth',
          loop: 'none',
          loopDurationSec: 5,
        },
      });
      textLayerCount += 1;
      continue;
    }

    let docLayerCanvas = compositeNodeToDocCanvas(node, docW, docH, fidelity);
    if (!docLayerCanvas) continue;
    if (u.compositeAsGroup) fidelity.groupsComposited += 1;
    if (u.clipped.length > 0) {
      docLayerCanvas = applyClippingChainToDocCanvas(docLayerCanvas, u.clipped, docW, docH, 1, fidelity);
    }

    const cropped = cropCanvasToOpaqueBounds(docLayerCanvas);
    if (cropped && cropped.canvas !== docLayerCanvas) {
      releaseCanvas(docLayerCanvas);
    } else if (!cropped) {
      releaseCanvas(docLayerCanvas);
      continue;
    }

    const assetKey = `__asset_z${zPad}_${layerSlug}`;
    const assetFileName = `layers/z${zPad}-${layerSlug}.webp`;
    layerAssets[assetKey] = {
      canvas: cropped.canvas,
      fileName: assetFileName,
      name: `${title} · ${u.name}`,
      maxEdge: 1400,
      quality: 0.86,
    };

    const bm = mapStudioBlendMode(node.blendMode);
    layers.push({
      id: `layer-z${zPad}-${layerSlug}`,
      name: u.name,
      kind: 'image',
      x: round2((cropped.x / docW) * 100),
      y: round2((cropped.y / docH) * 100),
      width: round2((cropped.w / docW) * 100),
      height: round2((cropped.h / docH) * 100),
      rotation: 0,
      opacity: round2(u.opacity),
      zIndex: zIdx++,
      visible: true,
      locked: false,
      mediaId: assetKey,
      mediaKind: 'image',
      imageMask: 'none',
      style: {
        mediaFit: 'contain',
        blendMode: bm,
      },
      anim: {
        entrance: 'none',
        entranceDelayMs: 0,
        entranceDurationMs: 0,
        entranceEasing: 'smooth',
        loop: 'none',
        loopDurationSec: 5,
      },
    });
    imageLayerCount += 1;
  }

  // Ensure fonts inside composited groups are also reported for inspection
  ensureMissingFontsRecorded(psd.children, fontReportMap);

  const fontsReport = Array.from(fontReportMap.values()).sort((a, b) => {
    const rank = (s: PsdFontReportEntry['status']) =>
      s === 'glyph-gap' ? 0 : s === 'fallback' ? 1 : s === 'user' ? 2 : 3;
    const diff = rank(a.status) - rank(b.status);
    return diff !== 0 ? diff : a.psdFontName.localeCompare(b.psdFontName);
  });

  const previewCanvas = psd.canvas && psd.canvas.width > 0 && psd.canvas.height > 0 ? psd.canvas : null;
  const dominantPalette = extractDominantPalette(previewCanvas ?? bgCanvas);
  const accentColor =
    dominantPalette.find((p) => {
      const r = parseInt(p.hex.slice(1, 3), 16);
      const g = parseInt(p.hex.slice(3, 5), 16);
      const b = parseInt(p.hex.slice(5, 7), 16);
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      return max - min > 36 && max > 80;
    })?.hex ?? '#3b82f6';

  return {
    fileName,
    slug,
    title,
    docW,
    docH,
    format,
    bgCanvas,
    previewCanvas,
    layers,
    layerAssets,
    imageLayerCount,
    textLayerCount,
    fontsDetected: Array.from(fontsSet).sort(),
    fontsReport,
    fidelity,
    dominantPalette,
    accentColor,
  };
}

function mergeFontReports(acc: Map<string, PsdFontReportEntry>, items: PsdFontReportEntry[]): void {
  for (const item of items) {
    const key = normalizePsdFontKey(item.psdFontName);
    const prev = acc.get(key);
    if (prev) {
      prev.layerCount += item.layerCount;
      if (prev.status === 'exact' && item.status !== 'exact') {
        prev.status = item.status;
        prev.reason = item.reason;
        prev.mappedFont = item.mappedFont;
        prev.mappedLabel = item.mappedLabel;
      }
    } else {
      acc.set(key, { ...item });
    }
  }
}

async function importSinglePsdBuffer(
  fileName: string,
  buffer: ArrayBuffer,
  metaAcc: { id: string; name: string; mimeType: string }[],
  importMode: PsdImportMode = 'fidelity',
  onStatus?: (msg: string) => void
): Promise<{
  record: StudioArtRecord;
  imageLayers: number;
  textLayers: number;
  mediaCount: number;
  fontsReport: PsdFontReportEntry[];
  fidelity: PsdFidelitySummary;
}> {
  const startMediaCount = metaAcc.length;
  const extracted = await extractPsdTemplateAssets(fileName, buffer, importMode, onStatus);

  let bgMediaId: string | null = null;
  if (extracted.bgCanvas) {
    onStatus?.(`Exportando fundo real de ${extracted.title}...`);
    bgMediaId = await storeCanvasAsMedia(
      extracted.bgCanvas,
      `${extracted.title} · Fundo PSD`,
      metaAcc,
      1600,
      0.86
    );
    releaseCanvas(extracted.bgCanvas);
  }

  const keyToMediaId = new Map<string, string>();
  for (const [key, asset] of Object.entries(extracted.layerAssets)) {
    const mediaId = await storeCanvasAsMedia(
      asset.canvas,
      asset.name,
      metaAcc,
      asset.maxEdge,
      asset.quality
    );
    keyToMediaId.set(key, mediaId);
    releaseCanvas(asset.canvas);
  }

  const layers: StudioLayer[] = extracted.layers.map((l) => {
    const mappedMedia = l.mediaId ? keyToMediaId.get(l.mediaId) : undefined;
    return {
      ...l,
      id: uid(l.kind === 'text' ? 'psd-tx' : l.psdTextData ? 'psd-txi' : 'psd-img'),
      mediaId: mappedMedia ?? l.mediaId,
    };
  });

  // Add original flattened Photoshop composite as hidden reference layer (toggle eye to compare!)
  if (extracted.previewCanvas) {
    const refMediaId = await storeCanvasAsMedia(
      extracted.previewCanvas,
      `${extracted.title} · Referência PSD`,
      metaAcc,
      1400,
      0.84
    );
    releaseCanvas(extracted.previewCanvas);
    layers.push({
      id: uid('psd-ref'),
      name: 'Referência Original (PSD)',
      kind: 'image',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      rotation: 0,
      opacity: 1,
      zIndex: layers.length + 1,
      visible: false,
      locked: true,
      mediaId: refMediaId,
      mediaKind: 'image',
      imageMask: 'none',
      style: { mediaFit: 'cover', blendMode: 'normal' },
      anim: {
        entrance: 'none',
        entranceDelayMs: 0,
        entranceDurationMs: 0,
        entranceEasing: 'smooth',
        loop: 'none',
        loopDurationSec: 5,
      },
    });
  }

  const now = Date.now();
  const art: StudioArt = {
    id: uid('art-psd'),
    name: extracted.title,
    category: 'culto',
    format: extracted.format,
    customWidth: extracted.docW,
    customHeight: extracted.docH,
    accentColor: extracted.accentColor,
    background: {
      kind: bgMediaId ? 'media' : 'solid',
      themeId: 'cmg-cruz-minimal-led',
      solidColor: '#09090b',
      gradientColors: ['#09090b', '#09090b'],
      gradientAngle: 180,
      gradientStyle: 'linear',
      gradientAnimated: false,
      patternId: 'none',
      textureId: 'none',
      textureOpacity: 0,
      vignetteStrength: 0,
      mediaId: bgMediaId,
      mediaKind: 'image',
      mediaFit: 'cover',
      scrimOpacity: 0,
      blurPx: 0,
      motionSpeed: 0.75,
      frontEffect: 'none',
    },
    layers,
    defaultDurationSec: 12,
    transition: 'fade',
    createdAt: now,
    updatedAt: now,
  };

  return {
    record: {
      id: art.id,
      draft: art,
      published: null,
      publishedAt: null,
      updatedAt: now,
    },
    imageLayers: extracted.imageLayerCount,
    textLayers: extracted.textLayerCount,
    mediaCount: metaAcc.length - startMediaCount,
    fontsReport: extracted.fontsReport,
    fidelity: extracted.fidelity,
  };
}

/**
 * Re-applies PSD PostScript font overrides to already imported StudioArtRecords
 * (both live text layers, nested `textAccentRuns`, and pixel-faithful `psdTextData`).
 */
export function applyFontOverridesToStudioRecords(
  records: StudioArtRecord[],
  overrides: Record<string, StudioFontFamily>
): StudioArtRecord[] {
  const normalizedOverrides = new Map<string, StudioFontFamily>();
  for (const [k, v] of Object.entries(overrides)) {
    const nk = normalizePsdFontKey(k);
    if (nk) normalizedOverrides.set(nk, v);
  }
  if (normalizedOverrides.size === 0) return records;

  const mapStyle = (style: StudioLayerStyle, fallbackPsdFont?: string): StudioLayerStyle => {
    let changed = false;
    const next: StudioLayerStyle = { ...style };
    const primaryKey = normalizePsdFontKey(style.psdFontName ?? fallbackPsdFont ?? '');
    if (primaryKey && normalizedOverrides.has(primaryKey)) {
      const nextFont = normalizedOverrides.get(primaryKey)!;
      if (next.fontFamily !== nextFont) {
        next.fontFamily = nextFont;
        changed = true;
      }
    }
    if (Array.isArray(style.textAccentRuns) && style.textAccentRuns.length > 0) {
      let runsChanged = false;
      const nextRuns = style.textAccentRuns.map((run) => {
        const rk = normalizePsdFontKey(run.psdFontName ?? '');
        if (rk && normalizedOverrides.has(rk)) {
          const nextFont = normalizedOverrides.get(rk)!;
          if (run.fontFamily !== nextFont) {
            runsChanged = true;
            return { ...run, fontFamily: nextFont };
          }
        }
        return run;
      });
      if (runsChanged) {
        next.textAccentRuns = nextRuns;
        changed = true;
      }
    }
    return changed ? next : style;
  };

  return records.map((rec) => {
    let artChanged = false;
    const nextLayers = rec.draft.layers.map((layer) => {
      let layerChanged = false;
      let nextStyle = layer.style;
      let nextPsdTextData = layer.psdTextData;

      if (layer.kind === 'text') {
        const updated = mapStyle(layer.style);
        if (updated !== layer.style) {
          nextStyle = updated;
          layerChanged = true;
        }
      }
      if (layer.psdTextData) {
        const updatedDataStyle = mapStyle(layer.psdTextData.style, layer.psdTextData.psdFontName);
        if (updatedDataStyle !== layer.psdTextData.style) {
          nextPsdTextData = { ...layer.psdTextData, style: updatedDataStyle };
          layerChanged = true;
        }
      }
      if (!layerChanged) return layer;
      artChanged = true;
      return {
        ...layer,
        style: nextStyle,
        ...(nextPsdTextData ? { psdTextData: nextPsdTextData } : {}),
      };
    });
    if (!artChanged) return rec;
    const now = Date.now();
    return {
      ...rec,
      updatedAt: now,
      draft: {
        ...rec.draft,
        updatedAt: now,
        layers: nextLayers,
      },
    };
  });
}

// ─── Public Entry Point ──────────────────────────────────────────────────────

export async function importPsdFilesOrZipToStudio(
  files: File[],
  onProgress?: (p: PsdImportProgress) => void,
  importMode: PsdImportMode = 'fidelity'
): Promise<PsdImportResult> {
  const collected = await collectPsdEntriesFromFiles(files, (label) => {
    onProgress?.({ phase: 'reading', current: 0, total: 0, label });
  });
  const entries = collected.entries;
  const errors = [...collected.errors];
  let discardedCount = collected.discardedCount;

  if (entries.length === 0) {
    if (errors.length > 0) {
      throw new Error(errors[0].message);
    }
    throw new Error('Nenhum arquivo .PSD válido encontrado no ZIP ou seleção.');
  }

  const records: StudioArtRecord[] = [];
  const stats: PsdImportResult['stats'] = [];
  const metaAcc: { id: string; name: string; mimeType: string }[] = [];
  const fontsAcc = new Map<string, PsdFontReportEntry>();
  const totalFidelity: PsdFidelitySummary = {
    clippingMasks: 0,
    layerMasks: 0,
    groupsComposited: 0,
    effectsBaked: 0,
  };

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    onProgress?.({
      phase: 'parsing',
      current: i + 1,
      total: entries.length,
      label: `Importando ${i + 1}/${entries.length}: ${entry.fileName.split('/').pop() ?? entry.fileName}`,
    });
    try {
      const buf = await entry.readBuffer();
      if (!isValidPsdBuffer(buf)) {
        discardedCount += 1;
        continue;
      }
      const imported = await importSinglePsdBuffer(entry.fileName, buf, metaAcc, importMode, (msg) => {
        onProgress?.({ phase: 'rendering-layers', current: i + 1, total: entries.length, label: msg });
      });
      records.push(imported.record);
      mergeFontReports(fontsAcc, imported.fontsReport);
      totalFidelity.clippingMasks += imported.fidelity.clippingMasks;
      totalFidelity.layerMasks += imported.fidelity.layerMasks;
      totalFidelity.groupsComposited += imported.fidelity.groupsComposited;
      totalFidelity.effectsBaked += imported.fidelity.effectsBaked;
      stats.push({
        fileName: entry.fileName,
        format: imported.record.draft.format,
        width: imported.record.draft.customWidth ?? (imported.record.draft.format === '16:9' ? 1920 : 1080),
        height:
          imported.record.draft.customHeight ??
          (imported.record.draft.format === '16:9'
            ? 1080
            : imported.record.draft.format === '9:16'
              ? 1920
              : imported.record.draft.format === '1:1'
                ? 1080
                : 1350),
        imageLayers: imported.imageLayers,
        textLayers: imported.textLayers,
        mediaCount: imported.mediaCount,
        fidelity: imported.fidelity,
      });
    } catch (err) {
      errors.push({
        fileName: entry.fileName,
        message: err instanceof Error ? err.message : 'Erro ao importar este PSD.',
      });
    }
  }

  if (records.length === 0) {
    throw new Error('Nenhum PSD válido pôde ser importado. Verifique se os arquivos são .PSD reais salvos em modo RGB com "Maximize Compatibility".');
  }

  // Register newly created WebP media items in PresentationMedia metadata
  if (metaAcc.length > 0) {
    onProgress?.({ phase: 'saving', current: entries.length, total: entries.length, label: 'Salvando camadas na biblioteca...' });
    const existing = loadPresentationMediaMeta();
    const seen = new Set(existing.map((m) => m.id));
    const added = metaAcc
      .filter((m) => !seen.has(m.id))
      .map((m) => ({
        id: m.id,
        name: m.name,
        kind: 'image' as const,
        mimeType: m.mimeType,
        fit: 'contain' as const,
        includeInCarousel: false,
        createdAt: Date.now(),
      }));
    if (added.length > 0) {
      savePresentationMediaMeta([...added, ...existing]);
    }
  }

  const fonts = Array.from(fontsAcc.values()).sort((a, b) => {
    const rank = (s: PsdFontReportEntry['status']) =>
      s === 'glyph-gap' ? 0 : s === 'fallback' ? 1 : s === 'user' ? 2 : 3;
    const diff = rank(a.status) - rank(b.status);
    return diff !== 0 ? diff : a.psdFontName.localeCompare(b.psdFontName);
  });

  onProgress?.({ phase: 'done', current: entries.length, total: entries.length, label: 'Pronto!' });
  return { records, stats, errors, discardedCount, fonts, fidelity: totalFidelity };
}
