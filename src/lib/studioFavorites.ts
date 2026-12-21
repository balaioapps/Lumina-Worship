import { useCallback, useEffect, useState } from 'react';

export type StudioFavoriteBucket =
  | 'templates'
  | 'backgrounds'
  | 'patterns'
  | 'palettes'
  | 'fonts'
  | 'textStyles'
  | 'graphics';

export type StudioFavoritesMap = Record<StudioFavoriteBucket, string[]>;

const STORAGE_KEY = 'lumina_studio_favorites_v1';
const CHANGE_EVENT = 'lumina:studio-favorites-changed';

const EMPTY_FAVORITES: StudioFavoritesMap = {
  templates: [],
  backgrounds: [],
  patterns: [],
  palettes: [],
  fonts: [],
  textStyles: [],
  graphics: [],
};

export function loadStudioFavorites(): StudioFavoritesMap {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY_FAVORITES };
    const parsed = JSON.parse(raw) as Partial<StudioFavoritesMap>;
    return {
      templates: Array.isArray(parsed.templates) ? parsed.templates : [],
      backgrounds: Array.isArray(parsed.backgrounds) ? parsed.backgrounds : [],
      patterns: Array.isArray(parsed.patterns) ? parsed.patterns : [],
      palettes: Array.isArray(parsed.palettes) ? parsed.palettes : [],
      fonts: Array.isArray(parsed.fonts) ? parsed.fonts : [],
      textStyles: Array.isArray(parsed.textStyles) ? parsed.textStyles : [],
      graphics: Array.isArray(parsed.graphics) ? parsed.graphics : [],
    };
  } catch {
    return { ...EMPTY_FAVORITES };
  }
}

export function saveStudioFavorites(next: StudioFavoritesMap): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: next }));
  } catch {
    // ignore storage quota failures
  }
}

export function toggleStudioFavorite(bucket: StudioFavoriteBucket, id: string): StudioFavoritesMap {
  const current = loadStudioFavorites();
  const list = current[bucket];
  const exists = list.includes(id);
  const updated: StudioFavoritesMap = {
    ...current,
    [bucket]: exists ? list.filter((item) => item !== id) : [id, ...list],
  };
  saveStudioFavorites(updated);
  return updated;
}

export function useStudioFavorites() {
  const [favorites, setFavorites] = useState<StudioFavoritesMap>(() => loadStudioFavorites());

  useEffect(() => {
    const onCustom = (ev: Event) => {
      const detail = (ev as CustomEvent<StudioFavoritesMap>).detail;
      if (detail) setFavorites(detail);
      else setFavorites(loadStudioFavorites());
    };
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === STORAGE_KEY) setFavorites(loadStudioFavorites());
    };
    window.addEventListener(CHANGE_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const toggle = useCallback((bucket: StudioFavoriteBucket, id: string) => {
    const next = toggleStudioFavorite(bucket, id);
    setFavorites(next);
  }, []);

  const isFavorite = useCallback(
    (bucket: StudioFavoriteBucket, id: string) => favorites[bucket].includes(id),
    [favorites]
  );

  return { favorites, toggle, isFavorite };
}
