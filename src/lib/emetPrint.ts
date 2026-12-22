import {
  BLOCK_KIND_META,
  formatIsoDatePtBr,
  type EmetPcSermon,
} from './emetStudioStore';
import { escapeHtml } from './htmlUtils';

/**
 * Generates a book-quality printable sermon / pulpit sheet inside a hidden iframe
 * so it works reliably inside Electron & sandboxed iframes without popup blockers.
 */
export function printSermonSheet(
  sermon: EmetPcSermon,
  options: { includeStageNotes: boolean; mode: 'full' | 'pulpit' }
): void {
  const title = escapeHtml(sermon.title || 'Sem título');
  const metaParts: string[] = [];
  if (sermon.preacher) metaParts.push(escapeHtml(sermon.preacher));
  if (sermon.baseScripture) metaParts.push(escapeHtml(sermon.baseScripture));
  if (sermon.dateIso) metaParts.push(escapeHtml(formatIsoDatePtBr(sermon.dateIso)));
  metaParts.push(`Tradução ${escapeHtml(sermon.translation)}`);
  metaParts.push(`${sermon.durationMin || 35} min`);

  const hasCampaignRoster =
    Boolean(sermon.isCampaignRosterMode) ||
    sermon.blocks.some(
      (b) =>
        Boolean(b.dayLabel?.trim()) ||
        Boolean(b.ministerName?.trim()) ||
        Boolean(b.scheduledDateLabel?.trim())
    );
  const nonCoverBlocks = sermon.blocks.filter((b) => b.kind !== 'cover');
  const rosterHtml =
    hasCampaignRoster && nonCoverBlocks.length > 0
      ? `<section class="roster-box">
          <div class="block-kicker">Escala da Campanha</div>
          <ul>
            ${nonCoverBlocks
              .map((b, i) => {
                const day = escapeHtml(b.dayLabel?.trim() || b.label?.trim() || `Dia ${i + 1}`);
                const datePart = b.scheduledDateLabel?.trim()
                  ? ` (${escapeHtml(b.scheduledDateLabel.trim())})`
                  : '';
                const minister = escapeHtml(b.ministerName?.trim() || 'A definir');
                const topic =
                  b.headline?.trim() && b.headline.trim().toLowerCase() !== (b.dayLabel?.trim() || '').toLowerCase()
                    ? ` — ${escapeHtml(b.headline.trim())}`
                    : '';
                return `<li><strong>${day}${datePart}:</strong> ${minister}${topic}</li>`;
              })
              .join('')}
          </ul>
        </section>`
      : '';

  const blocksHtml = sermon.blocks
    .map((blk) => {
      const kindMeta = BLOCK_KIND_META[blk.kind];
      if (blk.kind === 'cover') {
        return blk.body
          ? `<div class="cover-sub">${escapeHtml(blk.body).replace(/\n/g, '<br/>')}</div>`
          : '';
      }
      const isQuote = blk.kind === 'quote' || blk.kind === 'scripture';
      const bodyHtml = blk.body
        ? `<div class="${isQuote ? 'quote-body' : 'block-body'}">${escapeHtml(blk.body).replace(
            /\n/g,
            '<br/>'
          )}</div>`
        : '';
      const rosterMetaParts: string[] = [];
      if (blk.scheduledDateLabel?.trim()) rosterMetaParts.push(escapeHtml(blk.scheduledDateLabel.trim()));
      if (blk.ministerName?.trim()) rosterMetaParts.push(`Ministrante: ${escapeHtml(blk.ministerName.trim())}`);
      const rosterMetaHtml =
        rosterMetaParts.length > 0
          ? `<div class="roster-meta">${rosterMetaParts.join(' · ')}</div>`
          : '';
      const notesHtml =
        options.includeStageNotes && blk.stageNotes?.trim()
          ? `<div class="stage-note"><strong>Nota de púlpito:</strong> ${escapeHtml(
              blk.stageNotes.trim()
            ).replace(/\n/g, '<br/>')}</div>`
          : '';
      const kickerLabel = blk.dayLabel?.trim() || blk.label || kindMeta.label;
      return `
        <section class="block">
          <div class="block-kicker">${escapeHtml(kickerLabel)} · ${escapeHtml(
            kindMeta.label
          )}</div>
          <h2 class="block-title">${escapeHtml(blk.headline || kindMeta.label)}</h2>
          ${rosterMetaHtml}
          ${bodyHtml}
          ${notesHtml}
        </section>
      `;
    })
    .join('');

  const fontSize = options.mode === 'pulpit' ? '13.5pt' : '11pt';
  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>${title} — Emet PC</title>
  <style>
    @page { margin: 18mm 18mm 20mm 18mm; }
    * { box-sizing: border-box; }
    body {
      font-family: Georgia, "Times New Roman", serif;
      color: #1c1917;
      font-size: ${fontSize};
      line-height: 1.62;
      margin: 0;
      padding: 0;
    }
    header {
      border-bottom: 1.5px solid #a8a29e;
      padding-bottom: 12pt;
      margin-bottom: 18pt;
    }
    .brand {
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 8.5pt;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #92400e;
      margin-bottom: 6pt;
    }
    h1 {
      font-size: ${options.mode === 'pulpit' ? '26pt' : '22pt'};
      line-height: 1.18;
      margin: 0 0 6pt 0;
      font-weight: 700;
    }
    .meta {
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 9.5pt;
      color: #57534e;
    }
    .cover-sub {
      font-style: italic;
      color: #44403c;
      margin-bottom: 18pt;
      padding-left: 12pt;
      border-left: 3px solid #d97706;
    }
    .block {
      break-inside: avoid;
      margin-bottom: 18pt;
    }
    .block-kicker {
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 8pt;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #92400e;
      margin-bottom: 2pt;
    }
    .block-title {
      font-size: ${options.mode === 'pulpit' ? '16pt' : '13.5pt'};
      margin: 0 0 6pt 0;
      line-height: 1.3;
    }
    .block-body {
      margin: 0;
      color: #292524;
    }
    .quote-body {
      margin: 4pt 0 0 0;
      padding: 6pt 0 6pt 12pt;
      border-left: 3px solid #d97706;
      font-style: italic;
      color: #292524;
    }
    .stage-note {
      margin-top: 8pt;
      padding: 6pt 10pt;
      background: #fef3c7;
      border: 1px dashed #d97706;
      border-radius: 4pt;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 9pt;
      color: #78350f;
    }
    .roster-box {
      margin-bottom: 18pt;
      padding: 10pt 12pt;
      background: #f5f5f4;
      border: 1px solid #d6d3d1;
      border-radius: 6pt;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 9.5pt;
    }
    .roster-box ul { margin: 6pt 0 0 0; padding-left: 16pt; }
    .roster-box li { margin-bottom: 3pt; color: #292524; }
    .roster-meta {
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 9pt;
      color: #57534e;
      margin-bottom: 6pt;
    }
    footer {
      margin-top: 24pt;
      padding-top: 8pt;
      border-top: 1px solid #d6d3d1;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 8pt;
      color: #78716c;
      text-align: center;
    }
  </style>
</head>
<body>
  <header>
    <div class="brand">Emet PC · ${options.mode === 'pulpit' ? 'Folha de Púlpito' : 'Esboço de Estudo'}</div>
    <h1>${title}</h1>
    <div class="meta">${metaParts.join(' · ')}</div>
  </header>
  ${rosterHtml}
  ${blocksHtml}
  <footer>Preparado no Emet PC · Lumina Worship</footer>
</body>
</html>`;

  const prevFrame = document.getElementById('emet-pc-print-iframe');
  if (prevFrame && prevFrame.parentNode) {
    prevFrame.parentNode.removeChild(prevFrame);
  }

  const iframe = document.createElement('iframe');
  iframe.id = 'emet-pc-print-iframe';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
  };

  window.setTimeout(() => {
    const win = iframe.contentWindow;
    if (!win) {
      cleanup();
      return;
    }
    const fallbackTimer = window.setTimeout(cleanup, 60_000);
    win.addEventListener(
      'afterprint',
      () => {
        window.clearTimeout(fallbackTimer);
        window.setTimeout(cleanup, 250);
      },
      { once: true }
    );
    try {
      win.focus();
      win.print();
    } catch {
      window.clearTimeout(fallbackTimer);
      cleanup();
    }
  }, 150);
}
