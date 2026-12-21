import type { SlideAlignment, Song, SongSlide } from '../types/worship';
import {
  extractMusicMetadataFromRaw,
  hasChordsInRawText,
  parseRawLyricsToSlides,
  sanitizeProjectionSlideText,
  stripChordsFromRawLyrics,
  stripTablaturesFromRawLyrics,
} from './typographyEngine';

export interface ImportBatchResult {
  songs: Song[];
  skipped: number;
  errors: string[];
}

function makeSongId(seed: string): string {
  const slug = seed
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);
  return `song-${slug || 'import'}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

function parseOpenLyricsXml(xmlText: string, fallbackTitle: string): Song | null {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'application/xml');
    if (doc.querySelector('parsererror')) return null;

    const titleEl = doc.querySelector('titles > title');
    const authorEl = doc.querySelector('authors > author');
    const title = titleEl?.textContent?.trim() || fallbackTitle;
    const artist = authorEl?.textContent?.trim() || 'Importado (OpenLyrics)';

    const verseEls = Array.from(doc.querySelectorAll('lyrics > verse'));
    const rawBlocks: string[] = [];

    for (const verse of verseEls) {
      const name = verse.getAttribute('name') || '';
      if (name) {
        rawBlocks.push(`[${name}]`);
      }
      const linesEls = Array.from(verse.querySelectorAll('lines'));
      for (const lineEl of linesEls) {
        const parts: string[] = [];
        const walkNodes = (node: Node) => {
          if (node.nodeType === Node.TEXT_NODE) {
            parts.push(node.textContent ?? '');
          } else if (node.nodeType === Node.ELEMENT_NODE) {
            const tag = (node as Element).tagName.toLowerCase();
            if (tag === 'br') {
              parts.push('\n');
            } else {
              node.childNodes.forEach(walkNodes);
            }
          }
        };
        lineEl.childNodes.forEach(walkNodes);
        const cleaned = parts.join('').trim();
        if (cleaned) rawBlocks.push(cleaned);
      }
    }

    const slides = parseRawLyricsToSlides(rawBlocks.join('\n'), { stripChords: true });
    if (slides.length === 0) return null;

    return {
      id: makeSongId(title),
      title,
      artist,
      slides,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

function parseJsonImport(jsonText: string, fallbackTitle: string): Song[] {
  const parsed = JSON.parse(jsonText) as unknown;
  const items: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { songs?: unknown[] }).songs)
      ? (parsed as { songs: unknown[] }).songs
      : [parsed];

  const out: Song[] = [];

  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const title = String(record.title ?? record.name ?? record.titulo ?? fallbackTitle).trim();
    const artist = String(record.artist ?? record.author ?? record.artista ?? 'Importado').trim();

    if (Array.isArray(record.slides) && record.slides.length > 0) {
      const slides: SongSlide[] = record.slides
        .map((sl, idx): SongSlide | null => {
          if (typeof sl === 'string') {
            const cleanedText = sanitizeProjectionSlideText(sl);
            if (!cleanedText) return null;
            return {
              id: `imp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
              text: cleanedText,
              alignment: 'auto',
            };
          }
          if (sl && typeof sl === 'object') {
            const obj = sl as Record<string, unknown>;
            const rawText = String(obj.text ?? obj.lyrics ?? '').trim();
            const text = sanitizeProjectionSlideText(rawText);
            if (!text) return null;
            const alignment: SlideAlignment =
              obj.alignment === 'center' || obj.alignment === 'left' || obj.alignment === 'auto'
                ? obj.alignment
                : 'auto';
            return {
              id: String(obj.id ?? `imp-${Date.now()}-${idx}`),
              text,
              section: obj.section ? String(obj.section) : undefined,
              emphasisIndex: typeof obj.emphasisIndex === 'number' ? obj.emphasisIndex : undefined,
              alignment,
            };
          }
          return null;
        })
        .filter((s): s is SongSlide => Boolean(s && s.text));

      if (slides.length > 0) {
        out.push({
          id: makeSongId(title),
          title,
          artist,
          musicalKey: record.musicalKey ? String(record.musicalKey) : undefined,
          originalKey: record.originalKey
            ? String(record.originalKey)
            : record.musicalKey
              ? String(record.musicalKey)
              : undefined,
          chordSheet: typeof record.chordSheet === 'string' && record.chordSheet.trim() ? record.chordSheet : undefined,
          bpm: typeof record.bpm === 'number' ? record.bpm : undefined,
          slides,
          updatedAt: Date.now(),
        });
      }
      continue;
    }

    // Holyrics / generic JSON with lyrics string
    const rawLyrics = String(record.lyrics ?? record.letra ?? record.text ?? '').trim();
    if (rawLyrics) {
      const withoutTabs = stripTablaturesFromRawLyrics(rawLyrics);
      const cleanSource = stripChordsFromRawLyrics(withoutTabs);
      const containsChords = hasChordsInRawText(withoutTabs);
      const meta = extractMusicMetadataFromRaw(rawLyrics);
      const slides = parseRawLyricsToSlides(cleanSource, { stripChords: true }).map(
        ({ chords: _c, chordLines: _cl, ...rest }) => rest
      );
      if (slides.length > 0) {
        out.push({
          id: makeSongId(title),
          title,
          artist,
          musicalKey: record.musicalKey ? String(record.musicalKey) : meta.musicalKey,
          originalKey: record.musicalKey ? String(record.musicalKey) : meta.musicalKey,
          bpm: typeof record.bpm === 'number' ? record.bpm : meta.bpm,
          sourceLyrics: cleanSource || undefined,
          chordSheet:
            typeof record.chordSheet === 'string' && record.chordSheet.trim()
              ? record.chordSheet
              : containsChords
                ? withoutTabs.replace(/\r\n/g, '\n').replace(/^\s*\n+|\s+$/g, '')
                : undefined,
          slides,
          updatedAt: Date.now(),
        });
      }
    }
  }

  return out;
}

