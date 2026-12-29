import type { SongSlide } from '../types/worship';

export interface IndexedSlide {
  index: number;
  section: string;
  isChorus: boolean;
  rawText: string;
  normalized: string;
  tokens: string[];
  tokenSet: Set<string>;
  bigrams: Set<string>;
}

export interface SongLyricIndex {
  songId: string;
  slides: IndexedSlide[];
  tokenDocFreq: Map<string, number>;
}

export interface LyricMatchResult {
  slideIndex: number;
  confidence: number;
  matchedTokens: number;
  reason: 'next' | 'forward' | 'backward' | 'chorus';
}

const PT_STOPWORDS = new Set([
  'o',
  'a',
  'os',
  'as',
  'e',
  'de',
  'do',
  'da',
  'dos',
  'das',
  'em',
  'no',
  'na',
  'nos',
  'nas',
  'um',
  'uma',
  'que',
  'se',
  'te',
  'me',
  'ao',
  'ou',
  'por',
  'com',
  'pra',
  'pro',
]);

const WHISPER_HALLUCINATION_PATTERNS = [
  /obrigado por assistir/i,
  /legendas?\s+por/i,
  /inscreva[- ]?se/i,
  /amara\.org/i,
  /transcricao/i,
  /^\s*[\[(].*[\])]\s*$/,
  /^\s*(musica|music|aplausos|applause|silencio|silence|som|ruido)\s*$/i,
  /^\s*[.\-_,!?…\s]*$/,
];

export function isLikelyHallucination(raw: string): boolean {
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length < 3) return true;
  if (WHISPER_HALLUCINATION_PATTERNS.some((re) => re.test(cleaned))) {
    return true;
  }
  const parts = normalizePortugueseLyric(cleaned).split(' ').filter(Boolean);
  if (parts.length === 0) return true;
  if (parts.length >= 3 && new Set(parts).size === 1) return true;
  return false;
}

