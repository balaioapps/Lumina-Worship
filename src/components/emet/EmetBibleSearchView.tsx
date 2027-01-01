import { useEffect, useState } from 'react';
import { ArrowUpRight, Clock, MonitorPlay, Search } from 'lucide-react';
import {
  EMET_TRANSLATIONS,
  searchEmetBible,
  type EmetSearchResult,
  type EmetTranslationId,
} from '../../lib/emetDataLoader';

interface EmetBibleSearchViewProps {
  translation: EmetTranslationId;
  recentQueries?: string[];
  onRecordSearchQuery?: (query: string) => void;
  onClearRecentQueries?: () => void;
  onChangeTranslation: (id: EmetTranslationId) => void;
  onOpenPassage: (bookId: number, chapter: number, verse: number) => void;
  onProjectVerse: (
    bookId: number,
    chapter: number,
    verse: number,
    text: string,
    translation: EmetTranslationId
  ) => void;
}

export function EmetBibleSearchView({
  translation,
  recentQueries = [],
  onRecordSearchQuery,
  onClearRecentQueries,
  onChangeTranslation,
  onOpenPassage,
  onProjectVerse,
}: EmetBibleSearchViewProps) {
  const [query, setQuery] = useState('');
  const [testament, setTestament] = useState<'ALL' | 'AT' | 'NT'>('ALL');
  const [results, setResults] = useState<EmetSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setHasSearched(false);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setSearching(true);
      onRecordSearchQuery?.(trimmed);
      void searchEmetBible(translation, trimmed, testament, 150)
        .then((res) => {
          if (!cancelled) {
            setResults(res);
            setHasSearched(true);
          }
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 240);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, translation, testament, onRecordSearchQuery]);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      {/* Search Bar Header */}
      <div className="border-b border-stone-200 bg-stone-50/70 px-6 py-5 dark:border-stone-800 dark:bg-[#141518] lg:px-10">
        <div className="mx-auto max-w-4xl space-y-3">
          <div>
            <h1 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Busca em toda a Bíblia
            </h1>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              Pesquisa instantânea sem acentos nos 31.102 versículos da tradução selecionada.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Digite uma palavra ou expressão (ex.: bom pastor, graça e paz)..."
                autoFocus
                className="h-10 w-full rounded-lg border border-stone-300 bg-white pl-10 pr-3 text-sm text-stone-900 placeholder-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1b1d21] dark:text-stone-100 dark:placeholder-stone-500 dark:focus:border-amber-500"
              />
            </div>

            <select
              value={translation}
              onChange={(e) => onChangeTranslation(e.target.value as EmetTranslationId)}
              aria-label="Tradução da busca"
              className="h-10 rounded-lg border border-stone-300 bg-white px-3 text-xs font-medium text-stone-800 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1b1d21] dark:text-stone-100"
            >
              {EMET_TRANSLATIONS.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {tr.shortLabel}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 rounded-lg bg-stone-200/70 p-1 dark:bg-stone-800/80">
              {(
                [
                  ['ALL', 'Toda'],
                  ['AT', 'AT'],
                  ['NT', 'NT'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTestament(id)}
                  className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                    testament === id
                      ? 'bg-white text-stone-900 shadow-sm dark:bg-[#23262c] dark:text-stone-100'
                      : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {recentQueries.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 dark:text-stone-400">
                <Clock className="h-3 w-3" />
                Recentes:
              </span>
              {recentQueries.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setQuery(item)}
                  className="rounded-md border border-stone-200 bg-white px-2 py-0.5 text-[11px] text-stone-700 transition-colors hover:border-amber-600/40 hover:text-amber-900 dark:border-stone-700 dark:bg-[#1b1d21] dark:text-stone-300 dark:hover:border-amber-500/40 dark:hover:text-amber-300"
                >
                  {item}
                </button>
              ))}
              {onClearRecentQueries && (
                <button
                  type="button"
                  onClick={onClearRecentQueries}
                  className="ml-1 text-[11px] font-medium text-stone-400 hover:text-stone-700 dark:text-stone-500 dark:hover:text-stone-300"
                >
                  Limpar
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Results List */}
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 lg:px-10">
        <div className="mx-auto max-w-4xl">
          {searching ? (
            <p className="py-12 text-center text-xs text-stone-500 dark:text-stone-400">
              Pesquisando nas Escrituras...
            </p>
          ) : !hasSearched ? (
            <div className="py-16 text-center space-y-1.5">
              <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
                Comece digitando ao menos 2 letras
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Você pode clicar em qualquer resultado para abrir com interlinear, Strong e comentários.
              </p>
            </div>
          ) : results.length === 0 ? (
            <p className="py-12 text-center text-xs text-stone-500 dark:text-stone-400">
              Nenhum versículo encontrado para &ldquo;{query}&rdquo; em {translation}.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                {results.length === 150 ? 'Primeiros 150 resultados' : `${results.length} versículos encontrados`}{' '}
                <span aria-hidden="true">·</span> {translation}
              </div>

              <div className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white dark:divide-stone-800 dark:border-stone-800 dark:bg-[#17191d]">
                {results.map((item) => (
                  <div
                    key={`${item.bookId}:${item.chapter}:${item.verse}`}
                    className="group flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-stone-50 dark:hover:bg-stone-800/40 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenPassage(item.bookId, item.chapter, item.verse)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-amber-700 dark:text-amber-400">
                          {item.bookName} {item.chapter}:{item.verse}
                        </span>
                        <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">
                          ·
                        </span>
                        <span className="text-stone-500 dark:text-stone-400">{item.testament}</span>
                      </div>
                      <p className="mt-1 font-serif text-[15px] leading-relaxed text-stone-800 dark:text-stone-200">
                        {item.text}
                      </p>
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5 sm:pt-0.5">
                      <button
                        type="button"
                        onClick={() => onOpenPassage(item.bookId, item.chapter, item.verse)}
                        title="Abrir no Leitor de Estudo"
                        className="flex h-8 items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1e2126] dark:text-stone-300 dark:hover:bg-stone-700 whitespace-nowrap"
                      >
                        Estudar
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onProjectVerse(item.bookId, item.chapter, item.verse, item.text, translation)
                        }
                        title="Projetar este versículo agora no telão do Lumina"
                        className="flex h-8 items-center gap-1 rounded-md border border-blue-500/35 bg-blue-600/10 px-2.5 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-600/20 dark:text-blue-300 whitespace-nowrap"
                      >
                        <MonitorPlay className="h-3.5 w-3.5" />
                        Projetar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
