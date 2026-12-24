import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import {
  loadPresentationMediaMeta,
  saveMediaBlob,
  savePresentationMediaMeta,
} from './mediaStorage';
import {
  canvasToBlob,
  downscaleCanvas,
  extractPsdTemplateAssets,
  slugifyTemplateName,
  type PsdImportMode,
} from './studioPsdImporter';
import { sanitizeStudioCatalog } from './studioStore';
import type {
  StudioArt,
  StudioArtCategory,
  StudioArtRecord,
  StudioFormat,
  StudioLayer,
} from '../types/studio';

export const LUMINA_PACK_SCHEMA = 'lumina-pack.v1' as const;
export const LUMINA_PUBLIC_TEMPLATES_BASE = '/assets/studio-templates';

export interface LuminaPackLayerEntry {
  id: string;
  zIndex: number;
  name: string;
  kind: StudioLayer['kind'];
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  blendMode: string;
  hasTextData: boolean;
  textPreview?: string;
  assetPath?: string;
  publicUrl?: string;
  layer: StudioLayer;
}

export interface LuminaPackTemplateManifest {
  schema: typeof LUMINA_PACK_SCHEMA;
  slug: string;
  title: string;
  sourceFileName: string;
  category: StudioArtCategory;
  importMode: PsdImportMode;
  format: StudioFormat;
  width: number;
  height: number;
  accentColor: string;
  dominantPalette: { hex: string; pct: number }[];
  fontsDetected: string[];
  previewPath: string;
  previewPublicUrl: string;
  backgroundPath: string | null;
  backgroundPublicUrl: string | null;
  imageLayerCount: number;
  textLayerCount: number;
  layers: LuminaPackLayerEntry[];
  art: StudioArt;
}

export interface LuminaPackCatalog {
  schema: typeof LUMINA_PACK_SCHEMA;
  generatedAt: string;
  totalTemplates: number;
  importMode: PsdImportMode;
  category: StudioArtCategory;
  publicBasePath: string;
  templates: LuminaPackTemplateManifest[];
}

export interface TemplatePackProgress {
  phase: 'reading' | 'parsing' | 'rendering-layers' | 'building-pdf' | 'zipping' | 'done';
  current: number;
  total: number;
  label: string;
}

export interface TemplatePackOptions {
  importMode: PsdImportMode;
  category: StudioArtCategory;
}

export interface TemplatePackBatchResult {
  catalog: LuminaPackCatalog;
  zipBlob: Blob;
  zipFileName: string;
  pdfBlob: Blob;
  pdfFileName: string;
  catalogBlob: Blob;
  catalogFileName: string;
  totalSizeBytes: number;
  errors: { fileName: string; message: string }[];
}

