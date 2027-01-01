import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarDays,
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  Pin,
  Plus,
  Presentation,
  Printer,
  Search,
  Send,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { parseBibleReference } from '../../data/bibleBooks';
import {
  EMET_TRANSLATIONS,
  loadEmetChapter,
  normalizeSearchText,
  type EmetTranslationId,
} from '../../lib/emetDataLoader';
import {
  CAMPAIGN_PRESETS,
  isCampaignSermon,
  type CampaignPreset,
} from '../../lib/emetCampaignPresets';
import { printSermonSheet, type EmetPdfStyle } from '../../lib/emetPrint';
import type { EmetOutline } from '../../types/worship';
import {
  BLOCK_KIND_META,
  SERMON_STATUS_META,
  SERMON_TEMPLATES,
  createEmetId,
  exportSermonToMarkdown,
  formatIsoDatePtBr,
  type EmetPcBlock,
  type EmetPcBlockKind,
  type EmetPcSeries,
  type EmetPcSermon,
  type EmetPcSermonStatus,
  type SermonTemplateId,
} from '../../lib/emetStudioStore';

interface EmetSermonEditorViewProps {
  sermons: EmetPcSermon[];
  seriesList: EmetPcSeries[];
  activeSermonId: string | null;
  defaultTranslation: EmetTranslationId;
  onSelectSermon: (id: string) => void;
  onCreateSermon: (templateId: SermonTemplateId) => void;
  onCreateCampaign?: (preset: CampaignPreset) => void;
  onDuplicateSermon?: (sermon: EmetPcSermon) => void;
  onUpdateSermon: (sermon: EmetPcSermon) => void;
  onDeleteSermon: (id: string) => void;
  onOpenPulpit: (sermon: EmetPcSermon) => void;
  onOpenBaseScripture: (refText: string) => void;
  onSendToLumina: (
    sermon: EmetPcSermon,
    options: { addToService: boolean; openInLumina: boolean }
  ) => void;
  luminaOutlines?: EmetOutline[];
  onImportLuminaOutline?: (outline: EmetOutline) => void;
  pinnedOutlineIds?: string[];
  onTogglePinSermon?: (id: string) => void;
  lastPdfStyle?: EmetPdfStyle;
  onChangePdfStyle?: (style: EmetPdfStyle) => void;
}

