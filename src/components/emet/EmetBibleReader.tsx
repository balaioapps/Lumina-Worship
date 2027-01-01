import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  Languages,
  Link2,
  Loader2,
  MonitorPlay,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Search,
  Sparkles,
  StickyNote,
  Type,
} from 'lucide-react';
import { BIBLE_BOOKS, getBibleBookById, parseBibleReference } from '../../data/bibleBooks';
import {
  EMET_TRANSLATIONS,
  getBookAbbrev,
  getBookLabel,
  isHebrewTestament,
  loadEmetChapter,
  loadInterlinearChapter,
  loadOriginalVerseText,
  loadVerseCrossRefs,
  loadVerseNotesAndCommentaries,
  lookupStrongEntry,
  normalizeSearchText,
  type EmetCommentaryEntry,
  type EmetCrossRef,
  type EmetInterlinearWord,
  type EmetReaderPrefs,
  type EmetStrongEntry,
  type EmetTranslationId,
  type EmetVerseRow,
} from '../../lib/emetDataLoader';
import {
  decodeMorphSummary,
  getGrammarMeta,
  isKeyLexicalMorph,
} from '../../lib/emetMorphology';
import {
  buildCompactCopyAnalysis,
  buildCompactInterlinearTokens,
  formatFullModeGloss,
} from '../../lib/emetInterlinearCompact';
import {
  HIGHLIGHT_COLOR_META,
  makeVerseKey,
  type EmetHighlightColor,
  type EmetVerseBookmark,
  type EmetVerseHighlight,
  type EmetVerseNote,
} from '../../lib/emetStudioStore';

export interface EmetJumpTarget {
  bookId: number;
  chapter: number;
  verse: number;
  seq: number;
}

interface EmetBibleReaderProps {
  prefs: EmetReaderPrefs;
  onUpdatePrefs: (patch: Partial<EmetReaderPrefs>) => void;
  jumpTarget: EmetJumpTarget | null;
  onOpenStrongInLexicon: (code: string) => void;
  onProjectVerse: (
    bookId: number,
    chapter: number,
    verse: number,
    text: string,
    translation: EmetTranslationId
  ) => void;
  onAddVerseToSermon?: (
    bookId: number,
    chapter: number,
    verse: number,
    text: string,
    translation: EmetTranslationId
  ) => void;
  highlights?: EmetVerseHighlight[];
  personalNotes?: EmetVerseNote[];
  bookmarks?: EmetVerseBookmark[];
  onSetHighlight?: (
    bookId: number,
    chapter: number,
    verse: number,
    color: EmetHighlightColor | null,
    textSnippet: string,
    translation: EmetTranslationId
  ) => void;
  onSavePersonalNote?: (
    bookId: number,
    chapter: number,
    verse: number,
    content: string,
    textSnippet: string,
    translation: EmetTranslationId
  ) => void;
  onToggleBookmark?: (
    bookId: number,
    chapter: number,
    verse: number,
    textSnippet: string,
    translation: EmetTranslationId
  ) => void;
}

type ExegesisTab = 'interlinear' | 'study' | 'refs' | 'compare' | 'mine';

const COMPARE_SET: EmetTranslationId[] = ['NVI', 'ARA', 'ARC', 'KJF', 'NVT', 'NAA'];

const COMPARATOR_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  primary: EmetTranslationId;
  secondary: EmetTranslationId;
  tertiary: EmetTranslationId | '';
}> = [
  { id: 'literal', label: 'Literal · KJF + ARA', primary: 'KJF', secondary: 'ARA', tertiary: '' },
  { id: 'equilibrio', label: 'Equilíbrio · KJF + NVI', primary: 'KJF', secondary: 'NVI', tertiary: '' },
  { id: 'dinamica', label: 'Dinâmica · NVI + NTLH + NVT', primary: 'NVI', secondary: 'NTLH', tertiary: 'NVT' },
];

