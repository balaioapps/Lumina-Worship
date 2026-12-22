import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import type { StudioFormatMeta } from '../../lib/studioFormats';
import type { StudioGuide } from '../../types/studio';

interface StudioRulersOverlayProps {
  visible: boolean;
  fitFullWidth?: boolean;
  formatMeta: StudioFormatMeta;
  guides: StudioGuide[];
  onAddGuide: (axis: 'x' | 'y', posPct: number) => void;
  onUpdateGuide: (id: string, posPct: number) => void;
  onRemoveGuide: (id: string) => void;
  onClearGuides: () => void;
  children: ReactNode;
}

const RULER_SIZE = 20;

export function StudioRulersOverlay({
  visible,
  fitFullWidth = false,
  formatMeta,
  guides,
  onAddGuide,
  onUpdateGuide,
  onRemoveGuide,
  onClearGuides,
  children,
}: StudioRulersOverlayProps) {
  const stageWrapRef = useRef<HTMLDivElement>(null);
  const [draggingGuide, setDraggingGuide] = useState<{
    id: string;
    axis: 'x' | 'y';
    posPct: number;
  } | null>(null);

  const onUpdateGuideRef = useRef(onUpdateGuide);
  onUpdateGuideRef.current = onUpdateGuide;

  const draggingId = draggingGuide?.id ?? null;
  const draggingAxis = draggingGuide?.axis ?? null;

  useEffect(() => {
    if (!draggingId || !draggingAxis) return;
    const onMove = (e: PointerEvent) => {
      const rect = stageWrapRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      const rawPct =
        draggingAxis === 'x'
          ? ((e.clientX - rect.left) / rect.width) * 100
          : ((e.clientY - rect.top) / rect.height) * 100;
      const clamped = Math.max(0, Math.min(100, Math.round(rawPct * 10) / 10));
      setDraggingGuide((prev) => (prev ? { ...prev, posPct: clamped } : null));
      onUpdateGuideRef.current(draggingId, clamped);
    };
    const onUp = () => {
      setDraggingGuide(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [draggingId, draggingAxis]);

  const startNewGuideFromRuler = (axis: 'x' | 'y', e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = stageWrapRef.current?.getBoundingClientRect();
    const initialPct = rect
      ? axis === 'x'
        ? ((e.clientX - rect.left) / rect.width) * 100
        : ((e.clientY - rect.top) / rect.height) * 100
      : 50;
    const clamped = Math.max(0, Math.min(100, Math.round(initialPct * 10) / 10));
    onAddGuide(axis, clamped);
  };

  if (!visible) {
    return (
      <div className={`relative ${fitFullWidth ? 'flex w-full justify-center' : 'inline-block'}`}>
        {children}
      </div>
    );
  }

  const hStep = formatMeta.width >= 1600 ? 200 : 120;
  const vStep = formatMeta.height >= 1600 ? 200 : 120;

  const hTicks: number[] = [];
  for (let px = 0; px <= formatMeta.width; px += hStep) {
    hTicks.push(px);
  }
  const vTicks: number[] = [];
  for (let px = 0; px <= formatMeta.height; px += vStep) {
    vTicks.push(px);
  }

  return (
    <div
      className={`relative ${fitFullWidth ? 'grid w-full' : 'inline-grid'}`}
      style={{
        maxWidth: fitFullWidth ? 'calc(min(960px, 64vh * 16 / 9) + 20px)' : undefined,
        gridTemplateColumns: fitFullWidth
          ? `${RULER_SIZE}px minmax(0, 1fr)`
          : `${RULER_SIZE}px auto`,
        gridTemplateRows: `${RULER_SIZE}px auto`,
      }}
    >
      {/* Corner cell: clear guides button when guides exist */}
      <div className="flex items-center justify-center border-b border-r border-studio-border bg-studio-surface">
        {guides.length > 0 ? (
          <button
            type="button"
            onClick={onClearGuides}
            title={`Limpar ${guides.length} guia(s)`}
            className="flex h-full w-full items-center justify-center text-rose-500 transition-colors hover:bg-rose-500/15"
          >
            <Trash2 className="h-2.5 w-2.5" />
          </button>
        ) : (
          <span className="text-[8px] font-bold text-studio-muted">px</span>
        )}
      </div>

      {/* Horizontal ruler (drag down to add horizontal guide 'y') */}
      <div
        onPointerDown={(e) => startNewGuideFromRuler('y', e)}
        title="Clique ou arraste para baixo para adicionar uma guia horizontal"
        className="relative cursor-row-resize select-none overflow-hidden border-b border-studio-border bg-studio-surface"
      >
        {hTicks.map((px) => {
          const leftPct = (px / formatMeta.width) * 100;
          return (
            <div
              key={px}
              className="pointer-events-none absolute top-0 flex h-full flex-col justify-between"
              style={{ left: `${leftPct}%` }}
            >
              <span className="pl-0.5 text-[8px] leading-none text-studio-muted tabular-nums">
                {px}
              </span>
              <div className="h-1.5 w-px bg-studio-border" />
            </div>
          );
        })}
      </div>

      {/* Vertical ruler (drag right to add vertical guide 'x') */}
      <div
        onPointerDown={(e) => startNewGuideFromRuler('x', e)}
        title="Clique ou arraste para a direita para adicionar uma guia vertical"
        className="relative cursor-col-resize select-none overflow-hidden border-r border-studio-border bg-studio-surface"
      >
        {vTicks.map((px) => {
          const topPct = (px / formatMeta.height) * 100;
          return (
            <div
              key={px}
              className="pointer-events-none absolute left-0 flex w-full items-center justify-between"
              style={{ top: `${topPct}%` }}
            >
              <span
                className="origin-top-left -rotate-90 translate-y-3 pl-0.5 text-[8px] leading-none text-studio-muted tabular-nums"
              >
                {px}
              </span>
              <div className="h-px w-1.5 bg-studio-border" />
            </div>
          );
        })}
      </div>

      {/* Stage + Custom Guides Overlay */}
      <div ref={stageWrapRef} className={`relative ${fitFullWidth ? 'w-full min-w-0' : ''}`}>
        {children}

        {guides.map((g) => {
          const isX = g.axis === 'x';
          const pxValue = Math.round(
            (g.pos / 100) * (isX ? formatMeta.width : formatMeta.height)
          );
          const isDragging = draggingGuide?.id === g.id;
          return (
            <div
              key={g.id}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDraggingGuide({ id: g.id, axis: g.axis, posPct: g.pos });
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onRemoveGuide(g.id);
              }}
              title={`Guia ${isX ? 'vertical' : 'horizontal'} (${pxValue} px) — arraste para mover, duplo clique para remover`}
              className={`absolute z-30 ${
                isX
                  ? 'inset-y-0 -ml-1 w-2 cursor-col-resize'
                  : 'inset-x-0 -mt-1 h-2 cursor-row-resize'
              }`}
              style={isX ? { left: `${g.pos}%` } : { top: `${g.pos}%` }}
            >
              <div
                className={`${
                  isX
                    ? 'mx-auto h-full w-px bg-cyan-400/90 shadow-[0_0_4px_rgba(34,211,238,0.65)]'
                    : 'my-auto h-px w-full bg-cyan-400/90 shadow-[0_0_4px_rgba(34,211,238,0.65)]'
                }`}
              />
              {isDragging && (
                <div
                  className="pointer-events-none absolute left-2 top-2 whitespace-nowrap rounded bg-cyan-600 px-1.5 py-0.5 text-[9px] font-bold text-white shadow tabular-nums"
                >
                  {pxValue} px
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
