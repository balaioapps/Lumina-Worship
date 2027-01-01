import { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Download,
  Highlighter,
  MonitorPlay,
  Plus,
  RotateCcw,
  Search,
  StickyNote,
  Trash2,
  Upload,
} from 'lucide-react';
import { getBookLabel, normalizeSearchText, type EmetTranslationId } from '../../lib/emetDataLoader';
import {
  HIGHLIGHT_COLOR_META,
  parseEmetBackupJson,
  serializeEmetBackup,
  type EmetBackupPayload,
  type EmetHighlightColor,
  type EmetPcStudioState,
} from '../../lib/emetStudioStore';

export interface EmetSelectiveResetSelection {
  notes: boolean;
  highlights: boolean;
  bookmarks: boolean;
  readDevotionals: boolean;
  recentSearches: boolean;
  sermons: boolean;
  series: boolean;
  schedule: boolean;
}

const EMPTY_RESET_SELECTION: EmetSelectiveResetSelection = {
  notes: false,
  highlights: false,
  bookmarks: false,
  readDevotionals: false,
  recentSearches: false,
  sermons: false,
  series: false,
  schedule: false,
};

interface EmetNotebookViewProps {
  studio: EmetPcStudioState;
  recentSearchesCount?: number;
  onOpenPassage: (bookId: number, chapter: number, verse: number) => void;
  onRemoveHighlight: (key: string) => void;
  onSaveNote: (
    bookId: number,
    chapter: number,
    verse: number,
    content: string,
    textSnippet: string,
    translation: EmetTranslationId
  ) => void;
  onDeleteNote: (key: string) => void;
  onRemoveBookmark: (key: string) => void;
  onProjectVerse: (
    bookId: number,
    chapter: number,
    verse: number,
    text: string,
    translation: EmetTranslationId
  ) => void;
  onAddVerseToSermon: (
    bookId: number,
    chapter: number,
    verse: number,
    text: string,
    translation: EmetTranslationId
  ) => void;
  onRestoreBackup: (payload: EmetBackupPayload, mode: 'merge' | 'replace') => void;
  onSelectiveReset?: (selection: EmetSelectiveResetSelection) => void;
}

type NotebookTab = 'notes' | 'highlights' | 'bookmarks' | 'backup';

