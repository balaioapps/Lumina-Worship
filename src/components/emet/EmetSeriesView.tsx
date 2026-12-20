import { useMemo, useState } from 'react';
import {
  FileText,
  Layers,
  Plus,
  Presentation,
  Trash2,
} from 'lucide-react';
import {
  SERIES_COLOR_META,
  SERMON_STATUS_META,
  createEmetId,
  formatIsoDatePtBr,
  type EmetPcSeries,
  type EmetPcSermon,
  type EmetSeriesColor,
} from '../../lib/emetStudioStore';

interface EmetSeriesViewProps {
  seriesList: EmetPcSeries[];
  sermons: EmetPcSermon[];
  onSaveSeries: (series: EmetPcSeries) => void;
  onDeleteSeries: (id: string) => void;
  onCreateSermonInSeries: (seriesId: string) => void;
  onOpenSermon: (sermonId: string) => void;
  onOpenPulpit: (sermon: EmetPcSermon) => void;
}

const COLOR_KEYS: EmetSeriesColor[] = ['amber', 'sky', 'emerald', 'indigo', 'rose', 'stone'];

export function EmetSeriesView({
  seriesList,
  sermons,
  onSaveSeries,
  onDeleteSeries,
  onCreateSermonInSeries,
  onOpenSermon,
  onOpenPulpit,
}: EmetSeriesViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(seriesList[0]?.id ?? null);
  const [editing, setEditing] = useState<boolean>(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<EmetSeriesColor>('amber');
  const [targetCount, setTargetCount] = useState(4);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const selected = useMemo(
    () => seriesList.find((s) => s.id === selectedId) ?? seriesList[0] ?? null,
    [seriesList, selectedId]
  );

  const startNew = () => {
    setSelectedId(null);
    setTitle('');
    setDescription('');
    setColor('amber');
    setTargetCount(4);
    setEditing(true);
  };

  const startEdit = (sr: EmetPcSeries) => {
    setSelectedId(sr.id);
    setTitle(sr.title);
    setDescription(sr.description);
    setColor(sr.color);
    setTargetCount(sr.targetCount);
    setEditing(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const now = Date.now();
    const existing = selectedId ? seriesList.find((s) => s.id === selectedId) : null;
    const saved: EmetPcSeries = {
      id: existing?.id ?? createEmetId('series'),
      title: cleanTitle,
      description: description.trim(),
      color,
      targetCount: Math.max(1, Math.min(52, Number(targetCount) || 4)),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    onSaveSeries(saved);
    setSelectedId(saved.id);
    setEditing(false);
  };

  const sermonsInSelected = useMemo(() => {
    if (!selected) return [];
    return sermons
      .filter((s) => s.seriesId === selected.id)
      .sort((a, b) => (a.dateIso ?? '').localeCompare(b.dateIso ?? ''));
  }, [sermons, selected]);

  const preachedCount = sermonsInSelected.filter((s) => s.status === 'preached').length;
  const readyCount = sermonsInSelected.filter((s) => s.status === 'ready').length;

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      {/* Left Series List */}
      <aside className="flex w-72 shrink-0 flex-col border-r border-stone-200 bg-[#F4F0E8] dark:border-stone-800 dark:bg-[#151618]">
        <div className="flex items-center justify-between border-b border-stone-200 p-3 dark:border-stone-800">
          <h2 className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
            Séries de Pregação
          </h2>
          <button
            type="button"
            onClick={startNew}
            className="flex h-7 items-center gap-1 rounded-lg bg-amber-700 px-2.5 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
          >
            <Plus className="h-3.5 w-3.5" />
            Nova
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {seriesList.length === 0 ? (
            <div className="px-3 py-10 text-center text-xs text-stone-500 dark:text-stone-400">
              Nenhuma série criada ainda. Organize suas mensagens por tema ou livro bíblico.
            </div>
          ) : (
            <div className="space-y-1.5">
              {seriesList.map((sr) => {
                const active = !editing && selected?.id === sr.id;
                const count = sermons.filter((s) => s.seriesId === sr.id).length;
                const done = sermons.filter(
                  (s) => s.seriesId === sr.id && s.status === 'preached'
                ).length;
                const pct = Math.min(100, Math.round((done / Math.max(1, sr.targetCount)) * 100));
                const meta = SERIES_COLOR_META[sr.color];
                return (
                  <button
                    key={sr.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(sr.id);
                      setEditing(false);
                    }}
                    className={`block w-full rounded-xl border px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'border-amber-600/40 bg-white shadow-sm dark:border-amber-400/35 dark:bg-[#222428]'
                        : 'border-transparent hover:bg-stone-200/60 dark:hover:bg-stone-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${meta.swatchClass}`} />
                      <span className="truncate text-xs font-semibold text-stone-900 dark:text-stone-100">
                        {sr.title}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-stone-500 dark:text-stone-400">
                      <span>{count} esboço(s)</span>
                      <span className="font-mono tabular-nums">
                        {done}/{sr.targetCount}
                      </span>
                    </div>
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                      <div className={`h-full ${meta.barClass}`} style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* Right Series Detail / Editor */}
      <div className="min-w-0 flex-1 overflow-y-auto bg-[#FAF8F4] px-6 py-8 md:px-10 dark:bg-[#111214]">
        <div className="mx-auto max-w-3xl">
          {editing ? (
            <form
              onSubmit={handleSubmit}
              className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-[#17181B]"
            >
              <h3 className="font-serif text-xl font-semibold text-stone-900 dark:text-stone-100">
                {selectedId ? 'Editar Série' : 'Nova Série de Pregação'}
              </h3>
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Nome da série
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: O Sermão do Monte"
                  className="mt-1 h-9 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Descrição / objetivo pastoral
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Resumo da visão bíblica e aplicação desta série..."
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white p-3 text-xs leading-relaxed text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    Cor de identificação
                  </label>
                  <div className="mt-2 flex items-center gap-2">
                    {COLOR_KEYS.map((ck) => (
                      <button
                        key={ck}
                        type="button"
                        onClick={() => setColor(ck)}
                        title={SERIES_COLOR_META[ck].label}
                        className={`h-7 w-7 rounded-full transition-transform ${SERIES_COLOR_META[ck].swatchClass} ${
                          color === ck
                            ? 'scale-110 ring-2 ring-stone-900 ring-offset-2 dark:ring-stone-100 dark:ring-offset-[#17181B]'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    Quantidade prevista de mensagens
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={52}
                    value={targetCount}
                    onChange={(e) => setTargetCount(Number(e.target.value) || 4)}
                    className="mt-1 h-9 w-28 rounded-lg border border-stone-300 bg-white px-3 font-mono text-sm text-stone-900 tabular-nums focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-stone-200 pt-4 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-lg border border-stone-300 px-3.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
                >
                  Salvar série
                </button>
              </div>
            </form>
          ) : !selected ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-700/10 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
                <Layers className="h-6 w-6" />
              </div>
              <h2 className="mt-4 font-serif text-xl font-semibold text-stone-900 dark:text-stone-100">
                Séries de Pregação
              </h2>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                Agrupe suas pregações por livro bíblico ou tema, acompanhe o progresso e inicie novos esboços diretamente dentro da série.
              </p>
              <button
                type="button"
                onClick={startNew}
                className="mt-5 flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
              >
                <Plus className="h-4 w-4" />
                Criar primeira série
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <header
                className={`rounded-2xl border bg-white p-6 dark:bg-[#17181B] ${SERIES_COLOR_META[selected.color].borderClass}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-3 w-3 rounded-full ${SERIES_COLOR_META[selected.color].swatchClass}`}
                      />
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                        Série · {sermonsInSelected.length} esboço(s)
                      </span>
                    </div>
                    <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                      {selected.title}
                    </h1>
                    {selected.description && (
                      <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                        {selected.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEdit(selected)}
                      className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-300"
                    >
                      Editar
                    </button>
                    {confirmDeleteId === selected.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteSeries(selected.id);
                            setConfirmDeleteId(null);
                            setSelectedId(null);
                          }}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs text-stone-600 dark:border-stone-700 dark:text-stone-300"
                        >
                          Não
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(selected.id)}
                        title="Excluir série"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Strip */}
                <div className="mt-5 grid grid-cols-3 gap-3 border-t border-stone-200 pt-4 text-center dark:border-stone-800">
                  <div>
                    <div className="font-mono text-lg font-bold text-stone-900 tabular-nums dark:text-stone-100">
                      {preachedCount}/{selected.targetCount}
                    </div>
                    <div className="text-[10px] text-stone-500 dark:text-stone-400">Pregadas</div>
                  </div>
                  <div>
                    <div className="font-mono text-lg font-bold text-amber-800 tabular-nums dark:text-amber-400">
                      {readyCount}
                    </div>
                    <div className="text-[10px] text-stone-500 dark:text-stone-400">Prontas</div>
                  </div>
                  <div>
                    <div className="font-mono text-lg font-bold text-stone-700 tabular-nums dark:text-stone-300">
                      {sermonsInSelected.length - preachedCount - readyCount}
                    </div>
                    <div className="text-[10px] text-stone-500 dark:text-stone-400">Rascunhos</div>
                  </div>
                </div>
              </header>

              {/* Sermons in Series */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                    Mensagens da série
                  </h2>
                  <button
                    type="button"
                    onClick={() => onCreateSermonInSeries(selected.id)}
                    className="flex h-8 items-center gap-1.5 rounded-lg bg-amber-700 px-3 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Novo esboço nesta série
                  </button>
                </div>

                {sermonsInSelected.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-stone-300 bg-white/60 p-8 text-center text-xs text-stone-500 dark:border-stone-700 dark:bg-[#151618] dark:text-stone-400">
                    Nenhum esboço vinculado a esta série ainda.
                  </div>
                ) : (
                  sermonsInSelected.map((s) => {
                    const statusMeta = SERMON_STATUS_META[s.status];
                    return (
                      <div
                        key={s.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 dark:border-stone-800 dark:bg-[#17181B]"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenSermon(s.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-2">
                            <span className={`h-2 w-2 rounded-full ${statusMeta.dotClass}`} />
                            <span className="truncate font-serif text-base font-semibold text-stone-900 dark:text-stone-100">
                              {s.title || 'Sem título'}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                            {s.baseScripture || `${s.blocks.length} blocos`}
                            {s.dateIso ? ` · ${formatIsoDatePtBr(s.dateIso)}` : ''}
                            {` · ${statusMeta.label}`}
                          </div>
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenSermon(s.id)}
                            className="flex h-8 items-center gap-1 rounded-lg border border-stone-300 px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenPulpit(s)}
                            className="flex h-8 items-center gap-1 rounded-lg bg-amber-700/12 px-2.5 text-xs font-semibold text-amber-900 hover:bg-amber-700/20 dark:bg-amber-400/15 dark:text-amber-300"
                          >
                            <Presentation className="h-3.5 w-3.5" />
                            Púlpito
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
