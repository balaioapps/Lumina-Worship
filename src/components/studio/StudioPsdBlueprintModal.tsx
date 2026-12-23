import { useRef, useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileArchive,
  FileDown,
  FileJson,
  Layers,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import {
  convertPsdZipOrFilesToPdf,
  downloadBlueprintBlob,
  type PsdBatchResult,
  type PsdConversionProgress,
} from '../../lib/studioPsdBlueprint';
import {
  importPsdFilesOrZipToStudio,
  type PsdImportMode,
  type PsdImportProgress,
  type PsdImportResult,
} from '../../lib/studioPsdImporter';
import type { StudioArtRecord } from '../../types/studio';

interface StudioPsdBlueprintModalProps {
  open: boolean;
  onClose: () => void;
  onImportedRecords?: (records: StudioArtRecord[]) => void;
}

type ModalMode = 'import' | 'blueprint';

export function StudioPsdBlueprintModal({
  open,
  onClose,
  onImportedRecords,
}: StudioPsdBlueprintModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<ModalMode>('import');
  const [importMode, setImportMode] = useState<PsdImportMode>('fidelity');
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<PsdConversionProgress | PsdImportProgress | null>(null);
  const [blueprintResult, setBlueprintResult] = useState<PsdBatchResult | null>(null);
  const [importResult, setImportResult] = useState<PsdImportResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleReset = () => {
    setBlueprintResult(null);
    setImportResult(null);
    setProgress(null);
    setErrorMsg(null);
  };

  const processFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter(
      (f) => f.name.toLowerCase().endsWith('.zip') || f.name.toLowerCase().endsWith('.psd')
    );
    if (files.length === 0) {
      setErrorMsg('Envie um arquivo .PSD ou um .ZIP contendo PSDs.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setBlueprintResult(null);
    setImportResult(null);

    try {
      if (mode === 'import') {
        const res = await importPsdFilesOrZipToStudio(files, (p) => setProgress(p), importMode);
        setImportResult(res);
        if (onImportedRecords && res.records.length > 0) {
          onImportedRecords(res.records);
        }
      } else {
        const batch = await convertPsdZipOrFilesToPdf(files, (p) => setProgress(p));
        setBlueprintResult(batch);
        downloadBlueprintBlob(batch.pdfBlob, batch.pdfFileName);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao processar os arquivos PSD.');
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

  const pct =
    progress && progress.total > 0
      ? Math.round((progress.current / progress.total) * 100)
      : progress?.phase === 'building-pdf' || progress?.phase === 'saving'
        ? 92
        : 12;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Ferramentas PSD"
    >
      <div className="w-full max-w-lg rounded-2xl border border-studio-border bg-studio-panel shadow-2xl">
        <div className="flex items-center justify-between border-b border-studio-border px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/15 text-blue-500">
              {mode === 'import' ? <Layers className="h-4 w-4" /> : <FileArchive className="h-4 w-4" />}
            </div>
            <div>
              <h2 className="text-sm font-bold text-studio-text">
                {mode === 'import' ? 'Importar PSD no Studio' : 'PSD para Blueprint PDF'}
              </h2>
              <p className="text-[11px] text-studio-muted">
                {mode === 'import'
                  ? 'Extrai camadas reais em WebP + textos editáveis + referência original'
                  : 'Gera PDF com preview, paleta, fontes e árvore Z-index em px/%'}
              </p>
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
          {/* Mode Switcher */}
          {!busy && !importResult && !blueprintResult && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-studio-surface p-1 border border-studio-border">
                <button
                  type="button"
                  onClick={() => setMode('import')}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    mode === 'import'
                      ? 'bg-blue-600 text-white'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" /> Importar Template
                </button>
                <button
                  type="button"
                  onClick={() => setMode('blueprint')}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    mode === 'blueprint'
                      ? 'bg-blue-600 text-white'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  <FileArchive className="h-3.5 w-3.5" /> Gerar PDF Blueprint
                </button>
              </div>

              {mode === 'import' && (
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-studio-border bg-studio-surface p-1">
                  <button
                    type="button"
                    onClick={() => setImportMode('fidelity')}
                    className={`rounded-lg px-2.5 py-2 text-left transition-colors ${
                      importMode === 'fidelity'
                        ? 'bg-emerald-600/18 text-emerald-400 ring-1 ring-emerald-500/40'
                        : 'text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    <div className="text-[11px] font-bold">Visual 100% fiel</div>
                    <div className="text-[10px] opacity-80">Preserva 3D e curvas; edita texto em 1 toque</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode('editable')}
                    className={`rounded-lg px-2.5 py-2 text-left transition-colors ${
                      importMode === 'editable'
                        ? 'bg-blue-600/18 text-blue-400 ring-1 ring-blue-500/40'
                        : 'text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    <div className="text-[11px] font-bold">Texto editável</div>
                    <div className="text-[10px] opacity-80">Converte textos retos ajustados à caixa</div>
                  </button>
                </div>
              )}
            </div>
          )}

          {!busy && !importResult && !blueprintResult && (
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
                  {mode === 'import'
                    ? 'Solte seu .PSD (ou .ZIP) para abrir no Studio'
                    : 'Solte seu .ZIP com PSDs aqui'}
                </p>
                <p className="mt-0.5 text-xs text-studio-muted">
                  100% offline no navegador · mantém camadas separadas e textos editáveis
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
                  {mode === 'import'
                    ? 'Extraindo pixels reais, máscaras e efeitos em WebP...'
                    : 'Gerando preview, paleta e árvore Z-index...'}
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

          {/* Direct Import Success State */}
          {importResult && (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-studio-text">
                    {importResult.records.length} PSD(s) importado(s) no Studio!
                  </p>
                  <p className="text-[11px] text-studio-muted">
                    Use o olho na camada &ldquo;Referência Original (PSD)&rdquo; para comparar 1:1.
                  </p>
                </div>
              </div>

              <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-studio-border bg-studio-surface p-2.5">
                {importResult.stats.map((s, i) => (
                  <div
                    key={`${s.fileName}-${i}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-studio-panel px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="min-w-0 truncate font-medium text-studio-text">
                      {s.fileName.split('/').pop()}
                    </span>
                    <span className="shrink-0 tabular-nums text-studio-muted">
                      {s.width}×{s.height} ({s.format}) · {s.imageLayers} img · {s.textLayers} txt
                    </span>
                  </div>
                ))}
              </div>

              {importResult.errors.length > 0 && (
                <div className="space-y-1 rounded-xl border border-amber-500/35 bg-amber-500/10 p-2.5 text-[11px] text-amber-400">
                  <p className="font-semibold">Ignorado(s) ({importResult.errors.length}):</p>
                  {importResult.errors.map((e, i) => (
                    <p key={i} className="truncate">
                      {e.fileName}: {e.message}
                    </p>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    handleReset();
                    onClose();
                  }}
                  className="flex h-10 items-center justify-center rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Abrir no Editor
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex h-10 items-center justify-center rounded-xl border border-studio-border bg-studio-elevated px-3 text-xs font-semibold text-studio-text hover:border-blue-500/60"
                >
                  Importar outro
                </button>
              </div>
            </div>
          )}

          {/* Blueprint PDF Success State */}
          {blueprintResult && (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-studio-text">
                    {blueprintResult.documents.length} PSD(s) convertido(s) com sucesso
                  </p>
                  <p className="truncate text-[11px] text-studio-muted">
                    Download automático iniciado: {blueprintResult.pdfFileName}
                  </p>
                </div>
              </div>

              <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-studio-border bg-studio-surface p-2.5">
                {blueprintResult.documents.map((d, i) => (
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

              {blueprintResult.errors.length > 0 && (
                <div className="space-y-1 rounded-xl border border-amber-500/35 bg-amber-500/10 p-2.5 text-[11px] text-amber-400">
                  <p className="font-semibold">Ignorado(s) ({blueprintResult.errors.length}):</p>
                  {blueprintResult.errors.map((e, i) => (
                    <p key={i} className="truncate">
                      {e.fileName}: {e.message}
                    </p>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => downloadBlueprintBlob(blueprintResult.pdfBlob, blueprintResult.pdfFileName)}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <FileDown className="h-4 w-4" /> Baixar PDF
                </button>
                <button
                  type="button"
                  onClick={() => downloadBlueprintBlob(blueprintResult.jsonBlob, blueprintResult.jsonFileName)}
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
