import {
  readPsd,
  type Color,
  type Layer,
  type LayerEffectGradientOverlay,
  type LayerEffectsInfo,
  type Psd,
} from 'ag-psd';
import JSZip from 'jszip';
import {
  loadPresentationMediaMeta,
  saveMediaBlob,
  savePresentationMediaMeta,
} from './mediaStorage';
import { matchClosestStudioFormat } from './studioFormats';
import type {
  StudioArt,
  StudioArtRecord,
  StudioBlendMode,
  StudioFontFamily,
  StudioFormat,
  StudioLayer,
  StudioLayerStyle,
} from '../types/studio';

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

function mapPsdFontToStudio(
  psdFontName: string | undefined,
  fauxItalic = false
): { fontFamily: StudioFontFamily; weight: StudioLayerStyle['fontWeight']; italic: boolean } {
  const raw = (psdFontName ?? '').toLowerCase();
  const italic = fauxItalic || raw.includes('italic') || raw.includes('oblique');

  let weight: StudioLayerStyle['fontWeight'] = 400;
  if (raw.includes('black') || raw.includes('heavy') || raw.includes('extra')) weight = 900;
  else if (raw.includes('bold')) weight = 700;
  else if (raw.includes('semi') || raw.includes('demi')) weight = 600;
  else if (raw.includes('medium')) weight = 500;
  else if (raw.includes('light') || raw.includes('thin')) weight = 300;

  if (raw.includes('anton')) return { fontFamily: 'anton', weight: 400, italic };
  if (raw.includes('bebas')) return { fontFamily: 'bebas', weight: 400, italic };
  if (raw.includes('oswald')) return { fontFamily: 'oswald', weight: weight >= 600 ? 700 : 500, italic };
  if (raw.includes('archivo')) return { fontFamily: 'archivo-black', weight: 400, italic };
  if (raw.includes('barlow')) return { fontFamily: 'barlow-condensed', weight: Math.max(400, Math.min(800, weight)) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('montserrat')) return { fontFamily: 'montserrat', weight, italic };
  if (raw.includes('poppins')) return { fontFamily: 'poppins', weight: Math.max(400, weight) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('raleway')) return { fontFamily: 'raleway', weight: Math.max(400, weight) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('outfit')) return { fontFamily: 'outfit', weight: Math.max(400, weight) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('cinzel') || raw.includes('trajan')) return { fontFamily: 'classic', weight: weight >= 700 ? 900 : 700, italic };
  if (raw.includes('playfair') || raw.includes('brume') || raw.includes('bodoni') || raw.includes('didot')) {
    return { fontFamily: 'serif', weight: weight >= 600 ? weight : 700, italic };
  }
  if (raw.includes('cormorant') || raw.includes('garamond')) return { fontFamily: 'cormorant', weight: weight >= 600 ? 700 : 500, italic };
  if (raw.includes('bekind') || raw.includes('fraunces') || raw.includes('serif') || raw.includes('cooper')) {
    return { fontFamily: 'fraunces', weight: weight >= 500 ? weight : 700, italic };
  }
  if (raw.includes('lora')) return { fontFamily: 'lora', weight: Math.max(400, weight) as StudioLayerStyle['fontWeight'], italic };
  if (raw.includes('dmserif') || raw.includes('dm serif')) return { fontFamily: 'dm-serif', weight: 400, italic };
  if (raw.includes('abril')) return { fontFamily: 'abril', weight: 400, italic };
  if (
    raw.includes('buttain') ||
    raw.includes('script') ||
    raw.includes('vibes') ||
    raw.includes('signature') ||
    raw.includes('brush') ||
    raw.includes('callig') ||
    raw.includes('hand') ||
    raw.includes('alex') ||
    raw.includes('allura')
  ) {
    return { fontFamily: 'great-vibes', weight: 400, italic: false };
  }
  if (raw.includes('dancing')) return { fontFamily: 'script', weight: 700, italic: false };
  if (raw.includes('caveat')) return { fontFamily: 'caveat', weight: 700, italic: false };
  if (raw.includes('pacifico')) return { fontFamily: 'pacifico', weight: 400, italic: false };
  if (raw.includes('mono') || raw.includes('jetbrains') || raw.includes('consolas')) {
    return { fontFamily: 'mono', weight: weight >= 600 ? 700 : 500, italic };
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

function canvasToBlob(canvas: HTMLCanvasElement, mime = 'image/webp', quality = 0.88): Promise<Blob> {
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

function downscaleCanvas(src: HTMLCanvasElement, maxEdge = 1600): HTMLCanvasElement {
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
 * Applies Photoshop ColorOverlay & GradientOverlay onto a layer's raster canvas
 * using `source-atop` so colors match Photoshop 1:1 (e.g. SOMBRA #36004F, white pin icon).
 */
function bakeLayerEffectsOntoCanvas(
  src: HTMLCanvasElement,
  effects: LayerEffectsInfo | undefined
): HTMLCanvasElement {
  if (!effects || effects.disabled) return src;
  const solidFills = (effects.solidFill ?? []).filter((sf) => sf.enabled !== false);
  const gradOverlays = ((effects.gradientOverlay ?? []) as LayerEffectGradientOverlay[]).filter(
    (g) => g.enabled !== false && g.gradient?.type === 'solid'
  );
  if (solidFills.length === 0 && gradOverlays.length === 0) return src;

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
    const baked = bakeLayerEffectsOntoCanvas(node.canvas, node.effects);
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

function buildTextStyleFromPsd(node: Layer, docW: number): {
  text: string;
  rotation: number;
  style: StudioLayerStyle;
} | null {
  const td = node.text;
  if (!td || !td.text?.trim()) return null;

  const t = td.transform;
  const scaleX = t ? Math.hypot(t[0], t[1]) : 1;
  const scaleY = t ? Math.hypot(t[2], t[3]) : 1;
  const rotation = t ? Math.round((Math.atan2(t[1], t[0]) * 180) / Math.PI) : 0;

  const base = td.style ?? td.styleRuns?.[0]?.style ?? {};
  const mappedFont = mapPsdFontToStudio(base.font?.name, Boolean(base.fauxItalic));
  const rawSize = base.fontSize ?? 36;
  const effSizePx = rawSize * (scaleY || scaleX || 1);
  const fontSizeCqw = Math.max(1.2, Math.min(48, round2((effSizePx / docW) * 100)));

  const lineHeight =
    typeof base.leading === 'number' && base.leading > 0 && rawSize > 0
      ? Math.max(0.8, Math.min(2.2, round2(base.leading / rawSize)))
      : 1.05;

  const alignRaw = (td.paragraphStyle?.justification ?? 'left').toLowerCase();
  const textAlign: 'left' | 'center' | 'right' = alignRaw.includes('center')
    ? 'center'
    : alignRaw.includes('right')
      ? 'right'
      : 'left';

  const fillColor = psdColorToHex(base.fillColor) ?? '#FFFFFF';

  const style: StudioLayerStyle = {
    fontFamily: mappedFont.fontFamily,
    fontSizeCqw,
    fontWeight: base.fauxBold ? 700 : mappedFont.weight,
    italic: mappedFont.italic,
    uppercase: base.fontCaps === 2,
    underline: Boolean(base.underline),
    strikethrough: Boolean(base.strikethrough),
    textAlign,
    lineHeight,
    letterSpacingEm: typeof base.tracking === 'number' ? round2(base.tracking / 1000) : 0,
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

  return {
    text: td.text.replace(/\r\n?/g, '\n'),
    rotation,
    style,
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

async function importSinglePsdBuffer(
  fileName: string,
  buffer: ArrayBuffer,
  metaAcc: { id: string; name: string; mimeType: string }[],
  onStatus?: (msg: string) => void
): Promise<{
  record: StudioArtRecord;
  imageLayers: number;
  textLayers: number;
  mediaCount: number;
}> {
  const startMediaCount = metaAcc.length;
  onStatus?.(`Lendo pixels de ${fileName.split('/').pop()}...`);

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
  const baseTitle = (fileName.split('/').pop() ?? fileName).replace(/\.psd$/i, '').trim();

  const leaves = collectVisibleLeaves(psd.children);
  const layers: StudioLayer[] = [];

  // Find boundary of pure background stack (BG / FUNDO / solid / luminosity layers before first photo/text)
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

  // 1. Composite pure background stack with exact Canvas 2D blend modes (preserves luminosity/hue/color!)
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

  let bgMediaId: string | null = null;
  if (bgCanvas) {
    onStatus?.(`Exportando fundo real de ${baseTitle}...`);
    bgMediaId = await storeCanvasAsMedia(bgCanvas, `${baseTitle} · Fundo PSD`, metaAcc, 1600, 0.86);
  }

  // 2. Process all remaining foreground layers in exact bottom-to-top Z-index order
  let imageLayerCount = bgMediaId ? 1 : 0;
  let textLayerCount = 0;
  let zIdx = 1;

  for (let i = bgEndIdx; i < leaves.length; i++) {
    const lf = leaves[i];
    const node = lf.node;

    // Skip adjustment / camera raw meta layers (cannot be edited as standalone pixels cleanly)
    if (node.adjustment) continue;
    const nUpper = lf.name.toUpperCase();
    const gUpper = lf.groupName.toUpperCase();
    // Skip duplicate full-frame "CAMERA RAW" smart object if it duplicates the composite
    if ((nUpper.includes('CAMERA RAW') || gUpper.includes('CAMERA RAW')) && i === leaves.length - 1) {
      continue;
    }

    if (lf.isText) {
      const parsed = buildTextStyleFromPsd(node, docW);
      if (!parsed) continue;
      const left = node.left ?? 0;
      const top = node.top ?? 0;
      const w = Math.max(40, (node.right ?? left + 200) - left);
      const h = Math.max(24, (node.bottom ?? top + 60) - top);
      // Slight generous horizontal padding so mapped Studio fonts never awkwardly wrap
      const padX = Math.max(w * 0.08, 12);
      const finalX = ((left - padX * 0.5) / docW) * 100;
      const finalW = Math.min(120, ((w + padX) / docW) * 100);

      layers.push({
        id: uid('psd-tx'),
        name: lf.name,
        kind: 'text',
        x: round2(finalX),
        y: round2((top / docH) * 100),
        width: round2(finalW),
        height: round2(Math.max(3, (h / docH) * 100 * 1.18)),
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

    // Raster / Smart / Vector shape layer -> export real transparent WebP!
    const docLayerCanvas = renderSingleLayerToDocCanvas(node, docW, docH);
    if (!docLayerCanvas) continue;

    const cropped = cropCanvasToOpaqueBounds(docLayerCanvas);
    if (!cropped) continue;

    // Preserve exact aspect & bounds of visible cropped pixels
    const mediaId = await storeCanvasAsMedia(
      cropped.canvas,
      `${baseTitle} · ${lf.name}`,
      metaAcc,
      1400,
      0.86
    );

    const bm = mapStudioBlendMode(node.blendMode);
    layers.push({
      id: uid('psd-img'),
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
      mediaId,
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

  // 3. Add original flattened Photoshop composite as a hidden reference layer (toggle eye to compare!)
  if (psd.canvas && psd.canvas.width > 0 && psd.canvas.height > 0) {
    const refMediaId = await storeCanvasAsMedia(
      psd.canvas,
      `${baseTitle} · Referência PSD`,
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
      zIndex: zIdx++,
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
    name: baseTitle,
    category: 'culto',
    format,
    customWidth: docW,
    customHeight: docH,
    accentColor: '#3b82f6',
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
    imageLayers: imageLayerCount,
    textLayers: textLayerCount,
    mediaCount: metaAcc.length - startMediaCount,
  };
}

// ─── Public Entry Point ──────────────────────────────────────────────────────

export async function importPsdFilesOrZipToStudio(
  files: File[],
  onProgress?: (p: PsdImportProgress) => void
): Promise<PsdImportResult> {
  const entries: { fileName: string; readBuffer: () => Promise<ArrayBuffer> }[] = [];
  const errors: { fileName: string; message: string }[] = [];

  for (const file of files) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.zip')) {
      onProgress?.({ phase: 'reading', current: 0, total: 0, label: `Extraindo ${file.name}...` });
      try {
        const zip = await JSZip.loadAsync(await file.arrayBuffer());
        for (const key of Object.keys(zip.files).sort()) {
          const entry = zip.files[key];
          if (entry.dir) continue;
          const base = key.split('/').pop() ?? key;
          if (key.includes('__MACOSX/') || base.startsWith('._')) continue;
          if (!base.toLowerCase().endsWith('.psd')) continue;
          entries.push({ fileName: key, readBuffer: () => entry.async('arraybuffer') });
        }
      } catch (err) {
        errors.push({ fileName: file.name, message: err instanceof Error ? err.message : 'ZIP inválido.' });
      }
    } else if (lower.endsWith('.psd')) {
      entries.push({ fileName: file.name, readBuffer: () => file.arrayBuffer() });
    }
  }

  if (entries.length === 0) {
    throw new Error('Nenhum arquivo .PSD encontrado.');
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
      const imported = await importSinglePsdBuffer(entry.fileName, buf, metaAcc, (msg) => {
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
    throw new Error('Nenhum PSD pôde ser importado. Verifique se foram salvos em modo RGB com "Maximize Compatibility".');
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
  return { records, stats, errors };
}
