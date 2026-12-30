import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileArchive,
  FileDown,
  FileJson,
  FolderOpen,
  Layers,
  Loader2,
  Package,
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
  applyFontOverridesToStudioRecords,
  importPsdFilesOrZipToStudio,
  type PsdFontReportEntry,
  type PsdImportMode,
  type PsdImportProgress,
  type PsdImportResult,
} from '../../lib/studioPsdImporter';
import { STUDIO_FONTS, resolveStudioFontLabel } from '../../data/studioFonts';
import { useUserFonts } from '../../hooks/useUserFonts';
import { setPsdFontOverride } from '../../lib/userFontLibrary';
import {
  buildLuminaTemplatePack,
  formatBytesCompact,
  importLuminaTemplatePackZip,
  isLuminaTemplatePackZip,
  type TemplatePackBatchResult,
  type TemplatePackProgress,
} from '../../lib/studioTemplatePack';
import type { StudioArtCategory, StudioArtRecord, StudioFontFamily } from '../../types/studio';

interface StudioPsdBlueprintModalProps {
  open: boolean;
  onClose: () => void;
  onImportedRecords?: (records: StudioArtRecord[]) => void;
  onUpdateImportedRecords?: (records: StudioArtRecord[]) => void;
}

type ModalMode = 'import' | 'pack' | 'blueprint';

const PACK_CATEGORIES: { id: StudioArtCategory; label: string }[] = [
  { id: 'culto', label: 'Culto' },
  { id: 'evento', label: 'Evento' },
  { id: 'ministerio', label: 'Ministério' },
  { id: 'aviso', label: 'Aviso' },
  { id: 'social', label: 'Social' },
  { id: 'solene', label: 'Solene' },
];

