import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Hash,
  Loader2,
  Play,
  Search,
  Split,
  X,
} from 'lucide-react';
import {
  BIBLE_BOOKS,
  formatBibleReferenceLabel,
  getBibleBookById,
  parseBibleReference,
  parsePendingNumbers,
} from '../../data/bibleBooks';
import { BIBLE_TRANSLATIONS } from '../../data/bibleTranslations';
import { fetchBibleChapter } from '../../data/offlineBible';
import { getHighlightSegments, normalizeBibleText } from '../../lib/bibleHighlight';
import type { BibleTranslation, BibleVerse, RemoteCommand, RemoteSnapshot } from '../../types/worship';

interface RemoteBibleTabProps {
  snapshot: RemoteSnapshot | null;
  onSendCommand: (cmd: RemoteCommand) => Promise<void> | void;
  onProjected?: () => void;
}

type PickerStep = 'closed' | 'quickref' | 'book' | 'chapter' | 'verse';

function normalizeText(value: string): string {
  return normalizeBibleText(value);
}

function renderHighlighted(text: string, query: string) {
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

export function RemoteBibleTab({ snapshot, onSendCommand, onProjected }: RemoteBibleTabProps) {
  const [translation, setTranslation] = useState<BibleTranslation>(
    snapshot?.bible.translation ?? 'NVI'
  );
  const [bookId, setBookId] = useState<number>(snapshot?.bible.bookId ?? 43);
  const [chapter, setChapter] = useState<number>(snapshot?.bible.chapter ?? 3);
  const [verses, setVerses] = useState<BibleVerse[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [pickerStep, setPickerStep] = useState<PickerStep>('closed');
  const [testament, setTestament] = useState<'ALL' | 'AT' | 'NT'>('ALL');
  const [bookSearch, setBookSearch] = useState('');
  const [chapterNumInput, setChapterNumInput] = useState('');
  const [verseNumInput, setVerseNumInput] = useState('');
  const [pendingRef, setPendingRef] = useState<{
    chapter: number | null;
    startVerse: number | null;
  }>({ chapter: null, startVerse: null });
  const [focusedVerse, setFocusedVerse] = useState<number | null>(null);
  const [pendingScrollVerse, setPendingScrollVerse] = useState<number | null>(null);

  const [quickInput, setQuickInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchScope, setSearchScope] = useState<'ALL' | 'AT' | 'NT'>('ALL');
  const [lastSearchQuery, setLastSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<
    { bookId: number; chapter: number; verse: number; text: string }[] | null
  >(null);

  const verseRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const searchAbortRef = useRef<AbortController | null>(null);
  const scrollRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      searchAbortRef.current?.abort();
      searchAbortRef.current = null;
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, []);

  const selectedBook = getBibleBookById(bookId);
  const parsedQuickRef = useMemo(() => parseBibleReference(quickInput), [quickInput]);
  const parsedPendingNumbers = useMemo(() => parsePendingNumbers(quickInput), [quickInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    verseRefs.current.clear();
    void fetchBibleChapter(translation, bookId, chapter)
      .then((res) => {
        if (!cancelled) {
          setVerses(res.verses);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setVerses([]);
          setLoadError('Não foi possível carregar este capítulo no momento.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [translation, bookId, chapter]);

  const filteredBooks = useMemo(() => {
    const q = normalizeText(bookSearch);
    return BIBLE_BOOKS.filter((b) => {
      if (testament !== 'ALL' && b.testament !== testament) return false;
      if (!q) return true;
      return (
        normalizeText(b.name).includes(q) ||
        normalizeText(b.abbrev).includes(q) ||
        b.aliases.some((a) => normalizeText(a).includes(q))
      );
    });
  }, [testament, bookSearch]);

  const handleProjectVerse = (startVerse: number, endVerse = startVerse, targetBookId = bookId, targetChapter = chapter) => {
    void onSendCommand({
      action: 'PROJECT_BIBLE',
      translation,
      bookId: targetBookId,
      chapter: targetChapter,
      startVerse,
      endVerse,
    });
    onProjected?.();
  };

  const scrollToVerse = (verseNum: number) => {
    setFocusedVerse(verseNum);
    if (scrollRafRef.current !== null) {
      window.cancelAnimationFrame(scrollRafRef.current);
    }
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const el = verseRefs.current.get(verseNum);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  };

  useEffect(() => {
    if (pendingScrollVerse === null || verses.length === 0) return;
    const clamped = Math.max(1, Math.min(pendingScrollVerse, verses[verses.length - 1].verse));
    scrollToVerse(clamped);
    setPendingScrollVerse(null);
  }, [pendingScrollVerse, verses]);

  const openAndFocusRef = (targetBookId: number, targetChapter: number, targetVerse?: number) => {
    searchAbortRef.current?.abort();
    searchAbortRef.current = null;
    setSearching(false);
    setSearchResults(null);
    setSearchError(null);
    setPickerStep('closed');
    if (targetBookId === bookId && targetChapter === chapter && targetVerse) {
      scrollToVerse(targetVerse);
      return;
    }
    setBookId(targetBookId);
    setChapter(targetChapter);
    if (targetVerse) {
      setPendingScrollVerse(targetVerse);
    } else {
      setFocusedVerse(null);
    }
  };

  const handleQuickInputChange = (val: string) => {
    setQuickInput(val);
    const nums = parsePendingNumbers(val);
    if (nums) {
      setPendingRef({ chapter: nums.chapter, startVerse: nums.startVerse });
    } else if (!val.trim()) {
      setPendingRef({ chapter: null, startVerse: null });
    }
  };

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickInput.trim();
    if (!q) {
      searchAbortRef.current?.abort();
      searchAbortRef.current = null;
      setSearching(false);
      setSearchResults(null);
      setSearchError(null);
      return;
    }

    // 1. Bidirectional reference jump (e.g. "Jo 3 16", "3:16 jo", "Sl 23", "Jó 42:5")
    const parsed = parseBibleReference(q);
    if (parsed) {
      openAndFocusRef(parsed.book.id, parsed.chapter, parsed.startVerse);
      return;
    }

    // 2. Numbers-first input (e.g. "3:16", "23"): arm pendingRef and open Cap./Vers. picker
    const nums = parsePendingNumbers(q);
    if (nums) {
      searchAbortRef.current?.abort();
      searchAbortRef.current = null;
      setSearching(false);
      setPendingRef({ chapter: nums.chapter, startVerse: nums.startVerse });
      setSearchResults(null);
      setSearchError(null);
      setPickerStep('quickref');
      return;
    }

    // 3. Keyword search (accent-insensitive)
    if (q.length < 3) {
      setSearchError('Digite uma referência (ex: Jo 3 16, 3:16 jo) ou 3+ letras.');
      return;
    }

    searchAbortRef.current?.abort();
    const ctrl = new AbortController();
    searchAbortRef.current = ctrl;

    setSearching(true);
    setSearchError(null);
    setSearchScope('ALL');
    setLastSearchQuery(q);
    setPickerStep('closed');
    try {
      const resp = await fetch(`/api/bible/search/${translation}?q=${encodeURIComponent(q)}`, {
        signal: ctrl.signal,
      });
      const data = (await resp.json()) as {
        results?: { bookId: number; chapter: number; verse: number; text: string }[];
        error?: string;
      };
      if (ctrl.signal.aborted || searchAbortRef.current !== ctrl) return;
      if (!resp.ok) {
        setSearchError(data.error || 'Falha ao pesquisar na Bíblia.');
        setSearchResults([]);
        return;
      }
      const list = data.results ?? [];
      setSearchResults(list);
      if (list.length === 0) {
        setSearchError('Nenhum versículo encontrado.');
      }
    } catch (err) {
      if (
        ctrl.signal.aborted ||
        searchAbortRef.current !== ctrl ||
        (err instanceof DOMException && err.name === 'AbortError')
      ) {
        return;
      }
      setSearchError('Falha ao pesquisar na Bíblia.');
      setSearchResults([]);
    } finally {
      if (searchAbortRef.current === ctrl) {
        searchAbortRef.current = null;
        setSearching(false);
      }
    }
  };

  const displayedSearchResults = useMemo(() => {
    if (!searchResults) return null;
    if (searchScope === 'ALL') return searchResults;
    return searchResults.filter((r) => getBibleBookById(r.bookId).testament === searchScope);
  }, [searchResults, searchScope]);

  const liveBible = snapshot?.contentKind === 'bible' ? snapshot.bible : null;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* Row 1: Instant Reference / Numbers-First / Keyword Search Bar */}
      <form onSubmit={(e) => void handleQuickSubmit(e)} className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-subtle" />
          <input
            type="text"
            value={quickInput}
            onChange={(e) => handleQuickInputChange(e.target.value)}
            placeholder="Jo 3 16, 3:16 jo, 23 ou palavra..."
            className="h-11 w-full rounded-xl border border-studio-border bg-studio-surface pl-9 pr-8 text-sm text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
          />
          {quickInput && (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={() => {
                searchAbortRef.current?.abort();
                searchAbortRef.current = null;
                setSearching(false);
                setQuickInput('');
                setPendingRef({ chapter: null, startVerse: null });
                setSearchResults(null);
                setSearchError(null);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-studio-subtle hover:text-studio-text"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={searching}
          className="flex h-11 shrink-0 items-center justify-center gap-1 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50 whitespace-nowrap"
        >
          {searching ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : parsedQuickRef ? (
            `Abrir ${parsedQuickRef.book.abbrev} ${parsedQuickRef.chapter}${
              parsedQuickRef.startVerse ? `:${parsedQuickRef.startVerse}` : ''
            }`
          ) : parsedPendingNumbers ? (
            <>
              <Hash className="h-3.5 w-3.5" />
              Livro ({parsedPendingNumbers.chapter}
              {parsedPendingNumbers.startVerse ? `:${parsedPendingNumbers.startVerse}` : ''})
            </>
          ) : (
            'Buscar'
          )}
        </button>
      </form>

      {parsedQuickRef && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-blue-500/35 bg-blue-600/10 px-3 py-2 text-xs">
          <span className="truncate font-semibold text-blue-900 dark:text-blue-200">
            {formatBibleReferenceLabel(parsedQuickRef)}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                openAndFocusRef(
                  parsedQuickRef.book.id,
                  parsedQuickRef.chapter,
                  parsedQuickRef.startVerse
                )
              }
              className="h-8 rounded-lg border border-blue-500/40 bg-studio-panel px-2.5 font-semibold text-blue-700 dark:text-blue-200"
            >
              Abrir
            </button>
            <button
              type="button"
              onClick={() => {
                openAndFocusRef(
                  parsedQuickRef.book.id,
                  parsedQuickRef.chapter,
                  parsedQuickRef.startVerse
                );
                if (parsedQuickRef.startVerse) {
                  handleProjectVerse(
                    parsedQuickRef.startVerse,
                    parsedQuickRef.endVerse ?? parsedQuickRef.startVerse,
                    parsedQuickRef.book.id,
                    parsedQuickRef.chapter
                  );
                }
              }}
              className="flex h-8 items-center gap-1 rounded-lg bg-blue-600 px-2.5 font-semibold text-white"
            >
              <Play className="h-3 w-3 fill-current" />
              Projetar
            </button>
          </div>
        </div>
      )}

      {/* Row 2: Roomy Book/Chapter Navigation + Translation + Auto-Split */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <button
            type="button"
            aria-label="Capítulo anterior"
            disabled={chapter <= 1}
            onClick={() => {
              setSearchResults(null);
              setChapter((c) => Math.max(1, c - 1));
            }}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-studio-border bg-studio-surface text-studio-body active:bg-studio-elevated disabled:opacity-35"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setPickerStep((prev) => (prev === 'closed' ? 'book' : 'closed'))}
            className={`flex h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border px-3.5 text-left transition-colors ${
              pickerStep !== 'closed'
                ? 'border-blue-500 bg-blue-600/15 text-blue-900 dark:text-white'
                : 'border-studio-border bg-studio-surface text-studio-text'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
              <BookOpen className="h-4 w-4 shrink-0 text-blue-400" />
              <span className="truncate text-sm font-bold">
                {selectedBook.name} {chapter}
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-studio-muted transition-transform ${
                pickerStep !== 'closed' ? 'rotate-180 text-blue-700 dark:text-blue-300' : ''
              }`}
            />
          </button>

          <button
            type="button"
            aria-label="Próximo capítulo"
            disabled={chapter >= selectedBook.chapters}
            onClick={() => {
              setSearchResults(null);
              setChapter((c) => Math.min(selectedBook.chapters, c + 1));
            }}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-studio-border bg-studio-surface text-studio-body active:bg-studio-elevated disabled:opacity-35"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <select
          aria-label="Versão da Bíblia"
          value={translation}
          onChange={(e) => setTranslation(e.target.value as BibleTranslation)}
          className="h-11 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-bold text-studio-text focus:border-blue-500 focus:outline-none"
        >
          {BIBLE_TRANSLATIONS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.id}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => void onSendCommand({ action: 'TOGGLE_AUTO_SPLIT' })}
          title="Dividir versículos longos automaticamente"
          className={`flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
            snapshot?.bible.autoSplit
              ? 'border-blue-500/60 bg-blue-600/20 text-blue-800 dark:text-blue-200'
              : 'border-studio-border bg-studio-surface text-studio-muted'
          }`}
        >
          <Split className="h-3.5 w-3.5" />
          Quebra
        </button>
      </div>

      {/* Expandable Thumb-Friendly Visual Book / Chapter / Verse Picker */}
      {pickerStep !== 'closed' && (
        <div className="flex max-h-[58vh] flex-col overflow-hidden rounded-2xl border border-blue-500/40 bg-studio-panel shadow-xl">
          <div className="flex items-center justify-between gap-2 border-b border-studio-border p-2.5">
            <div className="grid flex-1 grid-cols-4 gap-1 rounded-lg bg-studio-bg p-1 text-[11px]">
              <button
                type="button"
                onClick={() => setPickerStep('quickref')}
                className={`h-8 rounded-md font-semibold whitespace-nowrap ${
                  pickerStep === 'quickref' ? 'bg-blue-600 text-white' : 'text-studio-muted'
                }`}
              >
                Cap./Vers.
              </button>
              <button
                type="button"
                onClick={() => setPickerStep('book')}
                className={`h-8 rounded-md font-semibold whitespace-nowrap ${
                  pickerStep === 'book' ? 'bg-blue-600 text-white' : 'text-studio-muted'
                }`}
              >
                Livro
              </button>
              <button
                type="button"
                onClick={() => setPickerStep('chapter')}
                className={`h-8 rounded-md font-semibold whitespace-nowrap ${
                  pickerStep === 'chapter' ? 'bg-blue-600 text-white' : 'text-studio-muted'
                }`}
              >
                Cap.
              </button>
              <button
                type="button"
                onClick={() => setPickerStep('verse')}
                className={`h-8 rounded-md font-semibold whitespace-nowrap ${
                  pickerStep === 'verse' ? 'bg-blue-600 text-white' : 'text-studio-muted'
                }`}
              >
                Vers.
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPickerStep('closed')}
              aria-label="Fechar seletor"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-surface text-studio-muted"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {pickerStep === 'quickref' && (
            <div className="flex min-h-0 flex-1 flex-col gap-2.5 p-3">
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
                    Capítulo
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={pendingRef.chapter ?? ''}
                    onChange={(e) => {
                      const d = e.target.value.replace(/[^\d]/g, '').slice(0, 3);
                      const v = d ? Math.min(150, Number(d)) : null;
                      setPendingRef((p) => ({ ...p, chapter: v && v >= 1 ? v : null }));
                    }}
                    placeholder="Ex: 3"
                    className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-center font-mono text-sm font-bold text-studio-text tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
                    Versículo (opc.)
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={pendingRef.startVerse ?? ''}
                    onChange={(e) => {
                      const d = e.target.value.replace(/[^\d]/g, '').slice(0, 3);
                      const v = d ? Math.min(200, Number(d)) : null;
                      setPendingRef((p) => ({ ...p, startVerse: v && v >= 1 ? v : null }));
                    }}
                    placeholder="Ex: 16"
                    className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-center font-mono text-sm font-bold text-studio-text tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                </label>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex shrink-0 items-center gap-1 rounded-lg bg-studio-bg p-1 text-xs">
                  {(['ALL', 'AT', 'NT'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTestament(t)}
                      className={`h-7 rounded px-2.5 font-semibold ${
                        testament === t ? 'bg-studio-elevated text-studio-text' : 'text-studio-muted'
                      }`}
                    >
                      {t === 'ALL' ? 'Todos' : t}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={bookSearch}
                  onChange={(e) => setBookSearch(e.target.value)}
                  placeholder="Filtrar livro..."
                  className="h-9 min-w-0 flex-1 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="grid min-h-0 flex-1 grid-cols-2 gap-1.5 overflow-y-auto">
                {filteredBooks.map((b) => {
                  const compatible = pendingRef.chapter === null || b.chapters >= pendingRef.chapter;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      disabled={!compatible}
                      onClick={() => {
                        openAndFocusRef(
                          b.id,
                          pendingRef.chapter ?? 1,
                          pendingRef.startVerse ?? undefined
                        );
                      }}
                      className={`flex min-h-[42px] items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                        !compatible
                          ? 'bg-studio-bg text-studio-subtle opacity-40'
                          : 'bg-studio-elevated text-studio-text active:bg-blue-600 active:text-white'
                      }`}
                    >
                      <span className="truncate">{b.name}</span>
                      <span className="ml-1.5 font-mono text-[10px] opacity-75 tabular-nums">
                        {!compatible ? `máx.${b.chapters}` : b.chapters}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {pickerStep === 'book' && (
            <div className="flex min-h-0 flex-1 flex-col p-3">
              <div className="mb-2.5 flex items-center gap-2">
                <div className="flex shrink-0 items-center gap-1 rounded-lg bg-studio-bg p-1 text-xs">
                  {(['ALL', 'AT', 'NT'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTestament(t)}
                      className={`h-7 rounded px-2.5 font-semibold ${
                        testament === t ? 'bg-studio-elevated text-studio-text' : 'text-studio-muted'
                      }`}
                    >
                      {t === 'ALL' ? 'Todos' : t}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={bookSearch}
                  onChange={(e) => setBookSearch(e.target.value)}
                  placeholder="Filtrar livro..."
                  className="h-9 min-w-0 flex-1 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="grid min-h-0 flex-1 grid-cols-2 gap-1.5 overflow-y-auto">
                {filteredBooks.map((b) => {
                  const active = b.id === bookId;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setSearchResults(null);
                        setBookId(b.id);
                        setChapter(1);
                        setPickerStep(b.chapters > 1 ? 'chapter' : 'closed');
                      }}
                      className={`flex min-h-[42px] items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'bg-studio-elevated text-studio-body active:bg-studio-elevated'
                      }`}
                    >
                      <span className="truncate">{b.name}</span>
                      <span className="ml-1.5 font-mono text-[10px] opacity-70">{b.chapters}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {pickerStep === 'chapter' && (
            <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden p-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const n = Number(chapterNumInput.trim());
                  if (Number.isInteger(n) && n >= 1 && n <= selectedBook.chapters) {
                    setSearchResults(null);
                    setChapter(n);
                    setChapterNumInput('');
                    setPickerStep('verse');
                  }
                }}
                className="flex shrink-0 items-center gap-2"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  value={chapterNumInput}
                  onChange={(e) => setChapterNumInput(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder={`Digite o capítulo (1–${selectedBook.chapters})...`}
                  className="h-10 min-w-0 flex-1 rounded-xl border border-studio-border bg-studio-bg px-3 font-mono text-sm text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none tabular-nums"
                />
                <button
                  type="submit"
                  className="h-10 shrink-0 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white"
                >
                  Ir
                </button>
              </form>
              <div className="min-h-0 flex-1 overflow-y-auto">
                <div className="grid grid-cols-5 gap-2">
                  {Array.from({ length: selectedBook.chapters }, (_, i) => i + 1)
                    .filter((ch) =>
                      chapterNumInput ? String(ch).startsWith(chapterNumInput) : true
                    )
                    .map((ch) => {
                      const active = ch === chapter;
                      return (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => {
                            setSearchResults(null);
                            setChapter(ch);
                            setChapterNumInput('');
                            setPickerStep('closed');
                          }}
                          className={`flex h-11 items-center justify-center rounded-xl font-mono text-sm font-bold tabular-nums ${
                            active
                              ? 'bg-blue-600 text-white'
                              : 'bg-studio-elevated text-studio-body active:bg-studio-elevated'
                          }`}
                        >
                          {ch}
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {pickerStep === 'verse' && (
            <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden p-3">
              {verses.length === 0 ? (
                <div className="py-6 text-center text-xs text-studio-muted">Carregando versículos...</div>
              ) : (
                <>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const n = Number(verseNumInput.trim());
                      if (verses.some((v) => v.verse === n)) {
                        setVerseNumInput('');
                        setPickerStep('closed');
                        scrollToVerse(n);
                        handleProjectVerse(n);
                      }
                    }}
                    className="flex shrink-0 items-center gap-2"
                  >
                    <input
                      type="text"
                      inputMode="numeric"
                      value={verseNumInput}
                      onChange={(e) => setVerseNumInput(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder={`Digite o versículo (1–${verses[verses.length - 1].verse})...`}
                      className="h-10 min-w-0 flex-1 rounded-xl border border-studio-border bg-studio-bg px-3 font-mono text-sm text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none tabular-nums"
                    />
                    <button
                      type="submit"
                      className="h-10 shrink-0 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white"
                    >
                      Projetar
                    </button>
                  </form>
                  <div className="min-h-0 flex-1 overflow-y-auto">
                    <div className="grid grid-cols-6 gap-2">
                      {verses
                        .filter((v) =>
                          verseNumInput ? String(v.verse).startsWith(verseNumInput) : true
                        )
                        .map((v) => {
                          const isLive =
                            liveBible &&
                            liveBible.bookId === bookId &&
                            liveBible.chapter === chapter &&
                            liveBible.startVerse === v.verse;
                          return (
                            <button
                              key={v.verse}
                              type="button"
                              onClick={() => {
                                setVerseNumInput('');
                                setPickerStep('closed');
                                scrollToVerse(v.verse);
                                handleProjectVerse(v.verse);
                              }}
                              className={`flex h-11 items-center justify-center rounded-xl font-mono text-sm font-bold tabular-nums ${
                                isLive
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-studio-elevated text-studio-body active:bg-blue-600/30'
                              }`}
                            >
                              {v.verse}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Horizontal Verse Quick-Jump Strip */}
      {searchResults === null && !loading && !loadError && verses.length > 0 && pickerStep === 'closed' && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {verses.map((v) => {
            const isLive =
              liveBible &&
              liveBible.bookId === bookId &&
              liveBible.chapter === chapter &&
              liveBible.startVerse === v.verse;
            return (
              <button
                key={v.verse}
                type="button"
                onClick={() => scrollToVerse(v.verse)}
                className={`flex h-8 min-w-[2.25rem] shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold tabular-nums ${
                  isLive
                    ? 'bg-blue-600 text-white'
                    : 'border border-studio-border bg-studio-surface text-studio-body active:bg-blue-600/25'
                }`}
              >
                {v.verse}
              </button>
            );
          })}
        </div>
      )}

      {/* Scrollable Spacious Verses / Search Results */}
      <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-studio-border bg-studio-surface">
        {searchResults !== null ? (
          searchError ? (
            <div className="p-6 text-center text-xs text-studio-muted">{searchError}</div>
          ) : (
            <div className="divide-y divide-studio-border-subtle">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-studio-panel px-4 py-2.5 text-xs text-studio-muted">
                <span>
                  {(displayedSearchResults ?? []).length} resultado
                  {(displayedSearchResults ?? []).length === 1 ? '' : 's'} para “{lastSearchQuery || quickInput}”
                </span>
                <div className="flex items-center gap-1.5">
                  {(['ALL', 'AT', 'NT'] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setSearchScope(sc)}
                      className={`h-7 rounded-md px-2 text-[11px] font-semibold ${
                        searchScope === sc
                          ? 'bg-blue-600 text-white'
                          : 'bg-studio-bg text-studio-muted'
                      }`}
                    >
                      {sc === 'ALL' ? 'Todos' : sc}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setSearchResults(null);
                      setSearchError(null);
                    }}
                    className="ml-1 font-semibold text-blue-600 dark:text-blue-400"
                  >
                    Fechar
                  </button>
                </div>
              </div>
              {(displayedSearchResults ?? []).map((r) => {
                const b = getBibleBookById(r.bookId);
                return (
                  <div
                    key={`${r.bookId}-${r.chapter}-${r.verse}`}
                    className="flex min-h-[60px] w-full flex-col gap-2 px-4 py-3.5 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-blue-700 dark:text-blue-300">
                        {b.name} {r.chapter}:{r.verse} · {translation}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openAndFocusRef(r.bookId, r.chapter, r.verse)}
                          className="h-8 rounded-lg border border-studio-border bg-studio-panel px-2.5 text-xs font-semibold text-studio-text"
                        >
                          Abrir
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            openAndFocusRef(r.bookId, r.chapter, r.verse);
                            handleProjectVerse(r.verse, r.verse, r.bookId, r.chapter);
                          }}
                          className="h-8 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white"
                        >
                          Projetar
                        </button>
                      </div>
                    </div>
                    <p className="text-[15px] leading-relaxed text-studio-text">
                      {renderHighlighted(r.text, lastSearchQuery || quickInput)}
                    </p>
                  </div>
                );
              })}
            </div>
          )
        ) : loading ? (
          <div className="flex h-48 items-center justify-center gap-2 text-xs text-studio-muted">
            <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
            Carregando {selectedBook.name} {chapter}...
          </div>
        ) : loadError ? (
          <div className="p-6 text-center text-xs text-amber-700 dark:text-amber-300">{loadError}</div>
        ) : (
          <div className="divide-y divide-studio-border-subtle">
            {verses.map((v) => {
              const isLive =
                liveBible &&
                liveBible.bookId === bookId &&
                liveBible.chapter === chapter &&
                liveBible.startVerse === v.verse;
              const isFocused = focusedVerse === v.verse && !isLive;
              return (
                <button
                  key={v.verse}
                  ref={(el) => {
                    if (el) verseRefs.current.set(v.verse, el);
                    else verseRefs.current.delete(v.verse);
                  }}
                  type="button"
                  onClick={() => {
                    setFocusedVerse(v.verse);
                    handleProjectVerse(v.verse);
                  }}
                  className={`flex min-h-[60px] w-full items-start gap-3.5 px-4 py-3.5 text-left transition-colors active:bg-blue-600/25 ${
                    isLive
                      ? 'bg-blue-600/15 text-studio-text'
                      : isFocused
                        ? 'bg-blue-500/10 text-studio-text ring-1 ring-inset ring-blue-500/60'
                        : 'text-studio-text hover:bg-studio-elevated'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-7 min-w-[2rem] shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold tabular-nums ${
                      isLive
                        ? 'bg-blue-600 text-white'
                        : isFocused
                          ? 'bg-blue-500/25 text-blue-800 dark:text-blue-200'
                          : 'bg-studio-bg text-studio-muted'
                    }`}
                  >
                    {v.verse}
                  </span>
                  <span className="flex-1 text-[15px] leading-relaxed">{v.text}</span>
                  {isLive ? (
                    <span className="shrink-0 font-mono text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                      No Ar
                    </span>
                  ) : isFocused ? (
                    <span className="shrink-0 rounded-md bg-blue-600 px-2 py-1 text-[10px] font-bold text-white">
                      Projetar
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
