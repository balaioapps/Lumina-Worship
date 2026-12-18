import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Columns2,
  HardDriveDownload,
  ListPlus,
  Loader2,
  Search,
  SplitSquareHorizontal,
} from 'lucide-react';
import { BIBLE_BOOKS, getBibleBookById, parseBibleReference } from '../../data/bibleBooks';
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
import { splitBibleTextIntoParts } from '../../lib/biblePagination';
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
  isBasicMode?: boolean;
}

interface KeywordSearchResult {
  bookId: number;
  chapter: number;
  verse: number;
  text: string;
}

const TRANSLATIONS = BIBLE_TRANSLATIONS;

function getDefaultSecondary(primary: BibleTranslation): BibleTranslation {
  if (primary === 'NVI') return 'NVT';
  if (primary === 'ACF' || primary === 'ARC' || primary === 'NAA') return 'NTLH';
  return 'NVI';
}

export function BibleWorkspace({
  liveState,
  onProjectBible,
  onAddBibleToService,
  initialSelection,
  onChapterLoaded,
  onToggleAutoSplit,
  isBasicMode = false,
}: BibleWorkspaceProps) {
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
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'AT' | 'NT'>('ALL');
  const [bookFilter, setBookFilter] = useState('');
  const [quickQuery, setQuickQuery] = useState('');
  const [verses, setVerses] = useState<BibleVerse[]>([]);
  const [secondaryVerses, setSecondaryVerses] = useState<BibleVerse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRangeStart, setSelectedRangeStart] = useState<number | null>(null);
  const [keywordResults, setKeywordResults] = useState<KeywordSearchResult[] | null>(null);
  const [searchingKeywords, setSearchingKeywords] = useState(false);
  const [offlineModalOpen, setOfflineModalOpen] = useState(false);
  const [offlineReadyCount, setOfflineReadyCount] = useState(0);
  const [pendingHighlightVerse, setPendingHighlightVerse] = useState<number | null>(
    initialSelection?.verse ?? null
  );

  const activeBook = useMemo(() => getBibleBookById(bookId), [bookId]);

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
      if (initialSelection.verse) setPendingHighlightVerse(initialSelection.verse);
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

        // If the live projector is currently displaying this same chapter, seamlessly update its translation(s)!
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
    void loadChapter(translation, bookId, chapter, compareMode, secondaryTranslation, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, chapter, translation, compareMode, secondaryTranslation]);

  // If user searched a direct reference with a verse number, project it once chapter loads
  useEffect(() => {
    if (pendingHighlightVerse && verses.length > 0) {
      const target = verses.find((v) => v.verse === pendingHighlightVerse);
      if (target) {
        const nextV = verses.find((v) => v.verse === target.verse + 1);
        const secTarget = compareMode
          ? secondaryVerses.find((v) => v.verse === target.verse)
          : undefined;
        onProjectBible({
          translation,
          bookId,
          bookName: activeBook.name,
          chapter,
          startVerse: target.verse,
          endVerse: target.verse,
          text: target.text,
          nextPreview: nextV ? `${activeBook.abbrev} ${chapter}:${nextV.verse} — ${nextV.text}` : null,
          secondaryTranslation: secTarget ? secondaryTranslation : undefined,
          secondaryText: secTarget ? secTarget.text : undefined,
        });
      }
      setPendingHighlightVerse(null);
    }
  }, [
    pendingHighlightVerse,
    verses,
    secondaryVerses,
    compareMode,
    secondaryTranslation,
    translation,
    bookId,
    activeBook,
    chapter,
    onProjectBible,
  ]);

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

  const handleQuickSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    if (!trimmed) {
      setKeywordResults(null);
      return;
    }

    // 1. Try instant reference parsing (e.g. "Jo 3 16", "Sl 23:1-3")
    const parsedRef = parseBibleReference(trimmed);
    if (parsedRef) {
      setKeywordResults(null);
      setBookId(parsedRef.book.id);
      setChapter(parsedRef.chapter);
      if (parsedRef.startVerse) {
        setPendingHighlightVerse(parsedRef.startVerse);
      }
      return;
    }

    // 2. Otherwise perform keyword search across the active translation
    if (trimmed.length < 3) {
      setError('Digite uma referência (ex: Jo 3 16) ou palavra com 3+ letras.');
      return;
    }

    setSearchingKeywords(true);
    setError(null);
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

    const slice = verses.filter((v) => v.verse >= start && v.verse <= end);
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
  };

  const filteredBooks = useMemo(() => {
    const q = bookFilter.trim().toLowerCase();
    return BIBLE_BOOKS.filter((b) => {
      if (testamentFilter !== 'ALL' && b.testament !== testamentFilter) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.abbrev.toLowerCase().includes(q) ||
        b.aliases.some((a) => a.includes(q))
      );
    });
  }, [testamentFilter, bookFilter]);

  const secondaryMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const v of secondaryVerses) {
      map.set(v.verse, v.text);
    }
    return map;
  }, [secondaryVerses]);

  const liveBible = liveState.content.kind === 'bible' ? liveState.content : null;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-[#090C10]">
      {/* Top Bible Command Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222B36] bg-[#0D1117] px-5 py-3">
        <form onSubmit={handleQuickSearchSubmit} className="flex min-w-[240px] flex-1 items-center gap-2">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Ir direto (ex: Jo 3 16, Sl 23, Rm 8:28) ou buscar palavra..."
              className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] pl-9 pr-3 text-xs text-[#F3F6FA] placeholder-[#64748B] focus:border-blue-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={searchingKeywords}
            className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
          >
            {searchingKeywords ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Buscar'}
          </button>
          {keywordResults !== null && (
            <button
              type="button"
              onClick={() => {
                setKeywordResults(null);
                setQuickQuery('');
              }}
              className="h-9 whitespace-nowrap rounded-lg border border-[#222B36] px-3 text-xs text-[#CBD5E1] hover:bg-[#171E27]"
            >
              Voltar ao capítulo
            </button>
          )}
        </form>

        {/* Live Translation Switcher + Dual Side-by-Side Comparison + Auto-Split */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-[#090C10] p-1">
            {PRIMARY_BIBLE_TRANSLATIONS.map((tr) => {
              const active = translation === tr.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  title={tr.full}
                  onClick={() => handleTranslationSwitch(tr.id)}
                  className={`h-7 rounded-md px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active ? 'bg-blue-600 text-white' : 'text-[#8A96A6] hover:text-white'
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
                  : 'bg-transparent text-[#8A96A6] hover:text-white'
              }`}
            >
              <option value="" className="bg-[#0D1117] text-[#94A3B8]">
                + Versões
              </option>
              {EXTRA_BIBLE_TRANSLATIONS.map((tr) => (
                <option key={tr.id} value={tr.id} className="bg-[#0D1117] text-white">
                  {tr.label} · {tr.full}
                </option>
              ))}
            </select>
          </div>

          {!isBasicMode && (
            <>
              <button
                type="button"
                onClick={onToggleAutoSplit}
                title="Dividir automaticamente versículos extensos em partes menores e confortáveis para o telão"
                className={`flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  liveState.settings.autoSplitLongVerses
                    ? 'border-blue-500/60 bg-blue-600/20 text-blue-200'
                    : 'border-[#222B36] bg-[#11161D] text-[#CBD5E1] hover:bg-[#171E27]'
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
                    ? 'border-blue-500/60 bg-blue-600/20 text-blue-200'
                    : 'border-[#222B36] bg-[#11161D] text-[#CBD5E1] hover:bg-[#171E27]'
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
                  className="h-9 rounded-lg border border-blue-500/40 bg-[#090C10] px-2.5 text-xs font-semibold text-blue-300 focus:border-blue-500 focus:outline-none"
                >
                  {TRANSLATIONS.filter((t) => t.id !== translation).map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      + {tr.label}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => setOfflineModalOpen(true)}
                title="Baixar Bíblias completas para leitura e busca 100% offline"
                className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#222B36] bg-[#11161D] px-2.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-blue-500/50 hover:bg-[#171E27] hover:text-white"
              >
                <HardDriveDownload className="h-3.5 w-3.5 text-blue-400" />
                Bíblias Offline
                {offlineReadyCount > 0 && (
                  <span className="rounded bg-blue-600/25 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-300 tabular-nums">
                    {offlineReadyCount}
                  </span>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main 3-Column Bible Navigator */}
      <div className="grid min-h-0 flex-1 grid-cols-12 overflow-hidden">
        {/* Books Column */}
        <div className="col-span-3 flex min-h-0 flex-col border-r border-[#222B36] bg-[#0D1117]">
          <div className="border-b border-[#222B36] p-2.5">
            <div className="grid grid-cols-3 gap-1 rounded-md bg-[#090C10] p-0.5 text-[11px]">
              {(['ALL', 'AT', 'NT'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTestamentFilter(t)}
                  className={`h-6 rounded font-medium transition-colors ${
                    testamentFilter === t ? 'bg-[#171E27] text-white' : 'text-[#8A96A6] hover:text-white'
                  }`}
                >
                  {t === 'ALL' ? 'Todos' : t}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={bookFilter}
              onChange={(e) => setBookFilter(e.target.value)}
              placeholder="Filtrar livro..."
              className="mt-2 h-8 w-full rounded-md border border-[#222B36] bg-[#090C10] px-2.5 text-xs text-white placeholder-[#64748B] focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-[#18202B]">
            {filteredBooks.map((book) => {
              const active = book.id === bookId;
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => {
                    setKeywordResults(null);
                    setBookId(book.id);
                    setChapter(1);
                    setSelectedRangeStart(null);
                  }}
                  className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors ${
                    active
                      ? 'bg-[#171E27] font-semibold text-blue-300'
                      : 'text-[#CBD5E1] hover:bg-[#131922]'
                  }`}
                >
                  <span className="truncate">{book.name}</span>
                  <span className="ml-2 shrink-0 font-mono text-[11px] text-[#64748B] tabular-nums">
                    {book.chapters}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chapters Column */}
        <div className="col-span-2 flex min-h-0 flex-col border-r border-[#222B36] bg-[#0B0F14]">
          <div className="border-b border-[#222B36] px-3 py-2.5 text-xs font-medium text-[#8A96A6]">
            Capítulos
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            <div className="grid grid-cols-3 gap-1">
              {Array.from({ length: activeBook.chapters }, (_, i) => i + 1).map((ch) => {
                const active = ch === chapter;
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => {
                      setKeywordResults(null);
                      setChapter(ch);
                      setSelectedRangeStart(null);
                    }}
                    className={`flex h-8 items-center justify-center rounded-md font-mono text-xs tabular-nums transition-colors ${
                      active
                        ? 'bg-blue-600 font-semibold text-white'
                        : 'bg-[#11161D] text-[#CBD5E1] hover:bg-[#1B2430] hover:text-white'
                    }`}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Verses / Keyword Search Results Column */}
        <div className="col-span-7 flex min-h-0 flex-col bg-[#090C10]">
          <div className="flex items-center justify-between border-b border-[#222B36] bg-[#0D1117] px-5 py-2.5">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-blue-400" />
              <span className="text-sm font-semibold text-white">
                {keywordResults !== null
                  ? `Resultados para "${quickQuery}" (${keywordResults.length})`
                  : `${activeBook.name} ${chapter}`}
              </span>
              <span className="text-xs text-[#8A96A6]">
                · {compareMode ? `${translation} + ${secondaryTranslation}` : translation}
              </span>
            </div>
            {keywordResults === null && (
              <span className="text-[11px] text-[#8A96A6]">
                Clique para projetar · Setas ↑/↓ navegam · Shift + Clique para intervalo
              </span>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {loading && (
              <div className="space-y-2.5">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="h-14 animate-pulse rounded-lg bg-[#11161D]" />
                ))}
              </div>
            )}

            {!loading && error && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
                {error}
              </div>
            )}

            {!loading && keywordResults !== null && (
              <div className="space-y-2">
                {keywordResults.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#64748B]">
                    Nenhum versículo encontrado para essa palavra.
                  </div>
                ) : (
                  keywordResults.map((res, idx) => {
                    const b = getBibleBookById(res.bookId);
                    return (
                      <button
                        key={`${res.bookId}-${res.chapter}-${res.verse}-${idx}`}
                        type="button"
                        onClick={() => {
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
                        className="w-full rounded-lg border border-[#1B222D] bg-[#11161D] px-4 py-3 text-left transition-colors hover:border-blue-500/50 hover:bg-[#151C26]"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-blue-400">
                          <span>
                            {b.name} {res.chapter}:{res.verse} · {translation}
                          </span>
                          <span className="text-[11px] font-normal text-[#8A96A6]">
                            Clique para projetar
                          </span>
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-[#E2E8F0]">{res.text}</p>
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {!loading && !error && keywordResults === null && (
              <div className="space-y-1.5">
                {verses.map((v) => {
                  const isLive =
                    liveBible !== null &&
                    liveBible.bookId === bookId &&
                    liveBible.chapter === chapter &&
                    v.verse >= liveBible.startVerse &&
                    v.verse <= liveBible.endVerse &&
                    !liveState.logoMode &&
                    !liveState.countdown.active;
                  const secText = compareMode ? secondaryMap.get(v.verse) : undefined;
                  const splitCount = liveState.settings.autoSplitLongVerses
                    ? splitBibleTextIntoParts(v.text).length
                    : 1;
                  const livePartLabel =
                    isLive && liveBible?.totalParts && liveBible.totalParts > 1
                      ? `Ao Vivo · ${(liveBible.partIndex ?? 0) + 1}/${liveBible.totalParts}`
                      : 'Ao Vivo';

                  return (
                    <div
                      key={v.verse}
                      onClick={(e) => handleVerseClick(v, e.shiftKey)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleVerseClick(v, e.shiftKey);
                        }
                      }}
                      className={`group flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-left transition-all ${
                        isLive
                          ? 'border-blue-500/70 bg-blue-600/20 text-white'
                          : 'border-[#1B222D] bg-[#11161D] text-[#D8E1EC] hover:border-[#2C3747] hover:bg-[#151C26]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-6 shrink-0 font-mono text-xs font-semibold tabular-nums ${
                          isLive ? 'text-blue-300' : 'text-[#64748B]'
                        }`}
                      >
                        {v.verse}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="text-sm leading-relaxed">{v.text}</p>
                        {secText && (
                          <p className="border-t border-white/8 pt-1.5 text-xs leading-relaxed text-[#94A3B8]">
                            <span className="mr-1.5 font-mono text-[10px] font-bold uppercase text-blue-400/90">
                              {secondaryTranslation}
                            </span>
                            {secText}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {!isLive && splitCount > 1 && (
                          <span className="font-mono text-[10px] text-[#8A96A6] tabular-nums whitespace-nowrap">
                            {splitCount} slides
                          </span>
                        )}
                        {isLive && (
                          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-blue-300 tabular-nums whitespace-nowrap">
                            {livePartLabel}
                          </span>
                        )}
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
                          className="flex h-7 w-7 items-center justify-center rounded text-[#8A96A6] opacity-0 transition-opacity hover:bg-[#222B36] hover:text-blue-400 group-hover:opacity-100"
                        >
                          <ListPlus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {!isBasicMode && (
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