interface RegistryEntrySummary {
  slug: string;
  title: string;
  category: StudioArtCategory;
  accentColor: string;
  format: StudioFormat;
  width: number;
  height: number;
  previewPublicUrl: string;
  art: StudioArt;
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function ensureUniqueSlug(base: string, used: Set<string>): string {
  const clean = slugifyTemplateName(base) || 'template';
  if (!used.has(clean)) {
    used.add(clean);
    return clean;
  }
  let idx = 2;
  while (used.has(`${clean}-${idx}`)) idx += 1;
  const next = `${clean}-${idx}`;
  used.add(next);
  return next;
}

function safePdfText(value: string, maxLen = 72): string {
  const clean = value
    .replace(/[^\x20-\x7E\u00C0-\u00FF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 3)}...` : clean;
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [59, 130, 246];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 59,
    Number.isFinite(g) ? g : 130,
    Number.isFinite(b) ? b : 246,
  ];
}

function canvasToJpegDataUrl(canvas: HTMLCanvasElement, maxEdge = 900, quality = 0.82): string {
  const scaled = downscaleCanvas(canvas, maxEdge);
  // Paint dark neutral backdrop so transparent PNG/PSD previews don't turn black awkwardly in JPEG
  const out = document.createElement('canvas');
  out.width = scaled.width;
  out.height = scaled.height;
  const ctx = out.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(scaled, 0, 0);
  }
  return out.toDataURL('image/jpeg', quality);
}

function buildRegistryTs(entries: RegistryEntrySummary[]): string {
  const header = `// Gerado automaticamente pelo Lumina Studio (${LUMINA_PACK_SCHEMA})
// Extraia as pastas dos templates em: public/assets/studio-templates/<slug>/
// Depois importe LUMINA_PACK_TEMPLATE_DEFS em src/data/studioTemplates.ts

import type { StudioArt, StudioFormat } from '../types/studio';
import type { StudioTemplateDef } from './studioTemplates';

`;

  const artsJson = JSON.stringify(
    entries.map((e) => e.art),
    null,
    2
  );

  const defsLines = entries.map((e) => {
    const desc = `${e.width}x${e.height} (${e.format}) - Pacote base importado`;
    return `  {
    id: ${JSON.stringify(`pack-${e.slug}`)},
    name: ${JSON.stringify(e.title)},
    description: ${JSON.stringify(desc)},
    category: ${JSON.stringify(e.category)},
    accentColor: ${JSON.stringify(e.accentColor)},
    previewBgCss: ${JSON.stringify(`url('${e.previewPublicUrl}') center/cover no-repeat, #0b1120`)},
    build: (_format: StudioFormat): StudioArt => ({
      ...structuredClone(LUMINA_PACK_BASE_ARTS.find((a) => a.id === ${JSON.stringify(`pack-${e.slug}`)})!),
      id: \`art-\${Date.now().toString(36)}-\${Math.random().toString(36).slice(2, 6)}\`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }),
  }`;
  });

  return `${header}export const LUMINA_PACK_BASE_ARTS: StudioArt[] = ${artsJson};

export const LUMINA_PACK_TEMPLATE_DEFS: StudioTemplateDef[] = [
${defsLines.join(',\n')}
];
`;
}

function buildReadmeMd(catalog: LuminaPackCatalog): string {
  const rows = catalog.templates.map(
    (t) =>
      `| ${t.title} | \`${t.slug}\` | ${t.width}x${t.height} (${t.format}) | ${t.imageLayerCount} img / ${t.textLayerCount} txt | \`${LUMINA_PUBLIC_TEMPLATES_BASE}/${t.slug}/\` |`
  );
  return `# Lumina Template Pack (\`${catalog.schema}\`)

Gerado offline no PC em **${catalog.generatedAt}**.
Total de templates: **${catalog.totalTemplates}** | Modo: **${catalog.importMode}** | Categoria padrão: **${catalog.category}**

## Estrutura do pacote

- \`catalog.json\` — índice completo dos templates (dimensões, paleta, fontes e caminhos)
- \`catalog.pdf\` — catálogo visual para enviar no chat e revisar camadas rapidamente
- \`templates-registry.ts\` — código TypeScript pronto com \`LUMINA_PACK_BASE_ARTS\` e \`LUMINA_PACK_TEMPLATE_DEFS\`
- \`<slug>/manifest.json\` — definição completa das camadas do template
- \`<slug>/preview.webp\` — imagem final flattened de referência
- \`<slug>/background.webp\` — fundo separado (quando existir)
- \`<slug>/layers/zXX-*.webp\` — camadas recortadas com transparência

## Como integrar como modelo base no app

1. Extraia cada pasta \`<slug>/\` dentro de \`public/assets/studio-templates/\`.
2. Copie \`templates-registry.ts\` para \`src/data/studioPackTemplates.ts\` (ou integre em \`src/data/studioTemplates.ts\`).
3. Espalhe \`...LUMINA_PACK_TEMPLATE_DEFS\` dentro de \`STUDIO_TEMPLATES\`.
4. Para enviar no chat do AI Studio, mande o **\`catalog.pdf\`** + **\`catalog.json\`** (leves) junto do **.ZIP**.

## Templates incluídos

| Título | Slug | Formato | Camadas | Pasta destino |
| --- | --- | --- | --- | --- |
${rows.join('\n')}
`;
}

function buildCatalogPdf(
  catalog: LuminaPackCatalog,
  previews: Map<string, { dataUrl: string; width: number; height: number }>
): Blob {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 12;

  // Cover page
  doc.setFillColor(11, 17, 32);
  doc.rect(0, 0, pageW, pageH, 'F');

  doc.setTextColor(96, 165, 250);
  doc.setFontSize(10);
  doc.text('LUMINA STUDIO · PACOTE BASE OFFLINE', margin, 22);

  doc.setTextColor(248, 250, 252);
  doc.setFontSize(22);
  doc.text('Catalogo de Templates PSD', margin, 34);

  doc.setTextColor(148, 163, 184);
  doc.setFontSize(10);
  doc.text(
    safePdfText(
      `Schema: ${catalog.schema}  |  Total: ${catalog.totalTemplates} template(s)  |  Modo: ${catalog.importMode}  |  Categoria: ${catalog.category}`,
      110
    ),
    margin,
    43
  );
  doc.text(
    safePdfText(`Destino no app: ${catalog.publicBasePath}/<slug>/`, 110),
    margin,
    49
  );

  let y = 62;
  doc.setFillColor(30, 41, 59);
  doc.rect(margin, y - 5, pageW - margin * 2, 8, 'F');
  doc.setTextColor(226, 232, 240);
  doc.setFontSize(8.5);
  doc.text('#', margin + 2, y);
  doc.text('Template', margin + 10, y);
  doc.text('Formato', margin + 98, y);
  doc.text('Camadas', margin + 132, y);
  doc.text('Cor destaque', margin + 158, y);
  y += 9;

  for (let i = 0; i < catalog.templates.length; i++) {
    if (y > pageH - 18) {
      doc.addPage();
      doc.setFillColor(11, 17, 32);
      doc.rect(0, 0, pageW, pageH, 'F');
      y = 20;
    }
    const tpl = catalog.templates[i];
    if (i % 2 === 1) {
      doc.setFillColor(15, 23, 42);
      doc.rect(margin, y - 4.8, pageW - margin * 2, 7.2, 'F');
    }
    doc.setTextColor(148, 163, 184);
    doc.text(String(i + 1).padStart(2, '0'), margin + 2, y);
    doc.setTextColor(241, 245, 249);
    doc.text(safePdfText(tpl.title, 44), margin + 10, y);
    doc.setTextColor(148, 163, 184);
    doc.text(`${tpl.width}x${tpl.height} (${tpl.format})`, margin + 98, y);
    doc.text(`${tpl.imageLayerCount} img / ${tpl.textLayerCount} txt`, margin + 132, y);

    const [r, g, b] = hexToRgbTuple(tpl.accentColor);
    doc.setFillColor(r, g, b);
    doc.rect(margin + 158, y - 3.3, 4.5, 4.5, 'F');
    doc.text(tpl.accentColor, margin + 165, y);
    y += 7.5;
  }

  // Per-template pages
  for (let i = 0; i < catalog.templates.length; i++) {
    const tpl = catalog.templates[i];
    doc.addPage();
    doc.setFillColor(248, 250, 252);
    doc.rect(0, 0, pageW, pageH, 'F');

    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 24, 'F');
    doc.setTextColor(96, 165, 250);
    doc.setFontSize(8.5);
    doc.text(
      `TEMPLATE ${String(i + 1).padStart(2, '0')} / ${String(catalog.templates.length).padStart(2, '0')}  ·  ${tpl.slug}`,
      margin,
      9
    );
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.text(safePdfText(tpl.title, 62), margin, 17.5);

    const preview = previews.get(tpl.slug);
    const boxX = margin;
    const boxY = 30;
    const boxW = 72;
    const boxH = 92;

    doc.setFillColor(226, 232, 240);
    doc.rect(boxX, boxY, boxW, boxH, 'F');
    if (preview) {
      const ratio = preview.width > 0 && preview.height > 0 ? preview.width / preview.height : 1;
      let drawW = boxW - 2;
      let drawH = drawW / ratio;
      if (drawH > boxH - 2) {
        drawH = boxH - 2;
        drawW = drawH * ratio;
      }
      const dx = boxX + (boxW - drawW) / 2;
      const dy = boxY + (boxH - drawH) / 2;
      doc.addImage(preview.dataUrl, 'JPEG', dx, dy, drawW, drawH);
    }

    // Metadata column
    const metaX = boxX + boxW + 8;
    let my = 35;
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.text('Resumo Tecnico', metaX, my);
    my += 6;
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Dimensao: ${tpl.width} x ${tpl.height} px`, metaX, my);
    my += 5;
    doc.text(`Formato sugerido: ${tpl.format}`, metaX, my);
    my += 5;
    doc.text(`Categoria: ${tpl.category}  |  Modo: ${tpl.importMode}`, metaX, my);
    my += 5;
    doc.text(`Camadas: ${tpl.layers.length} (${tpl.imageLayerCount} img, ${tpl.textLayerCount} txt)`, metaX, my);
    my += 5;
    doc.text(safePdfText(`Pasta: ${LUMINA_PUBLIC_TEMPLATES_BASE}/${tpl.slug}/`, 60), metaX, my);
    my += 8;

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9.5);
    doc.text('Paleta Dominante', metaX, my);
    my += 4;
    let sx = metaX;
    for (const sw of tpl.dominantPalette.slice(0, 6)) {
      const [r, g, b] = hexToRgbTuple(sw.hex);
      doc.setFillColor(r, g, b);
      doc.rect(sx, my, 12, 7, 'F');
      doc.setTextColor(71, 85, 105);
      doc.setFontSize(6.8);
      doc.text(sw.hex, sx, my + 10.5);
      sx += 16;
    }
    my += 17;

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9.5);
    doc.text('Fontes Detectadas', metaX, my);
    my += 5;
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(8);
    const fontsText = tpl.fontsDetected.length > 0 ? tpl.fontsDetected.join(', ') : 'Nenhuma fonte textual';
    const fontLines = doc.splitTextToSize(safePdfText(fontsText, 240), pageW - metaX - margin);
    doc.text(fontLines.slice(0, 4), metaX, my);

    // Layers table
    let ly = boxY + boxH + 10;
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.text('Camadas (Z-order de baixo para cima)', margin, ly);
    ly += 5;

    doc.setFillColor(226, 232, 240);
    doc.rect(margin, ly - 3.5, pageW - margin * 2, 6.2, 'F');
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(7.5);
    doc.text('Z', margin + 1.5, ly);
    doc.text('Camada', margin + 10, ly);
    doc.text('Tipo', margin + 72, ly);
    doc.text('Pos / Tam (%)', margin + 92, ly);
    doc.text('Asset WebP', margin + 128, ly);
    ly += 6;

    for (const l of tpl.layers) {
      if (ly > pageH - 12) {
        doc.addPage();
        doc.setFillColor(248, 250, 252);
        doc.rect(0, 0, pageW, pageH, 'F');
        ly = 18;
      }
      doc.setTextColor(100, 116, 139);
      doc.text(`Z${String(l.zIndex).padStart(2, '0')}`, margin + 1.5, ly);
      doc.setTextColor(15, 23, 42);
      doc.text(safePdfText(l.name, 34), margin + 10, ly);
      doc.setTextColor(71, 85, 105);
      doc.text(l.hasTextData ? 'img+txt' : l.kind, margin + 72, ly);
      doc.text(
        `${Math.round(l.x)},${Math.round(l.y)} / ${Math.round(l.width)}x${Math.round(l.height)}`,
        margin + 92,
        ly
      );
      doc.text(safePdfText(l.assetPath ?? '-', 36), margin + 128, ly);
      ly += 5;
    }
  }

  return doc.output('blob');
}

async function collectPsdEntries(
  files: File[],
  onProgress?: (p: TemplatePackProgress) => void
): Promise<{
  entries: { fileName: string; readBuffer: () => Promise<ArrayBuffer> }[];
  errors: { fileName: string; message: string }[];
}> {
  const entries: { fileName: string; readBuffer: () => Promise<ArrayBuffer> }[] = [];
  const errors: { fileName: string; message: string }[] = [];

  for (const file of files) {
    const relName =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const lower = relName.toLowerCase();
    if (lower.endsWith('.zip')) {
      onProgress?.({
        phase: 'reading',
        current: 0,
        total: 0,
        label: `Abrindo ${file.name}...`,
      });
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
        errors.push({
          fileName: relName,
          message: err instanceof Error ? err.message : 'ZIP inválido.',
        });
      }
    } else if (lower.endsWith('.psd')) {
      entries.push({ fileName: relName, readBuffer: () => file.arrayBuffer() });
    }
  }

  return { entries, errors };
}

export async function buildLuminaTemplatePack(
  files: File[],
  options: TemplatePackOptions,
  onProgress?: (p: TemplatePackProgress) => void
): Promise<TemplatePackBatchResult> {
  const { entries, errors } = await collectPsdEntries(files, onProgress);
  if (entries.length === 0) {
    throw new Error('Nenhum arquivo .PSD encontrado nos arquivos ou na pasta selecionada.');
  }

  const zip = new JSZip();
  const usedSlugs = new Set<string>();
  const templates: LuminaPackTemplateManifest[] = [];
  const registryEntries: RegistryEntrySummary[] = [];
  const previews = new Map<string, { dataUrl: string; width: number; height: number }>();

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const shortName = entry.fileName.split('/').pop() ?? entry.fileName;
    onProgress?.({
      phase: 'parsing',
      current: i + 1,
      total: entries.length,
      label: `Convertendo ${i + 1}/${entries.length}: ${shortName}`,
    });

    try {
      const buffer = await entry.readBuffer();
      const extracted = await extractPsdTemplateAssets(
        entry.fileName,
        buffer,
        options.importMode,
        (msg) =>
          onProgress?.({
            phase: 'rendering-layers',
            current: i + 1,
            total: entries.length,
            label: msg,
          })
      );

      const slug = ensureUniqueSlug(extracted.slug, usedSlugs);
      const basePublicUrl = `${LUMINA_PUBLIC_TEMPLATES_BASE}/${slug}`;

      // 1. Background WebP
      let backgroundPath: string | null = null;
      let backgroundPublicUrl: string | null = null;
      if (extracted.bgCanvas) {
        const bgScaled = downscaleCanvas(extracted.bgCanvas, 1600);
        const bgBlob = await canvasToBlob(bgScaled, 'image/webp', 0.86);
        backgroundPath = `${slug}/background.webp`;
        backgroundPublicUrl = `${basePublicUrl}/background.webp`;
        zip.file(backgroundPath, bgBlob);
      }

      // 2. Layer WebPs
      const keyToRelPath = new Map<string, string>();
      const keyToPublicUrl = new Map<string, string>();
      for (const [assetKey, asset] of Object.entries(extracted.layerAssets)) {
        const scaled = downscaleCanvas(asset.canvas, asset.maxEdge);
        const blob = await canvasToBlob(scaled, 'image/webp', asset.quality);
        const relPath = `${slug}/${asset.fileName}`;
        const pubUrl = `${basePublicUrl}/${asset.fileName}`;
        zip.file(relPath, blob);
        keyToRelPath.set(assetKey, relPath);
        keyToPublicUrl.set(assetKey, pubUrl);
      }

      // 3. Preview WebP + JPEG data URL for PDF catalog
      const previewSource = extracted.previewCanvas ?? extracted.bgCanvas;
      const previewPath = `${slug}/preview.webp`;
      const previewPublicUrl = `${basePublicUrl}/preview.webp`;
      if (previewSource) {
        const prevScaled = downscaleCanvas(previewSource, 1280);
        const prevBlob = await canvasToBlob(prevScaled, 'image/webp', 0.84);
        zip.file(previewPath, prevBlob);
        previews.set(slug, {
          dataUrl: canvasToJpegDataUrl(previewSource, 860, 0.8),
          width: previewSource.width,
          height: previewSource.height,
        });
      }

      // 4. Build final StudioLayer[] using static /assets/studio-templates/<slug>/... URLs
      const studioLayers: StudioLayer[] = extracted.layers.map((l) => {
        const pubUrl = l.mediaId ? keyToPublicUrl.get(l.mediaId) : undefined;
        return {
          ...l,
          mediaId: pubUrl ?? l.mediaId,
        };
      });

      const manifestLayers: LuminaPackLayerEntry[] = studioLayers.map((l, idx) => {
        const origLayer = extracted.layers[idx];
        const relPath = origLayer.mediaId ? keyToRelPath.get(origLayer.mediaId) : undefined;
        const pubUrl = origLayer.mediaId ? keyToPublicUrl.get(origLayer.mediaId) : undefined;
        return {
          id: l.id,
          zIndex: l.zIndex,
          name: l.name,
          kind: l.kind,
          x: l.x,
          y: l.y,
          width: l.width,
          height: l.height,
          rotation: l.rotation,
          opacity: l.opacity,
          blendMode: l.style.blendMode ?? 'normal',
          hasTextData: Boolean(l.psdTextData),
          textPreview: l.kind === 'text' ? l.text : l.psdTextData?.text,
          assetPath: relPath,
          publicUrl: pubUrl,
          layer: l,
        };
      });

      const now = Date.now();
      const art: StudioArt = {
        id: `pack-${slug}`,
        name: extracted.title,
        category: options.category,
        format: extracted.format,
        customWidth: extracted.docW,
        customHeight: extracted.docH,
        accentColor: extracted.accentColor,
        background: {
          kind: backgroundPublicUrl ? 'media' : 'solid',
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
          mediaId: backgroundPublicUrl,
          mediaKind: 'image',
          mediaFit: 'cover',
          scrimOpacity: 0,
          blurPx: 0,
          motionSpeed: 0.75,
          frontEffect: 'none',
        },
        layers: studioLayers,
        defaultDurationSec: 12,
        transition: 'fade',
        createdAt: now,
        updatedAt: now,
      };

      const manifest: LuminaPackTemplateManifest = {
        schema: LUMINA_PACK_SCHEMA,
        slug,
        title: extracted.title,
        sourceFileName: entry.fileName,
        category: options.category,
        importMode: options.importMode,
        format: extracted.format,
        width: extracted.docW,
        height: extracted.docH,
        accentColor: extracted.accentColor,
        dominantPalette: extracted.dominantPalette,
        fontsDetected: extracted.fontsDetected,
        previewPath,
        previewPublicUrl,
        backgroundPath,
        backgroundPublicUrl,
        imageLayerCount: extracted.imageLayerCount,
        textLayerCount: extracted.textLayerCount,
        layers: manifestLayers,
        art,
      };

      zip.file(`${slug}/manifest.json`, JSON.stringify(manifest, null, 2));
      templates.push(manifest);
      registryEntries.push({
        slug,
        title: extracted.title,
        category: options.category,
        accentColor: extracted.accentColor,
        format: extracted.format,
        width: extracted.docW,
        height: extracted.docH,
        previewPublicUrl,
        art,
      });
    } catch (err) {
      errors.push({
        fileName: entry.fileName,
        message: err instanceof Error ? err.message : 'Erro ao converter este PSD.',
      });
    }
  }

  if (templates.length === 0) {
    throw new Error(
      'Nenhum PSD pôde ser convertido. Verifique se foram salvos em modo RGB com "Maximize Compatibility".'
    );
  }

  const catalog: LuminaPackCatalog = {
    schema: LUMINA_PACK_SCHEMA,
    generatedAt: new Date().toISOString(),
    totalTemplates: templates.length,
    importMode: options.importMode,
    category: options.category,
    publicBasePath: LUMINA_PUBLIC_TEMPLATES_BASE,
    templates,
  };

  const catalogJsonStr = JSON.stringify(catalog, null, 2);
  const catalogBlob = new Blob([catalogJsonStr], { type: 'application/json' });
  zip.file('catalog.json', catalogJsonStr);
  zip.file('templates-registry.ts', buildRegistryTs(registryEntries));
  zip.file('README.md', buildReadmeMd(catalog));

  onProgress?.({
    phase: 'building-pdf',
    current: entries.length,
    total: entries.length,
    label: 'Gerando catálogo visual PDF...',
  });
  const pdfBlob = buildCatalogPdf(catalog, previews);
  zip.file('catalog.pdf', pdfBlob);

  onProgress?.({
    phase: 'zipping',
    current: entries.length,
    total: entries.length,
    label: 'Compactando pacote lumina-pack.v1...',
  });
  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const zipFileName = `lumina-pack-${stamp}-${templates.length}tpl.zip`;
  const pdfFileName = `lumina-pack-${stamp}-${templates.length}tpl-catalogo.pdf`;
  const catalogFileName = `lumina-pack-${stamp}-${templates.length}tpl-catalog.json`;

  onProgress?.({
    phase: 'done',
    current: entries.length,
    total: entries.length,
    label: 'Pacote pronto!',
  });

  return {
    catalog,
    zipBlob,
    zipFileName,
    pdfBlob,
    pdfFileName,
    catalogBlob,
    catalogFileName,
    totalSizeBytes: zipBlob.size,
    errors,
  };
}

function isSafeRelativeZipPath(p: unknown): p is string {
  if (typeof p !== 'string') return false;
  const trimmed = p.trim();
  if (!trimmed || trimmed.startsWith('/') || trimmed.includes('\\') || trimmed.includes('\0')) {
    return false;
  }
  if (/^[a-zA-Z]:/.test(trimmed)) return false;
  return !trimmed.split('/').some((seg) => seg === '..' || seg === '');
}

export async function isLuminaTemplatePackZip(file: File): Promise<boolean> {
  if (!file.name.toLowerCase().endsWith('.zip')) return false;
  try {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const catalogFile = zip.file('catalog.json');
    if (!catalogFile) return false;
    const raw = await catalogFile.async('string');
    const parsed = JSON.parse(raw) as Partial<LuminaPackCatalog>;
    return parsed.schema === LUMINA_PACK_SCHEMA && Array.isArray(parsed.templates);
  } catch {
    return false;
  }
}

export async function importLuminaTemplatePackZip(
  file: File,
  onProgress?: (p: TemplatePackProgress) => void
): Promise<{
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
}> {
  onProgress?.({
    phase: 'reading',
    current: 0,
    total: 0,
    label: `Lendo pacote ${file.name}...`,
  });

  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const catalogFile = zip.file('catalog.json');
  if (!catalogFile) {
    throw new Error('Pacote inválido: catalog.json não encontrado.');
  }

  let catalog: LuminaPackCatalog;
  try {
    catalog = JSON.parse(await catalogFile.async('string')) as LuminaPackCatalog;
  } catch {
    throw new Error('Pacote inválido: catalog.json está corrompido.');
  }
  if (
    !catalog ||
    catalog.schema !== LUMINA_PACK_SCHEMA ||
    !Array.isArray(catalog.templates)
  ) {
    throw new Error('Formato de pacote não reconhecido (esperado lumina-pack.v1).');
  }

  const records: StudioArtRecord[] = [];
  const stats: {
    fileName: string;
    format: StudioFormat;
    width: number;
    height: number;
    imageLayers: number;
    textLayers: number;
    mediaCount: number;
  }[] = [];
  const errors: { fileName: string; message: string }[] = [];
  const metaAcc: { id: string; name: string; mimeType: string }[] = [];

  for (let i = 0; i < catalog.templates.length; i++) {
    const tpl = catalog.templates[i];
    onProgress?.({
      phase: 'parsing',
      current: i + 1,
      total: catalog.templates.length,
      label: `Importando ${i + 1}/${catalog.templates.length}: ${tpl.title}`,
    });

    try {
      const sanitizedArt = sanitizeStudioCatalog({
        arts: [{ id: tpl.art?.id ?? `pack-tmp-${i}`, draft: tpl.art }],
        playlists: [],
      }).arts[0]?.draft;
      if (!sanitizedArt) {
        throw new Error('Dados da arte ausentes ou em formato inválido.');
      }

      const startMedia = metaAcc.length;
      let bgMediaId: string | null = null;
      if (isSafeRelativeZipPath(tpl.backgroundPath)) {
        const bgEntry = zip.file(tpl.backgroundPath);
        if (bgEntry) {
          const blob = await bgEntry.async('blob');
          bgMediaId = uid('pack-bg');
          await saveMediaBlob(bgMediaId, new Blob([blob], { type: 'image/webp' }));
          metaAcc.push({ id: bgMediaId, name: `${tpl.title} · Fundo`, mimeType: 'image/webp' });
        }
      }

      const layers: StudioLayer[] = [];
      const rawEntries = Array.isArray(tpl.layers) ? tpl.layers : [];
      for (const entry of rawEntries) {
        if (!entry || !entry.layer) continue;
        let mappedMedia = entry.layer.mediaId;
        if (isSafeRelativeZipPath(entry.assetPath)) {
          const imgEntry = zip.file(entry.assetPath);
          if (imgEntry) {
            const blob = await imgEntry.async('blob');
            const newId = uid('pack-img');
            await saveMediaBlob(newId, new Blob([blob], { type: 'image/webp' }));
            metaAcc.push({ id: newId, name: `${tpl.title} · ${entry.name}`, mimeType: 'image/webp' });
            mappedMedia = newId;
          }
        }
        layers.push({
          ...entry.layer,
          id: uid(entry.layer.kind === 'text' ? 'psd-tx' : 'psd-img'),
          mediaId: mappedMedia,
        });
      }

      // Include flattened preview as hidden reference layer for 1:1 visual check
      if (isSafeRelativeZipPath(tpl.previewPath)) {
        const prevEntry = zip.file(tpl.previewPath);
        if (prevEntry) {
          const prevBlob = await prevEntry.async('blob');
          const refId = uid('pack-ref');
          await saveMediaBlob(refId, new Blob([prevBlob], { type: 'image/webp' }));
          metaAcc.push({ id: refId, name: `${tpl.title} · Referência`, mimeType: 'image/webp' });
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
            mediaId: refId,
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
      }

      const now = Date.now();
      const art: StudioArt = {
        ...sanitizedArt,
        id: uid('art-pack'),
        background: {
          ...sanitizedArt.background,
          kind: bgMediaId ? 'media' : 'solid',
          mediaId: bgMediaId,
        },
        layers,
        createdAt: now,
        updatedAt: now,
      };

      records.push({
        id: art.id,
        draft: art,
        published: null,
        publishedAt: null,
        updatedAt: now,
      });

      stats.push({
        fileName: tpl.sourceFileName,
        format: tpl.format,
        width: tpl.width,
        height: tpl.height,
        imageLayers: tpl.imageLayerCount,
        textLayers: tpl.textLayerCount,
        mediaCount: metaAcc.length - startMedia,
      });
    } catch (err) {
      errors.push({
        fileName: tpl.sourceFileName || tpl.slug,
        message: err instanceof Error ? err.message : 'Erro ao importar template do pacote.',
      });
    }
  }

  if (records.length === 0) {
    throw new Error('Nenhum template pôde ser importado deste pacote.');
  }

  if (metaAcc.length > 0) {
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

  onProgress?.({
    phase: 'done',
    current: catalog.templates.length,
    total: catalog.templates.length,
    label: 'Pacote importado!',
  });

  return { records, stats, errors };
}
