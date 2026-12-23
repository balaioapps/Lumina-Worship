import {
  readPsd,
  type Color,
  type Layer,
  type LayerEffectGradientOverlay,
  type LayerEffectsInfo,
  type Psd,
} from 'ag-psd';
import JSZip from 'jszip';
import { jsPDF } from 'jspdf';

export interface PsdSwatch {
  hex: string;
  pct: number;
}

export interface PsdTextRunSummary {
  text: string;
  font?: string;
  sizePx?: number;
  color?: string;
}

export interface PsdTextBlueprint {
  content: string;
  fontName: string;
  fauxBold: boolean;
  fauxItalic: boolean;
  fontSizePx: number | null;
  estCqw: number | null;
  lineHeightRatio: number | null;
  letterSpacingEm: number | null;
  align: string;
  colorHex: string | null;
  allCaps: boolean;
  underline: boolean;
  strikethrough: boolean;
  rotationDeg: number;
  runs: PsdTextRunSummary[];
}

export interface PsdLayerBlueprint {
  zIndex: number;
  depth: number;
  groupPath: string;
  name: string;
  kind: 'text' | 'image' | 'shape' | 'group' | 'adjustment' | 'smart' | 'solid';
  visible: boolean;
  clipping: boolean;
  hasMask: boolean;
  blendMode: string;
  opacityPct: number;
  boundsPx: { x: number; y: number; w: number; h: number };
  boundsPct: { x: number; y: number; w: number; h: number };
  fillColorHex: string | null;
  adjustmentType: string | null;
  effects: string[];
  text: PsdTextBlueprint | null;
}

export interface PsdDocumentBlueprint {
  fileName: string;
  width: number;
  height: number;
  aspectRatio: string;
  suggestedStudioFormat: '4:5' | '9:16' | '1:1' | '16:9';
  channels: number | null;
  bitsPerChannel: number | null;
  colorMode: string;
  totalLayers: number;
  visibleLayers: number;
  textLayerCount: number;
  fontsDetected: string[];
  dominantPalette: PsdSwatch[];
  layers: PsdLayerBlueprint[];
  warnings: string[];
  previewDataUrl: string | null;
  previewWidth: number;
  previewHeight: number;
}

export interface PsdConversionProgress {
  phase: 'reading-zip' | 'parsing-psd' | 'building-pdf' | 'done';
  current: number;
  total: number;
  label: string;
}

export interface PsdBatchResult {
  pdfBlob: Blob;
  pdfFileName: string;
  jsonBlob: Blob;
  jsonFileName: string;
  documents: PsdDocumentBlueprint[];
  errors: { fileName: string; message: string }[];
}

// ─── Color & Text Helpers ────────────────────────────────────────────────────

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

function unitVal(v: unknown): string {
  if (typeof v === 'number') return `${Math.round(v)}`;
  if (v && typeof v === 'object' && 'value' in v) {
    const uv = v as { value: number; units?: string };
    return `${Math.round(uv.value * 10) / 10}${uv.units === 'Pixels' ? 'px' : uv.units ? ` ${uv.units}` : ''}`;
  }
  return '?';
}

function pctVal(v: number | undefined): string {
  if (typeof v !== 'number') return '';
  return v <= 1 ? `${Math.round(v * 100)}%` : `${Math.round(v)}%`;
}

function sanitizePdfText(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\u2028\u2029\u0003]/g, '\n')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    // Strip characters outside Latin-1 / Windows-1252 printable range so built-in Helvetica stays crisp
    .replace(/[^\x0A\x20-\x7E\xA0-\xFF]/g, '');
}

function mapStudioFormat(w: number, h: number): '4:5' | '9:16' | '1:1' | '16:9' {
  const safeW = Math.max(1, w);
  const safeH = Math.max(1, h);
  const logRatio = Math.log(safeW / safeH);
  const candidates: { fmt: '4:5' | '9:16' | '1:1' | '16:9'; r: number }[] = [
    { fmt: '9:16', r: 9 / 16 },
    { fmt: '4:5', r: 4 / 5 },
    { fmt: '1:1', r: 1 },
    { fmt: '16:9', r: 16 / 9 },
  ];
  candidates.sort(
    (a, b) => Math.abs(Math.log(a.r) - logRatio) - Math.abs(Math.log(b.r) - logRatio)
  );
  return candidates[0].fmt;
}

function formatAspect(w: number, h: number): string {
  const r = w / Math.max(1, h);
  return `${r.toFixed(2)}:1`;
}

