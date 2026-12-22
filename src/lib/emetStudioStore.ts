import {
  EMET_TRANSLATIONS,
  mapEmetToLuminaTranslation,
  type EmetTranslationId,
} from './emetDataLoader';
import { extractBibleReferencesFromText } from './emetPdfParser';
import type {
  EmetOutline,
  EmetOutlineBlock,
  EmetOutlineBlockKind,
} from '../types/worship';

export type EmetPcBlockKind = 'cover' | 'point' | 'scripture' | 'quote' | 'application';

export interface EmetPcBlock {
  id: string;
  kind: EmetPcBlockKind;
  label: string;
  headline: string;
  body: string;
  stageNotes?: string;
  bibleRefLabel?: string;
  /** Emet v8 campaign / multi-day outline fields */
  dayLabel?: string;
  ministerName?: string;
  scheduledDateLabel?: string;
}

export type EmetPcSermonStatus = 'draft' | 'ready' | 'preached';

export interface EmetPcSermon {
  id: string;
  title: string;
  preacher: string;
  baseScripture: string;
  theme: string;
  tags: string[];
  translation: EmetTranslationId;
  status: EmetPcSermonStatus;
  seriesId?: string | null;
  dateIso?: string;
  durationMin: number;
  blocks: EmetPcBlock[];
  /** Emet v8: enables multi-day campaign & preacher roster controls */
  isCampaignRosterMode?: boolean;
  createdAt: number;
  updatedAt: number;
  sentToLuminaAt?: number | null;
}

export type EmetSeriesColor = 'amber' | 'sky' | 'emerald' | 'indigo' | 'rose' | 'stone';

export interface EmetPcSeries {
  id: string;
  title: string;
  description: string;
  color: EmetSeriesColor;
  targetCount: number;
  createdAt: number;
  updatedAt: number;
}

export type EmetScheduleKind = 'sunday' | 'midweek' | 'study' | 'event' | 'other';
export type EmetScheduleStatus = 'planned' | 'ready' | 'done';

export interface EmetPcScheduleEvent {
  id: string;
  title: string;
  dateIso: string; // YYYY-MM-DD
  timeLabel: string; // HH:mm
  kind: EmetScheduleKind;
  location: string;
  sermonId?: string | null;
  seriesId?: string | null;
  notes: string;
  status: EmetScheduleStatus;
  createdAt: number;
}

export type EmetHighlightColor = 'amber' | 'emerald' | 'sky' | 'rose';

export interface EmetVerseHighlight {
  key: string; // `${bookId}:${chapter}:${verse}`
  bookId: number;
  chapter: number;
  verse: number;
  color: EmetHighlightColor;
  textSnippet: string;
  translation: EmetTranslationId;
  updatedAt: number;
}

export interface EmetVerseNote {
  key: string; // `${bookId}:${chapter}:${verse}`
  bookId: number;
  chapter: number;
  verse: number;
  content: string;
  textSnippet: string;
  translation: EmetTranslationId;
  updatedAt: number;
}

export interface EmetVerseBookmark {
  key: string; // `${bookId}:${chapter}:${verse}`
  bookId: number;
  chapter: number;
  verse: number;
  label?: string;
  textSnippet: string;
  translation: EmetTranslationId;
  createdAt: number;
}

export const HIGHLIGHT_COLOR_META: Record<
  EmetHighlightColor,
  { label: string; swatchClass: string; inlineClass: string; cardBorderClass: string }
> = {
  amber: {
    label: 'Âmbar',
    swatchClass: 'bg-amber-400',
    inlineClass: 'bg-amber-200/55 dark:bg-amber-400/20',
    cardBorderClass: 'border-l-amber-500',
  },
  emerald: {
    label: 'Verde',
    swatchClass: 'bg-emerald-400',
    inlineClass: 'bg-emerald-200/50 dark:bg-emerald-400/18',
    cardBorderClass: 'border-l-emerald-500',
  },
  sky: {
    label: 'Azul',
    swatchClass: 'bg-sky-400',
    inlineClass: 'bg-sky-200/50 dark:bg-sky-400/18',
    cardBorderClass: 'border-l-sky-500',
  },
  rose: {
    label: 'Rosa',
    swatchClass: 'bg-rose-400',
    inlineClass: 'bg-rose-200/50 dark:bg-rose-400/18',
    cardBorderClass: 'border-l-rose-500',
  },
};

