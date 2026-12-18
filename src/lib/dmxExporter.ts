import type { DmxLightingConfig } from '../types/worship';

export function exportDmxMarkdown(config: DmxLightingConfig): string {
  const lines: string[] = [
    '# Lumina Worship - DMX Stage Lighting Configuration',
    '',
    `> Exportado em: ${new Date().toLocaleString('pt-BR')}`,
    `> Modo de Driver: **${config.driverMode}**`,
    `> Master Dimmer Geral: **${Math.round((config.masterDimmer / 255) * 100)}%** (DMX ${config.masterDimmer})`,
    `> Tempo de Fade Padrão: **${config.fadeSeconds}s**`,
    '',
    '## 1. Calibração RGB Geral & Teste de Branco',
    `- Vermelho (R): **${Math.round((config.rgbCalibration.r / 255) * 100)}%** (DMX ${config.rgbCalibration.r})`,
    `- Verde (G): **${Math.round((config.rgbCalibration.g / 255) * 100)}%** (DMX ${config.rgbCalibration.g})`,
    `- Azul (B): **${Math.round((config.rgbCalibration.b / 255) * 100)}%** (DMX ${config.rgbCalibration.b})`,
    `- Branco (W): **${Math.round((config.rgbCalibration.w / 255) * 100)}%** (DMX ${config.rgbCalibration.w})`,
    '',
    '## 2. Patch de Fixtures & PAR LEDs (Universo 1)',
    '| ID | Nome | Endereço DMX | Perfil | Status |',
    '|---|---|---|---|---|',
  ];

  for (const zone of config.zones) {
    const profileLabel =
      zone.profile === 'rgbw-4ch'
        ? '4ch (RGBW)'
        : zone.profile === 'dimmer-rgbw-5ch'
          ? '5ch (Dimmer + RGBW)'
          : '7ch (PAR LED Strobe)';
    lines.push(`| ${zone.id} | ${zone.name} | CH ${zone.startAddress} | ${profileLabel} | ${zone.enabled ? 'Ativa' : 'Inativa'} |`);
  }

  lines.push('', '## 3. Cenas Rápidas Cadastradas');
  for (const scene of config.scenes) {
    lines.push(`### ${scene.name} (${scene.accentHex})`);
    if (scene.description) lines.push(`*${scene.description}*`);
    lines.push(`- **Fade**: ${scene.fadeSeconds}s | **Master**: ${scene.masterDimmer}`);
    lines.push('- **Valores por Zona**:');
    for (const [zoneId, vals] of Object.entries(scene.zones)) {
      lines.push(`  - \`${zoneId}\`: Dimmer ${vals.dimmer}, R:${vals.r}, G:${vals.g}, B:${vals.b}, W:${vals.w}`);
    }
    lines.push('');
  }

  lines.push('## 4. Chases & Movimentos Automáticos');
  for (const chase of config.chases) {
    lines.push(`- **${chase.name}** (${chase.speedBpm} BPM) — Efeito: \`${chase.effect}\``);
  }

  lines.push(
    '',
    '---',
    '*Instrução para IA Externa*: Você pode alterar os valores deste documento, criar novas cenas com valores RGBW (0-255) para cada zona, ou adicionar novos chases e colar o conteúdo atualizado de volta no Lumina Worship.'
  );

  return lines.join('\n');
}

export function exportDmxJson(config: DmxLightingConfig): string {
  return JSON.stringify(config, null, 2);
}

export function parseDmxMarkdownOrJson(content: string): DmxLightingConfig | null {
  const clean = content.trim();
  if (!clean) return null;

  // Try JSON first
  if (clean.startsWith('{') && clean.endsWith('}')) {
    try {
      const parsed = JSON.parse(clean) as unknown;
      if (parsed && typeof parsed === 'object' && 'zones' in parsed && 'scenes' in parsed) {
        return parsed as DmxLightingConfig;
      }
    } catch {
      // ignore
    }
  }

  // If Markdown, we can extract basic JSON block if embedded or return null
  const jsonMatch = clean.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
  if (jsonMatch && jsonMatch[1]) {
    try {
      const parsed = JSON.parse(jsonMatch[1]) as unknown;
      if (parsed && typeof parsed === 'object' && 'zones' in parsed) {
        return parsed as DmxLightingConfig;
      }
    } catch {
      // ignore
    }
  }

  return null;
}