function colorModeLabel(mode: number | undefined): string {
  switch (mode) {
    case 0: return 'Bitmap';
    case 1: return 'Grayscale';
    case 2: return 'Indexed';
    case 3: return 'RGB';
    case 4: return 'CMYK';
    case 7: return 'Multichannel';
    case 8: return 'Duotone';
    case 9: return 'Lab';
    default: return mode !== undefined ? `Mode ${mode}` : 'RGB';
  }
}

// ─── Effects & Palette Extraction ────────────────────────────────────────────

function extractLayerEffects(effects: LayerEffectsInfo | undefined): string[] {
  if (!effects || effects.disabled) return [];
  const out: string[] = [];

  for (const ds of effects.dropShadow ?? []) {
    if (ds.enabled === false) continue;
    const col = psdColorToHex(ds.color) ?? '#000000';
    out.push(
      `DropShadow(${col} ${pctVal(ds.opacity)} ang:${Math.round(ds.angle ?? 90)}° dist:${unitVal(ds.distance)} size:${unitVal(ds.size)} ${ds.blendMode ?? ''})`.replace(/\s+/g, ' ').trim()
    );
  }
  for (const is of effects.innerShadow ?? []) {
    if (is.enabled === false) continue;
    const col = psdColorToHex(is.color) ?? '#000000';
    out.push(`InnerShadow(${col} ${pctVal(is.opacity)} dist:${unitVal(is.distance)} size:${unitVal(is.size)})`);
  }
  if (effects.outerGlow && effects.outerGlow.enabled !== false) {
    const og = effects.outerGlow;
    const col = psdColorToHex(og.color) ?? 'grad';
    out.push(`OuterGlow(${col} ${pctVal(og.opacity)} size:${unitVal(og.size)} ${og.blendMode ?? ''})`.replace(/\s+/g, ' ').trim());
  }
  if (effects.innerGlow && effects.innerGlow.enabled !== false) {
    const ig = effects.innerGlow;
    const col = psdColorToHex(ig.color) ?? 'grad';
    out.push(`InnerGlow(${col} ${pctVal(ig.opacity)} size:${unitVal(ig.size)})`);
  }
  for (const st of effects.stroke ?? []) {
    if (st.enabled === false) continue;
    const col = psdColorToHex(st.color) ?? st.fillType ?? '';
    out.push(`Stroke(${col} ${unitVal(st.size)} ${st.position ?? ''} ${pctVal(st.opacity)})`.replace(/\s+/g, ' ').trim());
  }
  for (const sf of effects.solidFill ?? []) {
    if (sf.enabled === false) continue;
    const col = psdColorToHex(sf.color) ?? '#FFFFFF';
    out.push(`ColorOverlay(${col} ${pctVal(sf.opacity)} ${sf.blendMode ?? ''})`.replace(/\s+/g, ' ').trim());
  }
  for (const go of (effects.gradientOverlay ?? []) as LayerEffectGradientOverlay[]) {
    if (go.enabled === false) continue;
    const stops =
      go.gradient && go.gradient.type === 'solid'
        ? go.gradient.colorStops
            .map((cs) => `${psdColorToHex(cs.color) ?? '?'}@${Math.round((cs.location ?? 0) * 100)}%`)
            .join('->')
        : go.gradient?.type ?? 'grad';
    out.push(
      `GradientOverlay(${go.type ?? 'linear'} ${Math.round(go.angle ?? 90)}° ${pctVal(go.opacity)} [${stops}] ${go.blendMode ?? ''})`.replace(/\s+/g, ' ').trim()
    );
  }
  if (effects.bevel && effects.bevel.enabled !== false) {
    const bv = effects.bevel;
    out.push(`Bevel(${bv.style ?? ''} size:${unitVal(bv.size)} str:${Math.round(bv.strength ?? 0)}%)`.replace(/\s+/g, ' ').trim());
  }
  if (effects.satin && effects.satin.enabled !== false) {
    const sa = effects.satin;
    out.push(`Satin(${psdColorToHex(sa.color) ?? ''} ${pctVal(sa.opacity)} dist:${unitVal(sa.distance)})`.replace(/\s+/g, ' ').trim());
  }
  if (effects.patternOverlay && effects.patternOverlay.enabled !== false) {
    out.push(`PatternOverlay(${pctVal(effects.patternOverlay.opacity)} scale:${effects.patternOverlay.scale ?? 100}%)`);
  }
  return out;
}

