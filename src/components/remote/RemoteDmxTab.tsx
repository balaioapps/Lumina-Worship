import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  EyeOff,
  Lightbulb,
  Palette,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Waves,
} from 'lucide-react';
import {
  buildDmxQuickScopes,
  getDmxScopeDisplayName,
  resolveDmxScopeZones,
} from '../../lib/dmxScopes';
import { resolveZoneCalibration } from '../../lib/dmxUsbDriver';
import { computeUStagePositions, formatLedVisual } from '../operator/DmxMiniStageMonitor';
import { DmxColorWheel } from '../shared/DmxColorWheel';
import { DmxMotionCreator } from '../shared/DmxMotionCreator';
import type { DmxRgbwValues, RemoteCommand, RemoteSnapshot } from '../../types/worship';

interface RemoteDmxTabProps {
  snapshot: RemoteSnapshot | null;
  onSendCommand: (cmd: RemoteCommand) => Promise<void> | void;
}

type DmxSubTab = 'stage' | 'scenes' | 'color' | 'motion';

const SCENE_ACCENTS = ['#2563EB', '#F59E0B', '#EA580C', '#6366F1', '#10B981', '#EC4899', '#E2E8F0'];
const FADE_OPTIONS = [0, 0.8, 1.5, 2.5, 4.0];