export function EmetBibleReader({
  prefs,
  onUpdatePrefs,
  jumpTarget,
  onOpenStrongInLexicon,
  onProjectVerse,
  onAddVerseToSermon,
  highlights = [],
  personalNotes = [],
  bookmarks = [],
  onSetHighlight,
  onSavePersonalNote,
  onToggleBookmark,
}: EmetBibleReaderProps) {
  const [bookId, setBookId] = useState(prefs.lastBookId);
  const [chapter, setChapter] = useState(prefs.lastChapter);
  const [selectedVerse, setSelectedVerse] = useState(prefs.lastVerse);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [exegesisOpen, setExegesisOpen] = useState(true);
  const [exegesisTab, setExegesisTab] = useState<ExegesisTab>(prefs.lastReferenceTab || 'interlinear');
  const [testamentFilter, setTestamentFilter] = useState<'AT' | 'NT'>(
    prefs.lastBookId <= 39 ? 'AT' : 'NT'
  );
  const [bookSearch, setBookSearch] = useState('');
  const [quickRef, setQuickRef] = useState('');
  const [quickRefError, setQuickRefError] = useState<string | null>(null);
  const [showComfort, setShowComfort] = useState(false);

  const [verses, setVerses] = useState<EmetVerseRow[]>([]);
  const [secondaryVerses, setSecondaryVerses] = useState<EmetVerseRow[]>([]);
  const [tertiaryTranslation, setTertiaryTranslation] = useState<EmetTranslationId | ''>('');
  const [tertiaryVerses, setTertiaryVerses] = useState<EmetVerseRow[]>([]);
  const [historyState, setHistoryState] = useState<{
    items: Array<{ bookId: number; chapter: number; verse: number }>;
    index: number;
  }>(() => ({
    items: [{ bookId: prefs.lastBookId, chapter: prefs.lastChapter, verse: prefs.lastVerse }],
    index: 0,
  }));
  const [hoverStrong, setHoverStrong] = useState<EmetStrongEntry | null>(null);
  const hoverCodeRef = useRef<string | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const [loadingChapter, setLoadingChapter] = useState(true);
  const [chapterError, setChapterError] = useState<string | null>(null);

  const [interlinearChapter, setInterlinearChapter] = useState<Map<number, EmetInterlinearWord[]>>(
    () => new Map()
  );
  const [loadingInterlinear, setLoadingInterlinear] = useState(false);
  const [interlinearError, setInterlinearError] = useState<string | null>(null);

  const [originalText, setOriginalText] = useState<string | null>(null);
  const [notes, setNotes] = useState<EmetCommentaryEntry[]>([]);
  const [crossRefs, setCrossRefs] = useState<EmetCrossRef[]>([]);
  const [loadingExegesis, setLoadingExegesis] = useState(false);
  const [compareVerses, setCompareVerses] = useState<
    Array<{ id: EmetTranslationId; text: string }>
  >([]);
  const [loadingCompare, setLoadingCompare] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [projectedVerseNum, setProjectedVerseNum] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteSavedFlash, setNoteSavedFlash] = useState(false);
  const [noteSourceFilter, setNoteSourceFilter] = useState<'all' | 'aquifer' | 'patristic'>('all');

  const highlightMap = useMemo(() => {
    const m = new Map<string, EmetVerseHighlight>();
    for (const h of highlights) m.set(h.key, h);
    return m;
  }, [highlights]);

  const personalNoteMap = useMemo(() => {
    const m = new Map<string, EmetVerseNote>();
    for (const n of personalNotes) m.set(n.key, n);
    return m;
  }, [personalNotes]);

  const bookmarkSet = useMemo(() => new Set(bookmarks.map((b) => b.key)), [bookmarks]);

  const selectedKey = makeVerseKey(bookId, chapter, selectedVerse);
  const selectedHighlight = highlightMap.get(selectedKey) ?? null;
  const selectedIsBookmarked = bookmarkSet.has(selectedKey);

  useEffect(() => {
    setNoteDraft(personalNoteMap.get(selectedKey)?.content ?? '');
  }, [selectedKey, personalNoteMap]);

  const verseRefs = useRef<Map<number, HTMLElement>>(new Map());
  const pendingScrollVerse = useRef<number | null>(prefs.lastVerse);

  const book = useMemo(() => getBibleBookById(bookId), [bookId]);
  const isHebrew = isHebrewTestament(bookId);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current !== null) window.clearTimeout(hoverTimerRef.current);
    };
  }, []);

  const handleStrongHoverStart = (code: string | null | undefined) => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (!code) {
      hoverCodeRef.current = null;
      setHoverStrong(null);
      return;
    }
    hoverCodeRef.current = code;
    hoverTimerRef.current = window.setTimeout(() => {
      void lookupStrongEntry(code).then((entry) => {
        if (hoverCodeRef.current === code) {
          setHoverStrong(entry);
        }
      });
    }, 120);
  };

  const handleStrongHoverEnd = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    hoverCodeRef.current = null;
    setHoverStrong(null);
  };

  const pushPassage = (
    nextBookId: number,
    nextChapter: number,
    nextVerse = 1,
    fromHistory = false
  ) => {
    const safeBook = getBibleBookById(nextBookId);
    const safeChapter = Math.max(1, Math.min(safeBook.chapters, nextChapter));
    setBookId(safeBook.id);
    setChapter(safeChapter);
    setSelectedVerse(nextVerse);
    setTestamentFilter(safeBook.testament);
    pendingScrollVerse.current = nextVerse;

    if (!fromHistory) {
      setHistoryState((prev) => {
        const sliced = prev.items.slice(0, prev.index + 1);
        const last = sliced[sliced.length - 1];
        if (
          last &&
          last.bookId === safeBook.id &&
          last.chapter === safeChapter &&
          last.verse === nextVerse
        ) {
          return prev;
        }
        const items = [
          ...sliced,
          { bookId: safeBook.id, chapter: safeChapter, verse: nextVerse },
        ].slice(-40);
        return { items, index: items.length - 1 };
      });
    }

    const existing = prefs.recentPassages.filter(
      (p) => !(p.bookId === safeBook.id && p.chapter === safeChapter)
    );
    onUpdatePrefs({
      lastBookId: safeBook.id,
      lastChapter: safeChapter,
      lastVerse: nextVerse,
      recentPassages: [{ bookId: safeBook.id, chapter: safeChapter, verse: nextVerse }, ...existing].slice(
        0,
        10
      ),
    });
  };

  const goHistory = (delta: -1 | 1) => {
    const targetIdx = historyState.index + delta;
    if (targetIdx < 0 || targetIdx >= historyState.items.length) return;
    const item = historyState.items[targetIdx];
    setHistoryState((prev) => ({ ...prev, index: targetIdx }));
    pushPassage(item.bookId, item.chapter, item.verse, true);
  };

  // Handle jumps triggered from Bible Search or external actions
  useEffect(() => {
    if (!jumpTarget) return;
    pushPassage(jumpTarget.bookId, jumpTarget.chapter, jumpTarget.verse);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpTarget?.seq]);

  // Persist selected verse when user clicks inside the same chapter
  useEffect(() => {
    onUpdatePrefs({ lastBookId: bookId, lastChapter: chapter, lastVerse: selectedVerse });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVerse]);

  // Load primary (+ optional secondary & tertiary) chapter
  useEffect(() => {
    let cancelled = false;
    setLoadingChapter(true);
    setChapterError(null);
    const primaryPromise = loadEmetChapter(prefs.translation, bookId, chapter);
    const secondaryPromise = prefs.compareMode
      ? loadEmetChapter(prefs.secondaryTranslation, bookId, chapter)
      : Promise.resolve<EmetVerseRow[]>([]);
    const tertiaryPromise =
      prefs.compareMode && tertiaryTranslation
        ? loadEmetChapter(tertiaryTranslation, bookId, chapter)
        : Promise.resolve<EmetVerseRow[]>([]);

    void Promise.all([primaryPromise, secondaryPromise, tertiaryPromise])
      .then(([prim, sec, ter]) => {
        if (cancelled) return;
        setVerses(prim);
        setSecondaryVerses(sec);
        setTertiaryVerses(ter);
        if (prim.length > 0 && !prim.some((v) => v.verse === selectedVerse)) {
          setSelectedVerse(prim[0].verse);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setChapterError(err instanceof Error ? err.message : 'Erro ao carregar capítulo.');
      })
      .finally(() => {
        if (!cancelled) setLoadingChapter(false);
      });

    return () => {
      cancelled = true;
    };
  }, [prefs.translation, prefs.compareMode, prefs.secondaryTranslation, tertiaryTranslation, bookId, chapter]);

  // Scroll to target verse once chapter finishes loading
  useEffect(() => {
    if (loadingChapter || pendingScrollVerse.current === null) return;
    const targetV = pendingScrollVerse.current;
    pendingScrollVerse.current = null;
    window.setTimeout(() => {
      const el = verseRefs.current.get(targetV);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  }, [loadingChapter, verses]);

  // Load interlinear chapter on demand
  useEffect(() => {
    if (prefs.mode !== 'interlinear' && !(prefs.mode === 'study' && exegesisOpen && exegesisTab === 'interlinear')) {
      return;
    }
    let cancelled = false;
    setLoadingInterlinear(true);
    setInterlinearError(null);
    void loadInterlinearChapter(bookId, chapter)
      .then((map) => {
        if (!cancelled) setInterlinearChapter(map);
      })
      .catch((err) => {
        if (!cancelled) {
          setInterlinearError(
            err instanceof Error ? err.message : 'Erro ao carregar interlinear do livro.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingInterlinear(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bookId, chapter, prefs.mode, exegesisOpen, exegesisTab]);

  // Load original verse text + notes + TSK cross-references for selected verse
  useEffect(() => {
    if (prefs.mode === 'reading' || !exegesisOpen) return;
    let cancelled = false;
    setLoadingExegesis(true);
    void Promise.all([
      loadOriginalVerseText(bookId, chapter, selectedVerse).catch(() => null),
      loadVerseNotesAndCommentaries(bookId, chapter, selectedVerse).catch(() => []),
      loadVerseCrossRefs(bookId, chapter, selectedVerse).catch(() => []),
    ])
      .then(([orig, comm, refs]) => {
        if (cancelled) return;
        setOriginalText(orig);
        setNotes(comm);
        setCrossRefs(refs);
      })
      .finally(() => {
        if (!cancelled) setLoadingExegesis(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bookId, chapter, selectedVerse, prefs.mode, exegesisOpen]);

  // Load side-by-side comparison translations when Compare tab is active
  useEffect(() => {
    if (prefs.mode === 'reading' || !exegesisOpen || exegesisTab !== 'compare') return;
    let cancelled = false;
    setLoadingCompare(true);
    void Promise.all(
      COMPARE_SET.map(async (id) => {
        try {
          const ch = await loadEmetChapter(id, bookId, chapter);
          const match = ch.find((v) => v.verse === selectedVerse);
          return match ? { id, text: match.text } : null;
        } catch {
          return null;
        }
      })
    )
      .then((list) => {
        if (cancelled) return;
        setCompareVerses(list.filter((item): item is { id: EmetTranslationId; text: string } => Boolean(item)));
      })
      .finally(() => {
        if (!cancelled) setLoadingCompare(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bookId, chapter, selectedVerse, prefs.mode, exegesisOpen, exegesisTab]);

  const secondaryMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const v of secondaryVerses) map.set(v.verse, v.text);
    return map;
  }, [secondaryVerses]);

  const tertiaryMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const v of tertiaryVerses) map.set(v.verse, v.text);
    return map;
  }, [tertiaryVerses]);

  const selectedVerseRow = useMemo(
    () => verses.find((v) => v.verse === selectedVerse) ?? null,
    [verses, selectedVerse]
  );

  const selectedWords = useMemo(
    () => interlinearChapter.get(selectedVerse) ?? [],
    [interlinearChapter, selectedVerse]
  );

  const noteCounts = useMemo(() => {
    let aquifer = 0;
    let patristic = 0;
    for (const n of notes) {
      if (n.category === 'patristic') patristic++;
      else aquifer++;
    }
    return { total: notes.length, aquifer, patristic };
  }, [notes]);

  const filteredNotes = useMemo(() => {
    if (noteSourceFilter === 'all') return notes;
    return notes.filter((n) =>
      noteSourceFilter === 'patristic' ? n.category === 'patristic' : n.category !== 'patristic'
    );
  }, [notes, noteSourceFilter]);

  const filteredBooks = useMemo(() => {
    const q = normalizeSearchText(bookSearch);
    return BIBLE_BOOKS.filter((b) => {
      if (q) {
        return (
          normalizeSearchText(b.name).includes(q) ||
          normalizeSearchText(b.abbrev).includes(q) ||
          b.aliases.some((a) => normalizeSearchText(a).includes(q))
        );
      }
      return b.testament === testamentFilter;
    });
  }, [bookSearch, testamentFilter]);

  const handleQuickJump = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseBibleReference(quickRef);
    if (!parsed) {
      setQuickRefError('Referência não reconhecida (ex.: Jo 3:16, Sl 23)');
      return;
    }
    setQuickRefError(null);
    setQuickRef('');
    pushPassage(parsed.book.id, parsed.chapter, parsed.startVerse ?? 1);
  };

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleProject = (row: EmetVerseRow) => {
    onProjectVerse(row.bookId, row.chapter, row.verse, row.text, prefs.translation);
    setProjectedVerseNum(row.verse);
    window.setTimeout(() => {
      setProjectedVerseNum((prev) => (prev === row.verse ? null : prev));
    }, 1800);
  };

  const stepChapter = (delta: number) => {
    if (delta < 0) {
      if (chapter > 1) {
        pushPassage(bookId, chapter - 1, 1);
      } else if (bookId > 1) {
        const prevBook = getBibleBookById(bookId - 1);
        pushPassage(prevBook.id, prevBook.chapters, 1);
      }
    } else {
      if (chapter < book.chapters) {
        pushPassage(bookId, chapter + 1, 1);
      } else if (bookId < 66) {
        pushPassage(bookId + 1, 1, 1);
      }
    }
  };

  const scriptureFontClass = prefs.fontStyle === 'serif' ? 'font-serif' : 'font-sans';

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      {/* Left Navigation Sidebar: Quick Jump, 66 Books, Chapters */}
      {sidebarOpen && (
        <aside className="flex w-64 shrink-0 flex-col border-r border-stone-200 bg-[#F4F0E8] dark:border-stone-800 dark:bg-[#151618]">
          <div className="border-b border-stone-200 p-3 dark:border-stone-800">
            <form onSubmit={handleQuickJump} className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-stone-400" />
              <input
                type="text"
                value={quickRef}
                onChange={(e) => {
                  setQuickRef(e.target.value);
                  if (quickRefError) setQuickRefError(null);
                }}
                placeholder="Ir para (ex.: Jo 3:16)"
                className="h-8 w-full rounded-lg border border-stone-300 bg-white pl-8 pr-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-amber-400"
              />
            </form>
            {quickRefError && (
              <p className="mt-1.5 text-[11px] text-rose-700 dark:text-rose-400">{quickRefError}</p>
            )}
          </div>

          {/* AT / NT Switcher + Book Filter */}
          <div className="border-b border-stone-200 p-2.5 dark:border-stone-800">
            <div className="grid grid-cols-2 rounded-lg bg-stone-200/70 p-0.5 text-xs font-semibold dark:bg-stone-800/80">
              {(['AT', 'NT'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTestamentFilter(t);
                    setBookSearch('');
                  }}
                  className={`rounded-md py-1 transition-colors ${
                    testamentFilter === t && !bookSearch
                      ? 'bg-white text-stone-900 shadow-sm dark:bg-[#25272B] dark:text-stone-100'
                      : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
                  }`}
                >
                  {t === 'AT' ? 'Antigo (39)' : 'Novo (27)'}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={bookSearch}
              onChange={(e) => setBookSearch(e.target.value)}
              placeholder="Filtrar livro..."
              className="mt-2 h-7 w-full rounded-md border border-stone-200 bg-white/80 px-2.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-100 dark:placeholder:text-stone-500"
            />
          </div>

          {/* Book List */}
          <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
            <div className="space-y-0.5">
              {filteredBooks.map((b) => {
                const active = b.id === bookId;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => pushPassage(b.id, 1, 1)}
                    className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                      active
                        ? 'bg-amber-700/12 font-semibold text-amber-900 dark:bg-amber-400/15 dark:text-amber-300'
                        : 'text-stone-700 hover:bg-stone-200/70 dark:text-stone-300 dark:hover:bg-stone-800/70'
                    }`}
                  >
                    <span className="truncate">{b.name}</span>
                    <span className="ml-2 shrink-0 font-mono text-[10px] text-stone-500 tabular-nums dark:text-stone-400">
                      {b.chapters}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Book Chapter Grid */}
          <div className="max-h-48 shrink-0 overflow-y-auto border-t border-stone-200 p-2.5 dark:border-stone-800">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-stone-600 dark:text-stone-400">
                {book.abbrev} · Capítulos
              </span>
              <span className="font-mono text-[10px] text-stone-500 tabular-nums dark:text-stone-400">
                {book.chapters}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {Array.from({ length: book.chapters }, (_, i) => i + 1).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => pushPassage(bookId, ch, 1)}
                  className={`h-7 rounded text-[11px] font-medium tabular-nums transition-colors ${
                    ch === chapter
                      ? 'bg-amber-700 text-white dark:bg-amber-500 dark:text-stone-950'
                      : 'bg-white/70 text-stone-700 hover:bg-amber-700/15 dark:bg-stone-800/70 dark:text-stone-300 dark:hover:bg-amber-400/20'
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>

          {/* Recent Passages */}
          {prefs.recentPassages.length > 0 && (
            <div className="shrink-0 border-t border-stone-200 px-2.5 py-2 dark:border-stone-800">
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Recentes
              </div>
              <div className="flex flex-wrap gap-1">
                {prefs.recentPassages.slice(0, 5).map((p) => (
                  <button
                    key={`${p.bookId}:${p.chapter}`}
                    type="button"
                    onClick={() => pushPassage(p.bookId, p.chapter, p.verse ?? 1)}
                    className="rounded border border-stone-300 bg-white/80 px-1.5 py-0.5 text-[10px] font-medium text-stone-700 transition-colors hover:border-amber-600 hover:text-amber-800 dark:border-stone-700 dark:bg-stone-800/60 dark:text-stone-300 dark:hover:border-amber-400 dark:hover:text-amber-300"
                  >
                    {getBookAbbrev(p.bookId)} {p.chapter}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      )}

      {/* Center Scripture Canvas */}
      <div className="relative flex min-w-0 flex-1 flex-col bg-[#FAF8F4] dark:bg-[#111214]">
        {/* Reader Toolbar */}
        <div className="relative flex h-12 shrink-0 items-center justify-between gap-2 border-b border-stone-200/90 px-3 dark:border-stone-800">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              title={sidebarOpen ? 'Ocultar livros' : 'Mostrar livros'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stone-600 transition-colors hover:bg-stone-200/70 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </button>

            <div className="hidden items-center gap-0.5 sm:flex">
              <button
                type="button"
                onClick={() => goHistory(-1)}
                disabled={historyState.index <= 0}
                title="Voltar passagem"
                aria-label="Voltar passagem"
                className="flex h-7 w-7 items-center justify-center rounded-md text-stone-600 transition-colors hover:bg-stone-200/70 hover:text-stone-900 disabled:opacity-30 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => goHistory(1)}
                disabled={historyState.index >= historyState.items.length - 1}
                title="Avançar passagem"
                aria-label="Avançar passagem"
                className="flex h-7 w-7 items-center justify-center rounded-md text-stone-600 transition-colors hover:bg-stone-200/70 hover:text-stone-900 disabled:opacity-30 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => stepChapter(-1)}
                title="Capítulo anterior"
                className="flex h-7 w-7 items-center justify-center rounded-md text-stone-600 hover:bg-stone-200/70 dark:text-stone-400 dark:hover:bg-stone-800"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-1.5 text-sm font-semibold tracking-tight text-stone-900 whitespace-nowrap dark:text-stone-100">
                {book.name}{' '}
                <span className="font-mono tabular-nums text-amber-800 dark:text-amber-400">
                  {chapter}
                </span>
              </span>
              <button
                type="button"
                onClick={() => stepChapter(1)}
                title="Próximo capítulo"
                className="flex h-7 w-7 items-center justify-center rounded-md text-stone-600 hover:bg-stone-200/70 dark:text-stone-400 dark:hover:bg-stone-800"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <select
              value={prefs.translation}
              onChange={(e) => onUpdatePrefs({ translation: e.target.value as EmetTranslationId })}
              aria-label="Tradução principal"
              className="h-8 rounded-lg border border-stone-300 bg-white px-2 text-xs font-semibold text-stone-800 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-200"
            >
              {EMET_TRANSLATIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.shortLabel}
                </option>
              ))}
            </select>
          </div>

          {/* Center Mode Switcher */}
          <div className="hidden items-center rounded-lg bg-stone-200/75 p-0.5 text-xs font-medium md:flex dark:bg-stone-800/80">
            {(
              [
                { id: 'reading', label: 'Leitura' },
                { id: 'study', label: 'Estudo' },
                { id: 'interlinear', label: 'Interlinear' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onUpdatePrefs({ mode: m.id })}
                className={`rounded-md px-3 py-1 transition-colors whitespace-nowrap ${
                  prefs.mode === m.id
                    ? 'bg-white font-semibold text-stone-900 shadow-sm dark:bg-[#25272B] dark:text-stone-100'
                    : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Right Reader Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onUpdatePrefs({ compareMode: !prefs.compareMode })}
              title="Comparar duas traduções lado a lado"
              className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                prefs.compareMode
                  ? 'border-amber-600/40 bg-amber-600/10 text-amber-900 dark:border-amber-400/40 dark:bg-amber-400/12 dark:text-amber-300'
                  : 'border-stone-300 bg-white/80 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300 dark:hover:bg-stone-800'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Comparar</span>
            </button>

            {prefs.compareMode && (
              <>
                <select
                  value={prefs.secondaryTranslation}
                  onChange={(e) =>
                    onUpdatePrefs({ secondaryTranslation: e.target.value as EmetTranslationId })
                  }
                  aria-label="Segunda tradução"
                  className="h-8 rounded-lg border border-stone-300 bg-white px-2 text-xs font-semibold text-stone-800 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-200"
                >
                  {EMET_TRANSLATIONS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.shortLabel}
                    </option>
                  ))}
                </select>
                <select
                  value={tertiaryTranslation}
                  onChange={(e) =>
                    setTertiaryTranslation(e.target.value as EmetTranslationId | '')
                  }
                  aria-label="Terceira tradução opcional"
                  className="hidden h-8 rounded-lg border border-stone-300 bg-white px-2 text-xs font-semibold text-stone-800 focus:border-amber-600 focus:outline-none lg:block dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-200"
                >
                  <option value="">+ 3ª</option>
                  {EMET_TRANSLATIONS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.shortLabel}
                    </option>
                  ))}
                </select>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowComfort((v) => !v)}
              title="Ajustes de leitura e gramática"
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                showComfort
                  ? 'border-amber-600/40 bg-amber-600/10 text-amber-900 dark:border-amber-400/40 dark:bg-amber-400/12 dark:text-amber-300'
                  : 'border-stone-300 bg-white/80 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300 dark:hover:bg-stone-800'
              }`}
            >
              <Type className="h-3.5 w-3.5" />
            </button>

            {prefs.mode !== 'reading' && (
              <button
                type="button"
                onClick={() => setExegesisOpen((v) => !v)}
                title={exegesisOpen ? 'Ocultar painel de exegese' : 'Mostrar painel de exegese'}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-600 transition-colors hover:bg-stone-200/70 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
              >
                {exegesisOpen ? (
                  <PanelRightClose className="h-4 w-4" />
                ) : (
                  <PanelRightOpen className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          {/* Reading Comfort & Interlinear Options Popover */}
          {showComfort && (
            <div className="absolute right-3 top-12 z-30 w-64 rounded-xl border border-stone-200 bg-white p-3 shadow-lg dark:border-stone-700 dark:bg-[#1B1D20]">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                  Tipografia
                </span>
                <span className="font-mono text-[11px] text-stone-500 tabular-nums">
                  {prefs.fontSize}px
                </span>
              </div>
              <div className="mb-3 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdatePrefs({ fontSize: Math.max(14, prefs.fontSize - 1) })}
                  className="flex-1 rounded-md border border-stone-300 py-1 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => onUpdatePrefs({ fontSize: Math.min(28, prefs.fontSize + 1) })}
                  className="flex-1 rounded-md border border-stone-300 py-1 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  A+
                </button>
              </div>
              <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg bg-stone-100 p-0.5 text-xs dark:bg-stone-800">
                <button
                  type="button"
                  onClick={() => onUpdatePrefs({ fontStyle: 'serif' })}
                  className={`rounded-md py-1 font-serif ${
                    prefs.fontStyle === 'serif'
                      ? 'bg-white font-semibold text-stone-900 shadow-sm dark:bg-[#2A2D32] dark:text-stone-100'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  Serifa
                </button>
                <button
                  type="button"
                  onClick={() => onUpdatePrefs({ fontStyle: 'sans' })}
                  className={`rounded-md py-1 font-sans ${
                    prefs.fontStyle === 'sans'
                      ? 'bg-white font-semibold text-stone-900 shadow-sm dark:bg-[#2A2D32] dark:text-stone-100'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  Sans
                </button>
              </div>
              <div className="space-y-2 border-t border-stone-200 pt-2.5 text-xs dark:border-stone-700">
                <label className="flex cursor-pointer items-center justify-between text-stone-700 dark:text-stone-300">
                  <span>Cores gramaticais</span>
                  <input
                    type="checkbox"
                    checked={prefs.grammarColors}
                    onChange={(e) => onUpdatePrefs({ grammarColors: e.target.checked })}
                    className="h-3.5 w-3.5 accent-amber-700"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between text-stone-700 dark:text-stone-300">
                  <span>Destacar termos-chave</span>
                  <input
                    type="checkbox"
                    checked={prefs.keyTermsOnly}
                    onChange={(e) => onUpdatePrefs({ keyTermsOnly: e.target.checked })}
                    className="h-3.5 w-3.5 accent-amber-700"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between text-stone-700 dark:text-stone-300">
                  <span>Mostrar morfologia</span>
                  <input
                    type="checkbox"
                    checked={prefs.showMorph}
                    onChange={(e) => onUpdatePrefs({ showMorph: e.target.checked })}
                    className="h-3.5 w-3.5 accent-amber-700"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between text-stone-700 dark:text-stone-300">
                  <span>Interlinear compacto</span>
                  <input
                    type="checkbox"
                    checked={prefs.interlinearCompact}
                    onChange={(e) => onUpdatePrefs({ interlinearCompact: e.target.checked })}
                    className="h-3.5 w-3.5 accent-amber-700"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between text-stone-700 dark:text-stone-300">
                  <span>Mostrar transliteração</span>
                  <input
                    type="checkbox"
                    checked={prefs.showInterlinearTransliteration}
                    onChange={(e) =>
                      onUpdatePrefs({ showInterlinearTransliteration: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-amber-700"
                  />
                </label>
              </div>
              {/* Compact mobile mode switcher */}
              <div className="mt-2.5 grid grid-cols-3 gap-1 border-t border-stone-200 pt-2.5 text-[11px] md:hidden dark:border-stone-700">
                {(['reading', 'study', 'interlinear'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onUpdatePrefs({ mode: m })}
                    className={`rounded py-1 font-medium ${
                      prefs.mode === m
                        ? 'bg-amber-700 text-white'
                        : 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300'
                    }`}
                  >
                    {m === 'reading' ? 'Leitura' : m === 'study' ? 'Estudo' : 'Interl.'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Scripture Body */}
        <div
          className="min-h-0 flex-1 overflow-y-auto px-6 py-8 md:px-10"
          onClick={() => {
            if (showComfort) setShowComfort(false);
          }}
        >
          <div
            className={`mx-auto ${
              prefs.compareMode
                ? tertiaryTranslation
                  ? 'max-w-7xl'
                  : 'max-w-5xl'
                : 'max-w-[72ch]'
            }`}
          >
            <header className="mb-8 border-b border-stone-200 pb-5 dark:border-stone-800">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-800/80 dark:text-amber-400/80">
                {book.testament === 'AT' ? 'Antigo Testamento' : 'Novo Testamento'} ·{' '}
                {EMET_TRANSLATIONS.find((t) => t.id === prefs.translation)?.name ?? prefs.translation}
              </div>
              <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                {book.name} {chapter}
              </h1>
              {prefs.compareMode && (
                <>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {COMPARATOR_PRESETS.map((preset) => {
                      const active =
                        prefs.translation === preset.primary &&
                        prefs.secondaryTranslation === preset.secondary &&
                        tertiaryTranslation === preset.tertiary;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            onUpdatePrefs({
                              translation: preset.primary,
                              secondaryTranslation: preset.secondary,
                            });
                            setTertiaryTranslation(preset.tertiary);
                          }}
                          className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-amber-600/50 bg-amber-600/12 text-amber-900 dark:border-amber-400/50 dark:bg-amber-400/15 dark:text-amber-300'
                              : 'border-stone-300 bg-white/80 text-stone-600 hover:text-stone-900 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300 dark:hover:text-stone-100'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                  <div
                    className={`mt-2.5 hidden gap-6 text-[11px] font-semibold uppercase tracking-wider text-stone-500 md:grid dark:text-stone-400 ${
                      tertiaryTranslation ? 'md:grid-cols-3' : 'md:grid-cols-2'
                    }`}
                  >
                    <span>{prefs.translation}</span>
                    <span>{prefs.secondaryTranslation}</span>
                    {tertiaryTranslation && <span>{tertiaryTranslation}</span>}
                  </div>
                </>
              )}
            </header>

            {loadingChapter ? (
              <div className="flex items-center justify-center gap-2 py-20 text-sm text-stone-500 dark:text-stone-400">
                <Loader2 className="h-4 w-4 animate-spin text-amber-700 dark:text-amber-400" />
                <span>Carregando {book.name} {chapter}...</span>
              </div>
            ) : chapterError ? (
              <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
                {chapterError}
              </div>
            ) : verses.length === 0 ? (
              <div className="py-16 text-center text-sm text-stone-500 dark:text-stone-400">
                Nenhum versículo encontrado para esta referência nesta tradução.
              </div>
            ) : prefs.mode === 'reading' && !prefs.compareMode ? (
              <div
                className={`${scriptureFontClass} leading-[1.85] text-stone-900 dark:text-stone-100`}
                style={{ fontSize: prefs.fontSize }}
              >
                {verses.map((v) => {
                  const isSel = v.verse === selectedVerse;
                  const hl = highlightMap.get(makeVerseKey(bookId, chapter, v.verse));
                  return (
                    <span
                      key={v.verse}
                      ref={(el) => {
                        if (el) verseRefs.current.set(v.verse, el);
                      }}
                      onClick={() => setSelectedVerse(v.verse)}
                      className={`cursor-pointer rounded px-0.5 transition-colors ${
                        hl
                          ? HIGHLIGHT_COLOR_META[hl.color].inlineClass
                          : isSel
                            ? 'bg-amber-200/55 dark:bg-amber-500/20'
                            : 'hover:bg-stone-200/50 dark:hover:bg-stone-800/60'
                      } ${isSel && hl ? 'ring-1 ring-amber-600/45' : ''}`}
                    >
                      <sup className="mr-1 font-sans text-[0.65em] font-semibold text-amber-800/80 tabular-nums dark:text-amber-400/80">
                        {v.verse}
                      </sup>
                      {v.text}{' '}
                    </span>
                  );
                })}
                {selectedVerseRow && (
                  <div className="mt-6 flex items-center justify-between rounded-xl border border-stone-200 bg-white/80 px-4 py-2.5 font-sans text-xs dark:border-stone-800 dark:bg-[#17181B]">
                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                      {book.abbrev} {chapter}:{selectedVerseRow.verse}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyText(
                            `${selectedVerseRow.text} (${book.name} ${chapter}:${selectedVerseRow.verse} · ${prefs.translation})`,
                            `read-${selectedVerseRow.verse}`
                          )
                        }
                        className="flex items-center gap-1 rounded-md border border-stone-300 px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                      >
                        {copiedKey === `read-${selectedVerseRow.verse}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        Copiar
                      </button>
                      {onAddVerseToSermon && (
                        <button
                          type="button"
                          onClick={() =>
                            onAddVerseToSermon(
                              selectedVerseRow.bookId,
                              selectedVerseRow.chapter,
                              selectedVerseRow.verse,
                              selectedVerseRow.text,
                              prefs.translation
                            )
                          }
                          className="flex items-center gap-1 rounded-md border border-amber-600/35 bg-amber-500/[0.08] px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-500/15 dark:border-amber-400/35 dark:text-amber-300"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Esboço
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleProject(selectedVerseRow)}
                        className="flex items-center gap-1 rounded-md bg-amber-700 px-2.5 py-1 font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
                      >
                        {projectedVerseNum === selectedVerseRow.verse ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <MonitorPlay className="h-3.5 w-3.5" />
                        )}
                        {projectedVerseNum === selectedVerseRow.verse
                          ? 'Projetado'
                          : 'Projetar no Lumina'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {prefs.mode === 'interlinear' && loadingInterlinear && (
                  <div className="flex items-center gap-2 rounded-lg border border-stone-200 bg-white/70 px-3 py-2 text-xs text-stone-600 dark:border-stone-800 dark:bg-[#17181B] dark:text-stone-400">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-700 dark:text-amber-400" />
                    Carregando texto original ({isHebrew ? 'Hebraico WLC' : 'Grego SBLGNT'}) de {book.name}...
                  </div>
                )}
                {prefs.mode === 'interlinear' && interlinearError && (
                  <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
                    {interlinearError}
                  </div>
                )}

                {verses.map((v) => {
                  const isSel = v.verse === selectedVerse;
                  const vKey = makeVerseKey(bookId, chapter, v.verse);
                  const hl = highlightMap.get(vKey);
                  const hasNote = personalNoteMap.has(vKey);
                  const isBm = bookmarkSet.has(vKey);
                  const secText = secondaryMap.get(v.verse);
                  const terText = tertiaryTranslation ? tertiaryMap.get(v.verse) : undefined;
                  const words = prefs.mode === 'interlinear' ? interlinearChapter.get(v.verse) ?? [] : [];

                  return (
                    <div
                      key={v.verse}
                      ref={(el) => {
                        if (el) verseRefs.current.set(v.verse, el);
                      }}
                      onClick={() => setSelectedVerse(v.verse)}
                      className={`group cursor-pointer rounded-xl border px-4 py-3 transition-colors ${
                        hl
                          ? `${HIGHLIGHT_COLOR_META[hl.color].inlineClass} ${
                              isSel
                                ? 'border-amber-600/55 dark:border-amber-400/50'
                                : 'border-transparent'
                            }`
                          : isSel
                            ? 'border-amber-600/45 bg-amber-50/80 dark:border-amber-400/40 dark:bg-amber-400/[0.06]'
                            : 'border-transparent hover:border-stone-200 hover:bg-white/60 dark:hover:border-stone-800 dark:hover:bg-[#17181B]/70'
                      }`}
                    >
                      <div
                        className={
                          prefs.compareMode
                            ? tertiaryTranslation
                              ? 'grid grid-cols-1 gap-6 md:grid-cols-3'
                              : 'grid grid-cols-1 gap-6 md:grid-cols-2'
                            : ''
                        }
                      >
                        <div
                          className={`${scriptureFontClass} leading-[1.7] text-stone-900 dark:text-stone-100`}
                          style={{ fontSize: prefs.fontSize }}
                        >
                          <span className="mr-2 inline-flex items-center gap-1 font-sans text-xs font-bold text-amber-800/85 tabular-nums dark:text-amber-400/85">
                            {v.verse}
                            {isBm && (
                              <Bookmark className="h-3 w-3 fill-amber-600 text-amber-600 dark:fill-amber-400 dark:text-amber-400" />
                            )}
                            {hasNote && (
                              <StickyNote className="h-3 w-3 text-sky-700 dark:text-sky-400" />
                            )}
                          </span>
                          {v.text}
                        </div>
                        {prefs.compareMode && (
                          <div
                            className={`${scriptureFontClass} border-t border-stone-200 pt-2 leading-[1.7] text-stone-700 md:border-l md:border-t-0 md:pl-6 md:pt-0 dark:border-stone-800 dark:text-stone-300`}
                            style={{ fontSize: Math.max(14, prefs.fontSize - 1) }}
                          >
                            <span className="mr-2 font-sans text-[10px] font-semibold uppercase tracking-wide text-stone-500">
                              {prefs.secondaryTranslation}
                            </span>
                            {secText ?? (
                              <span className="font-sans text-xs italic text-stone-500 dark:text-stone-400">
                                Sem texto nesta versão (diferença de versificação)
                              </span>
                            )}
                          </div>
                        )}
                        {prefs.compareMode && tertiaryTranslation && (
                          <div
                            className={`${scriptureFontClass} border-t border-stone-200 pt-2 leading-[1.7] text-stone-700 md:border-l md:border-t-0 md:pl-6 md:pt-0 dark:border-stone-800 dark:text-stone-300`}
                            style={{ fontSize: Math.max(14, prefs.fontSize - 1) }}
                          >
                            <span className="mr-2 font-sans text-[10px] font-semibold uppercase tracking-wide text-stone-500">
                              {tertiaryTranslation}
                            </span>
                            {terText ?? (
                              <span className="font-sans text-xs italic text-stone-500 dark:text-stone-400">
                                Sem texto nesta versão (diferença de versificação)
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Inline Interlinear Word Cards / Compact Continuous View */}
                      {prefs.mode === 'interlinear' && words.length > 0 && (() => {
                        const compactTokens = buildCompactInterlinearTokens(words);
                        const copyId = `interl-${v.verse}`;
                        return (
                          <div className="mt-3 border-t border-stone-200/80 pt-2.5 dark:border-stone-800/80">
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-sans text-[11px]">
                              <span className="font-medium text-stone-500 dark:text-stone-400">
                                {isHebrew
                                  ? '← Hebraico (dir. → esq.)'
                                  : 'Grego Koiné (esq. → dir.)'}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <div className="flex items-center rounded-md bg-stone-200/75 p-0.5 text-[10px] dark:bg-stone-800">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onUpdatePrefs({ interlinearCompact: false });
                                    }}
                                    className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                                      !prefs.interlinearCompact
                                        ? 'bg-white text-stone-900 shadow-xs dark:bg-[#25272B] dark:text-stone-100'
                                        : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
                                    }`}
                                  >
                                    Blocos
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onUpdatePrefs({ interlinearCompact: true });
                                    }}
                                    className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                                      prefs.interlinearCompact
                                        ? 'bg-white text-stone-900 shadow-xs dark:bg-[#25272B] dark:text-stone-100'
                                        : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
                                    }`}
                                  >
                                    Compacto
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onUpdatePrefs({
                                      showInterlinearTransliteration:
                                        !prefs.showInterlinearTransliteration,
                                    });
                                  }}
                                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                                    prefs.showInterlinearTransliteration
                                      ? 'border-amber-600/40 bg-amber-500/10 text-amber-900 dark:border-amber-400/40 dark:text-amber-300'
                                      : 'border-stone-300 text-stone-500 hover:text-stone-800 dark:border-stone-700 dark:text-stone-400'
                                  }`}
                                >
                                  Translit.
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleCopyText(
                                      buildCompactCopyAnalysis({
                                        reference: `${book.name} ${chapter}:${v.verse}`,
                                        translationLabel: prefs.translation,
                                        verseText: v.text,
                                        words,
                                        isHebrew,
                                      }),
                                      copyId
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-1.5 py-0.5 text-[10px] font-medium text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300 dark:hover:bg-stone-800"
                                >
                                  {copiedKey === copyId ? (
                                    <Check className="h-2.5 w-2.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-2.5 w-2.5" />
                                  )}
                                  {copiedKey === copyId ? 'Copiado' : 'Copiar análise'}
                                </button>
                              </div>
                            </div>

                            {prefs.interlinearCompact ? (
                              <div className="space-y-2 rounded-lg border border-stone-200/90 bg-white/80 p-3 dark:border-stone-800 dark:bg-[#16181B]">
                                <div
                                  dir={isHebrew ? 'rtl' : 'ltr'}
                                  className="flex flex-wrap gap-x-2 gap-y-1 font-serif text-lg leading-relaxed text-stone-900 dark:text-stone-50"
                                >
                                  {compactTokens.map(({ word: w }) => {
                                    const meta = getGrammarMeta(w.morphCode);
                                    const dimmed = prefs.keyTermsOnly && !isKeyLexicalMorph(w.morphCode);
                                    return (
                                      <button
                                        key={`${v.verse}-c-${w.wordOrder}`}
                                        type="button"
                                        onMouseEnter={() => handleStrongHoverStart(w.strongCode)}
                                        onMouseLeave={handleStrongHoverEnd}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedVerse(v.verse);
                                          if (w.strongCode) onOpenStrongInLexicon(w.strongCode);
                                        }}
                                        title={`${w.transliteration} · ${formatFullModeGloss(w.glossPt)} · ${decodeMorphSummary(w.morphCode)}${
                                          w.strongCode ? ` (${w.strongCode})` : ''
                                        }`}
                                        className={`rounded px-0.5 transition-colors hover:bg-amber-500/15 ${
                                          prefs.grammarColors
                                            ? `underline decoration-2 underline-offset-4 ${meta.tagClass}`
                                            : ''
                                        } ${dimmed ? 'opacity-40 hover:opacity-100' : ''}`}
                                      >
                                        {w.originalText}
                                      </button>
                                    );
                                  })}
                                </div>
                                {prefs.showInterlinearTransliteration && (
                                  <div
                                    dir="ltr"
                                    className="flex flex-wrap gap-x-1.5 gap-y-0.5 font-sans text-xs italic text-stone-500 dark:text-stone-400"
                                  >
                                    {compactTokens.map(({ word: w }) => (
                                      <button
                                        key={`${v.verse}-tr-${w.wordOrder}`}
                                        type="button"
                                        onMouseEnter={() => handleStrongHoverStart(w.strongCode)}
                                        onMouseLeave={handleStrongHoverEnd}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedVerse(v.verse);
                                          if (w.strongCode) onOpenStrongInLexicon(w.strongCode);
                                        }}
                                        className="rounded px-0.5 hover:bg-amber-500/10 hover:text-amber-800 dark:hover:text-amber-300"
                                      >
                                        {w.transliteration}
                                      </button>
                                    ))}
                                  </div>
                                )}
                                <div
                                  dir="ltr"
                                  className="border-t border-stone-200/70 pt-1.5 font-sans text-xs leading-relaxed text-stone-700 dark:border-stone-800 dark:text-stone-300"
                                >
                                  <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-800/80 dark:text-amber-400/80">
                                    Literal:
                                  </span>
                                  {compactTokens
                                    .map((t) => t.compactGloss)
                                    .filter(Boolean)
                                    .join(' ')}
                                </div>
                              </div>
                            ) : (
                              <div
                                dir={isHebrew ? 'rtl' : 'ltr'}
                                className="flex flex-wrap gap-1.5"
                              >
                                {compactTokens.map(({ word: w, fullGloss }) => {
                                  const meta = getGrammarMeta(w.morphCode);
                                  const isKey = isKeyLexicalMorph(w.morphCode);
                                  const dimmed = prefs.keyTermsOnly && !isKey;
                                  const cardTone = prefs.grammarColors
                                    ? meta.cardClass
                                    : 'border-stone-200 bg-white dark:border-stone-800 dark:bg-[#17181B]';
                                  return (
                                    <button
                                      key={`${v.verse}-${w.wordOrder}`}
                                      type="button"
                                      dir={isHebrew ? 'rtl' : 'ltr'}
                                      onMouseEnter={() => handleStrongHoverStart(w.strongCode)}
                                      onMouseLeave={handleStrongHoverEnd}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedVerse(v.verse);
                                        if (w.strongCode) onOpenStrongInLexicon(w.strongCode);
                                      }}
                                      title={`${w.transliteration} · ${decodeMorphSummary(w.morphCode)}${
                                        w.strongCode ? ` · Clique para abrir ${w.strongCode}` : ''
                                      }`}
                                      className={`flex flex-col items-start rounded-lg border px-2 py-1.5 text-left transition-opacity hover:ring-1 hover:ring-amber-600/50 ${cardTone} ${
                                        dimmed ? 'opacity-35 hover:opacity-100' : ''
                                      }`}
                                    >
                                      <span className="font-serif text-base font-medium leading-tight text-stone-900 dark:text-stone-50">
                                        {w.originalText}
                                      </span>
                                      {prefs.showInterlinearTransliteration && (
                                        <span
                                          dir="ltr"
                                          className="mt-0.5 text-[10px] italic text-stone-500 dark:text-stone-400"
                                        >
                                          {w.transliteration}
                                        </span>
                                      )}
                                      <span
                                        dir="ltr"
                                        className="mt-0.5 text-[11px] font-medium text-stone-800 dark:text-stone-200"
                                      >
                                        {fullGloss}
                                      </span>
                                      <div dir="ltr" className="mt-0.5 flex items-center gap-1.5">
                                        {w.strongCode && (
                                          <span
                                            className={`font-mono text-[10px] font-semibold tabular-nums ${
                                              prefs.grammarColors
                                                ? meta.tagClass
                                                : 'text-amber-800 dark:text-amber-400'
                                            }`}
                                          >
                                            {w.strongCode}
                                          </span>
                                        )}
                                        {prefs.showMorph && w.morphCode && (
                                          <span className="font-mono text-[9px] text-stone-500 dark:text-stone-400">
                                            {w.morphCode}
                                          </span>
                                        )}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Quick Inline Action Bar on Selected Verse */}
                      {isSel && (
                        <div className="mt-2.5 flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleCopyText(
                                `${v.text} (${book.name} ${chapter}:${v.verse} · ${prefs.translation})`,
                                `v-${v.verse}`
                              );
                            }}
                            className="flex h-7 items-center gap-1 rounded-md border border-stone-300 bg-white px-2 text-[11px] font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300 dark:hover:bg-stone-800"
                          >
                            {copiedKey === `v-${v.verse}` ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            Copiar
                          </button>
                          {onAddVerseToSermon && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onAddVerseToSermon(
                                  v.bookId,
                                  v.chapter,
                                  v.verse,
                                  v.text,
                                  prefs.translation
                                );
                              }}
                              className="flex h-7 items-center gap-1 rounded-md border border-amber-600/35 bg-amber-500/[0.08] px-2 text-[11px] font-medium text-amber-900 hover:bg-amber-500/15 dark:border-amber-400/35 dark:text-amber-300"
                            >
                              <Plus className="h-3 w-3" />
                              Esboço
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleProject(v);
                            }}
                            className="flex h-7 items-center gap-1 rounded-md bg-amber-700 px-2.5 text-[11px] font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
                          >
                            {projectedVerseNum === v.verse ? (
                              <Check className="h-3 w-3" />
                            ) : (
                              <MonitorPlay className="h-3 w-3" />
                            )}
                            {projectedVerseNum === v.verse ? 'Projetado' : 'Projetar no Lumina'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Footer Chapter Navigation */}
            {!loadingChapter && verses.length > 0 && (
              <div className="mt-10 flex items-center justify-between border-t border-stone-200 pt-5 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => stepChapter(-1)}
                  disabled={bookId === 1 && chapter === 1}
                  className="flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 disabled:opacity-40 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Capítulo anterior
                </button>
                <span className="font-mono text-xs text-stone-500 tabular-nums dark:text-stone-400">
                  {book.abbrev} {chapter} / {book.chapters}
                </span>
                <button
                  type="button"
                  onClick={() => stepChapter(1)}
                  disabled={bookId === 66 && chapter === book.chapters}
                  className="flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 disabled:opacity-40 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  Próximo capítulo
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Non-blocking Strong Hover Preview Bar (Interlinear mode) */}
        {hoverStrong && (
          <div className="pointer-events-none absolute bottom-4 left-4 z-20 max-w-md rounded-xl border border-amber-600/30 bg-[#FAF8F4]/95 px-3.5 py-2.5 shadow-lg backdrop-blur-md dark:border-amber-400/25 dark:bg-[#191A1E]/95">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-[11px] font-bold text-amber-800 tabular-nums dark:text-amber-400">
                {hoverStrong.code}
              </span>
              <span className="font-serif text-lg font-semibold leading-none text-stone-900 dark:text-stone-50">
                {hoverStrong.lemma}
              </span>
              {hoverStrong.transliteration && (
                <span className="text-xs italic text-stone-500 dark:text-stone-400">
                  {hoverStrong.transliteration}
                </span>
              )}
            </div>
            {hoverStrong.shortDef && (
              <p className="mt-1 line-clamp-2 text-xs leading-snug text-stone-700 dark:text-stone-300">
                {hoverStrong.shortDef}
              </p>
            )}
            <div className="mt-1 text-[10px] font-medium text-stone-500 dark:text-stone-400">
              Clique para abrir o verbete completo no Léxico Strong
            </div>
          </div>
        )}
      </div>

      {/* Right Collapsible Exegesis Panel */}
      {prefs.mode !== 'reading' && exegesisOpen && (
        <aside className="flex w-80 shrink-0 flex-col border-l border-stone-200 bg-[#F4F0E8] lg:w-96 dark:border-stone-800 dark:bg-[#151618]">
          {/* Panel Header */}
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-stone-200 px-3 dark:border-stone-800">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-stone-900 dark:text-stone-100">
                {book.name} {chapter}:{selectedVerse}
              </div>
              <div className="text-[10px] text-stone-500 dark:text-stone-400">
                Painel de Exegese · {isHebrew ? 'AT Hebraico' : 'NT Grego'}
              </div>
            </div>
            {selectedVerseRow && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText(
                      `${selectedVerseRow.text} (${book.name} ${chapter}:${selectedVerseRow.verse} · ${prefs.translation})`,
                      'panel'
                    )
                  }
                  title="Copiar versículo"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-stone-600 hover:bg-stone-200/70 dark:text-stone-400 dark:hover:bg-stone-800"
                >
                  {copiedKey === 'panel' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleProject(selectedVerseRow)}
                  title="Projetar versículo no telão do Lumina"
                  className="flex h-7 items-center gap-1 rounded-md bg-amber-700 px-2 text-[11px] font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
                >
                  <MonitorPlay className="h-3 w-3" />
                  <span>{projectedVerseNum === selectedVerseRow.verse ? 'Ok' : 'Projetar'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Exegesis Sub-tabs */}
          <div className="grid shrink-0 grid-cols-5 border-b border-stone-200 bg-[#EFEAE0] p-1 text-[10px] font-medium dark:border-stone-800 dark:bg-[#111214]">
            {(
              [
                { id: 'interlinear', label: 'Original', icon: Languages },
                { id: 'study', label: 'Notas', icon: BookOpen },
                { id: 'refs', label: 'Ref.', icon: Link2 },
                { id: 'compare', label: 'Versões', icon: Columns2 },
                { id: 'mine', label: 'Caderno', icon: StickyNote },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = exegesisTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setExegesisTab(t.id);
                    onUpdatePrefs({ lastReferenceTab: t.id });
                  }}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-md py-1 transition-colors ${
                    active
                      ? 'bg-white font-semibold text-amber-900 shadow-sm dark:bg-[#222428] dark:text-amber-300'
                      : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Body */}
          <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
            {exegesisTab === 'interlinear' && (
              <div className="space-y-3">
                {originalText && (
                  <div className="rounded-xl border border-stone-200 bg-white p-3 dark:border-stone-800 dark:bg-[#1B1D20]">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                        {isHebrew ? 'Texto Massorético (WLC)' : 'Grego Koine (SBLGNT)'}
                      </span>
                      {selectedWords.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyText(
                              buildCompactCopyAnalysis({
                                reference: `${book.name} ${chapter}:${selectedVerse}`,
                                translationLabel: prefs.translation,
                                verseText: selectedVerseRow?.text ?? '',
                                words: selectedWords,
                                isHebrew,
                              }),
                              'panel-interl'
                            )
                          }
                          className="inline-flex items-center gap-1 rounded border border-stone-200 px-1.5 py-0.5 text-[10px] font-medium text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                        >
                          {copiedKey === 'panel-interl' ? (
                            <Check className="h-2.5 w-2.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-2.5 w-2.5" />
                          )}
                          {copiedKey === 'panel-interl' ? 'Copiado' : 'Copiar análise'}
                        </button>
                      )}
                    </div>
                    <p
                      dir={isHebrew ? 'rtl' : 'ltr'}
                      className="font-serif text-lg leading-relaxed text-stone-900 dark:text-stone-50"
                    >
                      {originalText}
                    </p>
                  </div>
                )}

                {loadingInterlinear ? (
                  <div className="flex items-center gap-2 py-8 text-xs text-stone-500 dark:text-stone-400">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-700 dark:text-amber-400" />
                    <span>Carregando análise palavra por palavra...</span>
                  </div>
                ) : selectedWords.length === 0 ? (
                  <p className="py-6 text-center text-xs text-stone-500 dark:text-stone-400">
                    Nenhuma análise interlinear disponível para este versículo.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedWords.map((w) => {
                      const meta = getGrammarMeta(w.morphCode);
                      return (
                        <div
                          key={`${w.verse}-${w.wordOrder}`}
                          className={`rounded-lg border px-3 py-2 ${
                            prefs.grammarColors
                              ? meta.cardClass
                              : 'border-stone-200 bg-white dark:border-stone-800 dark:bg-[#1B1D20]'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span
                              dir={isHebrew ? 'rtl' : 'ltr'}
                              className="font-serif text-base font-medium text-stone-900 dark:text-stone-50"
                            >
                              {w.originalText}
                            </span>
                            {w.strongCode && (
                              <button
                                type="button"
                                onClick={() => onOpenStrongInLexicon(w.strongCode)}
                                className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 underline-offset-2 hover:underline tabular-nums dark:bg-black/30 dark:text-amber-300"
                              >
                                {w.strongCode}
                              </button>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center justify-between gap-1 text-[11px]">
                            <span className="font-medium text-stone-800 dark:text-stone-200">
                              {formatFullModeGloss(w.glossPt)}
                            </span>
                            <span className="italic text-stone-500 dark:text-stone-400">
                              {w.transliteration}
                            </span>
                          </div>
                          <div className="mt-1 text-[10px] text-stone-600 dark:text-stone-400">
                            {decodeMorphSummary(w.morphCode)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {exegesisTab === 'study' && (
              <div className="space-y-3">
                {!loadingExegesis && noteCounts.total > 0 && (
                  <div className="flex flex-wrap items-center gap-1 rounded-lg bg-stone-200/70 p-1 text-[10px] font-medium dark:bg-stone-800/80">
                    {(
                      [
                        { id: 'all', label: `Todas (${noteCounts.total})` },
                        { id: 'aquifer', label: `Estudo (${noteCounts.aquifer})` },
                        { id: 'patristic', label: `Pais da Igreja (${noteCounts.patristic})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setNoteSourceFilter(tab.id)}
                        className={`flex-1 rounded-md px-2 py-1 transition-colors whitespace-nowrap ${
                          noteSourceFilter === tab.id
                            ? 'bg-white font-semibold text-stone-900 shadow-xs dark:bg-[#25272B] dark:text-stone-100'
                            : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}

                {loadingExegesis ? (
                  <div className="flex items-center gap-2 py-8 text-xs text-stone-500 dark:text-stone-400">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-700 dark:text-amber-400" />
                    <span>Carregando notas, perícopes e Catena Patrística...</span>
                  </div>
                ) : filteredNotes.length === 0 ? (
                  <div className="rounded-xl border border-stone-200 bg-white/70 p-4 text-center text-xs text-stone-500 dark:border-stone-800 dark:bg-[#1B1D20] dark:text-stone-400">
                    <Sparkles className="mx-auto mb-2 h-4 w-4 text-amber-700/60 dark:text-amber-400/60" />
                    <p className="font-medium text-stone-700 dark:text-stone-300">
                      Sem nota nesta categoria
                    </p>
                    <p className="mt-1">
                      {book.abbrev} {chapter}:{selectedVerse} não possui comentário{' '}
                      {noteSourceFilter === 'patristic'
                        ? 'dos Pais da Igreja (Catena)'
                        : noteSourceFilter === 'aquifer'
                          ? 'Aquifer / Tyndale (PT-BR)'
                          : 'Aquifer / Tyndale ou Pais da Igreja (Catena)'}{' '}
                      indexado.
                    </p>
                  </div>
                ) : (
                  filteredNotes.map((n, idx) => {
                    const isPatristic = n.category === 'patristic';
                    return (
                      <article
                        key={`${n.source}-${n.title}-${idx}`}
                        className={`rounded-xl border p-3.5 ${
                          isPatristic
                            ? 'border-indigo-500/25 bg-indigo-500/[0.04] dark:border-indigo-400/25 dark:bg-indigo-400/[0.06]'
                            : 'border-stone-200 bg-white dark:border-stone-800 dark:bg-[#1B1D20]'
                        }`}
                      >
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider ${
                              isPatristic
                                ? 'text-indigo-800 dark:text-indigo-300'
                                : 'text-amber-800 dark:text-amber-400'
                            }`}
                          >
                            {n.source}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {n.rangeLabel && (
                              <span className="rounded bg-amber-500/12 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-900 dark:bg-amber-400/15 dark:text-amber-300">
                                {n.isPericopeContext ? `Perícope · ${n.rangeLabel}` : n.rangeLabel}
                              </span>
                            )}
                            {!n.rangeLabel && n.type && (
                              <span className="text-[10px] text-stone-500 dark:text-stone-400">
                                {isPatristic ? 'Patrística' : 'Versículo'}
                              </span>
                            )}
                          </div>
                        </div>
                        {n.title && (
                          <h3 className="mb-1.5 text-xs font-semibold text-stone-900 dark:text-stone-100">
                            {n.title}
                          </h3>
                        )}
                        <p className="whitespace-pre-line text-xs leading-relaxed text-stone-700 dark:text-stone-300">
                          {n.content}
                        </p>
                      </article>
                    );
                  })
                )}
              </div>
            )}

            {exegesisTab === 'refs' && (
              <div className="space-y-2">
                {!loadingExegesis && crossRefs.length > 0 && (
                  <div className="flex items-center justify-between px-0.5 text-[10px] font-medium text-stone-500 dark:text-stone-400">
                    <span>Citações AT ↔ NT &amp; TSK</span>
                    <span className="font-mono tabular-nums">{crossRefs.length} refs</span>
                  </div>
                )}
                {loadingExegesis ? (
                  <div className="flex items-center gap-2 py-8 text-xs text-stone-500 dark:text-stone-400">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-700 dark:text-amber-400" />
                    <span>Carregando citações e referências TSK...</span>
                  </div>
                ) : crossRefs.length === 0 ? (
                  <div className="rounded-xl border border-stone-200 bg-white/70 p-4 text-center text-xs text-stone-500 dark:border-stone-800 dark:bg-[#1B1D20] dark:text-stone-400">
                    Nenhuma citação AT ↔ NT ou referência cruzada TSK registrada para{' '}
                    {book.abbrev} {chapter}:{selectedVerse}.
                  </div>
                ) : (
                  crossRefs.map((ref, idx) => (
                    <button
                      key={`${ref.toBook}-${ref.toChapter}-${ref.toVerse}-${idx}`}
                      type="button"
                      onClick={() => pushPassage(ref.toBook, ref.toChapter, ref.toVerse)}
                      className="block w-full rounded-xl border border-stone-200 bg-white p-3 text-left transition-colors hover:border-amber-600/50 hover:bg-amber-50/40 dark:border-stone-800 dark:bg-[#1B1D20] dark:hover:border-amber-400/40 dark:hover:bg-amber-400/[0.06]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                          {getBookLabel(ref.toBook)} {ref.toChapter}:{ref.toVerse}
                        </span>
                        {ref.theme && (
                          <span className="truncate text-[10px] text-stone-500 dark:text-stone-400">
                            {ref.theme}
                          </span>
                        )}
                      </div>
                      {ref.previewText && (
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-stone-600 dark:text-stone-400">
                          {ref.previewText}
                        </p>
                      )}
                    </button>
                  ))
                )}
              </div>
            )}

            {exegesisTab === 'compare' && (
              <div className="space-y-2.5">
                {loadingCompare ? (
                  <div className="flex items-center gap-2 py-8 text-xs text-stone-500 dark:text-stone-400">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-700 dark:text-amber-400" />
                    <span>Carregando traduções para comparação...</span>
                  </div>
                ) : (
                  <>
                    {(() => {
                      const present = new Set(compareVerses.map((item) => item.id));
                      const missing = COMPARE_SET.filter((id) => !present.has(id));
                      if (missing.length === 0) return null;
                      return (
                        <div className="rounded-lg border border-amber-600/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-400/30 dark:text-amber-200">
                          Sem texto em: {missing.join(', ')} (diferença de versificação)
                        </div>
                      );
                    })()}
                    {compareVerses.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-stone-200 bg-white p-3 dark:border-stone-800 dark:bg-[#1B1D20]"
                      >
                        <div className="mb-1 flex items-center justify-between">
                          <span className="text-[11px] font-bold text-amber-800 dark:text-amber-400">
                            {item.id}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onProjectVerse(bookId, chapter, selectedVerse, item.text, item.id)
                            }
                            className="text-[10px] font-medium text-stone-500 hover:text-amber-800 dark:text-stone-400 dark:hover:text-amber-300"
                          >
                            Projetar
                          </button>
                        </div>
                        <p className={`${scriptureFontClass} text-sm leading-relaxed text-stone-800 dark:text-stone-200`}>
                          {item.text}
                        </p>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}

            {exegesisTab === 'mine' && selectedVerseRow && (
              <div className="space-y-4">
                {/* Highlight Color Picker */}
                <div className="rounded-xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-[#1B1D20]">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                      Destaque do versículo
                    </span>
                    {onToggleBookmark && (
                      <button
                        type="button"
                        onClick={() =>
                          onToggleBookmark(
                            bookId,
                            chapter,
                            selectedVerseRow.verse,
                            selectedVerseRow.text,
                            prefs.translation
                          )
                        }
                        className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          selectedIsBookmarked
                            ? 'border-amber-600/40 bg-amber-500/15 text-amber-900 dark:border-amber-400/40 dark:text-amber-300'
                            : 'border-stone-300 text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300'
                        }`}
                      >
                        <Bookmark
                          className={`h-3 w-3 ${selectedIsBookmarked ? 'fill-current' : ''}`}
                        />
                        {selectedIsBookmarked ? 'Favorito' : 'Favoritar'}
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {(['amber', 'emerald', 'sky', 'rose'] as EmetHighlightColor[]).map((c) => {
                      const active = selectedHighlight?.color === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          title={HIGHLIGHT_COLOR_META[c].label}
                          onClick={() =>
                            onSetHighlight?.(
                              bookId,
                              chapter,
                              selectedVerseRow.verse,
                              active ? null : c,
                              selectedVerseRow.text,
                              prefs.translation
                            )
                          }
                          className={`h-6 w-6 rounded-full transition-transform ${HIGHLIGHT_COLOR_META[c].swatchClass} ${
                            active
                              ? 'scale-110 ring-2 ring-stone-900 ring-offset-2 dark:ring-stone-100 dark:ring-offset-[#1B1D20]'
                              : 'opacity-75 hover:opacity-100'
                          }`}
                        />
                      );
                    })}
                    {selectedHighlight && (
                      <button
                        type="button"
                        onClick={() =>
                          onSetHighlight?.(
                            bookId,
                            chapter,
                            selectedVerseRow.verse,
                            null,
                            selectedVerseRow.text,
                            prefs.translation
                          )
                        }
                        className="ml-auto text-[11px] font-medium text-stone-500 hover:text-rose-700 dark:text-stone-400 dark:hover:text-rose-300"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                </div>

                {/* Personal Note Editor */}
                <div className="rounded-xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-[#1B1D20]">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                      Minha anotação
                    </span>
                    {noteSavedFlash && (
                      <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        Salva
                      </span>
                    )}
                  </div>
                  <textarea
                    rows={6}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder={`Escreva suas observações, exegese ou aplicação de ${book.abbrev} ${chapter}:${selectedVerseRow.verse}...`}
                    className="w-full resize-y rounded-lg border border-stone-300 bg-[#FAF8F4] p-2.5 text-xs leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#141518] dark:text-stone-100"
                  />
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        onSavePersonalNote?.(
                          bookId,
                          chapter,
                          selectedVerseRow.verse,
                          noteDraft,
                          selectedVerseRow.text,
                          prefs.translation
                        );
                        setNoteSavedFlash(true);
                        window.setTimeout(() => setNoteSavedFlash(false), 1400);
                      }}
                      className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950"
                    >
                      Salvar anotação
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