function extractDominantPalette(canvas: HTMLCanvasElement | undefined): PsdSwatch[] {
  if (!canvas || typeof document === 'undefined') return [];
  try {
    const sw = 64;
    const sh = Math.max(1, Math.round((canvas.height / Math.max(1, canvas.width)) * sw));
    const tmp = document.createElement('canvas');
    tmp.width = sw;
    tmp.height = sh;
    const ctx = tmp.getContext('2d');
    if (!ctx) return [];
    ctx.drawImage(canvas, 0, 0, sw, sh);
    const data = ctx.getImageData(0, 0, sw, sh).data;
    const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
    let total = 0;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      // Quantize to 24-step buckets for meaningful palette grouping
      const kr = Math.floor(r / 24);
      const kg = Math.floor(g / 24);
      const kb = Math.floor(b / 24);
      const key = `${kr}-${kg}-${kb}`;
      const cur = buckets.get(key);
      if (cur) {
        cur.r += r;
        cur.g += g;
        cur.b += b;
        cur.count += 1;
      } else {
        buckets.set(key, { r, g, b, count: 1 });
      }
      total += 1;
    }

    if (total === 0) return [];
    return Array.from(buckets.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6)
      .map((b) => ({
        hex: `#${toHexByte(b.r / b.count)}${toHexByte(b.g / b.count)}${toHexByte(b.b / b.count)}`,
        pct: Math.max(1, Math.round((b.count / total) * 100)),
      }));
  } catch {
    return [];
  }
}

function buildPreviewDataUrl(
  canvas: HTMLCanvasElement | undefined,
  maxEdge = 1120
): { url: string | null; width: number; height: number } {
  if (!canvas || typeof document === 'undefined' || canvas.width <= 0 || canvas.height <= 0) {
    return { url: null, width: 0, height: 0 };
  }
  try {
    const scale = Math.min(1, maxEdge / Math.max(canvas.width, canvas.height));
    const tw = Math.max(1, Math.round(canvas.width * scale));
    const th = Math.max(1, Math.round(canvas.height * scale));
    const out = document.createElement('canvas');
    out.width = tw;
    out.height = th;
    const ctx = out.getContext('2d');
    if (!ctx) return { url: null, width: 0, height: 0 };
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, tw, th);
    ctx.drawImage(canvas, 0, 0, tw, th);
    return {
      url: out.toDataURL('image/jpeg', 0.84),
      width: tw,
      height: th,
    };
  } catch {
    return { url: null, width: 0, height: 0 };
  }
}

// ─── Layer Tree Flattening ───────────────────────────────────────────────────

function extractFillColor(layer: Layer): string | null {
  const vf = (layer as unknown as { vectorFill?: { type?: string; color?: Color } }).vectorFill;
  if (vf && vf.type === 'color' && vf.color) {
    return psdColorToHex(vf.color);
  }
  return null;
}

