import { useMemo, useState } from 'react';
import {
  Activity,
  Pause,
  Pencil,
  Play,
  Plus,
  Rainbow,
  Sparkles,
  Square,
  Trash2,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import type { DmxChase, DmxChaseDirection, DmxCustomColorPad } from '../../types/worship';
import {
  CHASE_CYCLE_PRESETS,
  CHASE_HOLD_PRESETS,
  CHASE_TRANSITION_PRESETS,
  DEFAULT_CHASE_TRANSITION_SECONDS,
  DIRECTION_OPTIONS,
  bpmToSeconds,
  clampBrightnessRange,
  clampCycleSeconds,
  clampHoldSeconds,
  clampTransitionSeconds,
  formatDirectionLabel,
  formatSecondsPt,
  resolveChaseTiming,
  secondsToBpm,
} from '../../lib/dmxTiming';
import { DEFAULT_DMX_PALETTE, DmxColorWheel, rgbToHex } from './DmxColorWheel';

export const MOTION_EFFECT_PRESETS: Array<{
  id: DmxChase['effect'];
  label: string;
  description: string;
  icon: typeof Waves;
  defaultCycleSeconds: number;
  defaultHoldSeconds: number;
  usesColors: boolean;
}> = [
  {
    id: 'wave',
    label: 'Onda',
    description: 'Cor passa suavemente de um refletor ao outro',
    icon: Waves,
    defaultCycleSeconds: 4,
    defaultHoldSeconds: 0.5,
    usesColors: true,
  },
  {
    id: 'pulse',
    label: 'Pulsar',
    description: 'Respira devagar alternando brilho e cores',
    icon: Activity,
    defaultCycleSeconds: 4,
    defaultHoldSeconds: 1,
    usesColors: true,
  },
  {
    id: 'rainbow',
    label: 'Arco-íris',
    description: 'Ciclo contínuo colorido pelo palco',
    icon: Rainbow,
    defaultCycleSeconds: 8,
    defaultHoldSeconds: 0,
    usesColors: false,
  },
  {
    id: 'strobe-sweep',
    label: 'Varredura',
    description: 'Destaque percorre cada refletor no ritmo',
    icon: Zap,
    defaultCycleSeconds: 2,
    defaultHoldSeconds: 0,
    usesColors: true,
  },
];

interface DmxMotionCreatorProps {
  chases: DmxChase[];
  activeChaseId: string | null;
  groupNames: string[];
  customPads?: DmxCustomColorPad[];
  compact?: boolean;
  chaseTransitionSeconds?: number;
  onChangeTransitionSeconds?: (seconds: number) => void;
  chasePaused?: boolean;
  onTogglePauseChase?: () => void;
  onToggleChase: (chaseId: string) => void;
  onSaveChase: (chase: {
    id?: string;
    name: string;
    effect: DmxChase['effect'];
    speedBpm: number;
    cycleSeconds: number;
    holdSeconds: number;
    minBrightness: number;
    maxBrightness: number;
    direction: DmxChaseDirection;
    primaryColor?: { r: number; g: number; b: number };
    secondaryColor?: { r: number; g: number; b: number };
    targetScope?: string;
    activate?: boolean;
  }) => void;
  onDeleteChase: (chaseId: string) => void;
}

export function DmxMotionCreator({
  chases,
  activeChaseId,
  groupNames,
  customPads,
  compact = false,
  chaseTransitionSeconds = DEFAULT_CHASE_TRANSITION_SECONDS,
  onChangeTransitionSeconds,
  chasePaused = false,
  onTogglePauseChase,
  onToggleChase,
  onSaveChase,
  onDeleteChase,
}: DmxMotionCreatorProps) {
  const [editingChaseId, setEditingChaseId] = useState<string | null>(null);
  const [effect, setEffect] = useState<DmxChase['effect']>('wave');
  const [name, setName] = useState('');
  const [cycleSeconds, setCycleSeconds] = useState(4);
  const [holdSeconds, setHoldSeconds] = useState(0.5);
  const [minBrightness, setMinBrightness] = useState(25);
  const [maxBrightness, setMaxBrightness] = useState(100);
  const [direction, setDirection] = useState<DmxChaseDirection>('normal');
  const [showBpmMode, setShowBpmMode] = useState(false);
  const [targetScope, setTargetScope] = useState('all');
  const [primaryColor, setPrimaryColor] = useState({ r: 20, g: 85, b: 255 });
  const [secondaryColor, setSecondaryColor] = useState({ r: 255, g: 135, b: 15 });
  const [editingColorSlot, setEditingColorSlot] = useState<'primary' | 'secondary' | null>(null);

  const activePreset =
    MOTION_EFFECT_PRESETS.find((p) => p.id === effect) ?? MOTION_EFFECT_PRESETS[0];
  const currentBpm = secondsToBpm(cycleSeconds);

  const palette = useMemo(
    () =>
      customPads && customPads.length > 0
        ? customPads.map((p) => ({
            label: p.label,
            hex: p.hex,
            rgb: { r: p.r, g: p.g, b: p.b },
          }))
        : DEFAULT_DMX_PALETTE.map((p) => ({
            label: p.label,
            hex: p.hex,
            rgb: { r: p.values.r, g: p.values.g, b: p.values.b },
          })),
    [customPads]
  );

  const handleSelectEffect = (nextEffect: DmxChase['effect']) => {
    setEffect(nextEffect);
    if (!editingChaseId) {
      const meta = MOTION_EFFECT_PRESETS.find((p) => p.id === nextEffect);
      if (meta) {
        setCycleSeconds(meta.defaultCycleSeconds);
        setHoldSeconds(meta.defaultHoldSeconds);
      }
    }
    if (nextEffect === 'rainbow') setEditingColorSlot(null);
  };

  const resetForm = () => {
    setEditingChaseId(null);
    setName('');
    setEffect('wave');
    setCycleSeconds(4);
    setHoldSeconds(0.5);
    setMinBrightness(25);
    setMaxBrightness(100);
    setDirection('normal');
    setTargetScope('all');
    setEditingColorSlot(null);
  };

  const handleStartEdit = (chase: DmxChase) => {
    const resolved = resolveChaseTiming(chase);
    setEditingChaseId(chase.id);
    setName(chase.name);
    setEffect(chase.effect);
    setCycleSeconds(resolved.cycleSeconds);
    setHoldSeconds(resolved.holdSeconds);
    setMinBrightness(resolved.minBrightness);
    setMaxBrightness(resolved.maxBrightness);
    setDirection(resolved.direction);
    setTargetScope(chase.targetScope || 'all');
    if (chase.primaryColor) setPrimaryColor({ ...chase.primaryColor });
    if (chase.secondaryColor) setSecondaryColor({ ...chase.secondaryColor });
    setEditingColorSlot(null);
  };

  const handleMinBrightnessChange = (val: number) => {
    const clamped = clampBrightnessRange(val, Math.max(val, maxBrightness));
    setMinBrightness(clamped.minBrightness);
    setMaxBrightness(clamped.maxBrightness);
  };

  const handleMaxBrightnessChange = (val: number) => {
    const clamped = clampBrightnessRange(Math.min(minBrightness, val), val);
    setMinBrightness(clamped.minBrightness);
    setMaxBrightness(clamped.maxBrightness);
  };

  const buildPayload = (activate: boolean) => {
    const scopeLabel = targetScope === 'all' ? '' : ` (${targetScope.slice(6)})`;
    const fallbackName = `${activePreset.label}${scopeLabel}`;
    const safeCycle = clampCycleSeconds(cycleSeconds);
    const safeHold = clampHoldSeconds(holdSeconds);
    const { minBrightness: safeMin, maxBrightness: safeMax } = clampBrightnessRange(
      minBrightness,
      maxBrightness
    );
    return {
      ...(editingChaseId ? { id: editingChaseId } : {}),
      name: name.trim() || fallbackName,
      effect,
      cycleSeconds: safeCycle,
      holdSeconds: safeHold,
      minBrightness: safeMin,
      maxBrightness: safeMax,
      direction,
      speedBpm: secondsToBpm(safeCycle),
      ...(activePreset.usesColors ? { primaryColor, secondaryColor } : {}),
      targetScope,
      activate,
    };
  };

  const handleSave = (activate: boolean) => {
    onSaveChase(buildPayload(activate));
    resetForm();
  };

  const primaryHex = rgbToHex(primaryColor.r, primaryColor.g, primaryColor.b);
  const secondaryHex = rgbToHex(secondaryColor.r, secondaryColor.g, secondaryColor.b);

  const getChasePreviewStyle = (c: DmxChase): React.CSSProperties => {
    if (c.effect === 'rainbow') {
      return {
        background: 'linear-gradient(90deg, #ef4444, #f59e0b, #10b981, #2563eb, #8b5cf6)',
      };
    }
    const c1 = c.primaryColor
      ? rgbToHex(c.primaryColor.r, c.primaryColor.g, c.primaryColor.b)
      : '#2563EB';
    const c2 = c.secondaryColor
      ? rgbToHex(c.secondaryColor.r, c.secondaryColor.g, c.secondaryColor.b)
      : '#F59E0B';
    return {
      background: `linear-gradient(90deg, ${c1}, ${c2})`,
    };
  };

  const transitionSafe = clampTransitionSeconds(chaseTransitionSeconds);

  return (
    <div className="space-y-5">
      {/* Global Transition between movements (optional) */}
      {onChangeTransitionSeconds && (
        <div className="flex flex-col gap-2 rounded-xl border border-studio-border bg-studio-panel p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-studio-text">
              <span>Transição entre movimentos</span>
              <span className="font-mono text-blue-600 dark:text-blue-400 tabular-nums">
                {transitionSafe <= 0.05 ? 'Corte' : formatSecondsPt(transitionSafe)}
              </span>
            </div>
            <p className="text-[11px] text-studio-muted">
              Suaviza a troca quando você muda de um movimento para outro ou desliga.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {CHASE_TRANSITION_PRESETS.map((sec) => {
              const selected = Math.abs(transitionSafe - sec) < 0.08;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onChangeTransitionSeconds(sec)}
                  className={`min-h-[30px] rounded-md border px-2.5 text-[11px] font-medium tabular-nums whitespace-nowrap transition-colors ${
                    selected
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {sec === 0 ? '0s' : formatSecondsPt(sec)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Guided Preset Motion Builder */}
      <div className="rounded-xl border border-studio-border bg-studio-panel p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-studio-text">
              <Sparkles className="h-4 w-4 text-blue-500" />
              {editingChaseId ? 'Editar Movimento' : 'Criar Movimento Fácil'}
            </h3>
            <p className="text-xs text-studio-muted">
              {editingChaseId
                ? 'Ajuste tempo, pausa, brilho ou direção e salve as alterações.'
                : 'Configure o efeito, as cores e os tempos em segundos.'}
            </p>
          </div>
          {editingChaseId && (
            <button
              type="button"
              onClick={resetForm}
              className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs font-medium text-studio-muted hover:text-studio-text whitespace-nowrap"
            >
              <X className="h-3.5 w-3.5" />
              Cancelar edição
            </button>
          )}
        </div>

        {/* 1. Effect Cards */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MOTION_EFFECT_PRESETS.map((preset) => {
            const Icon = preset.icon;
            const selected = effect === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectEffect(preset.id)}
                className={`flex min-h-[68px] flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors ${
                  selected
                    ? 'border-blue-500 bg-blue-600/12 text-studio-text'
                    : 'border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  <Icon
                    className={`h-4 w-4 ${selected ? 'text-blue-500' : 'text-studio-muted'}`}
                  />
                  {preset.label}
                </span>
                <span className="text-[11px] leading-snug text-studio-muted">
                  {preset.description}
                </span>
              </button>
            );
          })}
        </div>

        {/* 2. Preview Strip + Colors */}
        {activePreset.usesColors && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  setEditingColorSlot(editingColorSlot === 'primary' ? null : 'primary')
                }
                className={`flex min-h-[48px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                  editingColorSlot === 'primary'
                    ? 'border-blue-500 bg-blue-600/10'
                    : 'border-studio-border bg-studio-bg hover:bg-studio-elevated'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className="h-7 w-7 rounded-lg border border-black/20 dark:border-white/25"
                    style={{ backgroundColor: primaryHex }}
                  />
                  <span>
                    <span className="block text-xs font-semibold text-studio-text">
                      Cor Principal
                    </span>
                    <span className="block font-mono text-[10px] text-studio-muted tabular-nums">
                      {primaryHex}
                    </span>
                  </span>
                </span>
                <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                  {editingColorSlot === 'primary' ? 'Fechar' : 'Alterar'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setEditingColorSlot(editingColorSlot === 'secondary' ? null : 'secondary')
                }
                className={`flex min-h-[48px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                  editingColorSlot === 'secondary'
                    ? 'border-blue-500 bg-blue-600/10'
                    : 'border-studio-border bg-studio-bg hover:bg-studio-elevated'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className="h-7 w-7 rounded-lg border border-black/20 dark:border-white/25"
                    style={{ backgroundColor: secondaryHex }}
                  />
                  <span>
                    <span className="block text-xs font-semibold text-studio-text">
                      Cor Secundária
                    </span>
                    <span className="block font-mono text-[10px] text-studio-muted tabular-nums">
                      {secondaryHex}
                    </span>
                  </span>
                </span>
                <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                  {editingColorSlot === 'secondary' ? 'Fechar' : 'Alterar'}
                </span>
              </button>
            </div>

            {editingColorSlot && (
              <div className="rounded-xl border border-studio-border-subtle bg-studio-bg p-3">
                <DmxColorWheel
                  value={editingColorSlot === 'primary' ? primaryColor : secondaryColor}
                  customPads={customPads}
                  showDimmer={false}
                  showWhite={false}
                  size={compact ? 148 : 164}
                  compact={compact}
                  onChangeColor={(rgb) => {
                    const next = { r: rgb.r, g: rgb.g, b: rgb.b };
                    if (editingColorSlot === 'primary') setPrimaryColor(next);
                    else setSecondaryColor(next);
                  }}
                />
              </div>
            )}

            {!editingColorSlot && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-studio-muted">Trocar rápido:</span>
                {palette.slice(0, 6).map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setPrimaryColor(p.rgb)}
                    title={`Definir cor principal: ${p.label}`}
                    className="h-6 w-6 rounded-full border border-black/20 transition-transform hover:scale-110 dark:border-white/25"
                    style={{ backgroundColor: p.hex }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Live Gradient Preview Bar */}
        <div
          className="h-2.5 w-full rounded-full border border-studio-border"
          style={
            effect === 'rainbow'
              ? { background: 'linear-gradient(90deg, #ef4444, #f59e0b, #10b981, #2563eb, #8b5cf6)' }
              : { background: `linear-gradient(90deg, ${primaryHex}, ${secondaryHex})` }
          }
        />

        {/* 3. Timing Controls (Seconds-first + optional BPM toggle) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-studio-body">
                {showBpmMode ? 'Ritmo (BPM opcional)' : 'Troca / Ciclo (segundos)'}
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                  {showBpmMode ? `${currentBpm} BPM` : formatSecondsPt(cycleSeconds)}
                </span>
                <button
                  type="button"
                  onClick={() => setShowBpmMode((v) => !v)}
                  className="rounded border border-studio-border bg-studio-bg px-1.5 py-0.5 text-[10px] font-medium text-studio-muted hover:text-studio-text whitespace-nowrap"
                >
                  {showBpmMode ? 'Usar seg' : 'BPM'}
                </button>
              </div>
            </div>

            {showBpmMode ? (
              <>
                <input
                  type="range"
                  min={2}
                  max={200}
                  step={1}
                  value={currentBpm}
                  onChange={(e) => setCycleSeconds(bpmToSeconds(Number(e.target.value)))}
                  aria-label="Velocidade do movimento em BPM"
                  className="h-7 w-full cursor-pointer accent-blue-600"
                />
                <div className="flex items-center justify-between text-[11px] text-studio-muted tabular-nums">
                  <span>Equivale a {formatSecondsPt(cycleSeconds)} por ciclo</span>
                  <div className="flex gap-1">
                    {[15, 30, 60, 120].map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setCycleSeconds(bpmToSeconds(b))}
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                          Math.abs(currentBpm - b) <= 2
                            ? 'border-blue-500/70 bg-blue-600/15 text-blue-700 dark:text-blue-300'
                            : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <input
                  type="range"
                  min={0.3}
                  max={30}
                  step={0.1}
                  value={cycleSeconds}
                  onChange={(e) => setCycleSeconds(clampCycleSeconds(Number(e.target.value)))}
                  aria-label="Tempo de troca em segundos"
                  className="h-7 w-full cursor-pointer accent-blue-600"
                />
                <div className="flex items-center gap-1.5">
                  {CHASE_CYCLE_PRESETS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setCycleSeconds(sec)}
                      className={`min-h-[28px] flex-1 rounded-md border text-[11px] font-medium tabular-nums transition-colors ${
                        Math.abs(cycleSeconds - sec) < 0.08
                          ? 'border-blue-500/70 bg-blue-600/15 text-blue-700 dark:text-blue-300'
                          : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {formatSecondsPt(sec)}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-studio-body">Segurar cor (pausa)</span>
              <span className="font-mono font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                {holdSeconds <= 0.05 ? 'Sem pausa' : formatSecondsPt(holdSeconds)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={15}
              step={0.5}
              value={holdSeconds}
              onChange={(e) => setHoldSeconds(clampHoldSeconds(Number(e.target.value)))}
              aria-label="Tempo segurando cada cor antes de trocar"
              className="h-7 w-full cursor-pointer accent-blue-600"
            />
            <div className="flex items-center gap-1.5">
              {CHASE_HOLD_PRESETS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setHoldSeconds(sec)}
                  className={`min-h-[28px] flex-1 rounded-md border text-[11px] font-medium tabular-nums transition-colors ${
                    Math.abs(holdSeconds - sec) < 0.08
                      ? 'border-blue-500/70 bg-blue-600/15 text-blue-700 dark:text-blue-300'
                      : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {formatSecondsPt(sec)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 4. Brightness range + Direction */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-studio-body">Brilho do efeito</span>
              <span className="font-mono font-semibold text-studio-text tabular-nums">
                {minBrightness}% – {maxBrightness}%
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-0.5 text-[11px] text-studio-muted">
                <span className="flex justify-between tabular-nums">
                  <span>Mínimo</span>
                  <span className="font-mono text-studio-text">{minBrightness}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={minBrightness}
                  onChange={(e) => handleMinBrightnessChange(Number(e.target.value))}
                  aria-label="Brilho mínimo do movimento"
                  className="h-6 w-full cursor-pointer accent-blue-600"
                />
              </label>
              <label className="space-y-0.5 text-[11px] text-studio-muted">
                <span className="flex justify-between tabular-nums">
                  <span>Máximo</span>
                  <span className="font-mono text-studio-text">{maxBrightness}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={maxBrightness}
                  onChange={(e) => handleMaxBrightnessChange(Number(e.target.value))}
                  aria-label="Brilho máximo do movimento"
                  className="h-6 w-full cursor-pointer accent-blue-600"
                />
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-studio-body">Direção do movimento</span>
            <div className="grid grid-cols-3 gap-1.5">
              {DIRECTION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDirection(opt.id)}
                  className={`min-h-[36px] rounded-lg border px-2 text-xs font-medium whitespace-nowrap transition-colors ${
                    direction === opt.id
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 5. Target Scope */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-studio-body">Aplicar em</label>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTargetScope('all')}
              className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                targetScope === 'all'
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated'
              }`}
            >
              Todo o palco
            </button>
            {groupNames.map((grp) => {
              const key = `group:${grp}`;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTargetScope(key)}
                  className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    targetScope === key
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated'
                  }`}
                >
                  {grp}
                </button>
              );
            })}
          </div>
        </div>

        {/* 6. Name & Actions */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={`Nome opcional (ex: ${activePreset.label} Louvor)`}
            className="h-10 flex-1 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleSave(false)}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-3.5 text-xs font-semibold text-studio-text hover:bg-studio-elevated whitespace-nowrap sm:flex-initial"
            >
              <Plus className="h-3.5 w-3.5" />
              {editingChaseId ? 'Salvar Alterações' : 'Salvar'}
            </button>
            <button
              type="button"
              onClick={() => handleSave(true)}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap sm:flex-initial"
            >
              <Play className="h-3.5 w-3.5" />
              {editingChaseId ? 'Salvar e Ativar' : 'Ativar Agora'}
            </button>
          </div>
        </div>
      </div>

      {/* Saved Motions Grid */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs text-studio-muted">
          <span className="font-semibold text-studio-text">Movimentos Salvos</span>
          <span className="tabular-nums">{chases.length} efeito(s)</span>
        </div>

        {chases.length === 0 ? (
          <div className="rounded-xl border border-dashed border-studio-border bg-studio-panel p-6 text-center text-xs text-studio-muted">
            Nenhum movimento salvo ainda. Use o criador acima para montar seu primeiro efeito.
          </div>
        ) : (
          <div className={`grid grid-cols-1 gap-2.5 ${compact ? '' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
            {chases.map((chase) => {
              const isActive = activeChaseId === chase.id;
              const isEditing = editingChaseId === chase.id;
              const meta = MOTION_EFFECT_PRESETS.find((p) => p.id === chase.effect);
              const scopeLabel =
                !chase.targetScope || chase.targetScope === 'all'
                  ? 'Todo o palco'
                  : chase.targetScope.slice(6);
              const timing = resolveChaseTiming(chase);
              const metadataParts = [
                meta?.label ?? chase.effect,
                scopeLabel,
                formatSecondsPt(timing.cycleSeconds),
                ...(timing.holdSeconds > 0 ? [`segura ${formatSecondsPt(timing.holdSeconds)}`] : []),
                `${timing.minBrightness}%–${timing.maxBrightness}%`,
                formatDirectionLabel(timing.direction),
              ];

              return (
                <div
                  key={chase.id}
                  className={`space-y-3 rounded-xl border p-3.5 transition-colors ${
                    isActive
                      ? 'border-blue-500 bg-studio-elevated'
                      : isEditing
                        ? 'border-blue-500/60 bg-studio-panel'
                        : 'border-studio-border bg-studio-panel'
                  }`}
                >
                  <div className="h-1.5 w-full rounded-full" style={getChasePreviewStyle(chase)} />
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-studio-text">
                        {chase.name}
                        {isActive && chasePaused ? ' · Pausado' : ''}
                      </div>
                      <div className="mt-0.5 text-[11px] leading-relaxed text-studio-muted tabular-nums">
                        {metadataParts.join(' · ')}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(chase)}
                        title="Editar movimento"
                        aria-label={`Editar ${chase.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (editingChaseId === chase.id) resetForm();
                          onDeleteChase(chase.id);
                        }}
                        title="Excluir movimento"
                        aria-label={`Excluir ${chase.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-muted hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isActive && onTogglePauseChase ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={onTogglePauseChase}
                        className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-semibold text-studio-text hover:bg-studio-elevated whitespace-nowrap"
                      >
                        {chasePaused ? (
                          <>
                            <Play className="h-3.5 w-3.5" />
                            Retomar
                          </>
                        ) : (
                          <>
                            <Pause className="h-3.5 w-3.5" />
                            Pausar
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleChase(chase.id)}
                        className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" />
                        Parar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleChase(chase.id)}
                      className={`flex h-10 w-full items-center justify-center gap-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                        isActive
                          ? 'bg-blue-600 text-white hover:bg-blue-500'
                          : 'border border-studio-border bg-studio-bg text-studio-text hover:bg-studio-elevated'
                      }`}
                    >
                      {isActive ? (
                        <>
                          <Square className="h-3.5 w-3.5 fill-current" />
                          Parar Movimento
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          Ligar Movimento
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
