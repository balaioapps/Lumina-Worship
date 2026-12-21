import type { SlideAlignment, Song, SongSlide } from '../types/worship';

const PORTUGUESE_STOPWORDS = new Set([
  'o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas',
  'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas',
  'por', 'pelo', 'pela', 'pelos', 'pelas', 'para', 'pra', 'pro',
  'com', 'sem', 'sob', 'sobre', 'entre', 'até', 'ate', 'após', 'apos',
  'e', 'ou', 'mas', 'nem', 'que', 'se', 'ao', 'aos', 'à', 'às',
  'eu', 'tu', 'ele', 'ela', 'nós', 'nos', 'vós', 'eles', 'elas',
  'me', 'te', 'lhe', 'lhes', 'meu', 'minha', 'meus', 'minhas',
  'teu', 'tua', 'teus', 'tuas', 'seu', 'sua', 'seus', 'suas',
  'este', 'esta', 'esse', 'essa', 'aquele', 'aquela', 'isto', 'isso',
  'não', 'nao', 'sim', 'já', 'ja', 'mais', 'muito', 'tão', 'tao',
  'é', 'são', 'era', 'foi', 'ser', 'está', 'esta', 'estão', 'estao',
  'há', 'ha', 'tem', 'têm', 'quem', 'qual', 'onde', 'como', 'quando',
  'tudo', 'todo', 'toda', 'todos', 'todas', 'só', 'so', 'bem', 'mal',
  'aqui', 'ali', 'lá', 'la', 'oh', 'ô', 'ó', 'ah', 'além',
]);

const WORSHIP_PRIORITY_WORDS = new Set([
  'jesus', 'cristo', 'deus', 'senhor', 'santo', 'glória', 'gloria', 'rei',
  'cordeiro', 'espírito', 'espirito', 'pai', 'amor', 'graça', 'graca',
  'mesa', 'entrou', 'partir', 'observa', 'esperamos', 'reconhecemos',
  'corações', 'coracoes', 'coração', 'coracao', 'adoração', 'adoracao',
  'louvor', 'aleluia', 'hosana', 'fogo', 'presença', 'presenca', 'poder',
  'luz', 'vida', 'cruz', 'sangue', 'eterno', 'eterna', 'fiel', 'digno',
  'maravilhoso', 'venceu', 'vive', 'reina', 'salvação', 'salvacao',
  'misericórdia', 'misericordia', 'casa', 'altar', 'céus', 'ceus', 'trono',
  'voz', 'olhos', 'pão', 'pao', 'esperança', 'esperanca', 'paz', 'alegria',
]);

export interface KineticSlideLayout {
  tokens: string[];
  emphasisIndex: number; // -1 if none
  prefix: string;
  emphasisWord: string;
  suffix: string;
  resolvedAlignment: 'center' | 'left';
}

