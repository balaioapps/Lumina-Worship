import type { DmxRgbwValues, DmxScene, DmxZone, Song } from '../types/worship';

export type DmxCanonicalSectionKey =
  | 'INTRO'
  | 'VERSO'
  | 'PRE_REFRAO'
  | 'REFRAO'
  | 'PONTE'
  | 'SOLO'
  | 'FINAL';

export type DmxAiStylePreference = 'equilibrado' | 'intimista' | 'dinamico' | 'celebracao';

export interface DmxAiRoleColor {
  dimmer: number;
  r: number;
  g: number;
  b: number;
  w: number;
}

export interface DmxAiRoleColorsPayload {
  altar: DmxAiRoleColor;
  leftSide: DmxAiRoleColor;
  rightSide: DmxAiRoleColor;
  back: DmxAiRoleColor;
  centerBack?: DmxAiRoleColor;
}

export interface DmxAiGeneratedCue {
  sectionKey: DmxCanonicalSectionKey;
  name: string;
  description: string;
  accentHex: string;
  fadeSeconds: number;
  masterDimmer: number;
  roleColors: DmxAiRoleColorsPayload;
}

export interface DmxAiSongPlan {
  conceptTitle: string;
  summary: string;
  paletteHex: string[];
  estimatedMood: string;
  estimatedBpm?: number;
  cues: DmxAiGeneratedCue[];
}

export const DMX_SECTION_LABELS: Record<DmxCanonicalSectionKey, string> = {
  INTRO: 'Intro',
  VERSO: 'Verso',
  PRE_REFRAO: 'Pré-Refrão',
  REFRAO: 'Refrão',
  PONTE: 'Ponte',
  SOLO: 'Solo / Inst.',
  FINAL: 'Final / Ministração',
};

export const DMX_SECTION_ORDER: DmxCanonicalSectionKey[] = [
  'INTRO',
  'VERSO',
  'PRE_REFRAO',
  'REFRAO',
  'PONTE',
  'SOLO',
  'FINAL',
];