export function EmetNotebookView({
  studio,
  recentSearchesCount = 0,
  onOpenPassage,
  onRemoveHighlight,
  onSaveNote,
  onDeleteNote,
  onRemoveBookmark,
  onProjectVerse,
  onAddVerseToSermon,
  onRestoreBackup,
  onSelectiveReset,
}: EmetNotebookViewProps) {
  const [tab, setTab] = useState<NotebookTab>('notes');
  const [search, setSearch] = useState('');
  const [colorFilter, setColorFilter] = useState<'all' | EmetHighlightColor>('all');
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [draftNoteText, setDraftNoteText] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingBackup, setPendingBackup] = useState<EmetBackupPayload | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [resetSelection, setResetSelection] =
    useState<EmetSelectiveResetSelection>(EMPTY_RESET_SELECTION);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const selectedResetCount = Object.values(resetSelection).filter(Boolean).length;

  const q = normalizeSearchText(search);

  const filteredNotes = useMemo(
    () =>
      [...studio.notes]
        .filter((n) => {
          if (!q) return true;
          const refLabel = `${getBookLabel(n.bookId)} ${n.chapter}:${n.verse}`;
          return (
            normalizeSearchText(refLabel).includes(q) ||
            normalizeSearchText(n.content).includes(q) ||
            normalizeSearchText(n.textSnippet).includes(q)
          );
        })
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [studio.notes, q]
  );

  const filteredHighlights = useMemo(
    () =>
      [...studio.highlights]
        .filter((h) => {
          if (colorFilter !== 'all' && h.color !== colorFilter) return false;
          if (!q) return true;
          const refLabel = `${getBookLabel(h.bookId)} ${h.chapter}:${h.verse}`;
          return (
            normalizeSearchText(refLabel).includes(q) ||
            normalizeSearchText(h.textSnippet).includes(q)
          );
        })
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [studio.highlights, colorFilter, q]
  );

  const filteredBookmarks = useMemo(
    () =>
      [...studio.bookmarks]
        .filter((b) => {
          if (!q) return true;
          const refLabel = `${getBookLabel(b.bookId)} ${b.chapter}:${b.verse}`;
          return (
            normalizeSearchText(refLabel).includes(q) ||
            normalizeSearchText(b.textSnippet).includes(q) ||
            normalizeSearchText(b.label ?? '').includes(q)
          );
        })
        .sort((a, b) => b.createdAt - a.createdAt),
    [studio.bookmarks, q]
  );

  const handleExportBackup = () => {
    const json = serializeEmetBackup(studio);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `emet-pc-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handlePickImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = parseEmetBackupJson(raw);
      if (!parsed) {
        setBackupError('Arquivo inválido. Selecione um backup .json exportado pelo Emet PC.');
        setPendingBackup(null);
        return;
      }
      setBackupError(null);
      setPendingBackup(parsed);
    } catch {
      setBackupError('Não foi possível ler o arquivo selecionado.');
    }
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-[#FAF8F4] px-6 py-8 md:px-10 dark:bg-[#111214]">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
              Caderno de Estudos
            </h1>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              Suas anotações, destaques, favoritos e backup completo do Emet PC neste computador.
            </p>
          </div>
          <div className="flex rounded-lg bg-stone-200/75 p-0.5 text-xs font-medium dark:bg-stone-800/80">
            {(
              [
                { id: 'notes', label: `Notas (${studio.notes.length})`, icon: StickyNote },
                { id: 'highlights', label: `Destaques (${studio.highlights.length})`, icon: Highlighter },
                { id: 'bookmarks', label: `Favoritos (${studio.bookmarks.length})`, icon: Bookmark },
                { id: 'backup', label: 'Backup', icon: Download },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white font-semibold text-stone-900 shadow-sm dark:bg-[#25272B] dark:text-stone-100'
                      : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search + Filter */}
        {tab !== 'backup' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-stone-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por livro, referência ou conteúdo..."
                className="h-9 w-full rounded-lg border border-stone-300 bg-white pl-9 pr-3 text-xs text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-100"
              />
            </div>

            {tab === 'highlights' && (
              <div className="flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 dark:border-stone-700 dark:bg-[#1B1D20]">
                <button
                  type="button"
                  onClick={() => setColorFilter('all')}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                    colorFilter === 'all'
                      ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  Todas
                </button>
                {(['amber', 'emerald', 'sky', 'rose'] as EmetHighlightColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    title={HIGHLIGHT_COLOR_META[c].label}
                    onClick={() => setColorFilter(c)}
                    className={`h-4 w-4 rounded-full ${HIGHLIGHT_COLOR_META[c].swatchClass} ${
                      colorFilter === c ? 'ring-2 ring-stone-900 ring-offset-1 dark:ring-stone-100' : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Notes Tab */}
        {tab === 'notes' &&
          (filteredNotes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 py-16 text-center text-xs text-stone-500 dark:border-stone-700 dark:bg-[#151618] dark:text-stone-400">
              <StickyNote className="mx-auto mb-2.5 h-7 w-7 text-amber-700/50 dark:text-amber-400/50" />
              Nenhuma anotação pessoal salva ainda. Selecione qualquer versículo no Leitor de Estudo e abra a aba <strong>Nota</strong>.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredNotes.map((n) => {
                const refLabel = `${getBookLabel(n.bookId)} ${n.chapter}:${n.verse}`;
                const isEditing = editingNoteKey === n.key;
                return (
                  <article
                    key={n.key}
                    className="rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-[#17181B]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenPassage(n.bookId, n.chapter, n.verse)}
                        className="text-sm font-semibold text-amber-900 hover:underline dark:text-amber-300"
                      >
                        {refLabel} · {n.translation}
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenPassage(n.bookId, n.chapter, n.verse)}
                          className="flex h-7 items-center gap-1 rounded-md border border-stone-300 px-2 text-[11px] text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300"
                        >
                          <BookOpen className="h-3 w-3" />
                          Abrir
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onAddVerseToSermon(
                              n.bookId,
                              n.chapter,
                              n.verse,
                              n.textSnippet,
                              n.translation
                            )
                          }
                          className="flex h-7 items-center gap-1 rounded-md border border-amber-600/35 bg-amber-500/[0.08] px-2 text-[11px] font-medium text-amber-900 dark:text-amber-300"
                        >
                          <Plus className="h-3 w-3" />
                          Esboço
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteNote(n.key)}
                          title="Excluir nota"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-stone-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {n.textSnippet && (
                      <p className="mt-1.5 border-l-2 border-stone-200 pl-3 font-serif text-xs italic text-stone-500 dark:border-stone-700 dark:text-stone-400">
                        {n.textSnippet}
                      </p>
                    )}
                    {isEditing ? (
                      <div className="mt-2.5 space-y-2">
                        <textarea
                          rows={3}
                          value={draftNoteText}
                          onChange={(e) => setDraftNoteText(e.target.value)}
                          className="w-full rounded-lg border border-amber-600/50 bg-white p-2.5 text-xs text-stone-900 focus:outline-none dark:bg-[#1E2024] dark:text-stone-100"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingNoteKey(null)}
                            className="rounded-md border border-stone-300 px-2.5 py-1 text-xs text-stone-600 dark:border-stone-700 dark:text-stone-300"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSaveNote(
                                n.bookId,
                                n.chapter,
                                n.verse,
                                draftNoteText,
                                n.textSnippet,
                                n.translation
                              );
                              setEditingNoteKey(null);
                            }}
                            className="rounded-md bg-amber-700 px-3 py-1 text-xs font-semibold text-white dark:bg-amber-500 dark:text-stone-950"
                          >
                            Salvar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p
                        onClick={() => {
                          setEditingNoteKey(n.key);
                          setDraftNoteText(n.content);
                        }}
                        title="Clique para editar"
                        className="mt-2.5 cursor-pointer whitespace-pre-line text-sm leading-relaxed text-stone-800 hover:text-stone-950 dark:text-stone-200"
                      >
                        {n.content}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          ))}

        {/* Highlights Tab */}
        {tab === 'highlights' &&
          (filteredHighlights.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 py-16 text-center text-xs text-stone-500 dark:border-stone-700 dark:bg-[#151618] dark:text-stone-400">
              <Highlighter className="mx-auto mb-2.5 h-7 w-7 text-amber-700/50 dark:text-amber-400/50" />
              Nenhum versículo destacado ainda. Escolha uma cor ao selecionar qualquer versículo no Leitor.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredHighlights.map((h) => {
                const refLabel = `${getBookLabel(h.bookId)} ${h.chapter}:${h.verse}`;
                const meta = HIGHLIGHT_COLOR_META[h.color];
                return (
                  <div
                    key={h.key}
                    className={`rounded-xl border border-stone-200 border-l-4 bg-white p-4 dark:border-stone-800 dark:bg-[#17181B] ${meta.cardBorderClass}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenPassage(h.bookId, h.chapter, h.verse)}
                        className="text-xs font-semibold text-amber-900 hover:underline dark:text-amber-300"
                      >
                        {refLabel} · {h.translation}
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onProjectVerse(
                              h.bookId,
                              h.chapter,
                              h.verse,
                              h.textSnippet,
                              h.translation
                            )
                          }
                          className="flex h-7 items-center gap-1 rounded-md bg-amber-700 px-2 text-[11px] font-semibold text-white dark:bg-amber-500 dark:text-stone-950"
                        >
                          <MonitorPlay className="h-3 w-3" />
                          Projetar
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveHighlight(h.key)}
                          title="Remover destaque"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-stone-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-1.5 font-serif text-base leading-relaxed text-stone-800 dark:text-stone-200">
                      {h.textSnippet}
                    </p>
                  </div>
                );
              })}
            </div>
          ))}

        {/* Bookmarks Tab */}
        {tab === 'bookmarks' &&
          (filteredBookmarks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 py-16 text-center text-xs text-stone-500 dark:border-stone-700 dark:bg-[#151618] dark:text-stone-400">
              <Bookmark className="mx-auto mb-2.5 h-7 w-7 text-amber-700/50 dark:text-amber-400/50" />
              Nenhum versículo favorito salvo ainda.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredBookmarks.map((b) => {
                const refLabel = `${getBookLabel(b.bookId)} ${b.chapter}:${b.verse}`;
                return (
                  <div
                    key={b.key}
                    className="rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-[#17181B]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenPassage(b.bookId, b.chapter, b.verse)}
                        className="text-xs font-semibold text-amber-900 hover:underline dark:text-amber-300"
                      >
                        {refLabel} · {b.translation}
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onAddVerseToSermon(
                              b.bookId,
                              b.chapter,
                              b.verse,
                              b.textSnippet,
                              b.translation
                            )
                          }
                          className="flex h-7 items-center gap-1 rounded-md border border-amber-600/35 bg-amber-500/[0.08] px-2 text-[11px] font-medium text-amber-900 dark:text-amber-300"
                        >
                          <Plus className="h-3 w-3" />
                          Esboço
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onProjectVerse(
                              b.bookId,
                              b.chapter,
                              b.verse,
                              b.textSnippet,
                              b.translation
                            )
                          }
                          className="flex h-7 items-center gap-1 rounded-md bg-amber-700 px-2 text-[11px] font-semibold text-white dark:bg-amber-500 dark:text-stone-950"
                        >
                          <MonitorPlay className="h-3 w-3" />
                          Projetar
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveBookmark(b.key)}
                          title="Remover favorito"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-stone-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-1.5 font-serif text-base leading-relaxed text-stone-800 dark:text-stone-200">
                      {b.textSnippet}
                    </p>
                  </div>
                );
              })}
            </div>
          ))}

        {/* Standalone Emet PC Backup Tab */}
        {tab === 'backup' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-[#17181B]">
              <h2 className="font-serif text-xl font-semibold text-stone-900 dark:text-stone-100">
                Backup do Emet PC
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                Exporte ou restaure todos os seus dados pessoais de estudo (esboços, séries, agenda, destaques, anotações, favoritos e leituras do Spurgeon) em um único arquivo <strong>.json</strong>.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { label: 'Esboços', count: studio.sermons.length },
                  { label: 'Séries', count: studio.series.length },
                  { label: 'Agenda', count: studio.schedule.length },
                  { label: 'Notas', count: studio.notes.length },
                  { label: 'Destaques', count: studio.highlights.length },
                  { label: 'Favoritos', count: studio.bookmarks.length },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-stone-200 bg-[#FAF8F4] px-3 py-2.5 text-center dark:border-stone-800 dark:bg-[#131416]"
                  >
                    <div className="font-mono text-lg font-bold text-stone-900 tabular-nums dark:text-stone-100">
                      {item.count}
                    </div>
                    <div className="text-[10px] text-stone-500 dark:text-stone-400">
                      {item.label}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="flex h-9 items-center gap-2 rounded-lg bg-amber-700 px-4 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
                >
                  <Download className="h-4 w-4" />
                  Exportar Backup (.json)
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-9 items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1E2024] dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  <Upload className="h-4 w-4" />
                  Importar Backup
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => void handlePickImportFile(e)}
                  className="hidden"
                />
              </div>

              {backupError && (
                <p className="mt-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
                  {backupError}
                </p>
              )}

              {pendingBackup && (
                <div className="mt-4 rounded-xl border border-amber-600/35 bg-amber-500/[0.06] p-4 dark:border-amber-400/30">
                  <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                    Backup encontrado ({new Date(pendingBackup.exportedAt).toLocaleDateString('pt-BR')})
                  </div>
                  <p className="mt-1 text-[11px] text-stone-600 dark:text-stone-400">
                    Contém {pendingBackup.state.sermons.length} esboço(s),{' '}
                    {pendingBackup.state.series.length} série(s),{' '}
                    {pendingBackup.state.notes.length} nota(s),{' '}
                    {pendingBackup.state.highlights.length} destaque(s) e{' '}
                    {pendingBackup.state.bookmarks.length} favorito(s).
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onRestoreBackup(pendingBackup, 'merge');
                        setPendingBackup(null);
                      }}
                      className="rounded-lg bg-amber-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950"
                    >
                      Mesclar com os atuais
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onRestoreBackup(pendingBackup, 'replace');
                        setPendingBackup(null);
                      }}
                      className="rounded-lg border border-rose-400 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-500/40 dark:bg-[#1B1D20] dark:text-rose-300"
                    >
                      Substituir tudo
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingBackup(null)}
                      className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-600 dark:border-stone-700 dark:text-stone-300"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>

            {onSelectiveReset && (
              <div className="rounded-2xl border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-[#17181B]">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-700 dark:text-rose-300">
                    <RotateCcw className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-stone-900 dark:text-stone-100">
                      Reiniciar Progresso & Dados
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                      Escolha exatamente quais registros locais deseja limpar. Recomendamos exportar um backup antes de confirmar.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(
                    [
                      { key: 'notes', label: 'Anotações pessoais', count: studio.notes.length },
                      { key: 'highlights', label: 'Destaques de versículos', count: studio.highlights.length },
                      { key: 'bookmarks', label: 'Favoritos', count: studio.bookmarks.length },
                      {
                        key: 'readDevotionals',
                        label: 'Leituras concluídas (Spurgeon)',
                        count: studio.readDevotionals.length,
                      },
                      {
                        key: 'recentSearches',
                        label: 'Histórico de buscas bíblicas',
                        count: recentSearchesCount,
                      },
                      { key: 'sermons', label: 'Esboços e pregações', count: studio.sermons.length },
                      { key: 'series', label: 'Séries de mensagens', count: studio.series.length },
                      { key: 'schedule', label: 'Agenda de ministrações', count: studio.schedule.length },
                    ] as const
                  ).map((item) => {
                    const checked = resetSelection[item.key];
                    return (
                      <label
                        key={item.key}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs transition-colors ${
                          checked
                            ? 'border-rose-400/70 bg-rose-50/60 text-stone-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-stone-100'
                            : 'border-stone-200 bg-[#FAF8F4] text-stone-700 hover:border-stone-300 dark:border-stone-800 dark:bg-[#131416] dark:text-stone-300'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setConfirmResetOpen(false);
                              setResetSelection((prev) => ({
                                ...prev,
                                [item.key]: e.target.checked,
                              }));
                            }}
                            className="h-3.5 w-3.5 accent-rose-600"
                          />
                          <span className="font-medium">{item.label}</span>
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-stone-500 dark:text-stone-400">
                          {item.count}
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2">
                  {confirmResetOpen ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectiveReset(resetSelection);
                          setResetSelection(EMPTY_RESET_SELECTION);
                          setConfirmResetOpen(false);
                        }}
                        className="flex h-9 items-center gap-1.5 rounded-lg bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Confirmar limpeza ({selectedResetCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetOpen(false)}
                        className="h-9 rounded-lg border border-stone-300 px-3.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={selectedResetCount === 0}
                        onClick={() => setConfirmResetOpen(true)}
                        className="flex h-9 items-center gap-1.5 rounded-lg border border-rose-400/70 bg-white px-4 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-rose-500/40 dark:bg-[#1E2024] dark:text-rose-300 dark:hover:bg-rose-500/10"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Limpar selecionados ({selectedResetCount})
                      </button>
                      {selectedResetCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setResetSelection(EMPTY_RESET_SELECTION)}
                          className="h-9 rounded-lg px-2.5 text-xs text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
                        >
                          Desmarcar tudo
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
