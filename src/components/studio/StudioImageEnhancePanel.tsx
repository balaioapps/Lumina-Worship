import { useEffect, useState } from 'react';
import { Loader2, Maximize2, RotateCcw } from 'lucide-react';
import {
  STUDIO_PHOTO_ENHANCE_PRESETS,
  computeUpscaleTarget,
  upscaleImageOfflineToMedia,
  type StudioGrainSize,
  type StudioPhotoEnhancePreset,
  type UpscaleProgress,
} from '../../lib/studioImageEnhance';
import { resolveMediaSourceForProcessing } from '../../lib/studioAiCutout';
import type { StudioLayer } from '../../types/studio';

interface StudioImageEnhancePanelProps {
  layer: StudioLayer;
  compact?: boolean;
  onUpdateLayer: (updater: (layer: StudioLayer) => StudioLayer, commit?: boolean) => void;
}

const GRAIN_SIZES: Array<{ id: StudioGrainSize; label: string }> = [
  { id: 'fine', label: 'Fino' },
  { id: 'medium', label: 'Médio' },
  { id: 'cinema', label: 'Cinema' },
];

export function StudioImageEnhancePanel({
  layer,
  compact = false,
  onUpdateLayer,
}: StudioImageEnhancePanelProps) {
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [upscalingFactor, setUpscalingFactor] = useState<2 | 4 | null>(null);
  const [upscaleProgress, setUpscaleProgress] = useState<UpscaleProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sharpen = Math.round(layer.imageSharpen ?? 0);
  const denoise = Math.round(layer.imageDenoise ?? 0);
  const grain = Math.round(layer.imageGrain ?? 0);
  const grainSize: StudioGrainSize = layer.imageGrainSize ?? 'fine';
  const grainMono = layer.imageGrainMono !== false;

  useEffect(() => {
    let cancelled = false;
    if (!layer.mediaId) {
      setDims(null);
      return;
    }
    void (async () => {
      try {
        const src = await resolveMediaSourceForProcessing(layer.mediaId);
        const isBlob = typeof src !== 'string';
        const url = isBlob ? URL.createObjectURL(src) : src;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (!cancelled) {
            setDims({ w: img.naturalWidth || img.width, h: img.naturalHeight || img.height });
          }
          if (isBlob) URL.revokeObjectURL(url);
        };
        img.onerror = () => {
          if (isBlob) URL.revokeObjectURL(url);
        };
        img.src = url;
      } catch {
        if (!cancelled) setDims(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [layer.mediaId]);

  const applyPreset = (p: StudioPhotoEnhancePreset) => {
    onUpdateLayer(
      (prev) => ({
        ...prev,
        imageSharpen: p.sharpen,
        imageDenoise: p.denoise,
        imageGrain: p.grain,
        imageGrainSize: p.grainSize,
        imageGrainMono: p.grainMono,
      }),
      true
    );
  };

  const handleUpscale = async (factor: 2 | 4) => {
    if (!layer.mediaId || upscalingFactor) return;
    setErrorMsg(null);
    setUpscalingFactor(factor);
    try {
      const source = await resolveMediaSourceForProcessing(layer.mediaId);
      const res = await upscaleImageOfflineToMedia({
        source,
        factor,
        layerName: layer.name,
        preserveAlpha: Boolean(layer.imageCutoutApplied),
        onProgress: setUpscaleProgress,
      });
      onUpdateLayer(
        (prev) => ({
          ...prev,
          imageOriginalMediaId: prev.imageOriginalMediaId ?? prev.mediaId ?? null,
          mediaId: res.mediaId,
          imageUpscaleFactor: factor,
        }),
        true
      );
      setDims({ w: res.width, h: res.height });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao ampliar imagem.');
    } finally {
      setUpscalingFactor(null);
      setUpscaleProgress(null);
    }
  };

  const handleRevertOriginal = () => {
    if (!layer.imageOriginalMediaId) return;
    onUpdateLayer(
      (prev) => ({
        ...prev,
        mediaId: prev.imageOriginalMediaId ?? prev.mediaId,
        imageOriginalMediaId: null,
        imageCutoutApplied: false,
        imageUpscaleFactor: undefined,
      }),
      true
    );
  };

  const target2x = dims ? computeUpscaleTarget(dims.w, dims.h, 2) : null;
  const target4x = dims ? computeUpscaleTarget(dims.w, dims.h, 4) : null;
  const controlH = compact ? 'h-8' : 'h-10';

  return (
    <div className="space-y-3">
      {/* 1-tap Presets */}
      <div className="space-y-1.5">
        <span className="block text-[11px] font-semibold text-studio-muted">
          Pré-ajustes rápidos
        </span>
        <div className="flex flex-wrap gap-1.5">
          {STUDIO_PHOTO_ENHANCE_PRESETS.map((p) => {
            const active =
              sharpen === p.sharpen &&
              denoise === p.denoise &&
              grain === p.grain &&
              grainSize === p.grainSize;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                className={`whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-medium transition-colors ${controlH} ${
                  active
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-studio-border bg-studio-surface text-studio-text hover:border-blue-500/50'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Real-time sliders */}
      <div className="space-y-2.5 border-t border-studio-border pt-2.5">
        <label className="block space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-studio-text">Nitidez</span>
            <span className="tabular-nums text-studio-muted">{sharpen}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={sharpen}
            onChange={(e) =>
              onUpdateLayer((l) => ({ ...l, imageSharpen: Number(e.target.value) }), false)
            }
            onPointerUp={() => onUpdateLayer((l) => l, true)}
            className="h-2 w-full accent-blue-500"
          />
        </label>

        <label className="block space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-studio-text">Redução de ruído</span>
            <span className="tabular-nums text-studio-muted">{denoise}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={denoise}
            onChange={(e) =>
              onUpdateLayer((l) => ({ ...l, imageDenoise: Number(e.target.value) }), false)
            }
            onPointerUp={() => onUpdateLayer((l) => l, true)}
            className="h-2 w-full accent-blue-500"
          />
        </label>

        <div className="space-y-2">
          <label className="block space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-studio-text">Granulação (Filme)</span>
              <span className="tabular-nums text-studio-muted">{grain}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={grain}
              onChange={(e) =>
                onUpdateLayer((l) => ({ ...l, imageGrain: Number(e.target.value) }), false)
              }
              onPointerUp={() => onUpdateLayer((l) => l, true)}
              className="h-2 w-full accent-blue-500"
            />
          </label>

          {grain > 0 && (
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-1 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-0.5">
                {GRAIN_SIZES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      onUpdateLayer((l) => ({ ...l, imageGrainSize: s.id }), true)
                    }
                    className={`flex-1 whitespace-nowrap rounded-md px-2 text-[11px] font-medium transition-colors ${
                      compact ? 'h-6' : 'h-8'
                    } ${
                      grainSize === s.id
                        ? 'bg-blue-600 text-white'
                        : 'text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateLayer((l) => ({ ...l, imageGrainMono: !(l.imageGrainMono !== false) }), true)
                }
                className={`shrink-0 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-text ${
                  compact ? 'h-7' : 'h-9'
                }`}
              >
                {grainMono ? 'P&B' : 'Cor'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Offline Progressive Upscaling 2x / 4x */}
      <div className="space-y-2 border-t border-studio-border pt-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[11px] font-semibold text-studio-text">
            Upscaling offline
          </span>
          {dims && (
            <span className="tabular-nums text-[10px] text-studio-muted">
              Atual: {dims.w}×{dims.h} px
              {layer.imageUpscaleFactor ? ` · ${layer.imageUpscaleFactor}x` : ''}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!layer.mediaId || upscalingFactor !== null}
            onClick={() => void handleUpscale(2)}
            className={`flex flex-col items-center justify-center rounded-xl border border-studio-border bg-studio-surface px-2 py-2 text-center transition-colors hover:border-blue-500/60 disabled:opacity-45 ${
              compact ? 'min-h-[44px]' : 'min-h-[52px]'
            }`}
          >
            <span className="flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-studio-text">
              {upscalingFactor === 2 ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5 text-blue-500" />
              )}
              Ampliar 2x
            </span>
            {target2x && (
              <span className="mt-0.5 tabular-nums text-[10px] text-studio-muted">
                {target2x.width}×{target2x.height}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={!layer.mediaId || upscalingFactor !== null}
            onClick={() => void handleUpscale(4)}
            className={`flex flex-col items-center justify-center rounded-xl border border-studio-border bg-studio-surface px-2 py-2 text-center transition-colors hover:border-blue-500/60 disabled:opacity-45 ${
              compact ? 'min-h-[44px]' : 'min-h-[52px]'
            }`}
          >
            <span className="flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-studio-text">
              {upscalingFactor === 4 ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5 text-blue-500" />
              )}
              Ampliar 4x
            </span>
            {target4x && (
              <span className="mt-0.5 tabular-nums text-[10px] text-studio-muted">
                {target4x.width}×{target4x.height}
                {target4x.clamped ? ' (máx)' : ''}
              </span>
            )}
          </button>
        </div>

        {upscalingFactor && upscaleProgress && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-studio-muted">
              <span className="truncate">{upscaleProgress.label}</span>
              <span className="tabular-nums">{upscaleProgress.percent}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-studio-elevated">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-150"
                style={{ width: `${Math.max(8, upscaleProgress.percent)}%` }}
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <p className="rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-400">
            {errorMsg}
          </p>
        )}

        {layer.imageOriginalMediaId && (
          <button
            type="button"
            onClick={handleRevertOriginal}
            disabled={upscalingFactor !== null}
            className={`flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface text-xs font-medium text-studio-muted hover:text-studio-text ${controlH}`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restaurar foto original
          </button>
        )}
      </div>
    </div>
  );
}