export function makeVerseKey(bookId: number, chapter: number, verse: number): string {
  return `${bookId}:${chapter}:${verse}`;
}

export interface EmetPcStudioState {
  sermons: EmetPcSermon[];
  series: EmetPcSeries[];
  schedule: EmetPcScheduleEvent[];
  highlights: EmetVerseHighlight[];
  notes: EmetVerseNote[];
  bookmarks: EmetVerseBookmark[];
  readDevotionals: string[]; // array of "MM-DD" keys
  activeSermonId: string | null;
}

const STUDIO_STORAGE_KEY = 'emet_pc_studio_v1';
export const EMET_PC_STUDIO_SYNC_EVENT = 'emet-pc-studio-sync';

export function emptyEmetStudioState(): EmetPcStudioState {
  return {
    sermons: [],
    series: [],
    schedule: [],
    highlights: [],
    notes: [],
    bookmarks: [],
    readDevotionals: [],
    activeSermonId: null,
  };
}

export function createEmetId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const BLOCK_KIND_META: Record<
  EmetPcBlockKind,
  { label: string; shortLabel: string; defaultHeadline: string; badgeClass: string }
> = {
  cover: {
    label: 'Capa',
    shortLabel: 'Capa',
    defaultHeadline: 'Título da mensagem',
    badgeClass:
      'bg-amber-600/12 text-amber-800 border-amber-600/30 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/30',
  },
  point: {
    label: 'Tópico',
    shortLabel: 'Tópico',
    defaultHeadline: 'Novo tópico',
    badgeClass:
      'bg-stone-500/10 text-stone-700 border-stone-400/35 dark:bg-stone-500/15 dark:text-stone-300 dark:border-stone-600/40',
  },
  scripture: {
    label: 'Texto Bíblico',
    shortLabel: 'Bíblia',
    defaultHeadline: 'Leitura bíblica',
    badgeClass:
      'bg-sky-600/12 text-sky-800 border-sky-600/30 dark:bg-sky-400/15 dark:text-sky-300 dark:border-sky-400/30',
  },
  quote: {
    label: 'Citação',
    shortLabel: 'Citação',
    defaultHeadline: 'Citação / Ilustração',
    badgeClass:
      'bg-violet-600/12 text-violet-800 border-violet-600/30 dark:bg-violet-400/15 dark:text-violet-300 dark:border-violet-400/30',
  },
  application: {
    label: 'Aplicação',
    shortLabel: 'Aplicação',
    defaultHeadline: 'Aplicação prática',
    badgeClass:
      'bg-emerald-600/12 text-emerald-800 border-emerald-600/30 dark:bg-emerald-400/15 dark:text-emerald-300 dark:border-emerald-400/30',
  },
};

export const SERMON_STATUS_META: Record<
  EmetPcSermonStatus,
  { label: string; dotClass: string }
> = {
  draft: { label: 'Rascunho', dotClass: 'bg-stone-400 dark:bg-stone-500' },
  ready: { label: 'Pronto', dotClass: 'bg-amber-600 dark:bg-amber-400' },
  preached: { label: 'Pregado', dotClass: 'bg-emerald-600 dark:bg-emerald-400' },
};

export const SERIES_COLOR_META: Record<
  EmetSeriesColor,
  { label: string; swatchClass: string; borderClass: string; barClass: string }
