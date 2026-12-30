import type {
  StudioFontFamily,
  StudioLayerStyle,
  StudioTextAccentRun,
} from '../types/studio';

export type StudioAccentCaseTransform = 'upper' | 'lower';

export interface StudioTextSegment {
  text: string;
  fontFamily?: StudioFontFamily;
  color?: string;
  caseTransform?: StudioAccentCaseTransform;
  lowercase?: boolean;
  isAccent: boolean;
  start: number;
  end: number;
}

export function resolveRunCaseTransform(
  run: Pick<StudioTextAccentRun, 'caseTransform' | 'lowercase'> | undefined
): StudioAccentCaseTransform | undefined {
  if (!run) return undefined;
  if (run.caseTransform === 'upper' || run.caseTransform === 'lower') {
    return run.caseTransform;
  }
  return run.lowercase ? 'lower' : undefined;
}

/**
 * Normalizes, clamps, sorts, and merges adjacent compatible accent runs
 * against the current raw text length.
 */
export function normalizeTextAccentRuns(
  runs: StudioTextAccentRun[] | undefined,
  textLength: number
): StudioTextAccentRun[] {
  if (!runs || runs.length === 0 || textLength <= 0) return [];
  const valid: StudioTextAccentRun[] = [];
  for (const r of runs) {
    if (!r) continue;
    const start = Math.max(0, Math.min(textLength, Math.floor(r.start)));
    const end = Math.max(0, Math.min(textLength, Math.floor(r.end)));
    if (end <= start) continue;
    const entry: StudioTextAccentRun = { start, end };
    if (r.fontFamily) entry.fontFamily = r.fontFamily;
    if (r.psdFontName) entry.psdFontName = r.psdFontName;
    if (r.color) entry.color = r.color;
    const ct = resolveRunCaseTransform(r);
    if (ct) entry.caseTransform = ct;
    valid.push(entry);
  }
  valid.sort((a, b) => a.start - b.start || a.end - b.end);

  const merged: StudioTextAccentRun[] = [];
  for (const cur of valid) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      cur.start <= prev.end &&
      prev.fontFamily === cur.fontFamily &&
      prev.psdFontName === cur.psdFontName &&
      prev.color === cur.color &&
      resolveRunCaseTransform(prev) === resolveRunCaseTransform(cur)
    ) {
      prev.end = Math.max(prev.end, cur.end);
    } else if (prev && cur.start < prev.end) {
      if (cur.end > prev.end) {
        merged.push({ ...cur, start: prev.end });
      }
    } else {
      merged.push({ ...cur });
    }
  }
  return merged;
}

/**
 * Returns true if the UTF-16 character index falls inside any accent run.
 */
export function isIndexInAccentRuns(
  runs: StudioTextAccentRun[] | undefined,
  index: number
): boolean {
  if (!runs || runs.length === 0) return false;
  return runs.some((r) => index >= r.start && index < r.end);
}

/**
 * Returns the effective shared style defaults taken from the first active run.
 */
export function getActiveAccentDefaults(
  runs: StudioTextAccentRun[] | undefined,
  baseStyle: StudioLayerStyle
): {
  fontFamily: StudioFontFamily;
  color: string | undefined;
  caseTransform: StudioAccentCaseTransform | undefined;
} {
  const first = runs && runs.length > 0 ? runs[0] : undefined;
  return {
    fontFamily: first?.fontFamily ?? baseStyle.fontFamily ?? 'dm-serif',
    color: first?.color,
    caseTransform: resolveRunCaseTransform(first),
  };
}

/**
 * Toggles a single character index in or out of `textAccentRuns`, merging
 * adjacent indices into contiguous ranges.
 */
export function toggleAccentCharIndex(
  runs: StudioTextAccentRun[] | undefined,
  textLength: number,
  charIndex: number,
  defaults: {
    fontFamily?: StudioFontFamily;
    color?: string;
    caseTransform?: StudioAccentCaseTransform;
  }
): StudioTextAccentRun[] {
  const normalized = normalizeTextAccentRuns(runs, textLength);
  if (charIndex < 0 || charIndex >= textLength) return normalized;

  const isSelected = normalized.some((r) => charIndex >= r.start && charIndex < r.end);
  if (isSelected) {
    const next: StudioTextAccentRun[] = [];
    for (const r of normalized) {
      if (charIndex < r.start || charIndex >= r.end) {
        next.push(r);
      } else {
        if (charIndex > r.start) {
          next.push({ ...r, end: charIndex });
        }
        if (charIndex + 1 < r.end) {
          next.push({ ...r, start: charIndex + 1 });
        }
      }
    }
    return normalizeTextAccentRuns(next, textLength);
  }

  const addition: StudioTextAccentRun = {
    start: charIndex,
    end: charIndex + 1,
    ...(defaults.fontFamily ? { fontFamily: defaults.fontFamily } : {}),
    ...(defaults.color ? { color: defaults.color } : {}),
    ...(defaults.caseTransform ? { caseTransform: defaults.caseTransform } : {}),
  };
  return normalizeTextAccentRuns([...normalized, addition], textLength);
}