export function EmetSermonEditorView({
  sermons,
  seriesList,
  activeSermonId,
  onSelectSermon,
  onCreateSermon,
  onCreateCampaign,
  onDuplicateSermon,
  onUpdateSermon,
  onDeleteSermon,
  onOpenPulpit,
  onOpenBaseScripture,
  onSendToLumina,
  luminaOutlines = [],
  onImportLuminaOutline,
  pinnedOutlineIds = [],
  onTogglePinSermon,
  lastPdfStyle = 'SERMON',
  onChangePdfStyle,
}: EmetSermonEditorViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EmetPcSermonStatus>('all');
  const [seriesFilter, setSeriesFilter] = useState<string>('all');
  const [showTemplates, setShowTemplates] = useState(false);

  const [verseInput, setVerseInput] = useState('');
  const [verseLoading, setVerseLoading] = useState(false);
  const [verseError, setVerseError] = useState<string | null>(null);

  const [sendMenuOpen, setSendMenuOpen] = useState(false);
  const [printMenuOpen, setPrintMenuOpen] = useState(false);
  const [showLuminaImport, setShowLuminaImport] = useState(false);
  const [addToService, setAddToService] = useState(true);
  const [openInLumina, setOpenInLumina] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeSermon = useMemo(
    () => sermons.find((s) => s.id === activeSermonId) ?? sermons[0] ?? null,
    [sermons, activeSermonId]
  );

  const pinnedSet = useMemo(() => new Set(pinnedOutlineIds), [pinnedOutlineIds]);

  const filteredSermons = useMemo(() => {
    const q = normalizeSearchText(search);
    return [...sermons]
      .filter((s) => {
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        if (seriesFilter !== 'all' && (s.seriesId || '') !== seriesFilter) return false;
        if (!q) return true;
        return (
          normalizeSearchText(s.title).includes(q) ||
          normalizeSearchText(s.baseScripture).includes(q) ||
          normalizeSearchText(s.preacher).includes(q) ||
          normalizeSearchText(s.theme).includes(q)
        );
      })
      .sort((a, b) => {
        const aPin = pinnedSet.has(a.id) ? 1 : 0;
        const bPin = pinnedSet.has(b.id) ? 1 : 0;
        if (aPin !== bPin) return bPin - aPin;
        return b.updatedAt - a.updatedAt;
      });
  }, [sermons, search, statusFilter, seriesFilter, pinnedSet]);

  const patchSermon = (patch: Partial<EmetPcSermon>) => {
    if (!activeSermon) return;
    onUpdateSermon({ ...activeSermon, ...patch, updatedAt: Date.now() });
  };

  const patchBlock = (blockId: string, patch: Partial<EmetPcBlock>) => {
    if (!activeSermon) return;
    patchSermon({
      blocks: activeSermon.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
    });
  };

  const addBlock = (kind: EmetPcBlockKind) => {
    if (!activeSermon) return;
    const countOfPoints = activeSermon.blocks.filter((b) => b.kind === 'point').length;
    const meta = BLOCK_KIND_META[kind];
    const next: EmetPcBlock = {
      id: createEmetId('blk'),
      kind,
      label: kind === 'point' ? String(countOfPoints + 1) : meta.shortLabel,
      headline: meta.defaultHeadline,
      body: '',
    };
    patchSermon({ blocks: [...activeSermon.blocks, next] });
  };

  const moveBlock = (index: number, delta: number) => {
    if (!activeSermon) return;
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= activeSermon.blocks.length) return;
    const copy = [...activeSermon.blocks];
    const [item] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, item);
    patchSermon({ blocks: copy });
  };

  const duplicateBlock = (index: number) => {
    if (!activeSermon) return;
    const src = activeSermon.blocks[index];
    if (!src) return;
    const copy = [...activeSermon.blocks];
    copy.splice(index + 1, 0, { ...src, id: createEmetId('blk') });
    patchSermon({ blocks: copy });
  };

  const removeBlock = (blockId: string) => {
    if (!activeSermon) return;
    patchSermon({ blocks: activeSermon.blocks.filter((b) => b.id !== blockId) });
  };

  const handleInsertBibleVerse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSermon) return;
    const parsed = parseBibleReference(verseInput);
    if (!parsed) {
      setVerseError('Ex.: Jo 3:16 ou Rm 8:28-30');
      return;
    }
    setVerseError(null);
    setVerseLoading(true);
    try {
      const ch = await loadEmetChapter(activeSermon.translation, parsed.book.id, parsed.chapter);
      const startV = parsed.startVerse ?? 1;
      const endV = parsed.endVerse ?? startV;
      const slice = ch.filter((v) => v.verse >= startV && v.verse <= endV);
      if (slice.length === 0) {
        setVerseError('Versículo não encontrado.');
        return;
      }
      const refLabel = `${parsed.book.name} ${parsed.chapter}:${
        startV === endV ? startV : `${startV}-${endV}`
      }`;
      const body = slice
        .map((v) => (slice.length > 1 ? `${v.verse}. ${v.text}` : v.text))
        .join(' ');
      const newBlock: EmetPcBlock = {
        id: createEmetId('blk'),
        kind: 'scripture',
        label: activeSermon.translation,
        headline: refLabel,
        body,
        bibleRefLabel: refLabel,
      };
      patchSermon({ blocks: [...activeSermon.blocks, newBlock] });
      setVerseInput('');
    } catch {
      setVerseError('Erro ao carregar Bíblia.');
    } finally {
      setVerseLoading(false);
    }
  };

  const handleCopyMarkdown = async () => {
    if (!activeSermon) return;
    try {
      await navigator.clipboard.writeText(exportSermonToMarkdown(activeSermon));
      setCopiedMd(true);
      window.setTimeout(() => setCopiedMd(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      {/* Left Sermon Library Sidebar */}
      <aside className="flex w-72 shrink-0 flex-col border-r border-stone-200 bg-[#F4F0E8] dark:border-stone-800 dark:bg-[#151618]">
        <div className="relative border-b border-stone-200 p-3 dark:border-stone-800">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
              Meus Esboços
            </h2>
            <button
              type="button"
              onClick={() => setShowTemplates((v) => !v)}
              className="flex h-7 items-center gap-1 rounded-lg bg-amber-700 px-2.5 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Novo
            </button>
          </div>

          {showTemplates && (
            <div className="mt-2 space-y-1 rounded-xl border border-stone-300 bg-white p-2 shadow-sm dark:border-stone-700 dark:bg-[#1B1D20]">
              {SERMON_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    onCreateSermon(tpl.id);
                    setShowTemplates(false);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-amber-50 dark:hover:bg-amber-400/10"
                >
                  <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                    {tpl.label}
                  </div>
                  <div className="text-[10px] text-stone-500 dark:text-stone-400">
                    {tpl.description}
                  </div>
                </button>
              ))}
              {onCreateCampaign && (
                <>
                  <div className="my-1.5 border-t border-stone-200 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:border-stone-700 dark:text-amber-400">
                    Campanhas / Escala (v8)
                  </div>
                  {CAMPAIGN_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onCreateCampaign(preset);
                        setShowTemplates(false);
                      }}
                      className="flex w-full items-start gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-amber-50 dark:hover:bg-amber-400/10"
                    >
                      <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          {preset.title}
                        </div>
                        <div className="text-[10px] text-stone-500 dark:text-stone-400">
                          {preset.defaultDays} dias ·{' '}
                          {preset.recurrence === 'weekly' ? 'semanal' : 'diário'}
                        </div>
                      </div>
                    </button>
                  ))}
                </>
              )}
            </div>
          )}

          <div className="relative mt-2.5">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar esboço..."
              className="h-8 w-full rounded-lg border border-stone-300 bg-white pl-8 pr-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-100 dark:placeholder:text-stone-500"
            />
          </div>

          <div className="mt-2 flex gap-1.5">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | EmetPcSermonStatus)}
              aria-label="Filtrar por status"
              className="h-7 min-w-0 flex-1 rounded-md border border-stone-300 bg-white px-2 text-[11px] text-stone-800 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-200"
            >
              <option value="all">Todos status</option>
              <option value="draft">Rascunho</option>
              <option value="ready">Pronto</option>
              <option value="preached">Pregado</option>
            </select>
            {seriesList.length > 0 && (
              <select
                value={seriesFilter}
                onChange={(e) => setSeriesFilter(e.target.value)}
                aria-label="Filtrar por série"
                className="h-7 min-w-0 flex-1 rounded-md border border-stone-300 bg-white px-2 text-[11px] text-stone-800 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-200"
              >
                <option value="all">Todas séries</option>
                {seriesList.map((sr) => (
                  <option key={sr.id} value={sr.id}>
                    {sr.title}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {filteredSermons.length === 0 ? (
            <div className="px-3 py-10 text-center text-xs text-stone-500 dark:text-stone-400">
              {sermons.length === 0
                ? 'Nenhum esboço ainda. Clique em "+ Novo" para criar o primeiro.'
                : 'Nenhum esboço corresponde ao filtro.'}
            </div>
          ) : (
            <div className="space-y-1">
              {filteredSermons.map((s) => {
                const active = activeSermon?.id === s.id;
                const isPinned = pinnedSet.has(s.id);
                const statusMeta = SERMON_STATUS_META[s.status];
                return (
                  <div
                    key={s.id}
                    className={`group flex items-start gap-1 rounded-xl border px-3 py-2.5 transition-colors ${
                      active
                        ? 'border-amber-600/40 bg-white shadow-sm dark:border-amber-400/35 dark:bg-[#222428]'
                        : 'border-transparent hover:bg-stone-200/60 dark:hover:bg-stone-800/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectSermon(s.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-stone-900 dark:text-stone-100">
                          {s.title || 'Sem título'}
                        </span>
                        <span
                          title={statusMeta.label}
                          className={`h-2 w-2 shrink-0 rounded-full ${statusMeta.dotClass}`}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-stone-500 dark:text-stone-400">
                        <span className="truncate">{s.baseScripture || `${s.blocks.length} blocos`}</span>
                        <span className="shrink-0 font-mono tabular-nums">
                          {s.dateIso ? formatIsoDatePtBr(s.dateIso) : ''}
                        </span>
                      </div>
                      {s.sentToLuminaAt && (
                        <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                          <Check className="h-3 w-3" />
                          Enviado ao Lumina
                        </div>
                      )}
                    </button>
                    {onTogglePinSermon && (
                      <button
                        type="button"
                        onClick={() => onTogglePinSermon(s.id)}
                        title={isPinned ? 'Desafixar esboço' : 'Fixar esboço no topo'}
                        aria-label={isPinned ? 'Desafixar esboço' : 'Fixar esboço no topo'}
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors ${
                          isPinned
                            ? 'text-amber-700 hover:bg-amber-500/10 dark:text-amber-400'
                            : 'text-stone-400 opacity-0 hover:bg-stone-200 hover:text-stone-700 group-hover:opacity-100 dark:hover:bg-stone-700 dark:hover:text-stone-200'
                        }`}
                      >
                        <Pin className={`h-3 w-3 ${isPinned ? 'fill-current' : ''}`} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Phone / Lumina Esboço Emet Import Drawer */}
        {onImportLuminaOutline && luminaOutlines.length > 0 && (
          <div className="shrink-0 border-t border-stone-200 p-2.5 dark:border-stone-800">
            <button
              type="button"
              onClick={() => setShowLuminaImport((v) => !v)}
              className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white text-[11px] font-medium text-stone-700 hover:border-amber-600/40 hover:text-amber-900 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Importar do Lumina ({luminaOutlines.length})
            </button>
            {showLuminaImport && (
              <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-lg border border-stone-200 bg-white p-1.5 dark:border-stone-700 dark:bg-[#1B1D20]">
                {luminaOutlines.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      onImportLuminaOutline(o);
                      setShowLuminaImport(false);
                    }}
                    className="block w-full rounded px-2 py-1.5 text-left text-[11px] hover:bg-amber-50 dark:hover:bg-amber-400/10"
                  >
                    <div className="truncate font-semibold text-stone-900 dark:text-stone-100">
                      {o.title}
                    </div>
                    <div className="truncate text-[10px] text-stone-500">
                      {o.baseScripture || `${o.blocks.length} blocos`}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </aside>

      {/* Main Sermon Editor */}
      {!activeSermon ? (
        <div className="flex flex-1 flex-col items-center justify-center bg-[#FAF8F4] px-6 text-center dark:bg-[#111214]">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-700/10 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
            <FileText className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-serif text-xl font-semibold text-stone-900 dark:text-stone-100">
            Editor de Esboços Emet PC
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-stone-600 dark:text-stone-400">
            Monte suas pregações por blocos, puxe versículos das 10 traduções PT-BR, pregue no Modo Púlpito e envie o esboço pronto direto para a aba <strong>Esboço Emet</strong> do Lumina.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {SERMON_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onCreateSermon(tpl.id)}
                className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 transition-colors hover:border-amber-600 hover:bg-amber-50 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-200 dark:hover:border-amber-400"
              >
                + {tpl.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col bg-[#FAF8F4] dark:bg-[#111214]">
          {/* Editor Top Action Bar */}
          <div className="relative flex h-12 shrink-0 items-center justify-between gap-2 border-b border-stone-200 px-4 dark:border-stone-800">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-xs font-semibold text-stone-600 dark:text-stone-400">
                {activeSermon.blocks.length} blocos · {activeSermon.translation}
              </span>
              {activeSermon.sentToLuminaAt && (
                <span className="hidden items-center gap-1 text-[11px] font-medium text-emerald-700 sm:inline-flex dark:text-emerald-400">
                  <Check className="h-3 w-3" />
                  Sincronizado
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {onDuplicateSermon && (
                <button
                  type="button"
                  onClick={() => onDuplicateSermon(activeSermon)}
                  title="Duplicar esboço"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(activeSermon, null, 2)], {
                    type: 'application/json;charset=utf-8',
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  const slug = (activeSermon.title || 'esboco')
                    .toLowerCase()
                    .normalize('NFD')
                    .replace(/[\u0300-\u036f]/g, '')
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '')
                    .slice(0, 40);
                  a.download = `${slug || 'esboco'}.emet-pc.json`;
                  a.click();
                  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
                }}
                title="Exportar esboço (.emet-pc.json)"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300 dark:hover:bg-stone-800"
              >
                <Download className="h-3.5 w-3.5" />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setPrintMenuOpen((v) => !v);
                    setSendMenuOpen(false);
                  }}
                  title="Imprimir / Salvar PDF"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                </button>
                {printMenuOpen && (
                  <div className="absolute right-0 top-9 z-30 w-60 rounded-xl border border-stone-200 bg-white p-1.5 shadow-xl dark:border-stone-700 dark:bg-[#1B1D20]">
                    <button
                      type="button"
                      onClick={() => {
                        onChangePdfStyle?.('SERMON');
                        printSermonSheet(activeSermon, { includeStageNotes: true, mode: 'pulpit' });
                        setPrintMenuOpen(false);
                      }}
                      className={`block w-full rounded-lg px-3 py-2 text-left text-xs hover:bg-amber-50 dark:hover:bg-amber-400/10 ${
                        lastPdfStyle === 'SERMON' ? 'bg-amber-500/[0.08]' : ''
                      }`}
                    >
                      <div className="font-semibold text-stone-900 dark:text-stone-100">
                        Folha de púlpito (PDF)
                      </div>
                      <div className="text-[10px] text-stone-500">Fonte maior + notas privadas</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onChangePdfStyle?.('SERMON');
                        printSermonSheet(activeSermon, { includeStageNotes: false, mode: 'full' });
                        setPrintMenuOpen(false);
                      }}
                      className="block w-full rounded-lg px-3 py-2 text-left text-xs hover:bg-amber-50 dark:hover:bg-amber-400/10"
                    >
                      <div className="font-semibold text-stone-900 dark:text-stone-100">
                        Roteiro para equipe (PDF)
                      </div>
                      <div className="text-[10px] text-stone-500">Sem notas privadas</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onChangePdfStyle?.('DAILY_MESSAGE');
                        printSermonSheet(activeSermon, { includeStageNotes: false, mode: 'daily' });
                        setPrintMenuOpen(false);
                      }}
                      className={`block w-full rounded-lg px-3 py-2 text-left text-xs hover:bg-amber-50 dark:hover:bg-amber-400/10 ${
                        lastPdfStyle === 'DAILY_MESSAGE' ? 'bg-amber-500/[0.08]' : ''
                      }`}
                    >
                      <div className="font-semibold text-stone-900 dark:text-stone-100">
                        Mensagem diária (PDF)
                      </div>
                      <div className="text-[10px] text-stone-500">
                        Devocional limpo, sem notas de palco
                      </div>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleCopyMarkdown()}
                className="flex h-8 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300 dark:hover:bg-stone-800"
              >
                {copiedMd ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span className="hidden lg:inline">{copiedMd ? 'Copiado' : 'MD'}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenPulpit(activeSermon)}
                className="flex h-8 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-semibold text-stone-800 hover:border-amber-600/50 hover:text-amber-900 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-200 dark:hover:border-amber-400/50 dark:hover:text-amber-300"
              >
                <Presentation className="h-3.5 w-3.5" />
                <span>Modo Púlpito</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSendMenuOpen((v) => !v);
                  setPrintMenuOpen(false);
                }}
                className="flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Enviar ao Lumina</span>
              </button>

              {confirmDeleteId === activeSermon.id ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteSermon(activeSermon.id);
                      setConfirmDeleteId(null);
                    }}
                    className="h-8 rounded-lg bg-rose-600 px-2.5 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    Excluir
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="h-8 rounded-lg border border-stone-300 px-2 text-xs text-stone-600 dark:border-stone-700 dark:text-stone-300"
                  >
                    Não
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(activeSermon.id)}
                  title="Excluir esboço"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-rose-50 hover:text-rose-700 dark:text-stone-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Direct Send to Lumina Popover */}
            {sendMenuOpen && (
              <div className="absolute right-4 top-12 z-30 w-72 rounded-xl border border-stone-200 bg-white p-3.5 shadow-xl dark:border-stone-700 dark:bg-[#1B1D20]">
                <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                  Enviar esboço para o Lumina
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-stone-500 dark:text-stone-400">
                  Salva na aba <strong>Esboço Emet</strong> pronta para o operador projetar cada bloco.
                </p>
                <div className="mt-3 space-y-2 text-xs">
                  <label className="flex cursor-pointer items-center justify-between text-stone-700 dark:text-stone-300">
                    <span>Adicionar à ordem do culto</span>
                    <input
                      type="checkbox"
                      checked={addToService}
                      onChange={(e) => setAddToService(e.target.checked)}
                      className="h-3.5 w-3.5 accent-blue-600"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between text-stone-700 dark:text-stone-300">
                    <span>Abrir aba Esboço Emet agora</span>
                    <input
                      type="checkbox"
                      checked={openInLumina}
                      onChange={(e) => setOpenInLumina(e.target.checked)}
                      className="h-3.5 w-3.5 accent-blue-600"
                    />
                  </label>
                </div>
                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSendMenuOpen(false)}
                    className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSendToLumina(activeSermon, { addToService, openInLumina });
                      setSendMenuOpen(false);
                    }}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Confirmar envio
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Scrollable Editor Canvas */}
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 md:px-10">
            <div className="mx-auto max-w-3xl space-y-6">
              {/* Sermon Title + Metadata */}
              <div className="space-y-3">
                <input
                  type="text"
                  value={activeSermon.title}
                  onChange={(e) => patchSermon({ title: e.target.value })}
                  placeholder="Título da mensagem..."
                  className="w-full bg-transparent font-serif text-3xl font-semibold tracking-tight text-stone-900 placeholder:text-stone-400 focus:outline-none dark:text-stone-50 dark:placeholder:text-stone-600"
                />

                <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-stone-200 bg-white/80 p-3.5 sm:grid-cols-2 lg:grid-cols-3 dark:border-stone-800 dark:bg-[#17181B]">
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                      Pregador
                    </label>
                    <input
                      type="text"
                      value={activeSermon.preacher}
                      onChange={(e) => patchSermon({ preacher: e.target.value })}
                      placeholder="Nome do pregador"
                      className="mt-1 h-8 w-full rounded-lg border border-stone-300 bg-white px-2.5 text-xs text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                      Texto-base
                    </label>
                    <div className="mt-1 flex gap-1">
                      <input
                        type="text"
                        value={activeSermon.baseScripture}
                        onChange={(e) => patchSermon({ baseScripture: e.target.value })}
                        placeholder="Ex.: João 1:1-14"
                        className="h-8 min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-2.5 text-xs text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                      />
                      {activeSermon.baseScripture.trim() && (
                        <button
                          type="button"
                          onClick={() => onOpenBaseScripture(activeSermon.baseScripture)}
                          title="Estudar texto-base no Leitor"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-300 bg-white text-amber-800 hover:bg-amber-50 dark:border-stone-700 dark:bg-[#1E2024] dark:text-amber-300"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                      Série
                    </label>
                    <select
                      value={activeSermon.seriesId ?? ''}
                      onChange={(e) => patchSermon({ seriesId: e.target.value || null })}
                      className="mt-1 h-8 w-full rounded-lg border border-stone-300 bg-white px-2 text-xs text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                    >
                      <option value="">Sem série</option>
                      {seriesList.map((sr) => (
                        <option key={sr.id} value={sr.id}>
                          {sr.title}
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
                      value={activeSermon.dateIso ?? ''}
                      onChange={(e) => patchSermon({ dateIso: e.target.value })}
                      className="mt-1 h-8 w-full rounded-lg border border-stone-300 bg-white px-2 text-xs text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                        Duração (min)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={180}
                        value={activeSermon.durationMin}
                        onChange={(e) =>
                          patchSermon({ durationMin: Math.max(5, Number(e.target.value) || 35) })
                        }
                        className="mt-1 h-8 w-full rounded-lg border border-stone-300 bg-white px-2 font-mono text-xs text-stone-900 tabular-nums focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                        Tradução
                      </label>
                      <select
                        value={activeSermon.translation}
                        onChange={(e) =>
                          patchSermon({ translation: e.target.value as EmetTranslationId })
                        }
                        className="mt-1 h-8 w-full rounded-lg border border-stone-300 bg-white px-1.5 text-xs text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                      >
                        {EMET_TRANSLATIONS.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.shortLabel}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                      Status
                    </label>
                    <select
                      value={activeSermon.status}
                      onChange={(e) =>
                        patchSermon({ status: e.target.value as EmetPcSermonStatus })
                      }
                      className="mt-1 h-8 w-full rounded-lg border border-stone-300 bg-white px-2 text-xs text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-100"
                    >
                      <option value="draft">Rascunho</option>
                      <option value="ready">Pronto para pregar</option>
                      <option value="preached">Já pregado</option>
                    </select>
                  </div>
                  <div className="flex items-end sm:col-span-2 lg:col-span-3">
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-700 dark:text-stone-300">
                      <input
                        type="checkbox"
                        checked={isCampaignSermon(activeSermon)}
                        onChange={(e) => patchSermon({ isCampaignRosterMode: e.target.checked })}
                        className="h-3.5 w-3.5 accent-amber-700 dark:accent-amber-500"
                      />
                      <span className="font-medium">
                        Modo Campanha / Escala (exibir dia, data e ministrante em cada bloco)
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Blocks List */}
              <div className="space-y-3">
                {activeSermon.blocks.map((blk, idx) => {
                  const meta = BLOCK_KIND_META[blk.kind];
                  return (
                    <div
                      key={blk.id}
                      className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-[#17181B]"
                    >
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <select
                            value={blk.kind}
                            onChange={(e) =>
                              patchBlock(blk.id, { kind: e.target.value as EmetPcBlockKind })
                            }
                            aria-label="Tipo de bloco"
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold focus:outline-none ${meta.badgeClass}`}
                          >
                            {(Object.keys(BLOCK_KIND_META) as EmetPcBlockKind[]).map((k) => (
                              <option key={k} value={k}>
                                {BLOCK_KIND_META[k].label}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={blk.label}
                            onChange={(e) => patchBlock(blk.id, { label: e.target.value })}
                            placeholder="Rótulo"
                            className="h-6 w-24 rounded-md border border-stone-200 bg-stone-50 px-2 text-[11px] font-medium text-stone-700 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-300"
                          />
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveBlock(idx, -1)}
                            disabled={idx === 0}
                            title="Mover para cima"
                            className="flex h-6 w-6 items-center justify-center rounded text-stone-500 hover:bg-stone-100 disabled:opacity-30 dark:hover:bg-stone-800"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveBlock(idx, 1)}
                            disabled={idx === activeSermon.blocks.length - 1}
                            title="Mover para baixo"
                            className="flex h-6 w-6 items-center justify-center rounded text-stone-500 hover:bg-stone-100 disabled:opacity-30 dark:hover:bg-stone-800"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateBlock(idx)}
                            title="Duplicar bloco"
                            className="flex h-6 w-6 items-center justify-center rounded text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeBlock(blk.id)}
                            title="Remover bloco"
                            className="flex h-6 w-6 items-center justify-center rounded text-stone-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {(isCampaignSermon(activeSermon) ||
                        blk.dayLabel ||
                        blk.scheduledDateLabel ||
                        blk.ministerName) &&
                        blk.kind !== 'cover' && (
                          <div className="mb-2.5 grid grid-cols-1 gap-2 rounded-lg border border-amber-600/20 bg-amber-500/[0.04] p-2 sm:grid-cols-3 dark:border-amber-400/20 dark:bg-amber-400/[0.04]">
                            <input
                              type="text"
                              value={blk.dayLabel ?? ''}
                              onChange={(e) =>
                                patchBlock(blk.id, {
                                  dayLabel: e.target.value,
                                  label: e.target.value || blk.label,
                                })
                              }
                              placeholder="Dia / Etapa (ex.: 1ª Sexta-feira)"
                              className="h-7 rounded-md border border-stone-200 bg-white px-2 text-[11px] text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-100"
                            />
                            <input
                              type="text"
                              value={blk.scheduledDateLabel ?? ''}
                              onChange={(e) =>
                                patchBlock(blk.id, { scheduledDateLabel: e.target.value })
                              }
                              placeholder="Data (ex.: 14/02)"
                              className="h-7 rounded-md border border-stone-200 bg-white px-2 text-[11px] text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-100"
                            />
                            <input
                              type="text"
                              value={blk.ministerName ?? ''}
                              onChange={(e) => patchBlock(blk.id, { ministerName: e.target.value })}
                              placeholder="Ministrante"
                              className="h-7 rounded-md border border-stone-200 bg-white px-2 text-[11px] text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-100"
                            />
                          </div>
                        )}

                      <input
                        type="text"
                        value={blk.headline}
                        onChange={(e) => patchBlock(blk.id, { headline: e.target.value })}
                        placeholder="Título do bloco..."
                        className="w-full rounded-lg border border-transparent bg-stone-50/70 px-2.5 py-1.5 font-serif text-base font-semibold text-stone-900 focus:border-amber-600/50 focus:bg-white focus:outline-none dark:bg-[#1E2024] dark:text-stone-100 dark:focus:bg-[#222428]"
                      />

                      <textarea
                        value={blk.body}
                        onChange={(e) => patchBlock(blk.id, { body: e.target.value })}
                        rows={blk.kind === 'cover' ? 2 : 3}
                        placeholder={
                          blk.kind === 'scripture'
                            ? 'Texto bíblico...'
                            : blk.kind === 'quote'
                              ? 'Citação ou ilustração...'
                              : 'Desenvolvimento deste ponto...'
                        }
                        className="mt-2 w-full resize-y rounded-lg border border-stone-200 bg-white px-2.5 py-2 text-sm leading-relaxed text-stone-800 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-200 dark:placeholder:text-stone-500"
                      />

                      <input
                        type="text"
                        value={blk.stageNotes ?? ''}
                        onChange={(e) => patchBlock(blk.id, { stageNotes: e.target.value })}
                        placeholder="Nota privada de púlpito (não aparece no telão do Lumina)"
                        className="mt-2 h-7 w-full rounded-md border border-dashed border-amber-600/35 bg-amber-500/[0.04] px-2.5 text-[11px] text-amber-950 placeholder:text-amber-800/50 focus:border-amber-600 focus:outline-none dark:border-amber-400/25 dark:bg-amber-400/[0.04] dark:text-amber-100 dark:placeholder:text-amber-300/40"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Add Block + Quick Bible Verse Insert */}
              <div className="rounded-xl border border-dashed border-stone-300 bg-white/60 p-4 dark:border-stone-700 dark:bg-[#151618]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Adicionar bloco:
                  </span>
                  {(Object.keys(BLOCK_KIND_META) as EmetPcBlockKind[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => addBlock(k)}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-medium text-stone-800 transition-colors hover:border-amber-600 hover:text-amber-900 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-200 dark:hover:border-amber-400 dark:hover:text-amber-300"
                    >
                      <Plus className="h-3 w-3" />
                      {BLOCK_KIND_META[k].label}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => void handleInsertBibleVerse(e)}
                  className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-200 pt-3 dark:border-stone-800"
                >
                  <BookOpen className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
                  <input
                    type="text"
                    value={verseInput}
                    onChange={(e) => {
                      setVerseInput(e.target.value);
                      if (verseError) setVerseError(null);
                    }}
                    placeholder={`Inserir texto bíblico direto (${activeSermon.translation}), ex.: Rm 8:28-30`}
                    className="h-8 min-w-[220px] flex-1 rounded-lg border border-stone-300 bg-white px-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-100"
                  />
                  <button
                    type="submit"
                    disabled={verseLoading || !verseInput.trim()}
                    className="flex h-8 items-center gap-1.5 rounded-lg bg-amber-700 px-3 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-45 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
                  >
                    {verseLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    Inserir versículo
                  </button>
                  {verseError && (
                    <span className="text-[11px] text-rose-700 dark:text-rose-400">{verseError}</span>
                  )}
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
