import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  HardDriveDownload,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { BIBLE_TRANSLATIONS } from '../../data/bibleTranslations';
import {
  deleteOfflineBibleTranslation,
  downloadFullBibleTranslation,
  getOfflineBibleStatusMap,
  type OfflineBibleDownloadProgress,
  type OfflineBibleMetaRecord,
} from '../../data/offlineBible';
import type { BibleTranslation } from '../../types/worship';

interface OfflineBibleManagerModalProps {
  open: boolean;
  activeTranslation: BibleTranslation;
  onClose: () => void;
  onStatusChange?: (readyCount: number) => void;
}

export function OfflineBibleManagerModal({
  open,
  activeTranslation,
  onClose,
  onStatusChange,
}: OfflineBibleManagerModalProps) {
  const [statusMap, setStatusMap] = useState<Record<BibleTranslation, OfflineBibleMetaRecord> | null>(
    null
  );
  const [downloadingTr, setDownloadingTr] = useState<BibleTranslation | null>(null);
  const [progress, setProgress] = useState<OfflineBibleDownloadProgress | null>(null);
  const [deletingTr, setDeletingTr] = useState<BibleTranslation | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const refreshStatus = async () => {
    const map = await getOfflineBibleStatusMap();
    setStatusMap(map);
    const readyCount = Object.values(map).filter((m) => m.complete).length;
    onStatusChange?.(readyCount);
  };

  useEffect(() => {
    if (open) {
      setErrorMsg(null);
      void refreshStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const readyTranslations = statusMap
    ? BIBLE_TRANSLATIONS.filter((t) => statusMap[t.id]?.complete).length
    : 0;

  const handleStartDownload = async (tr: BibleTranslation) => {
    if (downloadingTr) return;
    setErrorMsg(null);
    setDownloadingTr(tr);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await downloadFullBibleTranslation(
        tr,
        (prog) => {
          setProgress(prog);
        },
        controller.signal
      );
      await refreshStatus();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setErrorMsg(`Download de ${tr} cancelado.`);
      } else {
        setErrorMsg(err instanceof Error ? err.message : `Erro ao baixar ${tr}.`);
      }
      await refreshStatus();
    } finally {
      abortRef.current = null;
      setDownloadingTr(null);
      setProgress(null);
    }
  };

  const handleCancelDownload = () => {
    abortRef.current?.abort();
  };

  const handleDelete = async (tr: BibleTranslation) => {
    if (downloadingTr || deletingTr) return;
    setDeletingTr(tr);
    setErrorMsg(null);
    try {
      await deleteOfflineBibleTranslation(tr);
      await refreshStatus();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Erro ao remover ${tr}.`);
    } finally {
      setDeletingTr(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-panel shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-studio-border px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600/20 text-blue-400">
              <HardDriveDownload className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-studio-text">Bíblias 100% Offline</h2>
              <p className="text-xs text-studio-muted">
                Baixe os 66 livros (1.189 capítulos) para ler e pesquisar por palavras sem internet.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="rounded-md border border-studio-border bg-studio-bg px-2.5 py-1 font-mono text-xs text-studio-body tabular-nums">
              {readyTranslations} / {BIBLE_TRANSLATIONS.length} prontas
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar gerenciador offline"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Error banner if any */}
        {errorMsg && (
          <div className="border-b border-amber-500/30 bg-amber-500/10 px-6 py-2.5 text-xs text-amber-900 dark:text-amber-200">
            {errorMsg}
          </div>
        )}

        {/* Active download banner */}
        {downloadingTr && progress && (
          <div className="border-b border-blue-500/30 bg-blue-600/10 px-6 py-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-blue-800 dark:text-blue-200">
                Baixando {downloadingTr} · {progress.currentBookName}
              </span>
              <span className="font-mono text-blue-700 dark:text-blue-300 tabular-nums">
                {progress.booksDone}/{progress.totalBooks} livros · {progress.chaptersDone}/
                {progress.totalChapters} cap.
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-studio-bg">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-200"
                style={{
                  width: `${Math.max(
                    3,
                    Math.round((progress.booksDone / progress.totalBooks) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Translations List */}
        <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-studio-border-subtle px-6 py-2">
          {BIBLE_TRANSLATIONS.map((tr) => {
            const meta = statusMap?.[tr.id];
            const isComplete = Boolean(meta?.complete);
            const isDownloadingThis = downloadingTr === tr.id;
            const isDeletingThis = deletingTr === tr.id;
            const hasPartial = !isComplete && (meta?.booksDone ?? 0) > 0;
            const pct =
              isDownloadingThis && progress
                ? Math.round((progress.booksDone / progress.totalBooks) * 100)
                : isComplete
                  ? 100
                  : meta
                    ? Math.round((meta.booksDone / meta.totalBooks) * 100)
                    : 0;

            return (
              <div key={tr.id} className="flex items-center justify-between gap-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-studio-text">{tr.label}</span>
                    {tr.id === activeTranslation && (
                      <span className="rounded bg-blue-600/20 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-300">
                        Ativa
                      </span>
                    )}
                    <span className="truncate text-sm text-studio-body">{tr.full}</span>
                  </div>

                  <div className="mt-1 flex items-center gap-3 text-xs text-studio-muted">
                    {isComplete ? (
                      <span className="flex items-center gap-1.5 font-medium text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span className="tabular-nums">
                          100% offline ({meta?.chaptersCount ?? 1189} capítulos)
                        </span>
                      </span>
                    ) : isDownloadingThis ? (
                      <span className="flex items-center gap-1.5 font-mono text-blue-700 dark:text-blue-300 tabular-nums">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        {pct}% ({progress?.booksDone ?? 0}/66 livros)
                      </span>
                    ) : hasPartial ? (
                      <span className="flex items-center gap-1.5 font-mono text-amber-700 dark:text-amber-300 tabular-nums">
                        <Database className="h-3.5 w-3.5" />
                        Parcial: {meta?.booksDone}/66 livros salvos
                      </span>
                    ) : (
                      <span>Somente online (ou capítulos em cache)</span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {isDownloadingThis ? (
                    <button
                      type="button"
                      onClick={handleCancelDownload}
                      className="h-8 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 text-xs font-semibold text-rose-800 dark:text-rose-200 transition-colors hover:bg-rose-500/25"
                    >
                      Cancelar
                    </button>
                  ) : isComplete ? (
                    <button
                      type="button"
                      disabled={Boolean(downloadingTr) || isDeletingThis}
                      onClick={() => handleDelete(tr.id)}
                      className="flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-medium text-studio-body transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-800 dark:text-rose-200 disabled:opacity-50"
                    >
                      {isDeletingThis ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      Remover
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(downloadingTr)}
                      onClick={() => handleStartDownload(tr.id)}
                      className="flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Baixar Tudo
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer note */}
        <div className="flex items-center justify-between border-t border-studio-border bg-studio-bg px-6 py-3 text-[11px] text-studio-muted">
          <span>
            Dica: NVI e ACF baixam em segundos em pacote único. As demais baixam livro a livro.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-lg border border-studio-border bg-studio-surface px-4 text-xs font-medium text-studio-text hover:bg-studio-elevated"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
