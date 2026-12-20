import { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileText,
  Plus,
  Presentation,
  Trash2,
} from 'lucide-react';
import {
  SCHEDULE_KIND_META,
  SCHEDULE_STATUS_META,
  createEmetId,
  formatIsoDatePtBr,
  type EmetPcScheduleEvent,
  type EmetPcSeries,
  type EmetPcSermon,
  type EmetScheduleKind,
  type EmetScheduleStatus,
} from '../../lib/emetStudioStore';

interface EmetScheduleViewProps {
  events: EmetPcScheduleEvent[];
  sermons: EmetPcSermon[];
  seriesList: EmetPcSeries[];
  onSaveEvent: (event: EmetPcScheduleEvent) => void;
  onDeleteEvent: (id: string) => void;
  onOpenSermon: (sermonId: string) => void;
  onOpenPulpit: (sermon: EmetPcSermon) => void;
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
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function EmetScheduleView({
  events,
  sermons,
  seriesList,
  onSaveEvent,
  onDeleteEvent,
  onOpenSermon,
  onOpenPulpit,
}: EmetScheduleViewProps) {
  const today = new Date();
  const [viewMode, setViewMode] = useState<'list' | 'month'>('list');
  const [cursorYear, setCursorYear] = useState(today.getFullYear());
  const [cursorMonth, setCursorMonth] = useState(today.getMonth());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [dateIso, setDateIso] = useState(today.toISOString().slice(0, 10));
  const [timeLabel, setTimeLabel] = useState('19:00');
  const [kind, setKind] = useState<EmetScheduleKind>('sunday');
  const [location, setLocation] = useState('');
  const [sermonId, setSermonId] = useState('');
  const [seriesId, setSeriesId] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<EmetScheduleStatus>('planned');

  const openNewForm = (prefillDate?: string) => {
    setEditingId(null);
    setTitle('');
    setDateIso(prefillDate ?? new Date().toISOString().slice(0, 10));
    setTimeLabel('19:00');
    setKind('sunday');
    setLocation('');
    setSermonId('');
    setSeriesId('');
    setNotes('');
    setStatus('planned');
    setShowForm(true);
  };

  const openEditForm = (ev: EmetPcScheduleEvent) => {
    setEditingId(ev.id);
    setTitle(ev.title);
    setDateIso(ev.dateIso);
    setTimeLabel(ev.timeLabel);
    setKind(ev.kind);
    setLocation(ev.location);
    setSermonId(ev.sermonId ?? '');
    setSeriesId(ev.seriesId ?? '');
    setNotes(ev.notes);
    setStatus(ev.status);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || !dateIso) return;
    const existing = editingId ? events.find((ev) => ev.id === editingId) : null;
    onSaveEvent({
      id: existing?.id ?? createEmetId('sched'),
      title: cleanTitle,
      dateIso,
      timeLabel: timeLabel.trim() || '19:00',
      kind,
      location: location.trim(),
      sermonId: sermonId || null,
      seriesId: seriesId || null,
      notes: notes.trim(),
      status,
      createdAt: existing?.createdAt ?? Date.now(),
    });
    setShowForm(false);
    setEditingId(null);
  };

  const sortedEvents = useMemo(
    () =>
      [...events].sort((a, b) =>
        `${a.dateIso} ${a.timeLabel}`.localeCompare(`${b.dateIso} ${b.timeLabel}`)
      ),
    [events]
  );