function detectLayerKind(layer: Layer): PsdLayerBlueprint['kind'] {
  if (layer.children && layer.children.length > 0) return 'group';
  if (layer.text) return 'text';
  if (layer.adjustment) return 'adjustment';
  if (layer.placedLayer) return 'smart';
  const vf = (layer as unknown as { vectorFill?: { type?: string } }).vectorFill;
  if (layer.vectorMask || vf) return vf?.type === 'color' && !layer.vectorMask ? 'solid' : 'shape';
  return 'image';
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function parseTextLayer(layer: Layer, docWidth: number): PsdTextBlueprint | null {
  const td = layer.text;
  if (!td) return null;

  const t = td.transform;
  const scaleX = t ? Math.hypot(t[0], t[1]) : 1;
  const scaleY = t ? Math.hypot(t[2], t[3]) : 1;
  const rotationDeg = t ? Math.round((Math.atan2(t[1], t[0]) * 180) / Math.PI) : 0;

  const baseStyle = td.style ?? td.styleRuns?.[0]?.style ?? {};
  const rawSize = baseStyle.fontSize ?? null;
  const effSize = rawSize !== null ? round1(rawSize * (scaleY || scaleX || 1)) : null;
  const effLeading =
    typeof baseStyle.leading === 'number' && rawSize && rawSize > 0
      ? Math.round((baseStyle.leading / rawSize) * 100) / 100
      : null;

  const runs: PsdTextRunSummary[] = [];
  if (td.styleRuns && td.styleRuns.length > 1) {
    let cursor = 0;
    for (const run of td.styleRuns.slice(0, 8)) {
      const seg = td.text.slice(cursor, cursor + run.length);
      cursor += run.length;
      if (!seg.trim()) continue;
      runs.push({
        text: seg.replace(/\r/g, ' ').slice(0, 60),
        font: run.style.font?.name,
        sizePx:
          typeof run.style.fontSize === 'number'
            ? round1(run.style.fontSize * (scaleY || scaleX || 1))
            : undefined,
        color: psdColorToHex(run.style.fillColor) ?? undefined,
      });
    }
  }

  return {
    content: (td.text ?? '').replace(/\r/g, '\n'),
    fontName: baseStyle.font?.name ?? 'Unknown',
    fauxBold: Boolean(baseStyle.fauxBold),
    fauxItalic: Boolean(baseStyle.fauxItalic),
    fontSizePx: effSize,
    estCqw: effSize !== null && docWidth > 0 ? Math.round((effSize / docWidth) * 1000) / 10 : null,
    lineHeightRatio: effLeading,
    letterSpacingEm:
      typeof baseStyle.tracking === 'number' ? Math.round((baseStyle.tracking / 1000) * 1000) / 1000 : null,
    align: td.paragraphStyle?.justification ?? 'left',
    colorHex: psdColorToHex(baseStyle.fillColor),
    allCaps: baseStyle.fontCaps === 2,
    underline: Boolean(baseStyle.underline),
    strikethrough: Boolean(baseStyle.strikethrough),
    rotationDeg,
    runs,
  };
}

function parsePsdDocument(fileName: string, buffer: ArrayBuffer): PsdDocumentBlueprint {
  const warnings: string[] = [];
  let psd: Psd;
  try {
    psd = readPsd(buffer, {
      skipLayerImageData: true,
      skipCompositeImageData: false,
      skipThumbnail: true,
    });
  } catch (err) {
    warnings.push(`Tentativa fallback sem imagem composta (${err instanceof Error ? err.message : 'erro'})`);
    psd = readPsd(buffer, {
      skipLayerImageData: true,
      skipCompositeImageData: true,
      skipThumbnail: true,
    });
  }

  const docW = Math.max(1, psd.width || 1080);
  const docH = Math.max(1, psd.height || 1350);

  const layers: PsdLayerBlueprint[] = [];
  const fontsSet = new Set<string>();
  let zCounter = 1;

  // ag-psd stores children in bottom-to-top stacking order (index 0 = background)
  const walk = (nodes: Layer[] | undefined, depth: number, groupPath: string) => {
    if (!nodes) return;
    for (const node of nodes) {
      const kind = detectLayerKind(node);
      const name = node.name?.trim() || `(sem nome #${zCounter})`;
      const left = node.left ?? 0;
      const top = node.top ?? 0;
      const right = node.right ?? left;
      const bottom = node.bottom ?? top;
      const w = Math.max(0, right - left);
      const h = Math.max(0, bottom - top);
      const textBp = kind === 'text' ? parseTextLayer(node, docW) : null;

      if (textBp?.fontName && textBp.fontName !== 'Unknown') {
        fontsSet.add(textBp.fontName);
      }
      if (textBp?.runs) {
        for (const r of textBp.runs) {
          if (r.font) fontsSet.add(r.font);
        }
      }

      const rawOpacity = typeof node.opacity === 'number' ? node.opacity : 1;
      const opacityPct = Math.round((rawOpacity > 1 ? rawOpacity / 255 : rawOpacity) * 100);

      layers.push({
        zIndex: zCounter++,
        depth,
        groupPath,
        name,
        kind,
        visible: !node.hidden,
        clipping: Boolean(node.clipping),
        hasMask: Boolean(node.mask || node.vectorMask),
        blendMode: node.blendMode ?? 'normal',
        opacityPct,
        boundsPx: { x: Math.round(left), y: Math.round(top), w: Math.round(w), h: Math.round(h) },
        boundsPct: {
          x: round1((left / docW) * 100),
          y: round1((top / docH) * 100),
          w: round1((w / docW) * 100),
          h: round1((h / docH) * 100),
        },
        fillColorHex: extractFillColor(node),
        adjustmentType: node.adjustment?.type ?? null,
        effects: extractLayerEffects(node.effects),
        text: textBp,
      });

      if (node.children && node.children.length > 0) {
        walk(node.children, depth + 1, groupPath ? `${groupPath} / ${name}` : name);
      }
    }
  };

  walk(psd.children, 0, '');

  const preview = buildPreviewDataUrl(psd.canvas, 1120);
  const dominantPalette = extractDominantPalette(psd.canvas);
  if (!preview.url) {
    warnings.push('PSD sem imagem composta embutida (salve com "Maximize Compatibility" no Photoshop para incluir o preview).');
  }

  return {
    fileName,
    width: docW,
    height: docH,
    aspectRatio: formatAspect(docW, docH),
    suggestedStudioFormat: mapStudioFormat(docW, docH),
    channels: psd.channels ?? null,
    bitsPerChannel: psd.bitsPerChannel ?? null,
    colorMode: colorModeLabel(psd.colorMode),
    totalLayers: layers.length,
    visibleLayers: layers.filter((l) => l.visible).length,
    textLayerCount: layers.filter((l) => l.kind === 'text').length,
    fontsDetected: Array.from(fontsSet).sort(),
    dominantPalette,
    layers,
    warnings,
    previewDataUrl: preview.url,
    previewWidth: preview.width,
    previewHeight: preview.height,
  };
}

// ─── PDF Blueprint Builder ───────────────────────────────────────────────────

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [100, 116, 139];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function kindBadgeColor(kind: PsdLayerBlueprint['kind']): [number, number, number] {
  switch (kind) {
    case 'text': return [37, 99, 235];
    case 'image': return [13, 148, 136];
    case 'shape': return [147, 51, 234];
    case 'solid': return [217, 119, 6];
    case 'smart': return [225, 29, 72];
    case 'adjustment': return [100, 116, 139];
    case 'group': return [51, 65, 85];
  }
}

function buildBlueprintPdf(documents: PsdDocumentBlueprint[]): Blob {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const pageW = pdf.internal.pageSize.getWidth(); // 210
  const pageH = pdf.internal.pageSize.getHeight(); // 297
  const margin = 12;
  const contentW = pageW - margin * 2;

  const drawFooter = (pageNum: number, totalPages: number) => {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(120, 128, 140);
    pdf.text('Lumina Studio - PSD Blueprint Pack (100% offline)', margin, pageH - 6);
    pdf.text(`Pag. ${pageNum}/${totalPages}`, pageW - margin, pageH - 6, { align: 'right' });
  };

  // ── Page 1: Batch Cover & Summary ──
  pdf.setFillColor(12, 16, 28);
  pdf.rect(0, 0, pageW, 44, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(19);
  pdf.text('Lumina Studio - PSD Blueprint Pack', margin, 20);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(190, 204, 224);
  const nowStr = new Date().toLocaleString('pt-BR');
  pdf.text(`${documents.length} arquivo(s) PSD convertido(s)  |  Gerado em ${sanitizePdfText(nowStr)}`, margin, 29);
  pdf.setFontSize(8.5);
  pdf.text('Contem preview visual, paleta dominante, fontes, arvore Z-index em px/% e efeitos de cada camada.', margin, 36);

  let y = 54;
  pdf.setTextColor(20, 24, 34);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.text('Resumo dos PSDs', margin, y);
  y += 6;

  // Summary table header
  pdf.setFillColor(241, 245, 249);
  pdf.rect(margin, y, contentW, 7, 'F');
  pdf.setFontSize(8);
  pdf.setTextColor(51, 65, 85);
  pdf.text('#', margin + 2, y + 4.8);
  pdf.text('Arquivo', margin + 9, y + 4.8);
  pdf.text('Dimensoes', margin + 92, y + 4.8);
  pdf.text('Formato', margin + 118, y + 4.8);
  pdf.text('Camadas', margin + 138, y + 4.8);
  pdf.text('Textos', margin + 158, y + 4.8);
  pdf.text('Fontes', margin + 172, y + 4.8);
  y += 8.5;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  documents.forEach((doc, idx) => {
    if (y > pageH - 22) {
      pdf.addPage();
      y = 16;
    }
    pdf.setTextColor(15, 23, 42);
    const shortName = sanitizePdfText(doc.fileName).slice(0, 44);
    pdf.text(String(idx + 1), margin + 2, y + 4);
    pdf.text(shortName, margin + 9, y + 4);
    pdf.text(`${doc.width}x${doc.height}`, margin + 92, y + 4);
    pdf.text(doc.suggestedStudioFormat, margin + 118, y + 4);
    pdf.text(`${doc.visibleLayers}/${doc.totalLayers}`, margin + 138, y + 4);
    pdf.text(String(doc.textLayerCount), margin + 158, y + 4);
    pdf.text(String(doc.fontsDetected.length), margin + 172, y + 4);
    pdf.setDrawColor(226, 232, 240);
    pdf.line(margin, y + 6.5, pageW - margin, y + 6.5);
    y += 7.5;
  });

  // ── Per-PSD Pages ──
  documents.forEach((doc, docIdx) => {
    pdf.addPage();

    // Header bar
    pdf.setFillColor(15, 23, 42);
    pdf.rect(0, 0, pageW, 24, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12.5);
    const titleLines = pdf.splitTextToSize(`${docIdx + 1}. ${sanitizePdfText(doc.fileName)}`, contentW);
    pdf.text(titleLines[0] ?? doc.fileName, margin, 10);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(186, 200, 220);
    pdf.text(
      `${doc.width} x ${doc.height} px (${doc.aspectRatio})  |  Formato Studio sugerido: ${doc.suggestedStudioFormat}  |  ${doc.colorMode} ${doc.bitsPerChannel ?? 8}bit  |  ${doc.visibleLayers}/${doc.totalLayers} camadas visiveis`,
      margin,
      18
    );

    let cy = 32;

    // Preview image (left column) + Palette & Metadata (right column)
    const imgBoxW = 104;
    const imgBoxH = 132;
    pdf.setFillColor(244, 246, 250);
    pdf.setDrawColor(214, 220, 230);
    pdf.rect(margin, cy, imgBoxW, imgBoxH, 'FD');
    if (doc.previewDataUrl && doc.previewWidth > 0 && doc.previewHeight > 0) {
      const fitScale = Math.min((imgBoxW - 4) / doc.previewWidth, (imgBoxH - 4) / doc.previewHeight);
      const dw = doc.previewWidth * fitScale;
      const dh = doc.previewHeight * fitScale;
      const dx = margin + (imgBoxW - dw) / 2;
      const dy = cy + (imgBoxH - dh) / 2;
      pdf.addImage(doc.previewDataUrl, 'JPEG', dx, dy, dw, dh);
    } else {
      pdf.setFontSize(8.5);
      pdf.setTextColor(100, 116, 139);
      pdf.text('Sem preview embutido', margin + 28, cy + imgBoxH / 2);
    }

    // Right sidebar: Palette, Fonts & Warnings
    const rx = margin + imgBoxW + 8;
    const rw = pageW - margin - rx;
    let ry = cy + 4;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(15, 23, 42);
    pdf.text('Paleta Dominante', rx, ry);
    ry += 5;

    doc.dominantPalette.forEach((sw) => {
      const [r, g, b] = hexToRgbTuple(sw.hex);
      pdf.setFillColor(r, g, b);
      pdf.setDrawColor(180, 188, 200);
      pdf.rect(rx, ry, 10, 6.2, 'FD');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.setTextColor(30, 41, 59);
      pdf.text(sw.hex, rx + 13, ry + 4.4);
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(100, 116, 139);
      pdf.text(`${sw.pct}%`, rx + 34, ry + 4.4);
      ry += 8;
    });

    ry += 4;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(15, 23, 42);
    pdf.text(`Fontes Detectadas (${doc.fontsDetected.length})`, rx, ry);
    ry += 5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.8);
    pdf.setTextColor(51, 65, 85);
    if (doc.fontsDetected.length === 0) {
      pdf.text('Nenhuma camada de texto editavel.', rx, ry);
      ry += 4.5;
    } else {
      for (const fontName of doc.fontsDetected.slice(0, 14)) {
        const lines = pdf.splitTextToSize(`- ${sanitizePdfText(fontName)}`, rw);
        pdf.text(lines[0] ?? fontName, rx, ry);
        ry += 4.1;
        if (ry > cy + imgBoxH - 18) break;
      }
    }

    if (doc.warnings.length > 0) {
      ry += 4;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.setTextColor(180, 83, 9);
      pdf.text('Avisos:', rx, ry);
      ry += 4;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      for (const w of doc.warnings) {
        const wl = pdf.splitTextToSize(sanitizePdfText(w), rw);
        pdf.text(wl, rx, ry);
        ry += wl.length * 3.3 + 1;
      }
    }

    cy += imgBoxH + 10;

    // Quick dump of visible text layers (top-to-bottom visually)
    const textLayers = doc.layers
      .filter((l) => l.kind === 'text' && l.visible && l.text)
      .sort((a, b) => a.boundsPct.y - b.boundsPct.y);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(15, 23, 42);
    pdf.text(`Textos Visiveis (${textLayers.length})`, margin, cy);
    cy += 5.5;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.8);
    if (textLayers.length === 0) {
      pdf.setTextColor(100, 116, 139);
      pdf.text('Nenhum texto editavel visivel neste PSD.', margin, cy);
      cy += 6;
    } else {
      for (const tl of textLayers.slice(0, 18)) {
        const txt = tl.text!;
        const single = sanitizePdfText(txt.content.replace(/\n/g, ' / '));
        const meta = `[y:${tl.boundsPct.y}% x:${tl.boundsPct.x}% w:${tl.boundsPct.w}% | ${sanitizePdfText(txt.fontName)} ${txt.fontSizePx ?? '?'}px (${txt.estCqw ?? '?'}cqw) ${txt.colorHex ?? ''}]`;
        const wrapped = pdf.splitTextToSize(`"${single}"  ${meta}`, contentW);
        if (cy + wrapped.length * 3.8 > pageH - 14) break;
        pdf.setTextColor(15, 23, 42);
        pdf.text(wrapped, margin, cy);
        cy += wrapped.length * 3.8 + 1.2;
      }
    }

    // ── Complete Z-Index Layer Blueprint Pages ──
    pdf.addPage();
    let ly = 16;

    const drawLayerHeader = () => {
      pdf.setFillColor(241, 245, 249);
      pdf.rect(margin, ly - 4, contentW, 8, 'F');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.setTextColor(15, 23, 42);
      pdf.text(`Arvore Completa de Camadas (Z-Index: 1 fundo -> topo) - ${sanitizePdfText(doc.fileName).slice(0, 52)}`, margin + 2, ly + 1.2);
      ly += 8;
    };

    drawLayerHeader();

    for (const layer of doc.layers) {
      const detailLines: string[] = [];
      const flags: string[] = [];
      if (!layer.visible) flags.push('OCULTA');
      if (layer.clipping) flags.push('CLIPPING');
      if (layer.hasMask) flags.push('MASK');
      if (layer.fillColorHex) flags.push(`fill:${layer.fillColorHex}`);
      if (layer.adjustmentType) flags.push(`adj:${layer.adjustmentType}`);

      detailLines.push(
        `Pos %: x=${layer.boundsPct.x}% y=${layer.boundsPct.y}% w=${layer.boundsPct.w}% h=${layer.boundsPct.h}%  |  px: ${layer.boundsPx.x},${layer.boundsPx.y} (${layer.boundsPx.w}x${layer.boundsPx.h})  |  Op:${layer.opacityPct}%  Blend:${layer.blendMode}${flags.length ? `  |  ${flags.join(', ')}` : ''}`
      );

      if (layer.text) {
        const t = layer.text;
        const cleanCopy = sanitizePdfText(t.content.replace(/\n/g, ' \\n '));
        detailLines.push(`TXT: "${cleanCopy}"`);
        detailLines.push(
          `Font: ${sanitizePdfText(t.fontName)}${t.fauxBold ? ' [FauxBold]' : ''}${t.fauxItalic ? ' [Italic]' : ''} | Size: ${t.fontSizePx ?? '?'}px (~${t.estCqw ?? '?'}cqw) | LH:${t.lineHeightRatio ?? 'auto'} | Track:${t.letterSpacingEm ?? 0}em | Align:${t.align} | Cor:${t.colorHex ?? '?'}${t.allCaps ? ' | CAPS' : ''}${t.rotationDeg ? ` | Rot:${t.rotationDeg}°` : ''}`
        );
        if (t.runs.length > 1) {
          const runsStr = t.runs
            .map((r) => `"${sanitizePdfText(r.text)}"(${r.color ?? ''}${r.sizePx ? ` ${r.sizePx}px` : ''})`)
            .join(' ; ');
          detailLines.push(`Runs: ${runsStr}`);
        }
      }

      if (layer.effects.length > 0) {
        detailLines.push(`FX: ${sanitizePdfText(layer.effects.join(' | '))}`);
      }

      const wrappedDetails = detailLines.flatMap((line) =>
        pdf.splitTextToSize(line, contentW - 4 - Math.min(20, layer.depth * 3))
      );
      const blockH = 5.2 + wrappedDetails.length * 3.15 + 2.5;

      if (ly + blockH > pageH - 12) {
        pdf.addPage();
        ly = 16;
        drawLayerHeader();
      }

      const indent = Math.min(20, layer.depth * 3);
      const bx = margin + indent;
      const [br, bgc, bb] = kindBadgeColor(layer.kind);

      // Subtle card background
      pdf.setFillColor(layer.visible ? 250 : 244, layer.visible ? 251 : 244, layer.visible ? 253 : 246);
      pdf.setDrawColor(226, 232, 240);
      pdf.rect(bx, ly - 1, contentW - indent, blockH - 1.2, 'FD');

      // Kind badge
      const badgeLabel = layer.kind === 'adjustment' ? 'ADJUST' : layer.kind.toUpperCase();
      pdf.setFillColor(br, bgc, bb);
      pdf.rect(bx + 1.5, ly + 0.3, 13.5, 3.6, 'F');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(5.7);
      pdf.setTextColor(255, 255, 255);
      pdf.text(badgeLabel, bx + 8.25, ly + 2.9, { align: 'center' });

      // Header line: Z-index + Name + Group
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.6);
      pdf.setTextColor(layer.visible ? 15 : 120, layer.visible ? 23 : 128, layer.visible ? 42 : 140);
      const pathNote = layer.groupPath ? `  [${sanitizePdfText(layer.groupPath)}]` : '';
      const heading = sanitizePdfText(`Z${layer.zIndex} - ${layer.name}${pathNote}`).slice(0, 88);
      pdf.text(heading, bx + 16, ly + 3.1);

      // Detail lines
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.6);
      pdf.setTextColor(layer.visible ? 51 : 130, layer.visible ? 65 : 138, layer.visible ? 85 : 150);
      let dy = ly + 6.9;
      for (const dl of wrappedDetails) {
        pdf.text(dl, bx + 2.2, dy);
        dy += 3.15;
      }

      ly += blockH;
    }
  });

  // Add page numbers across all pages
  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    drawFooter(p, totalPages);
  }

  return pdf.output('blob');
}