> = {
  amber: {
    label: 'Âmbar',
    swatchClass: 'bg-amber-600',
    borderClass: 'border-amber-600/40 dark:border-amber-400/35',
    barClass: 'bg-amber-600 dark:bg-amber-400',
  },
  sky: {
    label: 'Azul',
    swatchClass: 'bg-sky-600',
    borderClass: 'border-sky-600/40 dark:border-sky-400/35',
    barClass: 'bg-sky-600 dark:bg-sky-400',
  },
  emerald: {
    label: 'Verde',
    swatchClass: 'bg-emerald-600',
    borderClass: 'border-emerald-600/40 dark:border-emerald-400/35',
    barClass: 'bg-emerald-600 dark:bg-emerald-400',
  },
  indigo: {
    label: 'Índigo',
    swatchClass: 'bg-indigo-600',
    borderClass: 'border-indigo-600/40 dark:border-indigo-400/35',
    barClass: 'bg-indigo-600 dark:bg-indigo-400',
  },
  rose: {
    label: 'Vinho',
    swatchClass: 'bg-rose-600',
    borderClass: 'border-rose-600/40 dark:border-rose-400/35',
    barClass: 'bg-rose-600 dark:bg-rose-400',
  },
  stone: {
    label: 'Pedra',
    swatchClass: 'bg-stone-600',
    borderClass: 'border-stone-500/40 dark:border-stone-500/35',
    barClass: 'bg-stone-600 dark:bg-stone-400',
  },
};

export const SCHEDULE_KIND_META: Record<EmetScheduleKind, string> = {
  sunday: 'Culto de Domingo',
  midweek: 'Culto Semanal',
  study: 'Estudo Bíblico',
  event: 'Evento Especial',
  other: 'Outro',
};

export const SCHEDULE_STATUS_META: Record<
  EmetScheduleStatus,
  { label: string; textClass: string }
> = {
  planned: { label: 'Planejado', textClass: 'text-stone-600 dark:text-stone-400' },
  ready: { label: 'Pronto', textClass: 'text-amber-700 dark:text-amber-400' },
  done: { label: 'Concluído', textClass: 'text-emerald-700 dark:text-emerald-400' },
};

export type SermonTemplateId = 'blank' | 'expository' | 'thematic' | 'bible-study';

export const SERMON_TEMPLATES: Array<{
  id: SermonTemplateId;
  label: string;
  description: string;
}> = [
  { id: 'blank', label: 'Em branco', description: 'Capa e um bloco inicial livre' },
  { id: 'expository', label: 'Expositivo (3 pontos)', description: 'Introdução, texto-base, 3 pontos e aplicação' },
  { id: 'thematic', label: 'Temático', description: 'Pergunta central, fundamento bíblico e conclusão' },
  { id: 'bible-study', label: 'Estudo Bíblico', description: 'Contexto, observação, interpretação e prática' },
];

