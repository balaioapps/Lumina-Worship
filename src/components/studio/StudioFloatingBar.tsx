import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Image as ImageIcon,
  Layers,
  Loader2,
  Minus,
  MoreHorizontal,
  Paintbrush,
  Palette,
  ClipboardPaste,
  Pencil,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Type,
  Wand2,
  X,
} from 'lucide-react';
import { STUDIO_FONTS, resolveStudioFontCss } from '../../data/studioFonts';
import {
  loadAiCutoutQuality,
  resolveMediaSourceForProcessing,
  runAiBackgroundRemoval,
  saveAiCutoutQuality,
  type AiCutoutProgress,
  type AiCutoutQuality,
} from '../../lib/studioAiCutout';
import { getClampedLayerBoxPct } from '../../lib/studioHitTest';
import type { StudioCutoutMode, StudioFontFamily, StudioLayer } from '../../types/studio';
import { StudioImageEnhancePanel } from './StudioImageEnhancePanel';

type FloatingSubpanel = 'none' | 'color' | 'font' | 'opacity' | 'cutout' | 'enhance' | 'more';

export interface StudioCutoutPatch {
  imageAutoCutout?: boolean;
  imageCutoutMode?: StudioCutoutMode;
  imageCutoutTolerance?: number;
  imageCutoutSoftness?: number;
  imageCutoutColor?: string;
}

export interface StudioFloatingBarProps {
  layer: StudioLayer;
  stageElement: HTMLElement | null;
  /** True while user is dragging, resizing, rotating or pinch-scaling */
  isInteracting: boolean;
  /** Palette swatches extracted from current art + brand */
  quickPalette: string[];
  /** Compact sizing for desktop mouse users vs 44px touch targets on mobile */
  compact?: boolean;
  /** Bottom viewport offset (e.g. mobile bottom toolbar height) so bar never collides */
  safeBottomPx?: number;
  /** Top viewport offset (e.g. sticky top bar height) */
  safeTopPx?: number;
  onEditText?: () => void;
  onConvertPsdText?: () => void;
  onStepFontSize?: (deltaCqw: number) => void;
  onChangeColor?: (hex: string) => void;
  onChangeFont?: (font: StudioFontFamily) => void;
  onChangeOpacity?: (opacity: number) => void;
  onReplaceImage?: () => void;
  onToggleCutout?: () => void;
  onUpdateCutout?: (patch: StudioCutoutPatch) => void;
  onOpenCutoutBrush?: () => void;
  onUpdateLayer?: (updater: (l: StudioLayer) => StudioLayer, commit?: boolean) => void;
  onMoveOrder?: (dir: 'up' | 'down') => void;
  onDuplicate?: () => void;
  onCopyStyle?: () => void;
  onPasteStyle?: () => void;
  hasCopiedStyle?: boolean;
  onDelete?: () => void;
  onOpenMask?: () => void;
  onOpenLayers?: () => void;
  onOpenMoreSheet?: (section: 'font' | 'color' | 'effects' | 'edit') => void;
}

