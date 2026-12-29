import { jsPDF } from 'jspdf';
import type { StudioTemplateDef } from '../data/studioTemplates';
import { loadTemplateAssetUrl } from './studioTemplateBundleLoader';

export interface TemplateRemovalPdfResult {
  fileName: string;
  count: number;
  blob: Blob;
}

function safePdfText(value: string, maxLen = 72): string {
  const clean = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 3)}...` : clean;
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = (hex || '').replace('#', '');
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

interface ThumbBitmap {
  dataUrl: string;
  width: number;
  height: number;
}

async function renderUrlToCompactJpeg(url: string, maxEdge = 240): Promise<ThumbBitmap | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(null);
    }, 5000);

    const finish = (result: ThumbBitmap | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(result);
    };

    img.onload = () => {
      try {
        const natW = img.naturalWidth || 240;
        const natH = img.naturalHeight || 240;
        const scale = Math.min(1, maxEdge / Math.max(natW, natH));
        const outW = Math.max(24, Math.round(natW * scale));
        const outH = Math.max(24, Math.round(natH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, outW, outH);
        ctx.drawImage(img, 0, 0, outW, outH);
        finish({
          dataUrl: canvas.toDataURL('image/jpeg', 0.78),
          width: outW,
          height: outH,
        });
      } catch {
        finish(null);
      }
    };

    img.onerror = () => finish(null);
    img.src = url;
  });
}

async function loadThumbnailsForTemplates(
  templates: StudioTemplateDef[]
): Promise<Map<string, ThumbBitmap>> {
  const result = new Map<string, ThumbBitmap>();
  const concurrency = 6;
  let cursor = 0;

  async function worker() {
    while (cursor < templates.length) {
      const idx = cursor++;
      const tpl = templates[idx];
      if (!tpl?.previewImageUrl) continue;
      try {
        const assetUrl = await loadTemplateAssetUrl(tpl.previewImageUrl);
        if (!assetUrl) continue;
        const bmp = await renderUrlToCompactJpeg(assetUrl);
        if (bmp) {
          result.set(tpl.id, bmp);
        }
      } catch {
        // Ignore single preview failure so PDF always completes
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, Math.max(1, templates.length)) }, () => worker())
  );
  return result;
}

function formatTimestampParts(date: Date): { display: string; fileStamp: string } {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  return {
    display: `${d}/${m}/${y} ${hh}:${mm}`,
    fileStamp: `${y}${m}${d}-${hh}${mm}`,
  };
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 15000);
}

export async function exportTemplateRemovalReportPdf(
  templates: StudioTemplateDef[]
): Promise<TemplateRemovalPdfResult> {
  if (templates.length === 0) {
    throw new Error('Selecione ao menos 1 template para gerar o relatorio.');
  }

  const thumbnails = await loadThumbnailsForTemplates(templates);
  const now = new Date();
  const { display: displayTime, fileStamp } = formatTimestampParts(now);

  const principalsCount = templates.filter((t) => t.tier === 'principal').length;
  const extrasCount = templates.filter((t) => t.tier === 'extra').length;
  const builtinCount = templates.length - principalsCount - extrasCount;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 10;

  const drawPageHeader = (subtitleSuffix: string) => {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 24, 'F');

    doc.setTextColor(251, 113, 133);
    doc.setFontSize(8.5);
    doc.text('LUMINA STUDIO  ·  CURADORIA DE CATALOGO', margin, 8);

    doc.setTextColor(248, 250, 252);
    doc.setFontSize(13.5);
    doc.text('Relatorio de Templates para Remocao', margin, 15.5);

    doc.setTextColor(148, 163, 184);
    doc.setFontSize(8);
    doc.text(
      safePdfText(
        `Gerado em ${displayTime}  |  Total: ${templates.length} (Principais: ${principalsCount}, Extras: ${extrasCount}, Nativos: ${builtinCount})  |  ${subtitleSuffix}`,
        118
      ),
      margin,
      21
    );
  };

  // Visual Card Pages (3 cols x 3 rows = 9 cards per page)
  const cols = 3;
  const rowsPerPage = 3;
  const perPage = cols * rowsPerPage;
  const gapX = 4;
  const gapY = 4.5;
  const topStartY = 28;
  const cardW = (pageW - margin * 2 - gapX * (cols - 1)) / cols; // ~60.6 mm
  const cardH = (pageH - topStartY - margin - gapY * (rowsPerPage - 1)) / rowsPerPage; // ~83 mm
  const totalVisualPages = Math.ceil(templates.length / perPage);

  for (let i = 0; i < templates.length; i++) {
    const pageIdx = Math.floor(i / perPage);
    const slotIdx = i % perPage;
    if (slotIdx === 0) {
      if (pageIdx > 0) doc.addPage();
      drawPageHeader(`Pagina visual ${pageIdx + 1}/${totalVisualPages}`);
    }

    const col = slotIdx % cols;
    const row = Math.floor(slotIdx / cols);
    const x = margin + col * (cardW + gapX);
    const y = topStartY + row * (cardH + gapY);
    const tpl = templates[i];

    // Card shell
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, y, cardW, cardH, 2, 2, 'FD');

    // Thumbnail area
    const pad = 2;
    const thumbX = x + pad;
    const thumbY = y + pad;
    const thumbW = cardW - pad * 2;
    const thumbH = cardH - 25;

    doc.setFillColor(15, 23, 42);
    doc.roundedRect(thumbX, thumbY, thumbW, thumbH, 1.5, 1.5, 'F');

    const bmp = thumbnails.get(tpl.id);
    if (bmp) {
      const ratio = bmp.width / Math.max(1, bmp.height);
      let drawW = thumbW - 1.5;
      let drawH = drawW / ratio;
      if (drawH > thumbH - 1.5) {
        drawH = thumbH - 1.5;
        drawW = drawH * ratio;
      }
      const dx = thumbX + (thumbW - drawW) / 2;
      const dy = thumbY + (thumbH - drawH) / 2;
      doc.addImage(bmp.dataUrl, 'JPEG', dx, dy, drawW, drawH);
    } else {
      const [r, g, b] = hexToRgbTuple(tpl.accentColor);
      doc.setFillColor(r, g, b);
      doc.roundedRect(thumbX + 6, thumbY + 12, thumbW - 12, thumbH - 24, 2, 2, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(8);
      doc.text(safePdfText(tpl.nativeFormat ?? 'STD', 10), thumbX + thumbW / 2, thumbY + thumbH / 2 + 1, {
        align: 'center',
      });
    }

    // Index + tier pill at top-left of thumb
    doc.setFillColor(225, 29, 72);
    doc.roundedRect(thumbX + 1.5, thumbY + 1.5, 10, 5, 1, 1, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7.5);
    doc.text(`#${String(i + 1).padStart(2, '0')}`, thumbX + 6.5, thumbY + 5, { align: 'center' });

    const tierTag = tpl.tier === 'extra' ? 'EXTRA' : tpl.tier === 'principal' ? 'PRINC' : 'NATIVO';
    doc.setFillColor(30, 41, 59);
    doc.roundedRect(thumbX + thumbW - 14.5, thumbY + 1.5, 13, 5, 1, 1, 'F');
    doc.setTextColor(226, 232, 240);
    doc.setFontSize(6.5);
    doc.text(tierTag, thumbX + thumbW - 8, thumbY + 5, { align: 'center' });

    // Metadata footer inside card
    const textX = x + 2.5;
    let ty = thumbY + thumbH + 4.5;
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(8);
    doc.text(safePdfText(tpl.name, 30), textX, ty);

    ty += 4.2;
    doc.setTextColor(190, 18, 60);
    doc.setFontSize(7.5);
    doc.text(safePdfText(`ID: ${tpl.id}`, 34), textX, ty);

    ty += 3.9;
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(7);
    doc.text(
      safePdfText(
        `Slug: ${tpl.packSlug ?? '-'}  |  Cat: ${tpl.category}${tpl.nativeFormat ? `  |  ${tpl.nativeFormat}` : ''}`,
        38
      ),
      textX,
      ty
    );
  }

  // Final Structured Summary & Machine-Readable List Page
  doc.addPage();
  drawPageHeader('Lista exata de IDs para remocao');

  let ly = 31;
  doc.setFillColor(226, 232, 240);
  doc.rect(margin, ly - 4, pageW - margin * 2, 6.5, 'F');
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(7.5);
  doc.text('#', margin + 1.5, ly);
  doc.text('ID do Template', margin + 10, ly);
  doc.text('Slug', margin + 74, ly);
  doc.text('Tier', margin + 96, ly);
  doc.text('Cat.', margin + 114, ly);
  doc.text('Nome', margin + 132, ly);
  ly += 6;

  for (let i = 0; i < templates.length; i++) {
    if (ly > pageH - 18) {
      doc.addPage();
      drawPageHeader('Lista exata (continuacao)');
      ly = 31;
    }
    const tpl = templates[i];
    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, ly - 3.6, pageW - margin * 2, 5.2, 'F');
    }
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7.3);
    doc.text(String(i + 1).padStart(2, '0'), margin + 1.5, ly);
    doc.setTextColor(190, 18, 60);
    doc.text(safePdfText(tpl.id, 38), margin + 10, ly);
    doc.setTextColor(51, 65, 85);
    doc.text(safePdfText(tpl.packSlug ?? '-', 14), margin + 74, ly);
    doc.text(safePdfText(tpl.tier ?? 'nativo', 10), margin + 96, ly);
    doc.text(safePdfText(tpl.category, 10), margin + 114, ly);
    doc.setTextColor(15, 23, 42);
    doc.text(safePdfText(tpl.name, 34), margin + 132, ly);
    ly += 5.2;
  }

  // Plain-text ID & Slug summary block for unmistakable parsing when sent back
  const idList = templates.map((t) => t.id).join(', ');
  const slugList = templates
    .map((t) => t.packSlug)
    .filter((s): s is string => Boolean(s))
    .join(', ');

  const summaryLines = [
    ...doc.splitTextToSize(`REMOVE_IDS: ${idList}`, pageW - margin * 2 - 6),
    ...(slugList
      ? doc.splitTextToSize(`REMOVE_SLUGS: ${slugList}`, pageW - margin * 2 - 6)
      : []),
  ];

  const boxHeight = Math.max(18, summaryLines.length * 4 + 10);
  if (ly + boxHeight + 6 > pageH - margin) {
    doc.addPage();
    drawPageHeader('Resumo codificado para remocao');
    ly = 30;
  } else {
    ly += 5;
  }

  doc.setFillColor(15, 23, 42);
  doc.roundedRect(margin, ly, pageW - margin * 2, boxHeight, 2, 2, 'F');
  doc.setTextColor(251, 113, 133);
  doc.setFontSize(8);
  doc.text('BLOCO PARA REMOCAO NO CHAT (NAO EDITAR)', margin + 3, ly + 5.5);

  doc.setTextColor(226, 232, 240);
  doc.setFontSize(7.2);
  doc.text(summaryLines, margin + 3, ly + 10.5);

  const blob = doc.output('blob');
  const fileName = `lumina-remover-templates-${fileStamp}.pdf`;
  triggerBlobDownload(blob, fileName);

  return {
    fileName,
    count: templates.length,
    blob,
  };
}
