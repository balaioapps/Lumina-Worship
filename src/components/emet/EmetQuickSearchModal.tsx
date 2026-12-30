import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  FileText,
  Languages,
  Layers,
  Search,
  Sparkles,
  StickyNote,
  X,
} from 'lucide-react';
import { parseBibleReference } from '../../data/bibleBooks';
import {
  getBookLabel,
  loadSpurgeonDevotionals,
  normalizeSearchText,
  searchStrongEntries,
  type EmetDevotionalPeriod,
  type EmetSpurgeonDevotional,
  type EmetStrongEntry,
} from '../../lib/emetDataLoader';
import {
  formatIsoDatePtBr,
  type EmetPcStudioState,
} from '../../lib/emetStudioStore';

export type EmetQuickAction =
  | { kind: 'passage'; bookId: number; chapter: number; verse: number }
  | { kind: 'strong'; code: string }
  | { kind: 'sermon'; id: string }
  | { kind: 'series'; id: string }
  | { kind: 'schedule' }
  | { kind: 'notebook' }
  | { kind: 'spurgeon'; dk?: string; period?: EmetDevotionalPeriod };

interface EmetQuickSearchModalProps {
  studio: EmetPcStudioState;
  onClose: () => void;
  onSelect: (action: EmetQuickAction) => void;
}

