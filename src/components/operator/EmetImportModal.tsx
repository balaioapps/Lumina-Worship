import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  FileText,
  Play,
  Quote,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  EXTRA_BIBLE_TRANSLATIONS,
  PRIMARY_BIBLE_TRANSLATIONS,
} from '../../data/bibleTranslations';
import type {
  BibleTranslation,
  EmetOutline,
  EmetOutlineBlock,
  EmetOutlineBlockKind,
} from '../../types/worship';

interface EmetImportModalProps {
  draft: EmetOutline;
  onClose: () => void;
  onConfirm: (outline: EmetOutline, options: { addToService: boolean; projectCoverNow: boolean }) => void;
}

function getBlockTypeLabel(kind: EmetOutlineBlockKind): string {
  switch (kind) {
    case 'cover':
      return 'Capa';
    case 'point':
      return 'Ponto';
    case 'quote':
      return 'Citação';
    case 'scripture':
      return 'Versículo';
  }
}

export function EmetImportModal({ draft, onClose, onConfirm }: EmetImportModalProps) {
  const [title, setTitle] = useState(draft.title);
  const [preacher, setPreacher] = useState(draft.preacher ?? '');
  const [baseScripture, setBaseScripture] = useState(draft.baseScripture ?? '');
  const [translation, setTranslation] = useState<BibleTranslation>(draft.translation);
  const [addToService, setAddToService] = useState(true);
  const [blocks, setBlocks] = useState<EmetOutlineBlock[]>(draft.blocks);
  const [includedIds, setIncludedIds] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    for (const b of draft.blocks) map[b.id] = true;
    return map;
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const includedCount = blocks.filter((b) => includedIds[b.id]).length;
  const scriptureCount = draft.references.length;

  const toggleBlock = (id: string) => {
    setIncludedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const updateBlock = (id: string, patch: Partial<EmetOutlineBlock>) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= blocks.length) return;
    setBlocks((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeBlock = (id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  const buildFinalOutline = (): EmetOutline => {
    const finalTitle = title.trim() || draft.title || 'Esboço do Emet';
    const finalPreacher = preacher.trim() || undefined;
    const finalBase = baseScripture.trim() || undefined;

    const selectedBlocks = blocks
      .filter((b) => includedIds[b.id])
      .map((b) => {
        if (b.kind === 'cover') {
          const coverBody =
            b.body.trim() ||
            [finalBase, finalPreacher, draft.dateLabel].filter(Boolean).join(' · ');
          return {
            ...b,
            headline: b.headline.trim() || finalTitle,
            body: coverBody,
          };
        }
        if (b.kind === 'scripture' && b.bibleRef) {
          return {
            ...b,
            body: `Projetar ${b.bibleRef.label} (${translation})`,
          };
        }
        return b;
      });

    return {
      ...draft,
      title: finalTitle,
      preacher: finalPreacher,
      baseScripture: finalBase,
      translation,
      blocks:
        selectedBlocks.length > 0
          ? selectedBlocks
          : [
              {
                id: `${draft.id}-cover-fallback`,
                kind: 'cover',
                label: 'Capa da Mensagem',
                headline: finalTitle,
                body: [finalBase, finalPreacher].filter(Boolean).join(' · '),
              },
            ],
      updatedAt: Date.now(),
    };
  };

  const handleSave = (projectCoverNow: boolean) => {
    const finalOutline = buildFinalOutline();
    onConfirm(finalOutline, { addToService, projectCoverNow });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-panel text-studio-text shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-studio-border px-6 py-4">
          <div className="min-w-0">
            <h2 className="font-display-sans text-base font-bold text-studio-text truncate">
              Revisar Esboço Importado do Emet
            </h2>
            <p className="mt-0.5 text-xs text-studio-muted tabular-nums">
              {draft.fileName} · {includedCount} blocos selecionados · {scriptureCount}{' '}
              {scriptureCount === 1 ? 'versículo detectado' : 'versículos detectados'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar revisão"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-studio-muted transition-colors hover:text-studio-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Metadata & Translation Controls */}
        <div className="grid grid-cols-1 gap-4 border-b border-studio-border bg-studio-bg px-6 py-4 md:grid-cols-3">
          <label className="block space-y-1.5 md:col-span-2">
            <span className="text-xs font-medium text-studio-muted">Título da Pregação</span>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                const val = e.target.value;
                setTitle(val);
                setBlocks((prev) =>
                  prev.map((b, idx) => (idx === 0 && b.kind === 'cover' ? { ...b, headline: val } : b))
                );
              }}
              placeholder="Ex: A Firmeza da Verdade"
              className="w-full rounded-lg border border-studio-border bg-studio-elevated px-3 py-2 text-sm font-medium text-studio-text outline-none focus:border-blue-500"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-studio-muted">Pregador / Subtítulo</span>
            <input
              type="text"
              value={preacher}
              onChange={(e) => setPreacher(e.target.value)}
              placeholder="Opcional"
              className="w-full rounded-lg border border-studio-border bg-studio-elevated px-3 py-2 text-sm text-studio-text outline-none focus:border-blue-500"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-studio-muted">Texto-Base</span>
            <input
              type="text"
              value={baseScripture}
              onChange={(e) => setBaseScripture(e.target.value)}
              placeholder="Ex: Salmos 23:1-6"
              className="w-full rounded-lg border border-studio-border bg-studio-elevated px-3 py-2 text-sm text-studio-text outline-none focus:border-blue-500"
            />
          </label>

          <div className="space-y-1.5 md:col-span-2">
            <span className="block text-xs font-medium text-studio-muted">
              Tradução Bíblica para os Versículos do Esboço
            </span>
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-studio-border bg-studio-elevated p-1">
              {PRIMARY_BIBLE_TRANSLATIONS.map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  title={tr.full}
                  onClick={() => setTranslation(tr.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    translation === tr.id
                      ? 'bg-blue-600 text-white'
                      : 'text-studio-muted hover:bg-studio-hover hover:text-studio-text'
                  }`}
                >
                  {tr.label}
                </button>
              ))}
              <select
                value={EXTRA_BIBLE_TRANSLATIONS.some((t) => t.id === translation) ? translation : ''}
                onChange={(e) => {
                  if (e.target.value) setTranslation(e.target.value as BibleTranslation);
                }}
                aria-label="Mais traduções bíblicas"
                className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors focus:outline-none ${
                  EXTRA_BIBLE_TRANSLATIONS.some((t) => t.id === translation)
                    ? 'bg-blue-600 text-white'
                    : 'bg-transparent text-studio-muted hover:text-studio-text'
                }`}
              >
                <option value="" className="bg-studio-panel text-studio-muted">
                  + Versões
                </option>
                {EXTRA_BIBLE_TRANSLATIONS.map((tr) => (
                  <option key={tr.id} value={tr.id} className="bg-studio-panel text-studio-text">
                    {tr.label} · {tr.full}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Extracted Blocks Review List */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-medium text-studio-muted">
              Sequência de projeção extraída — desmarque ou edite o que preferir antes de salvar
            </p>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => {
                  const all: Record<string, boolean> = {};
                  for (const b of blocks) all[b.id] = true;
                  setIncludedIds(all);
                }}
                className="text-blue-400 hover:text-blue-700 dark:text-blue-300"
              >
                Marcar todos
              </button>
              <span className="text-studio-subtle">·</span>
              <button
                type="button"
                onClick={() => {
                  const onlyCover: Record<string, boolean> = {};
                  blocks.forEach((b, idx) => {
                    onlyCover[b.id] = idx === 0;
                  });
                  setIncludedIds(onlyCover);
                }}
                className="text-studio-muted hover:text-studio-text"
              >
                Só capa
              </button>
            </div>
          </div>

          <div className="divide-y divide-studio-border-subtle rounded-lg border border-studio-border bg-studio-surface">
            {blocks.map((block, index) => {
              const checked = Boolean(includedIds[block.id]);
              return (
                <div
                  key={block.id}
                  className={`flex items-start gap-3 p-3.5 transition-colors ${
                    checked ? 'opacity-100' : 'opacity-45'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleBlock(block.id)}
                    aria-label={checked ? 'Remover da importação' : 'Incluir na importação'}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                      checked
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-studio-border bg-studio-rail text-transparent hover:border-studio-muted/50'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-studio-muted">
                      <span className="font-mono font-semibold text-studio-body tabular-nums">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-blue-400">
                        {block.kind === 'scripture' ? (
                          <BookOpen className="h-3.5 w-3.5" />
                        ) : block.kind === 'quote' ? (
                          <Quote className="h-3.5 w-3.5" />
                        ) : block.kind === 'cover' ? (
                          <Sparkles className="h-3.5 w-3.5" />
                        ) : (
                          <FileText className="h-3.5 w-3.5" />
                        )}
                        {getBlockTypeLabel(block.kind)}
                      </span>
                      <span>·</span>
                      <span className="truncate text-studio-muted">{block.label}</span>
                    </div>

                    {block.kind === 'scripture' ? (
                      <div className="flex items-center justify-between gap-2 rounded-md border border-studio-border-subtle bg-studio-rail px-3 py-2">
                        <span className="text-sm font-semibold text-studio-text">{block.headline}</span>
                        <span className="text-xs text-studio-muted">
                          Será projetado na tradução {translation}
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <input
                          type="text"
                          value={block.headline}
                          onChange={(e) => updateBlock(block.id, { headline: e.target.value })}
                          className="w-full rounded-md border border-studio-border-subtle bg-studio-rail px-2.5 py-1.5 text-sm font-semibold text-studio-text outline-none focus:border-blue-500"
                        />
                        <textarea
                          rows={block.body.length > 90 ? 2 : 1}
                          value={block.body}
                          onChange={(e) => updateBlock(block.id, { body: e.target.value })}
                          placeholder="Subtexto opcional para exibir no telão..."
                          className="w-full resize-none rounded-md border border-studio-border-subtle bg-studio-rail px-2.5 py-1.5 text-xs text-studio-body outline-none focus:border-blue-500"
                        />
                        {block.stageNotes && (
                          <p className="text-[11px] text-studio-muted">
                            Notas de apoio no palco: {block.stageNotes.slice(0, 140)}
                            {block.stageNotes.length > 140 ? '…' : ''}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveBlock(index, -1)}
                      disabled={index === 0}
                      title="Mover para cima"
                      className="flex h-7 w-7 items-center justify-center rounded border border-studio-border bg-studio-elevated text-studio-muted hover:text-studio-text disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveBlock(index, 1)}
                      disabled={index === blocks.length - 1}
                      title="Mover para baixo"
                      className="flex h-7 w-7 items-center justify-center rounded border border-studio-border bg-studio-elevated text-studio-muted hover:text-studio-text disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBlock(block.id)}
                      title="Remover bloco"
                      className="flex h-7 w-7 items-center justify-center rounded border border-studio-border bg-studio-elevated text-studio-muted hover:border-red-500/40 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-studio-border bg-studio-bg px-6 py-4">
          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-studio-body">
            <input
              type="checkbox"
              checked={addToService}
              onChange={(e) => setAddToService(e.target.checked)}
              className="h-4 w-4 rounded border-studio-border bg-studio-elevated accent-blue-600"
            />
            Adicionar automaticamente na Ordem do Culto ativa
          </label>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-studio-border bg-studio-elevated px-4 py-2 text-xs font-medium text-studio-body transition-colors hover:bg-studio-hover hover:text-studio-text whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => handleSave(false)}
              disabled={includedCount === 0}
              className="rounded-lg border border-blue-500/40 bg-blue-500/12 px-4 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 transition-colors hover:bg-blue-500/20 disabled:opacity-40 whitespace-nowrap"
            >
              Salvar Esboço
            </button>
            <button
              type="button"
              onClick={() => handleSave(true)}
              disabled={includedCount === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-40 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              Salvar e Projetar Capa
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
