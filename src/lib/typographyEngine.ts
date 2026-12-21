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
  /^[A-G](#|b)?(m|maj|min|dim|aug|sus|add|M)?\d*(?:M|\+|º|°)?(?:\((?:b|#|\+|add|sus|maj|min|dim|aug)?\d+(?:\/(?:b|#|\+)?\d+)*\))*(?:\/[A-G](?:#|b)?)?$/i;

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
  /^\[?\s*(verso|estrofe|refrão|refrao|coro|pré-refrão|pre-refrao|ponte|bridge|chorus|verse|intro|introdução|introducao|final|outro|declaração|declaracao|espontâneo|espontaneo|interlúdio|interludio|tag|parte)\s*[\dA-Za-z]*\s*\]?:?$/i;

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

function splitLongLine(line: string, maxWords = 8): string[] {
  const clean = line.trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return [clean];

  // Try splitting cleanly on punctuation near the middle
  const mid = Math.floor(clean.length / 2);
  let bestSplit = -1;
  let bestDist = Infinity;
  for (let i = 0; i < clean.length; i++) {
    if (clean[i] === ',' || clean[i] === ';' || clean[i] === '!' || clean[i] === '?') {
      const dist = Math.abs(i - mid);
      if (dist < bestDist && i > 6 && i < clean.length - 6) {
        bestDist = dist;
        bestSplit = i + 1;
      }
    }
  }

  if (bestSplit > 0) {
    return [clean.slice(0, bestSplit).trim(), clean.slice(bestSplit).trim()].filter(Boolean);
  }

  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(' '), words.slice(half).join(' ')].filter(Boolean);
}

export type SongSlideDensity = 'short' | 'grouped' | 'full';

const GROUPED_MAX_LINES = 3;
const GROUPED_MAX_CHARS = 120;
const FULL_MAX_LINES = 4;
const FULL_MAX_CHARS = 220;

