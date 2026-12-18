import { useEffect, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Loader2, Search, Split } from 'lucide-react';
import { BIBLE_BOOKS, getBibleBookById } from '../../data/bibleBooks';
import { BIBLE_TRANSLATIONS } from '../../data/bibleTranslations';
import { fetchBibleChapter } from '../../data/offlineBible';
import type { BibleTranslation, BibleVerse, RemoteCommand, RemoteSnapshot } from '../../types/worship';

interface RemoteBibleTabProps {
  snapshot: RemoteSnapshot | null;
  onSendCommand: (cmd: RemoteCommand) => Promise<void> | void;
  onProjected?: () => void;
}

export function RemoteBibleTab({ snapshot, onSendCommand, onProjected }: RemoteBibleTabProps) {
  const [subMode, setSubMode] = useState<'read' | 'search'>('read');
  const [translation, setTranslation] = useState<BibleTranslation>(
    snapshot?.bible.translation ?? 'NVI'
  );
  const [bookId, setBookId] = useState<number>(snapshot?.bible.bookId ?? 43);
  const [chapter, setChapter] = useState<number>(snapshot?.bible.chapter ?? 3);
  const [verses, setVerses] = useState<BibleVerse[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<
    { bookId: number; chapter: number; verse: number; text: string }[]
  >([]);

  const selectedBook = getBibleBookById(bookId);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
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

  const handleBookChange = (nextBookId: number) => {
    const nextBook = getBibleBookById(nextBookId);
    setBookId(nextBookId);
    setChapter((prev) => Math.min(prev, nextBook.chapters));
  };

  const handleProjectVerse = (verseNum: number) => {
    void onSendCommand({
      action: 'PROJECT_BIBLE',
      translation,
      bookId,
      chapter,
      startVerse: verseNum,
      endVerse: verseNum,
    });
    onProjected?.();
  };

  const handleRunSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 3) {
      setSearchError('Digite ao menos 3 caracteres.');
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const resp = await fetch(`/api/bible/search/${translation}?q=${encodeURIComponent(q)}`);
      const data = (await resp.json()) as {
        results?: { bookId: number; chapter: number; verse: number; text: string }[];
        error?: string;
      };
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
    } catch {
      setSearchError('Falha ao pesquisar na Bíblia.');
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const liveBible = snapshot?.contentKind === 'bible' ? snapshot.bible : null;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* Top Mode + Auto-Split Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-1 items-center gap-1 rounded-xl border border-[#222B36] bg-[#11161D] p-1">
          <button
            type="button"
            onClick={() => setSubMode('read')}
            className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              subMode === 'read' ? 'bg-blue-600 text-white' : 'text-[#8A96A6] hover:text-white'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Capítulos
          </button>
          <button
            type="button"
            onClick={() => setSubMode('search')}
            className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              subMode === 'search' ? 'bg-blue-600 text-white' : 'text-[#8A96A6] hover:text-white'
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            Buscar Palavra
          </button>
        </div>

        <button
          type="button"
          onClick={() => void onSendCommand({ action: 'TOGGLE_AUTO_SPLIT' })}
          title="Dividir versículos longos automaticamente"
          className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
            snapshot?.bible.autoSplit
              ? 'border-blue-500/60 bg-blue-600/20 text-blue-200'
              : 'border-[#222B36] bg-[#11161D] text-[#8A96A6]'
          }`}
        >
          <Split className="h-3.5 w-3.5" />
          Quebra
        </button>
      </div>

      {/* Book, Chapter & Translation Selectors */}
      <div className="grid grid-cols-12 gap-2">
        <div className="col-span-4">
          <label className="sr-only" htmlFor="remote-bible-translation">
            Versão da Bíblia
          </label>
          <select
            id="remote-bible-translation"
            value={translation}
            onChange={(e) => setTranslation(e.target.value as BibleTranslation)}
            className="h-11 w-full rounded-xl border border-[#222B36] bg-[#11161D] px-2.5 text-xs font-semibold text-white focus:border-blue-500 focus:outline-none"
          >
            {BIBLE_TRANSLATIONS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.id} — {t.full}
              </option>
            ))}
          </select>
        </div>

        {subMode === 'read' && (
          <>
            <div className="col-span-5">
              <label className="sr-only" htmlFor="remote-bible-book">
                Livro bíblico
              </label>
              <select
                id="remote-bible-book"
                value={bookId}
                onChange={(e) => handleBookChange(Number(e.target.value))}
                className="h-11 w-full rounded-xl border border-[#222B36] bg-[#11161D] px-2.5 text-xs font-semibold text-white focus:border-blue-500 focus:outline-none"
              >
                {BIBLE_BOOKS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-3 flex items-center gap-1">
              <button
                type="button"
                aria-label="Capítulo anterior"
                disabled={chapter <= 1}
                onClick={() => setChapter((c) => Math.max(1, c - 1))}
                className="flex h-11 w-9 shrink-0 items-center justify-center rounded-xl border border-[#222B36] bg-[#11161D] text-[#CBD5E1] disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <select
                aria-label="Capítulo"
                value={chapter}
                onChange={(e) => setChapter(Number(e.target.value))}
                className="h-11 min-w-0 flex-1 rounded-xl border border-[#222B36] bg-[#11161D] px-1 text-center font-mono text-xs font-bold text-white focus:border-blue-500 focus:outline-none tabular-nums"
              >
                {Array.from({ length: selectedBook.chapters }, (_, i) => i + 1).map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label="Próximo capítulo"
                disabled={chapter >= selectedBook.chapters}
                onClick={() => setChapter((c) => Math.min(selectedBook.chapters, c + 1))}
                className="flex h-11 w-9 shrink-0 items-center justify-center rounded-xl border border-[#222B36] bg-[#11161D] text-[#CBD5E1] disabled:opacity-35"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </>
        )}

        {subMode === 'search' && (
          <form onSubmit={(e) => void handleRunSearch(e)} className="col-span-8 flex gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ex: pastor, graça, amor..."
              className="h-11 min-w-0 flex-1 rounded-xl border border-[#222B36] bg-[#11161D] px-3 text-sm text-white placeholder-[#64748B] focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={searching}
              className="flex h-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Buscar'}
            </button>
          </form>
        )}
      </div>

      {/* Scrollable Verses / Search Results */}
      <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-[#222B36] bg-[#11161D]">
        {subMode === 'read' ? (
          loading ? (
            <div className="flex h-48 items-center justify-center gap-2 text-xs text-[#8A96A6]">
              <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
              Carregando {selectedBook.name} {chapter}...
            </div>
          ) : loadError ? (
            <div className="p-6 text-center text-xs text-amber-300">{loadError}</div>
          ) : (
            <div className="divide-y divide-[#1A222D]">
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
                    onClick={() => handleProjectVerse(v.verse)}
                    className={`flex min-h-[54px] w-full items-start gap-3 px-4 py-3 text-left transition-colors active:bg-blue-600/25 ${
                      isLive ? 'bg-blue-600/20 text-white' : 'text-[#CBD5E1] hover:bg-[#171E27]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-7 shrink-0 font-mono text-xs font-bold tabular-nums ${
                        isLive ? 'text-blue-300' : 'text-[#64748B]'
                      }`}
                    >
                      {v.verse}
                    </span>
                    <span className="flex-1 text-sm leading-relaxed">{v.text}</span>
                    {isLive && (
                      <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-blue-300">
                        No Ar
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )
        ) : searchError ? (
          <div className="p-6 text-center text-xs text-[#8A96A6]">{searchError}</div>
        ) : searchResults.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#64748B]">
            Busque qualquer palavra na versão {translation} e toque no resultado para projetar.
          </div>
        ) : (
          <div className="divide-y divide-[#1A222D]">
            {searchResults.map((r) => {
              const b = getBibleBookById(r.bookId);
              return (
                <button
                  key={`${r.bookId}-${r.chapter}-${r.verse}`}
                  type="button"
                  onClick={() => {
                    setBookId(r.bookId);
                    setChapter(r.chapter);
                    void onSendCommand({
                      action: 'PROJECT_BIBLE',
                      translation,
                      bookId: r.bookId,
                      chapter: r.chapter,
                      startVerse: r.verse,
                      endVerse: r.verse,
                    });
                    onProjected?.();
                  }}
                  className="flex min-h-[56px] w-full flex-col gap-1 px-4 py-3 text-left text-[#CBD5E1] transition-colors hover:bg-[#171E27] active:bg-blue-600/25"
                >
                  <span className="text-xs font-semibold text-blue-300">
                    {b.name} {r.chapter}:{r.verse} · {translation}
                  </span>
                  <span className="text-sm leading-snug text-white">{r.text}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
