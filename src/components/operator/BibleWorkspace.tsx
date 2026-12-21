import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns2,
  CornerDownLeft,
  Grid3X3,
  HardDriveDownload,
  Hash,
  ListPlus,
  Loader2,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Search,
  SplitSquareHorizontal,
  Star,
  X,
} from 'lucide-react';
import {
  BIBLE_BOOKS,
  formatBibleReferenceLabel,
  getBibleBookById,
  parseBibleReference,
  parsePendingNumbers,
} from '../../data/bibleBooks';
import {
  BIBLE_TRANSLATIONS,
  EXTRA_BIBLE_TRANSLATIONS,
  PRIMARY_BIBLE_TRANSLATIONS,
} from '../../data/bibleTranslations';
import {
  fetchBibleChapter,
  getOfflineBibleStatusMap,
  isTranslationOfflineReady,
  searchOfflineBible,
} from '../../data/offlineBible';
import {
  DEFAULT_BIBLE_THEME_ID,
  getBibleThemePresets,
  getThemeById,
} from '../../data/themes';
import { useFavorites } from '../../hooks/useFavorites';
import { getHighlightSegments, normalizeBibleText } from '../../lib/bibleHighlight';
import { splitBibleTextIntoParts } from '../../lib/biblePagination';
import { ThemePresetArtwork } from './BackgroundVisualPreview';
import { OfflineBibleManagerModal } from './OfflineBibleManagerModal';
import type { BibleTranslation, BibleVerse, LiveOutputState } from '../../types/worship';

interface BibleWorkspaceProps {
  liveState: LiveOutputState;
  onProjectBible: (payload: {
    translation: BibleTranslation;
    bookId: number;
    bookName: string;
    chapter: number;
    startVerse: number;
    endVerse: number;
    text: string;
    nextPreview?: string | null;
    secondaryTranslation?: BibleTranslation;
    secondaryText?: string;
  }) => void;
  onAddBibleToService: (payload: {
    bookId: number;
    bookName: string;
    chapter: number;
    verse: number;
    translation: BibleTranslation;
  }) => void;
  initialSelection?: {
    bookId: number;
    chapter: number;
    verse?: number;
    translation?: BibleTranslation;
  } | null;
  onChapterLoaded?: (payload: {
    translation: BibleTranslation;
    bookId: number;
    bookName: string;
    chapter: number;
    verses: BibleVerse[];
    secondaryTranslation?: BibleTranslation;
    secondaryVerses?: BibleVerse[];
  }) => void;
  onToggleAutoSplit: () => void;
  onSelectBibleTheme?: (themeId: string) => void;
  isBasicMode?: boolean;
  showCompareAndSplit?: boolean;
  showOfflineManager?: boolean;
}

interface KeywordSearchResult {
  bookId: number;
  chapter: number;
  verse: number;
  text: string;
}

interface RecentPassage {
  bookId: number;
  chapter: number;
  verse?: number;
}

interface PendingVerseAction {
  startVerse: number;
  endVerse: number;
  project: boolean;
}

const TRANSLATIONS = BIBLE_TRANSLATIONS;

function getDefaultSecondary(primary: BibleTranslation): BibleTranslation {
  if (primary === 'NVI') return 'NVT';
  if (primary === 'ACF' || primary === 'ARC' || primary === 'NAA') return 'NTLH';
  return 'NVI';
}

interface PendingRefState {
  chapter: number | null;
  startVerse: number | null;
  endVerse: number | null;
}

function normalizeSearch(value: string): string {
  return normalizeBibleText(value);
}

function renderHighlightedText(text: string, query: string) {
  const segments = getHighlightSegments(text, query);
  if (segments.length === 1 && !segments[0].match) return text;
  return segments.map((seg, idx) =>
    seg.match ? (
      <mark
        key={idx}
        className="rounded bg-blue-500/25 px-0.5 font-semibold text-blue-950 dark:bg-blue-400/30 dark:text-blue-100"
      >
        {seg.text}
      </mark>
    ) : (
      <span key={idx}>{seg.text}</span>
    )
  );
}

