import { useCallback, useEffect, useState } from 'react';
import type { BibleTranslation } from '../types/worship';

export interface FavoriteBibleVerse {
  id: string; // `${bookId}:${chapter}:${verse}`
  bookId: number;
  bookName: string;
  abbrev: string;
  chapter: number;
  verse: number;
  text: string;
  translation: BibleTranslation;
  savedAt: number;
}

export interface WorshipFavoritesState {
  themes: string[];
  customMediaBg: string[];
  typography: string[];
  songs: string[];
  mediaItems: string[];
  sermonDecks: string[];
  notices: string[];
  bibleBooks: number[];
  bibleVerses: FavoriteBibleVerse[];
}

const STORAGE_KEY = 'lumina-worship-favorites-v1';
const SYNC_EVENT = 'lumina:favorites-updated';

const EMPTY_FAVORITES: WorshipFavoritesState = {
  themes: [],
  customMediaBg: [],
  typography: [],
  songs: [],
  mediaItems: [],
  sermonDecks: [],
  notices: [],
  bibleBooks: [],
  bibleVerses: [],
};

function loadFavorites(): WorshipFavoritesState {
  if (typeof window === 'undefined') return EMPTY_FAVORITES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_FAVORITES;
    const parsed = JSON.parse(raw) as Partial<WorshipFavoritesState> | null;
    if (!parsed || typeof parsed !== 'object') return EMPTY_FAVORITES;
    return {
      themes: Array.isArray(parsed.themes) ? parsed.themes.filter((x): x is string => typeof x === 'string') : [],
      customMediaBg: Array.isArray(parsed.customMediaBg)
        ? parsed.customMediaBg.filter((x): x is string => typeof x === 'string')
        : [],
      typography: Array.isArray(parsed.typography)
        ? parsed.typography.filter((x): x is string => typeof x === 'string')
        : [],
      songs: Array.isArray(parsed.songs) ? parsed.songs.filter((x): x is string => typeof x === 'string') : [],
      mediaItems: Array.isArray(parsed.mediaItems)
        ? parsed.mediaItems.filter((x): x is string => typeof x === 'string')
        : [],
      sermonDecks: Array.isArray(parsed.sermonDecks)
        ? parsed.sermonDecks.filter((x): x is string => typeof x === 'string')
        : [],
      notices: Array.isArray(parsed.notices)
        ? parsed.notices.filter((x): x is string => typeof x === 'string')
        : [],
      bibleBooks: Array.isArray(parsed.bibleBooks)
        ? parsed.bibleBooks.filter((x): x is number => typeof x === 'number')
        : [],
      bibleVerses: Array.isArray(parsed.bibleVerses) ? parsed.bibleVerses : [],
    };
  } catch {
    return EMPTY_FAVORITES;
  }
}

function persistFavorites(next: WorshipFavoritesState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: next }));
  } catch {
    // ignore storage quota errors
  }
}

type StringListKey =
  | 'themes'
  | 'customMediaBg'
  | 'typography'
  | 'songs'
  | 'mediaItems'
  | 'sermonDecks'
  | 'notices';

export function useFavorites() {
  const [favorites, setFavorites] = useState<WorshipFavoritesState>(() => loadFavorites());

  useEffect(() => {
    const handleSync = (ev: Event) => {
      const detail = (ev as CustomEvent<WorshipFavoritesState>).detail;
      if (detail) {
        setFavorites(detail);
      } else {
        setFavorites(loadFavorites());
      }
    };
    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === STORAGE_KEY) {
        setFavorites(loadFavorites());
      }
    };
    window.addEventListener(SYNC_EVENT, handleSync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(SYNC_EVENT, handleSync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const updateFavorites = useCallback(
    (updater: (prev: WorshipFavoritesState) => WorshipFavoritesState) => {
      setFavorites((prev) => {
        const next = updater(prev);
        persistFavorites(next);
        return next;
      });
    },
    []
  );

  const toggleStringFavorite = useCallback(
    (bucket: StringListKey, id: string) => {
      updateFavorites((prev) => {
        const current = prev[bucket];
        const exists = current.includes(id);
        return {
          ...prev,
          [bucket]: exists ? current.filter((item) => item !== id) : [id, ...current],
        };
      });
    },
    [updateFavorites]
  );

  const toggleBibleBookFavorite = useCallback(
    (bookId: number) => {
      updateFavorites((prev) => {
        const exists = prev.bibleBooks.includes(bookId);
        return {
          ...prev,
          bibleBooks: exists
            ? prev.bibleBooks.filter((id) => id !== bookId)
            : [bookId, ...prev.bibleBooks],
        };
      });
    },
    [updateFavorites]
  );

  const toggleBibleVerseFavorite = useCallback(
    (entry: Omit<FavoriteBibleVerse, 'id' | 'savedAt'>) => {
      const id = `${entry.bookId}:${entry.chapter}:${entry.verse}`;
      updateFavorites((prev) => {
        const exists = prev.bibleVerses.some((v) => v.id === id);
        return {
          ...prev,
          bibleVerses: exists
            ? prev.bibleVerses.filter((v) => v.id !== id)
            : [{ ...entry, id, savedAt: Date.now() }, ...prev.bibleVerses],
        };
      });
    },
    [updateFavorites]
  );

  return {
    favorites,
    toggleThemeFavorite: useCallback((id: string) => toggleStringFavorite('themes', id), [toggleStringFavorite]),
    toggleCustomMediaBgFavorite: useCallback(
      (id: string) => toggleStringFavorite('customMediaBg', id),
      [toggleStringFavorite]
    ),
    toggleTypographyFavorite: useCallback(
      (id: string) => toggleStringFavorite('typography', id),
      [toggleStringFavorite]
    ),
    toggleSongFavorite: useCallback((id: string) => toggleStringFavorite('songs', id), [toggleStringFavorite]),
    toggleMediaItemFavorite: useCallback(
      (id: string) => toggleStringFavorite('mediaItems', id),
      [toggleStringFavorite]
    ),
    toggleSermonDeckFavorite: useCallback(
      (id: string) => toggleStringFavorite('sermonDecks', id),
      [toggleStringFavorite]
    ),
    toggleNoticeFavorite: useCallback(
      (id: string) => toggleStringFavorite('notices', id),
      [toggleStringFavorite]
    ),
    toggleBibleBookFavorite,
    toggleBibleVerseFavorite,
  };
}
