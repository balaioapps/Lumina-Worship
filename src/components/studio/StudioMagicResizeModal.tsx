import { useEffect, useState } from 'react';
import { Check, Copy, Maximize2, RefreshCw, Sparkles, X } from 'lucide-react';
import { STUDIO_FORMAT_ORDER, getStudioFormatMeta } from '../../lib/studioFormats';
import { getArtPages } from '../../lib/studioPages';
import type { StudioArt, StudioFormat } from '../../types/studio';

interface StudioMagicResizeModalProps {
  open: boolean;
  art: StudioArt | null;
  onClose: () => void;
  onConvertInPlace: (targetFormat: StudioFormat) => void;
  onCreateMagicCopies: (targetFormats: StudioFormat[]) => void;
}

export function StudioMagicResizeModal({
  open,
  art,
  onClose,
  onConvertInPlace,
  onCreateMagicCopies,
}: StudioMagicResizeModalProps) {
  const [selected, setSelected] = useState<StudioFormat[]>([]);

  useEffect(() => {
    if (!open || !art) return;
    // Default select the primary complementary formats
    const defaults = STUDIO_FORMAT_ORDER.filter((f) => f !== art.format);
    setSelected(defaults.slice(0, 2));
  }, [open, art]);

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

  if (!open || !art) return null;

  const pageCount = getArtPages(art).length;
  const toggleFormat = (fmt: StudioFormat) => {
    setSelected((prev) =>
      prev.includes(fmt) ? prev.filter((f) => f !== fmt) : [...prev, fmt]
    );
  };

  const singleDifferentTarget =
    selected.length === 1 && selected[0] !== art.format ? selected[0] : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-surface shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-studio-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/15 text-blue-500">
              <Maximize2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-studio-text">
                Redimensionamento Mágico
              </h2>
              <p className="text-[11px] text-studio-muted">
                Adapte automaticamente para Feed, Story e Telão preservando proporções.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-md text-studio-muted hover:bg-studio-bg hover:text-studio-text"
            title="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {/* 1-Click Kits */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-medium text-studio-muted">Kits rápidos:</span>
            <button
              type="button"
              onClick={() => setSelected(['4:5', '9:16'])}
              className="rounded-md border border-studio-border bg-studio-bg px-2.5 py-1 text-[11px] font-medium text-studio-text transition-colors hover:border-blue-500"
            >
              Instagram (4:5 + 9:16)
            </button>
            <button
              type="button"
              onClick={() => setSelected(['4:5', '9:16', '16:9'])}
              className="rounded-md border border-studio-border bg-studio-bg px-2.5 py-1 text-[11px] font-medium text-studio-text transition-colors hover:border-blue-500"
            >
              Kit Igreja (Feed + Story + Telão)
            </button>
            <button
              type="button"
              onClick={() => setSelected(STUDIO_FORMAT_ORDER.filter((f) => f !== art.format))}
              className="rounded-md border border-studio-border bg-studio-bg px-2.5 py-1 text-[11px] font-medium text-studio-text transition-colors hover:border-blue-500"
            >
              Todos os outros ({STUDIO_FORMAT_ORDER.length - 1})
            </button>
          </div>

          {/* Format Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            {STUDIO_FORMAT_ORDER.map((fmt) => {
              const meta = getStudioFormatMeta(fmt);
              const isCurrent = art.format === fmt;
              const isChecked = selected.includes(fmt);

              // Proportional mini preview box
              const maxBox = 30;
              const boxW = meta.ratio >= 1 ? maxBox : Math.round(maxBox * meta.ratio);
              const boxH = meta.ratio >= 1 ? Math.round(maxBox / meta.ratio) : maxBox;

              return (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => toggleFormat(fmt)}
                  className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                    isChecked
                      ? 'border-blue-500 bg-blue-600/10'
                      : 'border-studio-border bg-studio-bg hover:border-blue-500/60'
                  }`}
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-studio-surface">
                    <div
                      className={`rounded-[3px] border-2 ${
                        isChecked ? 'border-blue-500 bg-blue-500/20' : 'border-studio-muted/60'
                      }`}
                      style={{ width: boxW, height: boxH }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-studio-text">
                        {meta.label}
                      </span>
                      {isCurrent && (
                        <span className="text-[10px] font-medium text-studio-muted">· Atual</span>
                      )}
                    </div>
                    <div className="text-[10px] text-studio-muted tabular-nums">
                      {meta.width}×{meta.height} · {meta.channelHint}
                    </div>
                  </div>
                  <div
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      isChecked
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-studio-border bg-studio-surface'
                    }`}
                  >
                    {isChecked && <Check className="h-3 w-3" />}
                  </div>
                </button>
              );
            })}
          </div>

          {pageCount > 1 && (
            <div className="flex items-center gap-2 rounded-lg border border-studio-border bg-studio-bg px-3 py-2 text-[11px] text-studio-muted">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-blue-500" />
              <span>
                Carrossel detectado: todas as <strong className="text-studio-text tabular-nums">{pageCount}</strong> páginas serão redimensionadas juntas.
              </span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-studio-border bg-studio-bg/60 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-studio-border bg-studio-surface px-3 py-1.5 text-xs font-medium text-studio-muted hover:text-studio-text"
          >
            Cancelar
          </button>

          <div className="flex items-center gap-2">
            {singleDifferentTarget && (
              <button
                type="button"
                onClick={() => {
                  onConvertInPlace(singleDifferentTarget);
                  onClose();
                }}
                className="flex items-center gap-1.5 rounded-md border border-studio-border bg-studio-surface px-3 py-1.5 text-xs font-medium text-studio-text hover:border-blue-500"
              >
                <RefreshCw className="h-3.5 w-3.5 text-blue-500" />
                Converter esta arte
              </button>
            )}
            <button
              type="button"
              disabled={selected.length === 0}
              onClick={() => {
                onCreateMagicCopies(selected);
                onClose();
              }}
              className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Copy className="h-3.5 w-3.5" />
              {selected.length <= 1
                ? 'Criar cópia mágica'
                : `Criar ${selected.length} cópias mágicas`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