interface AtomicLyricLine {
  text: string;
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

/**
 * Groups consecutive atomic lyric lines into balanced multi-line slides so churches
 * avoid excessive tiny slides.
 * - 'grouped': 2–3 lines (~120 chars), breaking on real section headers.
 * - 'full': up to 4 lines (~220 chars), packing whole stanzas cleanly.
 */
function buildGroupedSlides(
  lines: AtomicLyricLine[],
  mode: 'grouped' | 'full' = 'grouped'
): SongSlide[] {
  const maxLines = mode === 'full' ? FULL_MAX_LINES : GROUPED_MAX_LINES;
  const maxChars = mode === 'full' ? FULL_MAX_CHARS : GROUPED_MAX_CHARS;
  const respectSectionBreaks = mode === 'grouped';
  const slides: SongSlide[] = [];
  let bucket: AtomicLyricLine[] = [];
  let counter = 0;

  const flush = () => {
    if (bucket.length === 0) return;
    counter++;
    const combinedText = bucket.map((l) => l.text).join('\n');
    const combinedChords = bucket
      .map((l) => l.chords?.trim())
      .filter(Boolean)
      .join('  ');
    const meaningfulSection = bucket.find((l) => isRealSectionLabel(l.section))?.section;
    slides.push({
      id: `sl-${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 6)}`,
      text: combinedText,
      section: meaningfulSection ?? bucket[0].section,
      chords: combinedChords || undefined,
      alignment: 'auto',
    });
    bucket = [];
  };

  for (const line of lines) {
    if (!line.text.trim()) continue;
    if (bucket.length > 0) {
      const prevSectionKey = normalizeSectionKey(bucket[0].section);
      const nextSectionKey = normalizeSectionKey(line.section);
      const realSectionChange =
        Boolean(prevSectionKey) && Boolean(nextSectionKey) && prevSectionKey !== nextSectionKey;
      const currentChars = bucket.reduce((acc, item) => acc + item.text.length, 0);
      const nextChars = currentChars + line.text.length;
      const shouldFlush =
        (respectSectionBreaks && (line.stanzaBreakBefore || realSectionChange)) ||
        bucket.length >= maxLines ||
        nextChars > maxChars;
      if (shouldFlush) {
        flush();
      }
    }
    bucket.push(line);
  }
  flush();
  return slides;
}

/**
 * Detects whether an existing song is currently organized with shorter (1-phrase),
 * grouped (2-3 phrases), or full (4 phrases / stanza) slides.
 */
export function inferSongSlideDensity(slides: SongSlide[]): SongSlideDensity {
  if (slides.length === 0) return 'short';
  const lineCounts = slides.map(
    (s) => s.text.split('\n').map((l) => l.trim()).filter(Boolean).length
  );
  const avgLines = lineCounts.reduce((a, b) => a + b, 0) / slides.length;
  const maxLines = Math.max(...lineCounts, 1);
  if (avgLines >= 2.8 || (maxLines >= 4 && avgLines >= 2.2)) return 'full';
  if (avgLines >= 1.35) return 'grouped';
  return 'short';
}

/**
 * Reorganizes an existing song's slides between:
 * - 'short': 1 crisp phrase per slide (splits lines with 7+ words)
 * - 'grouped': 2-3 phrases per slide respecting real section headers
 * - 'full': up to 4 phrases per slide (fewest slides possible)
 * Preserves section markers and stage chords.
 */
export function regroupSongSlides(
  slides: SongSlide[],
  density: SongSlideDensity
): SongSlide[] {
  const atomic: AtomicLyricLine[] = [];
  let prevSectionKey = '';

  for (const slide of slides) {
    const subLines = slide.text
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (subLines.length === 0) continue;
    const currentSectionKey = normalizeSectionKey(slide.section);
    const sectionChanged =
      Boolean(prevSectionKey) && Boolean(currentSectionKey) && currentSectionKey !== prevSectionKey;
    if (currentSectionKey) {
      prevSectionKey = currentSectionKey;
    }

    subLines.forEach((lineText, idx) => {
      atomic.push({
        text: lineText,
        section: slide.section,
        chords: idx === 0 ? slide.chords : undefined,
        stanzaBreakBefore: idx === 0 && sectionChanged,
      });
    });
  }

  if (density === 'grouped' || density === 'full') {
    return buildGroupedSlides(atomic, density);
  }

  // 'short': one crisp phrase per slide, splitting lines with 7+ words
  const output: SongSlide[] = [];
  let counter = 0;
  for (const item of atomic) {
    const segments = splitLongLine(item.text, 6);
    segments.forEach((seg, segIdx) => {
      if (!seg) return;
      counter++;
      output.push({
        id: `sl-${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 6)}`,
        text: seg,
        section: item.section,
        chords: segIdx === 0 ? item.chords : undefined,
        alignment: 'auto',
      });
    });
  }
  return output;
}

/**
 * Converts pasted or imported raw lyrics into slides optimized for projection.
 * Supports 'short' (menos frases por slide, estilo editorial), 'grouped'
 * (2-3 frases por slide), and 'full' (até 4 frases / bloco inteiro), preserving
 * detected chords on each slide for the Band Stage Return screen.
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
  let pendingChords: string | undefined;
  let pendingStanzaBreak = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (atomicLines.length > 0) {
        pendingStanzaBreak = true;
      }
      continue;
    }

    // Skip Cifra Club / web metadata noise
    if (/^(tom:|key:|tonalidade:|bpm:|tempo:|andamento:|capotraste|cifra club|composição:|composicao:)/i.test(trimmed)) {
      continue;
    }

    if (SECTION_HEADER_REGEX.test(trimmed)) {
      currentSection = trimmed.replace(/^\[|\]$|:$/g, '').trim();
      pendingChords = undefined;
      if (atomicLines.length > 0) {
        pendingStanzaBreak = true;
      }
      continue;
    }

    if (stripChords && isChordLine(trimmed)) {
      const compact = trimmed.replace(/\s+/g, ' ').trim();
      pendingChords = pendingChords ? `${pendingChords}  ${compact}` : compact;
      continue;
    }

    // Extract inline ChordPro tags such as [G]Ele entrou em [D/F#]casa
    let cleanLine = trimmed;
    let inlineChords: string[] = [];
    if (stripChords) {
      cleanLine = trimmed
        .replace(INLINE_CHORD_TAG_REGEX, (_, chordToken: string) => {
          inlineChords.push(chordToken.trim());
          return '';
        })
        .replace(/\s+/g, ' ')
        .trim();
      if (!cleanLine && inlineChords.length > 0) {
        const compactInline = inlineChords.join('  ');
        pendingChords = pendingChords ? `${pendingChords}  ${compactInline}` : compactInline;
        continue;
      }
    }

    const slideChords = [pendingChords, inlineChords.length > 0 ? inlineChords.join('  ') : undefined]
      .filter(Boolean)
      .join('  ')
      .trim();
    pendingChords = undefined;

    atomicLines.push({
      text: cleanLine,
      section: currentSection,
      chords: slideChords || undefined,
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
    const segments = shouldSplitLong ? splitLongLine(item.text) : [item.text];
    segments.forEach((seg, segIdx) => {
      if (!seg) return;
      slideCounter++;
      slides.push({
        id: `sl-${Date.now().toString(36)}-${slideCounter}-${Math.random().toString(36).slice(2, 6)}`,
        text: seg,
        section: item.section,
        chords: segIdx === 0 && item.chords ? item.chords : undefined,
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

export function transposeChordLine(
  chordLine: string,
  semitones: number,
  preferFlats?: boolean
): string {
  if (!chordLine || (semitones === 0 && preferFlats === undefined)) return chordLine;
  return chordLine.replace(/[A-Ga-g](?:#|b)?[^\s|,–-]*/g, (token) => {
    const cleaned = token.replace(/[()[\]]/g, '');
    if (!CHORD_TOKEN_REGEX.test(cleaned)) return token;
    return token.replace(cleaned, transposeSingleChord(cleaned, semitones, preferFlats));
  });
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

export function transposeSongChords(song: Song, semitones: number): Song {
  if (semitones === 0) return song;
  const preferFlats = Boolean(song.musicalKey?.includes('b'));
  return {
    ...song,
    musicalKey: song.musicalKey ? transposeMusicalKey(song.musicalKey, semitones) : song.musicalKey,
    slides: song.slides.map((sl) =>
      sl.chords
        ? { ...sl, chords: transposeChordLine(sl.chords, semitones, preferFlats) }
        : sl
    ),
    updatedAt: Date.now(),
  };
}
