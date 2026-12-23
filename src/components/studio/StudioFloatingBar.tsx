import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Image as ImageIcon,
  Layers,
  Minus,
  MoreHorizontal,
  Palette,
  Pencil,
  Plus,
  Repeat2,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Type,
  Wand2,
  X,
} from 'lucide-react';
import { STUDIO_FONTS, resolveStudioFontCss } from '../../data/studioFonts';
import { getClampedLayerBoxPct } from '../../lib/studioHitTest';
import type { StudioFontFamily, StudioLayer } from '../../types/studio';

type FloatingSubpanel = 'none' | 'color' | 'font' | 'opacity' | 'more';

export interface StudioFloatingBarProps {
  layer: StudioLayer;
  stageElement: HTMLElement | null;
  /** True while user is dragging, resizing, rotating or pinch-scaling */
  isInteracting: boolean;
  /** Current position inside overlapping stack under last tap (1-based) */
  stackIndex?: number;
  stackCount?: number;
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
  onCycleLayer?: () => void;
  onMoveOrder?: (dir: 'up' | 'down') => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onOpenMask?: () => void;
  onOpenMoreSheet?: (section: 'font' | 'color' | 'effects' | 'edit') => void;
}

export function StudioFloatingBar({
  layer,
  stageElement,
  isInteracting,
  stackIndex = 1,
  stackCount = 1,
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
  onCycleLayer,
  onMoveOrder,
  onDuplicate,
  onDelete,
  onOpenMask,
  onOpenMoreSheet,
}: StudioFloatingBarProps) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const [subpanel, setSubpanel] = useState<FloatingSubpanel>('none');
  const [pos, setPos] = useState<{ left: number; top: number; flipBelow: boolean }>({
    left: 16,
    top: safeTopPx + 10,
    flipBelow: false,
  });

  // Reset inline subpanel when switching to a different layer
  useEffect(() => {
    setSubpanel('none');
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
      setPos({
        left: Math.round(left),
        top: Math.round(top),
        flipBelow,
      });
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

        {isImage && onToggleCutout && (
          <button
            type="button"
            onClick={onToggleCutout}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl font-medium transition-colors ${btnH} ${
              layer.imageAutoCutout
                ? 'bg-blue-500/30 text-blue-200 ring-1 ring-blue-400/50'
                : 'bg-white/8 text-white/90 hover:bg-white/14'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>Recortar</span>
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

        {stackCount > 1 && onCycleLayer && (
          <button
            type="button"
            title="Alternar para camada abaixo"
            onClick={onCycleLayer}
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-amber-500/20 font-semibold text-amber-200 transition-colors hover:bg-amber-500/30 active:scale-[0.97] ${btnH}`}
          >
            <Repeat2 className="h-3.5 w-3.5" />
            <span className="font-mono tabular-nums">
              {stackIndex}/{stackCount}
            </span>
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
