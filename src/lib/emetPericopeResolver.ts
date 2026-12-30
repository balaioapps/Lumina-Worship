export interface ResolvedPericopeRange {
  startChapter: number;
  startVerse: number;
  endChapter: number;
  endVerse: number;
  rangeLabel: string;
}

/**
 * Extracts a pericope chapter/verse span from Aquifer / Tyndale commentary titles
 * such as "Gênesis 1.1–2.3", "Gênesis 1.3–13", "João 1:1-18", or "vv. 1–14".
 */
export function parsePericopeRange(
  title: string,
  anchorChapter: number,
  anchorVerse: number
): ResolvedPericopeRange | null {
  const clean = (title || '').trim();
  if (!clean) return null;

  // Cross-chapter range: e.g. "1.1–2.3" or "1:1-2:3"
  const crossChapter = clean.match(/(\d+)\s*[.:]\s*(\d+)\s*[–—-]\s*(\d+)\s*[.:]\s*(\d+)/);
  if (crossChapter) {
    const startChapter = Number(crossChapter[1]);
    const startVerse = Number(crossChapter[2]);
    const endChapter = Number(crossChapter[3]);
    const endVerse = Number(crossChapter[4]);
    if (
      startChapter > 0 &&
      startVerse > 0 &&
      endChapter >= startChapter &&
      (endChapter > startChapter || endVerse > startVerse)
    ) {
      return {
        startChapter,
        startVerse,
        endChapter,
        endVerse,
        rangeLabel: `${startChapter}.${startVerse}–${endChapter}.${endVerse}`,
      };
    }
  }

  // Same-chapter range with chapter prefix: e.g. "1.3–13" or "1:3-13"
  const sameChapter = clean.match(/(\d+)\s*[.:]\s*(\d+)\s*[–—-]\s*(\d+)(?!\s*[.:]\s*\d)/);
  if (sameChapter) {
    const startChapter = Number(sameChapter[1]);
    const startVerse = Number(sameChapter[2]);
    const endVerse = Number(sameChapter[3]);
    if (startChapter > 0 && startVerse > 0 && endVerse > startVerse) {
      return {
        startChapter,
        startVerse,
        endChapter: startChapter,
        endVerse,
        rangeLabel: `v. ${startVerse}–${endVerse}`,
      };
    }
  }

  // Verse-only range: e.g. "vv. 1-14" or "v. 1–14"
  const verseOnly = clean.match(/\bvv?\.?\s*(\d+)\s*[–—-]\s*(\d+)/i);
  if (verseOnly) {
    const startVerse = Number(verseOnly[1]);
    const endVerse = Number(verseOnly[2]);
    if (anchorChapter > 0 && startVerse > 0 && endVerse > startVerse) {
      return {
        startChapter: anchorChapter,
        startVerse,
        endChapter: anchorChapter,
        endVerse,
        rangeLabel: `v. ${startVerse}–${endVerse}`,
      };
    }
  }

  // Fallback for explicit pericope entries without numeric end — anchor only
  if (anchorChapter > 0 && anchorVerse > 0) {
    return null;
  }
  return null;
}

export function isVerseInsidePericope(
  range: ResolvedPericopeRange,
  chapter: number,
  verse: number
): boolean {
  if (chapter < range.startChapter || chapter > range.endChapter) return false;
  if (chapter === range.startChapter && verse < range.startVerse) return false;
  if (chapter === range.endChapter && verse > range.endVerse) return false;
  return true;
}
