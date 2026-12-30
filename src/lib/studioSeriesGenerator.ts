import { magicResizeArt } from './studioMagicResize';
import { syncActivePage } from './studioPages';
import type { StudioArt, StudioArtRecord, StudioFormat } from '../types/studio';

export interface SeriesBatchOptions {
  baseArt: StudioArt;
  /** Each non-empty line creates a duplicate art updating the primary title layer */
  entries: string[];
  /** Optional formats to generate per entry (defaults to [baseArt.format]) */
  formats: StudioFormat[];
  /** Folder ID where generated arts should be grouped */
  folderId: string | null;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function findPrimaryTitleLayerId(art: StudioArt): string | null {
  const textLayers = art.layers.filter((l) => l.kind === 'text' && l.visible && (l.text ?? '').trim());
  if (textLayers.length === 0) return null;
  const sorted = [...textLayers].sort(
    (a, b) => (b.style.fontSizeCqw ?? 0) - (a.style.fontSizeCqw ?? 0)
  );
  return sorted[0].id;
}

function findSubtitleLayerId(art: StudioArt, titleId: string | null): string | null {
  const candidates = art.layers.filter(
    (l) => l.kind === 'text' && l.id !== titleId && l.visible && (l.text ?? '').trim()
  );
  if (candidates.length === 0) return null;
  const sorted = [...candidates].sort(
    (a, b) => (b.style.fontSizeCqw ?? 0) - (a.style.fontSizeCqw ?? 0)
  );
  return sorted[0].id;
}

/**
 * Generates up to 24 arts in one batch from a base art:
 * supports "Title | Subtitle/Date" per line and/or multi-format packs (4:5, 9:16, 16:9, 1:1).
 */
export function generateArtSeriesBatch(opts: SeriesBatchOptions): StudioArtRecord[] {
  const { baseArt, entries, formats, folderId } = opts;
  const cleanEntries = entries
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 20);
  const targetFormats: StudioFormat[] =
    formats.length > 0 ? Array.from(new Set(formats)) : [baseArt.format];

  const rows = cleanEntries.length > 0 ? cleanEntries : [baseArt.name];
  const created: StudioArtRecord[] = [];
  const now = Date.now();
  const maxTotal = 24;

  for (let i = 0; i < rows.length && created.length < maxTotal; i++) {
    const rawLine = rows[i];
    const parts = rawLine.split('|').map((p) => p.trim());
    const nextTitle = parts[0] || baseArt.name;
    const nextSub = parts[1] || null;

    for (const fmt of targetFormats) {
      if (created.length >= maxTotal) break;
      const cloned: StudioArt = JSON.parse(JSON.stringify(baseArt)) as StudioArt;
      const resized = fmt !== baseArt.format ? magicResizeArt(cloned, fmt) : cloned;

      const titleId = findPrimaryTitleLayerId(resized);
      const subId = findSubtitleLayerId(resized, titleId);
      const artId = uid('art');

      const groupMap = new Map<string, string>();
      const layers = resized.layers.map((l, idx) => {
        let nextGroup = l.groupId;
        if (l.groupId) {
          if (!groupMap.has(l.groupId)) {
            groupMap.set(l.groupId, `grp-${now.toString(36)}-${i}-${idx}`);
          }
          nextGroup = groupMap.get(l.groupId);
        }
        let nextText = l.text;
        if (cleanEntries.length > 0 && l.id === titleId) {
          nextText = nextTitle;
        } else if (nextSub && l.id === subId) {
          nextText = nextSub;
        }
        return {
          ...l,
          id: uid('ly'),
          groupId: nextGroup,
          text: nextText,
        };
      });

      const fmtSuffix = targetFormats.length > 1 ? ` · ${fmt}` : '';
      let nextPages = resized.pages;
      let nextActivePageId = resized.activePageId;
      if (resized.pages && resized.pages.length > 0) {
        const activeIdx = Math.max(
          0,
          resized.pages.findIndex((p) => p.id === resized.activePageId)
        );
        nextPages = resized.pages.map((pg, pIdx) => {
          const newPgId = uid('pg');
          if (pIdx === activeIdx) {
            nextActivePageId = newPgId;
            return { ...pg, id: newPgId, layers };
          }
          const pgGroupMap = new Map<string, string>();
          return {
            ...pg,
            id: newPgId,
            layers: pg.layers.map((pl, lIdx) => {
              let pgGroup = pl.groupId;
              if (pl.groupId) {
                if (!pgGroupMap.has(pl.groupId)) {
                  pgGroupMap.set(pl.groupId, `grp-${now.toString(36)}-${i}-${pIdx}-${lIdx}`);
                }
                pgGroup = pgGroupMap.get(pl.groupId);
              }
              return { ...pl, id: uid('ly'), groupId: pgGroup };
            }),
          };
        });
      }

      const nextArt: StudioArt = syncActivePage({
        ...resized,
        id: artId,
        name: `${nextTitle}${fmtSuffix}`,
        folderId,
        layers,
        pages: nextPages,
        activePageId: nextActivePageId,
        createdAt: now + created.length,
        updatedAt: now + created.length,
      });

      created.push({
        id: artId,
        published: nextArt,
        draft: JSON.parse(JSON.stringify(nextArt)) as StudioArt,
        publishedAt: null,
        updatedAt: nextArt.updatedAt,
      });
    }
  }

  return created;
}