function parsePlainTextSong(text: string, fileName: string): Song | null {
  const baseName = fileName.replace(/\.[^.]+$/, '').trim();
  const dashSplit = baseName.split(/\s+[-–]\s+/);
  let title = baseName || 'Música Importada';
  let artist = 'Importado (.txt)';

  if (dashSplit.length >= 2) {
    title = dashSplit[0].trim();
    artist = dashSplit.slice(1).join(' - ').trim();
  }

  const withoutTabs = stripTablaturesFromRawLyrics(text);
  const cleanSource = stripChordsFromRawLyrics(withoutTabs);
  const containsChords = hasChordsInRawText(withoutTabs);
  const meta = extractMusicMetadataFromRaw(text);
  const slides = parseRawLyricsToSlides(cleanSource, { stripChords: true }).map(
    ({ chords: _c, chordLines: _cl, ...rest }) => rest
  );
  if (slides.length === 0) return null;

  return {
    id: makeSongId(title),
    title,
    artist,
    musicalKey: meta.musicalKey,
    originalKey: meta.musicalKey,
    bpm: meta.bpm,
    sourceLyrics: cleanSource || undefined,
    chordSheet: containsChords
      ? withoutTabs.replace(/\r\n/g, '\n').replace(/^\s*\n+|\s+$/g, '') || undefined
      : undefined,
    slides,
    updatedAt: Date.now(),
  };
}

export async function importSongFiles(files: FileList | File[]): Promise<ImportBatchResult> {
  const list = Array.from(files);
  const songs: Song[] = [];
  const errors: string[] = [];
  let skipped = 0;

  for (const file of list) {
    try {
      const text = await file.text();
      const lower = file.name.toLowerCase();

      if (lower.endsWith('.json')) {
        const parsed = parseJsonImport(text, file.name.replace(/\.json$/i, ''));
        if (parsed.length > 0) {
          songs.push(...parsed);
        } else {
          skipped++;
        }
      } else if (lower.endsWith('.xml')) {
        const parsed = parseOpenLyricsXml(text, file.name.replace(/\.xml$/i, ''));
        if (parsed) {
          songs.push(parsed);
        } else {
          skipped++;
        }
      } else {
        // .txt, .sng, .cho, .pro
        const parsed = parsePlainTextSong(text, file.name);
        if (parsed) {
          songs.push(parsed);
        } else {
          skipped++;
        }
      }
    } catch {
      errors.push(`Não foi possível ler "${file.name}".`);
    }
  }

  return { songs, skipped, errors };
}

export function exportLibraryToJson(songs: Song[]) {
  const payload = {
    app: 'Lumina Worship',
    exportedAt: new Date().toISOString(),
    version: 1,
    songs,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lumina-acervo-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