  const monthCells = useMemo(() => {
    const first = new Date(cursorYear, cursorMonth, 1);
    const startWeekday = first.getDay();
    const daysInMonth = new Date(cursorYear, cursorMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ day: null, iso: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${cursorYear}-${String(cursorMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [cursorYear, cursorMonth]);

  const stepMonth = (delta: number) => {
    const next = new Date(cursorYear, cursorMonth + delta, 1);
    setCursorYear(next.getFullYear());
    setCursorMonth(next.getMonth());
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-[#FAF8F4] px-6 py-8 md:px-10 dark:bg-[#111214]">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
              Agenda de Pregação
            </h1>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              Organize cultos, estudos e datas, vinculando diretamente cada esboço e série.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg bg-stone-200/75 p-0.5 text-xs font-medium dark:bg-stone-800/80">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`rounded-md px-3 py-1 transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white font-semibold text-stone-900 shadow-sm dark:bg-[#25272B] dark:text-stone-100'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                Lista
              </button>
              <button
                type="button"
                onClick={() => setViewMode('month')}
                className={`rounded-md px-3 py-1 transition-colors ${
                  viewMode === 'month'
                    ? 'bg-white font-semibold text-stone-900 shadow-sm dark:bg-[#25272B] dark:text-stone-100'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                Mês
              </button>
            </div>

            <button
              type="button"
              onClick={() => openNewForm()}
              className="flex h-8 items-center gap-1.5 rounded-lg bg-amber-700 px-3 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Agendar
            </button>
          </div>
        </div>

        {/* Add/Edit Event Form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-2xl border border-amber-600/35 bg-white p-5 shadow-sm dark:border-amber-400/30 dark:bg-[#17181B]"
          >
            <h3 className="font-serif text-lg font-semibold text-stone-900 dark:text-stone-100">
              {editingId ? 'Editar compromisso' : 'Novo compromisso na agenda'}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                  Título
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: Culto de Celebração — A Esperança Viva"
                  className="mt-1 h-8 w-full rounded-lg border border-stone-300 bg-white px-2.5 text-xs text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                  Tipo
                </label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as EmetScheduleKind)}
                  className="mt-1 h-8 w-full rounded-lg border border-stone-300 bg-white px-2 text-xs text-stone-900 dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                >
                  {(Object.keys(SCHEDULE_KIND_META) as EmetScheduleKind[]).map((k) => (
                    <option key={k} value={k}>
                      {SCHEDULE_KIND_META[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                  Data
                </label>
                <input
                  type="date"
                  required
                  value={dateIso}
                  onChange={(e) => setDateIso(e.target.value)}
                  className="mt-1 h-8 w-full rounded-lg border border-stone-300 bg-white px-2 text-xs text-stone-900 dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                  Horário
                </label>
                <input
                  type="time"
                  value={timeLabel}
                  onChange={(e) => setTimeLabel(e.target.value)}
                  className="mt-1 h-8 w-full rounded-lg border border-stone-300 bg-white px-2 text-xs text-stone-900 dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as EmetScheduleStatus)}
                  className="mt-1 h-8 w-full rounded-lg border border-stone-300 bg-white px-2 text-xs text-stone-900 dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                >
                  <option value="planned">Planejado</option>
                  <option value="ready">Pronto</option>
                  <option value="done">Concluído</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                  Esboço vinculado
                </label>
                <select
                  value={sermonId}
                  onChange={(e) => setSermonId(e.target.value)}
                  className="mt-1 h-8 w-full rounded-lg border border-stone-300 bg-white px-2 text-xs text-stone-900 dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                >
                  <option value="">Nenhum</option>
                  {sermons.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title || 'Sem título'}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                  Série
                </label>
                <select
                  value={seriesId}
                  onChange={(e) => setSeriesId(e.target.value)}
                  className="mt-1 h-8 w-full rounded-lg border border-stone-300 bg-white px-2 text-xs text-stone-900 dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                >
                  <option value="">Nenhuma</option>
                  {seriesList.map((sr) => (
                    <option key={sr.id} value={sr.id}>
                      {sr.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                  Local / Igreja
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Opcional"
                  className="mt-1 h-8 w-full rounded-lg border border-stone-300 bg-white px-2.5 text-xs text-stone-900 dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                />
              </div>
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                Observações
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: Ceia, batismo, avisos especiais..."
                className="mt-1 h-8 w-full rounded-lg border border-stone-300 bg-white px-2.5 text-xs text-stone-900 dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 dark:border-stone-700 dark:text-stone-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950"
              >
                Salvar compromisso
              </button>
            </div>
          </form>
        )}

        {/* List View */}
        {viewMode === 'list' ? (
          sortedEvents.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white/60 py-16 text-center dark:border-stone-700 dark:bg-[#151618]">
              <CalendarDays className="h-8 w-8 text-amber-700/60 dark:text-amber-400/60" />
              <p className="mt-3 text-sm font-semibold text-stone-800 dark:text-stone-200">
                Sua agenda está vazia
              </p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Adicione seus próximos cultos e vincule os esboços preparados no Emet PC.
              </p>
              <button
                type="button"
                onClick={() => openNewForm()}
                className="mt-4 rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950"
              >
                + Agendar primeiro compromisso
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {sortedEvents.map((ev) => {
                const linkedSermon = ev.sermonId ? sermons.find((s) => s.id === ev.sermonId) : null;
                const linkedSeries = ev.seriesId
                  ? seriesList.find((sr) => sr.id === ev.seriesId)
                  : null;
                const statusMeta = SCHEDULE_STATUS_META[ev.status];
                return (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3.5 dark:border-stone-800 dark:bg-[#17181B]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="font-mono font-semibold text-amber-800 tabular-nums dark:text-amber-400">
                          {formatIsoDatePtBr(ev.dateIso)} · {ev.timeLabel}
                        </span>
                        <span className="text-stone-400">·</span>
                        <span className="text-stone-500 dark:text-stone-400">
                          {SCHEDULE_KIND_META[ev.kind]}
                        </span>
                        <span className={`font-semibold ${statusMeta.textClass}`}>
                          {statusMeta.label}
                        </span>
                      </div>
                      <h3 className="mt-0.5 font-serif text-base font-semibold text-stone-900 dark:text-stone-100">
                        {ev.title}
                      </h3>
                      <div className="mt-0.5 flex flex-wrap gap-2 text-xs text-stone-500 dark:text-stone-400">
                        {linkedSeries && <span>Série: {linkedSeries.title}</span>}
                        {linkedSermon && <span>Esboço: {linkedSermon.title}</span>}
                        {ev.location && <span>{ev.location}</span>}
                      </div>
                      {ev.notes && (
                        <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
                          {ev.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {linkedSermon && (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenSermon(linkedSermon.id)}
                            className="flex h-8 items-center gap-1 rounded-lg border border-stone-300 px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            Esboço
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenPulpit(linkedSermon)}
                            className="flex h-8 items-center gap-1 rounded-lg bg-amber-700/12 px-2.5 text-xs font-semibold text-amber-900 hover:bg-amber-700/20 dark:bg-amber-400/15 dark:text-amber-300"
                          >
                            <Presentation className="h-3.5 w-3.5" />
                            Púlpito
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditForm(ev)}
                        className="h-8 rounded-lg border border-stone-300 px-2.5 text-xs text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEvent(ev.id)}
                        title="Excluir"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          /* Month Grid View */
          <div className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-[#17181B]">
            <div className="mb-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h2 className="font-serif text-lg font-semibold text-stone-900 dark:text-stone-100">
                {MONTH_NAMES[cursorMonth]} {cursorYear}
              </h2>
              <button
                type="button"
                onClick={() => stepMonth(1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wider text-stone-500">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {monthCells.map((cell, idx) => {
                if (!cell.day || !cell.iso) {
                  return <div key={`empty-${idx}`} className="min-h-[82px]" />;
                }
                const dayEvents = sortedEvents.filter((e) => e.dateIso === cell.iso);
                const isToday = cell.iso === new Date().toISOString().slice(0, 10);
                return (
                  <div
                    key={cell.iso}
                    onClick={() => openNewForm(cell.iso!)}
                    className={`min-h-[82px] cursor-pointer rounded-lg border p-1.5 transition-colors hover:border-amber-600/50 ${
                      isToday
                        ? 'border-amber-600/60 bg-amber-50/70 dark:border-amber-400/50 dark:bg-amber-400/[0.08]'
                        : 'border-stone-200/80 bg-[#FAF8F4]/70 dark:border-stone-800 dark:bg-[#131416]'
                    }`}
                  >
                    <div className="font-mono text-[10px] font-semibold text-stone-600 tabular-nums dark:text-stone-400">
                      {cell.day}
                    </div>
                    <div className="mt-1 space-y-0.5">
                      {dayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditForm(ev);
                          }}
                          className="block w-full truncate rounded bg-amber-700/15 px-1 py-0.5 text-left text-[10px] font-semibold text-amber-900 dark:bg-amber-400/15 dark:text-amber-300"
                        >
                          {ev.timeLabel} {ev.title}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