function normalizeWord(token: string): string {
  return token
    .toLowerCase()
    .replace(/^[.,;:!?¿¡"'«»()[\]*]+|[.,;:!?¿¡"'«»()[\]*]+$/g, '');
}

/**
 * Strips inline *asterisk* markers and returns clean tokens plus optional marked index.
 */
export function extractTokensAndMarkup(rawText: string): {
  tokens: string[];
  markupIndex: number | undefined;
} {
  const rawTokens = rawText
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

  let markupIndex: number | undefined;
  const tokens = rawTokens.map((tok, idx) => {
    const match = tok.match(/^\*([^*]+)\*([.,;:!?]*)$/);
    if (match) {
      if (markupIndex === undefined) {
        markupIndex = idx;
      }
      return `${match[1]}${match[2]}`;
    }
    return tok.replace(/\*/g, '');
  });

  return { tokens, markupIndex };
}

/**
 * Deterministic Portuguese editorial emphasis picker.
 * Selects the strongest emotional/semantic word in a lyric line so every slide
 * automatically mirrors the kinetic editorial style shown in the reference video.
 */
export function detectAutoEmphasisIndex(tokens: string[]): number {
  if (tokens.length === 0) return -1;
  if (tokens.length === 1) return 0;

  let bestIndex = -1;
  let bestScore = -Infinity;

  tokens.forEach((tok, idx) => {
    const clean = normalizeWord(tok);
    if (!clean) return;

    let score = 0;

    if (PORTUGUESE_STOPWORDS.has(clean)) {
      score -= 10;
    } else {
      score += Math.min(clean.length, 12) * 1.15;
    }

    if (WORSHIP_PRIORITY_WORDS.has(clean)) {
      score += 8;
    }

    // Slight preference for middle or final word (editorial balance like "ELE entrou EM CASA" / "ELE ESTÁ NA mesa")
    if (tokens.length >= 3 && idx > 0 && idx < tokens.length - 1) {
      score += 1.6;
    } else if (idx === tokens.length - 1) {
      score += 2.2;
    }

    if (score > bestScore) {
      bestScore = score;
      bestIndex = idx;
    }
  });

  return bestIndex >= 0 ? bestIndex : tokens.length - 1;
}

export function resolveSlideAlignment(alignment: SlideAlignment | undefined, slideIndex: number): 'center' | 'left' {
  if (alignment === 'center' || alignment === 'left') {
    return alignment;
  }
  return slideIndex % 2 === 0 ? 'center' : 'left';
}

export function parseKineticSlide(slide: SongSlide, slideIndex: number): KineticSlideLayout {
  const { tokens, markupIndex } = extractTokensAndMarkup(slide.text);

  let emphasisIndex: number;
  if (typeof slide.emphasisIndex === 'number') {
    emphasisIndex = slide.emphasisIndex >= tokens.length ? -1 : slide.emphasisIndex;
  } else if (markupIndex !== undefined) {
    emphasisIndex = markupIndex;
  } else {
    emphasisIndex = detectAutoEmphasisIndex(tokens);
  }

  const resolvedAlignment = resolveSlideAlignment(slide.alignment, slideIndex);

  if (emphasisIndex < 0 || tokens.length === 0) {
    return {
      tokens,
      emphasisIndex: -1,
      prefix: tokens.join(' '),
      emphasisWord: '',
      suffix: '',
      resolvedAlignment,
    };
  }

  const prefix = tokens.slice(0, emphasisIndex).join(' ');
  const rawEmphasis = tokens[emphasisIndex];
  const suffix = tokens.slice(emphasisIndex + 1).join(' ');

  // Keep italic emphasis lowercase unless it's a proper noun/deity like Deus, Jesus, Cristo, Senhor
  const cleanLower = normalizeWord(rawEmphasis);
  const keepCap = new Set(['deus', 'jesus', 'cristo', 'senhor', 'espírito', 'espirito', 'pai', 'rei', 'cordeiro']);
  const emphasisWord = keepCap.has(cleanLower)
    ? rawEmphasis.charAt(0).toUpperCase() + rawEmphasis.slice(1).toLowerCase()
    : rawEmphasis.toLowerCase();

  return {
    tokens,
    emphasisIndex,
    prefix,
    emphasisWord,
    suffix,
    resolvedAlignment,
  };
}

const KEEP_CAP_WORDS = new Set([
  'deus',
  'jesus',
  'cristo',
  'senhor',
  'espírito',
  'espirito',
  'pai',
  'rei',
  'cordeiro',
]);

function formatEmphasisWord(rawEmphasis: string): string {
  const cleanLower = normalizeWord(rawEmphasis);
  return KEEP_CAP_WORDS.has(cleanLower)
    ? rawEmphasis.charAt(0).toUpperCase() + rawEmphasis.slice(1).toLowerCase()
    : rawEmphasis.toLowerCase();
}

/**
 * Parses multi-line song slides preserving each line break and selecting
 * exactly 1 emphasis word per non-empty line (2–4 highlights total on 2–4 line slides).
 * Honors inline *asterisk* markup on each individual line.
 */
export function parseKineticMultiLineSlide(
  slide: SongSlide,
  slideIndex: number
): KineticSlideLayout[] {
  const resolvedAlignment = resolveSlideAlignment(slide.alignment, slideIndex);
  const rawLines = slide.text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (rawLines.length === 0) return [];

  return rawLines.map((lineText) => {
    const { tokens, markupIndex } = extractTokensAndMarkup(lineText);
    if (tokens.length === 0) {
      return {
        tokens: [],
        emphasisIndex: -1,
        prefix: '',
        emphasisWord: '',
        suffix: '',
        resolvedAlignment,
      };
    }

    let emphasisIndex: number;
    if (slide.emphasisIndex === -1) {
      emphasisIndex = -1;
    } else if (markupIndex !== undefined) {
      emphasisIndex = markupIndex;
    } else {
      emphasisIndex = detectAutoEmphasisIndex(tokens);
    }

    if (emphasisIndex < 0 || emphasisIndex >= tokens.length) {
      return {
        tokens,
        emphasisIndex: -1,
        prefix: tokens.join(' '),
        emphasisWord: '',
        suffix: '',
        resolvedAlignment,
      };
    }

    return {
      tokens,
      emphasisIndex,
      prefix: tokens.slice(0, emphasisIndex).join(' '),
      emphasisWord: formatEmphasisWord(tokens[emphasisIndex]),
      suffix: tokens.slice(emphasisIndex + 1).join(' '),
      resolvedAlignment,
    };
  });
}

export interface FreeEditorialSlot {
  id: string;
  label: string;
  align: 'left' | 'center' | 'right';
  /** Percentage positioning inside the 16:9 canvas with safe broadcast margins */
  positionStyle: {
    top?: string;
    bottom?: string;
    left?: string;
    right?: string;
    transform?: string;
  };
  maxWidthCqw: number;
  scaleFactor: number;
}

/**
 * 10 curated spatial zones spanning center, corners, middle flanks,
 * upper/lower thirds, and asymmetric off-center quadrants for Editorial Pulsante Livre.
 * Ordered so consecutive slides always travel across contrasting screen regions.
 */
const FREE_EDITORIAL_SLOTS: FreeEditorialSlot[] = [
  {
    id: 'center',
    label: 'Centro',
    align: 'center',
    positionStyle: { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' },
    maxWidthCqw: 84,
    scaleFactor: 1.0,
  },
  {
    id: 'top-left',
    label: 'Topo Esq.',
    align: 'left',
    positionStyle: { top: '10%', left: '7.5%' },
    maxWidthCqw: 64,
    scaleFactor: 0.9,
  },
  {
    id: 'mid-right',
    label: 'Meio Dir.',
    align: 'right',
    positionStyle: { top: '50%', right: '7.5%', transform: 'translateY(-50%)' },
    maxWidthCqw: 64,
    scaleFactor: 0.92,
  },
  {
    id: 'bottom-left',
    label: 'Inf. Esq.',
    align: 'left',
    positionStyle: { bottom: '11%', left: '7.5%' },
    maxWidthCqw: 64,
    scaleFactor: 0.9,
  },
  {
    id: 'upper-center',
    label: 'Terço Sup.',
    align: 'center',
    positionStyle: { top: '13%', left: '50%', transform: 'translateX(-50%)' },
    maxWidthCqw: 78,
    scaleFactor: 0.94,
  },
  {
    id: 'quad-lower-right',
    label: 'Quadrante Inf. Dir.',
    align: 'right',
    positionStyle: { bottom: '20%', right: '15%' },
    maxWidthCqw: 62,
    scaleFactor: 0.9,
  },
  {
    id: 'mid-left',
    label: 'Meio Esq.',
    align: 'left',
    positionStyle: { top: '50%', left: '7.5%', transform: 'translateY(-50%)' },
    maxWidthCqw: 64,
    scaleFactor: 0.92,
  },
  {
    id: 'top-right',
    label: 'Topo Dir.',
    align: 'right',
    positionStyle: { top: '10%', right: '7.5%' },
    maxWidthCqw: 64,
    scaleFactor: 0.9,
  },
  {
    id: 'quad-upper-left',
    label: 'Quadrante Sup. Esq.',
    align: 'left',
    positionStyle: { top: '22%', left: '16%' },
    maxWidthCqw: 62,
    scaleFactor: 0.9,
  },
  {
    id: 'lower-center',
    label: 'Terço Inf.',
    align: 'center',
    positionStyle: { bottom: '12%', left: '50%', transform: 'translateX(-50%)' },
    maxWidthCqw: 78,
    scaleFactor: 0.94,
  },
  {
    id: 'bottom-right',
    label: 'Inf. Dir.',
    align: 'right',
    positionStyle: { bottom: '11%', right: '7.5%' },
    maxWidthCqw: 64,
    scaleFactor: 0.9,
  },
];

export function getFreeEditorialSlot(slideIndex: number, songId?: string): FreeEditorialSlot {
  let offset = 0;
  if (songId) {
    for (let i = 0; i < songId.length; i++) {
      offset = (offset * 31 + songId.charCodeAt(i)) % FREE_EDITORIAL_SLOTS.length;
    }
  }
  const idx = ((slideIndex + offset) % FREE_EDITORIAL_SLOTS.length + FREE_EDITORIAL_SLOTS.length) % FREE_EDITORIAL_SLOTS.length;
  return FREE_EDITORIAL_SLOTS[idx];
}

const CHORD_TOKEN_REGEX =
  /^[A-G](#|b)?(m|maj|min|dim|aug|sus|add|M)?\d*(?:M|\+|º|°)?(?:\((?:b|#|\+|add|sus|maj|min|dim|aug)?\d+(?:\/(?:b|#|\+)?\d+)*\))*(?:\/[A-G](?:#|b)?)?$/;

const INLINE_CHORD_TAG_REGEX =
  /\[([A-G](?:#|b)?(?:m|maj|min|dim|aug|sus|add|M)?\d*(?:M|\+|º|°)?(?:\([^)]+\))*(?:\/[A-G](?:#|b)?)?)\]/g;

/**
 * Returns true if a line looks purely like guitar chords (e.g. from Cifra Club).
 */
export function isChordLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (/^\[?(tom|key|tonalidade|capo|capotraste|bpm|tempo|andamento|afinação|tab)/i.test(trimmed)) {
    return false;
  }

  // Strip harmless inline section prefixes like "[Intro]" or repeat hints like "(2x)"
  const stripped = trimmed
    .replace(/^\[?\s*(intro|introdução|introducao|solo|riff|interlúdio|interludio)\s*\d*\s*\]?:?\s*/i, '')
    .replace(/\(?\b\d+x\b\)?|\(?x\d+\)?/gi, ' ')
    .replace(/\|\|:|:\|\||[|:%—–]/g, ' ')
    .trim();

  if (!stripped) return false;

  const parts = stripped.split(/[\s,]+/).filter(Boolean);
  if (parts.length === 0) return false;

  let chordCount = 0;
  for (const part of parts) {
    const cleaned = part.replace(/^[([{"']+|[)\]}"',.;:]+$/g, '');
    if (!cleaned) continue;
    if (CHORD_TOKEN_REGEX.test(cleaned)) {
      chordCount++;
    }
  }

  return chordCount > 0 && chordCount / parts.length >= 0.65;
}

const SECTION_HEADER_REGEX =
  /^\[?\s*(verso|estrofe|refrão|refrao|coro|pré-refrão|pre-refrao|ponte|bridge|chorus|verse|intro|introdução|introducao|final|outro|declaração|declaracao|espontâneo|espontaneo|interlúdio|interludio|tag|parte|primeira parte|segunda parte|terceira parte|pré-coro|pre-coro|solo)\s*[\dA-Za-z]*\s*\]?:?$/i;

export function extractMusicMetadataFromRaw(rawText: string): {
  musicalKey?: string;
  bpm?: number;
} {
  let musicalKey: string | undefined;
  let bpm: number | undefined;

  const keyMatch = rawText.match(
    /(?:^|\n)\s*(?:tom|key|tonalidade)\s*[:=-]\s*([A-Ga-g](?:#|b)?(?:m|maj7|m7|dim|sus\d?)?)/i
  );
  if (keyMatch?.[1]) {
    const rawKey = keyMatch[1].trim();
    musicalKey = rawKey.charAt(0).toUpperCase() + rawKey.slice(1);
  }

  const bpmMatch =
    rawText.match(/(?:^|\n)\s*(?:bpm|andamento|tempo)\s*[:=-]\s*(\d{2,3})\b/i) ??
    rawText.match(/\b(\d{2,3})\s*bpm\b/i);
  if (bpmMatch?.[1]) {
    const parsedBpm = Number(bpmMatch[1]);
    if (parsedBpm >= 35 && parsedBpm <= 240) {
      bpm = parsedBpm;
    }
  }

  return { musicalKey, bpm };
}

function leadingSpaceCount(str: string): number {
  const m = str.match(/^[ ]*/);
  return m ? m[0].length : 0;
}

function normalizeAlignedPair(rawChordLine: string | undefined, rawLyricLine: string): {
  chords: string;
  lyric: string;
  cleanText: string;
} {
  const lyricExpanded = rawLyricLine.replace(/\t/g, '    ').replace(/\s+$/, '');
  const cleanText = lyricExpanded.trim();
  if (!rawChordLine || !rawChordLine.trim()) {
    return { chords: '', lyric: cleanText, cleanText };
  }
  const chordExpanded = rawChordLine.replace(/\t/g, '    ').replace(/\s+$/, '');
  const chordLead = leadingSpaceCount(chordExpanded);
  const lyricLead = leadingSpaceCount(lyricExpanded);
  const commonLead = Math.min(chordLead, lyricLead);
  return {
    chords: chordExpanded.slice(commonLead),
    lyric: lyricExpanded.slice(commonLead),
    cleanText,
  };
}

/**
 * Converts inline ChordPro brackets like "[G]Ele entrou em [D/F#]casa" into
 * an exact column-aligned chord line above the lyric line.
 */
function extractInlineChordProToAligned(rawLine: string): {
  chords: string;
  lyric: string;
  found: boolean;
} {
  let found = false;
  let lyric = '';
  let chords = '';
  let lastIndex = 0;

  INLINE_CHORD_TAG_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = INLINE_CHORD_TAG_REGEX.exec(rawLine)) !== null) {
    found = true;
    lyric += rawLine.slice(lastIndex, match.index);
    const token = match[1].trim();
    const targetCol = lyric.length;
    if (chords.length < targetCol) {
      chords += ' '.repeat(targetCol - chords.length);
    } else if (chords.length > 0 && !chords.endsWith(' ')) {
      chords += ' ';
    }
    chords += token;
    lastIndex = match.index + match[0].length;
  }
  lyric += rawLine.slice(lastIndex);
  return { chords: chords.replace(/\s+$/, ''), lyric: lyric.replace(/\s+$/, ''), found };
}

/**
 * Splits a long lyric line and slices its aligned chord line at the exact same
 * character offset without ever cutting a chord token in half.
 */
function splitLongAlignedLine(
  alignedLyric: string,
  alignedChords: string | undefined,
  maxWords = 8
): Array<{ text: string; alignedLyric: string; alignedChords: string }> {
  const clean = alignedLyric.trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) {
    return [
      {
        text: clean,
        alignedLyric,
        alignedChords: alignedChords ?? '',
      },
    ];
  }

  // Find character split index inside alignedLyric
  const mid = Math.floor(alignedLyric.length / 2);
  let splitIdx = -1;
  let bestDist = Infinity;

  for (let i = 0; i < alignedLyric.length; i++) {
    const ch = alignedLyric[i];
    if (ch === ',' || ch === ';' || ch === '!' || ch === '?') {
      const dist = Math.abs(i - mid);
      if (dist < bestDist && i > 6 && i < alignedLyric.length - 6) {
        bestDist = dist;
        splitIdx = i + 1;
      }
    }
  }

  if (splitIdx < 0) {
    // Split on word boundary near half the words
    const halfWords = Math.ceil(words.length / 2);
    let seenWords = 0;
    let inWord = false;
    for (let i = 0; i < alignedLyric.length; i++) {
      const isSpace = /\s/.test(alignedLyric[i]);
      if (!isSpace && !inWord) {
        inWord = true;
      } else if (isSpace && inWord) {
        inWord = false;
        seenWords++;
        if (seenWords === halfWords) {
          splitIdx = i;
          break;
        }
      }
    }
  }

  if (splitIdx <= 0 || splitIdx >= alignedLyric.length) {
    return [
      {
        text: clean,
        alignedLyric,
        alignedChords: alignedChords ?? '',
      },
    ];
  }

  const leftLyricRaw = alignedLyric.slice(0, splitIdx);
  const rightLyricRaw = alignedLyric.slice(splitIdx);
  const rightSpaceSkip = leadingSpaceCount(rightLyricRaw);
  const rightStartCol = splitIdx + rightSpaceSkip;

  let leftChords = '';
  let rightChords = '';

  if (alignedChords && alignedChords.trim()) {
    // Adjust chord cut point so we never bisect a chord token
    let chordCut = rightStartCol;
    if (chordCut > 0 && chordCut < alignedChords.length && alignedChords[chordCut] !== ' ' && alignedChords[chordCut - 1] !== ' ') {
      // Snap back to start of the chord token so the entire chord moves cleanly to segment 2
      while (chordCut > 0 && alignedChords[chordCut - 1] !== ' ') {
        chordCut--;
      }
    }
    leftChords = alignedChords.slice(0, chordCut).replace(/\s+$/, '');
    const rightSlice = alignedChords.slice(chordCut);
    const shiftBack = Math.max(0, rightStartCol - chordCut);
    // Preserve exact column offset relative to rightLyricRaw.trimStart()
    rightChords =
      shiftBack > 0
        ? rightSlice.replace(/\s+$/, '')
        : rightSlice.replace(/\s+$/, '');
  }

  const pair1 = normalizeAlignedPair(leftChords, leftLyricRaw);
  const pair2 = normalizeAlignedPair(rightChords, rightLyricRaw.slice(rightSpaceSkip));

  const out: Array<{ text: string; alignedLyric: string; alignedChords: string }> = [];
  if (pair1.cleanText) {
    out.push({ text: pair1.cleanText, alignedLyric: pair1.lyric, alignedChords: pair1.chords });
  }
  if (pair2.cleanText) {
    out.push({ text: pair2.cleanText, alignedLyric: pair2.lyric, alignedChords: pair2.chords });
  }
  return out.length > 0
    ? out
    : [{ text: clean, alignedLyric, alignedChords: alignedChords ?? '' }];
}

export type SongSlideDensity = 'short' | 'grouped' | 'full';

const GROUPED_MAX_CHARS = 140;
const FULL_MAX_LINES = 4;
const FULL_MAX_CHARS = 280;

interface AtomicLyricLine {
  text: string;
  alignedLyric?: string;
  alignedChords?: string;
  section?: string;
  chords?: string;
  stanzaBreakBefore?: boolean;
}

function isRealSectionLabel(section?: string): boolean {
  const s = (section ?? '').trim();
  if (!s) return false;
  return !/^(slide|parte|bloco|trecho|linha)\s*\d*$/i.test(s);
}

function normalizeSectionKey(section?: string): string {
  if (!isRealSectionLabel(section)) return '';
  return (section ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function makeGroupedSlide(bucket: AtomicLyricLine[], counter: number): SongSlide {
  const combinedText = bucket.map((l) => l.text).join('\n');
  const combinedChords = bucket
    .map((l) => (l.alignedChords ?? l.chords ?? '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('  ');
  const hasAnyAlignedChords = bucket.some((l) => Boolean((l.alignedChords ?? l.chords)?.trim()));
  const chordLines = hasAnyAlignedChords
    ? bucket.map((l) => ({
        chords: l.alignedChords ?? l.chords ?? '',
        lyric: l.alignedLyric ?? l.text,
      }))
    : undefined;
  const meaningfulSection = bucket.find((l) => isRealSectionLabel(l.section))?.section;
  return {
    id: `sl-${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 6)}`,
    text: combinedText,
    section: meaningfulSection ?? bucket[0].section,
    chords: combinedChords || undefined,
    chordLines,
    alignment: 'auto',
  };
}

/**
 * Splits atomic lines into stanza runs (respecting blank lines and real section header changes).
 */
function splitIntoStanzas(lines: AtomicLyricLine[]): AtomicLyricLine[][] {
  const stanzas: AtomicLyricLine[][] = [];
  let current: AtomicLyricLine[] = [];

  for (const line of lines) {
    if (!line.text.trim()) continue;
    if (current.length > 0) {
      const prevSectionKey = normalizeSectionKey(current[0].section);
      const nextSectionKey = normalizeSectionKey(line.section);
      const realSectionChange =
        Boolean(prevSectionKey) && Boolean(nextSectionKey) && prevSectionKey !== nextSectionKey;
      if (line.stanzaBreakBefore || realSectionChange) {
        stanzas.push(current);
        current = [];
      }
    }
    current.push(line);
  }
  if (current.length > 0) {
    stanzas.push(current);
  }
  return stanzas;
}

/**
 * Groups consecutive atomic lyric lines into balanced multi-line slides with genuinely
 * distinct results across modes:
 * - 'grouped' (2–3 linhas): balanced 2-line slides (3 lines only to avoid a 1-line orphan at
 *   the end of a stanza: 3 -> [3], 4 -> [2,2], 5 -> [2,3], 6 -> [2,2,2], 8 -> [2,2,2,2]).
 * - 'full' (Bloco 4): larger 4-line blocks (5 lines if avoiding a 1-line stanza orphan),
 *   combining tiny fragments into full blocks to minimize slide count.
 */
function buildGroupedSlides(
  lines: AtomicLyricLine[],
  mode: 'grouped' | 'full' = 'grouped'
): SongSlide[] {
  const cleanLines = lines.filter((l) => l.text.trim().length > 0);
  if (cleanLines.length === 0) return [];

  const slides: SongSlide[] = [];
  let counter = 0;

  if (mode === 'grouped') {
    const stanzas = splitIntoStanzas(cleanLines);
    for (const stanza of stanzas) {
      let idx = 0;
      while (idx < stanza.length) {
        const remaining = stanza.length - idx;
        let take = remaining === 3 ? 3 : Math.min(2, remaining);

        if (take === 3) {
          const threeChars =
            stanza[idx].text.length + stanza[idx + 1].text.length + stanza[idx + 2].text.length;
          if (threeChars > GROUPED_MAX_CHARS) {
            take = 2;
          }
        }

        const bucket = stanza.slice(idx, idx + take);
        counter++;
        slides.push(makeGroupedSlide(bucket, counter));
        idx += take;
      }
    }
    return slides;
  }

  const rawStanzas = splitIntoStanzas(cleanLines);
  const mergedRuns: AtomicLyricLine[][] = [];
  for (const st of rawStanzas) {
    const prev = mergedRuns[mergedRuns.length - 1];
    if (prev) {
      const prevKey = normalizeSectionKey(prev[0].section);
      const nextKey = normalizeSectionKey(st[0].section);
      const sameOrGenericSection = !prevKey || !nextKey || prevKey === nextKey;
      const combinedChars = [...prev, ...st].reduce((acc, item) => acc + item.text.length, 0);
      if (
        sameOrGenericSection &&
        prev.length + st.length <= FULL_MAX_LINES &&
        combinedChars <= FULL_MAX_CHARS
      ) {
        prev.push(...st);
        continue;
      }
    }
    mergedRuns.push([...st]);
  }

  for (const run of mergedRuns) {
    let idx = 0;
    while (idx < run.length) {
      const remaining = run.length - idx;
      let take = Math.min(FULL_MAX_LINES, remaining);
      if (remaining === 5) {
        const fiveChars = run.slice(idx, idx + 5).reduce((acc, l) => acc + l.text.length, 0);
        if (fiveChars <= FULL_MAX_CHARS) {
          take = 5;
        }
      }
      while (take > 2) {
        const chars = run.slice(idx, idx + take).reduce((acc, l) => acc + l.text.length, 0);
        if (chars <= FULL_MAX_CHARS) break;
        take--;
      }
      const bucket = run.slice(idx, idx + take);
      counter++;
      slides.push(makeGroupedSlide(bucket, counter));
      idx += take;
    }
  }

  return slides;
}

/**
 * Serializes existing song slides into canonical raw text (preserving section headers,
 * column-aligned chords, and stanza breaks) so switching densities stays lossless and reversible.
 */
export function serializeSlidesToCanonicalLyrics(slides: SongSlide[]): string {
  const parts: string[] = [];
  let lastSection = '';
  for (const sl of slides) {
    const cleanText = sl.text.replace(/\r\n/g, '\n').trim();
    if (!cleanText) continue;
    const sec = (sl.section ?? '').trim();
    if (sec && isRealSectionLabel(sec) && sec.toLowerCase() !== lastSection.toLowerCase()) {
      if (parts.length > 0) parts.push('');
      parts.push(`[${sec}]`);
      lastSection = sec;
    }
    if (sl.chordLines && sl.chordLines.length > 0) {
      for (const pair of sl.chordLines) {
        if (pair.chords.trim()) {
          parts.push(pair.chords);
        }
        parts.push(pair.lyric);
      }
    } else {
      if (sl.chords?.trim()) {
        parts.push(sl.chords);
      }
      parts.push(cleanText);
    }
  }
  return parts.join('\n');
}

/**
 * Returns clean lyric-only text (with sections, ZERO chord lines) for the Operator UI editor.
 */
export function stripChordsFromRawLyrics(rawText: string): string {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (out.length > 0 && out[out.length - 1] !== '') out.push('');
      continue;
    }
    if (/^(tom:|key:|tonalidade:|bpm:|tempo:|andamento:|capotraste|cifra club|composição:|composicao:)/i.test(trimmed)) {
      continue;
    }
    if (isChordLine(rawLine)) continue;
    const cleaned = trimmed.replace(INLINE_CHORD_TAG_REGEX, '').replace(/\s+/g, ' ').trim();
    if (cleaned) out.push(cleaned);
  }
  return out.join('\n').trim();
}

/**
 * Re-attaches hidden aligned chords from an original canonical source onto operator-edited clean lyrics,
 * matching each edited lyric line cleanly so operators can fix typos without ever seeing or losing chords.
 */
export function mergeEditedLyricsWithHiddenChords(
  editedCleanLyrics: string,
  originalCanonicalWithChords?: string
): string {
  if (!originalCanonicalWithChords || !originalCanonicalWithChords.trim()) {
    return editedCleanLyrics;
  }

  // Extract ordered (chordLine, lyricLine) pairs from original canonical text
  const origLines = originalCanonicalWithChords.replace(/\r\n/g, '\n').split('\n');
  const origPairs: Array<{ norm: string; chords: string }> = [];
  let pendingChord: string | undefined;

  const normKey = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  for (const line of origLines) {
    const trimmed = line.trim();
    if (!trimmed) {
      pendingChord = undefined;
      continue;
    }
    if (SECTION_HEADER_REGEX.test(trimmed)) {
      pendingChord = undefined;
      continue;
    }
    if (isChordLine(line)) {
      pendingChord = line.replace(/\t/g, '    ').replace(/\s+$/, '');
      continue;
    }
    if (pendingChord) {
      origPairs.push({ norm: normKey(trimmed), chords: pendingChord });
      pendingChord = undefined;
    } else {
      origPairs.push({ norm: normKey(trimmed), chords: '' });
    }
  }

  if (!origPairs.some((p) => Boolean(p.chords.trim()))) {
    return editedCleanLyrics;
  }

  const used = new Set<number>();
  const editedLines = editedCleanLyrics.replace(/\r\n/g, '\n').split('\n');
  const merged: string[] = [];
  let lyricCursor = 0;

  for (const rawLine of editedLines) {
    const trimmed = rawLine.trim();
    if (!trimmed || SECTION_HEADER_REGEX.test(trimmed) || isChordLine(rawLine)) {
      merged.push(rawLine);
      continue;
    }

    const targetNorm = normKey(trimmed);
    let matchedIdx = -1;

    // 1. Exact or high-overlap match near current cursor first
    for (let i = 0; i < origPairs.length; i++) {
      if (used.has(i) || !origPairs[i].chords.trim()) continue;
      if (origPairs[i].norm === targetNorm) {
        matchedIdx = i;
        break;
      }
    }

    // 2. Fallback: same positional lyric line if minor typo fix (>= 50% word overlap)
    if (matchedIdx < 0 && lyricCursor < origPairs.length && !used.has(lyricCursor) && origPairs[lyricCursor].chords.trim()) {
      const targetWords = targetNorm.split(' ').filter((w) => w.length > 2);
      const origWords = new Set(origPairs[lyricCursor].norm.split(' '));
      const overlap = targetWords.filter((w) => origWords.has(w)).length;
      if (targetWords.length === 0 || overlap / targetWords.length >= 0.45) {
        matchedIdx = lyricCursor;
      }
    }

    if (matchedIdx >= 0) {
      used.add(matchedIdx);
      merged.push(origPairs[matchedIdx].chords);
    }
    merged.push(trimmed);
    lyricCursor++;
  }

  return merged.join('\n');
}

/**
 * Detects whether an existing song is currently organized with shorter (1-phrase),
 * grouped (2-3 phrases), or full (4 phrases / stanza) slides.
 * Honors an explicitly saved slideDensity whenever present.
 */
export function inferSongSlideDensity(
  slides: SongSlide[],
  explicitDensity?: SongSlideDensity
): SongSlideDensity {
  if (explicitDensity === 'short' || explicitDensity === 'grouped' || explicitDensity === 'full') {
    return explicitDensity;
  }
  if (slides.length === 0) return 'short';
  const lineCounts = slides.map(
    (s) => s.text.split('\n').map((l) => l.trim()).filter(Boolean).length
  );
  const avgLines = lineCounts.reduce((a, b) => a + b, 0) / slides.length;
  const maxLines = Math.max(...lineCounts, 1);
  if (avgLines >= 3.25 || (maxLines >= 4 && avgLines >= 2.9)) return 'full';
  if (avgLines >= 1.35) return 'grouped';
  return 'short';
}

/**
 * Reorganizes an existing song's slides between:
 * - 'short': 1 crisp phrase per slide (splits lines with 7+ words, slicing aligned chords cleanly)
 * - 'grouped': balanced 2-3 phrases per slide respecting real section headers
 * - 'full': larger 4-line blocks (fewest slides possible)
 * Uses canonical sourceLyrics when available for 100% lossless round-tripping.
 */
export function regroupSongSlides(
  slides: SongSlide[],
  density: SongSlideDensity,
  sourceLyrics?: string
): SongSlide[] {
  if (sourceLyrics && sourceLyrics.trim()) {
    const rebuilt = parseRawLyricsToSlides(sourceLyrics, {
      stripChords: true,
      splitLongLines: density === 'short',
      density,
    });
    if (rebuilt.length > 0) {
      return rebuilt;
    }
  }

  const atomic: AtomicLyricLine[] = [];
  let prevSectionKey = '';

  for (const slide of slides) {
    const currentSectionKey = normalizeSectionKey(slide.section);
    const sectionChanged =
      Boolean(prevSectionKey) && Boolean(currentSectionKey) && currentSectionKey !== prevSectionKey;
    if (currentSectionKey) {
      prevSectionKey = currentSectionKey;
    }

    if (slide.chordLines && slide.chordLines.length > 0) {
      slide.chordLines.forEach((pair, idx) => {
        const cleanText = pair.lyric.trim();
        if (!cleanText) return;
        atomic.push({
          text: cleanText,
          alignedLyric: pair.lyric,
          alignedChords: pair.chords,
          chords: pair.chords.replace(/\s+/g, ' ').trim() || undefined,
          section: slide.section,
          stanzaBreakBefore: idx === 0 && sectionChanged,
        });
      });
      continue;
    }

    const subLines = slide.text
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (subLines.length === 0) continue;

    subLines.forEach((lineText, idx) => {
      atomic.push({
        text: lineText,
        alignedLyric: lineText,
        alignedChords: idx === 0 ? slide.chords : undefined,
        section: slide.section,
        chords: idx === 0 ? slide.chords : undefined,
        stanzaBreakBefore: idx === 0 && sectionChanged,
      });
    });
  }

  if (density === 'grouped' || density === 'full') {
    return buildGroupedSlides(atomic, density);
  }

  // 'short': one crisp phrase per slide, splitting lines with 7+ words while keeping aligned chords intact
  const output: SongSlide[] = [];
  let counter = 0;
  for (const item of atomic) {
    const segments = splitLongAlignedLine(item.alignedLyric ?? item.text, item.alignedChords ?? item.chords, 6);
    segments.forEach((seg) => {
      if (!seg.text) return;
      counter++;
      const hasChords = Boolean(seg.alignedChords.trim());
      output.push({
        id: `sl-${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 6)}`,
        text: seg.text,
        section: item.section,
        chords: hasChords ? seg.alignedChords.replace(/\s+/g, ' ').trim() : undefined,
        chordLines: hasChords ? [{ chords: seg.alignedChords, lyric: seg.alignedLyric }] : undefined,
        alignment: 'auto',
      });
    });
  }
  return output;
}

/**
 * Converts pasted or imported raw lyrics (including Cifra Club sheets) into slides
 * optimized for projection while preserving exact column-aligned chord+lyric pairs
 * exclusively for the Musicians Stage Return screen.
 */
export function parseRawLyricsToSlides(
  rawText: string,
  options: {
    stripChords?: boolean;
    splitLongLines?: boolean;
    density?: SongSlideDensity;
  } = {}
): SongSlide[] {
  const { stripChords = true, density } = options;
  const effectiveDensity: SongSlideDensity =
    density ?? (options.splitLongLines === false ? 'grouped' : 'short');
  const shouldSplitLong =
    typeof options.splitLongLines === 'boolean'
      ? options.splitLongLines && effectiveDensity === 'short'
      : effectiveDensity === 'short';

  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/^\[\d{2}:\d{2}(?:\.\d{1,3})?\]\s*/gm, '')
    .split('\n');

  const atomicLines: AtomicLyricLine[] = [];
  let currentSection: string | undefined;
  let pendingAlignedChord: string | undefined;
  let pendingStanzaBreak = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (atomicLines.length > 0) {
        pendingStanzaBreak = true;
      }
      pendingAlignedChord = undefined;
      continue;
    }

    // Skip Cifra Club / web metadata noise
    if (/^(tom:|key:|tonalidade:|bpm:|tempo:|andamento:|capotraste|cifra club|composição:|composicao:|afinação:|afinacao:)/i.test(trimmed)) {
      continue;
    }

    if (SECTION_HEADER_REGEX.test(trimmed)) {
      currentSection = trimmed.replace(/^\[|\]$|:$/g, '').trim();
      pendingAlignedChord = undefined;
      if (atomicLines.length > 0) {
        pendingStanzaBreak = true;
      }
      continue;
    }

    if (stripChords && isChordLine(rawLine)) {
      // Preserve exact column indentation! If two chord lines stack consecutively (e.g. instrumental intro),
      // keep the last one right above the upcoming lyric line.
      pendingAlignedChord = rawLine.replace(/\t/g, '    ').replace(/\s+$/, '');
      continue;
    }

    let alignedChords = '';
    let alignedLyric = rawLine.replace(/\t/g, '    ').replace(/\s+$/, '');
    let cleanLine = trimmed;

    if (stripChords) {
      const inline = extractInlineChordProToAligned(rawLine);
      if (inline.found) {
        if (!inline.lyric.trim()) {
          pendingAlignedChord = inline.chords;
          continue;
        }
        const pair = normalizeAlignedPair(inline.chords, inline.lyric);
        alignedChords = pair.chords;
        alignedLyric = pair.lyric;
        cleanLine = pair.cleanText;
        pendingAlignedChord = undefined;
      } else {
        const pair = normalizeAlignedPair(pendingAlignedChord, rawLine);
        alignedChords = pair.chords;
        alignedLyric = pair.lyric;
        cleanLine = pair.cleanText;
        pendingAlignedChord = undefined;
      }
    } else {
      pendingAlignedChord = undefined;
    }

    const compactChords = alignedChords.replace(/\s+/g, ' ').trim();

    atomicLines.push({
      text: cleanLine,
      alignedLyric,
      alignedChords,
      section: currentSection,
      chords: compactChords || undefined,
      stanzaBreakBefore: pendingStanzaBreak,
    });
    pendingStanzaBreak = false;
  }

  if (effectiveDensity === 'grouped' || effectiveDensity === 'full') {
    return buildGroupedSlides(atomicLines, effectiveDensity);
  }

  const slides: SongSlide[] = [];
  let slideCounter = 0;
  for (const item of atomicLines) {
    const segments = shouldSplitLong
      ? splitLongAlignedLine(item.alignedLyric ?? item.text, item.alignedChords)
      : [
          {
            text: item.text,
            alignedLyric: item.alignedLyric ?? item.text,
            alignedChords: item.alignedChords ?? '',
          },
        ];
    segments.forEach((seg) => {
      if (!seg.text) return;
      slideCounter++;
      const hasChords = Boolean(seg.alignedChords.trim());
      slides.push({
        id: `sl-${Date.now().toString(36)}-${slideCounter}-${Math.random().toString(36).slice(2, 6)}`,
        text: seg.text,
        section: item.section,
        chords: hasChords ? seg.alignedChords.replace(/\s+/g, ' ').trim() : undefined,
        chordLines: hasChords ? [{ chords: seg.alignedChords, lyric: seg.alignedLyric }] : undefined,
        alignment: 'auto',
      });
    });
  }

  return slides;
}

const SHARP_SCALE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_SCALE = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const NOTE_TO_INDEX: Record<string, number> = {
  C: 0,
  'B#': 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  F: 5,
  'E#': 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
  Cb: 11,
};

function transposeNoteRoot(noteRaw: string, semitones: number, preferFlats: boolean): string {
  const normalized = noteRaw.charAt(0).toUpperCase() + noteRaw.slice(1);
  const idx = NOTE_TO_INDEX[normalized];
  if (idx === undefined) return noteRaw;
  const targetIdx = (((idx + semitones) % 12) + 12) % 12;
  return preferFlats ? FLAT_SCALE[targetIdx] : SHARP_SCALE[targetIdx];
}

export function transposeSingleChord(
  chord: string,
  semitones: number,
  preferFlats?: boolean
): string {
  if (!chord || (semitones === 0 && preferFlats === undefined)) return chord;
  const slashParts = chord.split('/');
  const mainMatch = slashParts[0].match(/^([A-Ga-g](?:#|b)?)(.*)$/);
  if (!mainMatch) return chord;

  const useFlats = preferFlats !== undefined ? preferFlats : mainMatch[1].includes('b');
  const nextRoot = transposeNoteRoot(mainMatch[1], semitones, useFlats);
  const mainTransposed = `${nextRoot}${mainMatch[2]}`;

  if (slashParts.length > 1) {
    const bassMatch = slashParts[1].match(/^([A-Ga-g](?:#|b)?)(.*)$/);
    if (bassMatch) {
      const nextBass = transposeNoteRoot(
        bassMatch[1],
        semitones,
        preferFlats !== undefined ? preferFlats : useFlats || bassMatch[1].includes('b')
      );
      return `${mainTransposed}/${nextBass}${bassMatch[2]}`;
    }
  }
  return mainTransposed;
}

export function transposeMusicalKey(
  key: string,
  semitones: number,
  preferFlats?: boolean
): string {
  const trimmed = key.trim();
  if (!trimmed || (semitones === 0 && preferFlats === undefined)) return trimmed;
  return transposeSingleChord(
    trimmed,
    semitones,
    preferFlats !== undefined ? preferFlats : trimmed.includes('b')
  );
}

/**
 * Transposes every chord in a column-aligned Cifra Club chord line while compensating
 * immediately following spaces so subsequent chords never drift off their target syllables.
 */
export function transposeChordLine(
  chordLine: string,
  semitones: number,
  preferFlats?: boolean
): string {
  if (!chordLine || (semitones === 0 && preferFlats === undefined)) return chordLine;

  let result = '';
  let lastEnd = 0;
  let pendingDrift = 0; // positive = line grew too wide, need to trim spaces; negative = line shrank, add spaces

  const tokenRegex = /([A-G](?:#|b)?[^\s|,–-]*)([ ]*)/g;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(chordLine)) !== null) {
    const rawToken = match[1];
    const trailingSpaces = match[2];
    const matchStart = match.index;

    // Append any untouched prefix between previous match and this one (e.g. leading indent or barlines)
    if (matchStart > lastEnd) {
      result += chordLine.slice(lastEnd, matchStart);
    }

    const cleaned = rawToken.replace(/[()[\]]/g, '');
    const transposedToken = CHORD_TOKEN_REGEX.test(cleaned)
      ? rawToken.replace(cleaned, transposeSingleChord(cleaned, semitones, preferFlats))
      : rawToken;

    pendingDrift += transposedToken.length - rawToken.length;
    result += transposedToken;

    const isAtEnd = matchStart + match[0].length >= chordLine.length;
    if (!isAtEnd && trailingSpaces.length > 0) {
      let nextSpaces = trailingSpaces.length;
      if (pendingDrift > 0) {
        // Shrink spaces while always keeping at least 1 space separator between adjacent chords
        const maxTrim = Math.max(0, nextSpaces - 1);
        const trim = Math.min(pendingDrift, maxTrim);
        nextSpaces -= trim;
        pendingDrift -= trim;
      } else if (pendingDrift < 0) {
        nextSpaces += Math.abs(pendingDrift);
        pendingDrift = 0;
      }
      result += ' '.repeat(nextSpaces);
    } else if (trailingSpaces.length > 0) {
      result += trailingSpaces;
    }

    lastEnd = matchStart + match[0].length;
  }

  if (lastEnd < chordLine.length) {
    result += chordLine.slice(lastEnd);
  }

  return result;
}

export function transposeRawLyricsChords(rawText: string, semitones: number): string {
  if (!rawText || semitones === 0) return rawText;
  const preferFlats = /\b[A-G]b/.test(rawText);
  return rawText
    .split('\n')
    .map((line) => {
      if (isChordLine(line)) {
        return transposeChordLine(line, semitones, preferFlats);
      }
      return line.replace(INLINE_CHORD_TAG_REGEX, (_m, chordToken: string) => {
        return `[${transposeSingleChord(chordToken, semitones, preferFlats)}]`;
      });
    })
    .join('\n');
}

export function transposeSongChords(
  song: Song,
  semitones: number,
  preferFlatsOverride?: boolean
): Song {
  const clampedShift = Math.max(-11, Math.min(11, Math.round(semitones)));
  const baseKey = song.originalKey ?? song.musicalKey;
  const nextPreferFlats =
    preferFlatsOverride !== undefined ? preferFlatsOverride : Boolean(song.preferFlats ?? baseKey?.includes('b'));
  const nextEffectiveKey = baseKey
    ? transposeMusicalKey(baseKey, clampedShift, nextPreferFlats)
    : song.musicalKey;

  return {
    ...song,
    originalKey: baseKey,
    transposeSemitones: clampedShift,
    preferFlats: nextPreferFlats,
    musicalKey: nextEffectiveKey,
    updatedAt: Date.now(),
  };
}

