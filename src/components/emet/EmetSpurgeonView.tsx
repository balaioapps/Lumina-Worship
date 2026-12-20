import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Loader2,
  MonitorPlay,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  loadSpurgeonDevotionals,
  normalizeSearchText,
  type EmetSpurgeonDevotional,
  type EmetTranslationId,
} from '../../lib/emetDataLoader';

interface EmetSpurgeonViewProps {
  readKeys: string[];
  translation: EmetTranslationId;
  jumpTarget?: { dk: string; seq: number } | null;
  onToggleRead: (dk: string) => void;
  onOpenPassage: (bookId: number, chapter: number, verse: number) => void;
  onAddDevotionalToSermon: (entry: EmetSpurgeonDevotional) => void;
  onProjectVerse: (
    bookId: number,
    chapter: number,
    verse: number,
    text: string,
    translation: EmetTranslationId
  ) => void;
}

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function getTodayDk(): string {
  const now = new Date();
  return `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function EmetSpurgeonView({
  readKeys,
  translation,
  jumpTarget,
  onToggleRead,
  onOpenPassage,
  onAddDevotionalToSermon,
  onProjectVerse,
}: EmetSpurgeonViewProps) {
  const [entries, setEntries] = useState<EmetSpurgeonDevotional[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDk, setSelectedDk] = useState<string>(jumpTarget?.dk || getTodayDk());
  const [monthFilter, setMonthFilter] = useState<number>(
    jumpTarget?.dk
      ? Number(jumpTarget.dk.slice(0, 2)) || new Date().getMonth() + 1
      : new Date().getMonth() + 1
  );
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!jumpTarget?.dk) return;
    setSelectedDk(jumpTarget.dk);
    const m = Number(jumpTarget.dk.slice(0, 2));
    if (m >= 1 && m <= 12) setMonthFilter(m);
  }, [jumpTarget?.dk, jumpTarget?.seq]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void loadSpurgeonDevotionals()
      .then((list) => {
        if (!cancelled) {
          setEntries(list);
          if (list.length > 0 && !list.some((e) => e.dk === selectedDk)) {
            setSelectedDk(list[0].dk);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Erro ao carregar devocional.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const readSet = useMemo(() => new Set(readKeys), [readKeys]);

  const filteredList = useMemo(() => {
    const q = normalizeSearchText(query);
    if (q.length >= 2) {
      return entries.filter(
        (e) =>
          normalizeSearchText(e.t).includes(q) ||
          normalizeSearchText(e.r).includes(q) ||
          normalizeSearchText(e.q).includes(q) ||
          e.tg.some((tag) => normalizeSearchText(tag).includes(q))
      );
    }
    return entries.filter((e) => e.m === monthFilter);
  }, [entries, monthFilter, query]);

  const currentIdx = useMemo(
    () => entries.findIndex((e) => e.dk === selectedDk),
    [entries, selectedDk]
  );
  const current = currentIdx >= 0 ? entries[currentIdx] : entries[0] ?? null;
  const isRead = current ? readSet.has(current.dk) : false;

  const stepDay = (delta: number) => {
    if (entries.length === 0) return;
    const base = currentIdx >= 0 ? currentIdx : 0;
    const next = (base + delta + entries.length) % entries.length;
    setSelectedDk(entries[next].dk);
    setMonthFilter(entries[next].m);
  };

  const handleCopy = async () => {
    if (!current) return;
    const text = [
      `${current.t} — ${current.dl}`,
      `"${current.q}" (${current.r})`,
      '',
      ...current.p,
      '',
      '— C. H. Spurgeon, Manhã e Noite',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      {/* Left Date & Search Rail */}
      <aside className="flex w-72 shrink-0 flex-col border-r border-stone-200 bg-[#F4F0E8] dark:border-stone-800 dark:bg-[#151618]">
        <div className="border-b border-stone-200 p-3 dark:border-stone-800">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
                Manhã e Noite
              </h2>
              <div className="font-mono text-[10px] text-stone-500 tabular-nums dark:text-stone-400">
                {readKeys.length} / {entries.length || 366} lidos
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const dk = getTodayDk();
                setSelectedDk(dk);
                setMonthFilter(new Date().getMonth() + 1);
                setQuery('');
              }}
              className="rounded-lg border border-amber-600/35 bg-amber-500/[0.08] px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-500/15 dark:border-amber-400/35 dark:text-amber-300"
            >
              Hoje
            </button>
          </div>

          <div className="relative mt-2.5">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-stone-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar título, tema ou texto..."
              className="h-8 w-full rounded-lg border border-stone-300 bg-white pl-8 pr-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-100"
            />
          </div>

          {!query.trim() && (
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(Number(e.target.value))}
              aria-label="Selecionar mês"
              className="mt-2 h-8 w-full rounded-lg border border-stone-300 bg-white px-2 text-xs font-medium text-stone-800 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-200"
            >
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {filteredList.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-stone-500 dark:text-stone-400">
              {loading ? 'Carregando...' : 'Nenhuma leitura encontrada.'}
            </div>
          ) : (
            <div className="space-y-0.5">
              {filteredList.map((item) => {
                const active = current?.dk === item.dk;
                const read = readSet.has(item.dk);
                return (
                  <button
                    key={item.dk}
                    type="button"
                    onClick={() => setSelectedDk(item.dk)}
                    className={`flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'bg-white shadow-sm ring-1 ring-amber-600/35 dark:bg-[#222428] dark:ring-amber-400/30'
                        : 'hover:bg-stone-200/60 dark:hover:bg-stone-800/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold text-amber-800 dark:text-amber-400">
                        {item.dl} · {item.r}
                      </div>
                      <div className="truncate text-xs font-medium text-stone-900 dark:text-stone-100">
                        {item.t}
                      </div>
                    </div>
                    {read && (
                      <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* Main Devotional Reading Canvas */}
      <div className="min-w-0 flex-1 overflow-y-auto bg-[#FAF8F4] px-6 py-8 md:px-12 dark:bg-[#111214]">
        <div className="mx-auto max-w-[68ch]">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-24 text-sm text-stone-500">
              <Loader2 className="h-4 w-4 animate-spin text-amber-700 dark:text-amber-400" />
              <span>Carregando devocional Spurgeon...</span>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
              {error}
            </div>
          ) : current ? (
            <article>
              {/* Top Date Nav */}
              <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-4 dark:border-stone-800">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-amber-800 dark:text-amber-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>C. H. Spurgeon · {current.dl}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => stepDay(-1)}
                    title="Dia anterior"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-stone-300 bg-white text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepDay(1)}
                    title="Próximo dia"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-stone-300 bg-white text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <h1 className="mt-6 font-serif text-3xl font-semibold leading-tight tracking-tight text-stone-900 dark:text-stone-50">
                {current.t}
              </h1>

              {/* Scripture Verse Callout */}
              <blockquote className="mt-6 rounded-xl border border-amber-600/25 border-l-4 border-l-amber-600 bg-amber-500/[0.06] px-5 py-4 dark:border-amber-400/25 dark:border-l-amber-400 dark:bg-amber-400/[0.06]">
                <p className="font-serif text-lg italic leading-relaxed text-stone-900 dark:text-stone-100">
                  “{current.q}”
                </p>
                <footer className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-amber-900 dark:text-amber-300">
                    {current.r}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenPassage(current.b, current.c, current.vs)}
                      className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300"
                    >
                      <BookOpen className="h-3 w-3" />
                      Estudar
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onProjectVerse(current.b, current.c, current.vs, current.q, translation)
                      }
                      className="inline-flex items-center gap-1 rounded-md bg-amber-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950"
                    >
                      <MonitorPlay className="h-3 w-3" />
                      Projetar
                    </button>
                  </div>
                </footer>
              </blockquote>

              {/* Devotional Paragraphs */}
              <div className="mt-7 space-y-5 font-serif text-[19px] leading-[1.82] text-stone-800 dark:text-stone-200">
                {current.p.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>

              {/* Action Footer */}
              <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-5 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => onToggleRead(current.dk)}
                  className={`flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                    isRead
                      ? 'border-emerald-600/40 bg-emerald-600/10 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-400/12 dark:text-emerald-300'
                      : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-200'
                  }`}
                >
                  <Check className="h-4 w-4" />
                  {isRead ? 'Leitura concluída' : 'Marcar como lido'}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="flex h-9 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copiado' : 'Copiar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddDevotionalToSermon(current)}
                    className="flex h-9 items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Enviar ao Esboço
                  </button>
                </div>
              </div>
            </article>
          ) : null}
        </div>
      </div>
    </div>
  );
}
