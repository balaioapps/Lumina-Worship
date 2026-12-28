import {
  createDefaultDmxConfig,
  DEFAULT_DMX_FLASH_BUTTONS,
  DMX_PROFILE_MD_LABELS,
} from '../data/defaultDmx';
import type {
  DmxCalibrationMultipliers,
  DmxChase,
  DmxCustomColorPad,
  DmxDriverMode,
  DmxFixtureProfile,
  DmxFlashButton,
  DmxGroupCalibration,
  DmxLightingConfig,
  DmxRgbwValues,
  DmxScene,
  DmxZone,
} from '../types/worship';

import { escapeHtml } from './htmlUtils';
import {
  DEFAULT_CHASE_TRANSITION_SECONDS,
  clampTransitionSeconds,
  formatDirectionLabel,
  formatSecondsPt,
  normalizeAutoCycle,
  normalizeChaseDirection,
  resolveChaseTiming,
} from './dmxTiming';

function clampByte(v: number, fallback = 0): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(255, Math.round(v)));
}

function clampMultiplier(v: number, fallback = 1): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(2, Number(v.toFixed(4))));
}

function formatMultiplier(val: number | undefined): string {
  return clampMultiplier(val ?? 1, 1).toFixed(2);
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function slugifyId(input: string, prefix: string, index: number): string {
  const slug = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || `${prefix}-${index + 1}`;
}

export function formatProfileForMarkdown(profile: DmxFixtureProfile): string {
  return DMX_PROFILE_MD_LABELS[profile] ?? '5ch (Dimmer + RGBW)';
}

export function parseFixtureProfile(raw: string): DmxFixtureProfile {
  const norm = raw.trim().toLowerCase();
  if (!norm) return 'dimmer-rgbw-5ch';

  // Exact internal IDs and LuzDMX profileType enums
  if (norm === 'rgb-3ch' || norm === 'rgb_3ch') return 'rgb-3ch';
  if (norm === 'rgbw-4ch' || norm === 'rgbw_4ch') return 'rgbw-4ch';
  if (norm === 'dimmer-rgbw-5ch' || norm === 'dimmer_rgbw_5ch') return 'dimmer-rgbw-5ch';
  if (
    norm === 'dimmer-rgb-00-strobe-7ch' ||
    norm === 'dimmer_rgb_zeros_strobe_7ch'
  ) {
    return 'dimmer-rgb-00-strobe-7ch';
  }
  if (norm === 'par-7ch' || norm === 'par_7ch') return 'par-7ch';

  // 3ch (RGB)
  if (/\b3\s*ch\b/.test(norm) || norm === 'rgb' || (norm.includes('3ch') && norm.includes('rgb') && !norm.includes('rgbw'))) {
    return 'rgb-3ch';
  }

  // 7ch (Dimmer + RGB + 0 + 0 + Strobe) vs legacy 7ch (PAR LED RGBW)
  if (/\b7\s*ch\b/.test(norm) || norm.includes('7ch')) {
    if (
      norm.includes('0 + 0') ||
      norm.includes('0+0') ||
      norm.includes('fixed_zero') ||
      norm.includes('fixed zero') ||
      (norm.includes('strobe') && !norm.includes('rgbw') && !norm.includes('par led'))
    ) {
      return 'dimmer-rgb-00-strobe-7ch';
    }
    if (!norm.includes('rgbw') && norm.includes('rgb')) {
      return 'dimmer-rgb-00-strobe-7ch';
    }
    return 'par-7ch';
  }

  // 5ch (Dimmer + RGBW)
  if (/\b5\s*ch\b/.test(norm) || norm.includes('5ch') || (norm.includes('dimmer') && norm.includes('rgbw'))) {
    return 'dimmer-rgbw-5ch';
  }

  // 4ch (RGBW)
  if (/\b4\s*ch\b/.test(norm) || norm.includes('4ch') || norm.includes('rgbw')) {
    return 'rgbw-4ch';
  }

  return 'dimmer-rgbw-5ch';
}

function parseCalibrationInline(raw: string): DmxCalibrationMultipliers | null {
  const clean = raw.trim();
  if (!clean || clean === '-' || clean === '—' || /^grupo\b/i.test(clean) || /^padrao|^padrão|^default/i.test(clean)) {
    return null;
  }
  const extract = (key: string): number | null => {
    const re = new RegExp(`\\b${key}\\s*[:=]\\s*([0-9]+(?:[.,][0-9]+)?)(%)?`, 'i');
    const m = clean.match(re);
    if (!m) return null;
    const num = Number(m[1].replace(',', '.'));
    if (!Number.isFinite(num)) return null;
    if (m[2] === '%') return clampMultiplier(num / 100);
    // If value > 2 assume 0..255 DMX scale
    if (num > 2) return clampMultiplier(num / 255);
    return clampMultiplier(num);
  };
  const r = extract('r');
  const g = extract('g');
  const b = extract('b');
  const w = extract('w');
  if (r === null && g === null && b === null && w === null) return null;
  return {
    r: r ?? 1,
    g: g ?? 1,
    b: b ?? 1,
    ...(w !== null ? { w } : {}),
  };
}

function parseNumberOrMultiplier(raw: string | undefined, fallback = 1): number {
  if (!raw) return fallback;
  const clean = raw.trim();
  const isPct = clean.endsWith('%');
  const num = Number(clean.replace('%', '').replace(',', '.').trim());
  if (!Number.isFinite(num)) return fallback;
  if (isPct) return clampMultiplier(num / 100, fallback);
  if (num > 2) return clampMultiplier(num / 255, fallback);
  return clampMultiplier(num, fallback);
}

export function exportDmxMarkdown(config: DmxLightingConfig): string {
  const formatVersion = config.formatVersion || 'luzdmx_stage_v1';
  const universe = config.universe ?? 1;
  const groupCals = config.groupCalibrations ?? {};
  const groupEntries = Object.entries(groupCals);
  const customPads = config.customColorPads ?? [];

  const lines: string[] = [
    '# Lumina Worship - DMX Stage Lighting Configuration',
    '',
    `> Formato: **${formatVersion}**`,
    `> Universo DMX: **${universe}**`,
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
  ];

  if (groupEntries.length > 0) {
    lines.push(
      '',
      '### Calibração por Grupo / Zona',
      '| Grupo | Nome | R | G | B | W |',
      '|---|---|---|---|---|---|'
    );
    for (const [groupKey, cal] of groupEntries) {
      lines.push(
        `| ${groupKey} | ${cal.label || groupKey} | ${formatMultiplier(cal.r)} | ${formatMultiplier(cal.g)} | ${formatMultiplier(cal.b)} | ${formatMultiplier(cal.w ?? 1)} |`
      );
    }
  }

  lines.push(
    '',
    `## 2. Patch de Fixtures & PAR LEDs (Universo ${universe})`,
    '| ID | Nome | Endereço DMX | Perfil | Grupo | Calibração | Status |',
    '|---|---|---|---|---|---|---|'
  );

  for (const zone of config.zones) {
    const profileLabel = formatProfileForMarkdown(zone.profile);
    const groupCell = zone.group || '-';
    const calCell = zone.calibration
      ? `R=${formatMultiplier(zone.calibration.r)} G=${formatMultiplier(zone.calibration.g)} B=${formatMultiplier(zone.calibration.b)}${zone.calibration.w !== undefined ? ` W=${formatMultiplier(zone.calibration.w)}` : ''}`
      : '-';
    lines.push(
      `| ${zone.id} | ${zone.name} | CH ${zone.startAddress} | ${profileLabel} | ${groupCell} | ${calCell} | ${zone.enabled ? 'Ativa' : 'Inativa'} |`
    );
  }

  lines.push('', '## 3. Cenas Rápidas Cadastradas');
  const zoneMap = new Map(config.zones.map((z) => [z.id, z]));
  for (const scene of config.scenes) {
    lines.push(`### ${scene.name} (${scene.accentHex})`);
    if (scene.description) lines.push(`*${scene.description}*`);
    lines.push(`- **Fade**: ${scene.fadeSeconds}s | **Master**: ${scene.masterDimmer}`);
    lines.push('- **Valores por Zona**:');
    for (const [zoneId, vals] of Object.entries(scene.zones)) {
      const z = zoneMap.get(zoneId);
      const strobeVal = clampByte(vals.strobe ?? 0);
      const includeStrobe =
        strobeVal > 0 ||
        vals.strobe !== undefined ||
        z?.profile === 'dimmer-rgb-00-strobe-7ch' ||
        z?.profile === 'par-7ch';
      const strobePart = includeStrobe ? `, Strobe: ${strobeVal}` : '';
      lines.push(
        `  - \`${zoneId}\`: Dimmer ${clampByte(vals.dimmer)}, R:${clampByte(vals.r)}, G:${clampByte(vals.g)}, B:${clampByte(vals.b)}, W:${clampByte(vals.w)}${strobePart}`
      );
    }
    lines.push('');
  }

  if (customPads.length > 0) {
    lines.push(
      '### Custom Color Pads',
      '| ID | Nome | Hex | R | G | B | W | Dimmer | Strobe |',
      '|---|---|---|---|---|---|---|---|---|'
    );
    for (const pad of customPads) {
      lines.push(
        `| ${pad.id} | ${pad.label} | ${pad.hex || rgbToHex(pad.r, pad.g, pad.b)} | ${clampByte(pad.r)} | ${clampByte(pad.g)} | ${clampByte(pad.b)} | ${clampByte(pad.w ?? 0)} | ${pad.dimmer !== undefined ? clampByte(pad.dimmer) : '-'} | ${clampByte(pad.strobe ?? 0)} |`
      );
    }
    lines.push('');
  }

  lines.push('## 4. Chases & Movimentos Automáticos');
  const transSec = clampTransitionSeconds(
    config.chaseTransitionSeconds ?? DEFAULT_CHASE_TRANSITION_SECONDS
  );
  lines.push(`- Transição entre movimentos: \`${transSec}s\``);
  for (const chase of config.chases) {
    const timing = resolveChaseTiming(chase);
    const scopePart =
      chase.targetScope && chase.targetScope !== 'all' ? ` | Escopo: \`${chase.targetScope}\`` : '';
    const c1 = chase.primaryColor
      ? ` | Cor1: ${rgbToHex(chase.primaryColor.r, chase.primaryColor.g, chase.primaryColor.b)}`
      : '';
    const c2 = chase.secondaryColor
      ? ` | Cor2: ${rgbToHex(chase.secondaryColor.r, chase.secondaryColor.g, chase.secondaryColor.b)}`
      : '';
    const extraTiming = ` | Ciclo: ${timing.cycleSeconds}s | Segurar: ${timing.holdSeconds}s | Brilho: ${timing.minBrightness}-${timing.maxBrightness}% | Direção: ${timing.direction}`;
    lines.push(
      `- **${chase.name}** (${formatSecondsPt(timing.cycleSeconds)} · ${timing.speedBpm} BPM) — Efeito: \`${chase.effect}\`${extraTiming}${scopePart}${c1}${c2}`
    );
  }

  lines.push(
    '',
    '---',
    '*Instrução para IA Externa*: Formato compatível com `luzdmx_stage_v1`. Perfis suportados: `3ch (RGB)`, `4ch (RGBW)`, `5ch (Dimmer + RGBW)`, `7ch (Dimmer + RGB + 0 + 0 + Strobe)` e `7ch (PAR LED Strobe)`. Endereços DMX compartilhados são permitidos. Na Seção 3, `Strobe: <0-255>` é opcional (padrão 0).'
  );

  return lines.join('\n');
}

export function exportDmxJson(config: DmxLightingConfig): string {
  return JSON.stringify(config, null, 2);
}

function normalizeDriverMode(raw: unknown, fallback: DmxDriverMode): DmxDriverMode {
  if (raw === 'simulation' || raw === 'open-dmx-ftdi' || raw === 'enttec-pro') {
    return raw;
  }
  return fallback;
}

function normalizeZoneValues(raw: unknown): DmxRgbwValues {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    dimmer: clampByte(Number(obj.dimmer ?? obj.dim ?? obj.d ?? 0)),
    r: clampByte(Number(obj.r ?? 0)),
    g: clampByte(Number(obj.g ?? 0)),
    b: clampByte(Number(obj.b ?? 0)),
    w: clampByte(Number(obj.w ?? 0)),
    strobe: clampByte(Number(obj.strobe ?? obj.s ?? 0)),
  };
}