export function RemoteDmxTab({ snapshot, onSendCommand }: RemoteDmxTabProps) {
  const dmx = snapshot?.dmx;
  const [subTab, setSubTab] = useState<DmxSubTab>('stage');
  const [selectedScope, setSelectedScope] = useState<string>('all');
  const [creatingScene, setCreatingScene] = useState(false);
  const [newSceneName, setNewSceneName] = useState('');
  const [newSceneAccent, setNewSceneAccent] = useState('#2563EB');

  // Optimistic local state for butter-smooth dragging over Wi-Fi
  const [optimisticMaster, setOptimisticMaster] = useState<number | null>(null);
  const [optimisticColor, setOptimisticColor] = useState<{
    r: number;
    g: number;
    b: number;
    w: number;
    dimmer: number;
  } | null>(null);

  const masterThrottleRef = useRef<number | null>(null);
  const pendingMasterRef = useRef<number | null>(null);
  const colorThrottleRef = useRef<number | null>(null);
  const pendingColorRef = useRef<{ scope: string; values: Partial<DmxRgbwValues> } | null>(null);
  const onSendCommandRef = useRef(onSendCommand);
  onSendCommandRef.current = onSendCommand;

  // Clear optimistic overrides once authoritative server snapshot arrives
  useEffect(() => {
    setOptimisticMaster(null);
    setOptimisticColor(null);
  }, [dmx?.masterDimmer, dmx?.activeSceneId, dmx?.blackout]);

  useEffect(() => {
    return () => {
      if (masterThrottleRef.current) {
        window.clearTimeout(masterThrottleRef.current);
        masterThrottleRef.current = null;
      }
      if (pendingMasterRef.current !== null) {
        const finalMaster = pendingMasterRef.current;
        pendingMasterRef.current = null;
        void onSendCommandRef.current({ action: 'DMX_SET_MASTER', value: finalMaster });
      }
      if (colorThrottleRef.current) {
        window.clearTimeout(colorThrottleRef.current);
        colorThrottleRef.current = null;
      }
      if (pendingColorRef.current) {
        const pending = pendingColorRef.current;
        pendingColorRef.current = null;
        void onSendCommandRef.current({
          action: 'DMX_SET_SCOPE_COLOR',
          scope: pending.scope,
          values: pending.values,
        });
      }
    };
  }, []);

  const emitMasterThrottled = useCallback(
    (value: number) => {
      setOptimisticMaster(value);
      pendingMasterRef.current = value;
      if (masterThrottleRef.current) return;
      const sendNow = () => {
        const pending = pendingMasterRef.current;
        pendingMasterRef.current = null;
        if (pending !== null) {
          void onSendCommand({ action: 'DMX_SET_MASTER', value: pending });
        }
      };
      sendNow();
      masterThrottleRef.current = window.setTimeout(() => {
        masterThrottleRef.current = null;
        if (pendingMasterRef.current !== null) {
          sendNow();
        }
      }, 65);
    },
    [onSendCommand]
  );

  const emitColorThrottled = useCallback(
    (scope: string, values: Partial<DmxRgbwValues>) => {
      pendingColorRef.current = { scope, values };
      if (colorThrottleRef.current) return;
      const sendNow = () => {
        const pending = pendingColorRef.current;
        pendingColorRef.current = null;
        if (pending) {
          void onSendCommand({
            action: 'DMX_SET_SCOPE_COLOR',
            scope: pending.scope,
            values: pending.values,
          });
        }
      };
      sendNow();
      colorThrottleRef.current = window.setTimeout(() => {
        colorThrottleRef.current = null;
        if (pendingColorRef.current) {
          sendNow();
        }
      }, 75);
    },
    [onSendCommand]
  );

  const zones = dmx?.zones ?? [];
  const stageGroups = useMemo(() => {
    const map = new Map<string, typeof zones>();
    for (const z of zones) {
      const grp = z.group?.trim() || 'Geral';
      const arr = map.get(grp) ?? [];
      arr.push(z);
      map.set(grp, arr);
    }
    return Array.from(map.entries()).map(([name, grpZones]) => ({ name, zones: grpZones }));
  }, [zones]);

  const quickScopes = useMemo(() => buildDmxQuickScopes(zones), [zones]);

  const selectedZoneIdSet = useMemo(() => {
    if (selectedScope === 'all') return new Set<string>();
    return new Set(resolveDmxScopeZones(zones, selectedScope, false).map((z) => z.id));
  }, [zones, selectedScope]);

  const positions = useMemo(() => computeUStagePositions(zones), [zones]);

  const displayedColor = useMemo(() => {
    if (optimisticColor) return optimisticColor;
    const matched = resolveDmxScopeZones(zones, selectedScope, true);
    const targetZone = matched[0] ?? zones[0];
    const vals = targetZone ? dmx?.liveValues[targetZone.id] : undefined;
    return {
      r: vals?.r ?? 255,
      g: vals?.g ?? 200,
      b: vals?.b ?? 120,
      w: vals?.w ?? 0,
      dimmer: vals?.dimmer ?? 220,
    };
  }, [dmx?.liveValues, optimisticColor, selectedScope, zones]);

  if (!dmx) {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-studio-border bg-studio-surface p-6 text-center">
        <Lightbulb className="mb-3 h-10 w-10 text-studio-subtle" />
        <h3 className="text-sm font-semibold text-studio-text">Palco DMX indisponível</h3>
        <p className="mt-1 max-w-xs text-xs text-studio-muted">
          Ative o módulo de Iluminação DMX no computador principal para controlar as luzes por este celular.
        </p>
      </div>
    );
  }

  const effectiveMaster = optimisticMaster ?? dmx.masterDimmer;
  const masterPct = Math.round((effectiveMaster / 255) * 100);
  const activeScene = dmx.scenes.find((s) => s.id === dmx.activeSceneId);
  const activeChase = dmx.chases.find((c) => c.id === dmx.activeChaseId);
  const selectedGroupLabel = selectedScope.startsWith('group:')
    ? getDmxScopeDisplayName(selectedScope)
    : null;
  const selectedZone =
    selectedScope !== 'all' && !selectedScope.startsWith('group:')
      ? zones.find((z) => z.id === selectedScope) ?? null
      : null;

  const handleSaveNewScene = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSceneName.trim();
    if (!clean) return;
    void onSendCommand({
      action: 'DMX_SAVE_SCENE',
      name: clean,
      accentHex: newSceneAccent,
      description: 'Criada pelo celular',
    });
    setNewSceneName('');
    setCreatingScene(false);
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* Pinned Touch Master Bar (Blackout + Master Dimmer always 1 tap away) */}
      <div className="shrink-0 rounded-2xl border border-studio-border bg-studio-surface p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-studio-text">
              {dmx.blackout
                ? 'BLACKOUT ATIVO'
                : activeChase
                  ? `Movimento: ${activeChase.name}`
                  : activeScene?.name ?? 'Ajuste Manual'}
            </div>
            <div className="truncate text-[11px] text-studio-muted tabular-nums">
              {zones.filter((z) => z.enabled).length} PAR ativos · Fade {dmx.fadeSeconds.toFixed(1)}s
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onSendCommand({ action: 'DMX_TOGGLE_BLACKOUT' })}
            className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors whitespace-nowrap ${
              dmx.blackout
                ? 'bg-rose-600 text-white shadow-sm'
                : 'border border-rose-500/40 bg-rose-600/12 text-rose-700 dark:text-rose-300'
            }`}
          >
            <EyeOff className="h-4 w-4" />
            {dmx.blackout ? 'Voltar Luz' : 'Blackout'}
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span className="shrink-0 text-[11px] font-semibold text-studio-body">Master</span>
          <input
            type="range"
            min={0}
            max={255}
            value={effectiveMaster}
            onChange={(e) => emitMasterThrottled(Number(e.target.value))}
            aria-label="Master Dimmer do Palco"
            className="h-7 min-w-0 flex-1 cursor-pointer accent-blue-600"
          />
          <span className="w-11 shrink-0 text-right font-mono text-sm font-bold text-studio-text tabular-nums">
            {masterPct}%
          </span>
        </div>
      </div>

      {/* Touch Sub-Navigation (4 ergonomic tabs) */}
      <div className="grid shrink-0 grid-cols-4 gap-1 rounded-xl border border-studio-border bg-studio-surface p-1">
        {(
          [
            { id: 'stage', label: 'Palco', icon: Lightbulb },
            { id: 'scenes', label: 'Cenas', icon: Sparkles },
            { id: 'color', label: 'Cores', icon: Palette },
            { id: 'motion', label: 'Efeitos', icon: Waves },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Tab Content */}
      <div className="min-h-0 flex-1 overflow-y-auto space-y-3 pb-2 pr-0.5">
        {/* 1. PALCO: Touch-first U-Stage Map + Quick Scenes */}
        {subTab === 'stage' && (
          <>
            {/* Dark U-Stage Map (always dark for true RGB glow) */}
            <div
              className="relative h-[200px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1018]"
              onClick={() => {
                if (selectedScope !== 'all') setSelectedScope('all');
              }}
            >
              <svg
                viewBox="0 0 320 200"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
              >
                <path
                  d="M 32 152 L 32 28 L 288 28 L 288 152"
                  fill="none"
                  stroke="#475569"
                  strokeWidth="1.25"
                  strokeDasharray="4 4"
                />
                <line x1="64" y1="168" x2="256" y2="168" stroke="#334155" strokeWidth="1.5" />
              </svg>

              <span className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 text-[10px] font-semibold tracking-wider text-slate-400">
                FUNDO
              </span>
              <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] font-semibold tracking-wider text-slate-400">
                ALTAR
              </span>

              {zones.map((zone) => {
                const pos = positions.get(zone.id) ?? { x: 0.5, y: 0.5 };
                const live = dmx.liveValues[zone.id] ?? {
                  dimmer: 0,
                  r: 0,
                  g: 0,
                  b: 0,
                  w: 0,
                  strobe: 0,
                };
                const cal = resolveZoneCalibration(zone, dmx.rgbCalibration, dmx.groupCalibrations);
                const visual = formatLedVisual(live, dmx.blackout || !zone.enabled, cal);
                const isDirect = selectedScope === zone.id;
                const isSelected = isDirect || selectedZoneIdSet.has(zone.id);

                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedScope(isDirect ? 'all' : zone.id);
                    }}
                    aria-label={`${zone.name} ${visual.pct}%`}
                    style={{
                      left: `${(pos.x * 100).toFixed(1)}%`,
                      top: `${(pos.y * 100).toFixed(1)}%`,
                    }}
                    className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                  >
                    <span
                      style={{
                        backgroundColor: visual.cssColor,
                        boxShadow:
                          visual.pct > 6
                            ? `0 0 16px ${visual.cssColor}`
                            : 'inset 0 0 6px rgba(0,0,0,0.8)',
                      }}
                      className={`h-6 w-6 rounded-full border-2 transition-transform ${
                        isSelected ? 'scale-115 border-white ring-2 ring-blue-400' : 'border-white/35'
                      } ${!zone.enabled ? 'opacity-35' : ''}`}
                    />
                  </button>
                );
              })}

              <div className="pointer-events-none absolute bottom-2 left-3 max-w-[140px] truncate text-[10px] font-medium text-blue-300">
                {selectedZone
                  ? selectedZone.name
                  : selectedGroupLabel
                    ? `Grupo: ${selectedGroupLabel}`
                    : 'Todo o palco'}
              </div>
            </div>

            {/* Group Quick Select (Altar, U Completo, Laterais, Fundo) */}
            <div className="flex flex-wrap gap-1.5">
              {quickScopes.map((item) => {
                const active = selectedScope === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSelectedScope(item.key)}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                      active
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-studio-border bg-studio-surface text-studio-body'
                    }`}
                  >
                    {item.label} ({item.count})
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setSubTab('color')}
                className="ml-auto flex min-h-[40px] items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-600/12 px-3 text-xs font-semibold text-blue-700 dark:text-blue-300 whitespace-nowrap"
              >
                <Palette className="h-3.5 w-3.5" />
                Trocar Cor
              </button>
            </div>

            {/* Quick 1-Tap Scenes */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-studio-muted">
                <span className="font-semibold text-studio-text">Cenas Rápidas</span>
                <button
                  type="button"
                  onClick={() => setSubTab('scenes')}
                  className="font-medium text-blue-600 dark:text-blue-400"
                >
                  Ver todas
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {dmx.scenes.slice(0, 6).map((sc) => {
                  const isActive = dmx.activeSceneId === sc.id && !dmx.blackout;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() =>
                        void onSendCommand({ action: 'DMX_TRIGGER_SCENE', sceneId: sc.id })
                      }
                      className={`flex min-h-[52px] items-center gap-2.5 rounded-xl border px-3 text-left transition-colors ${
                        isActive
                          ? 'border-blue-500 bg-blue-600/15 text-studio-text font-semibold'
                          : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/25"
                        style={{ backgroundColor: sc.accentHex }}
                      />
                      <span className="min-w-0 truncate text-xs">{sc.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* 2. CENAS: Full Scene Pads + Save New Scene + Fade Control */}
        {subTab === 'scenes' && (
          <div className="space-y-3">
            {/* Fade Speed Row */}
            <div className="rounded-2xl border border-studio-border bg-studio-surface p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-studio-text">Transição (Fade)</span>
                <span className="font-mono text-studio-muted tabular-nums">
                  {dmx.fadeSeconds.toFixed(1)}s
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {FADE_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => void onSendCommand({ action: 'DMX_SET_FADE', seconds: sec })}
                    className={`min-h-[40px] rounded-lg border font-mono text-xs font-semibold tabular-nums ${
                      Math.abs(dmx.fadeSeconds - sec) < 0.05
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-studio-border bg-studio-bg text-studio-body'
                    }`}
                  >
                    {sec === 0 ? '0s' : `${sec}s`}
                  </button>
                ))}
              </div>
            </div>

            {/* Save Current Look as New Scene */}
            {creatingScene ? (
              <form
                onSubmit={handleSaveNewScene}
                className="rounded-2xl border border-blue-500/40 bg-studio-surface p-3.5 space-y-3"
              >
                <div className="text-xs font-semibold text-studio-text">Salvar estado atual como cena</div>
                <input
                  type="text"
                  value={newSceneName}
                  onChange={(e) => setNewSceneName(e.target.value)}
                  placeholder="Nome da cena (ex: Louvor Roxo)"
                  autoFocus
                  className="h-11 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm text-studio-text focus:border-blue-500 focus:outline-none"
                />
                <div className="flex flex-wrap gap-2">
                  {SCENE_ACCENTS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setNewSceneAccent(hex)}
                      style={{ backgroundColor: hex }}
                      className={`h-8 w-8 rounded-full border-2 ${
                        newSceneAccent === hex ? 'border-white ring-2 ring-blue-500' : 'border-black/20'
                      }`}
                      aria-label={`Cor ${hex}`}
                    />
                  ))}
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 text-xs font-semibold text-white"
                  >
                    <Save className="h-4 w-4" />
                    Salvar Cena
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreatingScene(false)}
                    className="h-11 rounded-xl border border-studio-border px-4 text-xs font-medium text-studio-body"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setCreatingScene(true)}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-blue-500/40 bg-blue-600/12 text-xs font-semibold text-blue-700 dark:text-blue-300"
              >
                <Plus className="h-4 w-4" />
                Salvar Luz Atual como Nova Cena
              </button>
            )}

            {/* All Scenes Grid */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {dmx.scenes.map((sc) => {
                const isActive = dmx.activeSceneId === sc.id && !dmx.blackout;
                return (
                  <div
                    key={sc.id}
                    className={`rounded-2xl border p-3.5 space-y-2.5 transition-colors ${
                      isActive
                        ? 'border-blue-500 bg-blue-600/12'
                        : 'border-studio-border bg-studio-surface'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        void onSendCommand({ action: 'DMX_TRIGGER_SCENE', sceneId: sc.id })
                      }
                      className="flex w-full items-center gap-3 text-left"
                    >
                      <span
                        className="h-9 w-9 shrink-0 rounded-xl border border-black/15 dark:border-white/20"
                        style={{ backgroundColor: sc.accentHex }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-studio-text">{sc.name}</div>
                        <div className="truncate text-[11px] text-studio-muted tabular-nums">
                          {isActive ? 'Ativa agora' : sc.description || 'Toque para ativar'} · {sc.fadeSeconds.toFixed(1)}s
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 border-t border-studio-border-subtle pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          void onSendCommand({ action: 'DMX_UPDATE_SCENE', sceneId: sc.id })
                        }
                        className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg text-[11px] font-medium text-studio-body"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Atualizar com luz atual
                      </button>
                      {!sc.builtin && (
                        <button
                          type="button"
                          onClick={() =>
                            void onSendCommand({ action: 'DMX_DELETE_SCENE', sceneId: sc.id })
                          }
                          aria-label={`Excluir ${sc.name}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-muted hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. CORES: Touch Color Wheel + Quick Palette + Brightness */}
        {subTab === 'color' && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-studio-border bg-studio-surface p-3.5 space-y-3">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-studio-text">Aplicar cor em</div>
                <div className="flex flex-wrap gap-1.5">
                  {quickScopes.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setSelectedScope(item.key)}
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold whitespace-nowrap tabular-nums ${
                        selectedScope === item.key
                          ? 'border-blue-500 bg-blue-600 text-white'
                          : 'border-studio-border bg-studio-bg text-studio-body'
                      }`}
                    >
                      {item.label} ({item.count})
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-studio-border-subtle pt-4">
                <DmxColorWheel
                  value={displayedColor}
                  customPads={dmx.customColorPads}
                  showDimmer
                  showWhite
                  size={208}
                  compact
                  onChangeColor={(rgb) => {
                    const nextDim = displayedColor.dimmer < 20 ? 220 : displayedColor.dimmer;
                    const nextW = rgb.w ?? 0;
                    setOptimisticColor({ r: rgb.r, g: rgb.g, b: rgb.b, w: nextW, dimmer: nextDim });
                    emitColorThrottled(selectedScope, {
                      r: rgb.r,
                      g: rgb.g,
                      b: rgb.b,
                      w: nextW,
                      dimmer: nextDim,
                    });
                  }}
                  onChangeDimmer={(dim) => {
                    setOptimisticColor({ ...displayedColor, dimmer: dim });
                    emitColorThrottled(selectedScope, { dimmer: dim });
                  }}
                  onChangeWhite={(w) => {
                    setOptimisticColor({ ...displayedColor, w });
                    emitColorThrottled(selectedScope, { w });
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* 4. EFEITOS / MOVIMENTOS: Visual Preset Creator + Toggle List */}
        {subTab === 'motion' && (
          <DmxMotionCreator
            chases={dmx.chases}
            activeChaseId={dmx.activeChaseId}
            groupNames={stageGroups.map((g) => g.name)}
            customPads={dmx.customColorPads}
            compact
            onToggleChase={(chaseId) =>
              void onSendCommand({ action: 'DMX_TOGGLE_CHASE', chaseId })
            }
            onSaveChase={(chase) =>
              void onSendCommand({ action: 'DMX_SAVE_CHASE', chase })
            }
            onDeleteChase={(chaseId) =>
              void onSendCommand({ action: 'DMX_DELETE_CHASE', chaseId })
            }
          />
        )}
      </div>
    </div>
  );
}
