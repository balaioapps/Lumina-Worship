import { useEffect, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Crosshair,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import type { StudioLayer } from '../../types/studio';

export type PrecisionNudgeStep = 'fine' | 'medium' | 'fast';

const STEP_PCT: Record<PrecisionNudgeStep, number> = {
  fine: 0.2,
  medium: 1,
  fast: 3,
};

const STEP_LABELS: Array<{ id: PrecisionNudgeStep; label: string }> = [
  { id: 'fine', label: 'Fino' },
  { id: 'medium', label: 'Médio' },
  { id: 'fast', label: 'Rápido' },
];

interface StudioPrecisionNudgePadProps {
  layer: StudioLayer;
  onNudge: (dxPct: number, dyPct: number) => void;
  onScaleDelta: (deltaPct: number) => void;
  onRotateDelta: (deltaDeg: number) => void;
  onResetRotation: () => void;
  onCenterH: () => void;
  onCenterV: () => void;
  onCenterBoth: () => void;
  variant?: 'mobile' | 'desktop';
}

export function StudioPrecisionNudgePad({
  layer,
  onNudge,
  onScaleDelta,
  onRotateDelta,
  onResetRotation,
  onCenterH,
  onCenterV,
  onCenterBoth,
  variant = 'mobile',
}: StudioPrecisionNudgePadProps) {
  const [step, setStep] = useState<PrecisionNudgeStep>('medium');
  const holdTimeoutRef = useRef<number | null>(null);
  const holdIntervalRef = useRef<number | null>(null);
  const actionRef = useRef<(() => void) | null>(null);

  const stopHold = () => {
    if (holdTimeoutRef.current !== null) {
      window.clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (holdIntervalRef.current !== null) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
    actionRef.current = null;
  };

  useEffect(() => {
    return () => stopHold();
  }, []);

  const beginHold = (fn: () => void) => {
    stopHold();
    actionRef.current = fn;
    fn();
    holdTimeoutRef.current = window.setTimeout(() => {
      holdIntervalRef.current = window.setInterval(() => {
        actionRef.current?.();
      }, 65);
    }, 260);
  };

  const delta = STEP_PCT[step];
  const isMobile = variant === 'mobile';
  const cellCls = isMobile
    ? 'min-h-[44px] min-w-[44px] rounded-xl'
    : 'h-8 w-8 rounded-lg';
  const utilBtnCls = isMobile
    ? 'min-h-[44px] rounded-xl px-2.5 text-xs'
    : 'h-8 rounded-lg px-2 text-[11px]';

  const makeHoldHandlers = (fn: () => void) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      beginHold(fn);
    },
    onPointerUp: stopHold,
    onPointerLeave: stopHold,
    onPointerCancel: stopHold,
  });

  return (
    <div className="space-y-3">
      {/* Live coordinates + step granularity selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-studio-muted">
          <span>X {layer.x.toFixed(1)}%</span>
          <span aria-hidden="true">·</span>
          <span>Y {layer.y.toFixed(1)}%</span>
          <span aria-hidden="true">·</span>
          <span>{Math.round(layer.rotation || 0)}°</span>
        </div>

        <div className="flex items-center gap-0.5 rounded-lg border border-studio-border bg-studio-bg p-0.5">
          {STEP_LABELS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStep(opt.id)}
              className={`rounded-md px-2.5 font-medium transition-colors whitespace-nowrap ${
                isMobile ? 'min-h-[34px] text-[11px]' : 'h-6 text-[10px]'
              } ${
                step === opt.id
                  ? 'bg-blue-600 text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main layout: D-Pad left + Transform & Center controls right */}
      <div className="flex items-center gap-3">
        {/* 3x3 tactile D-Pad */}
        <div className="grid shrink-0 grid-cols-3 gap-1">
          <div />
          <button
            type="button"
            aria-label="Mover para cima"
            {...makeHoldHandlers(() => onNudge(0, -delta))}
            className={`flex items-center justify-center border border-studio-border bg-studio-bg text-studio-text transition-colors hover:border-blue-500 active:bg-blue-600 active:text-white ${cellCls}`}
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <div />

          <button
            type="button"
            aria-label="Mover para esquerda"
            {...makeHoldHandlers(() => onNudge(-delta, 0))}
            className={`flex items-center justify-center border border-studio-border bg-studio-bg text-studio-text transition-colors hover:border-blue-500 active:bg-blue-600 active:text-white ${cellCls}`}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Centralizar na arte"
            onClick={onCenterBoth}
            title="Centralizar horizontal e vertical"
            className={`flex items-center justify-center border border-blue-500/40 bg-blue-600/15 text-blue-400 transition-colors hover:bg-blue-600/25 active:scale-95 ${cellCls}`}
          >
            <Crosshair className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Mover para direita"
            {...makeHoldHandlers(() => onNudge(delta, 0))}
            className={`flex items-center justify-center border border-studio-border bg-studio-bg text-studio-text transition-colors hover:border-blue-500 active:bg-blue-600 active:text-white ${cellCls}`}
          >
            <ArrowRight className="h-4 w-4" />
          </button>

          <div />
          <button
            type="button"
            aria-label="Mover para baixo"
            {...makeHoldHandlers(() => onNudge(0, delta))}
            className={`flex items-center justify-center border border-studio-border bg-studio-bg text-studio-text transition-colors hover:border-blue-500 active:bg-blue-600 active:text-white ${cellCls}`}
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <div />
        </div>

        {/* Right column: Center H/V + Scale -/+ + Rotate -1/0/+1 */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onCenterH}
              className={`flex items-center justify-center gap-1 border border-studio-border bg-studio-bg font-medium text-studio-text transition-colors hover:border-blue-500 active:bg-blue-600/20 whitespace-nowrap ${utilBtnCls}`}
            >
              <AlignCenterHorizontal className="h-3.5 w-3.5 text-blue-400" />
              Centro H
            </button>
            <button
              type="button"
              onClick={onCenterV}
              className={`flex items-center justify-center gap-1 border border-studio-border bg-studio-bg font-medium text-studio-text transition-colors hover:border-blue-500 active:bg-blue-600/20 whitespace-nowrap ${utilBtnCls}`}
            >
              <AlignCenterVertical className="h-3.5 w-3.5 text-blue-400" />
              Centro V
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              aria-label="Diminuir tamanho"
              {...makeHoldHandlers(() => onScaleDelta(step === 'fine' ? -1 : step === 'medium' ? -3 : -6))}
              className={`flex items-center justify-center gap-1 border border-studio-border bg-studio-bg font-medium text-studio-text transition-colors hover:border-blue-500 active:bg-blue-600/20 whitespace-nowrap ${utilBtnCls}`}
            >
              <Minus className="h-3.5 w-3.5" />
              Tamanho
            </button>
            <button
              type="button"
              aria-label="Aumentar tamanho"
              {...makeHoldHandlers(() => onScaleDelta(step === 'fine' ? 1 : step === 'medium' ? 3 : 6))}
              className={`flex items-center justify-center gap-1 border border-studio-border bg-studio-bg font-medium text-studio-text transition-colors hover:border-blue-500 active:bg-blue-600/20 whitespace-nowrap ${utilBtnCls}`}
            >
              <Plus className="h-3.5 w-3.5" />
              Tamanho
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              aria-label="Girar anti-horário"
              {...makeHoldHandlers(() => onRotateDelta(step === 'fast' ? -5 : -1))}
              className={`flex items-center justify-center gap-1 border border-studio-border bg-studio-bg font-mono tabular-nums text-studio-text transition-colors hover:border-blue-500 active:bg-blue-600/20 ${utilBtnCls}`}
            >
              <RotateCcw className="h-3 w-3" />
              {step === 'fast' ? '-5°' : '-1°'}
            </button>
            <button
              type="button"
              onClick={onResetRotation}
              className={`flex items-center justify-center border border-studio-border bg-studio-bg font-mono tabular-nums text-studio-muted transition-colors hover:border-blue-500 hover:text-studio-text ${utilBtnCls}`}
            >
              0°
            </button>
            <button
              type="button"
              aria-label="Girar horário"
              {...makeHoldHandlers(() => onRotateDelta(step === 'fast' ? 5 : 1))}
              className={`flex items-center justify-center gap-1 border border-studio-border bg-studio-bg font-mono tabular-nums text-studio-text transition-colors hover:border-blue-500 active:bg-blue-600/20 ${utilBtnCls}`}
            >
              <RotateCw className="h-3 w-3" />
              {step === 'fast' ? '+5°' : '+1°'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
