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
import { resolveStudioFontCss } from '../data/studioFonts';
import { matchClosestStudioFormat } from './studioFormats';
import type {
  StudioArt,
  StudioArtRecord,
  StudioBlendMode,
  StudioFontFamily,
  StudioFormat,
  StudioLayer,
  StudioLayerStyle,
  StudioPsdTextData,
} from '../types/studio';

export type PsdImportMode = 'fidelity' | 'editable';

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
  }[];
  errors: { fileName: string; message: string }[];
  discardedCount?: number;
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
  if (raw.includes('black') || raw.includes('heavy') || raw.includes('ultra') || raw.includes('super')) weight = 900;
  else if (raw.includes('extrabold') || raw.includes('extra')) weight = 800;
  else if (raw.includes('demibold') || raw.includes('semibold') || raw.includes('semi') || raw.includes('demi')) weight = 600;
  else if (raw.includes('bold')) weight = 700;
  else if (raw.includes('medium')) weight = 500;
  else if (raw.includes('light') || raw.includes('thin') || raw.includes('book')) weight = 300;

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
    return { fontFamily: 'akhand', weight: 900, italic };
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

  // Real uploaded modern sans (Urbane, Myriad Pro). Gotham subset lacks digits & PT accents,
  // so map it to Montserrat to prevent mid-word font substitution.
  if (raw.includes('gotham')) {
    return { fontFamily: 'montserrat', weight: Math.max(400, Math.min(900, weight)) as StudioLayerStyle['fontWeight'], italic };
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
    raw.includes('fanlste') ||
    raw.includes('segoe')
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
  if (raw.includes('condensed') || raw.includes('narrow') || raw.includes('compact')) {
    return { fontFamily: 'barlow-condensed', weight: Math.max(400, Math.min(800, weight)) as StudioLayerStyle['fontWeight'], italic };
  }
  return { fontFamily: 'sans', weight, italic };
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
  if (!ctx) return [];
  ctx.drawImage(canvas, 0, 0, sw, sh);
  const data = ctx.getImageData(0, 0, sw, sh).data;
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

/**
 * Applies Photoshop ColorOverlay & GradientOverlay onto a layer's raster canvas
 * using `source-atop` so colors match Photoshop 1:1 (e.g. SOMBRA #36004F, white pin icon).
 * Skips flattening layers whose pixels already contain baked 3D bevel/shading.
 */
function bakeLayerEffectsOntoCanvas(
  src: HTMLCanvasElement,
  effects: LayerEffectsInfo | undefined,
  isTextLayer = false
): HTMLCanvasElement {
  if (!effects || effects.disabled) return src;
  const solidFills = (effects.solidFill ?? []).filter((sf) => sf.enabled !== false);
  const gradOverlays = ((effects.gradientOverlay ?? []) as LayerEffectGradientOverlay[]).filter(
    (g) => g.enabled !== false && g.gradient?.type === 'solid'
  );
  if (solidFills.length === 0 && gradOverlays.length === 0) return src;

  // If Photoshop already rasterized rich shading/bevel/emboss into this text layer, preserve it!
  if (isTextLayer && hasColorVariance(src)) {
    return src;
  }

  const out = document.createElement('canvas');
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext('2d');
  if (!ctx) return src;

  ctx.drawImage(src, 0, 0);

  for (const sf of solidFills) {
    const hex = psdColorToHex(sf.color);
    if (!hex) continue;
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = normOpacity(sf.opacity);
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.restore();
  }

  for (const go of gradOverlays) {
    if (!go.gradient || go.gradient.type !== 'solid') continue;
    const rad = (((go.angle ?? 90) - 90) * Math.PI) / 180;
    const cx = out.width / 2;
    const cy = out.height / 2;
    const half = Math.hypot(out.width, out.height) * 0.5;
    const g = ctx.createLinearGradient(
      cx - Math.cos(rad) * half,
      cy - Math.sin(rad) * half,
      cx + Math.cos(rad) * half,
      cy + Math.sin(rad) * half
    );
    for (const cs of go.gradient.colorStops) {
      const col = psdColorToHex(cs.color);
      if (col) g.addColorStop(Math.max(0, Math.min(1, cs.location ?? 0)), col);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = normOpacity(go.opacity);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.restore();
  }

  return out;
}

/**
 * Renders a PSD node's raw pixels (or vector solid fill) into a document-space canvas
 * with mask & layer effects baked in. Returns null if empty/unsupported.
 */
function renderSingleLayerToDocCanvas(
  node: Layer,
  docW: number,
  docH: number
): HTMLCanvasElement | null {
  const vf = (node as unknown as { vectorFill?: { type?: string; color?: Color } }).vectorFill;
  const hasSolidFill = vf?.type === 'color' && Boolean(vf.color);

  if (!node.canvas && !hasSolidFill) return null;

  const docCanvas = document.createElement('canvas');
  docCanvas.width = docW;
  docCanvas.height = docH;
  const ctx = docCanvas.getContext('2d');
  if (!ctx) return null;

  if (node.canvas && node.canvas.width > 0 && node.canvas.height > 0) {
    const baked = bakeLayerEffectsOntoCanvas(node.canvas, node.effects, Boolean(node.text));
    const left = node.left ?? 0;
    const top = node.top ?? 0;
    ctx.drawImage(baked, left, top);
  } else if (hasSolidFill) {
    const col = psdColorToHex(vf!.color);
    if (!col) return null;
    ctx.fillStyle = col;
    ctx.fillRect(0, 0, docW, docH);
  }

  // Apply Photoshop raster mask if present
  const maskCanvas = node.mask?.canvas;
  if (maskCanvas && maskCanvas.width > 0 && maskCanvas.height > 0) {
    // Convert Photoshop grayscale mask (white = visible, black = hidden) into alpha channel
    const mOut = document.createElement('canvas');
    mOut.width = docW;
    mOut.height = docH;
    const mCtx = mOut.getContext('2d');
    if (mCtx) {
      const defCol = node.mask?.defaultColor ?? 0;
      mCtx.fillStyle = `rgba(255,255,255,${defCol > 127 ? 1 : 0})`;
      mCtx.fillRect(0, 0, docW, docH);
      const ml = node.mask?.left ?? 0;
      const mt = node.mask?.top ?? 0;
      mCtx.drawImage(maskCanvas, ml, mt);
      const imgData = mCtx.getImageData(0, 0, docW, docH);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        d[i + 3] = d[i]; // red luminance -> alpha
        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
      }
      mCtx.putImageData(imgData, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(mOut, 0, 0);
      ctx.restore();
    }
  }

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
  const runs = node.text?.styleRuns;
  if (Array.isArray(runs) && runs.length > 1) return true;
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
}): number {
  const {
    text,
    boxW,
    boxH,
    docW,
    fontFamily,
    fontWeight,
    italic,
    uppercase,
    letterSpacingEm,
    lineHeight,
    fallbackPx,
  } = opts;
  const lines = (uppercase ? text.toUpperCase() : text)
    .split('\n')
    .map((l) => l.trimEnd());
  const lineCount = Math.max(1, lines.length);

  // Height-based upper bound from PSD rendered glyph box
  const hBoundPx = boxH > 8 ? (boxH / (lineCount * Math.max(0.85, lineHeight * 0.88))) : fallbackPx;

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

  // Pick the tightest safe fit so text never overflows or wraps past its PSD box
  const fittedPx = Math.max(
    10,
    Math.min(
      docW * 0.42,
      hBoundPx * 1.04,
      wBoundPx,
      fallbackPx > 0 ? Math.max(fallbackPx * 1.15, Math.min(hBoundPx, wBoundPx)) : Math.min(hBoundPx, wBoundPx)
    )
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

function buildTextStyleFromPsd(
  node: Layer,
  docW: number,
  docH: number,
  pixelBounds?: { x: number; y: number; w: number; h: number }
): StudioPsdTextData | null {
  const td = node.text;
  if (!td || !td.text?.trim()) return null;

  const cleanText = td.text.replace(/\r\n?/g, '\n');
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
  const mappedFont = mapPsdFontToStudio(primaryFont ?? base.font?.name, Boolean(base.fauxItalic));
  const rawSize = base.fontSize ?? 36;
  const transformScale = Math.min(4, Math.max(0.25, scaleY || scaleX || 1));
  const effSizePx = rawSize * transformScale;

  const left = pixelBounds ? pixelBounds.x : (node.left ?? 0);
  const top = pixelBounds ? pixelBounds.y : (node.top ?? 0);
  const boxW = Math.max(24, pixelBounds ? pixelBounds.w : (node.right ?? left + 200) - left);
  const boxH = Math.max(18, pixelBounds ? pixelBounds.h : (node.bottom ?? top + 60) - top);

  const lineHeight =
    typeof base.leading === 'number' && base.leading > 0 && rawSize > 0
      ? Math.max(0.85, Math.min(2.0, round2(base.leading / rawSize)))
      : 1.08;

  const alignRaw = (td.paragraphStyle?.justification ?? 'left').toLowerCase();
  const textAlign: 'left' | 'center' | 'right' = alignRaw.includes('center')
    ? 'center'
    : alignRaw.includes('right')
      ? 'right'
      : 'left';

  const uppercase = base.fontCaps === 2;
  const letterSpacingEm = typeof base.tracking === 'number' ? round2(base.tracking / 1000) : 0;
  const fontWeight = (base.fauxBold ? 700 : mappedFont.weight) as StudioLayerStyle['fontWeight'];

  const fontSizeCqw = measureFittedFontSizeCqw({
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
  });

  const fillColor = psdColorToHex(base.fillColor) ?? '#FFFFFF';

  const style: StudioLayerStyle = {
    fontFamily: mappedFont.fontFamily,
    ...(primaryFont ? { psdFontName: primaryFont } : {}),
    ...(allFonts.length > 0 ? { psdFonts: allFonts } : {}),
    fontSizeCqw,
    fontWeight,
    italic: mappedFont.italic,
    uppercase,
    underline: Boolean(base.underline),
    strikethrough: Boolean(base.strikethrough),
    textAlign,
    lineHeight,
    letterSpacingEm,
    noWrap: isSingleLine && !isCurved,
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

  // ColorOverlay overrides base text color
  const sf = (node.effects?.solidFill ?? []).find((s) => s.enabled !== false);
  if (sf) {
    const sfCol = psdColorToHex(sf.color);
    if (sfCol) style.color = sfCol;
  }

  // Generous horizontal padding so edited text has breathing room without wrapping
  const padX = Math.max(boxW * 0.08, 12);
  const padY = Math.max(boxH * 0.14, 8);
  const x = round2(((left - padX * 0.5) / docW) * 100);
  const y = round2(((top - padY * 0.5) / docH) * 100);
  const width = round2(Math.min(115, ((boxW + padX) / docW) * 100));
  const height = round2(Math.max(3, ((boxH + padY) / docH) * 100));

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

/**
 * Converts a pixel-faithful imported PSD text layer (`kind: 'image'` with `psdTextData`)
 * into a properly fitted live editable `kind: 'text'` layer while keeping geometry intact.
 */
export function convertPsdImageLayerToTextLayer(layer: StudioLayer): StudioLayer {
  const data = layer.psdTextData;
  if (!data) return layer;
  const cx = layer.x + layer.width / 2;
  const cy = layer.y + layer.height / 2;
  const nextW = Math.max(layer.width, data.width);
  const nextH = Math.max(layer.height, data.height);
  const preservedFontName = data.psdFontName ?? data.style.psdFontName;
  const preservedFonts = data.psdFonts ?? data.style.psdFonts;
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
    rotation: data.rotation ?? layer.rotation,
    mediaId: null,
    mediaKind: undefined,
    imageMask: undefined,
    psdTextData: undefined,
    psdOriginSnapshot: originSnapshot,
    style: {
      ...data.style,
      ...(preservedFontName ? { psdFontName: preservedFontName } : {}),
      ...(preservedFonts && preservedFonts.length > 0 ? { psdFonts: preservedFonts } : {}),
      blendMode: layer.style.blendMode ?? data.style.blendMode ?? 'normal',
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
  return {
    ...layer,
    style: {
      ...JSON.parse(JSON.stringify(baseData.style)),
      ...(preservedFontName ? { psdFontName: preservedFontName } : {}),
      ...(preservedFonts && preservedFonts.length > 0 ? { psdFonts: preservedFonts } : {}),
      blendMode: layer.style.blendMode ?? baseData.style.blendMode ?? 'normal',
    },
  };
}

// ─── Core PSD → StudioArtRecord Builder ──────────────────────────────────────

interface FlattenedLeaf {
  node: Layer;
  name: string;
  opacity: number;
  groupName: string;
  isText: boolean;
}

function collectVisibleLeaves(
  nodes: Layer[] | undefined,
  parentOpacity = 1,
  groupName = ''
): FlattenedLeaf[] {
  if (!nodes) return [];
  const out: FlattenedLeaf[] = [];
  for (const node of nodes) {
    if (node.hidden) continue;
    const op = parentOpacity * normOpacity(node.opacity);
    if (node.children && node.children.length > 0) {
      const nextGroup = groupName || node.name?.trim() || '';
      out.push(...collectVisibleLeaves(node.children, op, nextGroup));
    } else {
      out.push({
        node,
        name: node.name?.trim() || 'Camada',
        opacity: op,
        groupName,
        isText: Boolean(node.text),
      });
    }
  }
  return out;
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

  const leaves = collectVisibleLeaves(psd.children);
  const layers: StudioLayer[] = [];
  const layerAssets: Record<string, ExtractedPsdLayerAsset> = {};
  const fontsSet = new Set<string>();

  for (const lf of leaves) {
    if (!lf.isText || !lf.node.text) continue;
    const { primaryFont, allFonts } = extractPsdLayerFonts(lf.node.text);
    if (primaryFont) fontsSet.add(primaryFont);
    for (const f of allFonts) fontsSet.add(f);
  }

  // Find boundary of pure background stack
  let bgEndIdx = 0;
  for (let i = 0; i < leaves.length; i++) {
    const lf = leaves[i];
    const gUpper = lf.groupName.toUpperCase();
    const isBgGroup =
      gUpper.includes('BG') ||
      gUpper.includes('FUNDO') ||
      gUpper.includes('BACK') ||
      gUpper.includes('CENARIO') ||
      gUpper.includes('CENÁRIO');
    if (!lf.isText && isBgGroup) {
      bgEndIdx = i + 1;
    } else if (!lf.isText && i === bgEndIdx && (lf.node.adjustment || lf.name.toUpperCase().includes('FUNDO'))) {
      bgEndIdx = i + 1;
    } else {
      break;
    }
  }

  // 1. Composite pure background stack with exact Canvas 2D blend modes
  let bgCanvas: HTMLCanvasElement | null = null;
  if (bgEndIdx > 0) {
    bgCanvas = document.createElement('canvas');
    bgCanvas.width = docW;
    bgCanvas.height = docH;
    const bCtx = bgCanvas.getContext('2d');
    if (bCtx) {
      let drewAny = false;
      for (let i = 0; i < bgEndIdx; i++) {
        const lf = leaves[i];
        if (lf.node.adjustment) continue;
        const c = renderSingleLayerToDocCanvas(lf.node, docW, docH);
        if (!c) continue;
        bCtx.save();
        bCtx.globalAlpha = lf.opacity;
        bCtx.globalCompositeOperation = mapCanvasCompositeOp(lf.node.blendMode);
        bCtx.drawImage(c, 0, 0);
        bCtx.restore();
        drewAny = true;
      }
      if (!drewAny) bgCanvas = null;
    }
  }

  // 2. Process all remaining foreground layers bottom-to-top
  let imageLayerCount = bgCanvas ? 1 : 0;
  let textLayerCount = 0;
  let zIdx = 1;

  for (let i = bgEndIdx; i < leaves.length; i++) {
    const lf = leaves[i];
    const node = lf.node;

    if (node.adjustment) continue;
    const nUpper = lf.name.toUpperCase();
    const gUpper = lf.groupName.toUpperCase();
    if ((nUpper.includes('CAMERA RAW') || gUpper.includes('CAMERA RAW')) && i === leaves.length - 1) {
      continue;
    }

    const zPad = String(zIdx).padStart(2, '0');
    const layerSlug = slugifyTemplateName(lf.name).slice(0, 32);

    if (lf.isText) {
      const docTextCanvas = renderSingleLayerToDocCanvas(node, docW, docH);
      const croppedText = docTextCanvas ? cropCanvasToOpaqueBounds(docTextCanvas) : null;
      const parsed = buildTextStyleFromPsd(
        node,
        docW,
        docH,
        croppedText ? { x: croppedText.x, y: croppedText.y, w: croppedText.w, h: croppedText.h } : undefined
      );

      const keepPixels =
        Boolean(croppedText) &&
        (importMode === 'fidelity' || Boolean(parsed?.isCurved) || Boolean(parsed?.isComplexFx));

      if (keepPixels && croppedText) {
        const assetKey = `__asset_z${zPad}_${layerSlug}`;
        const assetFileName = `layers/z${zPad}-${layerSlug}.webp`;
        layerAssets[assetKey] = {
          canvas: croppedText.canvas,
          fileName: assetFileName,
          name: `${title} · ${lf.name}`,
          maxEdge: 1400,
          quality: 0.9,
        };
        const bm = mapStudioBlendMode(node.blendMode);
        layers.push({
          id: `layer-z${zPad}-${layerSlug}`,
          name: lf.name,
          kind: 'image',
          x: round2((croppedText.x / docW) * 100),
          y: round2((croppedText.y / docH) * 100),
          width: round2((croppedText.w / docW) * 100),
          height: round2((croppedText.h / docH) * 100),
          rotation: 0,
          opacity: round2(lf.opacity),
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

      if (!parsed) continue;
      layers.push({
        id: `layer-z${zPad}-${layerSlug}`,
        name: lf.name,
        kind: 'text',
        x: parsed.x,
        y: parsed.y,
        width: parsed.width,
        height: parsed.height,
        rotation: parsed.rotation,
        opacity: round2(lf.opacity),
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

    const docLayerCanvas = renderSingleLayerToDocCanvas(node, docW, docH);
    if (!docLayerCanvas) continue;
    const cropped = cropCanvasToOpaqueBounds(docLayerCanvas);
    if (!cropped) continue;

    const assetKey = `__asset_z${zPad}_${layerSlug}`;
    const assetFileName = `layers/z${zPad}-${layerSlug}.webp`;
    layerAssets[assetKey] = {
      canvas: cropped.canvas,
      fileName: assetFileName,
      name: `${title} · ${lf.name}`,
      maxEdge: 1400,
      quality: 0.86,
    };

    const bm = mapStudioBlendMode(node.blendMode);
    layers.push({
      id: `layer-z${zPad}-${layerSlug}`,
      name: lf.name,
      kind: 'image',
      x: round2((cropped.x / docW) * 100),
      y: round2((cropped.y / docH) * 100),
      width: round2((cropped.w / docW) * 100),
      height: round2((cropped.h / docH) * 100),
      rotation: 0,
      opacity: round2(lf.opacity),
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
    dominantPalette,
    accentColor,
  };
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
  };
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

  onProgress?.({ phase: 'done', current: entries.length, total: entries.length, label: 'Pronto!' });
  return { records, stats, errors, discardedCount };
}