function normalizeCustomColorPads(raw: unknown): DmxCustomColorPad[] {
  if (!Array.isArray(raw)) return [];
  const pads: DmxCustomColorPad[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Record<string, unknown>;
    const r = clampByte(Number(obj.r ?? (obj.rgb as Record<string, unknown> | undefined)?.r ?? 0));
    const g = clampByte(Number(obj.g ?? (obj.rgb as Record<string, unknown> | undefined)?.g ?? 0));
    const b = clampByte(Number(obj.b ?? (obj.rgb as Record<string, unknown> | undefined)?.b ?? 0));
    const w = obj.w !== undefined ? clampByte(Number(obj.w)) : undefined;
    const dimmer = obj.dimmer !== undefined ? clampByte(Number(obj.dimmer)) : undefined;
    const strobe = obj.strobe !== undefined ? clampByte(Number(obj.strobe)) : undefined;
    const label = String(obj.label ?? obj.name ?? `Pad ${idx + 1}`).trim();
    const id = String(obj.id ?? slugifyId(label, 'pad', idx)).trim();
    const hex = typeof obj.hex === 'string' && obj.hex.trim() ? obj.hex.trim() : rgbToHex(r, g, b);
    const zones =
      obj.zones && typeof obj.zones === 'object'
        ? (obj.zones as Record<string, Partial<DmxRgbwValues>>)
        : undefined;
    pads.push({
      id,
      label,
      hex,
      r,
      g,
      b,
      ...(w !== undefined ? { w } : {}),
      ...(dimmer !== undefined ? { dimmer } : {}),
      ...(strobe !== undefined ? { strobe } : {}),
      ...(zones ? { zones } : {}),
    });
  });
  return pads;
}

function normalizeFlashButtons(raw: unknown, fallback: DmxFlashButton[]): DmxFlashButton[] {
  if (!Array.isArray(raw)) return fallback;
  const result: DmxFlashButton[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Record<string, unknown>;
    const r = clampByte(Number(obj.r ?? 255), 255);
    const g = clampByte(Number(obj.g ?? 255), 255);
    const b = clampByte(Number(obj.b ?? 255), 255);
    const w = clampByte(Number(obj.w ?? 0), 0);
    const dimmer = clampByte(Number(obj.dimmer ?? 255), 255);
    const strobe = clampByte(Number(obj.strobe ?? 0), 0);
    const label = String(obj.label ?? `Destaque ${idx + 1}`).trim() || `Destaque ${idx + 1}`;
    const id = String(obj.id ?? slugifyId(label, 'flash', idx)).trim();
    const accentHex =
      typeof obj.accentHex === 'string' && obj.accentHex.trim()
        ? obj.accentHex.trim()
        : rgbToHex(r, g, b);
    const targetScope =
      typeof obj.targetScope === 'string' && obj.targetScope.trim()
        ? obj.targetScope.trim()
        : 'all';
    const fadeIn = Number(obj.fadeInSeconds);
    const fadeOut = Number(obj.fadeOutSeconds);
    result.push({
      id,
      label,
      accentHex,
      targetScope,
      dimmer,
      r,
      g,
      b,
      w,
      strobe,
      fadeInSeconds: Number.isFinite(fadeIn) ? Math.max(0, Math.min(5, fadeIn)) : 0.15,
      fadeOutSeconds: Number.isFinite(fadeOut) ? Math.max(0, Math.min(5, fadeOut)) : 0.4,
    });
  });
  return result.length > 0 ? result.slice(0, 8) : fallback;
}