/**
 * Applies partial style updates (`fontFamily`, `color`, `caseTransform`) to all active accent runs.
 */
export function patchAllAccentRuns(
  runs: StudioTextAccentRun[] | undefined,
  textLength: number,
  patch: {
    fontFamily?: StudioFontFamily | null;
    color?: string | null;
    caseTransform?: StudioAccentCaseTransform | null;
  }
): StudioTextAccentRun[] {
  const normalized = normalizeTextAccentRuns(runs, textLength);
  return normalizeTextAccentRuns(
    normalized.map((r) => {
      const next: StudioTextAccentRun = { start: r.start, end: r.end };
      const ff = patch.fontFamily === undefined ? r.fontFamily : patch.fontFamily ?? undefined;
      const psdFont = patch.fontFamily === undefined ? r.psdFontName : undefined;
      const col = patch.color === undefined ? r.color : patch.color ?? undefined;
      const ct =
        patch.caseTransform === undefined
          ? resolveRunCaseTransform(r)
          : patch.caseTransform ?? undefined;
      if (ff) next.fontFamily = ff;
      if (psdFont) next.psdFontName = psdFont;
      if (col) next.color = col;
      if (ct) next.caseTransform = ct;
      return next;
    }),
    textLength
  );
}

/**
 * Splits a raw text string into ordered contiguous styled segments
 * respecting `uppercase` on base text and optional `caseTransform` on accent runs.
 */
export function buildStyledTextSegments(
  rawText: string,
  style: StudioLayerStyle
): StudioTextSegment[] {
  const runs = normalizeTextAccentRuns(style.textAccentRuns, rawText.length);
  if (runs.length === 0) {
    const out = style.uppercase ? rawText.toUpperCase() : rawText;
    return [
      {
        text: out,
        isAccent: false,
        start: 0,
        end: rawText.length,
      },
    ];
  }

  const segments: StudioTextSegment[] = [];
  let cursor = 0;
  for (const run of runs) {
    if (run.start > cursor) {
      const slice = rawText.slice(cursor, run.start);
      segments.push({
        text: style.uppercase ? slice.toUpperCase() : slice,
        isAccent: false,
        start: cursor,
        end: run.start,
      });
    }
    const accentRaw = rawText.slice(run.start, run.end);
    const ct = resolveRunCaseTransform(run);
    const accentText =
      ct === 'upper'
        ? accentRaw.toUpperCase()
        : ct === 'lower'
          ? accentRaw.toLowerCase()
          : style.uppercase
            ? accentRaw.toUpperCase()
            : accentRaw;
    segments.push({
      text: accentText,
      fontFamily: run.fontFamily,
      color: run.color,
      caseTransform: ct,
      lowercase: ct === 'lower',
      isAccent: true,
      start: run.start,
      end: run.end,
    });
    cursor = run.end;
  }

  if (cursor < rawText.length) {
    const tail = rawText.slice(cursor);
    segments.push({
      text: style.uppercase ? tail.toUpperCase() : tail,
      isAccent: false,
      start: cursor,
      end: rawText.length,
    });
  }

  return segments;
}

/**
 * Splits styled segments by explicit newline (`\n`) boundaries so Canvas 2D
 * can render each line with mixed fonts and exact horizontal alignment.
 */
export function splitSegmentsByNewline(
  segments: StudioTextSegment[]
): StudioTextSegment[][] {
  const lines: StudioTextSegment[][] = [[]];
  for (const seg of segments) {
    const parts = seg.text.split('\n');
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) lines.push([]);
      if (parts[i].length > 0) {
        lines[lines.length - 1].push({
          ...seg,
          text: parts[i],
        });
      }
    }
  }
  return lines;
}

/**
 * Quick helper to check whether a style currently carries any active accent runs.
 */
export function hasTextAccentRuns(style: StudioLayerStyle | undefined): boolean {
  return Boolean(style?.textAccentRuns && style.textAccentRuns.length > 0);
}