export function EmetQuickSearchModal({
  studio,
  onClose,
  onSelect,
}: EmetQuickSearchModalProps) {
  const [query, setQuery] = useState('');
  const [strongHits, setStrongHits] = useState<EmetStrongEntry[]>([]);
  const [spurgeonList, setSpurgeonList] = useState<EmetSpurgeonDevotional[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setStrongHits([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void searchStrongEntries(trimmed, 'ALL', 5)
        .then((res) => {
          if (!cancelled) setStrongHits(res);
        })
        .catch(() => {
          if (!cancelled) setStrongHits([]);
        });
      if (spurgeonList.length === 0) {
        void Promise.all([
          loadSpurgeonDevotionals('M').catch(() => []),
          loadSpurgeonDevotionals('E').catch(() => []),
        ]).then(([morning, evening]) => {
          if (!cancelled) setSpurgeonList([...morning, ...evening]);
        });
      }
    }, 140);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, spurgeonList.length]);

  const parsedRef = useMemo(() => parseBibleReference(query), [query]);
  const q = normalizeSearchText(query);

  const sermonHits = useMemo(() => {
    if (!q) return studio.sermons.slice(0, 4);
    return studio.sermons
      .filter(
        (s) =>
          normalizeSearchText(s.title).includes(q) ||
          normalizeSearchText(s.baseScripture).includes(q) ||
          normalizeSearchText(s.preacher).includes(q)
      )
      .slice(0, 5);
  }, [studio.sermons, q]);

  const seriesHits = useMemo(() => {
    if (!q) return studio.series.slice(0, 3);
    return studio.series
      .filter(
        (sr) =>
          normalizeSearchText(sr.title).includes(q) ||
          normalizeSearchText(sr.description).includes(q)
      )
      .slice(0, 4);
  }, [studio.series, q]);

  const noteHits = useMemo(() => {
    if (q.length < 2) return [];
    return studio.notes
      .filter(
        (n) =>
          normalizeSearchText(n.content).includes(q) ||
          normalizeSearchText(n.textSnippet).includes(q) ||
          normalizeSearchText(`${getBookLabel(n.bookId)} ${n.chapter}:${n.verse}`).includes(q)
      )
      .slice(0, 4);
  }, [studio.notes, q]);

  const scheduleHits = useMemo(() => {
    if (q.length < 2) return [];
    return studio.schedule
      .filter(
        (ev) =>
          normalizeSearchText(ev.title).includes(q) ||
          normalizeSearchText(ev.location).includes(q)
      )
      .slice(0, 3);
  }, [studio.schedule, q]);

  const spurgeonHits = useMemo(() => {
    if (q.length < 2 || spurgeonList.length === 0) return [];
    return spurgeonList
      .filter(
        (sp) =>
          normalizeSearchText(sp.t).includes(q) ||
          normalizeSearchText(sp.r).includes(q)
      )
      .slice(0, 3);
  }, [spurgeonList, q]);

  const choose = (action: EmetQuickAction) => {
    onSelect(action);
    onClose();
  };

  const hasAnyHit =
    Boolean(parsedRef) ||
    sermonHits.length > 0 ||
    seriesHits.length > 0 ||
    noteHits.length > 0 ||
    scheduleHits.length > 0 ||
    strongHits.length > 0 ||
    spurgeonHits.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-20 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-stone-200 bg-[#FAF8F4] shadow-2xl dark:border-stone-700 dark:bg-[#17181B]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-2.5 border-b border-stone-200 px-4 py-3 dark:border-stone-800">
          <Search className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && parsedRef) {
                e.preventDefault();
                choose({
                  kind: 'passage',
                  bookId: parsedRef.book.id,
                  chapter: parsedRef.chapter,
                  verse: parsedRef.startVerse ?? 1,
                });
              }
            }}
            placeholder="Ir para versículo (Jo 3:16), Strong (G26), esboço, série ou Spurgeon..."
            className="w-full bg-transparent text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none dark:text-stone-100"
          />
          <button
            type="button"
            onClick={onClose}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-stone-500 hover:bg-stone-200/70 dark:hover:bg-stone-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto p-2.5">
          {parsedRef && (
            <button
              type="button"
              onClick={() =>
                choose({
                  kind: 'passage',
                  bookId: parsedRef.book.id,
                  chapter: parsedRef.chapter,
                  verse: parsedRef.startVerse ?? 1,
                })
              }
              className="mb-2 flex w-full items-center gap-2.5 rounded-xl border border-amber-600/35 bg-amber-500/[0.08] px-3 py-2.5 text-left transition-colors hover:bg-amber-500/15 dark:border-amber-400/35"
            >
              <BookOpen className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-400" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                  Abrir {parsedRef.book.name} {parsedRef.chapter}
                  {parsedRef.startVerse ? `:${parsedRef.startVerse}` : ''}
                </div>
                <div className="text-[10px] text-stone-500 dark:text-stone-400">
                  Ir direto para o Leitor de Estudo (Enter)
                </div>
              </div>
            </button>
          )}

          {sermonHits.length > 0 && (
            <div className="mb-2">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                Esboços
              </div>
              {sermonHits.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => choose({ kind: 'sermon', id: s.id })}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-stone-200/70 dark:hover:bg-stone-800/70"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-stone-500" />
                  <span className="truncate font-medium text-stone-900 dark:text-stone-100">
                    {s.title || 'Sem título'}
                  </span>
                  {s.baseScripture && (
                    <span className="ml-auto shrink-0 text-[10px] text-stone-500">
                      {s.baseScripture}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {seriesHits.length > 0 && (
            <div className="mb-2">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                Séries
              </div>
              {seriesHits.map((sr) => (
                <button
                  key={sr.id}
                  type="button"
                  onClick={() => choose({ kind: 'series', id: sr.id })}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-stone-200/70 dark:hover:bg-stone-800/70"
                >
                  <Layers className="h-3.5 w-3.5 shrink-0 text-stone-500" />
                  <span className="truncate font-medium text-stone-900 dark:text-stone-100">
                    {sr.title}
                  </span>
                </button>
              ))}
            </div>
          )}

          {strongHits.length > 0 && (
            <div className="mb-2">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                Léxico Strong
              </div>
              {strongHits.map((st) => (
                <button
                  key={st.code}
                  type="button"
                  onClick={() => choose({ kind: 'strong', code: st.code })}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-stone-200/70 dark:hover:bg-stone-800/70"
                >
                  <Languages className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
                  <span className="font-mono text-[11px] font-bold text-amber-800 dark:text-amber-400">
                    {st.code}
                  </span>
                  <span className="font-serif text-sm text-stone-900 dark:text-stone-100">
                    {st.lemma}
                  </span>
                  <span className="truncate text-[11px] text-stone-500 dark:text-stone-400">
                    {st.shortDef}
                  </span>
                </button>
              ))}
            </div>
          )}

          {noteHits.length > 0 && (
            <div className="mb-2">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                Minhas Anotações
              </div>
              {noteHits.map((n) => (
                <button
                  key={n.key}
                  type="button"
                  onClick={() =>
                    choose({
                      kind: 'passage',
                      bookId: n.bookId,
                      chapter: n.chapter,
                      verse: n.verse,
                    })
                  }
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-stone-200/70 dark:hover:bg-stone-800/70"
                >
                  <StickyNote className="h-3.5 w-3.5 shrink-0 text-sky-700 dark:text-sky-400" />
                  <span className="shrink-0 font-semibold text-stone-900 dark:text-stone-100">
                    {getBookLabel(n.bookId)} {n.chapter}:{n.verse}
                  </span>
                  <span className="truncate text-stone-500 dark:text-stone-400">{n.content}</span>
                </button>
              ))}
            </div>
          )}

          {scheduleHits.length > 0 && (
            <div className="mb-2">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                Agenda
              </div>
              {scheduleHits.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => choose({ kind: 'schedule' })}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-stone-200/70 dark:hover:bg-stone-800/70"
                >
                  <CalendarDays className="h-3.5 w-3.5 shrink-0 text-stone-500" />
                  <span className="truncate font-medium text-stone-900 dark:text-stone-100">
                    {ev.title}
                  </span>
                  <span className="ml-auto shrink-0 font-mono text-[10px] text-stone-500">
                    {formatIsoDatePtBr(ev.dateIso)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {spurgeonHits.length > 0 && (
            <div>
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                Spurgeon · Manhã e Noite
              </div>
              {spurgeonHits.map((sp) => (
                <button
                  key={`${sp.pr ?? 'M'}-${sp.dk}`}
                  type="button"
                  onClick={() => choose({ kind: 'spurgeon', dk: sp.dk, period: sp.pr ?? 'M' })}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-stone-200/70 dark:hover:bg-stone-800/70"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
                  <span className="shrink-0 font-semibold text-amber-900 dark:text-amber-300">
                    {sp.dl} · {sp.pr === 'E' ? 'Noite' : 'Manhã'}
                  </span>
                  <span className="truncate text-stone-700 dark:text-stone-300">{sp.t}</span>
                </button>
              ))}
            </div>
          )}

          {!hasAnyHit && (
            <div className="py-10 text-center text-xs text-stone-500 dark:text-stone-400">
              Nenhum resultado para “{query}”. Experimente <strong>Jo 3:16</strong>,{' '}
              <strong>G26</strong> ou <strong>graça</strong>.
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-stone-200 bg-[#F4F0E8] px-4 py-2 text-[10px] text-stone-500 dark:border-stone-800 dark:bg-[#131416] dark:text-stone-400">
          <span>Atalho global dentro do Emet PC: Ctrl+K</span>
          <span>ESC fecha</span>
        </div>
      </div>
    </div>
  );
}
