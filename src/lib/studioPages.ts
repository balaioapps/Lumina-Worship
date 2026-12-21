import type { StudioArt, StudioArtPage } from '../types/studio';

function cloneDeep<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function makePageId(): string {
  return `pg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Returns the ordered list of carousel pages for any StudioArt.
 * Legacy single-page arts (without `pages`) automatically expose 1 virtual page.
 */
export function getArtPages(art: StudioArt): StudioArtPage[] {
  if (art.pages && art.pages.length > 0) {
    const activeId = getActivePageId(art);
    return art.pages.map((p) =>
      p.id === activeId
        ? { ...p, background: art.background, layers: art.layers }
        : p
    );
  }
  return [
    {
      id: art.activePageId ?? 'pg-1',
      name: 'Página 1',
      background: art.background,
      layers: art.layers,
    },
  ];
}

export function getActivePageId(art: StudioArt): string {
  if (art.pages && art.pages.length > 0) {
    if (art.activePageId && art.pages.some((p) => p.id === art.activePageId)) {
      return art.activePageId;
    }
    return art.pages[0].id;
  }
  return art.activePageId ?? 'pg-1';
}

/**
 * Synchronizes top-level background/layers into the matching page snapshot.
 */
export function syncActivePage(art: StudioArt): StudioArt {
  if (!art.pages || art.pages.length === 0) return art;
  const activeId = getActivePageId(art);
  const nextPages = art.pages.map((p) =>
    p.id === activeId
      ? { ...p, background: cloneDeep(art.background), layers: cloneDeep(art.layers) }
      : p
  );
  return { ...art, activePageId: activeId, pages: nextPages };
}

/**
 * Builds a standalone StudioArt representing a specific carousel page (for thumbnails & export).
 */
export function buildArtForPage(art: StudioArt, page: StudioArtPage): StudioArt {
  return {
    ...art,
    background: page.background,
    layers: page.layers,
  };
}

export function selectArtPage(art: StudioArt, pageId: string): StudioArt {
  const synced = syncActivePage(art);
  const pages = getArtPages(synced);
  const target = pages.find((p) => p.id === pageId);
  if (!target) return art;
  return {
    ...synced,
    activePageId: target.id,
    background: cloneDeep(target.background),
    layers: cloneDeep(target.layers),
    pages,
    updatedAt: Date.now(),
  };
}

export function addArtPage(art: StudioArt): StudioArt {
  const synced = syncActivePage(art);
  const pages = getArtPages(synced).map((p) => cloneDeep(p));
  const nextPage: StudioArtPage = {
    id: makePageId(),
    name: `Página ${pages.length + 1}`,
    background: cloneDeep(art.background),
    layers: [],
  };
  const nextPages = [...pages, nextPage];
  return {
    ...synced,
    activePageId: nextPage.id,
    background: cloneDeep(nextPage.background),
    layers: [],
    pages: nextPages,
    updatedAt: Date.now(),
  };
}

export function duplicateArtPage(art: StudioArt, sourcePageId?: string): StudioArt {
  const synced = syncActivePage(art);
  const pages = getArtPages(synced).map((p) => cloneDeep(p));
  const targetId = sourcePageId ?? getActivePageId(synced);
  const idx = pages.findIndex((p) => p.id === targetId);
  const source = pages[idx >= 0 ? idx : pages.length - 1];
  const clonedLayers = source.layers.map((ly) => ({
    ...cloneDeep(ly),
    id: `ly-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  }));
  const nextPage: StudioArtPage = {
    id: makePageId(),
    name: `Página ${pages.length + 1}`,
    background: cloneDeep(source.background),
    layers: clonedLayers,
  };
  const insertAt = idx >= 0 ? idx + 1 : pages.length;
  const nextPages = [...pages.slice(0, insertAt), nextPage, ...pages.slice(insertAt)];
  return {
    ...synced,
    activePageId: nextPage.id,
    background: cloneDeep(nextPage.background),
    layers: cloneDeep(nextPage.layers),
    pages: nextPages,
    updatedAt: Date.now(),
  };
}

export function moveArtPage(art: StudioArt, pageId: string, dir: 'left' | 'right'): StudioArt {
  const synced = syncActivePage(art);
  const pages = getArtPages(synced).map((p) => cloneDeep(p));
  const idx = pages.findIndex((p) => p.id === pageId);
  if (idx < 0) return art;
  const targetIdx = dir === 'left' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= pages.length) return art;
  [pages[idx], pages[targetIdx]] = [pages[targetIdx], pages[idx]];
  return {
    ...synced,
    pages,
    updatedAt: Date.now(),
  };
}

export function deleteArtPage(art: StudioArt, pageId: string): StudioArt {
  const synced = syncActivePage(art);
  const pages = getArtPages(synced).map((p) => cloneDeep(p));
  if (pages.length <= 1) return art;
  const idx = pages.findIndex((p) => p.id === pageId);
  if (idx < 0) return art;
  const remaining = pages.filter((p) => p.id !== pageId);
  const activeId = getActivePageId(synced);
  const nextActive =
    activeId === pageId
      ? remaining[Math.min(idx, remaining.length - 1)]
      : remaining.find((p) => p.id === activeId) ?? remaining[0];
  return {
    ...synced,
    activePageId: nextActive.id,
    background: cloneDeep(nextActive.background),
    layers: cloneDeep(nextActive.layers),
    pages: remaining,
    updatedAt: Date.now(),
  };
}
