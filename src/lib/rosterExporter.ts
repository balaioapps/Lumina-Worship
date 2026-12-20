import type { ScheduleRoster, TeamMember, TeamRole } from '../types/worship';

const VALID_MEDIA_ROLES = new Set<TeamRole>([
  'Projeção',
  'Sonoplastia',
  'Transmissão',
  'Direção de Vídeo',
  'Câmera 1',
  'Câmera 2',
  'Iluminação',
  'Fotografia',
  'Mídias Sociais',
  'Coordenação de Mídia',
]);

export function formatRosterWhatsApp(roster: ScheduleRoster, members: TeamMember[]): string {
  const memberMap = new Map(members.map((m) => [m.id, m]));
  let text = `🎬 *${roster.title.toUpperCase()}*\n`;
  text += `_Lumina Worship — Escala da Equipe de Mídia_\n\n`;

  for (const day of roster.days) {
    text += `━━━━━━━━━━━━━━━━━━━\n`;
    text += `🔹 *${day.serviceName}* — 🗓️ *${new Date(`${day.date}T00:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}*\n`;
    if (day.notes) {
      text += `_Obs. técnica: ${day.notes}_\n`;
    }
    text += `\n`;

    const entries = Object.entries(day.assignments).filter(
      ([role, ids]) => VALID_MEDIA_ROLES.has(role as TeamRole) && ids && ids.length > 0
    );
    if (entries.length === 0) {
      text += `_Nenhum operador de mídia escalado ainda._\n\n`;
      continue;
    }

    for (const [role, memberIds] of entries) {
      const names = memberIds
        .map((id) => memberMap.get(id)?.name || 'Desconhecido')
        .join(', ');
      text += `• *${role}:* ${names}\n`;
    }
    text += `\n`;
  }

  text += `_Por favor, confirmem sua presença no grupo da Mídia. Deus abençoe a todos!_ 🙌`;
  return text;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function printRosterPdf(roster: ScheduleRoster, members: TeamMember[]) {
  const memberMap = new Map(members.map((m) => [m.id, m]));

  let html = `<!DOCTYPE html>
  <html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <title>${escapeHtml(roster.title)} - Equipe de Mídia | Lumina Worship</title>
    <style>
      body { font-family: 'Plus Jakarta Sans', Arial, sans-serif; background: #fff; color: #111; padding: 32px; }
      h1 { font-size: 24px; margin-bottom: 4px; color: #0f172a; }
      .subtitle { font-size: 14px; color: #64748b; margin-bottom: 24px; }
      .day-card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 18px; margin-bottom: 20px; page-break-inside: avoid; }
      .day-title { font-size: 16px; font-weight: bold; color: #1e293b; margin-bottom: 8px; border-bottom: 2px solid #3b82f6; padding-bottom: 6px; }
      .role-row { display: flex; margin-bottom: 6px; font-size: 13px; }
      .role-name { font-weight: bold; width: 165px; color: #334155; }
      .role-members { color: #0f172a; flex: 1; }
      .footer { margin-top: 32px; text-align: center; font-size: 11px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 12px; }
      @media print { body { padding: 0; } }
    </style>
  </head>
  <body>
    <h1>${escapeHtml(roster.title)}</h1>
    <div class="subtitle">Lumina Worship — Escala Exclusiva da Equipe de Mídia · Gerada em ${escapeHtml(new Date().toLocaleDateString('pt-BR'))}</div>
  `;

  for (const day of roster.days) {
    const formattedDate = new Date(`${day.date}T00:00:00`).toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
    html += `
      <div class="day-card">
        <div class="day-title">${escapeHtml(day.serviceName)} — ${escapeHtml(formattedDate)}</div>
        ${day.notes ? `<div style="font-size:12px; font-style:italic; color:#64748b; margin-bottom:10px;">Obs. técnica: ${escapeHtml(day.notes)}</div>` : ''}
    `;

    const entries = Object.entries(day.assignments).filter(
      ([role, ids]) => VALID_MEDIA_ROLES.has(role as TeamRole) && ids && ids.length > 0
    );
    if (entries.length === 0) {
      html += `<div style="color:#94a3b8; font-size:13px;">Nenhum operador de mídia escalado.</div>`;
    } else {
      for (const [role, memberIds] of entries) {
        const names = memberIds
          .map((id) => memberMap.get(id)?.name || 'Desconhecido')
          .join(', ');
        html += `
          <div class="role-row">
            <div class="role-name">${escapeHtml(role)}:</div>
            <div class="role-members">${escapeHtml(names)}</div>
          </div>
        `;
      }
    }
    html += `</div>`;
  }

  html += `
    <div class="footer">Gerado com Lumina Worship · Gestão da Equipe de Mídia</div>
  </body>
  </html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        window.setTimeout(() => iframe.remove(), 1500);
      }
    }, 200);
  } else {
    iframe.remove();
  }
}