// ─── Public Batch Entry Point ────────────────────────────────────────────────

export async function convertPsdZipOrFilesToPdf(
  files: File[],
  onProgress?: (p: PsdConversionProgress) => void
): Promise<PsdBatchResult> {
  const psdEntries: { fileName: string; readBuffer: () => Promise<ArrayBuffer> }[] = [];
  const errors: { fileName: string; message: string }[] = [];

  for (const file of files) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.zip')) {
      onProgress?.({ phase: 'reading-zip', current: 0, total: 0, label: `Extraindo ${file.name}...` });
      try {
        const zip = await JSZip.loadAsync(await file.arrayBuffer());
        const keys = Object.keys(zip.files).sort();
        for (const key of keys) {
          const entry = zip.files[key];
          if (entry.dir) continue;
          const base = key.split('/').pop() ?? key;
          // Ignore macOS metadata folders & hidden dotfiles
          if (key.includes('__MACOSX/') || base.startsWith('._')) continue;
          if (!base.toLowerCase().endsWith('.psd')) continue;
          psdEntries.push({
            fileName: key,
            readBuffer: () => entry.async('arraybuffer'),
          });
        }
      } catch (err) {
        errors.push({
          fileName: file.name,
          message: err instanceof Error ? err.message : 'Falha ao abrir arquivo ZIP.',
        });
      }
    } else if (lower.endsWith('.psd')) {
      psdEntries.push({
        fileName: file.name,
        readBuffer: () => file.arrayBuffer(),
      });
    }
  }

  if (psdEntries.length === 0) {
    throw new Error('Nenhum arquivo .PSD encontrado no ZIP ou seleção.');
  }

  const documents: PsdDocumentBlueprint[] = [];
  for (let i = 0; i < psdEntries.length; i++) {
    const entry = psdEntries[i];
    onProgress?.({
      phase: 'parsing-psd',
      current: i + 1,
      total: psdEntries.length,
      label: `Analisando ${i + 1}/${psdEntries.length}: ${entry.fileName.split('/').pop() ?? entry.fileName}`,
    });
    try {
      const buf = await entry.readBuffer();
      const doc = parsePsdDocument(entry.fileName, buf);
      documents.push(doc);
    } catch (err) {
      errors.push({
        fileName: entry.fileName,
        message: err instanceof Error ? err.message : 'Não foi possível ler este PSD.',
      });
    }
  }

  if (documents.length === 0) {
    throw new Error('Nenhum PSD pôde ser convertido. Verifique se os arquivos são PSDs válidos.');
  }

  onProgress?.({
    phase: 'building-pdf',
    current: documents.length,
    total: documents.length,
    label: `Gerando PDF Blueprint com ${documents.length} flyer(s)...`,
  });

  const pdfBlob = buildBlueprintPdf(documents);
  const stamp = new Date().toISOString().slice(0, 10);
  const pdfFileName = `psd-blueprints-${stamp}-${documents.length}arquivos.pdf`;
  const jsonFileName = `psd-blueprints-${stamp}-${documents.length}arquivos.json`;

  // Compact JSON without embedded base64 JPEG data URLs
  const jsonPayload = documents.map(({ previewDataUrl: _p, ...rest }) => rest);
  const jsonBlob = new Blob([JSON.stringify({ generatedAt: new Date().toISOString(), documents: jsonPayload }, null, 2)], {
    type: 'application/json',
  });

  onProgress?.({ phase: 'done', current: documents.length, total: documents.length, label: 'Concluído!' });
  return { pdfBlob, pdfFileName, jsonBlob, jsonFileName, documents, errors };
}

export function downloadBlueprintBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
