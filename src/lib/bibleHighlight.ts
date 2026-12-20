export interface HighlightSegment {
  text: string;
  match: boolean;
}

/**
 * Builds an accent-insensitive normalized string along with a map back
 * to the original string indices, enabling safe React highlighting
 * without raw HTML injection or brittle regex escaping.
 */
function normalizeWithIndexMap(input: string): { normalized: string; starts: number[]; ends: number[] } {
  let normalized = '';
  const starts: number[] = [];
  const ends: number[] = [];

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const base = ch
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    for (let j = 0; j < base.length; j++) {
      normalized += base[j];
      starts.push(i);
      ends.push(i + 1);
    }
  }

  return { normalized, starts, ends };
}

export function normalizeBibleText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function getHighlightSegments(text: string, query: string): HighlightSegment[] {
  const needle = normalizeBibleText(query);
  if (!text || needle.length < 2) {
    return [{ text, match: false }];
  }

  const { normalized, starts, ends } = normalizeWithIndexMap(text);
  const segments: HighlightSegment[] = [];
  let cursorOrig = 0;
  let searchFrom = 0;

  while (searchFrom <= normalized.length - needle.length) {
    const idx = normalized.indexOf(needle, searchFrom);
    if (idx === -1) break;

    const origStart = starts[idx];
    const origEnd = ends[idx + needle.length - 1];

    if (origStart > cursorOrig) {
      segments.push({ text: text.slice(cursorOrig, origStart), match: false });
    }
    segments.push({ text: text.slice(origStart, origEnd), match: true });

    cursorOrig = origEnd;
    searchFrom = idx + needle.length;
  }

  if (cursorOrig < text.length) {
    segments.push({ text: text.slice(cursorOrig), match: false });
  }

  return segments.length > 0 ? segments : [{ text, match: false }];
}
