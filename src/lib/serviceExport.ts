import type { ServiceItem, Song, WorshipService } from '../types/worship';

export interface ServiceExportOptions {
  includeMusicDetails: boolean;
  includeBibleTranslation: boolean;
  includeNotes: boolean;
}

export interface ServiceExportParams {
  service: WorshipService;
  songs: Song[];
  churchName: string;
  options: ServiceExportOptions;
}

const WEEKDAYS_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

export function formatServiceDatePtBr(isoDate: string): string {
  const parts = isoDate.split('-').map((p) => Number(p));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return isoDate;
  }
  const [year, month, day] = parts;
  const localDate = new Date(year, month - 1, day);
  const weekday = WEEKDAYS_PT[localDate.getDay()] ?? '';
  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  return weekday ? `${weekday}, ${dd}/${mm}/${year}` : `${dd}/${mm}/${year}`;
}

function getItemTypeLabel(type: ServiceItem['type']): string {
  switch (type) {
    case 'song':
      return 'Louvor';
    case 'bible':
      return 'Bíblia';
    case 'media':
      return 'Mídia';
    case 'pix':
      return 'Oferta PIX';
    case 'sermon':
      return 'Pregação';
    case 'outline':
      return 'Esboço Emet';
    case 'notice':
      return 'Aviso';
  }
}

interface ResolvedExportRow {
  indexLabel: string;
  typeLabel: string;
  title: string;
  details: string;
  songKey?: string;
  songBpm?: number;
}

function resolveServiceRows(
  service: WorshipService,
  songs: Song[],
  options: ServiceExportOptions
): ResolvedExportRow[] {
  const songMap = new Map<string, Song>();
  for (const s of songs) {
    songMap.set(s.id, s);
  }

  return service.items.map((item, idx) => {
    const indexLabel = String(idx + 1).padStart(2, '0');
    const typeLabel = getItemTypeLabel(item.type);

    if (item.type === 'song') {
      const song = songMap.get(item.refId);
      const detailParts: string[] = [];
      if (options.includeMusicDetails) {
        const artist = song?.artist?.trim() || item.subtitle?.trim();
        if (artist) detailParts.push(artist);
        if (song?.musicalKey?.trim()) detailParts.push(`Tom ${song.musicalKey.trim()}`);
        if (song?.bpm && song.bpm > 0) detailParts.push(`${song.bpm} BPM`);
      }
      return {
        indexLabel,
        typeLabel,
        title: song?.title?.trim() || item.label,
        details: detailParts.join(' · '),
        songKey: options.includeMusicDetails ? song?.musicalKey?.trim() : undefined,
        songBpm: options.includeMusicDetails ? song?.bpm : undefined,
      };
    }

    if (item.type === 'bible') {
      const tr = item.bibleMeta?.translation ?? item.subtitle;
      return {
        indexLabel,
        typeLabel,
        title: item.label,
        details: options.includeBibleTranslation && tr ? `Tradução ${tr}` : '',
      };
    }

    return {
      indexLabel,
      typeLabel,
      title: item.label,
      details: item.subtitle?.trim() || '',
    };
  });
}

