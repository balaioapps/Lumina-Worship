import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, ListPlus, Loader2, Search } from 'lucide-react';
import { BIBLE_BOOKS, getBibleBookById, parseBibleReference } from '../../data/bibleBooks';
import { fetchBibleChapter } from '../../data/offlineBible';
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
  }) => void;
}

interface KeywordSearchResult {
  bookId: number;
  chapter: number;
  verse: number;
  text: string;
}

const TRANSLATIONS: { id: BibleTranslation; label: string; full: string }[] = [
  { id: 'NVI', label: 'NVI', full: 'Nova Versão Internacional' },
  { id: 'ARA', label: 'ARA', full: 'Almeida Revista e Atualizada' },
  { id: 'NTLH', label: 'NTLH', full: 'Nova Tradução na Linguagem de Hoje' },
];

export function BibleWorkspace({
  liveState,
  onProjectBible,
  onAddBibleToService,
  initialSelection,
  onChapterLoaded,
}: BibleWorkspaceProps) {
  const [translation, setTranslation] = useState<BibleTranslation>(
    initialSelection?.translation ?? 'NVI'
  );
  const [bookId, setBookId] = useState<number>(initialSelection?.bookId ?? 19); // Salmos
  const [chapter, setChapter] = useState<number>(initialSelection?.chapter ?? 23);
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'AT' | 'NT'>('ALL');
  const [bookFilter, setBookFilter] = useState('');
  const [quickQuery, setQuickQuery] = useState('');
  const [verses, setVerses] = useState<BibleVerse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRangeStart, setSelectedRangeStart] = useState<number | null>(null);
  const [keywordResults, setKeywordResults] = useState<KeywordSearchResult[] | null>(null);
  const [searchingKeywords, setSearchingKeywords] = useState(false);
  const [pendingHighlightVerse, setPendingHighlightVerse] = useState<number | null>(
    initialSelection?.verse ?? null
  );

  const activeBook = useMemo(() => getBibleBookById(bookId), [bookId]);

  useEffect(() => {
    if (initialSelection) {
      if (initialSelection.translation) setTranslation(initialSelection.translation);
      setBookId(initialSelection.bookId);
      setChapter(initialSelection.chapter);
      if (initialSelection.verse) setPendingHighlightVerse(initialSelection.verse);
    }
  }, [initialSelection]);

  const loadChapter = useCallback(
    async (tr: BibleTranslation, bId: number, ch: number, autoUpdateLive: boolean) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchBibleChapter(tr, bId, ch);
        setVerses(res.verses);
        const loadedBook = getBibleBookById(bId);
        onChapterLoaded?.({
          translation: tr,
          bookId: bId,
          bookName: loadedBook.name,
          chapter: ch,
          verses: res.verses,
        });

        // If the live projector is currently displaying this same chapter, seamlessly update its translation!
        if (
          autoUpdateLive &&
          liveState.content.kind === 'bible' &&
          liveState.content.bookId === bId &&
          liveState.content.chapter === ch
        ) {
          const startV = liveState.content.startVerse;
          const endV = liveState.content.endVerse;
          const matching = res.verses.filter((v) => v.verse >= startV && v.verse <= endV);
          if (matching.length > 0) {
            const nextV = res.verses.find((v) => v.verse === endV + 1);
            onProjectBible({
              translation: tr,
              bookId: bId,
              bookName: loadedBook.name,
              chapter: ch,
              startVerse: startV,
              endVerse: endV,
              text: matching.map((v) => v.text).join(' '),
              nextPreview: nextV ? `${loadedBook.abbrev} ${ch}:${nextV.verse} — ${nextV.text}` : null,
            });
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao carregar capítulo.');
        setVerses([]);
      } finally {
        setLoading(false);
      }
    },
    [liveState.content, onProjectBible, onChapterLoaded]
  );

  useEffect(() => {
    void loadChapter(translation, bookId, chapter, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, chapter, translation]);

  // If user searched a direct reference with a verse number, project it once chapter loads
  useEffect(() => {
    if (pendingHighlightVerse && verses.length > 0) {
      const target = verses.find((v) => v.verse === pendingHighlightVerse);
      if (target) {
        const nextV = verses.find((v) => v.verse === target.verse + 1);
        onProjectBible({
          translation,
          bookId,
          bookName: activeBook.name,
          chapter,
          startVerse: target.verse,
          endVerse: target.verse,
          text: target.text,
          nextPreview: nextV ? `${activeBook.abbrev} ${chapter}:${nextV.verse} — ${nextV.text}` : null,
        });
      }
      setPendingHighlightVerse(null);
    }
  }, [pendingHighlightVerse, verses, translation, bookId, activeBook, chapter, onProjectBible]);

  const handleTranslationSwitch = (nextTr: BibleTranslation) => {
    setTranslation(nextTr);
    void loadChapter(nextTr, bookId, chapter, true);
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
      const resp = await fetch(`/api/bible/search/${translation}?q=${encodeURIComponent(trimmed)}`);
      const data = (await resp.json()) as { results?: KeywordSearchResult[]; error?: string };
      if (!resp.ok) {
        setError(data.error || 'Não foi possível pesquisar na Bíblia.');
        return;
      }
      setKeywordResults(data.results ?? []);
    } catch {
      setError('Erro ao pesquisar palavras na Bíblia.');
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

    onProjectBible({
      translation,
      bookId,
      bookName: activeBook.name,
      chapter,
      startVerse: start,
      endVerse: end,
      text: combinedText,
      nextPreview: nextV ? `${activeBook.abbrev} ${chapter}:${nextV.verse} — ${nextV.text}` : null,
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

  const liveBible = liveState.content.kind === 'bible' ? liveState.content : null;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-[#090C10]">
      {/* Top Bible Command Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222B36] bg-[#0D1117] px-5 py-3">
        <form onSubmit={handleQuickSearchSubmit} className="flex min-w-[260px] flex-1 items-center gap-2">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Ir direto (ex: Jo 3 16, Sl 23, Rm 8:28) ou buscar palavra..."
              className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] pl-9 pr-3 text-xs text-[#F3F6FA] placeholder-[#64748B] focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={searchingKeywords}
            className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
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

        {/* Live Translation Switcher (NVI · ARA · NTLH) */}
        <div className="flex shrink-0 items-center gap-1 rounded-lg bg-[#090C10] p-1">
          {TRANSLATIONS.map((tr) => {
            const active = translation === tr.id;
            return (
              <button
                key={tr.id}
                type="button"
                title={tr.full}
                onClick={() => handleTranslationSwitch(tr.id)}
                className={`h-7 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-[#8A96A6] hover:text-white'
                }`}
              >
                {tr.label}
              </button>
            );
          })}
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
              className="mt-2 h-8 w-full rounded-md border border-[#222B36] bg-[#090C10] px-2.5 text-xs text-white placeholder-[#64748B] focus:border-emerald-500 focus:outline-none"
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
                      ? 'bg-[#171E27] font-semibold text-emerald-300'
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
                        ? 'bg-emerald-600 font-semibold text-white'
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
              <BookOpen className="h-4 w-4 text-emerald-400" />
              <span className="text-sm font-semibold text-white">
                {keywordResults !== null
                  ? `Resultados para "${quickQuery}" (${keywordResults.length})`
                  : `${activeBook.name} ${chapter}`}
              </span>
              <span className="text-xs text-[#8A96A6]">· {translation}</span>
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
                        className="w-full rounded-lg border border-[#1B222D] bg-[#11161D] px-4 py-3 text-left transition-colors hover:border-emerald-500/50 hover:bg-[#151C26]"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-emerald-400">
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
                          ? 'border-emerald-500/70 bg-emerald-600/20 text-white'
                          : 'border-[#1B222D] bg-[#11161D] text-[#D8E1EC] hover:border-[#2C3747] hover:bg-[#151C26]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-6 shrink-0 font-mono text-xs font-semibold tabular-nums ${
                          isLive ? 'text-emerald-300' : 'text-[#64748B]'
                        }`}
                      >
                        {v.verse}
                      </span>
                      <p className="min-w-0 flex-1 text-sm leading-relaxed">{v.text}</p>
                      <div className="flex shrink-0 items-center gap-2">
                        {isLive && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                            Ao Vivo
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
                          className="flex h-7 w-7 items-center justify-center rounded text-[#8A96A6] opacity-0 transition-opacity hover:bg-[#222B36] hover:text-emerald-400 group-hover:opacity-100"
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
    </div>
  );
}
