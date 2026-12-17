import type { SlideAlignment, SongSlide } from '../types/worship';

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

const CHORD_TOKEN_REGEX =
  /^[A-G](#|b)?(m|maj|min|dim|aug|sus|add)?\d*(?:(?:\/|\()[A-G](#|b)?\d*[+-]?\d*\)?)*$/i;

/**
 * Returns true if a line looks purely like guitar chords (e.g. from Cifra Club).
 */
export function isChordLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (/^\[?(intro|solo|riff|tab|tom|capo|bpm|afinação)/i.test(trimmed)) return false;

  const parts = trimmed.split(/[\s|,–-]+/).filter(Boolean);
  if (parts.length === 0) return false;

  let chordCount = 0;
  for (const part of parts) {
    const cleaned = part.replace(/[()[\]]/g, '');
    if (CHORD_TOKEN_REGEX.test(cleaned)) {
      chordCount++;
    }
  }

  return chordCount > 0 && chordCount / parts.length >= 0.72;
}

const SECTION_HEADER_REGEX =
  /^\[?\s*(verso|estrofe|refrão|refrao|coro|pré-refrão|pre-refrao|ponte|bridge|chorus|verse|intro|introdução|introducao|final|outro|declaração|declaracao|espontâneo|espontaneo|interlúdio|interludio|tag|parte)\s*[\dA-Za-z]*\s*\]?:?$/i;

function splitLongLine(line: string): string[] {
  const words = line.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 8) return [line.trim()];

  // Try splitting cleanly on punctuation near the middle
  const mid = Math.floor(line.length / 2);
  let bestSplit = -1;
  let bestDist = Infinity;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === ',' || line[i] === ';' || line[i] === '!' || line[i] === '?') {
      const dist = Math.abs(i - mid);
      if (dist < bestDist && i > 8 && i < line.length - 8) {
        bestDist = dist;
        bestSplit = i + 1;
      }
    }
  }

  if (bestSplit > 0) {
    return [line.slice(0, bestSplit).trim(), line.slice(bestSplit).trim()].filter(Boolean);
  }

  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(' '), words.slice(half).join(' ')].filter(Boolean);
}

/**
 * Converts pasted or imported raw lyrics into punchy, short slides optimized for
 * the kinetic editorial typography engine.
 */
export function parseRawLyricsToSlides(
  rawText: string,
  options: { stripChords?: boolean; splitLongLines?: boolean } = {}
): SongSlide[] {
  const { stripChords = true, splitLongLines = true } = options;
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/^\[\d{2}:\d{2}(?:\.\d{1,3})?\]\s*/gm, '')
    .split('\n');

  const slides: SongSlide[] = [];
  let currentSection: string | undefined;
  let slideCounter = 0;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Skip Cifra Club / web metadata noise
    if (/^(tom:|capotraste|cifra club|composição:|composicao:)/i.test(trimmed)) continue;

    if (SECTION_HEADER_REGEX.test(trimmed)) {
      currentSection = trimmed.replace(/^\[|\]$|:$/g, '').trim();
      continue;
    }

    if (stripChords && isChordLine(trimmed)) {
      continue;
    }

    const segments = splitLongLines ? splitLongLine(trimmed) : [trimmed];
    for (const seg of segments) {
      if (!seg) continue;
      slideCounter++;
      slides.push({
        id: `sl-${Date.now().toString(36)}-${slideCounter}-${Math.random().toString(36).slice(2, 6)}`,
        text: seg,
        section: currentSection,
        alignment: 'auto',
      });
    }
  }

  return slides;
}