export function printDmxPdfReport(config: DmxLightingConfig) {
  const markdown = exportDmxMarkdown(config);
  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="utf-8" />
      <title>Lumina Worship - Relatório DMX</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #111; max-width: 800px; margin: 40px auto; padding: 0 20px; }
        h1 { font-size: 24px; border-bottom: 2px solid #3b82f6; padding-bottom: 8px; color: #1e3a8a; }
        h2 { font-size: 18px; margin-top: 24px; color: #334155; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
        h3 { font-size: 15px; margin-top: 16px; color: #0f172a; }
        table { width: 100%; border-collapse: collapse; margin: 16px 0; }
        th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-size: 13px; }
        th { background: #f1f5f9; font-weight: 600; }
        ul { padding-left: 20px; font-size: 13px; }
        p, li { font-size: 13px; color: #334155; }
        .footer { margin-top: 40px; font-size: 11px; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0; paddingTop: 12px; }
        @media print { body { margin: 20px; } }
      </style>
    </head>
    <body>
      <h1>Lumina Worship · Relatório Técnico de Iluminação DMX</h1>
      <p>Gerado em ${new Date().toLocaleString('pt-BR')} para conferência da equipe técnica e integração com IA.</p>
      
      <h2>1. Calibração RGB Geral &amp; Teste de Branco</h2>
      <ul>
        <li>Vermelho (R): <strong>${Math.round((config.rgbCalibration.r / 255) * 100)}%</strong> (DMX ${config.rgbCalibration.r})</li>
        <li>Verde (G): <strong>${Math.round((config.rgbCalibration.g / 255) * 100)}%</strong> (DMX ${config.rgbCalibration.g})</li>
        <li>Azul (B): <strong>${Math.round((config.rgbCalibration.b / 255) * 100)}%</strong> (DMX ${config.rgbCalibration.b})</li>
        <li>Branco (W): <strong>${Math.round((config.rgbCalibration.w / 255) * 100)}%</strong> (DMX ${config.rgbCalibration.w})</li>
      </ul>

      <h2>2. Patch de Fixtures &amp; PAR LEDs (Universo 1)</h2>
      <table>
        <thead>
          <tr><th>ID</th><th>Nome</th><th>Endereço DMX</th><th>Perfil</th><th>Status</th></tr>
        </thead>
        <tbody>
          ${config.zones.map((z) => `<tr><td>${z.id}</td><td><strong>${z.name}</strong></td><td>CH ${z.startAddress}</td><td>${z.profile}</td><td>${z.enabled ? 'Ativa' : 'Inativa'}</td></tr>`).join('')}
        </tbody>
      </table>

      <h2>3. Cenas Rápidas Cadastradas</h2>
      ${config.scenes.map((sc) => `<div><h3>${sc.name} <span style="font-size:11px; color:#64748b;">(Fade: ${sc.fadeSeconds}s)</span></h3><p>${sc.description || ''}</p></div>`).join('')}

      <h2>4. Chases &amp; Movimentos Automáticos</h2>
      <ul>
        ${config.chases.map((ch) => `<li><strong>${ch.name}</strong> (${ch.speedBpm} BPM) — Efeito: <code>${ch.effect}</code></li>`).join('')}
      </ul>

      <div class="footer">
        Lumina Worship DMX Engine · Documentação Técnica de Palco
      </div>
      <script>
        window.onload = function() { window.print(); };
      </script>
    </body>
    </html>
  `;

  const win = window.open('', '_blank');
  if (win) {
    win.document.write(html);
    win.document.close();
  }
}