export function createSermonFromTemplate(
  templateId: SermonTemplateId,
  options: {
    translation: EmetTranslationId;
    seriesId?: string | null;
    title?: string;
    baseScripture?: string;
  }
): EmetPcSermon {
  const now = Date.now();
  const baseTitle = options.title?.trim() || 'Novo Esboço';
  const baseScripture = options.baseScripture?.trim() || '';

  let blocks: EmetPcBlock[];
  switch (templateId) {
    case 'expository':
      blocks = [
        {
          id: createEmetId('blk'),
          kind: 'cover',
          label: 'Capa',
          headline: baseTitle,
          body: baseScripture ? `Texto-base: ${baseScripture}` : '',
        },
        {
          id: createEmetId('blk'),
          kind: 'scripture',
          label: 'Texto-base',
          headline: baseScripture || 'Leitura Bíblica',
          body: '',
          bibleRefLabel: baseScripture || undefined,
        },
        {
          id: createEmetId('blk'),
          kind: 'point',
          label: 'Introdução',
          headline: 'Contexto e ideia central',
          body: '',
        },
        {
          id: createEmetId('blk'),
          kind: 'point',
          label: '1',
          headline: 'Primeiro ponto',
          body: '',
        },
        {
          id: createEmetId('blk'),
          kind: 'point',
          label: '2',
          headline: 'Segundo ponto',
          body: '',
        },
        {
          id: createEmetId('blk'),
          kind: 'point',
          label: '3',
          headline: 'Terceiro ponto',
          body: '',
        },
        {
          id: createEmetId('blk'),
          kind: 'application',
          label: 'Aplicação',
          headline: 'Conclusão e apelo prático',
          body: '',
        },
      ];
      break;
    case 'thematic':
      blocks = [
        {
          id: createEmetId('blk'),
          kind: 'cover',
          label: 'Capa',
          headline: baseTitle,
          body: baseScripture,
        },
        {
          id: createEmetId('blk'),
          kind: 'point',
          label: 'Pergunta',
          headline: 'Qual o desafio central?',
          body: '',
        },
        {
          id: createEmetId('blk'),
          kind: 'scripture',
          label: 'Fundamento',
          headline: 'O que a Palavra ensina',
          body: '',
        },
        {
          id: createEmetId('blk'),
          kind: 'quote',
          label: 'Ilustração',
          headline: 'Citação ou testemunho',
          body: '',
        },
        {
          id: createEmetId('blk'),
          kind: 'application',
          label: 'Prática',
          headline: 'Passos para esta semana',
          body: '',
        },
      ];
      break;
    case 'bible-study':
      blocks = [
        {
          id: createEmetId('blk'),
          kind: 'cover',
          label: 'Capa',
          headline: baseTitle,
          body: baseScripture,
        },
        {
          id: createEmetId('blk'),
          kind: 'point',
          label: 'Contexto',
          headline: 'Cenário histórico e literário',
          body: '',
        },
        {
          id: createEmetId('blk'),
          kind: 'scripture',
          label: 'Observação',
          headline: 'O que o texto diz',
          body: '',
          bibleRefLabel: baseScripture || undefined,
        },
        {
          id: createEmetId('blk'),
          kind: 'point',
          label: 'Interpretação',
          headline: 'O que o texto significa',
          body: '',
        },
        {
          id: createEmetId('blk'),
          kind: 'application',
          label: 'Aplicação',
          headline: 'Como vivemos isso hoje',
          body: '',
        },
      ];
      break;
    case 'blank':
    default:
      blocks = [
        {
          id: createEmetId('blk'),
          kind: 'cover',
          label: 'Capa',
          headline: baseTitle,
          body: baseScripture,
        },
        {
          id: createEmetId('blk'),
          kind: 'point',
          label: '1',
          headline: 'Introdução',
          body: '',
        },
      ];
      break;
  }

  return {
    id: createEmetId('sermon'),
    title: baseTitle,
    preacher: '',
    baseScripture,
    theme: '',
    tags: [],
    translation: options.translation,
    status: 'draft',
    seriesId: options.seriesId ?? null,
    dateIso: new Date().toISOString().slice(0, 10),
    durationMin: 35,
    blocks,
    createdAt: now,
    updatedAt: now,
    sentToLuminaAt: null,
  };
}

export function loadEmetStudioState(): EmetPcStudioState {
  if (typeof window === 'undefined') return emptyEmetStudioState();
  try {
    const raw = window.localStorage.getItem(STUDIO_STORAGE_KEY);
    if (!raw) return emptyEmetStudioState();
    const parsed = JSON.parse(raw) as Partial<EmetPcStudioState>;
    const sermons = Array.isArray(parsed.sermons) ? parsed.sermons : [];
    const series = Array.isArray(parsed.series) ? parsed.series : [];
    const schedule = Array.isArray(parsed.schedule) ? parsed.schedule : [];
    const highlights = Array.isArray(parsed.highlights) ? parsed.highlights : [];
    const notes = Array.isArray(parsed.notes) ? parsed.notes : [];
    const bookmarks = Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [];
    const readDevotionals = Array.isArray(parsed.readDevotionals)
      ? parsed.readDevotionals.filter((k): k is string => typeof k === 'string')
      : [];
    const activeSermonId =
      typeof parsed.activeSermonId === 'string' && sermons.some((s) => s.id === parsed.activeSermonId)
        ? parsed.activeSermonId
        : (sermons[0]?.id ?? null);
    return {
      sermons,
      series,
      schedule,
      highlights,
      notes,
      bookmarks,
      readDevotionals,
      activeSermonId,
    };
  } catch {
    return emptyEmetStudioState();
  }
}