export function BibleWorkspace({
  liveState,
  onProjectBible,
  onAddBibleToService,
  initialSelection,
  onChapterLoaded,
  onToggleAutoSplit,
  onSelectBibleTheme,
  isBasicMode = false,
  showCompareAndSplit,
  showOfflineManager,
}: BibleWorkspaceProps) {
  const canCompareAndSplit = showCompareAndSplit ?? !isBasicMode;
  const canManageOffline = showOfflineManager ?? !isBasicMode;
  const [translation, setTranslation] = useState<BibleTranslation>(
    initialSelection?.translation ?? 'NVI'
  );
  const [compareMode, setCompareMode] = useState<boolean>(
    () => liveState.content.kind === 'bible' && Boolean(liveState.content.secondaryTranslation)
  );
  const [secondaryTranslation, setSecondaryTranslation] = useState<BibleTranslation>(() =>
    liveState.content.kind === 'bible' && liveState.content.secondaryTranslation
      ? liveState.content.secondaryTranslation
      : getDefaultSecondary(initialSelection?.translation ?? 'NVI')
  );
  const [bookId, setBookId] = useState<number>(initialSelection?.bookId ?? 19); // Salmos
  const [chapter, setChapter] = useState<number>(initialSelection?.chapter ?? 23);
  const [navTab, setNavTab] = useState<'books' | 'quickref' | 'chapters' | 'favorites'>('books');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [verseGridExpanded, setVerseGridExpanded] = useState(false);
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'AT' | 'NT' | 'FAV'>('ALL');
  const [bookFilter, setBookFilter] = useState('');
  const [quickQuery, setQuickQuery] = useState('');
  const [chapterFilter, setChapterFilter] = useState('');
  const [chapterGridFilter, setChapterGridFilter] = useState('');
  const [pendingRef, setPendingRef] = useState<PendingRefState>({
    chapter: null,
    startVerse: null,
    endVerse: null,
  });
  const [keywordScope, setKeywordScope] = useState<'ALL' | 'AT' | 'NT'>('ALL');
  const [lastKeywordQuery, setLastKeywordQuery] = useState('');

  const { favorites, toggleBibleBookFavorite, toggleBibleVerseFavorite } = useFavorites();
  const favoriteBookSet = useMemo(() => new Set(favorites.bibleBooks), [favorites.bibleBooks]);
  const favoriteVerseSet = useMemo(
    () => new Set(favorites.bibleVerses.map((v) => v.id)),
    [favorites.bibleVerses]
  );
  const [verses, setVerses] = useState<BibleVerse[]>([]);
  const [secondaryVerses, setSecondaryVerses] = useState<BibleVerse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRangeStart, setSelectedRangeStart] = useState<number | null>(null);
  const [focusedVerse, setFocusedVerse] = useState<number | null>(null);
  const [keywordResults, setKeywordResults] = useState<KeywordSearchResult[] | null>(null);
  const [searchingKeywords, setSearchingKeywords] = useState(false);
  const [offlineModalOpen, setOfflineModalOpen] = useState(false);
  const [offlineReadyCount, setOfflineReadyCount] = useState(0);
  const [recentPassages, setRecentPassages] = useState<RecentPassage[]>([]);
  const [pendingVerseAction, setPendingVerseAction] = useState<PendingVerseAction | null>(
    initialSelection?.verse
      ? { startVerse: initialSelection.verse, endVerse: initialSelection.verse, project: true }
      : null
  );

  const verseRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const quickInputRef = useRef<HTMLInputElement | null>(null);
  const pendingChapterInputRef = useRef<HTMLInputElement | null>(null);

  const activeBook = useMemo(() => getBibleBookById(bookId), [bookId]);
  const liveParsedRef = useMemo(() => parseBibleReference(quickQuery), [quickQuery]);
  const livePendingNumbers = useMemo(() => parsePendingNumbers(quickQuery), [quickQuery]);

  const hasPendingRef = pendingRef.chapter !== null;
  const activePendingSummary = useMemo(() => {
    if (pendingRef.chapter === null) return null;
    if (pendingRef.startVerse && pendingRef.endVerse && pendingRef.endVerse > pendingRef.startVerse) {
      return `Cap. ${pendingRef.chapter}:${pendingRef.startVerse}-${pendingRef.endVerse}`;
    }
    if (pendingRef.startVerse) {
      return `Cap. ${pendingRef.chapter}:${pendingRef.startVerse}`;
    }
    return `Cap. ${pendingRef.chapter}`;
  }, [pendingRef]);

  const recordRecent = useCallback((bId: number, ch: number, verse?: number) => {
    setRecentPassages((prev) => {
      const filtered = prev.filter((p) => !(p.bookId === bId && p.chapter === ch && p.verse === verse));
      return [{ bookId: bId, chapter: ch, verse }, ...filtered].slice(0, 5);
    });
  }, []);

  const scrollToVerse = useCallback((verseNum: number, focusElement = false) => {
    setFocusedVerse(verseNum);
    window.requestAnimationFrame(() => {
      const el = verseRefs.current.get(verseNum);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (focusElement) {
          el.focus({ preventScroll: true });
        }
      }
    });
  }, []);

  useEffect(() => {
    void getOfflineBibleStatusMap().then((map) => {
      setOfflineReadyCount(Object.values(map).filter((m) => m.complete).length);
    });
  }, []);

  useEffect(() => {
    if (initialSelection) {
      if (initialSelection.translation) setTranslation(initialSelection.translation);
      setBookId(initialSelection.bookId);
      setChapter(initialSelection.chapter);
      if (initialSelection.verse) {
        setPendingVerseAction({
          startVerse: initialSelection.verse,
          endVerse: initialSelection.verse,
          project: true,
        });
      }
    }
  }, [initialSelection]);

  const loadChapter = useCallback(
    async (
      tr: BibleTranslation,
      bId: number,
      ch: number,
      dualEnabled: boolean,
      secTr: BibleTranslation,
      autoUpdateLive: boolean
    ) => {
      setLoading(true);
      setError(null);
      try {
        const effectiveSecTr = secTr === tr ? getDefaultSecondary(tr) : secTr;
        const [primaryRes, secondaryRes] = await Promise.all([
          fetchBibleChapter(tr, bId, ch),
          dualEnabled
            ? fetchBibleChapter(effectiveSecTr, bId, ch).catch(() => null)
            : Promise.resolve(null),
        ]);

        const secList = secondaryRes?.verses ?? [];
        setVerses(primaryRes.verses);
        setSecondaryVerses(secList);

        const loadedBook = getBibleBookById(bId);
        onChapterLoaded?.({
          translation: tr,
          bookId: bId,
          bookName: loadedBook.name,
          chapter: ch,
          verses: primaryRes.verses,
          secondaryTranslation: dualEnabled && secList.length > 0 ? effectiveSecTr : undefined,
          secondaryVerses: dualEnabled && secList.length > 0 ? secList : undefined,
        });

        if (
          autoUpdateLive &&
          liveState.content.kind === 'bible' &&
          liveState.content.bookId === bId &&
          liveState.content.chapter === ch
        ) {
          const startV = liveState.content.startVerse;
          const endV = liveState.content.endVerse;
          const matching = primaryRes.verses.filter((v) => v.verse >= startV && v.verse <= endV);
          if (matching.length > 0) {
            const nextV = primaryRes.verses.find((v) => v.verse === endV + 1);
            const secMatching =
              dualEnabled && secList.length > 0
                ? secList.filter((v) => v.verse >= startV && v.verse <= endV)
                : [];
            onProjectBible({
              translation: tr,
              bookId: bId,
              bookName: loadedBook.name,
              chapter: ch,
              startVerse: startV,
              endVerse: endV,
              text: matching.map((v) => v.text).join(' '),
              nextPreview: nextV ? `${loadedBook.abbrev} ${ch}:${nextV.verse} — ${nextV.text}` : null,
              secondaryTranslation:
                dualEnabled && secMatching.length > 0 ? effectiveSecTr : undefined,
              secondaryText:
                dualEnabled && secMatching.length > 0
                  ? secMatching.map((v) => v.text).join(' ')
                  : undefined,
            });
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao carregar capítulo.');
        setVerses([]);
        setSecondaryVerses([]);
      } finally {
        setLoading(false);
      }
    },
    [liveState.content, onProjectBible, onChapterLoaded]
  );

  useEffect(() => {
    setChapterFilter('');
    setFocusedVerse(null);
    verseRefs.current.clear();
    void loadChapter(translation, bookId, chapter, compareMode, secondaryTranslation, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, chapter, translation, compareMode, secondaryTranslation]);

  const projectRange = useCallback(
    (start: number, end: number) => {
      const slice = verses.filter((v) => v.verse >= start && v.verse <= end);
      if (slice.length === 0) return;
      const combinedText = slice.map((v) => v.text).join(' ');
      const nextV = verses.find((v) => v.verse === end + 1);
      const secSlice =
        compareMode && secondaryVerses.length > 0
          ? secondaryVerses.filter((v) => v.verse >= start && v.verse <= end)
          : [];

      onProjectBible({
        translation,
        bookId,
        bookName: activeBook.name,
        chapter,
        startVerse: start,
        endVerse: end,
        text: combinedText,
        nextPreview: nextV ? `${activeBook.abbrev} ${chapter}:${nextV.verse} — ${nextV.text}` : null,
        secondaryTranslation: secSlice.length > 0 ? secondaryTranslation : undefined,
        secondaryText: secSlice.length > 0 ? secSlice.map((v) => v.text).join(' ') : undefined,
      });
      recordRecent(bookId, chapter, start);
    },
    [
      verses,
      compareMode,
      secondaryVerses,
      onProjectBible,
      translation,
      bookId,
      activeBook,
      chapter,
      secondaryTranslation,
      recordRecent,
    ]
  );

  // Execute pending scroll/projection once chapter verses arrive
  useEffect(() => {
    if (!pendingVerseAction || verses.length === 0) return;
    const clampedStart = Math.max(1, Math.min(pendingVerseAction.startVerse, verses[verses.length - 1].verse));
    const clampedEnd = Math.max(
      clampedStart,
      Math.min(pendingVerseAction.endVerse, verses[verses.length - 1].verse)
    );
    scrollToVerse(clampedStart, !pendingVerseAction.project);
    if (pendingVerseAction.project) {
      projectRange(clampedStart, clampedEnd);
    }
    setPendingVerseAction(null);
  }, [pendingVerseAction, verses, scrollToVerse, projectRange]);

  const handleTranslationSwitch = (nextTr: BibleTranslation) => {
    setTranslation(nextTr);
    const nextSec = secondaryTranslation === nextTr ? getDefaultSecondary(nextTr) : secondaryTranslation;
    if (nextSec !== secondaryTranslation) setSecondaryTranslation(nextSec);
    void loadChapter(nextTr, bookId, chapter, compareMode, nextSec, true);
  };

  const handleToggleCompareMode = () => {
    const nextDual = !compareMode;
    const nextSec =
      secondaryTranslation === translation
        ? getDefaultSecondary(translation)
        : secondaryTranslation;
    setSecondaryTranslation(nextSec);
    setCompareMode(nextDual);
    void loadChapter(translation, bookId, chapter, nextDual, nextSec, true);
  };

  const handleSecondarySwitch = (nextSec: BibleTranslation) => {
    setSecondaryTranslation(nextSec);
    void loadChapter(translation, bookId, chapter, true, nextSec, true);
  };

  const jumpToParsedRef = useCallback(
    (parsed: NonNullable<ReturnType<typeof parseBibleReference>>, projectImmediately: boolean) => {
      setKeywordResults(null);
      setChapterFilter('');
      setError(null);
      const sameChapter = parsed.book.id === bookId && parsed.chapter === chapter;
      recordRecent(parsed.book.id, parsed.chapter, parsed.startVerse);

      if (sameChapter && parsed.startVerse) {
        const endV = parsed.endVerse ?? parsed.startVerse;
        scrollToVerse(parsed.startVerse, !projectImmediately);
        if (projectImmediately) {
          projectRange(parsed.startVerse, endV);
        }
        return;
      }

      setBookId(parsed.book.id);
      setChapter(parsed.chapter);
      if (parsed.startVerse) {
        setPendingVerseAction({
          startVerse: parsed.startVerse,
          endVerse: parsed.endVerse ?? parsed.startVerse,
          project: projectImmediately,
        });
      }
    },
    [bookId, chapter, projectRange, recordRecent, scrollToVerse]
  );

  const handleBookSelection = useCallback(
    (book: (typeof BIBLE_BOOKS)[number], fromQuickRefTab = false) => {
      setKeywordResults(null);
      setError(null);
      if (pendingRef.chapter !== null) {
        if (pendingRef.chapter <= book.chapters) {
          jumpToParsedRef(
            {
              book,
              chapter: pendingRef.chapter,
              startVerse: pendingRef.startVerse ?? undefined,
              endVerse: pendingRef.endVerse ?? undefined,
            },
            false
          );
          if (!fromQuickRefTab) {
            setPendingRef({ chapter: null, startVerse: null, endVerse: null });
          }
          return;
        }
        return;
      }

      setBookId(book.id);
      setChapter(1);
      setSelectedRangeStart(null);
      if (book.chapters > 1 && !fromQuickRefTab) {
        setNavTab('chapters');
      }
    },
    [jumpToParsedRef, pendingRef]
  );

  const handleQuickQueryChange = (value: string) => {
    setQuickQuery(value);
    const nums = parsePendingNumbers(value);
    if (nums) {
      setPendingRef({
        chapter: nums.chapter,
        startVerse: nums.startVerse,
        endVerse: nums.endVerse,
      });
    } else if (!value.trim()) {
      setPendingRef({ chapter: null, startVerse: null, endVerse: null });
    }
  };

  const handleQuickSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    if (!trimmed) {
      setKeywordResults(null);
      return;
    }

    // 1. Bidirectional reference parsing (e.g. "Jo 3 16", "3:16 jo", "Sl 23", "Jó 42:5")
    const parsedRef = parseBibleReference(trimmed);
    if (parsedRef) {
      jumpToParsedRef(parsedRef, false);
      return;
    }

    // 2. Numbers-first input (e.g. "3:16", "3 16", "23"): arm pendingRef & open Cap. / Vers. tab
    const nums = parsePendingNumbers(trimmed);
    if (nums) {
      setPendingRef({
        chapter: nums.chapter,
        startVerse: nums.startVerse,
        endVerse: nums.endVerse,
      });
      setSidebarOpen(true);
      setNavTab('quickref');
      setError(null);
      return;
    }

    // 3. Keyword search across active translation (accent-insensitive)
    if (trimmed.length < 3) {
      setError('Digite uma referência (ex: Jo 3 16, 3:16 jo) ou palavra com 3+ letras.');
      return;
    }

    setSearchingKeywords(true);
    setError(null);
    setKeywordScope('ALL');
    setLastKeywordQuery(trimmed);
    try {
      const offlineReady = await isTranslationOfflineReady(translation);
      if (offlineReady) {
        const localResults = await searchOfflineBible(translation, trimmed);
        setKeywordResults(localResults);
        return;
      }

      const resp = await fetch(`/api/bible/search/${translation}?q=${encodeURIComponent(trimmed)}`);
      const data = (await resp.json()) as { results?: KeywordSearchResult[]; error?: string };
      if (!resp.ok) {
        const localFallback = await searchOfflineBible(translation, trimmed);
        if (localFallback.length > 0) {
          setKeywordResults(localFallback);
          return;
        }
        setError(data.error || 'Não foi possível pesquisar na Bíblia.');
        return;
      }
      setKeywordResults(data.results ?? []);
    } catch {
      const localFallback = await searchOfflineBible(translation, trimmed);
      if (localFallback.length > 0) {
        setKeywordResults(localFallback);
      } else {
        setError('Erro ao pesquisar palavras na Bíblia. Baixe a tradução para pesquisa 100% offline.');
      }
    } finally {
      setSearchingKeywords(false);
    }
  };

  const handleVerseClick = (verse: BibleVerse, shiftKey: boolean) => {
    let start = verse.verse;
    let end = verse.verse;

    if (shiftKey && selectedRangeStart !== null) {
      start = Math.min(selectedRangeStart, verse.verse);
      end = Math.max(selectedRangeStart, verse.verse);
    } else {
      setSelectedRangeStart(verse.verse);
    }

    setFocusedVerse(verse.verse);
    projectRange(start, end);
  };

  const handleChapterFilterKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const cleaned = chapterFilter.trim();
    if (/^\d+$/.test(cleaned)) {
      e.preventDefault();
      const vNum = Number(cleaned);
      const found = verses.find((v) => v.verse === vNum);
      if (found) {
        setChapterFilter('');
        scrollToVerse(vNum, true);
      }
    }
  };

  const filteredBooks = useMemo(() => {
    const q = normalizeSearch(bookFilter);
    const list = BIBLE_BOOKS.filter((b) => {
      if (testamentFilter === 'FAV' && !favoriteBookSet.has(b.id)) return false;
      if ((testamentFilter === 'AT' || testamentFilter === 'NT') && b.testament !== testamentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        normalizeSearch(b.name).includes(q) ||
        normalizeSearch(b.abbrev).includes(q) ||
        b.aliases.some((a) => normalizeSearch(a).includes(q))
      );
    });
    return [...list].sort((a, b) => {
      const aFav = favoriteBookSet.has(a.id) ? 1 : 0;
      const bFav = favoriteBookSet.has(b.id) ? 1 : 0;
      return bFav - aFav;
    });
  }, [testamentFilter, bookFilter, favoriteBookSet]);

  const displayedKeywordResults = useMemo(() => {
    if (!keywordResults) return null;
    if (keywordScope === 'ALL') return keywordResults;
    return keywordResults.filter((res) => getBibleBookById(res.bookId).testament === keywordScope);
  }, [keywordResults, keywordScope]);

  const keywordCounts = useMemo(() => {
    if (!keywordResults) return { all: 0, at: 0, nt: 0 };
    let at = 0;
    let nt = 0;
    for (const res of keywordResults) {
      if (getBibleBookById(res.bookId).testament === 'AT') at++;
      else nt++;
    }
    return { all: keywordResults.length, at, nt };
  }, [keywordResults]);

  const displayedVerses = useMemo(() => {
    const q = normalizeSearch(chapterFilter);
    if (!q) return verses;
    if (/^\d+$/.test(q)) {
      return verses.filter((v) => String(v.verse) === q || String(v.verse).startsWith(q));
    }
    return verses.filter((v) => normalizeSearch(v.text).includes(q));
  }, [verses, chapterFilter]);

  const secondaryMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const v of secondaryVerses) {
      map.set(v.verse, v.text);
    }
    return map;
  }, [secondaryVerses]);

  const liveBible = liveState.content.kind === 'bible' ? liveState.content : null;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-studio-bg">
      {/* Top Bible Command Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border bg-studio-panel px-5 py-3">
        <form
          onSubmit={handleQuickSearchSubmit}
          className="flex min-w-[260px] flex-1 items-center gap-2"
        >
          <div className="relative flex-1 max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-subtle" />
            <input
              ref={quickInputRef}
              type="text"
              value={quickQuery}
              onChange={(e) => handleQuickQueryChange(e.target.value)}
              placeholder="Ex: Jo 3 16, 3:16 jo, 23 (capítulo), ou palavra (ex: amor)..."
              className="h-10 w-full rounded-lg border border-studio-border bg-studio-bg pl-9 pr-8 text-sm text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
            />
            {quickQuery && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => {
                  setQuickQuery('');
                  setKeywordResults(null);
                  setPendingRef({ chapter: null, startVerse: null, endVerse: null });
                  setError(null);
                  quickInputRef.current?.focus();
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-studio-subtle hover:text-studio-text"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {liveParsedRef ? (
            <button
              type="submit"
              className="flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
            >
              Abrir {liveParsedRef.book.abbrev} {liveParsedRef.chapter}
              {liveParsedRef.startVerse
                ? `:${liveParsedRef.startVerse}${liveParsedRef.endVerse ? `-${liveParsedRef.endVerse}` : ''}`
                : ''}
              <CornerDownLeft className="h-3.5 w-3.5" />
            </button>
          ) : livePendingNumbers ? (
            <button
              type="submit"
              className="flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
            >
              <Hash className="h-3.5 w-3.5" />
              Escolher livro ({livePendingNumbers.chapter}
              {livePendingNumbers.startVerse ? `:${livePendingNumbers.startVerse}` : ''})
            </button>
          ) : (
            <button
              type="submit"
              disabled={searchingKeywords}
              className="flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
            >
              {searchingKeywords ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Buscar'}
            </button>
          )}

          {keywordResults !== null && (
            <button
              type="button"
              onClick={() => {
                setKeywordResults(null);
                setQuickQuery('');
              }}
              className="h-10 whitespace-nowrap rounded-lg border border-studio-border px-3 text-xs text-studio-body hover:bg-studio-elevated"
            >
              Voltar ao capítulo
            </button>
          )}
        </form>

        {/* Live Translation Switcher + Tools */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-studio-bg p-1">
            {PRIMARY_BIBLE_TRANSLATIONS.map((tr) => {
              const active = translation === tr.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  title={tr.full}
                  onClick={() => handleTranslationSwitch(tr.id)}
                  className={`h-7 rounded-md px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active ? 'bg-blue-600 text-white' : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {tr.label}
                </button>
              );
            })}
            <select
              value={EXTRA_BIBLE_TRANSLATIONS.some((t) => t.id === translation) ? translation : ''}
              onChange={(e) => {
                if (e.target.value) {
                  handleTranslationSwitch(e.target.value as BibleTranslation);
                }
              }}
              aria-label="Mais traduções da Bíblia"
              className={`h-7 rounded-md px-1.5 text-xs font-semibold transition-colors focus:outline-none ${
                EXTRA_BIBLE_TRANSLATIONS.some((t) => t.id === translation)
                  ? 'bg-blue-600 text-white'
                  : 'bg-transparent text-studio-muted hover:text-studio-text'
              }`}
            >
              <option value="" className="bg-studio-panel text-studio-muted">
                + Versões
              </option>
              {EXTRA_BIBLE_TRANSLATIONS.map((tr) => (
                <option key={tr.id} value={tr.id} className="bg-studio-panel text-studio-text">
                  {tr.label} · {tr.full}
                </option>
              ))}
            </select>
          </div>

          {canCompareAndSplit && (
            <>
              <button
                type="button"
                onClick={onToggleAutoSplit}
                title="Dividir automaticamente versículos extensos em partes menores e confortáveis para o telão"
                className={`flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  liveState.settings.autoSplitLongVerses
                    ? 'border-blue-500/60 bg-blue-600/20 text-blue-800 dark:text-blue-200'
                    : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated'
                }`}
              >
                <SplitSquareHorizontal className="h-3.5 w-3.5" />
                Dividir longos
              </button>

              <button
                type="button"
                onClick={handleToggleCompareMode}
                title="Projetar duas traduções da Bíblia lado a lado no telão"
                className={`flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  compareMode
                    ? 'border-blue-500/60 bg-blue-600/20 text-blue-800 dark:text-blue-200'
                    : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                2 Versões
              </button>

              {compareMode && (
                <select
                  value={secondaryTranslation}
                  onChange={(e) => handleSecondarySwitch(e.target.value as BibleTranslation)}
                  aria-label="Segunda tradução lado a lado"
                  className="h-9 rounded-lg border border-blue-500/40 bg-studio-bg px-2.5 text-xs font-semibold text-blue-700 dark:text-blue-300 focus:border-blue-500 focus:outline-none"
                >
                  {TRANSLATIONS.filter((t) => t.id !== translation).map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      + {tr.label}
                    </option>
                  ))}
                </select>
              )}
            </>
          )}

          {canManageOffline && (
            <button
              type="button"
              onClick={() => setOfflineModalOpen(true)}
              title="Baixar Bíblias completas para leitura e busca 100% offline"
              className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-2.5 text-xs font-medium text-studio-body transition-colors hover:border-blue-500/50 hover:bg-studio-elevated hover:text-studio-text"
            >
              <HardDriveDownload className="h-3.5 w-3.5 text-blue-400" />
              Offline
              {offlineReadyCount > 0 && (
                <span className="font-mono text-[11px] font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                  ({offlineReadyCount})
                </span>
              )}
            </button>
          )}

          {onSelectBibleTheme && (
            <BibleQuickThemePicker
              activeThemeId={liveState.settings.bibleThemeId ?? DEFAULT_BIBLE_THEME_ID}
              hasCustomMedia={Boolean(liveState.settings.bibleCustomMediaId)}
              onSelectTheme={onSelectBibleTheme}
            />
          )}
        </div>
      </div>

      {/* Instant Preview Action Strip when reference or numbers-first is typed */}
      {(liveParsedRef || (livePendingNumbers && navTab !== 'quickref')) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-500/30 bg-blue-600/10 px-5 py-2 text-xs">
          {liveParsedRef ? (
            <>
              <span className="font-medium text-blue-900 dark:text-blue-200">
                Referência detectada:{' '}
                <strong className="font-bold">
                  {formatBibleReferenceLabel(liveParsedRef)} · {translation}
                </strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => jumpToParsedRef(liveParsedRef, false)}
                  className="h-8 rounded-md border border-blue-500/40 bg-studio-panel px-3 font-semibold text-blue-700 hover:bg-blue-600/15 dark:text-blue-200"
                >
                  Abrir e destacar
                </button>
                <button
                  type="button"
                  onClick={() => jumpToParsedRef(liveParsedRef, true)}
                  className="flex h-8 items-center gap-1 rounded-md bg-blue-600 px-3 font-semibold text-white hover:bg-blue-500"
                >
                  <Play className="h-3 w-3 fill-current" />
                  Projetar agora
                </button>
              </div>
            </>
          ) : livePendingNumbers ? (
            <>
              <span className="font-medium text-blue-900 dark:text-blue-200">
                Cap./Vers. armado:{' '}
                <strong className="font-mono font-bold tabular-nums">
                  {livePendingNumbers.chapter}
                  {livePendingNumbers.startVerse ? `:${livePendingNumbers.startVerse}` : ''}
                  {livePendingNumbers.endVerse ? `-${livePendingNumbers.endVerse}` : ''}
                </strong>{' '}
                · selecione qualquer livro compatível
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPendingRef({
                      chapter: livePendingNumbers.chapter,
                      startVerse: livePendingNumbers.startVerse,
                      endVerse: livePendingNumbers.endVerse,
                    });
                    setSidebarOpen(true);
                    setNavTab('quickref');
                  }}
                  className="h-8 rounded-md bg-blue-600 px-3 font-semibold text-white hover:bg-blue-500"
                >
                  Escolher livro
                </button>
                {livePendingNumbers.chapter <= activeBook.chapters && (
                  <button
                    type="button"
                    onClick={() =>
                      jumpToParsedRef(
                        {
                          book: activeBook,
                          chapter: livePendingNumbers.chapter,
                          startVerse: livePendingNumbers.startVerse ?? undefined,
                          endVerse: livePendingNumbers.endVerse ?? undefined,
                        },
                        false
                      )
                    }
                    className="h-8 rounded-md border border-blue-500/40 bg-studio-panel px-3 font-semibold text-blue-700 hover:bg-blue-600/15 dark:text-blue-200"
                  >
                    Abrir em {activeBook.abbrev} {livePendingNumbers.chapter}
                    {livePendingNumbers.startVerse ? `:${livePendingNumbers.startVerse}` : ''}
                  </button>
                )}
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* Main Spacious 2-Zone Bible Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Collapsible Left Book, QuickRef & Chapter Navigator */}
        {sidebarOpen && (
          <aside className="flex w-[262px] shrink-0 flex-col border-r border-studio-border bg-studio-panel xl:w-[300px]">
            {/* Navigator Mode Switch: Livros | Cap./Vers. | Capítulos | Fav */}
            <div className="border-b border-studio-border p-3">
              <div className="grid grid-cols-4 gap-1 rounded-lg bg-studio-bg p-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setNavTab('books')}
                  className={`h-8 rounded-md font-semibold whitespace-nowrap transition-colors ${
                    navTab === 'books'
                      ? 'bg-blue-600 text-white'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  Livros
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNavTab('quickref');
                    window.requestAnimationFrame(() => pendingChapterInputRef.current?.focus());
                  }}
                  title="Digite capítulo e versículo primeiro e depois clique no livro"
                  className={`relative h-8 rounded-md font-semibold whitespace-nowrap transition-colors ${
                    navTab === 'quickref'
                      ? 'bg-blue-600 text-white'
                      : hasPendingRef
                        ? 'bg-blue-500/15 text-blue-700 dark:text-blue-200'
                        : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  Cap./Vers.
                  {hasPendingRef && navTab !== 'quickref' && (
                    <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-blue-500" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setNavTab('chapters')}
                  title={`Grade de capítulos de ${activeBook.name}`}
                  className={`h-8 rounded-md font-semibold whitespace-nowrap transition-colors ${
                    navTab === 'chapters'
                      ? 'bg-blue-600 text-white'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  Cap. ({activeBook.chapters})
                </button>
                <button
                  type="button"
                  onClick={() => setNavTab('favorites')}
                  className={`flex h-8 items-center justify-center gap-0.5 rounded-md font-semibold whitespace-nowrap transition-colors ${
                    navTab === 'favorites'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-amber-700 hover:text-amber-900 dark:text-amber-300/90 dark:hover:text-amber-200'
                  }`}
                >
                  <Star
                    className={`h-3 w-3 ${
                      navTab === 'favorites'
                        ? 'fill-slate-950 text-slate-950'
                        : favorites.bibleVerses.length > 0 || favorites.bibleBooks.length > 0
                          ? 'fill-amber-400 text-amber-400'
                          : ''
                    }`}
                  />
                  {favorites.bibleVerses.length + favorites.bibleBooks.length > 0
                    ? favorites.bibleVerses.length + favorites.bibleBooks.length
                    : 'Fav'}
                </button>
              </div>

              {navTab === 'books' ? (
                <div className="mt-2.5 space-y-2">
                  {activePendingSummary && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-500/35 bg-blue-600/10 px-2.5 py-1.5 text-[11px] text-blue-800 dark:text-blue-200">
                      <span className="font-semibold tabular-nums">
                        Armado: {activePendingSummary}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPendingRef({ chapter: null, startVerse: null, endVerse: null })}
                        className="font-medium underline-offset-2 hover:underline"
                      >
                        Limpar
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-4 gap-1 rounded-md bg-studio-bg p-0.5 text-[11px]">
                    {(['ALL', 'AT', 'NT', 'FAV'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTestamentFilter(t)}
                        className={`flex h-7 items-center justify-center gap-0.5 rounded font-medium transition-colors ${
                          testamentFilter === t
                            ? t === 'FAV'
                              ? 'bg-amber-500/25 text-amber-900 dark:text-amber-200'
                              : 'bg-studio-elevated text-studio-text'
                            : 'text-studio-muted hover:text-studio-text'
                        }`}
                      >
                        {t === 'FAV' ? (
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        ) : t === 'ALL' ? (
                          'Todos'
                        ) : t === 'AT' ? (
                          'Antigo'
                        ) : (
                          'Novo'
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      value={bookFilter}
                      onChange={(e) => setBookFilter(e.target.value)}
                      placeholder="Filtrar livro (ex: Salmos, Jó)..."
                      className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 pr-7 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                    />
                    {bookFilter && (
                      <button
                        type="button"
                        aria-label="Limpar filtro de livros"
                        onClick={() => setBookFilter('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-studio-subtle hover:text-studio-text"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ) : navTab === 'quickref' ? (
                <div className="mt-2.5 space-y-2.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    <label className="block">
                      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
                        Capítulo
                      </span>
                      <input
                        ref={pendingChapterInputRef}
                        type="text"
                        inputMode="numeric"
                        value={pendingRef.chapter ?? ''}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/[^\d]/g, '').slice(0, 3);
                          const val = digits ? Math.min(150, Number(digits)) : null;
                          setPendingRef((prev) => ({
                            ...prev,
                            chapter: val && val >= 1 ? val : null,
                          }));
                        }}
                        placeholder="Ex: 3"
                        className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-2 text-center font-mono text-sm font-bold text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
                        Versículo
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={pendingRef.startVerse ?? ''}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/[^\d]/g, '').slice(0, 3);
                          const val = digits ? Math.min(200, Number(digits)) : null;
                          setPendingRef((prev) => ({
                            ...prev,
                            startVerse: val && val >= 1 ? val : null,
                            endVerse:
                              prev.endVerse && val && prev.endVerse < val ? null : prev.endVerse,
                          }));
                        }}
                        placeholder="Ex: 16"
                        className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-2 text-center font-mono text-sm font-bold text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
                        Até (opc.)
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={pendingRef.endVerse ?? ''}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/[^\d]/g, '').slice(0, 3);
                          const val = digits ? Math.min(200, Number(digits)) : null;
                          setPendingRef((prev) => ({
                            ...prev,
                            endVerse: val && val >= 1 ? val : null,
                          }));
                        }}
                        placeholder="—"
                        className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-2 text-center font-mono text-sm font-bold text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none tabular-nums"
                      />
                    </label>
                  </div>

                  {activePendingSummary ? (
                    <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-blue-500/35 bg-blue-600/10 px-2.5 py-2 text-[11px] text-blue-900 dark:text-blue-200">
                      <span className="font-semibold tabular-nums">
                        Pendente: {activePendingSummary}
                      </span>
                      <div className="flex items-center gap-2">
                        {pendingRef.chapter !== null && pendingRef.chapter <= activeBook.chapters && (
                          <button
                            type="button"
                            onClick={() =>
                              jumpToParsedRef(
                                {
                                  book: activeBook,
                                  chapter: pendingRef.chapter!,
                                  startVerse: pendingRef.startVerse ?? undefined,
                                  endVerse: pendingRef.endVerse ?? undefined,
                                },
                                false
                              )
                            }
                            className="font-bold text-blue-700 hover:underline dark:text-blue-300"
                          >
                            Em {activeBook.abbrev}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setPendingRef({ chapter: null, startVerse: null, endVerse: null })
                          }
                          className="text-studio-muted hover:text-studio-text"
                        >
                          Limpar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] leading-snug text-studio-muted">
                      Digite o capítulo e o versículo primeiro. Depois clique em qualquer livro abaixo para abrir e destacar.
                    </p>
                  )}

                  <div className="grid grid-cols-4 gap-1 rounded-md bg-studio-bg p-0.5 text-[11px]">
                    {(['ALL', 'AT', 'NT', 'FAV'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTestamentFilter(t)}
                        className={`flex h-7 items-center justify-center gap-0.5 rounded font-medium transition-colors ${
                          testamentFilter === t
                            ? t === 'FAV'
                              ? 'bg-amber-500/25 text-amber-900 dark:text-amber-200'
                              : 'bg-studio-elevated text-studio-text'
                            : 'text-studio-muted hover:text-studio-text'
                        }`}
                      >
                        {t === 'FAV' ? (
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        ) : t === 'ALL' ? (
                          'Todos'
                        ) : t === 'AT' ? (
                          'Antigo'
                        ) : (
                          'Novo'
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      value={bookFilter}
                      onChange={(e) => setBookFilter(e.target.value)}
                      placeholder="Filtrar livro compatível..."
                      className="h-8 w-full rounded-lg border border-studio-border bg-studio-bg px-2.5 pr-7 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                    />
                    {bookFilter && (
                      <button
                        type="button"
                        aria-label="Limpar filtro de livros"
                        onClick={() => setBookFilter('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-studio-subtle hover:text-studio-text"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ) : navTab === 'chapters' ? (
                <div className="mt-2.5 space-y-2">
                  <div className="flex items-center justify-between rounded-lg border border-studio-border bg-studio-bg px-3 py-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-studio-text">{activeBook.name}</div>
                      <div className="text-[11px] text-studio-muted">
                        Capítulo {chapter} de {activeBook.chapters}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNavTab('books')}
                      className="shrink-0 text-xs font-medium text-blue-600 hover:underline dark:text-blue-300"
                    >
                      Trocar livro
                    </button>
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const n = Number(chapterGridFilter.trim());
                      if (Number.isInteger(n) && n >= 1 && n <= activeBook.chapters) {
                        setKeywordResults(null);
                        setChapter(n);
                        setSelectedRangeStart(null);
                        recordRecent(bookId, n);
                        setChapterGridFilter('');
                      }
                    }}
                    className="relative"
                  >
                    <input
                      type="text"
                      inputMode="numeric"
                      value={chapterGridFilter}
                      onChange={(e) => setChapterGridFilter(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder={`Ir ao cap. (1–${activeBook.chapters}) e Enter...`}
                      className="h-8 w-full rounded-lg border border-studio-border bg-studio-bg px-2.5 pr-7 font-mono text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none tabular-nums"
                    />
                    {chapterGridFilter && (
                      <button
                        type="button"
                        aria-label="Limpar número do capítulo"
                        onClick={() => setChapterGridFilter('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-studio-subtle hover:text-studio-text"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </form>
                </div>
              ) : (
                <div className="mt-2.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200/90">
                  Livros e versículos favoritados para acesso imediato durante o culto.
                </div>
              )}
            </div>

            {/* Book List, QuickRef Book Picker, Chapter Grid, or Favorites */}
            {navTab === 'books' || navTab === 'quickref' ? (
              <div className="min-h-0 flex-1 overflow-y-auto p-2">
                {filteredBooks.length === 0 ? (
                  <div className="p-5 text-center text-xs text-studio-muted">
                    {testamentFilter === 'FAV'
                      ? 'Nenhum livro favoritado ainda. Clique na estrela ao lado de qualquer livro.'
                      : 'Nenhum livro encontrado.'}
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    {filteredBooks.map((book) => {
                      const active = book.id === bookId;
                      const isFav = favoriteBookSet.has(book.id);
                      const isCompatible =
                        pendingRef.chapter === null || book.chapters >= pendingRef.chapter;
                      const fromQuickRef = navTab === 'quickref';
                      return (
                        <div
                          key={book.id}
                          role="button"
                          tabIndex={isCompatible ? 0 : -1}
                          aria-disabled={!isCompatible}
                          onClick={() => {
                            if (isCompatible) handleBookSelection(book, fromQuickRef);
                          }}
                          onKeyDown={(e) => {
                            if (!isCompatible) return;
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleBookSelection(book, fromQuickRef);
                            }
                          }}
                          className={`group flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                            !isCompatible
                              ? 'cursor-not-allowed opacity-40'
                              : active
                                ? 'cursor-pointer bg-blue-600/20 font-semibold text-blue-800 ring-1 ring-inset ring-blue-500/40 dark:text-blue-200'
                                : pendingRef.chapter !== null && fromQuickRef
                                  ? 'cursor-pointer text-studio-text hover:bg-blue-600/15 hover:text-blue-900 dark:hover:text-blue-100'
                                  : 'cursor-pointer text-studio-body hover:bg-studio-hover hover:text-studio-text'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleBibleBookFavorite(book.id);
                              }}
                              title={isFav ? 'Remover livro dos favoritos' : 'Favoritar livro'}
                              aria-label={isFav ? 'Remover livro dos favoritos' : 'Favoritar livro'}
                              aria-pressed={isFav}
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded transition-opacity ${
                                isFav
                                  ? 'text-amber-400 opacity-100'
                                  : 'text-studio-subtle opacity-0 hover:text-amber-500 group-hover:opacity-100 focus:opacity-100'
                              }`}
                            >
                              <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
                            </button>
                            <span className="w-8 shrink-0 font-mono text-[11px] font-semibold text-studio-subtle">
                              {book.abbrev}
                            </span>
                            <span className="truncate">{book.name}</span>
                          </span>
                          <span className="ml-2 shrink-0 font-mono text-[10px] text-studio-subtle tabular-nums">
                            {!isCompatible
                              ? `máx. ${book.chapters}`
                              : pendingRef.chapter !== null && fromQuickRef
                                ? `${pendingRef.chapter}${pendingRef.startVerse ? `:${pendingRef.startVerse}` : ''}`
                                : book.chapters}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : navTab === 'chapters' ? (
              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                <div className="grid grid-cols-5 gap-1.5">
                  {Array.from({ length: activeBook.chapters }, (_, i) => i + 1)
                    .filter((ch) =>
                      chapterGridFilter ? String(ch).startsWith(chapterGridFilter) : true
                    )
                    .map((ch) => {
                      const active = ch === chapter;
                      return (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => {
                            setKeywordResults(null);
                            setChapter(ch);
                            setSelectedRangeStart(null);
                            recordRecent(bookId, ch);
                            setChapterGridFilter('');
                          }}
                          className={`flex h-10 items-center justify-center rounded-lg font-mono text-sm tabular-nums transition-colors ${
                            active
                              ? 'bg-blue-600 font-bold text-white shadow'
                              : 'bg-studio-elevated text-studio-body hover:bg-studio-hover hover:text-studio-text'
                          }`}
                        >
                          {ch}
                        </button>
                      );
                    })}
                </div>
              </div>
            ) : (
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
                {favorites.bibleBooks.length > 0 && (
                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                      Livros Favoritos
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {favorites.bibleBooks.map((bId) => {
                        const b = getBibleBookById(bId);
                        return (
                          <button
                            key={bId}
                            type="button"
                            onClick={() => {
                              setKeywordResults(null);
                              setBookId(b.id);
                              setChapter(1);
                              setNavTab('chapters');
                            }}
                            className="flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-500/20"
                          >
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {b.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Versículos Favoritos ({favorites.bibleVerses.length})
                  </div>
                  {favorites.bibleVerses.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-studio-border bg-studio-bg p-4 text-center text-xs text-studio-muted">
                      Clique na estrela (★) em qualquer versículo para salvá-lo aqui.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {favorites.bibleVerses.map((fav) => (
                        <div
                          key={fav.id}
                          className="rounded-lg border border-studio-border bg-studio-surface p-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                              {fav.bookName} {fav.chapter}:{fav.verse}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleBibleVerseFavorite(fav)}
                              title="Remover dos favoritos"
                              className="text-amber-400 hover:text-rose-400"
                            >
                              <Star className="h-3.5 w-3.5 fill-amber-400" />
                            </button>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-studio-body">
                            {fav.text}
                          </p>
                          <div className="mt-2 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setKeywordResults(null);
                                setBookId(fav.bookId);
                                setChapter(fav.chapter);
                                setPendingVerseAction({
                                  startVerse: fav.verse,
                                  endVerse: fav.verse,
                                  project: true,
                                });
                              }}
                              className="flex-1 rounded-md bg-blue-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-blue-500"
                            >
                              Projetar
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setKeywordResults(null);
                                setBookId(fav.bookId);
                                setChapter(fav.chapter);
                                setPendingVerseAction({
                                  startVerse: fav.verse,
                                  endVerse: fav.verse,
                                  project: false,
                                });
                              }}
                              className="rounded-md border border-studio-border bg-studio-bg px-2 py-1 text-[11px] text-studio-body hover:text-studio-text"
                            >
                              Abrir
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Recent Passages Quick Return */}
            {recentPassages.length > 0 && (
              <div className="border-t border-studio-border bg-studio-rail p-2.5">
                <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[11px] font-medium text-studio-muted">
                  <Clock className="h-3 w-3" />
                  Recentes
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {recentPassages.map((rec, idx) => {
                    const b = getBibleBookById(rec.bookId);
                    return (
                      <button
                        key={`${rec.bookId}-${rec.chapter}-${rec.verse ?? 0}-${idx}`}
                        type="button"
                        onClick={() => {
                          setKeywordResults(null);
                          setBookId(rec.bookId);
                          setChapter(rec.chapter);
                          if (rec.verse) {
                            setPendingVerseAction({
                              startVerse: rec.verse,
                              endVerse: rec.verse,
                              project: false,
                            });
                          }
                        }}
                        className="rounded-md border border-studio-border bg-studio-surface px-2 py-1 font-mono text-[11px] text-studio-body transition-colors hover:border-blue-500/50 hover:text-studio-text"
                      >
                        {b.abbrev} {rec.chapter}
                        {rec.verse ? `:${rec.verse}` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>
        )}

        {/* Wide, Spacious Verse Stage */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-studio-bg">
          {/* Chapter Header + Prev/Next + In-Chapter Quick Filter */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border bg-studio-panel px-5 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                title={sidebarOpen ? 'Recolher menu de livros para ampliar os versículos' : 'Mostrar livros e capítulos'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-surface text-studio-body transition-colors hover:border-studio-muted/50 hover:text-studio-text"
              >
                {sidebarOpen ? (
                  <PanelLeftClose className="h-4 w-4" />
                ) : (
                  <PanelLeftOpen className="h-4 w-4" />
                )}
              </button>

              <BookOpen className="h-4 w-4 shrink-0 text-blue-400" />

              {keywordResults !== null ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-studio-text">
                    “{lastKeywordQuery || quickQuery}”
                  </span>
                  <span className="font-mono text-xs text-studio-muted tabular-nums">
                    · {(displayedKeywordResults ?? []).length}{' '}
                    {(displayedKeywordResults ?? []).length === 1 ? 'resultado' : 'resultados'}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSidebarOpen(true);
                      setNavTab('books');
                    }}
                    className="rounded-md px-1.5 py-0.5 text-base font-bold text-studio-text transition-colors hover:bg-studio-elevated"
                  >
                    {activeBook.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSidebarOpen(true);
                      setNavTab('chapters');
                    }}
                    className="rounded-md bg-studio-elevated px-2 py-0.5 font-mono text-sm font-bold text-blue-700 transition-colors hover:bg-blue-600 hover:text-white dark:text-blue-300 tabular-nums"
                  >
                    {chapter}
                  </button>
                  <span className="text-xs text-studio-muted">
                    · {compareMode ? `${translation} + ${secondaryTranslation}` : translation}
                    {verses.length > 0 ? ` · ${verses.length} vers.` : ''}
                  </span>

                  {/* Prev / Next Chapter */}
                  <div className="ml-1 flex items-center gap-1">
                    <button
                      type="button"
                      disabled={chapter <= 1}
                      onClick={() => {
                        setChapter((c) => Math.max(1, c - 1));
                        setSelectedRangeStart(null);
                      }}
                      title="Capítulo anterior"
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated hover:text-studio-text disabled:opacity-35"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={chapter >= activeBook.chapters}
                      onClick={() => {
                        setChapter((c) => Math.min(activeBook.chapters, c + 1));
                        setSelectedRangeStart(null);
                      }}
                      title="Próximo capítulo"
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated hover:text-studio-text disabled:opacity-35"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {keywordResults !== null ? (
              <div className="flex items-center gap-1 rounded-lg bg-studio-bg p-1 text-xs">
                {(
                  [
                    { id: 'ALL', label: `Todos (${keywordCounts.all})` },
                    { id: 'AT', label: `AT (${keywordCounts.at})` },
                    { id: 'NT', label: `NT (${keywordCounts.nt})` },
                  ] as const
                ).map((scope) => (
                  <button
                    key={scope.id}
                    type="button"
                    aria-pressed={keywordScope === scope.id}
                    onClick={() => setKeywordScope(scope.id)}
                    className={`h-7 rounded-md px-2.5 font-semibold tabular-nums transition-colors ${
                      keywordScope === scope.id
                        ? 'bg-blue-600 text-white'
                        : 'text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    {scope.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {!sidebarOpen && (
                  <button
                    type="button"
                    onClick={() => {
                      setSidebarOpen(true);
                      setNavTab('quickref');
                      window.requestAnimationFrame(() => pendingChapterInputRef.current?.focus());
                    }}
                    className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-500/40 bg-blue-600/10 px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-600/20 dark:text-blue-200"
                  >
                    <Hash className="h-3.5 w-3.5" />
                    Cap./Vers.
                  </button>
                )}

                {verses.length > 0 && (
                  <>
                    <div className="relative">
                      <input
                        type="text"
                        value={chapterFilter}
                        onChange={(e) => setChapterFilter(e.target.value)}
                        onKeyDown={handleChapterFilterKeyDown}
                        placeholder="Filtrar no capítulo..."
                        className="h-8 w-44 rounded-lg border border-studio-border bg-studio-bg px-2.5 pr-7 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                      />
                      {chapterFilter && (
                        <button
                          type="button"
                          aria-label="Limpar filtro do capítulo"
                          onClick={() => setChapterFilter('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-studio-subtle hover:text-studio-text"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setVerseGridExpanded((v) => !v)}
                      title="Expandir ou recolher grade completa de versículos"
                      className={`flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                        verseGridExpanded
                          ? 'border-blue-500/60 bg-blue-600/20 text-blue-800 dark:text-blue-200'
                          : 'border-studio-border bg-studio-surface text-studio-body hover:text-studio-text'
                      }`}
                    >
                      <Grid3X3 className="h-3.5 w-3.5" />
                      Versículos
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Fast Verse-Number Quick Jump Strip / Expandable Grid */}
          {!loading && !error && keywordResults === null && verses.length > 0 && (
            <div className="border-b border-studio-border-subtle bg-studio-rail px-5 py-2.5">
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-studio-muted">
                <span>
                  Pulo rápido de versículo — clique para localizar · duplo clique para projetar direto
                </span>
                <span>Shift + Clique nos versículos seleciona intervalo</span>
              </div>
              <div
                className={
                  verseGridExpanded
                    ? 'grid max-h-40 grid-cols-10 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-12 xl:grid-cols-16'
                    : 'flex items-center gap-1.5 overflow-x-auto pb-1'
                }
              >
                {verses.map((v) => {
                  const isLive =
                    liveBible !== null &&
                    liveBible.bookId === bookId &&
                    liveBible.chapter === chapter &&
                    v.verse >= liveBible.startVerse &&
                    v.verse <= liveBible.endVerse &&
                    !liveState.logoMode &&
                    !liveState.countdown.active;
                  const isFocused = focusedVerse === v.verse;

                  return (
                    <button
                      key={v.verse}
                      type="button"
                      onClick={() => {
                        setChapterFilter('');
                        scrollToVerse(v.verse);
                      }}
                      onDoubleClick={() => {
                        setChapterFilter('');
                        scrollToVerse(v.verse);
                        projectRange(v.verse, v.verse);
                      }}
                      className={`flex h-8 min-w-[2.25rem] shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold tabular-nums transition-colors ${
                        isLive
                          ? 'bg-blue-600 text-white shadow'
                          : isFocused
                            ? 'border border-blue-400 bg-blue-500/20 text-blue-800 dark:text-blue-200'
                            : 'bg-studio-elevated text-studio-body hover:bg-studio-hover hover:text-studio-text'
                      }`}
                    >
                      {v.verse}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Scrollable Generous Verses List */}
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {loading && (
              <div className="space-y-3">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="h-16 animate-pulse rounded-xl bg-studio-surface" />
                ))}
              </div>
            )}

            {!loading && error && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
                {error}
              </div>
            )}

            {!loading && keywordResults !== null && (
              <div className="space-y-2.5">
                {(displayedKeywordResults ?? []).length === 0 ? (
                  <div className="rounded-xl border border-dashed border-studio-border bg-studio-surface p-10 text-center">
                    <p className="text-sm text-studio-muted">
                      {keywordResults.length === 0
                        ? `Nenhum versículo encontrado para “${lastKeywordQuery || quickQuery}”.`
                        : `Nenhum resultado no ${keywordScope === 'AT' ? 'Antigo' : 'Novo'} Testamento.`}
                    </p>
                    {keywordResults.length === 0 && canManageOffline && (
                      <button
                        type="button"
                        onClick={() => setOfflineModalOpen(true)}
                        className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-panel px-3.5 text-xs font-semibold text-studio-text hover:border-blue-500/50"
                      >
                        <HardDriveDownload className="h-3.5 w-3.5 text-blue-500" />
                        Baixar {translation} para busca offline completa
                      </button>
                    )}
                  </div>
                ) : (
                  (displayedKeywordResults ?? []).map((res, idx) => {
                    const b = getBibleBookById(res.bookId);
                    return (
                      <div
                        key={`${res.bookId}-${res.chapter}-${res.verse}-${idx}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setKeywordResults(null);
                          setBookId(res.bookId);
                          setChapter(res.chapter);
                          setPendingVerseAction({
                            startVerse: res.verse,
                            endVerse: res.verse,
                            project: false,
                          });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setKeywordResults(null);
                            setBookId(res.bookId);
                            setChapter(res.chapter);
                            setPendingVerseAction({
                              startVerse: res.verse,
                              endVerse: res.verse,
                              project: e.key === 'Enter',
                            });
                          }
                        }}
                        className="group flex cursor-pointer flex-col gap-2 rounded-xl border border-studio-border-subtle bg-studio-surface p-4 transition-colors hover:border-blue-500/50 hover:bg-studio-hover"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-blue-700 dark:text-blue-300">
                            {b.name} {res.chapter}:{res.verse} · {translation}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setKeywordResults(null);
                                setBookId(res.bookId);
                                setChapter(res.chapter);
                                setPendingVerseAction({
                                  startVerse: res.verse,
                                  endVerse: res.verse,
                                  project: false,
                                });
                              }}
                              className="h-8 rounded-md border border-studio-border bg-studio-panel px-2.5 text-xs font-medium text-studio-body hover:text-studio-text"
                            >
                              Abrir
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onProjectBible({
                                  translation,
                                  bookId: res.bookId,
                                  bookName: b.name,
                                  chapter: res.chapter,
                                  startVerse: res.verse,
                                  endVerse: res.verse,
                                  text: res.text,
                                  nextPreview: null,
                                });
                              }}
                              className="h-8 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500"
                            >
                              Projetar
                            </button>
                          </div>
                        </div>
                        <p className="text-[15px] leading-relaxed text-studio-text">
                          {renderHighlightedText(res.text, lastKeywordQuery || quickQuery)}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {!loading && !error && keywordResults === null && (
              <div className="space-y-2.5">
                {displayedVerses.length === 0 ? (
                  <div className="rounded-xl border border-studio-border-subtle bg-studio-surface p-8 text-center text-sm text-studio-muted">
                    Nenhum versículo corresponde a “{chapterFilter}” neste capítulo.
                  </div>
                ) : (
                  displayedVerses.map((v, idx) => {
                    const isLive =
                      liveBible !== null &&
                      liveBible.bookId === bookId &&
                      liveBible.chapter === chapter &&
                      v.verse >= liveBible.startVerse &&
                      v.verse <= liveBible.endVerse &&
                      !liveState.logoMode &&
                      !liveState.countdown.active;
                    const isFocused = focusedVerse === v.verse && !isLive;
                    const secText = compareMode ? secondaryMap.get(v.verse) : undefined;
                    const splitCount = liveState.settings.autoSplitLongVerses
                      ? splitBibleTextIntoParts(v.text).length
                      : 1;
                    const livePartLabel =
                      isLive && liveBible?.totalParts && liveBible.totalParts > 1
                        ? `No Ar · ${(liveBible.partIndex ?? 0) + 1}/${liveBible.totalParts}`
                        : 'No Ar';

                    return (
                      <div
                        key={v.verse}
                        ref={(el) => {
                          if (el) verseRefs.current.set(v.verse, el);
                          else verseRefs.current.delete(v.verse);
                        }}
                        onClick={(e) => handleVerseClick(v, e.shiftKey)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleVerseClick(v, e.shiftKey);
                          } else if (e.key === 'ArrowDown' && idx < displayedVerses.length - 1) {
                            e.preventDefault();
                            scrollToVerse(displayedVerses[idx + 1].verse, true);
                          } else if (e.key === 'ArrowUp' && idx > 0) {
                            e.preventDefault();
                            scrollToVerse(displayedVerses[idx - 1].verse, true);
                          }
                        }}
                        className={`group flex cursor-pointer items-start gap-4 rounded-xl border px-4 py-3.5 text-left transition-all focus:outline-none ${
                          isLive
                            ? 'border-blue-500 bg-blue-600/15 text-studio-text shadow-sm'
                            : isFocused
                              ? 'border-blue-500 bg-blue-500/10 text-studio-text ring-2 ring-blue-500/35'
                              : 'border-studio-border-subtle bg-studio-surface text-studio-text hover:border-studio-muted/50 hover:bg-studio-hover'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-8 min-w-[2.25rem] shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold tabular-nums ${
                            isLive
                              ? 'bg-blue-600 text-white'
                              : isFocused
                                ? 'bg-blue-500/25 text-blue-800 dark:text-blue-200'
                                : 'bg-studio-rail text-studio-muted group-hover:text-studio-text'
                          }`}
                        >
                          {v.verse}
                        </span>

                        <div className="min-w-0 flex-1 space-y-2">
                          <p className="text-[15px] leading-relaxed">
                            {chapterFilter && !/^\d+$/.test(chapterFilter.trim())
                              ? renderHighlightedText(v.text, chapterFilter)
                              : v.text}
                          </p>
                          {secText && (
                            <p className="border-t border-studio-border pt-2 text-[13px] leading-relaxed text-studio-muted">
                              <span className="mr-1.5 font-mono text-[11px] font-bold uppercase text-blue-600 dark:text-blue-400">
                                {secondaryTranslation}
                              </span>
                              {secText}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                          {isFocused && !isLive && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                projectRange(v.verse, v.verse);
                              }}
                              className="flex h-8 items-center gap-1 rounded-md bg-blue-600 px-2.5 text-xs font-semibold text-white hover:bg-blue-500"
                            >
                              <Play className="h-3 w-3 fill-current" />
                              Projetar
                            </button>
                          )}
                          {!isLive && !isFocused && splitCount > 1 && (
                            <span className="font-mono text-[11px] text-studio-muted tabular-nums whitespace-nowrap">
                              {splitCount} slides
                            </span>
                          )}
                          {isLive && (
                            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 tabular-nums whitespace-nowrap">
                              {livePartLabel}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleBibleVerseFavorite({
                                bookId,
                                bookName: activeBook.name,
                                abbrev: activeBook.abbrev,
                                chapter,
                                verse: v.verse,
                                text: v.text,
                                translation,
                              });
                            }}
                            title={
                              favoriteVerseSet.has(`${bookId}:${chapter}:${v.verse}`)
                                ? 'Remover versículo dos favoritos'
                                : 'Favoritar versículo'
                            }
                            aria-pressed={favoriteVerseSet.has(`${bookId}:${chapter}:${v.verse}`)}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-opacity hover:bg-studio-elevated ${
                              favoriteVerseSet.has(`${bookId}:${chapter}:${v.verse}`)
                                ? 'text-amber-400 opacity-100'
                                : 'text-studio-muted opacity-50 hover:text-amber-700 dark:text-amber-300 group-hover:opacity-100'
                            }`}
                          >
                            <Star
                              className={`h-4 w-4 ${
                                favoriteVerseSet.has(`${bookId}:${chapter}:${v.verse}`)
                                  ? 'fill-amber-400'
                                  : ''
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAddBibleToService({
                                bookId,
                                bookName: activeBook.name,
                                chapter,
                                verse: v.verse,
                                translation,
                              });
                            }}
                            title="Fixar passagem no roteiro do culto"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-studio-muted opacity-60 transition-opacity hover:bg-studio-elevated hover:text-blue-400 group-hover:opacity-100"
                          >
                            <ListPlus className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {canManageOffline && (
        <OfflineBibleManagerModal
          open={offlineModalOpen}
          activeTranslation={translation}
          onClose={() => setOfflineModalOpen(false)}
          onStatusChange={setOfflineReadyCount}
        />
      )}
    </div>
  );
}

function BibleQuickThemePicker({
  activeThemeId,
  hasCustomMedia,
  onSelectTheme,
}: {
  activeThemeId: string;
  hasCustomMedia: boolean;
  onSelectTheme: (themeId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const biblePresets = useMemo(() => getBibleThemePresets(), []);
  const currentTheme = useMemo(() => getThemeById(activeThemeId), [activeThemeId]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        title="Escolher fundo sóbrio exclusivo para projeção da Bíblia"
        className={`flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors ${
          open
            ? 'border-blue-500/70 bg-blue-600/15 text-studio-text'
            : 'border-studio-border bg-studio-surface text-studio-body hover:border-blue-500/50 hover:bg-studio-elevated hover:text-studio-text'
        }`}
      >
        <Palette className="h-3.5 w-3.5 shrink-0 text-amber-400" />
        <span className="max-w-[132px] truncate">
          {hasCustomMedia ? 'Mídia da Bíblia' : currentTheme.name}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-studio-muted transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Temas de fundo da Bíblia Sagrada"
          className="absolute right-0 top-full z-40 mt-2 w-80 overflow-hidden rounded-xl border border-studio-border bg-studio-panel shadow-2xl"
        >
          <div className="border-b border-studio-border px-3.5 py-2.5">
            <div className="text-xs font-semibold text-studio-text">Fundo da Bíblia Sagrada</div>
            <div className="mt-0.5 text-[11px] text-studio-muted">
              Aplicado automaticamente em versículos sem alterar as músicas.
            </div>
          </div>
          <div className="max-h-80 space-y-1 overflow-y-auto p-2">
            {biblePresets.map((preset) => {
              const active = !hasCustomMedia && activeThemeId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onSelectTheme(preset.id);
                    setOpen(false);
                  }}
                  className={`group flex w-full items-center gap-2.5 rounded-lg border px-2 py-2 text-left transition-colors ${
                    active
                      ? 'border-blue-500/70 bg-blue-600/15'
                      : 'border-transparent hover:border-studio-border hover:bg-studio-elevated'
                  }`}
                >
                  <div
                    className="relative h-9 w-16 shrink-0 overflow-hidden rounded-md border border-white/10"
                    style={{
                      background: `radial-gradient(circle at 32% 35%, ${preset.glowColor}88 0%, ${preset.midColor}cc 48%, ${preset.baseColor} 100%)`,
                    }}
                  >
                    <ThemePresetArtwork preset={preset} idSuffix="bible-bar" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-studio-text">
                      {preset.name}
                    </div>
                    <div className="truncate text-[11px] text-studio-muted">
                      {preset.description}
                    </div>
                  </div>
                  {active && (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