export function StudioFloatingBar({
  layer,
  stageElement,
  isInteracting,
  quickPalette,
  compact = false,
  safeBottomPx = 76,
  safeTopPx = 56,
  onEditText,
  onConvertPsdText,
  onStepFontSize,
  onChangeColor,
  onChangeFont,
  onChangeOpacity,
  onReplaceImage,
  onToggleCutout,
  onUpdateCutout,
  onOpenCutoutBrush,
  onUpdateLayer,
  onMoveOrder,
  onDuplicate,
  onCopyStyle,
  onPasteStyle,
  hasCopiedStyle = false,
  onDelete,
  onOpenMask,
  onOpenLayers,
  onOpenMoreSheet,
}: StudioFloatingBarProps) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const [subpanel, setSubpanel] = useState<FloatingSubpanel>('none');
  const [aiRunning, setAiRunning] = useState(false);
  const [aiProgress, setAiProgress] = useState<AiCutoutProgress | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiQuality, setAiQuality] = useState<AiCutoutQuality>(() => loadAiCutoutQuality());
  const [showClassicCutout, setShowClassicCutout] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number; flipBelow: boolean }>({
    left: 16,
    top: safeTopPx + 10,
    flipBelow: false,
  });

  // Reset inline subpanel when switching to a different layer
  useEffect(() => {
    setSubpanel('none');
    setAiError(null);
    setAiProgress(null);
    setShowClassicCutout(false);
  }, [layer.id]);

  // Keep bar smoothly anchored near the selected layer and clamped inside viewport bounds
  useLayoutEffect(() => {
    if (isInteracting || !stageElement) return;

    const updatePos = () => {
      const stageRect = stageElement.getBoundingClientRect();
      if (stageRect.width < 10 || stageRect.height < 10) return;

      const box = getClampedLayerBoxPct(layer);
      const layerLeft = stageRect.left + (box.left / 100) * stageRect.width;
      const layerRight = stageRect.left + (box.right / 100) * stageRect.width;
      const layerTop = stageRect.top + (box.top / 100) * stageRect.height;
      const layerBottom = stageRect.top + (box.bottom / 100) * stageRect.height;
      const layerCx = (layerLeft + layerRight) / 2;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const barEl = barRef.current;
      const barW = Math.min(vw - 16, barEl?.offsetWidth || (compact ? 360 : 340));
      const barH = barEl?.offsetHeight || (compact ? 44 : 52);

      const gap = 14;
      const minTop = Math.max(8, safeTopPx + 6);
      const maxTop = Math.max(minTop, vh - safeBottomPx - barH - 8);

      let flipBelow = false;
      let top = layerTop - barH - gap;
      if (top < minTop) {
        const below = layerBottom + gap;
        if (below + barH <= vh - safeBottomPx - 8) {
          top = below;
          flipBelow = true;
        } else {
          // Oversized layer covering the viewport: pin cleanly inside top safe band
          top = Math.max(minTop, Math.min(maxTop, stageRect.top + 10));
          flipBelow = true;
        }
      } else if (top > maxTop) {
        top = maxTop;
      }

      const left = Math.max(8, Math.min(vw - barW - 8, layerCx - barW / 2));
      const nextLeft = Math.round(left);
      const nextTop = Math.round(top);
      setPos((prev) =>
        prev.left === nextLeft && prev.top === nextTop && prev.flipBelow === flipBelow
          ? prev
          : { left: nextLeft, top: nextTop, flipBelow }
      );
    };

    updatePos();
    const raf = window.requestAnimationFrame(updatePos);
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', updatePos, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', updatePos, true);
    };
  }, [
    layer,
    stageElement,
    isInteracting,
    subpanel,
    compact,
    safeBottomPx,
    safeTopPx,
  ]);

  if (isInteracting || !stageElement) return null;

  const isTextLike = layer.kind === 'text' || layer.kind === 'badge';
  const isImage = layer.kind === 'image';
  const hasColor = layer.kind !== 'image' && layer.kind !== 'video';
  const currentColor =
    layer.kind === 'shape'
      ? layer.style.bgColor ?? layer.style.color ?? '#3b82f6'
      : layer.style.textGradient?.[0] ?? layer.style.color ?? '#ffffff';
  const curFontSize = Math.round((layer.style.fontSizeCqw ?? 5) * 10) / 10;

  const btnH = compact ? 'h-8 px-2.5 text-[11px]' : 'h-11 px-3 text-xs';
  const iconBtn = compact ? 'h-8 w-8' : 'h-11 w-11';

  const stop = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      ref={barRef}
      role="toolbar"
      aria-label={`Atalhos rápidos de ${layer.name}`}
      onPointerDown={stop}
      onClick={stop}
      onDoubleClick={stop}
      style={{
        position: 'fixed',
        left: `${pos.left}px`,
        top: `${pos.top}px`,
        maxWidth: 'calc(100vw - 16px)',
        zIndex: 85,
      }}
      className="flex flex-col gap-1.5 transition-[opacity,transform] duration-150 ease-out"
    >
      {/* Inline Compact Subpanel (opens above or below the main bar without hiding the canvas) */}
      {subpanel !== 'none' && !pos.flipBelow && (
        <div className="rounded-2xl border border-white/15 bg-zinc-950/94 p-2 text-white shadow-2xl backdrop-blur-md">
          {renderSubpanel()}
        </div>
      )}

      {/* Main Single-Line Contextual Toolbar */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-white/15 bg-zinc-950/92 p-1 text-white shadow-2xl backdrop-blur-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {isTextLike && onEditText && (
          <button
            type="button"
            onClick={onEditText}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 font-semibold text-white transition-colors hover:bg-blue-500 active:scale-[0.97] ${btnH}`}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Editar</span>
          </button>
        )}

        {isImage && layer.psdTextData && onConvertPsdText && (
          <button
            type="button"
            onClick={onConvertPsdText}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 font-semibold text-white transition-colors hover:bg-blue-500 active:scale-[0.97] ${btnH}`}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Editar texto</span>
          </button>
        )}

        {isImage && onReplaceImage && (
          <button
            type="button"
            onClick={onReplaceImage}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl font-semibold transition-colors active:scale-[0.97] ${btnH} ${
              layer.psdTextData && onConvertPsdText
                ? 'bg-white/8 text-white/90 hover:bg-white/14'
                : 'bg-blue-600 text-white hover:bg-blue-500'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>{layer.psdTextData && onConvertPsdText ? 'Trocar' : 'Trocar foto'}</span>
          </button>
        )}

        {isTextLike && onStepFontSize && (
          <div className="flex shrink-0 items-center rounded-xl bg-white/8">
            <button
              type="button"
              aria-label="Diminuir fonte"
              onClick={() => onStepFontSize(-0.4)}
              className={`flex items-center justify-center rounded-l-xl text-white/90 hover:bg-white/12 active:scale-95 ${iconBtn}`}
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[2.1rem] text-center font-mono text-[10px] font-semibold tabular-nums text-white/80">
              {curFontSize.toFixed(1)}
            </span>
            <button
              type="button"
              aria-label="Aumentar fonte"
              onClick={() => onStepFontSize(0.4)}
              className={`flex items-center justify-center rounded-r-xl text-white/90 hover:bg-white/12 active:scale-95 ${iconBtn}`}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {hasColor && onChangeColor && (
          <button
            type="button"
            onClick={() => setSubpanel((v) => (v === 'color' ? 'none' : 'color'))}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl font-medium transition-colors ${btnH} ${
              subpanel === 'color' ? 'bg-white/18 text-white' : 'bg-white/8 text-white/90 hover:bg-white/14'
            }`}
          >
            <span
              className="h-4 w-4 rounded-full border border-white/40 shadow-inner"
              style={{ backgroundColor: currentColor }}
            />
            <span>Cor</span>
          </button>
        )}

        {isTextLike && onChangeFont && (
          <button
            type="button"
            onClick={() => setSubpanel((v) => (v === 'font' ? 'none' : 'font'))}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl font-medium transition-colors ${btnH} ${
              subpanel === 'font' ? 'bg-white/18 text-white' : 'bg-white/8 text-white/90 hover:bg-white/14'
            }`}
          >
            <Type className="h-3.5 w-3.5 text-blue-300" />
            <span>Fonte</span>
          </button>
        )}

        {isImage && (onUpdateCutout || onToggleCutout || onOpenCutoutBrush) && (
          <button
            type="button"
            onClick={() => {
              if (onUpdateCutout || onUpdateLayer || onOpenCutoutBrush) {
                setSubpanel((v) => (v === 'cutout' ? 'none' : 'cutout'));
              } else {
                onToggleCutout?.();
              }
            }}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl font-medium transition-colors ${btnH} ${
              layer.imageCutoutApplied || layer.imageAutoCutout || subpanel === 'cutout'
                ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
                : 'bg-white/8 text-white/90 hover:bg-white/14'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>
              {layer.imageCutoutApplied
                ? 'Fundo removido ✓'
                : layer.imageAutoCutout
                  ? 'Fundo ✓'
                  : 'Remover fundo'}
            </span>
          </button>
        )}

        {isImage && onUpdateLayer && (
          <button
            type="button"
            onClick={() => setSubpanel((v) => (v === 'enhance' ? 'none' : 'enhance'))}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl font-medium transition-colors ${btnH} ${
              (layer.imageSharpen ?? 0) > 0 ||
              (layer.imageDenoise ?? 0) > 0 ||
              (layer.imageGrain ?? 0) > 0 ||
              layer.imageUpscaleFactor ||
              subpanel === 'enhance'
                ? 'bg-blue-500/25 text-blue-200 ring-1 ring-blue-400/50'
                : 'bg-white/8 text-white/90 hover:bg-white/14'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Melhorar</span>
          </button>
        )}

        {onChangeOpacity && (
          <button
            type="button"
            onClick={() => setSubpanel((v) => (v === 'opacity' ? 'none' : 'opacity'))}
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl font-medium transition-colors ${btnH} ${
              subpanel === 'opacity' ? 'bg-white/18 text-white' : 'bg-white/8 text-white/90 hover:bg-white/14'
            }`}
          >
            <span className="font-mono text-[11px] tabular-nums">{Math.round(layer.opacity * 100)}%</span>
          </button>
        )}

        <button
          type="button"
          aria-label="Mais ações"
          onClick={() => setSubpanel((v) => (v === 'more' ? 'none' : 'more'))}
          className={`flex shrink-0 items-center justify-center rounded-xl transition-colors ${iconBtn} ${
            subpanel === 'more' ? 'bg-white/20 text-white' : 'bg-white/8 text-white/90 hover:bg-white/14'
          }`}
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </div>

      {subpanel !== 'none' && pos.flipBelow && (
        <div className="rounded-2xl border border-white/15 bg-zinc-950/94 p-2 text-white shadow-2xl backdrop-blur-md">
          {renderSubpanel()}
        </div>
      )}
    </div>
  );

  function renderSubpanel() {
    if (subpanel === 'color' && onChangeColor) {
      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-medium text-white/70">Cor rápida</span>
            <div className="flex items-center gap-1.5">
              {onOpenMoreSheet && (
                <button
                  type="button"
                  onClick={() => {
                    setSubpanel('none');
                    onOpenMoreSheet('color');
                  }}
                  className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-medium text-blue-300 hover:bg-white/15"
                >
                  <Palette className="h-3 w-3" /> Mais
                </button>
              )}
              <button
                type="button"
                aria-label="Fechar cores"
                onClick={() => setSubpanel('none')}
                className="flex h-6 w-6 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {quickPalette.map((hex) => {
              const active = hex.toUpperCase() === currentColor.toUpperCase();
              return (
                <button
                  key={hex}
                  type="button"
                  title={hex}
                  onClick={() => onChangeColor(hex)}
                  className={`shrink-0 rounded-full border-2 transition-transform active:scale-90 ${
                    compact ? 'h-7 w-7' : 'h-9 w-9'
                  } ${active ? 'scale-105 border-blue-400 ring-2 ring-blue-400/40' : 'border-white/25'}`}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
          </div>
        </div>
      );
    }

    if (subpanel === 'font' && onChangeFont) {
      const quickFonts = STUDIO_FONTS.slice(0, 14);
      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-medium text-white/70">Fonte rápida</span>
            <div className="flex items-center gap-1.5">
              {onOpenMoreSheet && (
                <button
                  type="button"
                  onClick={() => {
                    setSubpanel('none');
                    onOpenMoreSheet('font');
                  }}
                  className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-medium text-blue-300 hover:bg-white/15"
                >
                  Ver todas
                </button>
              )}
              <button
                type="button"
                aria-label="Fechar fontes"
                onClick={() => setSubpanel('none')}
                className="flex h-6 w-6 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {quickFonts.map((f) => {
              const active = (layer.style.fontFamily ?? 'sans') === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onChangeFont(f.id)}
                  style={{ fontFamily: resolveStudioFontCss(f.id) }}
                  className={`shrink-0 whitespace-nowrap rounded-xl border px-3 transition-colors ${
                    compact ? 'h-8 text-xs' : 'h-10 text-sm'
                  } ${
                    active
                      ? 'border-blue-400 bg-blue-600/30 text-white'
                      : 'border-white/15 bg-white/8 text-white/85 hover:bg-white/14'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (subpanel === 'opacity' && onChangeOpacity) {
      return (
        <div className="flex items-center gap-2.5 px-1">
          <span className="shrink-0 text-[11px] font-medium text-white/75">Opacidade</span>
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            value={layer.opacity}
            onChange={(e) => onChangeOpacity(Number(e.target.value))}
            className="h-6 min-w-[140px] flex-1 accent-blue-500"
          />
          <span className="w-10 shrink-0 text-right font-mono text-xs font-semibold tabular-nums text-white">
            {Math.round(layer.opacity * 100)}%
          </span>
          <button
            type="button"
            aria-label="Fechar opacidade"
            onClick={() => setSubpanel('none')}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      );
    }

    if (subpanel === 'cutout' && (onUpdateCutout || onUpdateLayer || onOpenCutoutBrush)) {
      const mode: StudioCutoutMode = layer.imageCutoutMode ?? 'auto-edge';
      const tol = layer.imageCutoutTolerance ?? 28;
      const soft = layer.imageCutoutSoftness ?? 2;
      const targetColor = layer.imageCutoutColor ?? '#FFFFFF';

      const handleRunAiCutout = async () => {
        if (aiRunning || !onUpdateLayer) return;
        const srcMediaId = layer.imageOriginalMediaId ?? layer.mediaId;
        if (!srcMediaId) {
          setAiError('Esta camada não tem uma foto carregada.');
          return;
        }
        setAiError(null);
        setAiRunning(true);
        setAiProgress({ stage: 'preparing', percent: 5, label: 'Preparando imagem...' });
        try {
          const source = await resolveMediaSourceForProcessing(srcMediaId);
          const result = await runAiBackgroundRemoval({
            source,
            layerName: layer.name,
            quality: aiQuality,
            onProgress: (p) => setAiProgress(p),
          });
          onUpdateLayer(
            (prev) => ({
              ...prev,
              imageOriginalMediaId: prev.imageOriginalMediaId ?? prev.mediaId,
              mediaId: result.mediaId,
              imageCutoutApplied: true,
              imageAutoCutout: false,
            }),
            true
          );
          setAiProgress(null);
        } catch (err) {
          setAiError(err instanceof Error ? err.message : 'Falha ao remover o fundo com IA.');
          setAiProgress(null);
        } finally {
          setAiRunning(false);
        }
      };

      const handleRevertOriginal = () => {
        if (!onUpdateLayer || !layer.imageOriginalMediaId) return;
        onUpdateLayer(
          (prev) => ({
            ...prev,
            mediaId: prev.imageOriginalMediaId ?? prev.mediaId,
            imageOriginalMediaId: undefined,
            imageCutoutApplied: false,
            imageAutoCutout: false,
            imageUpscaleFactor: undefined,
          }),
          true
        );
      };

      const sampleCorners = () => {
        if (!onUpdateCutout) return;
        const imgEl = stageElement?.querySelector(
          `[data-layer-id="${layer.id}"] img`
        ) as HTMLImageElement | null;
        if (!imgEl || !imgEl.complete || imgEl.naturalWidth < 2) return;
        try {
          const c = document.createElement('canvas');
          c.width = 32;
          c.height = 32;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(imgEl, 0, 0, 32, 32);
          const pts = [
            [1, 1],
            [30, 1],
            [1, 10],
            [30, 10],
          ];
          let r = 0;
          let g = 0;
          let b = 0;
          for (const [px, py] of pts) {
            const d = ctx.getImageData(px, py, 1, 1).data;
            r += d[0];
            g += d[1];
            b += d[2];
          }
          const toHex = (n: number) =>
            Math.max(0, Math.min(255, Math.round(n / pts.length)))
              .toString(16)
              .padStart(2, '0')
              .toUpperCase();
          onUpdateCutout({
            imageAutoCutout: true,
            imageCutoutMode: 'chroma',
            imageCutoutColor: `#${toHex(r)}${toHex(g)}${toHex(b)}`,
          });
        } catch {
          // ignore tainted image
        }
      };

      return (
        <div className="flex w-[312px] max-w-[calc(100vw-32px)] flex-col gap-2 px-1 py-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-white/90">Remover fundo · IA offline</span>
            <button
              type="button"
              aria-label="Fechar remover fundo"
              onClick={() => setSubpanel('none')}
              className="flex h-6 w-6 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/8 p-0.5">
            <button
              type="button"
              disabled={aiRunning}
              onClick={() => {
                setAiQuality('balanced');
                saveAiCutoutQuality('balanced');
              }}
              className={`h-7 rounded-lg text-[11px] font-semibold transition-colors ${
                aiQuality === 'balanced' ? 'bg-white/18 text-white' : 'text-white/65 hover:text-white'
              }`}
            >
              Equilibrada (FP16)
            </button>
            <button
              type="button"
              disabled={aiRunning}
              onClick={() => {
                setAiQuality('high');
                saveAiCutoutQuality('high');
              }}
              className={`h-7 rounded-lg text-[11px] font-semibold transition-colors ${
                aiQuality === 'high' ? 'bg-blue-600/45 text-blue-100' : 'text-white/65 hover:text-white'
              }`}
            >
              Máxima (FP32)
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            {onUpdateLayer && (
              <button
                type="button"
                disabled={aiRunning}
                onClick={handleRunAiCutout}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
              >
                {aiRunning ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span className="truncate">{aiProgress?.label ?? 'Removendo fundo...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {layer.imageCutoutApplied ? 'Refazer remover fundo' : 'Remover fundo com IA'}
                    </span>
                  </>
                )}
              </button>
            )}

            {aiProgress && (
              <div className="space-y-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-blue-500 transition-[width] duration-200"
                    style={{ width: `${Math.max(4, Math.min(100, aiProgress.percent))}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-white/70 tabular-nums">
                  <span className="truncate">{aiProgress.label}</span>
                  <span>{Math.round(aiProgress.percent)}%</span>
                </div>
              </div>
            )}

            {aiError && (
              <p className="rounded-lg bg-red-500/15 px-2.5 py-1.5 text-[11px] text-red-200">
                {aiError}
              </p>
            )}

            <div className="flex gap-1.5">
              {onOpenCutoutBrush && (
                <button
                  type="button"
                  onClick={() => {
                    setSubpanel('none');
                    onOpenCutoutBrush();
                  }}
                  className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/10 px-2.5 text-[11px] font-medium text-white hover:bg-white/16"
                >
                  <Paintbrush className="h-3.5 w-3.5" />
                  <span>Ajustar com pincel</span>
                </button>
              )}
              {layer.imageOriginalMediaId && onUpdateLayer && (
                <button
                  type="button"
                  onClick={handleRevertOriginal}
                  className="flex h-8 shrink-0 items-center justify-center gap-1 rounded-xl bg-white/8 px-2.5 text-[11px] font-medium text-white/80 hover:bg-white/14 hover:text-white"
                  title="Restaurar foto original"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Original</span>
                </button>
              )}
            </div>
          </div>

          {onUpdateCutout && (
            <div className="border-t border-white/10 pt-1.5">
              <button
                type="button"
                onClick={() => setShowClassicCutout((v) => !v)}
                className="flex w-full items-center justify-between py-0.5 text-[11px] text-white/65 hover:text-white/90"
              >
                <span>Modo rápido por cor / borda</span>
                <span className="text-[10px]">{showClassicCutout ? 'Ocultar' : 'Abrir'}</span>
              </button>

              {showClassicCutout && (
                <div className="mt-2 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] text-white/60">Ideal para logos de cor sólida</span>
                    <button
                      type="button"
                      onClick={() => onUpdateCutout({ imageAutoCutout: !layer.imageAutoCutout })}
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                        layer.imageAutoCutout
                          ? 'bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-400/40'
                          : 'bg-white/10 text-white/75'
                      }`}
                    >
                      {layer.imageAutoCutout ? 'Ativo' : 'Ativar'}
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { id: 'auto-edge', label: 'Auto' },
                        { id: 'light-studio', label: 'Claro' },
                        { id: 'dark-stage', label: 'Escuro' },
                        { id: 'chroma', label: 'Cor' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          onUpdateCutout({ imageAutoCutout: true, imageCutoutMode: m.id })
                        }
                        className={`rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                          mode === m.id
                            ? 'bg-blue-600 text-white'
                            : 'bg-white/8 text-white/80 hover:bg-white/14'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {mode === 'chroma' && (
                    <div className="flex items-center gap-1.5">
                      {['#FFFFFF', '#000000', '#00B140', '#1E293B', '#D4D4D8'].map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() =>
                            onUpdateCutout({ imageAutoCutout: true, imageCutoutColor: hex })
                          }
                          className={`h-6 w-6 shrink-0 rounded-full border-2 ${
                            targetColor.toUpperCase() === hex
                              ? 'scale-105 border-blue-400'
                              : 'border-white/30'
                          }`}
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                      <input
                        type="color"
                        value={targetColor}
                        onChange={(e) =>
                          onUpdateCutout({ imageAutoCutout: true, imageCutoutColor: e.target.value })
                        }
                        className="h-6 w-7 cursor-pointer rounded border border-white/20 bg-transparent p-0"
                        title="Escolher cor para remover"
                      />
                      <button
                        type="button"
                        onClick={sampleCorners}
                        className="ml-auto shrink-0 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-semibold text-blue-300 hover:bg-white/15"
                      >
                        Auto cor
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="flex flex-col gap-0.5 text-[10px] text-white/70">
                      <span className="flex justify-between tabular-nums">
                        <span>Força</span>
                        <span className="text-white/95">{tol}</span>
                      </span>
                      <input
                        type="range"
                        min={6}
                        max={85}
                        step={1}
                        value={tol}
                        onChange={(e) =>
                          onUpdateCutout({
                            imageAutoCutout: true,
                            imageCutoutTolerance: Number(e.target.value),
                          })
                        }
                        className="h-5 accent-blue-500"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5 text-[10px] text-white/70">
                      <span className="flex justify-between tabular-nums">
                        <span>Suavizar</span>
                        <span className="text-white/95">{soft}px</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={6}
                        step={1}
                        value={soft}
                        onChange={(e) =>
                          onUpdateCutout({
                            imageAutoCutout: true,
                            imageCutoutSoftness: Number(e.target.value),
                          })
                        }
                        className="h-5 accent-blue-500"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      );
    }

    if (subpanel === 'enhance' && onUpdateLayer) {
      return (
        <div className="dark flex max-h-[60dvh] w-[320px] max-w-[calc(100vw-32px)] flex-col gap-2 overflow-y-auto px-1 py-0.5 text-studio-text">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-white/90">
              Melhorar foto · offline
            </span>
            <button
              type="button"
              aria-label="Fechar melhorar foto"
              onClick={() => setSubpanel('none')}
              className="flex h-6 w-6 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <StudioImageEnhancePanel compact layer={layer} onUpdateLayer={onUpdateLayer} />
        </div>
      );
    }

    // 'more' quick actions
    const actionCls = `flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-white/8 font-medium text-white/90 hover:bg-white/16 active:scale-[0.97] ${
      compact ? 'h-8 px-2.5 text-[11px]' : 'h-10 px-3 text-xs'
    }`;
    return (
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between px-1 text-[11px] text-white/65">
          <span className="flex min-w-0 items-center gap-1.5 truncate">
            <Layers className="h-3 w-3 shrink-0" />
            <span className="truncate font-medium text-white/90">{layer.name}</span>
          </span>
          <button
            type="button"
            aria-label="Fechar ações"
            onClick={() => setSubpanel('none')}
            className="ml-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {onOpenLayers && (
            <button
              type="button"
              onClick={() => {
                setSubpanel('none');
                onOpenLayers();
              }}
              className={actionCls}
            >
              <Layers className="h-3.5 w-3.5 text-amber-300" /> Camadas
            </button>
          )}
          {onMoveOrder && (
            <>
              <button type="button" onClick={() => onMoveOrder('down')} className={actionCls}>
                <ArrowDown className="h-3.5 w-3.5 text-blue-300" /> Atrás
              </button>
              <button type="button" onClick={() => onMoveOrder('up')} className={actionCls}>
                <ArrowUp className="h-3.5 w-3.5 text-blue-300" /> Frente
              </button>
            </>
          )}
          {onOpenMask && isImage && (
            <button
              type="button"
              onClick={() => {
                setSubpanel('none');
                onOpenMask();
              }}
              className={actionCls}
            >
              <Square className="h-3.5 w-3.5 text-cyan-300" /> Máscara
            </button>
          )}
          {onDuplicate && (
            <button type="button" onClick={onDuplicate} className={actionCls}>
              <Copy className="h-3.5 w-3.5" /> Duplicar
            </button>
          )}
          {onCopyStyle && (
            <button type="button" onClick={onCopyStyle} className={actionCls}>
              <Paintbrush className="h-3.5 w-3.5 text-blue-300" /> Copiar estilo
            </button>
          )}
          {onPasteStyle && hasCopiedStyle && (
            <button type="button" onClick={onPasteStyle} className={actionCls}>
              <ClipboardPaste className="h-3.5 w-3.5 text-emerald-300" /> Colar estilo
            </button>
          )}
          {onOpenMoreSheet && (
            <>
              <button
                type="button"
                onClick={() => {
                  setSubpanel('none');
                  onOpenMoreSheet('effects');
                }}
                className={actionCls}
              >
                <Sparkles className="h-3.5 w-3.5 text-blue-300" /> Efeitos
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubpanel('none');
                  onOpenMoreSheet('edit');
                }}
                className={actionCls}
              >
                <Sliders className="h-3.5 w-3.5" /> Ajustes
              </button>
            </>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => {
                setSubpanel('none');
                onDelete();
              }}
              className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-red-500/20 font-medium text-red-300 hover:bg-red-500/30 active:scale-[0.97] ${
                compact ? 'h-8 px-2.5 text-[11px]' : 'h-10 px-3 text-xs'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" /> Excluir
            </button>
          )}
        </div>
      </div>
    );
  }
}
