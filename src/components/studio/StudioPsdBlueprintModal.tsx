import { useRef, useState, type DragEvent } from 'react';
import { CheckCircle2, FileArchive, FileDown, FileJson, Loader2, Upload, X, AlertTriangle } from 'lucide-react';
import {
  convertPsdZipOrFilesToPdf,
  downloadBlueprintBlob,
  type PsdBatchResult,
  type PsdConversionProgress,
} from '../../lib/studioPsdBlueprint';

interface StudioPsdBlueprintModalProps {
  open: boolean;
  onClose: () => void;
}

export function StudioPsdBlueprintModal({ open, onClose }: StudioPsdBlueprintModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<PsdConversionProgress | null>(null);
  const [result, setResult] = useState<PsdBatchResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const processFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter(
      (f) => f.name.toLowerCase().endsWith('.zip') || f.name.toLowerCase().endsWith('.psd')
    );
    if (files.length === 0) {
      setErrorMsg('Envie um arquivo .ZIP contendo PSDs ou selecione arquivos .PSD diretamente.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setResult(null);
    setProgress({ phase: 'reading-zip', current: 0, total: files.length, label: 'Preparando arquivos...' });

    try {
      const batch = await convertPsdZipOrFilesToPdf(files, (p) => setProgress(p));
      setResult(batch);
      // Auto-download the PDF immediately for effortless handoff
      downloadBlueprintBlob(batch.pdfBlob, batch.pdfFileName);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao converter os arquivos PSD.');
    } finally {
      setBusy(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (busy) return;
    if (e.dataTransfer.files?.length) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const handleReset = () => {
    setResult(null);
    setProgress(null);
    setErrorMsg(null);
  };

  const pct =
    progress && progress.total > 0
      ? Math.round((progress.current / progress.total) * 100)
      : progress?.phase === 'building-pdf'
        ? 92
        : 10;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Conversor PSD para Blueprint PDF"
    >
      <div className="w-full max-w-lg rounded-2xl border border-studio-border bg-studio-panel shadow-2xl">
        <div className="flex items-center justify-between border-b border-studio-border px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/15 text-blue-500">
              <FileArchive className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-studio-text">PSD para Blueprint PDF</h2>
              <p className="text-[11px] text-studio-muted">Conversão local 100% offline de camadas e previews</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!busy) {
                handleReset();
                onClose();
              }
            }}
            disabled={busy}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-elevated hover:text-studio-text disabled:opacity-40"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {!busy && !result && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
                dragging
                  ? 'border-blue-500 bg-blue-600/10'
                  : 'border-studio-border bg-studio-surface hover:border-blue-500/60'
              }`}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600/12 text-blue-500">
                <Upload className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-studio-text">
                  Solte seu .ZIP com PSDs aqui
                </p>
                <p className="mt-0.5 text-xs text-studio-muted">
                  ou clique para escolher um .ZIP ou vários arquivos .PSD
                </p>
              </div>
              <input
                ref={inputRef}
                type="file"
                accept=".zip,.psd"
                multiple
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void processFiles(e.target.files);
                  }
                  e.currentTarget.value = '';
                }}
              />
            </div>
          )}

          {busy && progress && (
            <div className="space-y-3 rounded-xl border border-studio-border bg-studio-surface p-5 text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-blue-500" />
              <div>
                <p className="text-sm font-semibold text-studio-text">{progress.label}</p>
                <p className="mt-0.5 text-[11px] text-studio-muted">
                  Processando localmente no navegador — pode levar alguns segundos em PSDs grandes
                </p>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-studio-elevated">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-200"
                  style={{ width: `${Math.max(6, Math.min(100, pct))}%` }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-400">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {result && (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-studio-text">
                    {result.documents.length} PSD(s) convertido(s) com sucesso
                  </p>
                  <p className="truncate text-[11px] text-studio-muted">
                    Download automático iniciado: {result.pdfFileName}
                  </p>
                </div>
              </div>

              <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-studio-border bg-studio-surface p-2.5">
                {result.documents.map((d, i) => (
                  <div
                    key={`${d.fileName}-${i}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-studio-panel px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="min-w-0 truncate font-medium text-studio-text">
                      {d.fileName.split('/').pop()}
                    </span>
                    <span className="shrink-0 tabular-nums text-studio-muted">
                      {d.width}×{d.height} · {d.suggestedStudioFormat} · {d.totalLayers} cam.
                    </span>
                  </div>
                ))}
              </div>

              {result.errors.length > 0 && (
                <div className="space-y-1 rounded-xl border border-amber-500/35 bg-amber-500/10 p-2.5 text-[11px] text-amber-400">
                  <p className="font-semibold">Ignorado(s) ({result.errors.length}):</p>
                  {result.errors.map((e, i) => (
                    <p key={i} className="truncate">
                      {e.fileName}: {e.message}
                    </p>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => downloadBlueprintBlob(result.pdfBlob, result.pdfFileName)}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <FileDown className="h-4 w-4" /> Baixar PDF
                </button>
                <button
                  type="button"
                  onClick={() => downloadBlueprintBlob(result.jsonBlob, result.jsonFileName)}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated px-3 text-xs font-semibold text-studio-text hover:border-blue-500/60"
                >
                  <FileJson className="h-4 w-4" /> Baixar JSON
                </button>
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="w-full rounded-lg py-1.5 text-xs font-medium text-studio-muted hover:text-studio-text"
              >
                Converter outro ZIP
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
