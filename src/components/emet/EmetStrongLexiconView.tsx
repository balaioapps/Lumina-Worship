import { useEffect, useMemo, useRef, useState } from 'react';
import { BookMarked, Copy, Check, RotateCcw, Search } from 'lucide-react';
import {
  ensureStrongLexiconLoaded,
  type EmetStrongEntry,
} from '../../lib/emetDataLoader';
import {
  STRONG_POS_FILTERS,
  applyStrongFilters,
  canonicalStrongCode,
  type StrongPosFilterId,
} from '../../lib/emetStrongFilter';
import { findRelatedStrongEntries } from '../../lib/emetStrongFamily';

interface EmetStrongLexiconViewProps {
  initialCode?: string | null;
}

export function EmetStrongLexiconView({ initialCode }: EmetStrongLexiconViewProps) {
  const [query, setQuery] = useState(initialCode ?? '');
  const [lang, setLang] = useState<'ALL' | 'HEBREW' | 'GREEK'>('ALL');
  const [posFilter, setPosFilter] = useState<StrongPosFilterId>('ALL');
  const [onlyDetailed, setOnlyDetailed] = useState(false);
  const [deduplicateCodes, setDeduplicateCodes] = useState(true);
  const [allEntries, setAllEntries] = useState<EmetStrongEntry[]>([]);
  const [selected, setSelected] = useState<EmetStrongEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (initialCode) {
      setQuery(initialCode);
      if (initialCode.toUpperCase().startsWith('H')) setLang('HEBREW');
      else if (initialCode.toUpperCase().startsWith('G')) setLang('GREEK');
    }
  }, [initialCode]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void ensureStrongLexiconLoaded()
      .then((list) => {
        if (!cancelled) setAllEntries(list);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Falha ao carregar o Léxico Strong.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const results = useMemo(
    () =>
      applyStrongFilters(allEntries, {
        query,
        languageFilter: lang,
        posFilter,
        onlyDetailed,
        deduplicateCodes,
        limit: 120,
      }),
    [allEntries, query, lang, posFilter, onlyDetailed, deduplicateCodes]
  );

  useEffect(() => {
    setSelected((prev) => {
      if (initialCode) {
        const canonInit = canonicalStrongCode(initialCode);
        const exact = results.find((item) => canonicalStrongCode(item.code) === canonInit);
        if (exact) return exact;
      }
      if (prev && results.some((i) => i.code === prev.code && i.shortDef === prev.shortDef)) {
        return prev;
      }
      return results[0] ?? null;
    });
  }, [results, initialCode]);

  const relatedFamily = useMemo(() => {
    if (!selected || allEntries.length === 0) return null;
    return findRelatedStrongEntries(selected, allEntries, 10);
  }, [selected, allEntries]);

  const handleJumpRelated = (entry: EmetStrongEntry) => {
    setQuery(entry.code);
    setLang(entry.language);
    setPosFilter('ALL');
    setOnlyDetailed(false);
    setSelected(entry);
  };

  const hasAnyFilter =
    query.trim().length > 0 ||
    lang !== 'ALL' ||
    posFilter !== 'ALL' ||
    onlyDetailed ||
    !deduplicateCodes;

  const clearFilters = () => {
    setQuery('');
    setLang('ALL');
    setPosFilter('ALL');
    setOnlyDetailed(false);
    setDeduplicateCodes(true);
  };

  const handleCopy = () => {
    if (!selected) return;
    const text = `${selected.code} — ${selected.lemma} (${selected.transliteration})\n${selected.shortDef}\n\n${selected.detailedDef}`;
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1800);
    }).catch(() => {});
  };

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden">
      {/* Left Search & Entries Column */}
      <aside className="flex w-80 shrink-0 flex-col border-r border-stone-200 bg-stone-50/70 dark:border-stone-800 dark:bg-[#141518] lg:w-96">
        <div className="space-y-2.5 border-b border-stone-200 p-4 dark:border-stone-800">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                Léxico Strong (PT-BR)
              </h2>
              <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                Hebraico (H0001–H8674) · Grego (G0001–G5624)
              </p>
            </div>
            {hasAnyFilter && (
              <button
                type="button"
                onClick={clearFilters}
                title="Limpar filtros ativos"
                className="flex h-7 shrink-0 items-center gap-1 rounded-md border border-stone-300 bg-white px-2 text-[11px] font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:border-stone-700 dark:bg-[#1b1d21] dark:text-stone-300 dark:hover:bg-stone-800"
              >
                <RotateCcw className="h-3 w-3" />
                Limpar
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Código (G3056), transliteração ou termo..."
              className="h-9 w-full rounded-lg border border-stone-300 bg-white pl-9 pr-3 text-xs text-stone-900 placeholder-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1b1d21] dark:text-stone-100 dark:placeholder-stone-500 dark:focus:border-amber-500"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-stone-200/70 p-1 dark:bg-stone-800/80">
            {(
              [
                ['ALL', 'Todos'],
                ['HEBREW', 'Hebraico'],
                ['GREEK', 'Grego'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setLang(id)}
                className={`h-7 flex-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  lang === id
                    ? 'bg-white text-stone-900 shadow-sm dark:bg-[#23262c] dark:text-stone-100'
                    : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Grammatical Class (POS) Filter */}
          <div className="flex flex-wrap gap-1">
            {STRONG_POS_FILTERS.map((pos) => (
              <button
                key={pos.id}
                type="button"
                onClick={() => setPosFilter(pos.id)}
                className={`h-6 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                  posFilter === pos.id
                    ? 'border-amber-600/50 bg-amber-600/12 text-amber-900 dark:border-amber-400/50 dark:bg-amber-400/15 dark:text-amber-300'
                    : 'border-stone-200 bg-white/80 text-stone-600 hover:text-stone-900 dark:border-stone-700/80 dark:bg-[#1b1d21] dark:text-stone-400 dark:hover:text-stone-200'
                }`}
              >
                {pos.label}
              </button>
            ))}
          </div>

          {/* Quality & Deduplication Toggles */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOnlyDetailed((v) => !v)}
              className={`flex h-6 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                onlyDetailed
                  ? 'border-amber-600/50 bg-amber-600/12 text-amber-900 dark:border-amber-400/50 dark:bg-amber-400/15 dark:text-amber-300'
                  : 'border-stone-200 bg-white/80 text-stone-600 hover:text-stone-900 dark:border-stone-700/80 dark:bg-[#1b1d21] dark:text-stone-400 dark:hover:text-stone-200'
              }`}
            >
              {onlyDetailed && <Check className="h-3 w-3" />}
              Definição detalhada
            </button>
            <button
              type="button"
              onClick={() => setDeduplicateCodes((v) => !v)}
              className={`flex h-6 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                deduplicateCodes
                  ? 'border-amber-600/50 bg-amber-600/12 text-amber-900 dark:border-amber-400/50 dark:bg-amber-400/15 dark:text-amber-300'
                  : 'border-stone-200 bg-white/80 text-stone-600 hover:text-stone-900 dark:border-stone-700/80 dark:bg-[#1b1d21] dark:text-stone-400 dark:hover:text-stone-200'
              }`}
            >
              {deduplicateCodes && <Check className="h-3 w-3" />}
              Ocultar duplicatas
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-stone-200/70 dark:divide-stone-800/80">
          {loading ? (
            <div className="p-6 text-center text-xs text-stone-500 dark:text-stone-400">
              Carregando verbetes Strong...
            </div>
          ) : error ? (
            <div className="p-6 text-center text-xs text-rose-600 dark:text-rose-400">{error}</div>
          ) : results.length === 0 ? (
            <div className="space-y-3 p-6 text-center text-xs text-stone-500 dark:text-stone-400">
              <p>
                Nenhum verbete encontrado{query.trim() ? ` para “${query.trim()}”` : ''}. Experimente
                buscar pelo código (ex.: H2617, G3056) ou limpar os filtros ativos.
              </p>
              {hasAnyFilter && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1b1d21] dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Limpar filtros
                </button>
              )}
            </div>
          ) : (
            results.map((entry, idx) => {
              const active =
                selected?.code === entry.code && selected?.shortDef === entry.shortDef;
              return (
                <button
                  key={`${entry.code}-${idx}`}
                  type="button"
                  onClick={() => setSelected(entry)}
                  className={`flex w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors ${
                    active
                      ? 'bg-amber-500/12 text-stone-900 dark:bg-amber-500/15 dark:text-stone-100'
                      : 'hover:bg-stone-100 dark:hover:bg-stone-800/50'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                      {entry.code}
                    </span>
                    <span className="text-[11px] text-stone-500 dark:text-stone-400">
                      {entry.language === 'HEBREW' ? 'Hebraico' : 'Grego'}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span
                      dir={entry.language === 'HEBREW' ? 'rtl' : 'ltr'}
                      className="text-base font-medium text-stone-900 dark:text-stone-100"
                    >
                      {entry.lemma}
                    </span>
                    <span className="truncate text-xs italic text-stone-500 dark:text-stone-400">
                      {entry.transliteration}
                    </span>
                  </div>
                  <p className="line-clamp-1 text-xs text-stone-600 dark:text-stone-300">
                    {entry.shortDef}
                  </p>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Reading Pane */}
      <div className="min-h-0 flex-1 overflow-y-auto px-8 py-8 lg:px-14">
        {selected ? (
          <article className="mx-auto max-w-2xl space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 pb-6 dark:border-stone-800">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                  <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                    {selected.code}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {selected.language === 'HEBREW' ? 'Hebraico Bíblico (AT)' : 'Grego Koiné (NT)'}
                  </span>
                </div>
                <h1
                  dir={selected.language === 'HEBREW' ? 'rtl' : 'ltr'}
                  className="font-serif text-4xl font-semibold text-stone-900 dark:text-stone-50"
                >
                  {selected.lemma}
                </h1>
                <p className="text-sm italic text-stone-600 dark:text-stone-300">
                  {selected.transliteration}
                </p>
              </div>

              <button
                type="button"
                onClick={handleCopy}
                className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1b1d21] dark:text-stone-200 dark:hover:bg-stone-800 whitespace-nowrap"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copiado' : 'Copiar verbete'}
              </button>
            </div>

            {selected.shortDef && (
              <section className="space-y-1.5">
                <h2 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                  Definição principal
                </h2>
                <p className="font-serif text-xl leading-relaxed text-stone-900 dark:text-stone-100">
                  {selected.shortDef}
                </p>
              </section>
            )}

            {selected.detailedDef && (
              <section className="space-y-2 border-t border-stone-200 pt-5 dark:border-stone-800">
                <h2 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                  Análise e acepções
                </h2>
                <div className="whitespace-pre-line text-sm leading-7 text-stone-700 dark:text-stone-300">
                  {selected.detailedDef}
                </div>
              </section>
            )}

            {(selected.usageSummary || selected.etymology || selected.semanticDomain) && (
              <section className="space-y-3 border-t border-stone-200 pt-5 text-xs text-stone-600 dark:border-stone-800 dark:text-stone-400">
                {selected.usageSummary && (
                  <div>
                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                      Uso e morfologia:{' '}
                    </span>
                    {selected.usageSummary}
                  </div>
                )}
                {selected.etymology && (
                  <div>
                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                      Fonte / Etimologia:{' '}
                    </span>
                    {selected.etymology}
                  </div>
                )}
                {selected.semanticDomain && (
                  <div>
                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                      Domínio semântico:{' '}
                    </span>
                    {selected.semanticDomain}
                  </div>
                )}
              </section>
            )}

            {relatedFamily && relatedFamily.related.length > 0 && (
              <section className="space-y-2.5 border-t border-stone-200 pt-5 dark:border-stone-800">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                    Família semântica · {relatedFamily.familyLabel}
                  </h2>
                  <span className="font-mono text-[10px] text-stone-400 tabular-nums">
                    {relatedFamily.related.length} termos
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {relatedFamily.related.map((rel) => (
                    <button
                      key={rel.code}
                      type="button"
                      onClick={() => handleJumpRelated(rel)}
                      title={`${rel.code} · ${rel.transliteration} — ${rel.shortDef}`}
                      className="inline-flex items-baseline gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-left text-xs transition-colors hover:border-amber-600/50 hover:bg-amber-50/50 dark:border-stone-700 dark:bg-[#1b1d21] dark:hover:border-amber-400/50 dark:hover:bg-amber-400/10"
                    >
                      <span className="font-mono text-[10px] font-bold text-amber-700 tabular-nums dark:text-amber-400">
                        {rel.code}
                      </span>
                      <span
                        dir={rel.language === 'HEBREW' ? 'rtl' : 'ltr'}
                        className="font-serif text-sm font-medium text-stone-900 dark:text-stone-100"
                      >
                        {rel.lemma}
                      </span>
                      <span className="max-w-[14ch] truncate text-[11px] text-stone-500 dark:text-stone-400">
                        {rel.shortDef}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </article>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-center text-stone-500 dark:text-stone-400">
            <BookMarked className="mb-3 h-8 w-8 opacity-40" />
            <p className="text-sm font-medium">Selecione um verbete para ler a definição completa</p>
          </div>
        )}
      </div>
    </div>
  );
}
