import type { SongSlide } from '../types/worship';

export interface SearchableSongInput {
  title: string;
  artist?: string;
  lyricsText?: string;
  slides?: Array<Pick<SongSlide, 'text'>>;
  sourceLyrics?: string;
}

export interface SongQueryMatch {
  matched: boolean;
  matchedBy: 'title' | 'artist' | 'lyrics';
  score: number;
  matchedSnippet?: string;
}

export function normalizeSongSearchText(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Builds a compact, deduplicated plain-lyrics index string for remote snapshot sync
 * so phones can search any typed lyric snippet offline/locally over Wi-Fi.
 */
export function buildSongLyricsSearchIndex(
  song: Pick<SearchableSongInput, 'slides' | 'sourceLyrics'>,
  maxChars = 1800
): string {
  const seen = new Set<string>();
  const lines: string[] = [];
  let totalLen = 0;

  const pushLine = (rawLine: string) => {
    const clean = rawLine.replace(/\s+/g, ' ').trim();
    if (!clean) return;
    const norm = normalizeSongSearchText(clean);
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    const addLen = clean.length + (lines.length > 0 ? 1 : 0);
    if (totalLen + addLen > maxChars) return;
    lines.push(clean);
    totalLen += addLen;
  };

  if (Array.isArray(song.slides)) {
    for (const slide of song.slides) {
      if (!slide?.text) continue;
      for (const line of slide.text.split(/\r?\n/)) {
        pushLine(line);
      }
    }
  }

  if (lines.length === 0 && typeof song.sourceLyrics === 'string' && song.sourceLyrics.trim()) {
    for (const line of song.sourceLyrics.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || /^\[.*\]$/.test(trimmed)) continue;
      pushLine(trimmed);
    }
  }

  return lines.join('\n');
}

function extractCandidateLines(song: SearchableSongInput): string[] {
  if (typeof song.lyricsText === 'string' && song.lyricsText.trim()) {
    return song.lyricsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
  }
  const seen = new Set<string>();
  const lines: string[] = [];
  const push = (rawLine: string) => {
    const clean = rawLine.replace(/\s+/g, ' ').trim();
    if (!clean) return;
    const norm = normalizeSongSearchText(clean);
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    lines.push(clean);
  };
  if (Array.isArray(song.slides)) {
    for (const slide of song.slides) {
      if (!slide?.text) continue;
      for (const line of slide.text.split(/\r?\n/)) {
        push(line);
      }
    }
  }
  if (typeof song.sourceLyrics === 'string' && song.sourceLyrics.trim()) {
    for (const line of song.sourceLyrics.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || /^\[.*\]$/.test(trimmed)) continue;
      push(trimmed);
    }
  }
  return lines;
}

/**
 * Matches a song by title, artist, OR any typed lyric snippet (accent- and punctuation-insensitive,
 * including phrases that span across line/slide breaks or omit minor filler words).
 */
export function matchSongByQuery(song: SearchableSongInput, rawQuery: string): SongQueryMatch {
  const normQuery = normalizeSongSearchText(rawQuery);
  if (!normQuery) {
    return { matched: true, matchedBy: 'title', score: 1 };
  }

  const normTitle = normalizeSongSearchText(song.title);
  const normArtist = normalizeSongSearchText(song.artist || '');

  if (normTitle.includes(normQuery)) {
    return {
      matched: true,
      matchedBy: 'title',
      score: normTitle.startsWith(normQuery) ? 120 : 100,
    };
  }

  if (normArtist && normArtist.includes(normQuery)) {
    return {
      matched: true,
      matchedBy: 'artist',
      score: 85,
    };
  }

  const lines = extractCandidateLines(song);
  if (lines.length === 0) {
    return { matched: false, matchedBy: 'title', score: 0 };
  }

  // 1. Exact phrase inside a single line
  for (const line of lines) {
    if (normalizeSongSearchText(line).includes(normQuery)) {
      return {
        matched: true,
        matchedBy: 'lyrics',
        score: 75,
        matchedSnippet: line,
      };
    }
  }

  // 2. Exact phrase spanning adjacent lines/slides (e.g. end of line 1 + start of line 2)
  const joinedLinesNorm = normalizeSongSearchText(lines.join(' '));
  if (joinedLinesNorm.includes(normQuery)) {
    const queryTokens = normQuery.split(' ').filter((t) => t.length >= 2);
    let bestLine = lines[0];
    let bestHits = -1;
    for (let i = 0; i < lines.length; i += 1) {
      const pair = i + 1 < lines.length ? `${lines[i]} / ${lines[i + 1]}` : lines[i];
      const normPair = normalizeSongSearchText(pair);
      if (normPair.includes(normQuery)) {
        bestLine = pair;
        break;
      }
      const hits = queryTokens.filter((tok) => normalizeSongSearchText(lines[i]).includes(tok)).length;
      if (hits > bestHits) {
        bestHits = hits;
        bestLine = lines[i];
      }
    }
    return {
      matched: true,
      matchedBy: 'lyrics',
      score: 65,
      matchedSnippet: bestLine,
    };
  }

  // 3. Multi-word token match (handles minor missing words like "deixou seu trono" vs "deixou o seu trono")
  const meaningfulTokens = normQuery
    .split(' ')
    .filter((tok) => tok.length >= 2);
  if (meaningfulTokens.length >= 2) {
    const combined = `${normTitle} ${normArtist} ${joinedLinesNorm}`.trim();
    const allMatch = meaningfulTokens.every((tok) => combined.includes(tok));
    if (allMatch) {
      let bestLine: string | undefined;
      let bestLineScore = 0;
      for (let i = 0; i < lines.length; i += 1) {
        const pair = i + 1 < lines.length ? `${lines[i]} / ${lines[i + 1]}` : lines[i];
        const normPair = normalizeSongSearchText(pair);
        const hits = meaningfulTokens.filter((tok) => normPair.includes(tok)).length;
        if (hits > bestLineScore) {
          bestLineScore = hits;
          bestLine = hits === meaningfulTokens.length ? pair : lines[i];
        }
      }
      return {
        matched: true,
        matchedBy: 'lyrics',
        score: 45 + bestLineScore,
        matchedSnippet: bestLine,
      };
    }
  }

  return { matched: false, matchedBy: 'title', score: 0 };
}
