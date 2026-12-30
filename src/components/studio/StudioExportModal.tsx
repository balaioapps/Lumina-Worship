import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, FileDown, Image as ImageIcon, Loader2, X } from 'lucide-react';
import {
  buildStudioExportFilename,
  copyStudioCanvasToClipboard,
  downloadStudioExportBlob,
  formatExportBytes,
  getStudioExportDimensions,
  renderStudioArtExport,
  type RenderedStudioExport,
  type StudioExportMode,
  type StudioExportScale,
} from '../../lib/studioExporter';
import { getStudioArtDimensions } from '../../lib/studioFormats';
import { buildArtForPage, getArtPages } from '../../lib/studioPages';
import { exportStudioProjectBundle } from '../../lib/studioProjectFile';
import type { StudioArt } from '../../types/studio';
import type { InstagramConfig, PixOfferConfig } from '../../types/worship';

interface StudioExportModalProps {
  open: boolean;
  art: StudioArt | null;
  pixConfig: PixOfferConfig;
  instagramConfig: InstagramConfig;
  churchLogoId: string | null;
  onClose: () => void;
  onFlash?: (msg: string) => void;
}

const EXPORT_OPTIONS: Array<{
  mode: StudioExportMode;
  title: string;
  desc: string;
}> = [
  {
    mode: 'png',
    title: 'PNG Alta Nitidez',
    desc: 'Máxima qualidade para textos e redes sociais',
  },
  {
    mode: 'png-transparent',
    title: 'PNG Transparente',
    desc: 'Sem fundo, ideal para sobrepor em outras artes',
  },
  {
    mode: 'jpeg',
    title: 'JPG Leve (WhatsApp)',
    desc: 'Arquivo menor para enviar rápido nos grupos',
  },
];