export function normalizePortugueseLyric(raw: string): string {
  return raw
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[*_~`]/g, ' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Phonetic key tailored for sung Brazilian Portuguese lyrics where choirs/bands
 * cause Whisper to swap sibilants, nasal endings, or stretched vowels.
 */
function phoneticPt(word: string): string {
  if (!word) return '';
  let w = word
    .replace(/(.)\1+/g, '$1')
    .replace(/^h/, '')
    .replace(/ph/g, 'f')
    .replace(/ch/g, 'x')
    .replace(/lh/g, 'li')
    .replace(/nh/g, 'ni')
    .replace(/qu([ei])/g, 'k$1')
    .replace(/qu/g, 'ku')
    .replace(/gu([ei])/g, 'g$1')
    .replace(/c([ei])/g, 's$1')
    .replace(/c/g, 'k')
    .replace(/z$/g, 's')
    .replace(/z/g, 's')
    .replace(/y/g, 'i')
    .replace(/w/g, 'u')
    .replace(/n$/g, 'm');
  if (w.length > 3) {
    w = w.replace(/u$/g, 'o');
  }
  return w;
}

function tokenizeNormalized(normalized: string): string[] {
  return normalized
    .split(' ')
    .map((t) => phoneticPt(t.trim()))
    .filter((t) => t.length >= 1);
}

function buildBigrams(tokens: string[]): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i < tokens.length - 1; i++) {
    out.add(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return out;
}

function boundedLevenshtein(a: string, b: string, maxDist: number): number {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  const prev = new Array<number>(lb + 1);
  const curr = new Array<number>(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;
  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
    for (let j = 0; j <= lb; j++) prev[j] = curr[j];
  }
  return prev[lb];
}

function fuzzyTokenSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen < 4) return 0;
  const allowed = maxLen >= 7 ? 2 : 1;
  const dist = boundedLevenshtein(a, b, allowed);
  if (dist > allowed) return 0;
  return 1 - dist / maxLen;
}

export function buildSongLyricIndex(songId: string, slides: SongSlide[]): SongLyricIndex {
  const tokenDocFreq = new Map<string, number>();
  const indexed: IndexedSlide[] = slides.map((slide, index) => {
    const normalized = normalizePortugueseLyric(slide.text);
    const tokens = tokenizeNormalized(normalized);
    const tokenSet = new Set(tokens);
    for (const tok of tokenSet) {
      tokenDocFreq.set(tok, (tokenDocFreq.get(tok) ?? 0) + 1);
    }
    const section = (slide.section ?? '').trim();
    const isChorus = /refr[aã]o|chorus|coro/i.test(section);
    return {
      index,
      section,
      isChorus,
      rawText: slide.text,
      normalized,
      tokens,
      tokenSet,
      bigrams: buildBigrams(tokens),
    };
  });

  return { songId, slides: indexed, tokenDocFreq };
}

export function matchTranscriptToSlide(
  rawTranscript: string,
  index: SongLyricIndex,
  currentIndex: number,
  confidenceThreshold = 0.52
): LyricMatchResult | null {
  if (isLikelyHallucination(rawTranscript)) return null;
  if (!index.slides.length) return null;

  const normalizedQuery = normalizePortugueseLyric(rawTranscript);
  const queryTokens = tokenizeNormalized(normalizedQuery);
  if (queryTokens.length < 2) return null;

  const queryBigrams = buildBigrams(queryTokens);
  const totalSlides = Math.max(1, index.slides.length);

  const salientQuery = queryTokens.filter((t) => !PT_STOPWORDS.has(t) || t.length >= 3);
  const effectiveQuery = salientQuery.length >= 2 ? salientQuery : queryTokens;

  let best: {
    slide: IndexedSlide;
    score: number;
    matchedTokens: number;
    baseScore: number;
  } | null = null;
  let secondBestBase = 0;

  for (const slide of index.slides) {
    if (slide.tokens.length === 0) continue;

    let weightedHits = 0;
    let totalWeight = 0;
    let exactOrFuzzyCount = 0;

    for (const qt of effectiveQuery) {
      const df = index.tokenDocFreq.get(qt) ?? 0;
      const idf = df > 0 ? Math.log(1 + totalSlides / df) : 0.4;
      const lengthBoost = qt.length >= 5 ? 1.25 : qt.length >= 3 ? 1.0 : 0.65;
      const weight = idf * lengthBoost;
      totalWeight += weight;

      if (slide.tokenSet.has(qt)) {
        weightedHits += weight;
        exactOrFuzzyCount += 1;
      } else {
        let bestSim = 0;
        for (const st of slide.tokenSet) {
          const sim = fuzzyTokenSimilarity(qt, st);
          if (sim > bestSim) bestSim = sim;
          if (bestSim >= 0.85) break;
        }
        if (bestSim > 0) {
          weightedHits += weight * bestSim * 0.88;
          exactOrFuzzyCount += 0.8;
        }
      }
    }

    if (totalWeight <= 0 || exactOrFuzzyCount < 1.5) continue;
    const queryRecall = weightedHits / totalWeight;

    let slideCovered = 0;
    const qSet = new Set(queryTokens);
    for (const st of slide.tokenSet) {
      if (qSet.has(st)) {
        slideCovered += 1;
      }
    }
    const slideCoverage = slideCovered / Math.max(1, slide.tokenSet.size);

    let bigramHits = 0;
    if (queryBigrams.size > 0 && slide.bigrams.size > 0) {
      for (const bg of queryBigrams) {
        if (slide.bigrams.has(bg)) bigramHits += 1;
      }
    }
    const bigramScore =
      queryBigrams.size > 0
        ? Math.min(1, bigramHits / Math.max(1, Math.min(queryBigrams.size, slide.bigrams.size)))
        : 0;

    const baseScore = Math.min(
      1,
      queryRecall * 0.56 + slideCoverage * 0.2 + bigramScore * 0.34
    );

    const distance = slide.index - currentIndex;
    let tieBias = 0;
    if (distance === 1) tieBias = 0.065;
    else if (distance === 2) tieBias = 0.035;
    else if (distance === 0) tieBias = 0.025;
    else if (distance < 0 && Math.abs(distance) <= 2) tieBias = 0.015;
    tieBias -= Math.min(0.025, Math.abs(distance) * 0.002);

    const score = Math.max(0, Math.min(1, baseScore + tieBias));

    if (!best || score > best.score) {
      if (best && best.slide.normalized !== slide.normalized) {
        secondBestBase = Math.max(secondBestBase, best.baseScore);
      }
      best = {
        slide,
        score,
        matchedTokens: Math.round(exactOrFuzzyCount),
        baseScore,
      };
    } else if (best.slide.normalized !== slide.normalized) {
      secondBestBase = Math.max(secondBestBase, baseScore);
    }
  }

  if (!best) return null;

  if (best.slide.index === currentIndex) {
    return {
      slideIndex: currentIndex,
      confidence: Number(best.baseScore.toFixed(2)),
      matchedTokens: best.matchedTokens,
      reason: 'next',
    };
  }

  const distance = best.slide.index - currentIndex;
  const isChorusJump = best.slide.isChorus && Math.abs(distance) > 1;
  const effectiveThreshold =
    Math.abs(distance) > 2
      ? Math.min(0.88, confidenceThreshold + (isChorusJump ? 0.02 : 0.06))
      : confidenceThreshold;

  if (best.baseScore < effectiveThreshold) {
    return null;
  }

  if (
    distance !== 1 &&
    best.baseScore - secondBestBase < 0.06 &&
    best.baseScore < effectiveThreshold + 0.14
  ) {
    return null;
  }

  const reason: LyricMatchResult['reason'] = isChorusJump
    ? 'chorus'
    : distance === 1
      ? 'next'
      : distance > 1
        ? 'forward'
        : 'backward';

  return {
    slideIndex: best.slide.index,
    confidence: Number(best.baseScore.toFixed(2)),
    matchedTokens: best.matchedTokens,
    reason,
  };
}
