import { useMemo, useState } from 'react';
import { Activity, Rainbow, Sparkles, Waves, Zap, Play, Square, Trash2, Plus } from 'lucide-react';
import type { DmxChase, DmxCustomColorPad } from '../../types/worship';
import { DEFAULT_DMX_PALETTE, DmxColorWheel, rgbToHex } from './DmxColorWheel';

export const MOTION_EFFECT_PRESETS: Array<{
  id: DmxChase['effect'];
  label: string;
  description: string;
  icon: typeof Waves;
  defaultBpm: number;
  usesColors: boolean;
}> = [
  {
    id: 'wave',
    label: 'Onda',
    description: 'Cor passa suavemente de um refletor ao outro',
    icon: Waves,
    defaultBpm: 90,
    usesColors: true,
  },
  {
    id: 'pulse',
    label: 'Pulsar',
    description: 'Respira devagar alternando brilho e cores',
    icon: Activity,
    defaultBpm: 68,
    usesColors: true,
  },
  {
    id: 'rainbow',
    label: 'Arco-íris',
    description: 'Ciclo contínuo colorido pelo palco',
    icon: Rainbow,
    defaultBpm: 80,
    usesColors: false,
  },
  {
    id: 'strobe-sweep',
    label: 'Varredura',
    description: 'Destaque percorre cada refletor no ritmo',
    icon: Zap,
    defaultBpm: 118,
    usesColors: true,
  },
];

const SPEED_PRESETS = [
  { label: 'Lento', bpm: 60 },
  { label: 'Médio', bpm: 95 },
  { label: 'Animado', bpm: 130 },
];

interface DmxMotionCreatorProps {
  chases: DmxChase[];
  activeChaseId: string | null;
  groupNames: string[];
  customPads?: DmxCustomColorPad[];
  compact?: boolean;
  onToggleChase: (chaseId: string) => void;
  onSaveChase: (chase: {
    id?: string;
    name: string;
    effect: DmxChase['effect'];
    speedBpm: number;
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
  onToggleChase,
  onSaveChase,
  onDeleteChase,
}: DmxMotionCreatorProps) {
  const [effect, setEffect] = useState<DmxChase['effect']>('wave');
  const [name, setName] = useState('');
  const [bpm, setBpm] = useState(90);
  const [targetScope, setTargetScope] = useState('all');
  const [primaryColor, setPrimaryColor] = useState({ r: 20, g: 85, b: 255 });
  const [secondaryColor, setSecondaryColor] = useState({ r: 255, g: 135, b: 15 });
  const [editingColorSlot, setEditingColorSlot] = useState<'primary' | 'secondary' | null>(null);

  const activePreset = MOTION_EFFECT_PRESETS.find((p) => p.id === effect) ?? MOTION_EFFECT_PRESETS[0];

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
    const meta = MOTION_EFFECT_PRESETS.find((p) => p.id === nextEffect);
    if (meta) setBpm(meta.defaultBpm);
    if (nextEffect === 'rainbow') setEditingColorSlot(null);
  };

  const buildPayload = (activate: boolean) => {
    const scopeLabel = targetScope === 'all' ? '' : ` (${targetScope.slice(6)})`;
    const fallbackName = `${activePreset.label}${scopeLabel}`;
    return {
      name: name.trim() || fallbackName,
      effect,
      speedBpm: Math.max(30, Math.min(220, bpm)),
      ...(activePreset.usesColors ? { primaryColor, secondaryColor } : {}),
      targetScope,
      activate,
    };
  };

  const handleSave = (activate: boolean) => {
    onSaveChase(buildPayload(activate));
    setName('');
    setEditingColorSlot(null);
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

  return (
    <div className="space-y-5">
      {/* Guided Preset Motion Builder */}
      <div className="rounded-xl border border-studio-border bg-studio-panel p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-studio-text">
              <Sparkles className="h-4 w-4 text-blue-500" />
              Criar Movimento Fácil
            </h3>
            <p className="text-xs text-studio-muted">
              Escolha um efeito pronto, as cores e a velocidade.
            </p>
          </div>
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
                className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors min-h-[68px] ${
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

            {/* Quick 1-tap pair indicator */}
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

        {/* 3. Target Scope + Speed */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-studio-body">Velocidade</span>
              <span className="font-mono font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                {bpm} BPM
              </span>
            </div>
            <input
              type="range"
              min={30}
              max={200}
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              aria-label="Velocidade do movimento em BPM"
              className="h-7 w-full cursor-pointer accent-blue-600"
            />
            <div className="flex items-center gap-1.5">
              {SPEED_PRESETS.map((sp) => (
                <button
                  key={sp.label}
                  type="button"
                  onClick={() => setBpm(sp.bpm)}
                  className={`min-h-[28px] flex-1 rounded-md border text-[11px] font-medium transition-colors ${
                    Math.abs(bpm - sp.bpm) <= 5
                      ? 'border-blue-500/70 bg-blue-600/15 text-blue-700 dark:text-blue-300'
                      : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {sp.label} · {sp.bpm}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 4. Name & Actions */}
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
              className="flex h-10 flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-3.5 text-xs font-semibold text-studio-text hover:bg-studio-elevated whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Salvar
            </button>
            <button
              type="button"
              onClick={() => handleSave(true)}
              className="flex h-10 flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              Ativar Agora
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
              const meta = MOTION_EFFECT_PRESETS.find((p) => p.id === chase.effect);
              const scopeLabel =
                !chase.targetScope || chase.targetScope === 'all'
                  ? 'Todo o palco'
                  : chase.targetScope.slice(6);
              return (
                <div
                  key={chase.id}
                  className={`rounded-xl border p-3.5 space-y-3 transition-colors ${
                    isActive
                      ? 'border-blue-500 bg-studio-elevated'
                      : 'border-studio-border bg-studio-panel'
                  }`}
                >
                  <div className="h-1.5 w-full rounded-full" style={getChasePreviewStyle(chase)} />
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-studio-text">
                        {chase.name}
                      </div>
                      <div className="mt-0.5 text-[11px] text-studio-muted tabular-nums">
                        {meta?.label ?? chase.effect} · {scopeLabel} · {chase.speedBpm} BPM
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteChase(chase.id)}
                      title="Excluir movimento"
                      aria-label={`Excluir ${chase.name}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-muted hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleChase(chase.id)}
                    className={`flex h-10 w-full items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors ${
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
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