export function StudioExportModal({
  open,
  art,
  pixConfig,
  instagramConfig,
  churchLogoId,
  onClose,
  onFlash,
}: StudioExportModalProps) {
  const [mode, setMode] = useState<StudioExportMode>('png');
  const [scale, setScale] = useState<StudioExportScale>(1);
  const [exportScope, setExportScope] = useState<'current' | 'all'>('current');
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [rendered, setRendered] = useState<RenderedStudioExport | null>(null);
  const prevUrlRef = useRef<string>('');
  const prevCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const openRef = useRef<boolean>(open);
  openRef.current = open;
  const copiedTimerRef = useRef<number | null>(null);

  const releaseCanvasRef = () => {
    if (prevCanvasRef.current) {
      prevCanvasRef.current.width = 0;
      prevCanvasRef.current.height = 0;
      prevCanvasRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !art) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setCopied(false);

    void renderStudioArtExport({
      art,
      mode,
      scale,
      pixConfig,
      instagramConfig,
      churchLogoId,
    })
      .then((res) => {
        if (cancelled) {
          res.canvas.width = 0;
          res.canvas.height = 0;
          return;
        }
        const nextUrl = URL.createObjectURL(res.blob);
        if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
        prevUrlRef.current = nextUrl;
        releaseCanvasRef();
        prevCanvasRef.current = res.canvas;
        setRendered(res);
        setPreviewUrl(nextUrl);
      })
      .catch((err) => {
        if (cancelled) return;
        releaseCanvasRef();
        setRendered(null);
        setError(err instanceof Error ? err.message : 'Falha ao renderizar a imagem.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, art, mode, scale, pixConfig, instagramConfig, churchLogoId]);

  useEffect(() => {
    if (!open) {
      setBatchProgress(null);
      setRendered(null);
      setPreviewUrl('');
      releaseCanvasRef();
      if (prevUrlRef.current) {
        URL.revokeObjectURL(prevUrlRef.current);
        prevUrlRef.current = '';
      }
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = null;
      }
    }
  }, [open]);

  useEffect(() => {
    return () => {
      openRef.current = false;
      releaseCanvasRef();
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = null;
      }
      if (prevUrlRef.current) {
        URL.revokeObjectURL(prevUrlRef.current);
        prevUrlRef.current = '';
      }
    };
  }, []);

  if (!open || !art) return null;

  const formatMeta = getStudioArtDimensions(art);
  const pages = getArtPages(art);
  const hasMultiplePages = pages.length >= 2;
  const dims = getStudioExportDimensions(art.format, scale, art);
  const nativeDims = getStudioExportDimensions(art.format, 1, art);
  const uhdDims = getStudioExportDimensions(art.format, 2, art);
  const filename = buildStudioExportFilename(art.name, art.format, mode, scale, art);

  const handleDownload = async () => {
    if (hasMultiplePages && exportScope === 'all') {
      setError(null);
      setBatchProgress({ current: 0, total: pages.length });
      try {
        for (let i = 0; i < pages.length; i++) {
          if (!openRef.current) return;
          setBatchProgress({ current: i + 1, total: pages.length });
          const pageArt = buildArtForPage(art, pages[i]);
          const res = await renderStudioArtExport({
            art: pageArt,
            mode,
            scale,
            pixConfig,
            instagramConfig,
            churchLogoId,
          });
          res.canvas.width = 0;
          res.canvas.height = 0;
          if (!openRef.current) return;
          const num = String(i + 1).padStart(2, '0');
          downloadStudioExportBlob(res.blob, `${art.name}-slide-${num}`, art.format, mode, scale, art);
          if (i < pages.length - 1) {
            await new Promise((r) => window.setTimeout(r, 260));
          }
        }
        if (openRef.current) {
          onFlash?.(`${pages.length} slides exportados em sequência!`);
        }
      } catch (err) {
        if (openRef.current) {
          setError(err instanceof Error ? err.message : 'Falha ao exportar slides do carrossel.');
        }
      } finally {
        if (openRef.current) {
          setBatchProgress(null);
        }
      }
      return;
    }

    if (!rendered) return;
    downloadStudioExportBlob(rendered.blob, art.name, art.format, mode, scale, art);
    onFlash?.(`Imagem baixada: ${filename}`);
  };

  const handleCopy = async () => {
    if (!rendered) return;
    try {
      await copyStudioCanvasToClipboard(rendered.canvas);
      if (!openRef.current) return;
      setCopied(true);
      onFlash?.('Imagem copiada! Cole direto no WhatsApp ou editor.');
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        copiedTimerRef.current = null;
        setCopied(false);
      }, 2400);
    } catch (err) {
      if (!openRef.current) return;
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível copiar a imagem. Use "Baixar imagem".'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-export-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-surface text-studio-text shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-studio-border px-6 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-500/35 bg-blue-500/12 text-blue-600 dark:text-blue-400">
              <ImageIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 id="studio-export-title" className="truncate text-base font-bold text-studio-text">
                Exportar Arte em Alta Resolução
              </h2>
              <p className="truncate text-xs text-studio-muted tabular-nums">
                {art.name} · {dims.width}×{dims.height} {scale === 2 ? 'Ultra-HD' : 'Nativo'} ({formatMeta.label}) · 100% offline
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar exportação"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-studio-muted hover:text-studio-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 overflow-y-auto p-6 md:grid-cols-12">
          {/* Preview */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-studio-border bg-studio-bg p-4 md:col-span-7">
            <div
              className={`relative flex w-full items-center justify-center overflow-hidden rounded-lg border border-studio-border-subtle ${formatMeta.aspectClass} ${
                art.format === '9:16'
                  ? 'max-h-[420px] max-w-[236px]'
                  : art.format === '4:5'
                    ? 'max-h-[400px] max-w-[320px]'
                    : art.format === '1:1'
                      ? 'max-h-[380px] max-w-[380px]'
                      : ''
              }`}
              style={
                mode === 'png-transparent'
                  ? {
                      backgroundImage:
                        'linear-gradient(45deg, #27272a 25%, transparent 25%), linear-gradient(-45deg, #27272a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27272a 75%), linear-gradient(-45deg, transparent 75%, #27272a 75%)',
                      backgroundSize: '18px 18px',
                      backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
                      backgroundColor: '#18181b',
                    }
                  : { backgroundColor: '#07090d' }
              }
            >
              {loading && (
                <div className="flex flex-col items-center gap-2 text-xs text-studio-muted">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
                  <span>Gerando imagem Full HD...</span>
                </div>
              )}
              {!loading && previewUrl && (
                <img
                  src={previewUrl}
                  alt={`Prévia de exportação de ${art.name}`}
                  className="h-full w-full object-contain"
                />
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] text-studio-muted tabular-nums">
              <span>{dims.width}×{dims.height} px</span>
              <span>·</span>
              <span>{rendered ? formatExportBytes(rendered.blob.size) : '—'}</span>
              <span>·</span>
              <span className="max-w-[220px] truncate font-mono">{filename}</span>
            </div>
          </div>

          {/* Options */}
          <div className="flex flex-col justify-between gap-4 md:col-span-5">
            <div className="space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-studio-muted">
                Formato do arquivo
              </div>
              {EXPORT_OPTIONS.map((opt) => {
                const active = mode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => setMode(opt.mode)}
                    className={`w-full rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-blue-500 bg-blue-500/12 text-studio-text'
                        : 'border-studio-border bg-studio-bg text-studio-body hover:border-blue-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-studio-text">{opt.title}</span>
                      {active && <Check className="h-3.5 w-3.5 text-blue-500" />}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-studio-muted">{opt.desc}</p>
                  </button>
                );
              })}

              <div className="pt-2">
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-studio-muted">
                  Resolução de saída
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setScale(1)}
                    className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                      scale === 1
                        ? 'border-blue-500 bg-blue-500/12 text-studio-text'
                        : 'border-studio-border bg-studio-bg text-studio-body hover:border-blue-500/40'
                    }`}
                  >
                    <div className="text-[11px] font-bold">1× Nativo</div>
                    <div className="text-[10px] text-studio-muted tabular-nums">
                      {nativeDims.width}×{nativeDims.height}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScale(2)}
                    className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                      scale === 2
                        ? 'border-blue-500 bg-blue-500/12 text-studio-text'
                        : 'border-studio-border bg-studio-bg text-studio-body hover:border-blue-500/40'
                    }`}
                  >
                    <div className="text-[11px] font-bold">2× Ultra-HD</div>
                    <div className="text-[10px] text-studio-muted tabular-nums">
                      {uhdDims.width}×{uhdDims.height}
                    </div>
                  </button>
                </div>
              </div>

              {hasMultiplePages && (
                <div className="pt-2">
                  <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-studio-muted">
                    Páginas do carrossel
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExportScope('current')}
                      className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                        exportScope === 'current'
                          ? 'border-blue-500 bg-blue-500/12 text-studio-text'
                          : 'border-studio-border bg-studio-bg text-studio-body hover:border-blue-500/40'
                      }`}
                    >
                      <div className="text-[11px] font-bold">Slide atual</div>
                      <div className="text-[10px] text-studio-muted">Somente a página visível</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportScope('all')}
                      className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                        exportScope === 'all'
                          ? 'border-blue-500 bg-blue-500/12 text-studio-text'
                          : 'border-studio-border bg-studio-bg text-studio-body hover:border-blue-500/40'
                      }`}
                    >
                      <div className="text-[11px] font-bold tabular-nums">Todos ({pages.length})</div>
                      <div className="text-[10px] text-studio-muted">Baixar em sequência</div>
                    </button>
                  </div>
                </div>
              )}

              {batchProgress && (
                <div className="space-y-1.5 rounded-lg border border-blue-500/35 bg-blue-500/10 p-2.5">
                  <div className="flex items-center justify-between text-[11px] font-medium text-studio-text tabular-nums">
                    <span>Exportando slide {batchProgress.current} de {batchProgress.total}...</span>
                    <span>{Math.round((batchProgress.current / batchProgress.total) * 100)}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-studio-border">
                    <div
                      className="h-full bg-blue-500 transition-all duration-200"
                      style={{ width: `${(batchProgress.current / batchProgress.total) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-700 dark:text-rose-200">
                  {error}
                </div>
              )}
            </div>

            <div className="space-y-2 border-t border-studio-border pt-3">
              <button
                type="button"
                disabled={Boolean(batchProgress) || (exportScope === 'current' && (loading || !rendered))}
                onClick={() => void handleDownload()}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
              >
                {batchProgress ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Exportando {batchProgress.current}/{batchProgress.total}...
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    {hasMultiplePages && exportScope === 'all'
                      ? `Baixar todos (${pages.length} slides)`
                      : 'Baixar imagem'}
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={loading || !rendered || Boolean(batchProgress)}
                onClick={() => void handleCopy()}
                className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-studio-border bg-studio-elevated px-4 text-xs font-semibold text-studio-text transition-colors hover:bg-studio-hover disabled:opacity-50"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    Copiada! Cole no WhatsApp
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copiar imagem
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={!art || Boolean(batchProgress)}
                onClick={() => {
                  if (!art) return;
                  void exportStudioProjectBundle({
                    id: art.id,
                    draft: art,
                    published: null,
                    publishedAt: null,
                    updatedAt: art.updatedAt,
                  }).then(() => {
                    onFlash?.('Projeto editável (.lumina-art.json) exportado para celular/outro PC.');
                  });
                }}
                className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-studio-border bg-studio-bg px-4 text-xs font-medium text-studio-body transition-colors hover:border-blue-500 hover:text-studio-text disabled:opacity-50"
              >
                <FileDown className="h-3.5 w-3.5 text-blue-500" />
                Salvar projeto editável (.lumina-art)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