function stripAccents(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

export function normalizeDmxSectionKey(raw?: string): DmxCanonicalSectionKey | null {
  if (!raw) return null;
  const s = stripAccents(raw);
  if (!s) return null;
  if (/(PRE[\s-]*REFRA|PRE[\s-]*CORO|PRE[\s-]*CHORUS|SUBIDA)/.test(s)) return 'PRE_REFRAO';
  if (/(INTRO|ABERTURA|INICIO)/.test(s)) return 'INTRO';
  if (/(REFRA|CORO|CHORUS)/.test(s)) return 'REFRAO';
  if (/(PONTE|BRIDGE|CLIMAX|DROP)/.test(s)) return 'PONTE';
  if (/(SOLO|INSTRUMENT|INTERLUD|BREAK|GUITAR|TECLADO)/.test(s)) return 'SOLO';
  if (/(FINAL|OUTRO|TAG|MINISTRAC|ORAC|ENCERR|DESFECHO|POS[\s-]*REFRA|FIM\b)/.test(s)) return 'FINAL';
  if (/(VERSO|ESTROF|VERSE|PARTE\s*\d|PARTE\s*[A-Z]\b)/.test(s)) return 'VERSO';
  return null;
}

export interface SongSectionDigest {
  key: DmxCanonicalSectionKey;
  label: string;
  sampleLyrics: string;
  slideCount: number;
}

export function extractSongSectionsForAi(song: Song): SongSectionDigest[] {
  const buckets = new Map<DmxCanonicalSectionKey, { lines: string[]; count: number }>();
  for (const slide of song.slides) {
    const key = normalizeDmxSectionKey(slide.section) ?? 'VERSO';
    const existing = buckets.get(key) ?? { lines: [], count: 0 };
    existing.count += 1;
    const cleaned = slide.text.replace(/\s+/g, ' ').trim();
    if (cleaned && existing.lines.length < 4 && !existing.lines.includes(cleaned)) {
      existing.lines.push(cleaned);
    }
    buckets.set(key, existing);
  }

  // Ensure a worship arc always has at least Verso + Refrão + Final even for unlabeled songs
  if (buckets.size <= 1 && song.slides.length >= 2) {
    const allLines = song.slides.map((s) => s.text.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const half = Math.ceil(allLines.length / 2);
    return [
      {
        key: 'VERSO',
        label: DMX_SECTION_LABELS.VERSO,
        sampleLyrics: allLines.slice(0, Math.min(4, half)).join(' / '),
        slideCount: half,
      },
      {
        key: 'REFRAO',
        label: DMX_SECTION_LABELS.REFRAO,
        sampleLyrics: allLines.slice(half, Math.min(allLines.length, half + 4)).join(' / '),
        slideCount: Math.max(1, allLines.length - half),
      },
      {
        key: 'FINAL',
        label: DMX_SECTION_LABELS.FINAL,
        sampleLyrics: allLines.slice(-2).join(' / '),
        slideCount: 1,
      },
    ];
  }

  return DMX_SECTION_ORDER.filter((k) => buckets.has(k)).map((k) => {
    const b = buckets.get(k)!;
    return {
      key: k,
      label: DMX_SECTION_LABELS[k],
      sampleLyrics: b.lines.join(' / '),
      slideCount: b.count,
    };
  });
}

function clampByte(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(255, Math.round(v)));
}

function lerpColor(a: DmxAiRoleColor, b: DmxAiRoleColor, t: number): DmxRgbwValues {
  const c = Math.max(0, Math.min(1, t));
  return {
    dimmer: clampByte(a.dimmer + (b.dimmer - a.dimmer) * c),
    r: clampByte(a.r + (b.r - a.r) * c),
    g: clampByte(a.g + (b.g - a.g) * c),
    b: clampByte(a.b + (b.b - a.b) * c),
    w: clampByte(a.w + (b.w - a.w) * c),
    strobe: 0,
  };
}

function classifyZoneRole(zone: DmxZone): 'altar' | 'left' | 'right' | 'back' {
  const sz = (zone.stageZone ?? '').toUpperCase();
  const grp = (zone.group ?? '').trim().toLowerCase();
  const name = (zone.name ?? '').trim().toLowerCase();
  if (sz === 'ALTAR' || grp === 'altar' || name.includes('altar') || name.includes('pulpito') || name.includes('púlpito')) {
    return 'altar';
  }
  if (sz === 'LEFT_SIDE' || name.includes('esq')) return 'left';
  if (sz === 'RIGHT_SIDE' || name.includes('dir')) return 'right';
  if (sz === 'BACK' || grp === 'fundo' || name.includes('fundo')) return 'back';
  const x = zone.position?.x ?? 0.5;
  if (x < 0.28) return 'left';
  if (x > 0.72) return 'right';
  return (zone.position?.y ?? 0.5) > 0.6 ? 'altar' : 'back';
}

export function buildZoneValuesFromRoleColors(
  zones: DmxZone[],
  roleColors: DmxAiRoleColorsPayload
): Record<string, DmxRgbwValues> {
  const backZones = zones.filter((z) => classifyZoneRole(z) === 'back');
  const out: Record<string, DmxRgbwValues> = {};

  for (const zone of zones) {
    const role = classifyZoneRole(zone);
    if (role === 'altar') {
      out[zone.id] = {
        dimmer: clampByte(roleColors.altar.dimmer),
        r: clampByte(roleColors.altar.r),
        g: clampByte(roleColors.altar.g),
        b: clampByte(roleColors.altar.b),
        w: clampByte(roleColors.altar.w),
        strobe: 0,
      };
      continue;
    }
    if (role === 'left') {
      out[zone.id] = {
        dimmer: clampByte(roleColors.leftSide.dimmer),
        r: clampByte(roleColors.leftSide.r),
        g: clampByte(roleColors.leftSide.g),
        b: clampByte(roleColors.leftSide.b),
        w: clampByte(roleColors.leftSide.w),
        strobe: 0,
      };
      continue;
    }
    if (role === 'right') {
      out[zone.id] = {
        dimmer: clampByte(roleColors.rightSide.dimmer),
        r: clampByte(roleColors.rightSide.r),
        g: clampByte(roleColors.rightSide.g),
        b: clampByte(roleColors.rightSide.b),
        w: clampByte(roleColors.rightSide.w),
        strobe: 0,
      };
      continue;
    }

    // Backlight: symmetrical center-to-outer depth when centerBack is supplied
    const x = zone.position?.x ?? 0.5;
    const distFromCenter = Math.min(1, Math.abs(x - 0.5) / 0.32);
    if (roleColors.centerBack && backZones.length >= 3) {
      const weightOuter = distFromCenter < 0.45 ? 0 : 1;
      out[zone.id] = lerpColor(roleColors.centerBack, roleColors.back, weightOuter);
    } else {
      out[zone.id] = {
        dimmer: clampByte(roleColors.back.dimmer),
        r: clampByte(roleColors.back.r),
        g: clampByte(roleColors.back.g),
        b: clampByte(roleColors.back.b),
        w: clampByte(roleColors.back.w),
        strobe: 0,
      };
    }
  }

  return out;
}

export function materializeAiCueToScene(
  song: Pick<Song, 'id' | 'title'>,
  cue: DmxAiGeneratedCue,
  zones: DmxZone[]
): DmxScene {
  const shortTitle =
    song.title.length > 18 ? `${song.title.slice(0, 17).trim()}…` : song.title.trim();
  const safeId = `scene-ai-${song.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20)}-${cue.sectionKey.toLowerCase()}`;
  return {
    id: safeId,
    name: cue.name.trim() || `${shortTitle} · ${DMX_SECTION_LABELS[cue.sectionKey]}`,
    description: cue.description.trim(),
    accentHex: /^#[0-9a-fA-F]{6}$/.test(cue.accentHex) ? cue.accentHex : '#2563EB',
    fadeSeconds: Math.max(0.4, Math.min(5, Math.round(cue.fadeSeconds * 10) / 10)),
    masterDimmer: clampByte(cue.masterDimmer),
    zones: buildZoneValuesFromRoleColors(zones, cue.roleColors),
    builtin: false,
    aiGenerated: true,
    songId: song.id,
    sectionKey: cue.sectionKey,
  };
}

export function resolveSongSectionSceneId(
  song: Pick<Song, 'dmxSceneId' | 'dmxSectionScenes'> | undefined,
  rawSection?: string
): string | undefined {
  if (!song) return undefined;
  const map = song.dmxSectionScenes;
  if (map && Object.keys(map).length > 0) {
    const key = normalizeDmxSectionKey(rawSection);
    if (key && map[key]) return map[key];
    // Smart fallback along the worship energy arc
    const fallbacks: Record<DmxCanonicalSectionKey, DmxCanonicalSectionKey[]> = {
      INTRO: ['VERSO', 'FINAL', 'PRE_REFRAO'],
      VERSO: ['INTRO', 'FINAL', 'PRE_REFRAO'],
      PRE_REFRAO: ['VERSO', 'REFRAO', 'PONTE'],
      REFRAO: ['PONTE', 'PRE_REFRAO', 'VERSO'],
      PONTE: ['REFRAO', 'SOLO', 'PRE_REFRAO'],
      SOLO: ['PONTE', 'REFRAO', 'VERSO'],
      FINAL: ['VERSO', 'INTRO', 'PONTE'],
    };
    if (key) {
      for (const alt of fallbacks[key]) {
        if (map[alt]) return map[alt];
      }
    }
    if (map.VERSO) return map.VERSO;
    if (map.INTRO) return map.INTRO;
    const first = Object.values(map).find(Boolean);
    if (first) return first;
  }
  return song.dmxSceneId;
}