export function buildWhatsAppServiceText({
  service,
  songs,
  churchName,
  options,
}: ServiceExportParams): string {
  const lines: string[] = [];
  const trimmedChurch = churchName.trim();

  if (trimmedChurch) {
    lines.push(`*${trimmedChurch.toUpperCase()}*`);
  }
  lines.push(`*Roteiro: ${service.name}*`);
  lines.push(`Data: ${formatServiceDatePtBr(service.date)}`);
  lines.push('');

  const rows = resolveServiceRows(service, songs, options);

  if (rows.length === 0) {
    lines.push('_(Nenhum item adicionado ao roteiro ainda)_');
  } else {
    lines.push('*Ordem do Culto:*');
    for (const row of rows) {
      const detailSuffix = row.details ? ` — _${row.details}_` : '';
      lines.push(`${row.indexLabel}. [${row.typeLabel}] *${row.title}*${detailSuffix}`);
    }
  }

  const notes = service.notes?.trim();
  if (options.includeNotes && notes) {
    lines.push('');
    lines.push('*Observações:*');
    lines.push(notes);
  }

  const songCount = service.items.filter((i) => i.type === 'song').length;
  lines.push('');
  lines.push(
    `Total: ${service.items.length} ${service.items.length === 1 ? 'item' : 'itens'}${
      songCount > 0 ? ` (${songCount} ${songCount === 1 ? 'louvor' : 'louvores'})` : ''
    }`
  );

  return lines.join('\n');
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPrintableServiceHtml({
  service,
  songs,
  churchName,
  options,
}: ServiceExportParams): string {
  const rows = resolveServiceRows(service, songs, options);
  const songCount = service.items.filter((i) => i.type === 'song').length;
  const dateLabel = formatServiceDatePtBr(service.date);
  const notes = service.notes?.trim() ?? '';
  const printedAt = new Date().toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const rowsHtml =
    rows.length === 0
      ? `<tr><td colspan="5" class="empty">Nenhum item adicionado a este roteiro.</td></tr>`
      : rows
          .map(
            (row) => `
          <tr>
            <td class="col-check"><span class="checkbox"></span></td>
            <td class="col-num">${escapeHtml(row.indexLabel)}</td>
            <td class="col-type">${escapeHtml(row.typeLabel)}</td>
            <td class="col-title">${escapeHtml(row.title)}</td>
            <td class="col-details">${row.details ? escapeHtml(row.details) : '—'}</td>
          </tr>`
          )
          .join('');

  const notesHtml =
    options.includeNotes && notes
      ? `
      <section class="notes">
        <h2>Observações do Culto</h2>
        <p>${escapeHtml(notes).replace(/\n/g, '<br />')}</p>
      </section>`
      : '';

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Roteiro - ${escapeHtml(service.name)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 14mm 16mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #111827;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      max-width: 100%;
    }
    header {
      border-bottom: 2px solid #111827;
      padding-bottom: 12px;
      margin-bottom: 18px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .church {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #4b5563;
      margin-bottom: 4px;
    }
    h1 {
      margin: 0;
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #030712;
    }
    .meta {
      text-align: right;
      font-size: 12px;
      color: #374151;
      line-height: 1.5;
    }
    .meta strong {
      color: #030712;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    thead th {
      text-align: left;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #4b5563;
      border-bottom: 1.5px solid #111827;
      padding: 8px 8px 8px 0;
    }
    tbody td {
      border-bottom: 1px solid #d1d5db;
      padding: 10px 8px 10px 0;
      vertical-align: middle;
    }
    tbody tr:last-child td {
      border-bottom: 1.5px solid #111827;
    }
    .col-check { width: 28px; }
    .checkbox {
      display: inline-block;
      width: 13px;
      height: 13px;
      border: 1.5px solid #374151;
      border-radius: 2px;
      vertical-align: middle;
    }
    .col-num {
      width: 34px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-weight: 700;
      color: #374151;
      font-variant-numeric: tabular-nums;
    }
    .col-type {
      width: 88px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #374151;
    }
    .col-title {
      font-weight: 600;
      color: #030712;
    }
    .col-details {
      font-size: 12px;
      color: #374151;
      font-variant-numeric: tabular-nums;
    }
    .empty {
      text-align: center;
      padding: 24px 0;
      color: #6b7280;
      font-style: italic;
    }
    .notes {
      margin-top: 20px;
      padding: 12px 14px;
      border: 1px solid #9ca3af;
      border-radius: 4px;
      background: #f9fafb;
    }
    .notes h2 {
      margin: 0 0 6px 0;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #374151;
    }
    .notes p {
      margin: 0;
      font-size: 12.5px;
      line-height: 1.55;
      color: #111827;
    }
    footer {
      margin-top: 24px;
      padding-top: 8px;
      border-top: 1px solid #e5e7eb;
      display: flex;
      justify-content: space-between;
      font-size: 10.5px;
      color: #6b7280;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <header>
      <div>
        ${churchName.trim() ? `<div class="church">${escapeHtml(churchName.trim())}</div>` : ''}
        <h1>${escapeHtml(service.name)}</h1>
      </div>
      <div class="meta">
        <div><strong>${escapeHtml(dateLabel)}</strong></div>
        <div>${service.items.length} ${service.items.length === 1 ? 'item' : 'itens'} · ${songCount} ${songCount === 1 ? 'louvor' : 'louvores'}</div>
      </div>
    </header>

    <table>
      <thead>
        <tr>
          <th class="col-check">Ok</th>
          <th class="col-num">#</th>
          <th class="col-type">Tipo</th>
          <th class="col-title">Item</th>
          <th class="col-details">Detalhes (Artista · Tom · BPM · Versão)</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    ${notesHtml}

    <footer>
      <span>Lumina Worship · Folha de Roteiro do Culto</span>
      <span>Impresso em ${escapeHtml(printedAt)}</span>
    </footer>
  </div>
</body>
</html>`;
}

/**
 * Triggers native system Print / Save as PDF using a temporary hidden iframe.
 * Works reliably inside sandboxed iframes and Electron without window.open popups.
 */
export function printHtmlViaHiddenIframe(html: string): void {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';

  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    iframe.remove();
  };

  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      cleanup();
      return;
    }
    win.addEventListener('afterprint', cleanup, { once: true });
    win.focus();
    win.print();
    // Fallback cleanup in case afterprint does not fire in some browsers
    window.setTimeout(cleanup, 60_000);
  };

  iframe.srcdoc = html;
  document.body.appendChild(iframe);
}