export function saveEmetStudioState(
  state: EmetPcStudioState,
  options?: { notifyExternal?: boolean }
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(state));
    if (options?.notifyExternal) {
      window.dispatchEvent(new CustomEvent(EMET_PC_STUDIO_SYNC_EVENT));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function importLuminaOutlineToSermon(outline: EmetOutline): EmetPcSermon {
  const now = Date.now();
  const blocks: EmetPcBlock[] = outline.blocks.map((b, idx) => ({
    id: b.id || createEmetId(`blk-${idx}`),
    kind:
      b.kind === 'cover'
        ? 'cover'
        : b.kind === 'quote'
          ? 'quote'
          : b.kind === 'scripture'
            ? 'scripture'
            : 'point',
    label: b.label || `${idx + 1}`,
    headline: b.headline || outline.title,
    body: b.body || '',
    stageNotes: b.stageNotes || undefined,
    bibleRefLabel: b.bibleRef?.label,
  }));

  return {
    id: createEmetId('sermon'),
    title: outline.title,
    preacher: outline.preacher ?? '',
    baseScripture: outline.baseScripture ?? '',
    theme: '',
    tags: [],
    translation: EMET_TRANSLATIONS.some((t) => t.id === outline.translation)
      ? (outline.translation as EmetTranslationId)
      : 'ARA',
    status: 'draft',
    seriesId: null,
    dateIso: new Date().toISOString().slice(0, 10),
    durationMin: 35,
    blocks,
    createdAt: outline.createdAt || now,
    updatedAt: now,
    sentToLuminaAt: now,
  };
}

export function formatIsoDatePtBr(dateIso?: string): string {
  if (!dateIso) return '';
  const m = dateIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateIso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function duplicateEmetSermon(source: EmetPcSermon): EmetPcSermon {
  const now = Date.now();
  return {
    ...source,
    id: createEmetId('sermon'),
    title: `${source.title || 'Sem título'} (Cópia)`,
    status: 'draft',
    tags: [...source.tags],
    blocks: source.blocks.map((blk) => ({
      ...blk,
      id: createEmetId('blk'),
    })),
    createdAt: now,
    updatedAt: now,
    sentToLuminaAt: null,
  };
}

export function convertSermonToLuminaOutline(sermon: EmetPcSermon): EmetOutline {
  const luminaTranslation = mapEmetToLuminaTranslation(sermon.translation);
  const allRefsTextParts: string[] = [];
  if (sermon.baseScripture) allRefsTextParts.push(sermon.baseScripture);

  const blocks: EmetOutlineBlock[] = sermon.blocks.map((blk, idx) => {
    const luminaKind: EmetOutlineBlockKind =
      blk.kind === 'cover'
        ? 'cover'
        : blk.kind === 'quote'
          ? 'quote'
          : blk.kind === 'scripture'
            ? 'scripture'
            : 'point';

    const refSource = [blk.bibleRefLabel, blk.headline, blk.body].filter(Boolean).join(' ');
    allRefsTextParts.push(refSource);
    const blockRefs = extractBibleReferencesFromText(refSource, false);

    // Parity with Emet v57 LuminaOutlineMapper: use dayLabel as block label and prepend roster metadata to stageNotes
    const dayLabel = blk.dayLabel?.trim() || '';
    const rosterParts: string[] = [];
    if (blk.scheduledDateLabel?.trim()) rosterParts.push(blk.scheduledDateLabel.trim());
    if (blk.ministerName?.trim()) rosterParts.push(`Ministrante: ${blk.ministerName.trim()}`);
    const combinedStageNotes = [rosterParts.join(' · '), blk.stageNotes?.trim() || '']
      .filter(Boolean)
      .join('\n');

    return {
      id: blk.id || `blk-${idx}`,
      kind: luminaKind,
      label: dayLabel || blk.label || (luminaKind === 'cover' ? 'Capa' : `${idx + 1}`),
      headline: blk.headline || sermon.title,
      body: blk.body,
      stageNotes: combinedStageNotes || undefined,
      bibleRef: blockRefs[0],
    };
  });

  if (blocks.length === 0) {
    blocks.push({
      id: createEmetId('blk'),
      kind: 'cover',
      label: 'Capa',
      headline: sermon.title || 'Esboço Emet PC',
      body: sermon.baseScripture,
    });
  }

  const references = extractBibleReferencesFromText(allRefsTextParts.join('\n'), false);
  const safeFileSlug = (sermon.title || 'esboco')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

  return {
    id: `emet-pc-${sermon.id}`,
    title: sermon.title.trim() || 'Sem título',
    preacher: sermon.preacher.trim() || undefined,
    dateLabel: formatIsoDatePtBr(sermon.dateIso) || undefined,
    baseScripture: sermon.baseScripture.trim() || undefined,
    translation: luminaTranslation,
    fileName: `${safeFileSlug || 'esboco'}.emet-pc`,
    blocks,
    references,
    createdAt: sermon.createdAt,
    updatedAt: Date.now(),
  };
}

export function exportSermonToMarkdown(sermon: EmetPcSermon): string {
  const lines: string[] = [];
  lines.push(`# ${sermon.title || 'Sem título'}`);
  const meta: string[] = [];
  if (sermon.preacher) meta.push(`Pregador: ${sermon.preacher}`);
  if (sermon.baseScripture) meta.push(`Texto-base: ${sermon.baseScripture}`);
  if (sermon.dateIso) meta.push(`Data: ${formatIsoDatePtBr(sermon.dateIso)}`);
  meta.push(`Tradução: ${sermon.translation}`);
  lines.push(meta.join(' · '));
  lines.push('');

  const hasCampaignRoster =
    Boolean(sermon.isCampaignRosterMode) ||
    sermon.blocks.some(
      (b) =>
        Boolean(b.dayLabel?.trim()) ||
        Boolean(b.ministerName?.trim()) ||
        Boolean(b.scheduledDateLabel?.trim())
    );
  const nonCoverBlocks = sermon.blocks.filter((b) => b.kind !== 'cover');
  if (hasCampaignRoster && nonCoverBlocks.length > 0) {
    lines.push('*Escala da Campanha*');
    nonCoverBlocks.forEach((b, idx) => {
      const dayTag = b.dayLabel?.trim() || b.label?.trim() || `Dia ${idx + 1}`;
      const datePart = b.scheduledDateLabel?.trim() ? ` (${b.scheduledDateLabel.trim()})` : '';
      const ministerPart = b.ministerName?.trim() || 'A definir';
      const titlePart =
        b.headline?.trim() && b.headline.trim().toLowerCase() !== dayTag.toLowerCase()
          ? ` — ${b.headline.trim()}`
          : '';
      lines.push(`• *${dayTag}${datePart}:* ${ministerPart}${titlePart}`);
    });
    lines.push('');
  }

  for (const blk of sermon.blocks) {
    const kindMeta = BLOCK_KIND_META[blk.kind];
    if (blk.kind === 'cover') {
      if (blk.body) {
        lines.push(`> ${blk.body}`);
        lines.push('');
      }
      continue;
    }
    const dayTag = blk.dayLabel?.trim();
    const headingLabel = dayTag || blk.label;
    lines.push(`## ${headingLabel ? `${headingLabel} — ` : ''}${blk.headline || kindMeta.label}`);
    const rosterMeta = [
      blk.scheduledDateLabel?.trim() || '',
      blk.ministerName?.trim() ? `Ministrante: ${blk.ministerName.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    if (rosterMeta) {
      lines.push(`_${rosterMeta}_`);
    }
    if (blk.body) {
      lines.push('');
      lines.push(blk.kind === 'quote' || blk.kind === 'scripture' ? `> ${blk.body}` : blk.body);
    }
    if (blk.stageNotes?.trim()) {
      lines.push('');
      lines.push(`_Nota de púlpito: ${blk.stageNotes.trim()}_`);
    }
    lines.push('');
  }
  return lines.join('\n').trim() + '\n';
}

// ============================================================================
// Emet PC Standalone Backup Export / Import (JSON)
// ============================================================================

export interface EmetBackupPayload {
  format: 'emet-pc-backup';
  version: 1;
  exportedAt: string;
  state: EmetPcStudioState;
}

export function serializeEmetBackup(state: EmetPcStudioState): string {
  const payload: EmetBackupPayload = {
    format: 'emet-pc-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    state,
  };
  return JSON.stringify(payload, null, 2);
}

export function sanitizeEmetStudioState(raw: unknown): EmetPcStudioState {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<EmetPcStudioState>;
  const sermons = Array.isArray(s.sermons) ? s.sermons : [];
  const series = Array.isArray(s.series) ? s.series : [];
  const schedule = Array.isArray(s.schedule) ? s.schedule : [];
  const highlights = Array.isArray(s.highlights) ? s.highlights : [];
  const notes = Array.isArray(s.notes) ? s.notes : [];
  const bookmarks = Array.isArray(s.bookmarks) ? s.bookmarks : [];
  const readDevotionals = Array.isArray(s.readDevotionals)
    ? s.readDevotionals.filter((k): k is string => typeof k === 'string')
    : [];
  return {
    sermons,
    series,
    schedule,
    highlights,
    notes,
    bookmarks,
    readDevotionals,
    activeSermonId:
      typeof s.activeSermonId === 'string' && sermons.some((it) => it?.id === s.activeSermonId)
        ? s.activeSermonId
        : (sermons[0]?.id ?? null),
  };
}

export function parseEmetBackupJson(raw: string): EmetBackupPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<EmetBackupPayload>;
    if (parsed.format !== 'emet-pc-backup' || !parsed.state || typeof parsed.state !== 'object') {
      return null;
    }
    return {
      format: 'emet-pc-backup',
      version: 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      state: sanitizeEmetStudioState(parsed.state),
    };
  } catch {
    return null;
  }
}

export function mergeEmetStudioStates(
  current: EmetPcStudioState,
  incoming: EmetPcStudioState
): EmetPcStudioState {
  const mergeById = <T extends { id: string; updatedAt?: number }>(base: T[], extra: T[]): T[] => {
    const map = new Map<string, T>();
    for (const item of base) map.set(item.id, item);
    for (const item of extra) {
      const prev = map.get(item.id);
      if (!prev || (item.updatedAt ?? 0) >= (prev.updatedAt ?? 0)) {
        map.set(item.id, item);
      }
    }
    return Array.from(map.values());
  };

  const mergeByKey = <T extends { key: string; updatedAt?: number; createdAt?: number }>(
    base: T[],
    extra: T[]
  ): T[] => {
    const map = new Map<string, T>();
    for (const item of base) map.set(item.key, item);
    for (const item of extra) {
      const prev = map.get(item.key);
      const tNext = item.updatedAt ?? item.createdAt ?? 0;
      const tPrev = prev?.updatedAt ?? prev?.createdAt ?? 0;
      if (!prev || tNext >= tPrev) {
        map.set(item.key, item);
      }
    }
    return Array.from(map.values());
  };

  const sermons = mergeById(current.sermons, incoming.sermons);
  const readSet = new Set([...current.readDevotionals, ...incoming.readDevotionals]);

  return {
    sermons,
    series: mergeById(current.series, incoming.series),
    schedule: mergeById(current.schedule, incoming.schedule),
    highlights: mergeByKey(current.highlights, incoming.highlights),
    notes: mergeByKey(current.notes, incoming.notes),
    bookmarks: mergeByKey(current.bookmarks, incoming.bookmarks),
    readDevotionals: Array.from(readSet),
    activeSermonId: current.activeSermonId ?? sermons[0]?.id ?? null,
  };
}