export function StudioPsdBlueprintModal({
  open,
  onClose,
  onImportedRecords,
  onUpdateImportedRecords,
}: StudioPsdBlueprintModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const { userFonts, uploadFont } = useUserFonts();
  const [mode, setMode] = useState<ModalMode>('import');
  const [importMode, setImportMode] = useState<PsdImportMode>('fidelity');
  const [packCategory, setPackCategory] = useState<StudioArtCategory>('culto');
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadingFontKey, setUploadingFontKey] = useState<string | null>(null);
  const [fontActionError, setFontActionError] = useState<string | null>(null);
  const [progress, setProgress] = useState<
    PsdConversionProgress | PsdImportProgress | TemplatePackProgress | null
  >(null);
  const [blueprintResult, setBlueprintResult] = useState<PsdBatchResult | null>(null);
  const [importResult, setImportResult] = useState<PsdImportResult | null>(null);
  const [packResult, setPackResult] = useState<TemplatePackBatchResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleReset = () => {
    setBlueprintResult(null);
    setImportResult(null);
    setPackResult(null);
    setProgress(null);
    setErrorMsg(null);
    setFontActionError(null);
    setUploadingFontKey(null);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        handleReset();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  const applyFontChoiceToResult = (psdFontName: string, chosenFont: StudioFontFamily) => {
    setPsdFontOverride(psdFontName, chosenFont);
    if (!importResult) return;
    const updatedRecords = applyFontOverridesToStudioRecords(importResult.records, {
      [psdFontName]: chosenFont,
    });
    const updatedFonts: PsdFontReportEntry[] | undefined = importResult.fonts?.map((f) =>
      f.psdFontName === psdFontName
        ? {
            ...f,
            mappedFont: chosenFont,
            mappedLabel: resolveStudioFontLabel(chosenFont),
            status: 'user',
            reason: undefined,
          }
        : f
    );
    setImportResult({
      ...importResult,
      records: updatedRecords,
      fonts: updatedFonts,
    });
    if (updatedRecords !== importResult.records) {
      if (onUpdateImportedRecords) {
        onUpdateImportedRecords(updatedRecords);
      } else if (onImportedRecords) {
        onImportedRecords(updatedRecords);
      }
    }
  };

  const handleUploadFontForPsd = async (psdFontName: string, file: File) => {
    setFontActionError(null);
    setUploadingFontKey(psdFontName);
    try {
      const record = await uploadFont(file, { psdFontName });
      applyFontChoiceToResult(psdFontName, record.id);
    } catch (err) {
      setFontActionError(
        err instanceof Error ? err.message : 'Não foi possível importar este arquivo de fonte.'
      );
    } finally {
      setUploadingFontKey(null);
    }
  };

  const downloadAllZipParts = (pack: TemplatePackBatchResult) => {
    pack.zipParts.forEach((part, idx) => {
      window.setTimeout(() => {
        downloadBlueprintBlob(part.blob, part.fileName);
      }, idx * 450);
    });
  };

  const processFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    const files = incoming.filter(
      (f) => f.name.toLowerCase().endsWith('.zip') || f.name.toLowerCase().endsWith('.psd')
    );
    const topLevelDiscarded = incoming.length - files.length;

    if (files.length === 0) {
      setErrorMsg(
        'Envie arquivo(s) .PSD ou um .ZIP contendo PSDs (arquivos de outros formatos dentro do ZIP são descartados automaticamente).'
      );
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setBlueprintResult(null);
    setImportResult(null);
    setPackResult(null);

    try {
      if (mode === 'import') {
        const packFlags = await Promise.all(files.map((f) => isLuminaTemplatePackZip(f)));
        const packFiles = files.filter((_, idx) => packFlags[idx]);
        const psdSourceFiles = files.filter((_, idx) => !packFlags[idx]);

        const merged: PsdImportResult = {
          records: [],
          stats: [],
          errors: [],
          discardedCount: topLevelDiscarded,
        };

        for (let i = 0; i < packFiles.length; i++) {
          const partRes = await importLuminaTemplatePackZip(packFiles[i], (p) =>
            setProgress({
              ...p,
              label:
                packFiles.length > 1
                  ? `[Parte ${i + 1}/${packFiles.length}] ${p.label}`
                  : p.label,
            })
          );
          merged.records.push(...partRes.records);
          merged.stats.push(...partRes.stats);
          merged.errors.push(...partRes.errors);
        }

        if (psdSourceFiles.length > 0) {
          try {
            const psdRes = await importPsdFilesOrZipToStudio(
              psdSourceFiles,
              (p) => setProgress(p),
              importMode
            );
            merged.records.push(...psdRes.records);
            merged.stats.push(...psdRes.stats);
            merged.errors.push(...psdRes.errors);
            merged.discardedCount =
              (merged.discardedCount ?? 0) + (psdRes.discardedCount ?? 0);
            if (psdRes.fonts?.length) {
              merged.fonts = psdRes.fonts;
            }
            if (psdRes.fidelity) {
              merged.fidelity = psdRes.fidelity;
            }
          } catch (err) {
            if (merged.records.length > 0) {
              merged.discardedCount = (merged.discardedCount ?? 0) + psdSourceFiles.length;
            } else {
              throw err;
            }
          }
        }

        setImportResult(merged);
        if (onImportedRecords && merged.records.length > 0) {
          onImportedRecords(merged.records);
        }
      } else if (mode === 'pack') {
        const pack = await buildLuminaTemplatePack(
          files,
          { importMode, category: packCategory },
          (p) => setProgress(p)
        );
        setPackResult({
          ...pack,
          discardedCount: (pack.discardedCount ?? 0) + topLevelDiscarded,
        });
        downloadAllZipParts(pack);
      } else {
        const batch = await convertPsdZipOrFilesToPdf(files, (p) => setProgress(p));
        setBlueprintResult({
          ...batch,
          discardedCount: (batch.discardedCount ?? 0) + topLevelDiscarded,
        });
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
      : progress?.phase === 'building-pdf' ||
          progress?.phase === 'saving' ||
          progress?.phase === 'zipping'
        ? 92
        : 12;

  const hasResult = Boolean(importResult || packResult || blueprintResult);

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Ferramentas PSD"
      onClick={() => {
        if (!busy) {
          handleReset();
          onClose();
        }
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-panel shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-studio-border px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/15 text-blue-500">
              {mode === 'import' ? (
                <Layers className="h-4 w-4" />
              ) : mode === 'pack' ? (
                <Package className="h-4 w-4" />
              ) : (
                <FileArchive className="h-4 w-4" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-bold text-studio-text">
                {mode === 'import'
                  ? 'Importar PSD ou Pacote Base'
                  : mode === 'pack'
                    ? 'Converter Lote em Pacote Base'
                    : 'PSD para Blueprint PDF'}
              </h2>
              <p className="text-[11px] text-studio-muted">
                {mode === 'import'
                  ? 'Abre .PSD, .ZIP de PSDs ou pacotes lumina-pack.v1 (1 ou várias partes) direto no editor'
                  : mode === 'pack'
                    ? 'Divide automaticamente em .ZIPs de até 29 MB (WebP + manifestos + fontes PSD) + PDF'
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

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {/* 3-Tab Mode Switcher */}
          {!busy && !hasResult && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-studio-border bg-studio-surface p-1">
                <button
                  type="button"
                  onClick={() => setMode('import')}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    mode === 'import'
                      ? 'bg-blue-600 text-white'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" /> Importar
                </button>
                <button
                  type="button"
                  onClick={() => setMode('pack')}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    mode === 'pack'
                      ? 'bg-blue-600 text-white'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  <Package className="h-3.5 w-3.5" /> Pacote Base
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
                  <FileArchive className="h-3.5 w-3.5" /> Blueprint PDF
                </button>
              </div>

              {(mode === 'import' || mode === 'pack') && (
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
                    <div className="text-[10px] opacity-80">
                      Preserva 3D e curvas; edita texto em 1 toque
                    </div>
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
                    <div className="text-[10px] opacity-80">
                      Converte textos retos ajustados à caixa
                    </div>
                  </button>
                </div>
              )}

              {mode === 'pack' && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-2.5 py-2">
                  <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
                    Categoria:
                  </span>
                  {PACK_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setPackCategory(c.id)}
                      className={`h-6 rounded-md px-2 text-[11px] font-medium transition-colors ${
                        packCategory === c.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-studio-elevated text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {!busy && !hasResult && (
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
                    ? 'Solte .PSD, .ZIP de PSDs ou pacote lumina-pack.v1.zip'
                    : mode === 'pack'
                    ? 'Selecione vários .PSD, um .ZIP ou uma pasta inteira do PC'
                    : 'Solte seu .ZIP com PSDs aqui'}
                </p>
                <p className="mt-0.5 text-xs text-studio-muted">
                  {mode === 'pack'
                    ? 'Usa só os .PSD válidos do ZIP (descarta imagens, fontes e extras) · divide em até 29 MB'
                    : 'Usa só os .PSD válidos do ZIP (descarta arquivos extras) · mantém camadas e proporção'}
                </p>
              </div>
              {mode === 'pack' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    folderInputRef.current?.click();
                  }}
                  className="mt-1 inline-flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-3 text-[11px] font-semibold text-studio-text hover:border-blue-500/60"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-blue-500" />
                  Selecionar pasta inteira no PC
                </button>
              )}
              <input
                ref={inputRef}
                type="file"
                accept=".zip,.psd,application/zip,application/x-zip-compressed,image/vnd.adobe.photoshop"
                multiple
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void processFiles(e.target.files);
                  }
                  e.currentTarget.value = '';
                }}
              />
              <input
                ref={folderInputRef}
                type="file"
                multiple
                className="sr-only"
                {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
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
                  {mode === 'pack'
                    ? 'Exportando camadas WebP, manifest.json, índice TypeScript e catálogo PDF...'
                    : mode === 'import'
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
                    {importResult.records.length} template(s) importado(s) no Studio!
                  </p>
                  <p className="text-[11px] text-studio-muted">
                    Use o olho na camada &ldquo;Referência Original (PSD)&rdquo; para comparar 1:1.
                  </p>
                  {(importResult.discardedCount ?? 0) > 0 && (
                    <p className="mt-0.5 text-[11px] text-emerald-400/90">
                      {importResult.discardedCount} arquivo(s) não-PSD descartado(s) do ZIP · usado apenas .PSD
                    </p>
                  )}
                  {importResult.fidelity &&
                    (importResult.fidelity.layerMasks > 0 ||
                      importResult.fidelity.clippingMasks > 0 ||
                      importResult.fidelity.groupsComposited > 0 ||
                      importResult.fidelity.effectsBaked > 0) && (
                      <p className="mt-0.5 tabular-nums text-[11px] text-emerald-400/90">
                        {[
                          importResult.fidelity.layerMasks > 0 &&
                            `${importResult.fidelity.layerMasks} máscara(s)`,
                          importResult.fidelity.clippingMasks > 0 &&
                            `${importResult.fidelity.clippingMasks} recorte(s)`,
                          importResult.fidelity.groupsComposited > 0 &&
                            `${importResult.fidelity.groupsComposited} grupo(s)`,
                          importResult.fidelity.effectsBaked > 0 &&
                            `${importResult.fidelity.effectsBaked} efeito(s)`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                </div>
              </div>

              <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-studio-border bg-studio-surface p-2.5">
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

              {importResult.fonts && importResult.fonts.length > 0 && (() => {
                const attentionCount = importResult.fonts.filter(
                  (f) => f.status === 'fallback' || f.status === 'glyph-gap'
                ).length;
                return (
                  <div className="rounded-xl border border-studio-border bg-studio-surface">
                    <div className="flex items-center justify-between gap-2 border-b border-studio-border px-3 py-2">
                      <span className="text-[11px] font-bold text-studio-text">
                        Fontes detectadas ({importResult.fonts.length})
                      </span>
                      <span
                        className={`text-[11px] tabular-nums ${
                          attentionCount > 0 ? 'font-medium text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        {attentionCount > 0
                          ? `${attentionCount} para revisar`
                          : 'Todas compatíveis'}
                      </span>
                    </div>

                    {fontActionError && (
                      <div className="border-b border-studio-border bg-red-500/10 px-3 py-2 text-[11px] text-red-400">
                        {fontActionError}
                      </div>
                    )}

                    <div className="max-h-56 divide-y divide-studio-border overflow-y-auto">
                      {importResult.fonts.map((fontEntry) => {
                        const needsReview =
                          fontEntry.status === 'fallback' || fontEntry.status === 'glyph-gap';
                        const isUploading = uploadingFontKey === fontEntry.psdFontName;
                        return (
                          <div
                            key={fontEntry.psdFontName}
                            className="space-y-2 px-3 py-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  {needsReview && (
                                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                                  )}
                                  <span className="truncate text-xs font-semibold text-studio-text">
                                    {fontEntry.psdFontName}
                                  </span>
                                  <span className="shrink-0 tabular-nums text-[10px] text-studio-muted">
                                    · {fontEntry.layerCount} cam.
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[10px] text-studio-muted">
                                  {fontEntry.status === 'exact'
                                    ? `Embutida · ${fontEntry.mappedLabel}`
                                    : fontEntry.status === 'user'
                                      ? `Aplicada · ${fontEntry.mappedLabel}`
                                      : fontEntry.reason ??
                                        `Substituta automática · ${fontEntry.mappedLabel}`}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <select
                                value={fontEntry.mappedFont}
                                aria-label={`Substituir fonte ${fontEntry.psdFontName}`}
                                onChange={(e) =>
                                  applyFontChoiceToResult(
                                    fontEntry.psdFontName,
                                    e.target.value as StudioFontFamily
                                  )
                                }
                                className="h-10 min-w-0 flex-1 rounded-lg border border-studio-border bg-studio-panel px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none sm:h-9"
                              >
                                {userFonts.length > 0 && (
                                  <optgroup label="Minhas fontes (offline)">
                                    {userFonts.map((uf) => (
                                      <option key={uf.id} value={uf.id}>
                                        {uf.label}
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                                <optgroup label="Fontes do Studio">
                                  {STUDIO_FONTS.map((sf) => (
                                    <option key={sf.id} value={sf.id}>
                                      {sf.label}
                                    </option>
                                  ))}
                                </optgroup>
                              </select>

                              <label className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-elevated px-3 text-[11px] font-semibold text-studio-text transition-colors hover:border-blue-500/60 sm:h-9">
                                {isUploading ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />
                                ) : (
                                  <Upload className="h-3.5 w-3.5 text-blue-500" />
                                )}
                                <span>{isUploading ? 'Enviando...' : 'Subir fonte'}</span>
                                <input
                                  type="file"
                                  accept=".ttf,.otf,.woff2,.woff"
                                  className="sr-only"
                                  disabled={isUploading}
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      void handleUploadFontForPsd(fontEntry.psdFontName, file);
                                    }
                                    e.currentTarget.value = '';
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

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

          {/* Template Pack Batch Success State */}
          {packResult && (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-studio-text">
                    {packResult.zipParts.length > 1
                      ? `Pacote dividido em ${packResult.zipParts.length} ZIPs de até 29 MB (${packResult.catalog.totalTemplates} template(s) · ${formatBytesCompact(packResult.totalSizeBytes)})`
                      : `Pacote Base pronto (${packResult.catalog.totalTemplates} template(s) · ${formatBytesCompact(packResult.totalSizeBytes)})`}
                  </p>
                  <p className="truncate text-[11px] text-studio-muted">
                    Cada ZIP é independente (WebPs, manifest.json com fontes PSD, templates-registry.ts e README)
                  </p>
                  {(packResult.discardedCount ?? 0) > 0 && (
                    <p className="mt-0.5 text-[11px] text-emerald-400/90">
                      {packResult.discardedCount} arquivo(s) não-PSD descartado(s) do ZIP · usado apenas .PSD
                    </p>
                  )}
                </div>
              </div>

              {packResult.zipParts.length > 1 && (
                <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-blue-500/30 bg-blue-500/5 p-2.5">
                  {packResult.zipParts.map((part) => (
                    <div
                      key={part.fileName}
                      className="flex items-center justify-between gap-2 rounded-lg bg-studio-panel px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-studio-text">
                          Parte {part.partIndex}/{part.totalParts} · {part.templateCount} template(s)
                        </p>
                        <p className="truncate text-[10px] text-studio-muted">
                          {part.fileName} ({formatBytesCompact(part.sizeBytes)})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadBlueprintBlob(part.blob, part.fileName)}
                        className="shrink-0 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
                      >
                        Baixar
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-studio-border bg-studio-surface p-2.5">
                {packResult.catalog.templates.map((t) => (
                  <div
                    key={t.slug}
                    className="flex items-center justify-between gap-2 rounded-lg bg-studio-panel px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="min-w-0 truncate font-medium text-studio-text">
                      {t.title}
                    </span>
                    <span className="shrink-0 tabular-nums text-studio-muted">
                      {t.width}×{t.height} ({t.format}) · {t.layers.length} cam.
                    </span>
                  </div>
                ))}
              </div>

              {packResult.errors.length > 0 && (
                <div className="space-y-1 rounded-xl border border-amber-500/35 bg-amber-500/10 p-2.5 text-[11px] text-amber-400">
                  <p className="font-semibold">Ignorado(s) ({packResult.errors.length}):</p>
                  {packResult.errors.map((e, i) => (
                    <p key={i} className="truncate">
                      {e.fileName}: {e.message}
                    </p>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => downloadAllZipParts(packResult)}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-2.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Package className="h-3.5 w-3.5" />
                  {packResult.zipParts.length > 1
                    ? `Todos (${packResult.zipParts.length} ZIPs)`
                    : 'Pacote .ZIP'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadBlueprintBlob(packResult.pdfBlob, packResult.pdfFileName)}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated px-2.5 text-xs font-semibold text-studio-text hover:border-blue-500/60"
                >
                  <FileDown className="h-3.5 w-3.5" /> Catálogo PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlueprintBlob(packResult.catalogBlob, packResult.catalogFileName)
                  }
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated px-2.5 text-xs font-semibold text-studio-text hover:border-blue-500/60"
                >
                  <FileJson className="h-3.5 w-3.5" /> catalog.json
                </button>
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="w-full rounded-lg py-1.5 text-xs font-medium text-studio-muted hover:text-studio-text"
              >
                Converter outro lote
              </button>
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
                  {(blueprintResult.discardedCount ?? 0) > 0 && (
                    <p className="mt-0.5 text-[11px] text-emerald-400/90">
                      {blueprintResult.discardedCount} arquivo(s) não-PSD descartado(s) do ZIP · usado apenas .PSD
                    </p>
                  )}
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
                  onClick={() =>
                    downloadBlueprintBlob(blueprintResult.pdfBlob, blueprintResult.pdfFileName)
                  }
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <FileDown className="h-4 w-4" /> Baixar PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBlueprintBlob(blueprintResult.jsonBlob, blueprintResult.jsonFileName)
                  }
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
