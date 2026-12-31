import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  EyeOff,
  Lightbulb,
  Palette,
  Pause,
  Play,
  Plus,
  Repeat,
  Save,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Trash2,
  Waves,
} from 'lucide-react';
import { DEFAULT_DMX_FLASH_BUTTONS } from '../../data/defaultDmx';
import {
  buildDmxQuickScopes,
  getDmxScopeDisplayName,
  resolveDmxScopeZones,
} from '../../lib/dmxScopes';
import {
  AUTO_CYCLE_INTERVAL_PRESETS,
  CHASE_TRANSITION_PRESETS,
  DEFAULT_AUTO_CYCLE,
  DEFAULT_CHASE_TRANSITION_SECONDS,
  SCENE_FADE_PRESETS,
  clampTransitionSeconds,
  formatSecondsPt,
  normalizeAutoCycle,
} from '../../lib/dmxTiming';
import {
  applyFlashOverlayZones,
  evaluateChaseFrameZones,
  getChaseTotalPeriodSeconds,
  resolveZoneCalibration,
} from '../../lib/dmxUsbDriver';
import { computeUStagePositions, formatLedVisual } from '../operator/DmxMiniStageMonitor';
import { DmxColorWheel } from '../shared/DmxColorWheel';
import { DmxFlashPadBar } from '../shared/DmxFlashPadBar';
import { DmxMotionCreator } from '../shared/DmxMotionCreator';
import type { DmxRgbwValues, RemoteCommand, RemoteSnapshot } from '../../types/worship';

interface RemoteDmxTabProps {
  snapshot: RemoteSnapshot | null;
  onSendCommand: (cmd: RemoteCommand) => Promise<void> | void;
}

type DmxSubTab = 'stage' | 'scenes' | 'color' | 'motion';

const SCENE_ACCENTS = ['#2563EB', '#F59E0B', '#EA580C', '#6366F1', '#10B981', '#EC4899', '#E2E8F0'];
const FADE_OPTIONS = SCENE_FADE_PRESETS;

function clampByte(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(255, Math.round(v)));
}