function normalizeGroupCalibrations(raw: unknown): Record<string, DmxGroupCalibration> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, DmxGroupCalibration> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const obj = val as Record<string, unknown>;
    const rNum = Number(obj.r ?? 1);
    const gNum = Number(obj.g ?? 1);
    const bNum = Number(obj.b ?? 1);
    const wNum = obj.w !== undefined ? Number(obj.w) : 1;
    const rawMax = obj.max !== undefined ? Number(obj.max) : 1;
    const maxFactor = Number.isFinite(rawMax) ? (rawMax > 2 ? clampMultiplier(rawMax / 255) : clampMultiplier(rawMax)) : 1;
    result[key] = {
      ...(typeof obj.label === 'string' && obj.label.trim() ? { label: obj.label.trim() } : {}),
      r: clampMultiplier((rNum > 2 ? rNum / 255 : rNum) * maxFactor),
      g: clampMultiplier((gNum > 2 ? gNum / 255 : gNum) * maxFactor),
      b: clampMultiplier((bNum > 2 ? bNum / 255 : bNum) * maxFactor),
      w: clampMultiplier((wNum > 2 ? wNum / 255 : wNum) * maxFactor),
    };
  }
  return result;
}

function normalizeJsonConfig(
  parsedObj: Record<string, unknown>,
  base?: DmxLightingConfig
): DmxLightingConfig | null {
  const defaults = base ? { ...base } : createDefaultDmxConfig();
  const rawZones = Array.isArray(parsedObj.zones)
    ? parsedObj.zones
    : Array.isArray(parsedObj.fixtures)
      ? parsedObj.fixtures
      : null;

  if (!rawZones && !Array.isArray(parsedObj.scenes) && !Array.isArray(parsedObj.customColorPads)) {
    return null;
  }

  const zones: DmxZone[] = rawZones
    ? rawZones
        .filter((z): z is Record<string, unknown> => Boolean(z && typeof z === 'object'))
        .map((z, idx) => {
          const dmxObj =
            z.dmx && typeof z.dmx === 'object' ? (z.dmx as Record<string, unknown>) : null;
          const name = String(z.name ?? z.label ?? `Fixture ${idx + 1}`).trim();
          const id = String(z.id ?? slugifyId(name, 'zone', idx)).trim();
          const startAddress = Math.max(
            1,
            Math.min(
              512,
              Math.round(
                Number(
                  z.startAddress ??
                    z.address ??
                    z.channel ??
                    z.ch ??
                    dmxObj?.startAddress ??
                    dmxObj?.address ??
                    1
                )
              ) || 1
            )
          );
          const rawProfile =
            z.profile ??
            z.mode ??
            dmxObj?.profileType ??
            dmxObj?.profile ??
            z.channels ??
            (dmxObj?.channelCount ? `${String(dmxObj.channelCount)}ch` : 'dimmer-rgbw-5ch');
          const profile = parseFixtureProfile(String(rawProfile));
          const enabled = z.enabled !== undefined ? Boolean(z.enabled) : true;
          const group =
            typeof z.group === 'string' && z.group.trim()
              ? z.group.trim()
              : typeof z.stageZone === 'string' && z.stageZone.trim()
                ? z.stageZone.trim()
                : undefined;
          const stageZone =
            typeof z.stageZone === 'string' && z.stageZone.trim()
              ? z.stageZone.trim().toUpperCase()
              : undefined;
          let position: { x: number; y: number } | undefined;
          if (z.position && typeof z.position === 'object') {
            const pos = z.position as Record<string, unknown>;
            const px = Number(pos.posX ?? pos.x);
            const py = Number(pos.posY ?? pos.y);
            if (Number.isFinite(px) && Number.isFinite(py)) {
              position = {
                x: Math.max(0.04, Math.min(0.96, px)),
                y: Math.max(0.08, Math.min(0.92, py)),
              };
            }
          }
          let calibration: DmxCalibrationMultipliers | undefined;
          if (z.calibration && typeof z.calibration === 'object') {
            const c = z.calibration as Record<string, unknown>;
            calibration = {
              r: clampMultiplier(Number(c.r ?? 1)),
              g: clampMultiplier(Number(c.g ?? 1)),
              b: clampMultiplier(Number(c.b ?? 1)),
              ...(c.w !== undefined ? { w: clampMultiplier(Number(c.w)) } : {}),
            };
          }
          return {
            id,
            name,
            startAddress,
            profile,
            enabled,
            ...(group ? { group } : {}),
            ...(stageZone ? { stageZone } : {}),
            ...(position ? { position } : {}),
            ...(calibration ? { calibration } : {}),
          };
        })
    : defaults.zones;

  const rawRgbCal = (parsedObj.rgbCalibration ?? {}) as Record<string, unknown>;
  const rgbCalibration = {
    r: clampByte(Number(rawRgbCal.r ?? defaults.rgbCalibration.r), defaults.rgbCalibration.r),
    g: clampByte(Number(rawRgbCal.g ?? defaults.rgbCalibration.g), defaults.rgbCalibration.g),
    b: clampByte(Number(rawRgbCal.b ?? defaults.rgbCalibration.b), defaults.rgbCalibration.b),
    w: clampByte(Number(rawRgbCal.w ?? defaults.rgbCalibration.w), defaults.rgbCalibration.w),
  };

  const importedGroupCal = normalizeGroupCalibrations(
    parsedObj.groupCalibrations ??
      parsedObj.groupCalibration ??
      parsedObj.calibrationByGroup ??
      parsedObj.calibration
  );
  const groupCalibrations: Record<string, DmxGroupCalibration> = {
    ...(defaults.groupCalibrations ?? {}),
    ...importedGroupCal,
  };
  // In LuzDMX, `calibration.uSurround` applies to non-Altar groups (Laterais, Fundo, etc.)
  const uSurroundCal = importedGroupCal.uSurround ?? importedGroupCal.usurround;
  if (uSurroundCal && rawZones) {
    rawZones.forEach((rawZ) => {
      if (!rawZ || typeof rawZ !== 'object') return;
      const zObj = rawZ as Record<string, unknown>;
      const stageZone = String(zObj.stageZone ?? '').toUpperCase();
      const grpName = typeof zObj.group === 'string' ? zObj.group.trim() : '';
      if (!grpName || grpName.toLowerCase() === 'altar' || stageZone === 'ALTAR') return;
      const alreadyCalibrated = Object.keys(importedGroupCal).some(
        (k) => k.toLowerCase() === grpName.toLowerCase()
      );
      if (!alreadyCalibrated) {
        groupCalibrations[grpName] = { ...uSurroundCal, label: grpName };
      }
    });
  }

  const baseScenes: DmxScene[] = Array.isArray(parsedObj.scenes)
    ? parsedObj.scenes
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .map((s, idx) => {
          const name = String(s.name ?? `Cena ${idx + 1}`).trim();
          const id = String(s.id ?? slugifyId(name, 'scene', idx)).trim();
          const rawZoneMap = (s.zones && typeof s.zones === 'object' ? s.zones : {}) as Record<string, unknown>;
          const normalizedZones: Record<string, DmxRgbwValues> = {};
          for (const [zKey, zVal] of Object.entries(rawZoneMap)) {
            normalizedZones[zKey] = normalizeZoneValues(zVal);
          }
          return {
            id,
            name,
            description: typeof s.description === 'string' ? s.description : undefined,
            accentHex: typeof s.accentHex === 'string' && s.accentHex.trim() ? s.accentHex.trim() : '#2563EB',
            fadeSeconds: Number.isFinite(Number(s.fadeSeconds)) ? Math.max(0, Number(s.fadeSeconds)) : 1.5,
            masterDimmer: clampByte(Number(s.masterDimmer ?? 255), 255),
            zones: normalizedZones,
            builtin: Boolean(s.builtin),
          };
        })
    : defaults.scenes;

  // Ensure existing scenes also cover newly imported fixture IDs when JSON omits `scenes`
  const scenes: DmxScene[] = Array.isArray(parsedObj.scenes)
    ? baseScenes
    : baseScenes.map((scene) => {
        const existingValues = Object.values(scene.zones);
        const fallbackVals = existingValues[0];
        if (!fallbackVals) return scene;
        const mergedZones: Record<string, DmxRgbwValues> = {};
        for (const zone of zones) {
          mergedZones[zone.id] = scene.zones[zone.id]
            ? { ...scene.zones[zone.id] }
            : { ...fallbackVals };
        }
        return { ...scene, zones: mergedZones };
      });

  const customColorPads =
    parsedObj.customColorPads !== undefined
      ? normalizeCustomColorPads(parsedObj.customColorPads)
      : defaults.customColorPads ?? [];

  const parseChaseRgb = (raw: unknown): { r: number; g: number; b: number } | undefined => {
    if (!raw || typeof raw !== 'object') return undefined;
    const obj = raw as Record<string, unknown>;
    if (obj.r === undefined && obj.g === undefined && obj.b === undefined) return undefined;
    return {
      r: clampByte(Number(obj.r ?? 0)),
      g: clampByte(Number(obj.g ?? 0)),
      b: clampByte(Number(obj.b ?? 0)),
    };
  };

  const chases: DmxChase[] = Array.isArray(parsedObj.chases)
    ? parsedObj.chases
        .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
        .map((c, idx) => {
          const eff = String(c.effect ?? 'rainbow');
          const effect: DmxChase['effect'] =
            eff === 'pulse' || eff === 'wave' || eff === 'strobe-sweep' ? eff : 'rainbow';
          const primaryColor = parseChaseRgb(c.primaryColor);
          const secondaryColor = parseChaseRgb(c.secondaryColor);
          const targetScope =
            typeof c.targetScope === 'string' && c.targetScope.trim() ? c.targetScope.trim() : undefined;
          const resolved = resolveChaseTiming({
            cycleSeconds: typeof c.cycleSeconds === 'number' ? c.cycleSeconds : undefined,
            holdSeconds: typeof c.holdSeconds === 'number' ? c.holdSeconds : undefined,
            minBrightness: typeof c.minBrightness === 'number' ? c.minBrightness : undefined,
            maxBrightness: typeof c.maxBrightness === 'number' ? c.maxBrightness : undefined,
            direction: c.direction as DmxChase['direction'],
            speedBpm: Number(c.speedBpm ?? 0) || undefined,
          });
          return {
            id: String(c.id ?? `chase-${idx + 1}`),
            name: String(c.name ?? `Chase ${idx + 1}`),
            speedBpm: resolved.speedBpm,
            cycleSeconds: resolved.cycleSeconds,
            holdSeconds: resolved.holdSeconds,
            minBrightness: resolved.minBrightness,
            maxBrightness: resolved.maxBrightness,
            direction: resolved.direction,
            effect,
            active: Boolean(c.active),
            ...(primaryColor ? { primaryColor } : {}),
            ...(secondaryColor ? { secondaryColor } : {}),
            ...(targetScope ? { targetScope } : {}),
          };
        })
    : defaults.chases;

  const liveValues: Record<string, DmxRgbwValues> = {};
  const rawLive =
    parsedObj.liveValues && typeof parsedObj.liveValues === 'object'
      ? (parsedObj.liveValues as Record<string, unknown>)
      : null;
  const fallbackScene = scenes[0];
  for (const zone of zones) {
    if (rawLive && rawLive[zone.id]) {
      liveValues[zone.id] = normalizeZoneValues(rawLive[zone.id]);
    } else if (fallbackScene?.zones[zone.id]) {
      liveValues[zone.id] = { ...fallbackScene.zones[zone.id] };
    } else {
      liveValues[zone.id] = { dimmer: 200, r: 255, g: 200, b: 120, w: 0, strobe: 0 };
    }
  }

  return {
    ...defaults,
    formatVersion: String(parsedObj.formatVersion ?? parsedObj.format ?? defaults.formatVersion ?? 'luzdmx_stage_v1'),
    universe: Math.max(1, Math.round(Number(parsedObj.universe ?? defaults.universe ?? 1)) || 1),
    driverMode: normalizeDriverMode(parsedObj.driverMode, defaults.driverMode),
    blackout: Boolean(parsedObj.blackout ?? false),
    masterDimmer: clampByte(Number(parsedObj.masterDimmer ?? defaults.masterDimmer), defaults.masterDimmer),
    activeSceneId:
      typeof parsedObj.activeSceneId === 'string'
        ? parsedObj.activeSceneId
        : scenes[0]?.id ?? null,
    fadeSeconds: Number.isFinite(Number(parsedObj.fadeSeconds))
      ? Math.max(0, Number(parsedObj.fadeSeconds))
      : defaults.fadeSeconds,
    chaseTransitionSeconds: Number.isFinite(Number(parsedObj.chaseTransitionSeconds))
      ? clampTransitionSeconds(Number(parsedObj.chaseTransitionSeconds))
      : defaults.chaseTransitionSeconds,
    chasePaused: Boolean(parsedObj.chasePaused ?? false),
    autoCycle: normalizeAutoCycle(parsedObj.autoCycle ?? defaults.autoCycle),
    syncWithBlackout:
      parsedObj.syncWithBlackout !== undefined ? Boolean(parsedObj.syncWithBlackout) : defaults.syncWithBlackout,
    logoSceneId:
      parsedObj.logoSceneId !== undefined
        ? (parsedObj.logoSceneId as string | null)
        : defaults.logoSceneId,
    bibleSceneId:
      parsedObj.bibleSceneId !== undefined
        ? (parsedObj.bibleSceneId as string | null)
        : defaults.bibleSceneId ?? null,
    sermonSceneId:
      parsedObj.sermonSceneId !== undefined
        ? (parsedObj.sermonSceneId as string | null)
        : defaults.sermonSceneId ?? null,
    noticeSceneId:
      parsedObj.noticeSceneId !== undefined
        ? (parsedObj.noticeSceneId as string | null)
        : defaults.noticeSceneId ?? null,
    zones,
    scenes,
    liveValues,
    chases,
    activeChaseId: typeof parsedObj.activeChaseId === 'string' ? parsedObj.activeChaseId : null,
    rgbCalibration,
    groupCalibrations,
    customColorPads,
    flashButtons: normalizeFlashButtons(
      parsedObj.flashButtons,
      defaults.flashButtons && defaults.flashButtons.length > 0
        ? defaults.flashButtons
        : DEFAULT_DMX_FLASH_BUTTONS
    ),
  };
}

function splitMarkdownTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isMarkdownSeparatorRow(line: string): boolean {
  const cells = splitMarkdownTableRow(line);
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseZoneValueLine(line: string): { zoneId: string; values: DmxRgbwValues } | null {
  // Matches: - `altar-1`: Dimmer 225, R:255, G:210, B:130, W:0, Strobe: 120
  // Or: - altar-1: Dim: 225, R=255, G=210, B=130, Strobe: 0
  const m = line.match(/^\s*[-*]\s+`?([^`:]+?)`?\s*:\s*(.+)$/);
  if (!m) return null;
  const zoneId = m[1].trim();
  const rest = m[2];
  if (!zoneId || /fade|master|valores por zona/i.test(zoneId)) return null;

  const extractVal = (pattern: RegExp): number | null => {
    const match = rest.match(pattern);
    if (!match) return null;
    const n = Number(match[1]);
    return Number.isFinite(n) ? clampByte(n) : null;
  };

  const dimmer = extractVal(/\b(?:dimmer|dim|d)\s*[:=\s]\s*(\d{1,3})\b/i);
  const r = extractVal(/\b(?:r|red|vermelho)\s*[:=\s]\s*(\d{1,3})\b/i);
  const g = extractVal(/\b(?:g|green|verde)\s*[:=\s]\s*(\d{1,3})\b/i);
  const b = extractVal(/\b(?:b|blue|azul)\s*[:=\s]\s*(\d{1,3})\b/i);
  const w = extractVal(/\b(?:w|white|branco)\s*[:=\s]\s*(\d{1,3})\b/i);
  const strobe = extractVal(/\b(?:strobe|strb|s)\s*[:=\s]\s*(\d{1,3})\b/i);

  if (dimmer === null && r === null && g === null && b === null && w === null && strobe === null) {
    return null;
  }

  return {
    zoneId,
    values: {
      dimmer: dimmer ?? 255,
      r: r ?? 0,
      g: g ?? 0,
      b: b ?? 0,
      w: w ?? 0,
      strobe: strobe ?? 0,
    },
  };
}

function parseDmxMarkdownDocument(
  markdown: string,
  base?: DmxLightingConfig
): DmxLightingConfig | null {
  const defaults = base ? { ...base } : createDefaultDmxConfig();
  const lines = markdown.split(/\r?\n/);

  let formatVersion = defaults.formatVersion || 'luzdmx_stage_v1';
  let universe = defaults.universe ?? 1;
  let driverMode: DmxDriverMode = defaults.driverMode;
  let masterDimmer = defaults.masterDimmer;
  let fadeSeconds = defaults.fadeSeconds;
  let chaseTransitionSeconds = clampTransitionSeconds(
    defaults.chaseTransitionSeconds ?? DEFAULT_CHASE_TRANSITION_SECONDS
  );

  const rgbCalibration = { ...defaults.rgbCalibration };
  const groupCalibrations: Record<string, DmxGroupCalibration> = {};
  const parsedZones: DmxZone[] = [];
  const parsedScenes: DmxScene[] = [];
  const parsedPads: DmxCustomColorPad[] = [];
  const parsedChases: DmxChase[] = [];

  let currentSection: 'header' | 'cal' | 'cal-groups' | 'patch' | 'scenes' | 'pads' | 'chases' = 'header';
  let currentScene: DmxScene | null = null;

  let tableHeaders: string[] | null = null;
  let tableContext: 'cal-groups' | 'patch' | 'pads' | null = null;

  let recognizedAnySection = false;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      tableHeaders = null;
      tableContext = null;
      continue;
    }

    // Section Headings (## ...)
    if (/^##\s+/.test(line)) {
      tableHeaders = null;
      tableContext = null;
      currentScene = null;
      const heading = line.replace(/^##\s+/, '').toLowerCase();
      if (heading.includes('calibra') || /^1[.\s]/.test(heading)) {
        currentSection = 'cal';
        recognizedAnySection = true;
      } else if (heading.includes('patch') || heading.includes('fixture') || heading.includes('par led') || /^2[.\s]/.test(heading)) {
        currentSection = 'patch';
        recognizedAnySection = true;
        const uniMatch = heading.match(/univers[eo]\s*(\d+)/i);
        if (uniMatch) universe = Math.max(1, Number(uniMatch[1]) || 1);
      } else if (heading.includes('custom') && heading.includes('pad')) {
        currentSection = 'pads';
        recognizedAnySection = true;
      } else if (heading.includes('cena') || heading.includes('scene') || /^3[.\s]/.test(heading)) {
        currentSection = 'scenes';
        recognizedAnySection = true;
      } else if (heading.includes('chase') || heading.includes('moviment') || /^4[.\s]/.test(heading)) {
        currentSection = 'chases';
        recognizedAnySection = true;
      }
      continue;
    }

    // Subsection Headings (### ...)
    if (/^###\s+/.test(line)) {
      tableHeaders = null;
      tableContext = null;
      const subHeading = line.replace(/^###\s+/, '').trim();
      const lower = subHeading.toLowerCase();

      if (currentSection === 'cal' || currentSection === 'cal-groups' || lower.includes('calibra')) {
        if (lower.includes('grupo') || lower.includes('zona') || lower.includes('group') || lower.includes('calibra')) {
          currentSection = 'cal-groups';
          recognizedAnySection = true;
          continue;
        }
      }

      if (lower.includes('custom') && (lower.includes('pad') || lower.includes('color') || lower.includes('cor'))) {
        currentSection = 'pads';
        currentScene = null;
        recognizedAnySection = true;
        continue;
      }

      if (currentSection === 'scenes' || currentSection === 'pads') {
        currentSection = 'scenes';
        const hexMatch = subHeading.match(/\((#[0-9a-fA-F]{3,8})\)/);
        const accentHex = hexMatch ? hexMatch[1] : '#2563EB';
        const name = subHeading.replace(/\s*\(#[0-9a-fA-F]{3,8}\)\s*$/, '').trim();
        const scene: DmxScene = {
          id: slugifyId(name, 'scene', parsedScenes.length),
          name,
          accentHex,
          fadeSeconds: fadeSeconds,
          masterDimmer: masterDimmer,
          zones: {},
          builtin: false,
        };
        parsedScenes.push(scene);
        currentScene = scene;
        recognizedAnySection = true;
      }
      continue;
    }

    // Header metadata lines (`> ...` or top metadata)
    if (currentSection === 'header' || line.startsWith('>')) {
      const fmtMatch = line.match(/formato\s*:\s*\*?\*?([a-z0-9_.-]+)\*?\*?/i) || line.match(/\b(luzdmx_stage_v\d+)\b/i);
      if (fmtMatch) {
        formatVersion = fmtMatch[1];
        recognizedAnySection = true;
      }
      const uniMatch = line.match(/univers[eo](?:\s+dmx)?\s*:\s*\*?\*?(\d+)\*?\*?/i);
      if (uniMatch) universe = Math.max(1, Number(uniMatch[1]) || 1);

      const drvMatch = line.match(/driver\s*:\s*\*?\*?(simulation|open-dmx-ftdi|enttec-pro)\*?\*?/i);
      if (drvMatch) driverMode = drvMatch[1].toLowerCase() as DmxDriverMode;

      const masterDmxMatch = line.match(/master\s+dimmer[^0-9]*.*?\(dmx\s*(\d{1,3})\)/i) || line.match(/master\s+dimmer[^0-9]*(\d{1,3})(?!%)/i);
      if (masterDmxMatch) masterDimmer = clampByte(Number(masterDmxMatch[1]), masterDimmer);

      const fadeMatch = line.match(/fade[^0-9]*([0-9]+(?:[.,][0-9]+)?)\s*s/i);
      if (fadeMatch) fadeSeconds = Math.max(0, Number(fadeMatch[1].replace(',', '.')));
    }

    // Section 1: Global RGBW calibration + Group calibrations
    if (currentSection === 'cal' || currentSection === 'cal-groups') {
      // Pipe table for group calibration
      if (line.startsWith('|')) {
        if (isMarkdownSeparatorRow(line)) continue;
        const cells = splitMarkdownTableRow(line);
        if (!tableHeaders) {
          const lowerCells = cells.map((c) => c.toLowerCase());
          if (lowerCells.some((c) => c.includes('grupo') || c.includes('group') || c.includes('zona')) && lowerCells.includes('r')) {
            tableHeaders = lowerCells;
            tableContext = 'cal-groups';
            continue;
          }
        } else if (tableContext === 'cal-groups') {
          const getCol = (names: string[]) => {
            const exact = tableHeaders!.findIndex((h) => names.some((n) => h === n));
            if (exact >= 0) return cells[exact];
            const partial = tableHeaders!.findIndex((h) =>
              names.some((n) => n.length >= 3 && h.includes(n))
            );
            return partial >= 0 ? cells[partial] : undefined;
          };
          const groupKey = (getCol(['grupo', 'group', 'zona', 'id']) ?? cells[0] ?? '').replace(/`/g, '').trim();
          if (groupKey && groupKey !== '-') {
            const labelCell = getCol(['nome', 'label', 'descri']);
            const rVal = parseNumberOrMultiplier(getCol(['r', 'vermelho', 'red']), 1);
            const gVal = parseNumberOrMultiplier(getCol(['g', 'verde', 'green']), 1);
            const bVal = parseNumberOrMultiplier(getCol(['b', 'azul', 'blue']), 1);
            const wRaw = getCol(['w', 'branco', 'white']);
            groupCalibrations[groupKey] = {
              ...(labelCell && labelCell !== '-' ? { label: labelCell } : {}),
              r: rVal,
              g: gVal,
              b: bVal,
              w: wRaw ? parseNumberOrMultiplier(wRaw, 1) : 1,
            };
            recognizedAnySection = true;
          }
          continue;
        }
      }

      // Bullet-style group calibration: - `altar` (Altar): R=0.25, G=1.0, B=1.0
      const bulletGroupMatch = line.match(/^[-*]\s+`?\*?\*?([^`*:()]+?)`?\*?\*?(?:\s*\(([^)]+)\))?\s*:\s*(.+)$/);
      if (bulletGroupMatch) {
        const keyRaw = bulletGroupMatch[1].trim();
        const labelRaw = bulletGroupMatch[2]?.trim();
        const rest = bulletGroupMatch[3].trim();
        const inlineCal = parseCalibrationInline(rest);
        if (inlineCal && !/vermelho|verde|azul|branco/i.test(keyRaw)) {
          groupCalibrations[keyRaw] = {
            ...(labelRaw ? { label: labelRaw } : {}),
            r: inlineCal.r,
            g: inlineCal.g,
            b: inlineCal.b,
            w: inlineCal.w ?? 1,
          };
          recognizedAnySection = true;
          continue;
        }
      }

      // Global channel calibration lines: - Vermelho (R): **100%** (DMX 255)
      const parseGlobalCh = (labelRe: RegExp): number | null => {
        if (!labelRe.test(line)) return null;
        const dmxMatch = line.match(/\(dmx\s*(\d{1,3})\)/i) || line.match(/dmx\s*[:=]?\s*(\d{1,3})/i);
        if (dmxMatch) return clampByte(Number(dmxMatch[1]));
        const pctMatch = line.match(/(\d{1,3}(?:[.,]\d+)?)\s*%/);
        if (pctMatch) return clampByte((Number(pctMatch[1].replace(',', '.')) / 100) * 255);
        const multMatch = line.match(/[:=]\s*([0-9]+(?:[.,][0-9]+)?)/);
        if (multMatch) {
          const num = Number(multMatch[1].replace(',', '.'));
          return num <= 2 ? clampByte(num * 255) : clampByte(num);
        }
        return null;
      };

      const gR = parseGlobalCh(/vermelho|\(r\)/i);
      if (gR !== null) rgbCalibration.r = gR;
      const gG = parseGlobalCh(/verde|\(g\)/i);
      if (gG !== null) rgbCalibration.g = gG;
      const gB = parseGlobalCh(/azul|\(b\)/i);
      if (gB !== null) rgbCalibration.b = gB;
      const gW = parseGlobalCh(/branco|\(w\)/i);
      if (gW !== null) rgbCalibration.w = gW;
      continue;
    }

    // Section 2: Patch Table
    if (currentSection === 'patch' && line.startsWith('|')) {
      if (isMarkdownSeparatorRow(line)) continue;
      const cells = splitMarkdownTableRow(line);
      if (!tableHeaders) {
        const lowerCells = cells.map((c) => c.toLowerCase());
        if (
          lowerCells.some((c) => c.includes('endere') || c.includes('address') || c.includes('dmx') || c.includes('perfil') || c.includes('profile'))
        ) {
          tableHeaders = lowerCells;
          tableContext = 'patch';
          continue;
        }
      } else if (tableContext === 'patch') {
        const getCol = (names: string[], fallbackIdx?: number) => {
          const exact = tableHeaders!.findIndex((h) => names.some((n) => h === n));
          if (exact >= 0) return cells[exact];
          const partial = tableHeaders!.findIndex((h) =>
            names.some((n) => n.length >= 3 && h.includes(n))
          );
          if (partial >= 0) return cells[partial];
          return fallbackIdx !== undefined ? cells[fallbackIdx] : undefined;
        };

        const rawId = (getCol(['id'], 0) ?? '').replace(/`/g, '').trim();
        const rawName = (getCol(['nome', 'name', 'fixture'], 1) ?? '').replace(/\*\*/g, '').trim();
        const rawAddr = getCol(['endere', 'address', 'canal', 'ch', 'dmx'], 2) ?? '';
        const rawProfile = getCol(['perfil', 'profile', 'modo', 'mode', 'canais'], 3) ?? '';
        const rawGroup = getCol(['grupo', 'group', 'zona', 'setor']);
        const rawCal = getCol(['calibra', 'ganho', 'mult']);
        const rawStatus = getCol(['status', 'estado', 'ativ']);

        const addrMatch = rawAddr.match(/(\d{1,3})/);
        if (!addrMatch && !rawName && !rawId) continue;

        const startAddress = Math.max(1, Math.min(512, Number(addrMatch?.[1] ?? 1) || 1));
        const name = rawName || rawId || `Fixture ${parsedZones.length + 1}`;
        const id = rawId || slugifyId(name, 'zone', parsedZones.length);
        const profile = parseFixtureProfile(rawProfile);
        const group = rawGroup && rawGroup !== '-' && rawGroup !== '—' ? rawGroup.replace(/`/g, '').trim() : undefined;
        const zoneCal = rawCal ? parseCalibrationInline(rawCal) : null;
        const enabled = rawStatus ? !/inativ|desativ|off|false|não|nao/i.test(rawStatus) : true;

        parsedZones.push({
          id,
          name,
          startAddress,
          profile,
          enabled,
          ...(group ? { group } : {}),
          ...(zoneCal ? { calibration: zoneCal } : {}),
        });
        recognizedAnySection = true;
      }
      continue;
    }

    // Section 3: Quick Scenes
    if (currentSection === 'scenes' && currentScene) {
      // Italic description line
      if (/^\*[^*].*[^*]\*$/.test(line) && !currentScene.description) {
        currentScene.description = line.slice(1, -1).trim();
        continue;
      }
      // Fade / Master line
      if (/fade/i.test(line) || /master/i.test(line)) {
        const fMatch = line.match(/fade\*{0,2}\s*:\s*\*?\*?([0-9]+(?:[.,][0-9]+)?)\s*s?/i);
        if (fMatch) currentScene.fadeSeconds = Math.max(0, Number(fMatch[1].replace(',', '.')));
        const mMatch = line.match(/master\*{0,2}\s*:\s*\*?\*?(\d{1,3})/i);
        if (mMatch) currentScene.masterDimmer = clampByte(Number(mMatch[1]), currentScene.masterDimmer);
        if (fMatch || mMatch) continue;
      }

      // Zone values line
      const parsedZoneLine = parseZoneValueLine(rawLine);
      if (parsedZoneLine) {
        currentScene.zones[parsedZoneLine.zoneId] = parsedZoneLine.values;
        recognizedAnySection = true;
      }
      continue;
    }

    // Section 3b: Custom Color Pads
    if (currentSection === 'pads') {
      if (line.startsWith('|')) {
        if (isMarkdownSeparatorRow(line)) continue;
        const cells = splitMarkdownTableRow(line);
        if (!tableHeaders) {
          const lowerCells = cells.map((c) => c.toLowerCase());
          if (lowerCells.some((c) => c === 'r' || c.includes('hex') || c.includes('nome') || c.includes('label'))) {
            tableHeaders = lowerCells;
            tableContext = 'pads';
            continue;
          }
        } else if (tableContext === 'pads') {
          const getCol = (names: string[], fallbackIdx?: number) => {
            const exact = tableHeaders!.findIndex((h) => names.some((n) => h === n));
            if (exact >= 0) return cells[exact];
            const partial = tableHeaders!.findIndex((h) =>
              names.some((n) => n.length >= 3 && h.includes(n))
            );
            if (partial >= 0) return cells[partial];
            return fallbackIdx !== undefined ? cells[fallbackIdx] : undefined;
          };
          const idRaw = (getCol(['id'], 0) ?? '').replace(/`/g, '').trim();
          const labelRaw = (getCol(['nome', 'label', 'cor'], 1) ?? '').trim();
          const hexRaw = (getCol(['hex'], 2) ?? '').trim();
          const r = clampByte(Number(getCol(['r'], 3) ?? 0));
          const g = clampByte(Number(getCol(['g'], 4) ?? 0));
          const b = clampByte(Number(getCol(['b'], 5) ?? 0));
          const wCell = getCol(['w'], 6);
          const dimCell = getCol(['dimmer', 'dim'], 7);
          const strobeCell = getCol(['strobe', 's'], 8);

          const label = labelRaw || idRaw || `Pad ${parsedPads.length + 1}`;
          const id = idRaw || slugifyId(label, 'pad', parsedPads.length);
          const w = wCell && wCell !== '-' ? clampByte(Number(wCell)) : undefined;
          const dimmer = dimCell && dimCell !== '-' ? clampByte(Number(dimCell)) : undefined;
          const strobe = strobeCell && strobeCell !== '-' ? clampByte(Number(strobeCell)) : undefined;
          parsedPads.push({
            id,
            label,
            hex: /^#[0-9a-fA-F]{3,8}$/.test(hexRaw) ? hexRaw : rgbToHex(r, g, b),
            r,
            g,
            b,
            ...(w !== undefined ? { w } : {}),
            ...(dimmer !== undefined ? { dimmer } : {}),
            ...(strobe !== undefined ? { strobe } : {}),
          });
          recognizedAnySection = true;
        }
        continue;
      }

      // Bullet-style custom color pad: - **Pad Name** (#FFAA00): R:255, G:170, B:0, W:0, Dimmer:255, Strobe:0
      const padBullet = line.match(/^[-*]\s+\*?\*?`?([^`*:()]+?)`?\*?\*?(?:\s*\((#[0-9a-fA-F]{3,8})\))?\s*:\s*(.+)$/);
      if (padBullet) {
        const label = padBullet[1].trim();
        const hex = padBullet[2]?.trim();
        const parsedLine = parseZoneValueLine(`- ${label}: ${padBullet[3]}`);
        if (parsedLine) {
          const { r, g, b, w, dimmer, strobe } = parsedLine.values;
          parsedPads.push({
            id: slugifyId(label, 'pad', parsedPads.length),
            label,
            hex: hex || rgbToHex(r, g, b),
            r,
            g,
            b,
            w,
            dimmer,
            strobe,
          });
          recognizedAnySection = true;
        }
      }
      continue;
    }

    // Section 4: Chases
    if (currentSection === 'chases') {
      const transMatch = line.match(
        /^[-*]\s+transi[cç][aã]o\s+entre\s+movimentos\s*:\s*`?([\d.,]+)\s*s`?/i
      );
      if (transMatch) {
        chaseTransitionSeconds = clampTransitionSeconds(Number(transMatch[1].replace(',', '.')));
        recognizedAnySection = true;
        continue;
      }
      const chaseMatch = line.match(
        /^[-*]\s+\*?\*?([^*()]+?)\*?\*?\s*\(([^)]+)\)\s*[—–-]+\s*efeito\s*:\s*`?([a-z-]+)`?(.*)$/i
      );
      if (chaseMatch) {
        const name = chaseMatch[1].trim();
        const parenInfo = chaseMatch[2].trim();
        const effRaw = chaseMatch[3].trim().toLowerCase();
        const tail = chaseMatch[4] || '';
        const effect: DmxChase['effect'] =
          effRaw === 'pulse' || effRaw === 'wave' || effRaw === 'strobe-sweep' ? effRaw : 'rainbow';

        const parseHexColor = (hex: string | undefined) => {
          if (!hex) return undefined;
          const clean = hex.replace('#', '');
          if (clean.length !== 6) return undefined;
          const n = parseInt(clean, 16);
          if (!Number.isFinite(n)) return undefined;
          return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
        };

        const bpmMatch = parenInfo.match(/(\d{1,3})\s*bpm/i);
        const cycleMatch = tail.match(/ciclo\s*:\s*([\d.,]+)\s*s/i) ?? parenInfo.match(/([\d.,]+)\s*s/i);
        const holdMatch = tail.match(/segurar\s*:\s*([\d.,]+)\s*s/i);
        const brightMatch = tail.match(/brilho\s*:\s*(\d{1,3})\s*[-–]\s*(\d{1,3})%/i);
        const dirMatch = tail.match(/dire[cç][aã]o\s*:\s*(normal|reverse|bounce)/i);
        const scopeMatch = tail.match(/escopo\s*:\s*`?([^`|]+)`?/i);
        const c1Match = tail.match(/cor1\s*:\s*(#[0-9a-f]{6})/i);
        const c2Match = tail.match(/cor2\s*:\s*(#[0-9a-f]{6})/i);

        const toNum = (s: string | undefined) => (s ? Number(s.replace(',', '.')) : undefined);
        const resolved = resolveChaseTiming({
          cycleSeconds: toNum(cycleMatch?.[1]),
          holdSeconds: toNum(holdMatch?.[1]),
          minBrightness: brightMatch ? Number(brightMatch[1]) : undefined,
          maxBrightness: brightMatch ? Number(brightMatch[2]) : undefined,
          direction: normalizeChaseDirection(dirMatch?.[1]),
          speedBpm: bpmMatch ? Number(bpmMatch[1]) : undefined,
        });

        const targetScope = scopeMatch ? scopeMatch[1].trim() : undefined;
        const primaryColor = parseHexColor(c1Match?.[1]);
        const secondaryColor = parseHexColor(c2Match?.[1]);

        parsedChases.push({
          id: slugifyId(name, 'chase', parsedChases.length),
          name,
          speedBpm: resolved.speedBpm,
          cycleSeconds: resolved.cycleSeconds,
          holdSeconds: resolved.holdSeconds,
          minBrightness: resolved.minBrightness,
          maxBrightness: resolved.maxBrightness,
          direction: resolved.direction,
          effect,
          active: false,
          ...(targetScope ? { targetScope } : {}),
          ...(primaryColor ? { primaryColor } : {}),
          ...(secondaryColor ? { secondaryColor } : {}),
        });
        recognizedAnySection = true;
      }
    }
  }

  if (!recognizedAnySection && parsedZones.length === 0 && parsedScenes.length === 0 && parsedPads.length === 0) {
    return null;
  }

  const finalZones = parsedZones.length > 0 ? parsedZones : defaults.zones;
  const finalScenes = parsedScenes.length > 0 ? parsedScenes : defaults.scenes;
  const finalChases = parsedChases.length > 0 ? parsedChases : defaults.chases;
  const finalGroupCals =
    Object.keys(groupCalibrations).length > 0
      ? groupCalibrations
      : defaults.groupCalibrations ?? {};
  const finalPads =
    parsedPads.length > 0 ? parsedPads : defaults.customColorPads ?? [];

  // Build live values from first scene (preserving exact imported values, no calibration mutation)
  const firstScene = finalScenes[0];
  const liveValues: Record<string, DmxRgbwValues> = {};
  for (const zone of finalZones) {
    if (firstScene?.zones[zone.id]) {
      liveValues[zone.id] = { ...firstScene.zones[zone.id] };
    } else if (defaults.liveValues[zone.id]) {
      liveValues[zone.id] = { ...defaults.liveValues[zone.id] };
    } else {
      liveValues[zone.id] = { dimmer: 200, r: 255, g: 200, b: 120, w: 0, strobe: 0 };
    }
  }

  return {
    ...defaults,
    formatVersion,
    universe,
    driverMode,
    blackout: false,
    masterDimmer,
    fadeSeconds,
    chaseTransitionSeconds,
    chasePaused: false,
    activeSceneId: firstScene?.id ?? null,
    zones: finalZones,
    scenes: finalScenes,
    liveValues,
    chases: finalChases,
    activeChaseId: null,
    rgbCalibration,
    groupCalibrations: finalGroupCals,
    customColorPads: finalPads,
  };
}

export function parseDmxMarkdownOrJson(
  content: string,
  base?: DmxLightingConfig
): DmxLightingConfig | null {
  const clean = content.trim();
  if (!clean) return null;

  // 1. Try pure JSON directly
  if (clean.startsWith('{') && clean.endsWith('}')) {
    try {
      const parsed = JSON.parse(clean) as unknown;
      if (parsed && typeof parsed === 'object') {
        return normalizeJsonConfig(parsed as Record<string, unknown>, base);
      }
    } catch {
      // fall through to markdown parser
    }
  }

  // 2. Extract optional embedded JSON block (for hybrid MD + JSON or customColorPads)
  let embeddedJson: DmxLightingConfig | null = null;
  const jsonMatch = clean.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
  if (jsonMatch && jsonMatch[1]) {
    try {
      const parsed = JSON.parse(jsonMatch[1]) as unknown;
      if (parsed && typeof parsed === 'object') {
        embeddedJson = normalizeJsonConfig(parsed as Record<string, unknown>, base);
      }
    } catch {
      // ignore invalid json block
    }
  }

  // 3. Parse Markdown sections directly (Markdown edits take precedence over embedded JSON defaults)
  const mdParsed = parseDmxMarkdownDocument(clean, embeddedJson ?? base);
  if (mdParsed) {
    return mdParsed;
  }

  // 4. Fallback to embedded JSON if document had no standard Markdown sections
  return embeddedJson;
}

export function printDmxPdfReport(config: DmxLightingConfig) {
  const groupEntries = Object.entries(config.groupCalibrations ?? {});
  const customPads = config.customColorPads ?? [];
  const universe = config.universe ?? 1;

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="utf-8" />
      <title>Lumina Worship - Relatório DMX</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #111; max-width: 840px; margin: 40px auto; padding: 0 20px; }
        h1 { font-size: 22px; border-bottom: 2px solid #3b82f6; padding-bottom: 8px; color: #1e3a8a; }
        h2 { font-size: 17px; margin-top: 24px; color: #334155; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
        h3 { font-size: 14px; margin-top: 14px; color: #0f172a; }
        table { width: 100%; border-collapse: collapse; margin: 14px 0; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 10px; text-align: left; font-size: 12px; }
        th { background: #f1f5f9; font-weight: 600; }
        ul { padding-left: 20px; font-size: 13px; }
        p, li { font-size: 12px; color: #334155; }
        .footer { margin-top: 36px; font-size: 11px; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 12px; }
        @media print { body { margin: 18px; } }
      </style>
    </head>
    <body>
      <h1>Lumina Worship · Relatório Técnico de Iluminação DMX</h1>
      <p>Formato: <strong>${escapeHtml(config.formatVersion || 'luzdmx_stage_v1')}</strong> · Universo <strong>${universe}</strong> · Gerado em ${escapeHtml(new Date().toLocaleString('pt-BR'))}</p>

      <h2>1. Calibração RGB Geral &amp; por Grupo</h2>
      <ul>
        <li>Vermelho (R): <strong>${Math.round((config.rgbCalibration.r / 255) * 100)}%</strong> (DMX ${config.rgbCalibration.r})</li>
        <li>Verde (G): <strong>${Math.round((config.rgbCalibration.g / 255) * 100)}%</strong> (DMX ${config.rgbCalibration.g})</li>
        <li>Azul (B): <strong>${Math.round((config.rgbCalibration.b / 255) * 100)}%</strong> (DMX ${config.rgbCalibration.b})</li>
        <li>Branco (W): <strong>${Math.round((config.rgbCalibration.w / 255) * 100)}%</strong> (DMX ${config.rgbCalibration.w})</li>
      </ul>
      ${
        groupEntries.length > 0
          ? `<table>
              <thead><tr><th>Grupo</th><th>Nome</th><th>R</th><th>G</th><th>B</th><th>W</th></tr></thead>
              <tbody>
                ${groupEntries
                  .map(
                    ([key, cal]) =>
                      `<tr><td><code>${escapeHtml(key)}</code></td><td>${escapeHtml(cal.label || key)}</td><td>${formatMultiplier(cal.r)}</td><td>${formatMultiplier(cal.g)}</td><td>${formatMultiplier(cal.b)}</td><td>${formatMultiplier(cal.w ?? 1)}</td></tr>`
                  )
                  .join('')}
              </tbody>
            </table>`
          : ''
      }

      <h2>2. Patch de Fixtures &amp; PAR LEDs (Universo ${universe})</h2>
      <table>
        <thead>
          <tr><th>ID</th><th>Nome</th><th>Endereço DMX</th><th>Perfil</th><th>Grupo</th><th>Status</th></tr>
        </thead>
        <tbody>
          ${config.zones
            .map(
              (z) =>
                `<tr><td><code>${escapeHtml(z.id)}</code></td><td><strong>${escapeHtml(z.name)}</strong></td><td>CH ${z.startAddress}</td><td>${escapeHtml(formatProfileForMarkdown(z.profile))}</td><td>${escapeHtml(z.group || '-')}</td><td>${z.enabled ? 'Ativa' : 'Inativa'}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>

      <h2>3. Cenas Rápidas Cadastradas</h2>
      ${config.scenes
        .map(
          (sc) =>
            `<div><h3>${escapeHtml(sc.name)} <span style="font-size:11px; color:#64748b;">(Fade: ${sc.fadeSeconds}s · Master: ${sc.masterDimmer})</span></h3><p>${escapeHtml(sc.description || '')}</p></div>`
        )
        .join('')}

      ${
        customPads.length > 0
          ? `<h3>Custom Color Pads (${customPads.length})</h3>
             <ul>${customPads
               .map(
                 (p) =>
                   `<li><strong>${escapeHtml(p.label)}</strong> (${escapeHtml(p.hex)}) — R:${p.r} G:${p.g} B:${p.b}${p.strobe ? ` · Strobe:${p.strobe}` : ''}</li>`
               )
               .join('')}</ul>`
          : ''
      }

      <h2>4. Chases &amp; Movimentos Automáticos</h2>
      <ul>
        ${config.chases
          .map((ch) => {
            const timing = resolveChaseTiming(ch);
            return `<li><strong>${escapeHtml(ch.name)}</strong> (${formatSecondsPt(timing.cycleSeconds)}${timing.holdSeconds > 0 ? ` · segura ${formatSecondsPt(timing.holdSeconds)}` : ''} · ${timing.minBrightness}%–${timing.maxBrightness}% · ${formatDirectionLabel(timing.direction)} · ${timing.speedBpm} BPM) — Efeito: <code>${escapeHtml(ch.effect)}</code></li>`;
          })
          .join('')}
      </ul>

      <div class="footer">
        Lumina Worship DMX Engine · Compatível com luzdmx_stage_v1
      </div>
      <script>
        window.onload = function() { window.print(); };
      </script>
    </body>
    </html>
  `;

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