export function RemoteDmxTab({ snapshot, onSendCommand }: RemoteDmxTabProps) {
  const dmx = snapshot?.dmx;
  const [subTab, setSubTab] = useState<DmxSubTab>('stage');
  const [selectedScope, setSelectedScope] = useState<string>('all');
  const [creatingScene, setCreatingScene] = useState(false);
  const [newSceneName, setNewSceneName] = useState('');
  const [newSceneAccent, setNewSceneAccent] = useState('#2563EB');
  const [newSceneFade, setNewSceneFade] = useState<number>(dmx?.fadeSeconds ?? 1.5);
  const [heldFlashId, setHeldFlashId] = useState<string | null>(null);
  const [chasePhaseCycles, setChasePhaseCycles] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const chasePhaseRef = useRef<number>(0);
  const chaseLastTickRef = useRef<number>(performance.now());
  const lastChaseIdRef = useRef<string | null>(null);

  // Optimistic local state for butter-smooth dragging over Wi-Fi
  const [optimisticMaster, setOptimisticMaster] = useState<number | null>(null);
  const [optimisticColor, setOptimisticColor] = useState<{
    r: number;
    g: number;
    b: number;
    w: number;
    dimmer: number;
    strobe: number;
  } | null>(null);

  const masterThrottleRef = useRef<number | null>(null);
  const masterInFlightRef = useRef<boolean>(false);
  const pendingMasterRef = useRef<number | null>(null);
  const colorThrottleRef = useRef<number | null>(null);
  const colorInFlightRef = useRef<boolean>(false);
  const pendingColorRef = useRef<{ scope: string; values: Partial<DmxRgbwValues> } | null>(null);
  const onSendCommandRef = useRef(onSendCommand);
  onSendCommandRef.current = onSendCommand;

  const zones = dmx?.zones ?? [];
  const activeChase = dmx?.chases.find((c) => c.id === dmx.activeChaseId) ?? null;

  const serverScopeColor = useMemo(() => {
    const matched = resolveDmxScopeZones(zones, selectedScope, true);
    const targetZone = matched[0] ?? zones[0];
    const vals = targetZone ? dmx?.liveValues[targetZone.id] : undefined;
    return {
      r: vals?.r ?? 255,
      g: vals?.g ?? 200,
      b: vals?.b ?? 120,
      w: vals?.w ?? 0,
      dimmer: vals?.dimmer ?? 220,
      strobe: vals?.strobe ?? 0,
    };
  }, [dmx?.liveValues, selectedScope, zones]);

  const serverScopeColorKey = `${serverScopeColor.r},${serverScopeColor.g},${serverScopeColor.b},${serverScopeColor.w},${serverScopeColor.dimmer},${serverScopeColor.strobe}`;

  // Clear optimistic master only when server echoes back and no local drag is queued or in flight
  useEffect(() => {
    if (
      !masterInFlightRef.current &&
      masterThrottleRef.current === null &&
      pendingMasterRef.current === null
    ) {
      setOptimisticMaster(null);
    }
  }, [dmx?.masterDimmer, dmx?.activeSceneId, dmx?.blackout]);

  // Clear optimistic color when authoritative server values update (from PC, scene, or settled drag)
  useEffect(() => {
    if (
      !colorInFlightRef.current &&
      colorThrottleRef.current === null &&
      pendingColorRef.current === null
    ) {
      setOptimisticColor(null);
    }
  }, [serverScopeColorKey, dmx?.activeSceneId, dmx?.blackout, selectedScope]);

  // Lightweight 15fps local phase accumulator for active chases (freezes cleanly when paused)
  useEffect(() => {
    const activeId = activeChase?.id ?? null;
    if (lastChaseIdRef.current !== activeId) {
      lastChaseIdRef.current = activeId;
      chasePhaseRef.current = 0;
      chaseLastTickRef.current = performance.now();
      setChasePhaseCycles(0);
    }
    if (!activeChase || !activeChase.active || dmx?.blackout || dmx?.chasePaused || subTab !== 'stage') {
      return;
    }
    chaseLastTickRef.current = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.25, Math.max(0, (now - chaseLastTickRef.current) / 1000));
      chaseLastTickRef.current = now;
      const period = Math.max(0.3, getChaseTotalPeriodSeconds(activeChase));
      chasePhaseRef.current += dt / period;
      setChasePhaseCycles(chasePhaseRef.current);
    }, 66);
    return () => window.clearInterval(id);
  }, [activeChase, dmx?.blackout, dmx?.chasePaused, subTab]);

  // Countdown tick for auto-rotation display
  const autoCycle = useMemo(
    () => normalizeAutoCycle(dmx?.autoCycle ?? DEFAULT_AUTO_CYCLE),
    [dmx?.autoCycle]
  );

  useEffect(() => {
    if (!autoCycle.enabled || autoCycle.paused || dmx?.blackout || !autoCycle.nextSwitchAt) {
      return;
    }
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [autoCycle.enabled, autoCycle.paused, autoCycle.nextSwitchAt, dmx?.blackout]);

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

  const flushMasterQueue = useCallback(() => {
    if (masterInFlightRef.current || masterThrottleRef.current !== null) return;
    const nextMaster = pendingMasterRef.current;
    if (nextMaster === null) return;
    pendingMasterRef.current = null;
    masterInFlightRef.current = true;
    Promise.resolve(onSendCommandRef.current({ action: 'DMX_SET_MASTER', value: nextMaster }))
      .catch(() => {
        // handled by parent
      })
      .finally(() => {
        masterInFlightRef.current = false;
        if (pendingMasterRef.current !== null) {
          masterThrottleRef.current = window.setTimeout(() => {
            masterThrottleRef.current = null;
            flushMasterQueue();
          }, 55);
        }
      });
  }, []);

  const flushColorQueue = useCallback(() => {
    if (colorInFlightRef.current || colorThrottleRef.current !== null) return;
    const pending = pendingColorRef.current;
    if (!pending) return;
    pendingColorRef.current = null;
    colorInFlightRef.current = true;
    Promise.resolve(
      onSendCommandRef.current({
        action: 'DMX_SET_SCOPE_COLOR',
        scope: pending.scope,
        values: pending.values,
      })
    )
      .catch(() => {
        // handled by parent
      })
      .finally(() => {
        colorInFlightRef.current = false;
        if (pendingColorRef.current !== null) {
          colorThrottleRef.current = window.setTimeout(() => {
            colorThrottleRef.current = null;
            flushColorQueue();
          }, 65);
        }
      });
  }, []);

  const emitMasterThrottled = useCallback(
    (value: number) => {
      setOptimisticMaster(value);
      pendingMasterRef.current = value;
      flushMasterQueue();
    },
    [flushMasterQueue]
  );

  const emitColorThrottled = useCallback(
    (scope: string, values: Partial<DmxRgbwValues>) => {
      const prev = pendingColorRef.current;
      if (prev && prev.scope === scope) {
        pendingColorRef.current = { scope, values: { ...prev.values, ...values } };
      } else {
        pendingColorRef.current = { scope, values };
      }
      flushColorQueue();
    },
    [flushColorQueue]
  );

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

  const displayedColor = optimisticColor ?? serverScopeColor;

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
  const masterFactor = dmx.blackout ? 0 : Math.max(0, Math.min(1, effectiveMaster / 255));
  const activeScene = dmx.scenes.find((s) => s.id === dmx.activeSceneId);
  const selectedGroupLabel = selectedScope.startsWith('group:')
    ? getDmxScopeDisplayName(selectedScope)
    : null;
  const selectedZone =
    selectedScope !== 'all' && !selectedScope.startsWith('group:')
      ? zones.find((z) => z.id === selectedScope) ?? null
      : null;

  const flashButtons =
    dmx.flashButtons && dmx.flashButtons.length > 0
      ? dmx.flashButtons
      : DEFAULT_DMX_FLASH_BUTTONS;
  const effectiveActiveFlashId = dmx.blackout ? null : heldFlashId ?? dmx.activeFlashId ?? null;
  const activeFlashButton = effectiveActiveFlashId
    ? flashButtons.find((b) => b.id === effectiveActiveFlashId) ?? null
    : null;

  const baseCalibratedZones = Object.fromEntries(
    zones.map((z) => {
      const base = dmx.liveValues[z.id] ?? {
        dimmer: 0,
        r: 0,
        g: 0,
        b: 0,
        w: 0,
        strobe: 0,
      };
      const cal = resolveZoneCalibration(z, dmx.rgbCalibration, dmx.groupCalibrations);
      return [
        z.id,
        {
          dimmer: clampByte(base.dimmer * masterFactor),
          r: clampByte(base.r * cal.r),
          g: clampByte(base.g * cal.g),
          b: clampByte(base.b * cal.b),
          w: clampByte(base.w * cal.w),
          strobe: clampByte(base.strobe ?? 0),
        },
      ];
    })
  );

  // Compute chase-animated zone values locally using the exact same engine math as the USB DMX driver
  const chasedZoneMap =
    activeChase && activeChase.active && !dmx.blackout
      ? evaluateChaseFrameZones(
          zones,
          baseCalibratedZones,
          activeChase,
          chasePhaseCycles,
          effectiveMaster,
          dmx.rgbCalibration,
          dmx.groupCalibrations
        )
      : null;

  const previewZoneMap =
    activeFlashButton && !dmx.blackout
      ? applyFlashOverlayZones(
          zones,
          chasedZoneMap ?? baseCalibratedZones,
          activeFlashButton,
          1,
          dmx.rgbCalibration,
          dmx.groupCalibrations
        )
      : chasedZoneMap;

  const suggestDominantAccent = () => {
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let weight = 0;
    for (const z of zones) {
      if (!z.enabled) continue;
      const v = dmx.liveValues[z.id];
      if (!v || v.dimmer <= 5) continue;
      const w = v.dimmer / 255;
      sumR += Math.min(255, v.r + v.w * 0.85) * w;
      sumG += Math.min(255, v.g + v.w * 0.85) * w;
      sumB += Math.min(255, v.b + v.w * 0.85) * w;
      weight += w;
    }
    if (weight <= 0.01) return '#2563EB';
    const toHex = (n: number) => clampByte(n).toString(16).padStart(2, '0');
    return `#${toHex(sumR / weight)}${toHex(sumG / weight)}${toHex(sumB / weight)}`;
  };

  const openMobileCreateScene = () => {
    setNewSceneAccent(suggestDominantAccent());
    setNewSceneFade(dmx.fadeSeconds);
    setCreatingScene(true);
  };

  const handleSaveNewScene = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSceneName.trim();
    if (!clean) return;
    void onSendCommand({
      action: 'DMX_SAVE_SCENE',
      name: clean,
      accentHex: newSceneAccent,
      fadeSeconds: newSceneFade,
      description: 'Criada pelo celular',
    });
    setNewSceneName('');
    setCreatingScene(false);
  };

  const handleHoldFlash = (buttonId: string) => {
    setHeldFlashId(buttonId);
    void onSendCommand({ action: 'DMX_FLASH_HOLD', buttonId });
  };

  const handleReleaseFlash = (buttonId?: string) => {
    setHeldFlashId((cur) => (!buttonId || cur === buttonId ? null : cur));
    void onSendCommand({ action: 'DMX_FLASH_RELEASE', buttonId });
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
                : activeFlashButton
                  ? `Destaque: ${activeFlashButton.label}`
                  : activeChase
                    ? `Movimento: ${activeChase.name}${dmx.chasePaused ? ' (Pausado)' : ''}`
                    : activeScene?.name ?? 'Ajuste Manual'}
            </div>
            <div className="truncate text-[11px] text-studio-muted tabular-nums">
              {zones.filter((z) => z.enabled).length} PAR ativos · Fade {formatSecondsPt(dmx.fadeSeconds)}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {activeChase && !dmx.blackout && (
              <button
                type="button"
                onClick={() => void onSendCommand({ action: 'DMX_TOGGLE_CHASE_PAUSE' })}
                className="flex min-h-[44px] items-center gap-1 rounded-xl border border-studio-border bg-studio-bg px-3 text-xs font-semibold text-studio-text whitespace-nowrap"
              >
                {dmx.chasePaused ? (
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
            )}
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
                const base = dmx.liveValues[zone.id] ?? {
                  dimmer: 0,
                  r: 0,
                  g: 0,
                  b: 0,
                  w: 0,
                  strobe: 0,
                };
                const cal = resolveZoneCalibration(zone, dmx.rgbCalibration, dmx.groupCalibrations);

                const previewed = previewZoneMap?.[zone.id];
                const effective: DmxRgbwValues = previewed
                  ? previewed
                  : {
                      dimmer: clampByte(base.dimmer * masterFactor),
                      r: base.r,
                      g: base.g,
                      b: base.b,
                      w: base.w,
                      strobe: base.strobe ?? 0,
                    };

                const visual = formatLedVisual(
                  effective,
                  dmx.blackout || !zone.enabled,
                  previewed ? undefined : cal
                );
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

            {/* Destaques Rápidos (Hold-to-Flash) */}
            <DmxFlashPadBar
              buttons={flashButtons}
              activeFlashId={effectiveActiveFlashId}
              blackout={dmx.blackout}
              zones={zones}
              onHold={handleHoldFlash}
              onRelease={handleReleaseFlash}
              heartbeatMs={700}
              haptic
              compact
            />

            {/* Quick Active Movement Strip directly on Palco */}
            {activeChase && !dmx.blackout && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-500/40 bg-blue-600/12 px-3 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-blue-700 dark:text-blue-300">
                    {activeChase.name}
                    {dmx.chasePaused ? ' · Pausado' : ''}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void onSendCommand({ action: 'DMX_TOGGLE_CHASE_PAUSE' })}
                    className="flex min-h-[40px] items-center gap-1 rounded-xl border border-studio-border bg-studio-bg px-3 text-xs font-semibold text-studio-text whitespace-nowrap"
                  >
                    {dmx.chasePaused ? (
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
                  {dmx.chases.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const curIdx = dmx.chases.findIndex((c) => c.id === activeChase.id);
                        const nextChase =
                          dmx.chases[(curIdx + 1) % dmx.chases.length] ?? dmx.chases[0];
                        if (nextChase) {
                          void onSendCommand({
                            action: 'DMX_TOGGLE_CHASE',
                            chaseId: nextChase.id,
                          });
                        }
                      }}
                      className="flex min-h-[40px] items-center gap-1 rounded-xl border border-studio-border bg-studio-bg px-3 text-xs font-semibold text-studio-text whitespace-nowrap"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      Próximo
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      void onSendCommand({ action: 'DMX_TOGGLE_CHASE', chaseId: activeChase.id })
                    }
                    className="flex min-h-[40px] items-center gap-1 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    Parar
                  </button>
                </div>
              </div>
            )}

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
                className="ml-auto flex min-h-[44px] items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-600/12 px-3 text-xs font-semibold text-blue-700 dark:text-blue-300 whitespace-nowrap"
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
                {dmx.scenes.slice(0, 8).map((sc) => {
                  const isActive = dmx.activeSceneId === sc.id && !dmx.blackout && !dmx.activeChaseId;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() =>
                        void onSendCommand({ action: 'DMX_TRIGGER_SCENE', sceneId: sc.id })
                      }
                      className={`relative flex min-h-[58px] flex-col justify-between overflow-hidden rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'border-blue-500 bg-blue-600/15 text-studio-text font-semibold'
                          : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated'
                      }`}
                    >
                      <span
                        className="absolute inset-x-0 top-0 h-1"
                        style={{ backgroundColor: sc.accentHex }}
                      />
                      <span className="w-full truncate pt-0.5 text-xs font-semibold text-studio-text">
                        {sc.name}
                      </span>
                      <span className="mt-1 flex items-center gap-1 font-mono text-[10px] text-studio-muted tabular-nums">
                        {isActive ? (
                          <span className="flex items-center gap-0.5 font-sans font-semibold text-blue-600 dark:text-blue-400">
                            <Check className="h-3 w-3" />
                            Ativa
                          </span>
                        ) : (
                          formatSecondsPt(sc.fadeSeconds)
                        )}
                      </span>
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
            {/* Fade Speed & Movement Transition Row */}
            <div className="rounded-2xl border border-studio-border bg-studio-surface p-3 space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-studio-text">Fade de Cena</span>
                  <span className="font-mono text-studio-muted tabular-nums">
                    {formatSecondsPt(dmx.fadeSeconds)}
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
                      {sec === 0 ? '0s' : formatSecondsPt(sec)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 border-t border-studio-border-subtle pt-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-studio-text">Transição de Movimento</span>
                  <span className="font-mono text-studio-muted tabular-nums">
                    {formatSecondsPt(
                      clampTransitionSeconds(
                        dmx.chaseTransitionSeconds ?? DEFAULT_CHASE_TRANSITION_SECONDS
                      )
                    )}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1">
                  {CHASE_TRANSITION_PRESETS.map((sec) => {
                    const currentTrans = clampTransitionSeconds(
                      dmx.chaseTransitionSeconds ?? DEFAULT_CHASE_TRANSITION_SECONDS
                    );
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() =>
                          void onSendCommand({ action: 'DMX_SET_CHASE_TRANSITION', seconds: sec })
                        }
                        className={`min-h-[36px] rounded-lg border font-mono text-[11px] font-semibold tabular-nums ${
                          Math.abs(currentTrans - sec) < 0.08
                            ? 'border-blue-500 bg-blue-600 text-white'
                            : 'border-studio-border bg-studio-bg text-studio-body'
                        }`}
                      >
                        {sec === 0 ? '0s' : formatSecondsPt(sec)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Compact Touch Auto-Rotation */}
            {(() => {
              const items = autoCycle.mode === 'scenes' ? dmx.scenes : dmx.chases;
              const selectedIds = autoCycle.itemIds.filter((id) =>
                items.some((item) => item.id === id)
              );
              const remainingSec =
                autoCycle.enabled && !autoCycle.paused && !dmx.blackout && autoCycle.nextSwitchAt
                  ? Math.max(0, Math.ceil((autoCycle.nextSwitchAt - nowMs) / 1000))
                  : null;
              return (
                <div className="space-y-2.5 rounded-2xl border border-studio-border bg-studio-surface p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-studio-text">
                        <Repeat className={`h-3.5 w-3.5 ${autoCycle.enabled ? 'text-blue-500' : 'text-studio-muted'}`} />
                        <span>Rotação Automática</span>
                      </div>
                      <div className="truncate text-[11px] text-studio-muted tabular-nums">
                        {autoCycle.enabled
                          ? `${autoCycle.mode === 'scenes' ? 'Cenas' : 'Movimentos'} · ${selectedIds.length} itens · ${formatSecondsPt(autoCycle.intervalSeconds)}${
                              autoCycle.paused
                                ? ' · Pausada'
                                : remainingSec !== null
                                  ? ` · ${remainingSec}s`
                                  : ''
                            }`
                          : 'Troca automática de cenas ou movimentos'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void onSendCommand({
                          action: 'DMX_SET_AUTO_CYCLE',
                          patch: { enabled: !autoCycle.enabled, paused: false },
                        })
                      }
                      className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
                        autoCycle.enabled
                          ? 'bg-blue-600 text-white'
                          : 'border border-studio-border bg-studio-bg text-studio-text'
                      }`}
                    >
                      {autoCycle.enabled ? (
                        <>
                          <Square className="h-3 w-3 fill-current" />
                          Parar
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3" />
                          Ligar
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void onSendCommand({
                          action: 'DMX_SET_AUTO_CYCLE',
                          patch: { mode: 'scenes' },
                        })
                      }
                      className={`min-h-[36px] rounded-lg border text-xs font-medium ${
                        autoCycle.mode === 'scenes'
                          ? 'border-blue-500 bg-blue-600 text-white'
                          : 'border-studio-border bg-studio-bg text-studio-body'
                      }`}
                    >
                      Cenas
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void onSendCommand({
                          action: 'DMX_SET_AUTO_CYCLE',
                          patch: { mode: 'chases' },
                        })
                      }
                      className={`min-h-[36px] rounded-lg border text-xs font-medium ${
                        autoCycle.mode === 'chases'
                          ? 'border-blue-500 bg-blue-600 text-white'
                          : 'border-studio-border bg-studio-bg text-studio-body'
                      }`}
                    >
                      Movimentos
                    </button>
                  </div>

                  <div className="grid grid-cols-5 gap-1">
                    {AUTO_CYCLE_INTERVAL_PRESETS.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() =>
                          void onSendCommand({
                            action: 'DMX_SET_AUTO_CYCLE',
                            patch: { intervalSeconds: sec },
                          })
                        }
                        className={`min-h-[34px] rounded-lg border font-mono text-[11px] font-semibold tabular-nums ${
                          autoCycle.intervalSeconds === sec
                            ? 'border-blue-500/70 bg-blue-600/15 text-blue-700 dark:text-blue-300'
                            : 'border-studio-border bg-studio-bg text-studio-muted'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {items.map((item) => {
                      const checked = selectedIds.includes(item.id);
                      const toggle = () => {
                        const nextIds = checked
                          ? selectedIds.filter((id) => id !== item.id)
                          : [...selectedIds, item.id];
                        void onSendCommand({
                          action: 'DMX_SET_AUTO_CYCLE',
                          patch: { itemIds: nextIds },
                        });
                      };
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={toggle}
                          className={`min-h-[32px] rounded-lg border px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                            checked
                              ? 'border-blue-500/70 bg-blue-600/15 text-blue-700 dark:text-blue-300'
                              : 'border-studio-border bg-studio-bg text-studio-muted'
                          }`}
                        >
                          {item.name}
                        </button>
                      );
                    })}
                  </div>

                  {autoCycle.enabled && selectedIds.length < 2 && (
                    <div className="text-[11px] text-amber-600 dark:text-amber-400">
                      Selecione pelo menos 2 {autoCycle.mode === 'scenes' ? 'cenas' : 'movimentos'} para iniciar a troca.
                    </div>
                  )}

                  {autoCycle.enabled && selectedIds.length >= 2 && (
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void onSendCommand({ action: 'DMX_AUTO_CYCLE_STEP', direction: 'prev' })
                        }
                        className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-studio-border bg-studio-bg text-xs font-medium text-studio-text"
                      >
                        <SkipBack className="h-3.5 w-3.5" />
                        Anterior
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onSendCommand({
                            action: 'DMX_SET_AUTO_CYCLE',
                            patch: { paused: !autoCycle.paused },
                          })
                        }
                        className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-studio-border bg-studio-bg text-xs font-medium text-studio-text"
                      >
                        {autoCycle.paused ? (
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
                        onClick={() =>
                          void onSendCommand({ action: 'DMX_AUTO_CYCLE_STEP', direction: 'next' })
                        }
                        className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-studio-border bg-studio-bg text-xs font-medium text-studio-text"
                      >
                        Próximo
                        <SkipForward className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}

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
                <div className="flex flex-wrap items-center gap-2">
                  {SCENE_ACCENTS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setNewSceneAccent(hex)}
                      style={{ backgroundColor: hex }}
                      className={`h-8 w-8 rounded-full border-2 ${
                        newSceneAccent.toLowerCase() === hex.toLowerCase()
                          ? 'border-white ring-2 ring-blue-500'
                          : 'border-black/20'
                      }`}
                      aria-label={`Cor ${hex}`}
                    />
                  ))}
                  <input
                    type="color"
                    value={newSceneAccent}
                    onChange={(e) => setNewSceneAccent(e.target.value)}
                    aria-label="Cor personalizada da cena"
                    className="h-8 w-8 cursor-pointer rounded-lg border border-studio-border bg-transparent p-0"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-studio-muted">Fade desta cena</span>
                  <div className="grid grid-cols-5 gap-1">
                    {FADE_OPTIONS.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setNewSceneFade(sec)}
                        className={`min-h-[36px] rounded-lg border font-mono text-xs font-semibold tabular-nums ${
                          Math.abs(newSceneFade - sec) < 0.05
                            ? 'border-blue-500 bg-blue-600 text-white'
                            : 'border-studio-border bg-studio-bg text-studio-body'
                        }`}
                      >
                        {sec === 0 ? '0s' : formatSecondsPt(sec)}
                      </button>
                    ))}
                  </div>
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
                onClick={openMobileCreateScene}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-blue-500/40 bg-blue-600/12 text-xs font-semibold text-blue-700 dark:text-blue-300"
              >
                <Plus className="h-4 w-4" />
                Salvar Luz Atual como Nova Cena
              </button>
            )}

            {/* All Scenes Grid */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {dmx.scenes.map((sc, idx) => {
                const isActive = dmx.activeSceneId === sc.id && !dmx.blackout && !dmx.activeChaseId;
                return (
                  <div
                    key={sc.id}
                    className={`relative overflow-hidden rounded-2xl border p-3.5 space-y-2.5 transition-colors ${
                      isActive
                        ? 'border-blue-500 bg-blue-600/12'
                        : 'border-studio-border bg-studio-surface'
                    }`}
                  >
                    <span
                      className="absolute inset-x-0 top-0 h-1"
                      style={{ backgroundColor: sc.accentHex }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void onSendCommand({ action: 'DMX_TRIGGER_SCENE', sceneId: sc.id })
                      }
                      className="flex w-full items-center gap-3 pt-0.5 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-studio-text">{sc.name}</div>
                        <div className="truncate text-[11px] text-studio-muted tabular-nums">
                          {isActive ? 'Ativa agora' : sc.description || 'Toque para ativar'} · {formatSecondsPt(sc.fadeSeconds)}
                        </div>
                      </div>
                      {isActive && (
                        <Check className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                      )}
                    </button>

                    <div className="flex items-center gap-1.5 border-t border-studio-border-subtle pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          void onSendCommand({ action: 'DMX_UPDATE_SCENE', sceneId: sc.id })
                        }
                        className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-2 text-[11px] font-medium text-studio-body whitespace-nowrap"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Atualizar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onSendCommand({ action: 'DMX_DUPLICATE_SCENE', sceneId: sc.id })
                        }
                        aria-label={`Duplicar ${sc.name}`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          void onSendCommand({
                            action: 'DMX_REORDER_SCENE',
                            sceneId: sc.id,
                            direction: 'up',
                          })
                        }
                        aria-label={`Mover ${sc.name} para cima`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === dmx.scenes.length - 1}
                        onClick={() =>
                          void onSendCommand({
                            action: 'DMX_REORDER_SCENE',
                            sceneId: sc.id,
                            direction: 'down',
                          })
                        }
                        aria-label={`Mover ${sc.name} para baixo`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      {!sc.builtin && (
                        <button
                          type="button"
                          onClick={() =>
                            void onSendCommand({ action: 'DMX_DELETE_SCENE', sceneId: sc.id })
                          }
                          aria-label={`Excluir ${sc.name}`}
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-muted hover:text-rose-500"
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

        {/* 3. CORES: Touch Color Wheel + Quick Palette + Brightness + Strobe */}
        {subTab === 'color' && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-studio-border bg-studio-surface p-3.5 space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-studio-text">Aplicar cor em</div>
                  <select
                    value={
                      selectedScope !== 'all' && !selectedScope.startsWith('group:')
                        ? selectedScope
                        : '__group__'
                    }
                    onChange={(e) => {
                      if (e.target.value !== '__group__') {
                        setSelectedScope(e.target.value);
                      }
                    }}
                    aria-label="Selecionar refletor individual"
                    className="h-8 max-w-[170px] rounded-lg border border-studio-border bg-studio-bg px-2 text-[11px] text-studio-text focus:border-blue-500 focus:outline-none"
                  >
                    <option value="__group__">Refletor específico...</option>
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} (CH {z.startAddress})
                      </option>
                    ))}
                  </select>
                </div>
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

              <div className="border-t border-studio-border-subtle pt-4 space-y-3.5">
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
                    setOptimisticColor({
                      r: rgb.r,
                      g: rgb.g,
                      b: rgb.b,
                      w: nextW,
                      dimmer: nextDim,
                      strobe: displayedColor.strobe,
                    });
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

                {/* Strobe slider */}
                <div className="space-y-1.5 border-t border-studio-border-subtle pt-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-studio-body">Strobe (Piscar)</span>
                    <div className="flex items-center gap-2">
                      {displayedColor.strobe > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setOptimisticColor({ ...displayedColor, strobe: 0 });
                            emitColorThrottled(selectedScope, { strobe: 0 });
                          }}
                          className="rounded border border-studio-border px-2 py-0.5 text-[10px] font-medium text-studio-body"
                        >
                          Zerar
                        </button>
                      )}
                      <span className="font-mono font-semibold text-studio-text tabular-nums">
                        {Math.round((displayedColor.strobe / 255) * 100)}%
                      </span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={255}
                    value={displayedColor.strobe}
                    onChange={(e) => {
                      const st = Number(e.target.value);
                      setOptimisticColor({ ...displayedColor, strobe: st });
                      emitColorThrottled(selectedScope, { strobe: st });
                    }}
                    aria-label="Strobe do refletor ou grupo"
                    className="h-6 w-full cursor-pointer accent-cyan-400"
                  />
                </div>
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
            chaseTransitionSeconds={
              dmx.chaseTransitionSeconds ?? DEFAULT_CHASE_TRANSITION_SECONDS
            }
            onChangeTransitionSeconds={(seconds) =>
              void onSendCommand({ action: 'DMX_SET_CHASE_TRANSITION', seconds })
            }
            chasePaused={Boolean(dmx.chasePaused)}
            onTogglePauseChase={() => void onSendCommand({ action: 'DMX_TOGGLE_CHASE_PAUSE' })}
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
