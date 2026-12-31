import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bluetooth,
  BluetoothConnected,
  BluetoothSearching,
  Cable,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  EyeOff,
  FileText,
  Lightbulb,
  Link2,
  Loader2,
  Pause,
  Play,
  Plus,
  Printer,
  Radio,
  Repeat,
  RotateCcw,
  Save,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Unplug,
  Upload,
} from 'lucide-react';
import {
  createDefaultDmxConfig,
  DEFAULT_DMX_FLASH_BUTTONS,
  DMX_PROFILE_CHANNEL_COUNT,
  DMX_PROFILE_LABELS,
} from '../../data/defaultDmx';
import {
  exportDmxMarkdown,
  parseDmxMarkdownOrJson,
  printDmxPdfReport,
} from '../../lib/dmxExporter';
import {
  buildDmxQuickScopes,
  getDmxScopeDisplayName,
  resolveDmxScopeZoneIds,
  resolveDmxScopeZones,
} from '../../lib/dmxScopes';
import type { MidiEngineRuntimeState } from '../../lib/midiEngine';
import {
  isWebSerialSupported,
  resolveZoneCalibration,
  type DmxDriverRuntimeState,
} from '../../lib/dmxUsbDriver';
import { DmxColorWheel } from '../shared/DmxColorWheel';
import { DmxFlashPadBar } from '../shared/DmxFlashPadBar';
import { DmxMotionCreator } from '../shared/DmxMotionCreator';
import { ViradaShowControlCard } from './ViradaShowControlCard';
import type { ViradaShowController } from '../../hooks/useViradaShowController';
import {
  AUTO_CYCLE_INTERVAL_PRESETS,
  CHASE_TRANSITION_PRESETS,
  DEFAULT_AUTO_CYCLE,
  DEFAULT_CHASE_TRANSITION_SECONDS,
  SCENE_FADE_PRESETS,
  clampTransitionSeconds,
  formatDirectionLabel,
  formatSecondsPt,
  normalizeAutoCycle,
  resolveChaseTiming,
} from '../../lib/dmxTiming';
import type {
  DmxAutoCycleConfig,
  DmxChase,
  DmxChaseDirection,
  DmxDriverMode,
  DmxFixtureProfile,
  DmxFlashButton,
  DmxLightingConfig,
  DmxRgbwValues,
  DmxScene,
  DmxZone,
} from '../../types/worship';

interface DmxWorkspaceProps {
  config: DmxLightingConfig;
  runtime: DmxDriverRuntimeState;
  midiRuntime: MidiEngineRuntimeState;
  selectedScope?: string;
  onSelectScope?: (scope: string) => void;
  onUpdateConfig: (updater: (prev: DmxLightingConfig) => DmxLightingConfig) => void;
  onTriggerScene: (sceneId: string) => void;
  onToggleBlackout: () => void;
  onHoldFlash?: (buttonId: string) => void;
  onReleaseFlash?: (buttonId?: string) => void;
  flashHeartbeatMs?: number;
  onConnectUsb: (mode: Exclude<DmxDriverMode, 'simulation'>) => Promise<void>;
  onDisconnectUsb: () => Promise<void>;
  onInitMidi: () => Promise<void>;
  onScanBluetoothMidi?: () => Promise<boolean>;
  onSelectBluetoothDevice?: (deviceId: string) => Promise<void>;
  onCancelBluetoothScan?: () => Promise<void>;
  onReconnectBluetoothMidi?: () => Promise<boolean>;
  onDisconnectBluetoothMidi?: () => void;
  onForgetBluetoothMidi?: () => void;
  onToggleBluetoothAutoConnect?: (enabled: boolean) => void;
  onToggleMidiEnabled: (enabled: boolean) => void;
  onStartLearn: (actionKey: string) => void;
  onCancelLearn: () => void;
  viradaController?: ViradaShowController;
  onOpenAiSongDmx?: () => void;
}

const FADE_OPTIONS = SCENE_FADE_PRESETS;

const COLOR_CHIPS: Array<{
  label: string;
  hex: string;
  values: Omit<DmxRgbwValues, 'dimmer'>;
}> = [
  { label: 'Branco Quente', hex: '#FDE68A', values: { r: 255, g: 200, b: 120, w: 235 } },
  { label: 'Branco Frio', hex: '#F1F5F9', values: { r: 255, g: 255, b: 255, w: 255 } },
  { label: 'Azul Royal', hex: '#2563EB', values: { r: 20, g: 85, b: 255, w: 0 } },
  { label: 'Âmbar', hex: '#F59E0B', values: { r: 255, g: 135, b: 15, w: 20 } },
  { label: 'Lilás', hex: '#7C3AED', values: { r: 155, g: 45, b: 255, w: 0 } },
  { label: 'Esmeralda', hex: '#10B981', values: { r: 15, g: 225, b: 120, w: 0 } },
  { label: 'Vermelho', hex: '#EF4444', values: { r: 255, g: 15, b: 10, w: 0 } },
  { label: 'Ciano', hex: '#06B6D4', values: { r: 10, g: 205, b: 255, w: 15 } },
];

const SCENE_ACCENTS = ['#2563EB', '#F59E0B', '#EA580C', '#6366F1', '#10B981', '#EC4899', '#E2E8F0'];

function formatZoneVisualRgb(
  vals: DmxRgbwValues,
  blackout: boolean,
  cal?: { r: number; g: number; b: number; w: number }
): { cssColor: string; pct: number } {
  if (blackout || vals.dimmer <= 1) {
    return { cssColor: 'rgb(18, 22, 29)', pct: 0 };
  }
  const factor = Math.max(0, Math.min(1, vals.dimmer / 255));
  const calR = cal ? cal.r : 1;
  const calG = cal ? cal.g : 1;
  const calB = cal ? cal.b : 1;
  const r = Math.min(255, Math.round((vals.r * calR + vals.w * calR * 0.85) * factor));
  const g = Math.min(255, Math.round((vals.g * calG + vals.w * calG * 0.82) * factor));
  const b = Math.min(255, Math.round((vals.b * calB + vals.w * calB * 0.72) * factor));
  return {
    cssColor: `rgb(${r}, ${g}, ${b})`,
    pct: Math.round(factor * 100),
  };
}

function channelRangeLabel(zone: DmxZone): string {
  const count = DMX_PROFILE_CHANNEL_COUNT[zone.profile];
  const start = String(zone.startAddress).padStart(3, '0');
  const end = String(Math.min(512, zone.startAddress + count - 1)).padStart(3, '0');
  return `CH ${start}–${end}`;
}

const DMX_VIEW_MODE_STORAGE_KEY = 'lumina_dmx_view_mode_v1';

function suggestDominantAccentHex(
  zones: DmxZone[],
  liveValues: Record<string, DmxRgbwValues>
): string {
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let weight = 0;
  for (const z of zones) {
    if (!z.enabled) continue;
    const v = liveValues[z.id];
    if (!v || v.dimmer <= 5) continue;
    const w = v.dimmer / 255;
    sumR += Math.min(255, v.r + v.w * 0.85) * w;
    sumG += Math.min(255, v.g + v.w * 0.85) * w;
    sumB += Math.min(255, v.b + v.w * 0.85) * w;
    weight += w;
  }
  if (weight <= 0.01) return '#2563EB';
  const r = Math.max(0, Math.min(255, Math.round(sumR / weight)));
  const g = Math.max(0, Math.min(255, Math.round(sumG / weight)));
  const b = Math.max(0, Math.min(255, Math.round(sumB / weight)));
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function DmxWorkspace({
  config,
  runtime,
  midiRuntime,
  selectedScope: controlledScope,
  onSelectScope,
  onUpdateConfig,
  onTriggerScene,
  onToggleBlackout,
  onHoldFlash,
  onReleaseFlash,
  flashHeartbeatMs,
  onConnectUsb,
  onDisconnectUsb,
  onInitMidi,
  onScanBluetoothMidi,
  onSelectBluetoothDevice,
  onCancelBluetoothScan,
  onReconnectBluetoothMidi,
  onDisconnectBluetoothMidi,
  onForgetBluetoothMidi,
  onToggleBluetoothAutoConnect,
  onToggleMidiEnabled,
  onStartLearn,
  onCancelLearn,
  viradaController,
  onOpenAiSongDmx,
}: DmxWorkspaceProps) {
  const [activeSubTab, setActiveSubTab] = useState<'live' | 'calibration' | 'fixtures' | 'chases' | 'midi' | 'export'>('live');
  const [viewMode, setViewMode] = useState<'culto' | 'completo'>(() => {
    try {
      const saved = window.localStorage.getItem(DMX_VIEW_MODE_STORAGE_KEY);
      if (saved === 'culto' || saved === 'completo') return saved;
    } catch {
      // Ignore storage failures
    }
    return 'completo';
  });
  const [localScope, setLocalScope] = useState<string>('all');
  const selectedScope = controlledScope ?? localScope;
  const setSelectedScope = onSelectScope ?? setLocalScope;
  const [creatingScene, setCreatingScene] = useState(false);
  const [newSceneName, setNewSceneName] = useState('');
  const [newSceneAccent, setNewSceneAccent] = useState('#2563EB');
  const [newSceneFade, setNewSceneFade] = useState<number>(config.fadeSeconds);
  const [groupQuickSceneName, setGroupQuickSceneName] = useState('');
  const [groupSavedFeedback, setGroupSavedFeedback] = useState<string | null>(null);
  const [showDmxMonitor, setShowDmxMonitor] = useState(false);
  const [showFineFaders, setShowFineFaders] = useState(false);
  const [showAutoCycle, setShowAutoCycle] = useState(() => Boolean(config.autoCycle?.enabled));
  const [nowMs, setNowMs] = useState(() => Date.now());

  const handleChangeViewMode = (mode: 'culto' | 'completo') => {
    setViewMode(mode);
    try {
      window.localStorage.setItem(DMX_VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage failures
    }
  };

  const flashButtons = useMemo(
    () =>
      config.flashButtons && config.flashButtons.length > 0
        ? config.flashButtons
        : DEFAULT_DMX_FLASH_BUTTONS,
    [config.flashButtons]
  );

  const handleSaveFlashButtons = (nextButtons: DmxFlashButton[]) => {
    onUpdateConfig((prev) => ({
      ...prev,
      flashButtons: nextButtons,
    }));
  };

  // New Fixture Form State
  const [newFixtureName, setNewFixtureName] = useState('');
  const [newFixtureAddress, setNewFixtureAddress] = useState(1);
  const [newFixtureProfile, setNewFixtureProfile] = useState<DmxFixtureProfile>('dimmer-rgbw-5ch');

  // Import text area state
  const [importText, setImportText] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const autoCycle = useMemo(
    () => normalizeAutoCycle(config.autoCycle ?? DEFAULT_AUTO_CYCLE),
    [config.autoCycle]
  );

  useEffect(() => {
    if (!autoCycle.enabled || autoCycle.paused || config.blackout || !autoCycle.nextSwitchAt) {
      return;
    }
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [autoCycle.enabled, autoCycle.paused, autoCycle.nextSwitchAt, config.blackout]);

  const markdownPreview = useMemo(
    () => (activeSubTab === 'export' ? exportDmxMarkdown(config) : ''),
    [activeSubTab, config]
  );

  const webSerialAvailable = isWebSerialSupported();
  const isHardwareConnected = runtime.connectionStatus === 'connected';
  const isConnecting = runtime.connectionStatus === 'connecting';

  const calibration = config.rgbCalibration ?? { r: 255, g: 255, b: 255, w: 255 };

  // Distinct stage groups (e.g. Altar, Laterais, Fundo)
  const stageGroups = useMemo(() => {
    const map = new Map<string, DmxZone[]>();
    for (const z of config.zones) {
      const grp = z.group?.trim() || 'Geral';
      const arr = map.get(grp) ?? [];
      arr.push(z);
      map.set(grp, arr);
    }
    return Array.from(map.entries()).map(([name, zones]) => ({ name, zones }));
  }, [config.zones]);

  const activeColorPalette = useMemo(
    () =>
      config.customColorPads && config.customColorPads.length > 0
        ? config.customColorPads.map((pad) => ({
            label: pad.label,
            hex: pad.hex,
            values: {
              r: pad.r,
              g: pad.g,
              b: pad.b,
              w: pad.w ?? 0,
              strobe: pad.strobe ?? 0,
            },
          }))
        : COLOR_CHIPS,
    [config.customColorPads]
  );

  const resolveScopeZoneIds = (zones: DmxZone[], scope: string): string[] =>
    resolveDmxScopeZoneIds(zones, scope, true);

  const quickScopes = useMemo(() => buildDmxQuickScopes(config.zones), [config.zones]);

  const effectiveTargetZones = useMemo(
    () => resolveDmxScopeZones(config.zones, selectedScope, false),
    [config.zones, selectedScope]
  );

  const displayedValues: DmxRgbwValues = useMemo(() => {
    const enabledInScope = effectiveTargetZones.filter((z) => z.enabled);
    const first = enabledInScope[0] ?? effectiveTargetZones[0] ?? config.zones[0];
    if (!first) return { dimmer: 255, r: 255, g: 200, b: 120, w: 180 };
    return config.liveValues[first.id] ?? { dimmer: 200, r: 255, g: 200, b: 120, w: 150 };
  }, [config.zones, config.liveValues, effectiveTargetZones]);

  const expandSharedAddressIds = (zones: DmxZone[], scopeIds: string[]): string[] => {
    const scopeSet = new Set(scopeIds);
    const sharedAddresses = new Set(
      zones
        .filter((z) => z.enabled && scopeSet.has(z.id))
        .map((z) => Math.round(z.startAddress))
    );
    return zones
      .filter((z) => z.enabled && sharedAddresses.has(Math.round(z.startAddress)))
      .map((z) => z.id);
  };

  const stopOverlappingChase = (prev: DmxLightingConfig, affectedIds: string[]) => {
    if (!prev.activeChaseId) return {};
    const activeChase = prev.chases.find((c) => c.id === prev.activeChaseId && c.active);
    if (!activeChase) return { activeChaseId: null, chasePaused: false };
    const chaseIds = resolveScopeZoneIds(prev.zones, activeChase.targetScope || 'all');
    const affectedSet = new Set(affectedIds);
    if (!chaseIds.some((id) => affectedSet.has(id))) return {};
    return {
      activeChaseId: null,
      chasePaused: false,
      chases: prev.chases.map((c) => (c.active ? { ...c, active: false } : c)),
    };
  };

  const handleFaderChange = (channel: keyof DmxRgbwValues, value: number) => {
    const clamped = Math.max(0, Math.min(255, Math.round(value)));
    onUpdateConfig((prev) => {
      const nextLive = { ...prev.liveValues };
      const targets = expandSharedAddressIds(prev.zones, resolveScopeZoneIds(prev.zones, selectedScope));

      for (const zoneId of targets) {
        const cur = nextLive[zoneId] ?? { dimmer: 255, r: 0, g: 0, b: 0, w: 0 };
        nextLive[zoneId] = { ...cur, [channel]: clamped };
      }
      return {
        ...prev,
        activeSceneId: null,
        ...stopOverlappingChase(prev, targets),
        liveValues: nextLive,
      };
    });
  };

  const handleApplyColorChip = (chip: Omit<DmxRgbwValues, 'dimmer'>, targetOverrideScope?: string) => {
    const scopeToUse = targetOverrideScope ?? selectedScope;
    onUpdateConfig((prev) => {
      const nextLive = { ...prev.liveValues };
      const targets = expandSharedAddressIds(prev.zones, resolveScopeZoneIds(prev.zones, scopeToUse));

      for (const zoneId of targets) {
        const cur = nextLive[zoneId] ?? { dimmer: 220, r: 0, g: 0, b: 0, w: 0 };
        nextLive[zoneId] = {
          dimmer: cur.dimmer < 20 ? 220 : cur.dimmer,
          ...chip,
          strobe: cur.strobe ?? 0,
        };
      }
      return {
        ...prev,
        activeSceneId: null,
        ...stopOverlappingChase(prev, targets),
        liveValues: nextLive,
      };
    });
  };

  const handleGroupDimmerChange = (groupName: string, dimmerValue: number) => {
    const clamped = Math.max(0, Math.min(255, Math.round(dimmerValue)));
    onUpdateConfig((prev) => {
      const nextLive = { ...prev.liveValues };
      const targets = expandSharedAddressIds(
        prev.zones,
        resolveScopeZoneIds(prev.zones, `group:${groupName}`)
      );
      for (const zoneId of targets) {
        const cur = nextLive[zoneId] ?? { dimmer: 255, r: 255, g: 220, b: 165, w: 120 };
        nextLive[zoneId] = { ...cur, dimmer: clamped };
      }
      return {
        ...prev,
        activeSceneId: null,
        ...stopOverlappingChase(prev, targets),
        liveValues: nextLive,
      };
    });
  };

  const openCreateSceneForm = () => {
    setNewSceneAccent(suggestDominantAccentHex(config.zones, config.liveValues));
    setNewSceneFade(config.fadeSeconds);
    setCreatingScene(true);
  };

  const saveCurrentStageAsScene = (nameRaw: string, accentHex: string, fadeSec: number) => {
    const clean = nameRaw.trim();
    if (!clean) return false;
    const id = `scene-${Date.now().toString(36)}`;
    const snapshotZones = Object.fromEntries(
      config.zones.map((z) => [
        z.id,
        { ...(config.liveValues[z.id] ?? { dimmer: 200, r: 255, g: 200, b: 120, w: 150 }) },
      ])
    );
    const created: DmxScene = {
      id,
      name: clean,
      description: 'Cena personalizada do palco',
      accentHex,
      fadeSeconds: fadeSec,
      masterDimmer: config.masterDimmer,
      zones: snapshotZones,
      builtin: false,
    };
    onUpdateConfig((prev) => ({
      ...prev,
      activeSceneId: id,
      scenes: [...prev.scenes, created],
    }));
    return true;
  };

  const handleCreateScene = (e: React.FormEvent) => {
    e.preventDefault();
    if (saveCurrentStageAsScene(newSceneName, newSceneAccent, newSceneFade)) {
      setNewSceneName('');
      setCreatingScene(false);
    }
  };

  const handleQuickSaveGroupScene = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = groupQuickSceneName.trim();
    if (!clean) return;
    const autoAccent = suggestDominantAccentHex(config.zones, config.liveValues);
    if (saveCurrentStageAsScene(clean, autoAccent, config.fadeSeconds)) {
      setGroupQuickSceneName('');
      setGroupSavedFeedback(`Cena "${clean}" salva`);
      window.setTimeout(() => setGroupSavedFeedback(null), 2600);
    }
  };

  const handleOverwriteScene = (sceneId: string) => {
    onUpdateConfig((prev) => ({
      ...prev,
      activeSceneId: sceneId,
      scenes: prev.scenes.map((sc) =>
        sc.id === sceneId
          ? {
              ...sc,
              fadeSeconds: prev.fadeSeconds,
              masterDimmer: prev.masterDimmer,
              zones: Object.fromEntries(
                prev.zones.map((z) => [
                  z.id,
                  { ...(prev.liveValues[z.id] ?? { dimmer: 0, r: 0, g: 0, b: 0, w: 0 }) },
                ])
              ),
            }
          : sc
      ),
    }));
  };

  const handleDuplicateScene = (sceneId: string) => {
    onUpdateConfig((prev) => {
      const idx = prev.scenes.findIndex((sc) => sc.id === sceneId);
      if (idx < 0) return prev;
      const orig = prev.scenes[idx];
      const copyId = `scene-${Date.now().toString(36)}`;
      const clonedZones: Record<string, DmxRgbwValues> = {};
      for (const [zId, vals] of Object.entries(orig.zones)) {
        clonedZones[zId] = { ...vals };
      }
      const copy: DmxScene = {
        ...orig,
        id: copyId,
        name: `${orig.name} (Cópia)`,
        builtin: false,
        zones: clonedZones,
      };
      const nextScenes = [...prev.scenes];
      nextScenes.splice(idx + 1, 0, copy);
      return {
        ...prev,
        scenes: nextScenes,
      };
    });
  };

  const handleReorderScene = (sceneId: string, dir: 'up' | 'down') => {
    onUpdateConfig((prev) => {
      const idx = prev.scenes.findIndex((sc) => sc.id === sceneId);
      if (idx < 0) return prev;
      const targetIdx = dir === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.scenes.length) return prev;
      const nextScenes = [...prev.scenes];
      const [moved] = nextScenes.splice(idx, 1);
      nextScenes.splice(targetIdx, 0, moved);
      return {
        ...prev,
        scenes: nextScenes,
      };
    });
  };

  const handleDeleteScene = (sceneId: string) => {
    onUpdateConfig((prev) => ({
      ...prev,
      activeSceneId: prev.activeSceneId === sceneId ? null : prev.activeSceneId,
      logoSceneId: prev.logoSceneId === sceneId ? null : prev.logoSceneId,
      scenes: prev.scenes.filter((sc) => sc.id !== sceneId),
    }));
  };

  const handleUpdateZone = (zoneId: string, patch: Partial<DmxZone>) => {
    onUpdateConfig((prev) => ({
      ...prev,
      zones: prev.zones.map((z) => (z.id === zoneId ? { ...z, ...patch } : z)),
    }));
  };

  const handleAddFixture = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newFixtureName.trim();
    if (!name) return;
    const id = `zone-${Date.now().toString(36)}`;
    const newZone: DmxZone = {
      id,
      name,
      startAddress: Math.max(
        1,
        Math.min(513 - DMX_PROFILE_CHANNEL_COUNT[newFixtureProfile], newFixtureAddress)
      ),
      profile: newFixtureProfile,
      enabled: true,
    };
    onUpdateConfig((prev) => ({
      ...prev,
      zones: [...prev.zones, newZone],
      liveValues: {
        ...prev.liveValues,
        [id]: { dimmer: 220, r: 255, g: 200, b: 120, w: 180 },
      },
    }));
    setNewFixtureName('');
    setNewFixtureAddress(Math.min(512, newFixtureAddress + 5));
  };

  const handleDeleteFixture = (zoneId: string) => {
    onUpdateConfig((prev) => ({
      ...prev,
      zones: prev.zones.filter((z) => z.id !== zoneId),
    }));
  };

  const handleSaveChase = (payload: {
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
  }) => {
    const id = payload.id || `chase-${Date.now().toString(36)}`;
    onUpdateConfig((prev) => {
      const existing = prev.chases.find((c) => c.id === id);
      const keepActive = payload.activate ? true : existing ? existing.active && prev.activeChaseId === id : false;
      const newChase: DmxChase = {
        id,
        name: payload.name.trim() || 'Movimento',
        speedBpm: payload.speedBpm,
        cycleSeconds: payload.cycleSeconds,
        holdSeconds: payload.holdSeconds,
        minBrightness: payload.minBrightness,
        maxBrightness: payload.maxBrightness,
        direction: payload.direction,
        effect: payload.effect,
        active: keepActive,
        ...(payload.primaryColor ? { primaryColor: payload.primaryColor } : {}),
        ...(payload.secondaryColor ? { secondaryColor: payload.secondaryColor } : {}),
        ...(payload.targetScope ? { targetScope: payload.targetScope } : {}),
      };
      const nextChases = existing
        ? prev.chases.map((c) =>
            c.id === id ? newChase : payload.activate ? { ...c, active: false } : c
          )
        : [
            ...prev.chases.map((c) => (payload.activate ? { ...c, active: false } : c)),
            newChase,
          ];
      return {
        ...prev,
        activeChaseId: payload.activate ? id : prev.activeChaseId,
        chasePaused: payload.activate ? false : prev.chasePaused,
        chases: nextChases,
      };
    });
  };

  const handleToggleChase = (chaseId: string) => {
    onUpdateConfig((prev) => {
      const turningOff = prev.activeChaseId === chaseId;
      return {
        ...prev,
        activeChaseId: turningOff ? null : chaseId,
        chasePaused: false,
        chases: prev.chases.map((c) => ({
          ...c,
          active: c.id === chaseId ? !turningOff : false,
        })),
      };
    });
  };

  const handleToggleChasePause = () => {
    onUpdateConfig((prev) => {
      if (!prev.activeChaseId) return prev;
      return {
        ...prev,
        chasePaused: !prev.chasePaused,
      };
    });
  };

  const handleStepChase = (dir: 'prev' | 'next') => {
    onUpdateConfig((prev) => {
      if (prev.chases.length === 0) return prev;
      const currentIdx = prev.chases.findIndex((c) => c.id === prev.activeChaseId);
      const nextIdx =
        currentIdx < 0
          ? 0
          : (currentIdx + (dir === 'next' ? 1 : -1) + prev.chases.length) % prev.chases.length;
      const nextId = prev.chases[nextIdx].id;
      return {
        ...prev,
        activeChaseId: nextId,
        chasePaused: false,
        chases: prev.chases.map((c) => ({ ...c, active: c.id === nextId })),
      };
    });
  };

  const handleDeleteChase = (chaseId: string) => {
    onUpdateConfig((prev) => {
      const deletingActive = prev.activeChaseId === chaseId;
      return {
        ...prev,
        activeChaseId: deletingActive ? null : prev.activeChaseId,
        chasePaused: deletingActive ? false : prev.chasePaused,
        chases: prev.chases.filter((c) => c.id !== chaseId),
      };
    });
  };

  const handleUpdateAutoCycle = (patch: Partial<DmxAutoCycleConfig>) => {
    onUpdateConfig((prev) => {
      const current = normalizeAutoCycle(prev.autoCycle ?? DEFAULT_AUTO_CYCLE);
      const nextMode = patch.mode ?? current.mode;
      const availableIds =
        nextMode === 'scenes' ? prev.scenes.map((s) => s.id) : prev.chases.map((c) => c.id);
      let nextItemIds =
        patch.itemIds !== undefined
          ? patch.itemIds.filter((id) => availableIds.includes(id))
          : current.itemIds.filter((id) => availableIds.includes(id));

      // Auto-populate all items when enabling or switching mode with empty list
      if (patch.mode && patch.mode !== current.mode && patch.itemIds === undefined) {
        nextItemIds = availableIds;
      } else if (patch.enabled && nextItemIds.length === 0 && availableIds.length > 0) {
        nextItemIds = availableIds;
      }

      const nextInterval =
        patch.intervalSeconds !== undefined
          ? Math.max(2, Math.min(300, Math.round(patch.intervalSeconds)))
          : current.intervalSeconds;
      const nextEnabled = patch.enabled ?? current.enabled;
      const nextPaused = patch.paused ?? current.paused;
      const shouldSchedule = nextEnabled && !nextPaused && nextItemIds.length >= 2;
      const nextSwitchAt = shouldSchedule
        ? patch.nextSwitchAt !== undefined
          ? patch.nextSwitchAt
          : Date.now() + nextInterval * 1000
        : null;

      return {
        ...prev,
        autoCycle: {
          enabled: nextEnabled,
          mode: nextMode,
          intervalSeconds: nextInterval,
          itemIds: nextItemIds,
          paused: nextPaused,
          nextSwitchAt,
        },
      };
    });
  };

  const handleStepAutoCycle = (dir: 'prev' | 'next') => {
    onUpdateConfig((prev) => {
      const cycle = normalizeAutoCycle(prev.autoCycle ?? DEFAULT_AUTO_CYCLE);
      const pool =
        cycle.mode === 'scenes'
          ? prev.scenes.filter((s) => cycle.itemIds.includes(s.id))
          : prev.chases.filter((c) => cycle.itemIds.includes(c.id));
      if (pool.length === 0) return prev;

      const currentId = cycle.mode === 'scenes' ? prev.activeSceneId : prev.activeChaseId;
      const currentIdx = pool.findIndex((item) => item.id === currentId);
      const nextIdx =
        currentIdx < 0
          ? 0
          : (currentIdx + (dir === 'next' ? 1 : -1) + pool.length) % pool.length;
      const targetId = pool[nextIdx].id;
      const nextSwitchAt =
        cycle.enabled && !cycle.paused && pool.length >= 2
          ? Date.now() + cycle.intervalSeconds * 1000
          : null;

      if (cycle.mode === 'scenes') {
        const scene = prev.scenes.find((s) => s.id === targetId);
        if (!scene) return prev;
        const nextLive = { ...prev.liveValues };
        for (const zone of prev.zones) {
          if (scene.zones[zone.id]) {
            nextLive[zone.id] = { ...scene.zones[zone.id] };
          }
        }
        return {
          ...prev,
          blackout: false,
          activeSceneId: scene.id,
          activeChaseId: null,
          chasePaused: false,
          chases: prev.chases.map((c) => (c.active ? { ...c, active: false } : c)),
          masterDimmer: scene.masterDimmer,
          liveValues: nextLive,
          autoCycle: {
            ...cycle,
            nextSwitchAt,
          },
        };
      }

      return {
        ...prev,
        blackout: false,
        activeChaseId: targetId,
        chasePaused: false,
        chases: prev.chases.map((c) => ({ ...c, active: c.id === targetId })),
        autoCycle: {
          ...cycle,
          nextSwitchAt,
        },
      };
    });
  };

  const handleCalibrationChange = (channel: 'r' | 'g' | 'b' | 'w', value: number) => {
    const clamped = Math.max(0, Math.min(255, Math.round(value)));
    onUpdateConfig((prev) => ({
      ...prev,
      rgbCalibration: {
        ...(prev.rgbCalibration ?? { r: 255, g: 255, b: 255, w: 255 }),
        [channel]: clamped,
      },
    }));
  };

  const handleWhiteTest = () => {
    onUpdateConfig((prev) => {
      const nextLive = { ...prev.liveValues };
      for (const zone of prev.zones) {
        nextLive[zone.id] = { dimmer: 255, r: 255, g: 255, b: 255, w: 255, strobe: 0 };
      }
      return {
        ...prev,
        blackout: false,
        masterDimmer: 255,
        activeSceneId: null,
        activeChaseId: null,
        chasePaused: false,
        chases: prev.chases.map((c) => (c.active ? { ...c, active: false } : c)),
        rgbCalibration: { r: 255, g: 255, b: 255, w: 255 },
        liveValues: nextLive,
      };
    });
  };

  const handleExportMarkdown = () => {
    const md = exportDmxMarkdown(config);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lumina-worship-dmx-palco-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportConfig = () => {
    const parsed = parseDmxMarkdownOrJson(importText, config);
    if (!parsed) {
      setImportStatus('Erro: O texto ou arquivo não pôde ser interpretado. Cole um Markdown ou JSON válido.');
      return;
    }
    onUpdateConfig(() => parsed);
    const padCount = parsed.customColorPads?.length ?? 0;
    const calCount = Object.keys(parsed.groupCalibrations ?? {}).length;
    setImportStatus(
      `Sucesso! ${parsed.zones.length} refletores${padCount > 0 ? `, ${padCount} cores rápidas` : ''}${calCount > 0 ? ` e ${calCount} calibrações de grupo` : ''} importados.`
    );
    setImportText('');
  };

  const selectedDriverHardware: Exclude<DmxDriverMode, 'simulation'> =
    config.driverMode === 'enttec-pro' ? 'enttec-pro' : 'open-dmx-ftdi';

  const midiMappings = config.midiMappings ?? {};

  const ALL_LEARNABLE_ACTIONS = [
    { id: 'action-blackout', label: 'Blackout Geral' },
    { id: 'action-white-test', label: 'Teste de Branco (100%)' },
    { id: 'action-master-dimmer', label: 'Master Dimmer (Fader)' },
    ...config.scenes.map((sc) => ({ id: `scene-${sc.id}`, label: `Cena: ${sc.name}` })),
    ...config.chases.map((ch) => ({ id: `chase-${ch.id}`, label: `Chase: ${ch.name}` })),
  ];

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-studio-bg">
      {/* Top Hardware Connection & Master Console Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border bg-studio-panel px-6 py-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Protocol / Driver Selector */}
          <div className="flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-1">
            <button
              type="button"
              onClick={() => {
                onUpdateConfig((prev) => ({ ...prev, driverMode: 'simulation' }));
                if (isHardwareConnected) void onDisconnectUsb();
              }}
              className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                config.driverMode === 'simulation'
                  ? 'bg-studio-elevated text-studio-text'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              Simulação Visual
            </button>
            <button
              type="button"
              onClick={() => onUpdateConfig((prev) => ({ ...prev, driverMode: 'open-dmx-ftdi' }))}
              title="Compatível com Sour Light SL3000, Enttec Open DMX e adaptadores FTDI USB-RS485"
              className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                config.driverMode === 'open-dmx-ftdi'
                  ? 'bg-studio-elevated text-studio-text'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              Open DMX / FTDI (SL3000)
            </button>
            <button
              type="button"
              onClick={() => onUpdateConfig((prev) => ({ ...prev, driverMode: 'enttec-pro' }))}
              className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                config.driverMode === 'enttec-pro'
                  ? 'bg-studio-elevated text-studio-text'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              Enttec DMX USB Pro
            </button>
          </div>

          {/* USB Connect / Disconnect Button */}
          {config.driverMode !== 'simulation' && (
            isHardwareConnected ? (
              <button
                type="button"
                onClick={() => void onDisconnectUsb()}
                className="flex h-8 items-center gap-2 whitespace-nowrap rounded-lg border border-blue-500/50 bg-blue-600/15 px-3 text-xs font-semibold text-blue-800 dark:text-blue-200 transition-colors hover:bg-blue-600/25"
              >
                <Unplug className="h-3.5 w-3.5 text-blue-400" />
                <span>{runtime.portLabel || 'USB-DMX Conectado'}</span>
                <span className="font-mono text-[11px] text-blue-700 dark:text-blue-300 tabular-nums">
                  {runtime.fps} Hz
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isConnecting || !webSerialAvailable}
                onClick={() => void onConnectUsb(selectedDriverHardware)}
                className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
              >
                <Cable className="h-3.5 w-3.5" />
                {isConnecting ? 'Conectando...' : 'Conectar Cabo USB-DMX'}
              </button>
            )
          )}
        </div>

        {/* Sub-tabs for DMX Workspace Navigation */}
        <div className="flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-1">
          <button
            type="button"
            onClick={() => setActiveSubTab('live')}
            className={`h-7 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeSubTab === 'live'
                ? 'bg-blue-600 text-white'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            Mesa Ao Vivo
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('calibration')}
            className={`h-7 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeSubTab === 'calibration'
                ? 'bg-blue-600 text-white'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            Calibração &amp; Branco
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('fixtures')}
            className={`h-7 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeSubTab === 'fixtures'
                ? 'bg-blue-600 text-white'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            PAR LEDs ({config.zones.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('chases')}
            className={`h-7 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeSubTab === 'chases'
                ? 'bg-blue-600 text-white'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            Movimentos ({config.chases.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('midi')}
            className={`h-7 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              activeSubTab === 'midi'
                ? 'bg-blue-600 text-white'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            <Radio className="h-3.5 w-3.5 text-blue-400" />
            MIDI &amp; Learn
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('export')}
            className={`flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeSubTab === 'export'
                ? 'bg-blue-600 text-white'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            Importar / Exportar
          </button>
        </div>

        {/* Crossfade, Movement Transition & Master Lighting Blackout */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-studio-muted">
            <span className="whitespace-nowrap">Fade</span>
            <div className="flex items-center gap-0.5 rounded-lg border border-studio-border bg-studio-bg p-0.5">
              {FADE_OPTIONS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onUpdateConfig((prev) => ({ ...prev, fadeSeconds: sec }))}
                  className={`h-7 rounded-md px-2 font-mono text-[11px] tabular-nums transition-colors ${
                    Math.abs(config.fadeSeconds - sec) < 0.05
                      ? 'bg-studio-elevated font-semibold text-blue-700 dark:text-blue-300'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {sec === 0 ? '0s' : formatSecondsPt(sec)}
                </button>
              ))}
            </div>
          </div>

          <div
            className="flex items-center gap-1.5 text-xs text-studio-muted"
            title="Tempo único de transição ao trocar de um movimento para outro"
          >
            <span className="whitespace-nowrap">Trans. Mov.</span>
            <div className="flex items-center gap-0.5 rounded-lg border border-studio-border bg-studio-bg p-0.5">
              {CHASE_TRANSITION_PRESETS.map((sec) => {
                const currentTrans = clampTransitionSeconds(
                  config.chaseTransitionSeconds ?? DEFAULT_CHASE_TRANSITION_SECONDS
                );
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() =>
                      onUpdateConfig((prev) => ({ ...prev, chaseTransitionSeconds: sec }))
                    }
                    className={`h-7 rounded-md px-2 font-mono text-[11px] tabular-nums transition-colors ${
                      Math.abs(currentTrans - sec) < 0.08
                        ? 'bg-studio-elevated font-semibold text-blue-700 dark:text-blue-300'
                        : 'text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    {sec === 0 ? '0s' : formatSecondsPt(sec)}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleBlackout}
            className={`flex h-9 items-center gap-2 whitespace-nowrap rounded-lg border px-4 text-xs font-semibold transition-colors ${
              config.blackout
                ? 'border-rose-500 bg-rose-600 text-white shadow-lg shadow-rose-950/50'
                : 'border-studio-border bg-studio-surface text-studio-body hover:border-rose-500/50 hover:text-rose-800 dark:text-rose-200'
            }`}
          >
            <EyeOff className="h-4 w-4" />
            {config.blackout ? 'Blackout Luzes ATIVO' : 'Blackout Luzes'}
          </button>
        </div>
      </div>

      {/* Warning banner when Web Serial is missing or hardware returned an error */}
      {(runtime.lastError || (config.driverMode !== 'simulation' && !webSerialAvailable)) && (
        <div className="flex items-center justify-between gap-3 border-b border-amber-500/30 bg-amber-500/10 px-6 py-2 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              {runtime.lastError ||
                'Este navegador não libera acesso serial USB. Abra no Google Chrome, Microsoft Edge ou no aplicativo Windows (.exe) para controlar o cabo USB-DMX.'}
            </span>
          </div>
          {config.driverMode !== 'simulation' && webSerialAvailable && (
            <button
              type="button"
              onClick={() => void onConnectUsb(selectedDriverHardware)}
              className="shrink-0 font-semibold text-amber-700 dark:text-amber-300 underline-offset-2 hover:underline"
            >
              Tentar novamente
            </button>
          )}
        </div>
      )}

      {/* Sub-Tab 1: Mesa ao Vivo & Cenas */}
      {activeSubTab === 'live' && viewMode === 'culto' && (() => {
        const runningChase = config.activeChaseId
          ? config.chases.find((c) => c.id === config.activeChaseId && c.active)
          : null;
        const activeScene = config.activeSceneId
          ? config.scenes.find((s) => s.id === config.activeSceneId)
          : null;
        const activeFlash = runtime.activeFlashId
          ? flashButtons.find((b) => b.id === runtime.activeFlashId)
          : null;
        const statusSummary = config.blackout
          ? 'Blackout ativo'
          : activeFlash
            ? `Destaque: ${activeFlash.label}`
            : runningChase
              ? `Movimento: ${runningChase.name}${config.chasePaused ? ' (Pausado)' : ''}`
              : activeScene
                ? `Cena: ${activeScene.name}`
                : 'Ajuste manual';
        const masterPct = Math.round((config.masterDimmer / 255) * 100);
        const autoItems = autoCycle.mode === 'scenes' ? config.scenes : config.chases;
        const autoSelectedIds = autoCycle.itemIds.filter((id) =>
          autoItems.some((item) => item.id === id)
        );
        const autoRemainingSec =
          autoCycle.enabled &&
          !autoCycle.paused &&
          !config.blackout &&
          autoCycle.nextSwitchAt
            ? Math.max(0, Math.ceil((autoCycle.nextSwitchAt - nowMs) / 1000))
            : null;

        return (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-6xl space-y-5 p-6">
              {/* Modo Culto Header + Master Dimmer Strip */}
              <div className="rounded-xl border border-studio-border bg-studio-panel p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-studio-text">
                        Operação de Culto
                      </h2>
                      <span className="text-xs text-studio-muted">·</span>
                      <span
                        className={`truncate text-xs font-semibold ${
                          config.blackout
                            ? 'text-rose-500'
                            : activeFlash
                              ? 'text-amber-500 dark:text-amber-300'
                              : 'text-blue-600 dark:text-blue-400'
                        }`}
                      >
                        {statusSummary}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-studio-muted">
                      Botões grandes para operar o culto ao vivo sem distrações técnicas.
                    </p>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-1">
                    <button
                      type="button"
                      onClick={() => handleChangeViewMode('culto')}
                      className="h-8 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white whitespace-nowrap"
                    >
                      Modo Culto
                    </button>
                    <button
                      type="button"
                      onClick={() => handleChangeViewMode('completo')}
                      className="h-8 rounded-md px-3 text-xs font-medium text-studio-muted hover:text-studio-text whitespace-nowrap"
                    >
                      Modo Completo
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-studio-border-subtle pt-3">
                  <span className="text-xs font-semibold text-studio-body whitespace-nowrap">
                    Brilho Geral (Master)
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={255}
                    value={config.masterDimmer}
                    onChange={(e) =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        masterDimmer: Number(e.target.value),
                      }))
                    }
                    aria-label="Brilho geral do palco"
                    className="h-7 min-w-[160px] flex-1 cursor-pointer accent-blue-600"
                  />
                  <span className="w-12 text-right font-mono text-sm font-bold text-studio-text tabular-nums">
                    {masterPct}%
                  </span>
                  <div className="flex items-center gap-1">
                    {[35, 65, 100].map((pct) => {
                      const val = Math.round((pct / 100) * 255);
                      return (
                        <button
                          key={pct}
                          type="button"
                          onClick={() =>
                            onUpdateConfig((prev) => ({ ...prev, masterDimmer: val }))
                          }
                          className={`h-8 rounded-lg border px-2.5 font-mono text-xs font-semibold tabular-nums transition-colors ${
                            Math.abs(masterPct - pct) <= 3
                              ? 'border-blue-500 bg-blue-600/15 text-blue-700 dark:text-blue-300'
                              : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                          }`}
                        >
                          {pct}%
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Destaques Rápidos (Hold-to-Flash) */}
              {onHoldFlash && onReleaseFlash && (
                <DmxFlashPadBar
                  buttons={flashButtons}
                  activeFlashId={runtime.activeFlashId}
                  blackout={config.blackout}
                  zones={config.zones}
                  onHold={onHoldFlash}
                  onRelease={onReleaseFlash}
                  heartbeatMs={flashHeartbeatMs}
                  large
                />
              )}

              {/* Show da Virada (Contagem + Música + Estrobo) */}
              {viradaController && (
                <ViradaShowControlCard
                  controller={viradaController}
                  dmxBlackout={config.blackout}
                />
              )}

              {/* Large Worship Scene Pads */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-studio-text">
                    <Sparkles className="h-4 w-4 text-blue-400" />
                    Cenas do Culto
                  </h3>
                  <div className="flex items-center gap-2.5">
                    {onOpenAiSongDmx && (
                      <button
                        type="button"
                        onClick={onOpenAiSongDmx}
                        className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/15 px-2.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/25"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                        Criar cenas da música (IA)
                      </button>
                    )}
                    <span className="text-xs text-studio-muted tabular-nums">
                      {config.scenes.length} cenas · fade {formatSecondsPt(config.fadeSeconds)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {config.scenes.map((scene) => {
                    const isActive =
                      config.activeSceneId === scene.id &&
                      !config.blackout &&
                      !config.activeChaseId;
                    return (
                      <button
                        key={scene.id}
                        type="button"
                        onClick={() => onTriggerScene(scene.id)}
                        className={`relative flex min-h-[84px] flex-col justify-between overflow-hidden rounded-xl border p-4 text-left transition-colors ${
                          isActive
                            ? 'border-blue-500 bg-blue-600/12'
                            : 'border-studio-border bg-studio-panel hover:bg-studio-surface'
                        }`}
                      >
                        <span
                          className="absolute inset-x-0 top-0 h-1.5"
                          style={{ backgroundColor: scene.accentHex }}
                        />
                        <div className="flex w-full items-start justify-between gap-2 pt-0.5">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-studio-text">
                              {scene.name}
                            </div>
                            <p className="mt-0.5 line-clamp-1 text-xs text-studio-muted">
                              {scene.description || 'Cena DMX'}
                            </p>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] text-studio-muted tabular-nums">
                            {formatSecondsPt(scene.fadeSeconds)}
                          </span>
                        </div>

                        <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold">
                          {isActive ? (
                            <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
                              <Check className="h-3.5 w-3.5" />
                              Cena Ativa
                            </span>
                          ) : (
                            <span className="text-studio-subtle">Toque para aplicar</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Quick Movements Grid */}
              {config.chases.length > 0 && (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-studio-text">
                      Movimentos Rápidos
                    </h3>
                    {runningChase && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleToggleChasePause}
                          className="flex h-8 items-center gap-1 rounded-lg border border-studio-border bg-studio-panel px-3 text-xs font-semibold text-studio-text hover:bg-studio-elevated whitespace-nowrap"
                        >
                          {config.chasePaused ? (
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
                        {config.chases.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleStepChase('next')}
                            className="flex h-8 items-center gap-1 rounded-lg border border-studio-border bg-studio-panel px-3 text-xs font-semibold text-studio-text hover:bg-studio-elevated whitespace-nowrap"
                          >
                            <SkipForward className="h-3.5 w-3.5" />
                            Próximo
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleChase(runningChase.id)}
                          className="flex h-8 items-center gap-1 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
                        >
                          <Square className="h-3 w-3 fill-current" />
                          Parar
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {config.chases.map((chase) => {
                      const isRunning = config.activeChaseId === chase.id && chase.active;
                      const timing = resolveChaseTiming(chase);
                      return (
                        <div
                          key={chase.id}
                          className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition-colors ${
                            isRunning
                              ? 'border-blue-500 bg-blue-600/12'
                              : 'border-studio-border bg-studio-panel'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-studio-text">
                              {chase.name}
                            </div>
                            <div className="mt-0.5 truncate font-mono text-[11px] text-studio-muted tabular-nums">
                              {formatSecondsPt(timing.cycleSeconds)} ·{' '}
                              {formatDirectionLabel(timing.direction)}
                              {isRunning && config.chasePaused ? ' · Pausado' : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleChase(chase.id)}
                            className={`flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                              isRunning
                                ? 'bg-blue-600 text-white hover:bg-blue-500'
                                : 'border border-studio-border bg-studio-bg text-studio-text hover:bg-studio-elevated'
                            }`}
                          >
                            {isRunning ? (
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
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Compact Auto-Rotation bar in Modo Culto */}
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-studio-border bg-studio-panel px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <Repeat
                    className={`h-4 w-4 shrink-0 ${
                      autoCycle.enabled ? 'text-blue-500' : 'text-studio-muted'
                    }`}
                  />
                  <span className="text-sm font-semibold text-studio-text">
                    Rotação Automática
                  </span>
                  <span className="truncate text-xs text-studio-muted tabular-nums">
                    {autoCycle.enabled
                      ? `· ${autoCycle.mode === 'scenes' ? 'Cenas' : 'Movimentos'} · ${autoSelectedIds.length} itens · ${formatSecondsPt(autoCycle.intervalSeconds)}${
                          autoCycle.paused
                            ? ' · Pausada'
                            : autoRemainingSec !== null
                              ? ` · próxima em ${autoRemainingSec}s`
                              : ''
                        }`
                      : '· Desligada'}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {autoCycle.enabled && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStepAutoCycle('prev')}
                        aria-label="Item anterior da rotação"
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated"
                      >
                        <SkipBack className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateAutoCycle({ paused: !autoCycle.paused })}
                        className="flex h-9 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-semibold text-studio-text hover:bg-studio-elevated whitespace-nowrap"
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
                        onClick={() => handleStepAutoCycle('next')}
                        aria-label="Próximo item da rotação"
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated"
                      >
                        <SkipForward className="h-4 w-4" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateAutoCycle({ enabled: !autoCycle.enabled, paused: false })
                    }
                    className={`flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                      autoCycle.enabled
                        ? 'bg-blue-600 text-white hover:bg-blue-500'
                        : 'border border-studio-border bg-studio-bg text-studio-text hover:bg-studio-elevated'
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
              </section>
            </div>
          </div>
        );
      })()}

      {activeSubTab === 'live' && viewMode === 'completo' && (
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto xl:grid-cols-[1fr_340px]">
          {/* Left/Center Console: Mode Switcher + Flash Bar + Quick Scenes + Group Builder + RGBW Faders */}
          <div className="space-y-6 p-6">
            {/* Compact Mode Switcher Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-studio-border bg-studio-panel px-4 py-2.5">
              <div className="min-w-0 text-xs text-studio-muted">
                <span className="font-semibold text-studio-text">Mesa Completa</span>
                <span> · Todos os controles, grupos, faders e edição rápida</span>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-1">
                <button
                  type="button"
                  onClick={() => handleChangeViewMode('culto')}
                  className="h-7 rounded-md px-2.5 text-xs font-medium text-studio-muted hover:text-studio-text whitespace-nowrap"
                >
                  Modo Culto
                </button>
                <button
                  type="button"
                  onClick={() => handleChangeViewMode('completo')}
                  className="h-7 rounded-md bg-blue-600 px-2.5 text-xs font-semibold text-white whitespace-nowrap"
                >
                  Modo Completo
                </button>
              </div>
            </div>

            {/* Destaques Rápidos (Hold-to-Flash, customizable) */}
            {onHoldFlash && onReleaseFlash && (
              <DmxFlashPadBar
                buttons={flashButtons}
                activeFlashId={runtime.activeFlashId}
                blackout={config.blackout}
                zones={config.zones}
                onHold={onHoldFlash}
                onRelease={onReleaseFlash}
                heartbeatMs={flashHeartbeatMs}
                editable
                onSaveButtons={handleSaveFlashButtons}
              />
            )}

            {/* Quick Scenes Section */}
            <section>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-studio-text">
                    <Sparkles className="h-4 w-4 text-blue-400" />
                    Cenas Rápidas do Palco
                  </h2>
                  <p className="text-xs text-studio-muted">
                    Dispare atmosferas com crossfade suave, atualize, duplique ou reordene em 1 clique.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => (creatingScene ? setCreatingScene(false) : openCreateSceneForm())}
                  className="flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-medium text-studio-body transition-colors hover:bg-studio-elevated whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5 text-blue-400" />
                  Salvar Cena Atual
                </button>
              </div>

              {creatingScene && (
                <form
                  onSubmit={handleCreateScene}
                  className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-blue-500/40 bg-studio-surface p-3"
                >
                  <input
                    type="text"
                    autoFocus
                    value={newSceneName}
                    onChange={(e) => setNewSceneName(e.target.value)}
                    placeholder="Nome da nova cena (ex: Ceia Solene)"
                    className="h-8 min-w-[200px] flex-1 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                  />
                  <div className="flex items-center gap-1">
                    {SCENE_ACCENTS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setNewSceneAccent(hex)}
                        aria-label={`Cor ${hex}`}
                        className={`h-5 w-5 rounded-full border transition-transform ${
                          newSceneAccent.toLowerCase() === hex.toLowerCase()
                            ? 'scale-110 border-white'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <input
                      type="color"
                      value={newSceneAccent}
                      onChange={(e) => setNewSceneAccent(e.target.value)}
                      title="Cor sugerida automaticamente (clique para mudar)"
                      aria-label="Cor da cena"
                      className="h-6 w-6 cursor-pointer rounded border border-studio-border bg-transparent p-0"
                    />
                  </div>
                  <select
                    value={newSceneFade}
                    onChange={(e) => setNewSceneFade(Number(e.target.value))}
                    aria-label="Tempo de fade da cena"
                    className="h-8 rounded-lg border border-studio-border bg-studio-bg px-2 font-mono text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  >
                    {FADE_OPTIONS.map((sec) => (
                      <option key={sec} value={sec}>
                        Fade {sec === 0 ? '0s' : formatSecondsPt(sec)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="flex h-8 items-center gap-1 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Criar
                  </button>
                </form>
              )}

              {(() => {
                const runningChase = config.activeChaseId
                  ? config.chases.find((c) => c.id === config.activeChaseId && c.active)
                  : null;
                if (!runningChase) return null;
                const timing = resolveChaseTiming(runningChase);
                return (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-500/40 bg-blue-600/12 px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-blue-700 dark:text-blue-300">
                        Movimento ativo: {runningChase.name}
                        {config.chasePaused ? ' (Pausado)' : ''}
                      </span>
                      <span className="ml-2 text-studio-muted tabular-nums">
                        {formatSecondsPt(timing.cycleSeconds)}
                        {timing.holdSeconds > 0 ? ` · segura ${formatSecondsPt(timing.holdSeconds)}` : ''}
                        {' · sobrepondo a cena'}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleToggleChasePause}
                        className="flex h-7 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-[11px] font-semibold text-studio-text hover:bg-studio-elevated whitespace-nowrap"
                      >
                        {config.chasePaused ? (
                          <>
                            <Play className="h-3 w-3" />
                            Retomar
                          </>
                        ) : (
                          <>
                            <Pause className="h-3 w-3" />
                            Pausar
                          </>
                        )}
                      </button>
                      {config.chases.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleStepChase('next')}
                          className="flex h-7 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-[11px] font-semibold text-studio-text hover:bg-studio-elevated whitespace-nowrap"
                        >
                          <SkipForward className="h-3 w-3" />
                          Próximo
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleChase(runningChase.id)}
                        className="flex h-7 items-center gap-1 rounded-lg border border-blue-500/50 bg-blue-600 px-3 text-[11px] font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
                      >
                        <Square className="h-3 w-3 fill-current" />
                        Parar
                      </button>
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {config.scenes.map((scene, idx) => {
                  const isActive =
                    config.activeSceneId === scene.id && !config.blackout && !config.activeChaseId;
                  return (
                    <div
                      key={scene.id}
                      onClick={() => onTriggerScene(scene.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onTriggerScene(scene.id);
                        }
                      }}
                      className={`relative cursor-pointer overflow-hidden rounded-xl border p-3.5 transition-colors ${
                        isActive
                          ? 'border-blue-500 bg-studio-elevated'
                          : 'border-studio-border bg-studio-panel hover:bg-studio-surface'
                      }`}
                    >
                      <div
                        className="absolute inset-x-0 top-0 h-1"
                        style={{ backgroundColor: scene.accentHex }}
                      />
                      <div className="flex items-start justify-between gap-2 pt-0.5">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-studio-text">
                            {scene.name}
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-studio-muted">
                            {scene.description || 'Cena DMX'}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-studio-muted tabular-nums">
                          {formatSecondsPt(scene.fadeSeconds)}
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-studio-border-subtle pt-2">
                        <span
                          className={`flex items-center gap-1 text-[11px] font-medium ${
                            isActive ? 'text-blue-500 dark:text-blue-400' : 'text-studio-subtle'
                          }`}
                        >
                          {isActive ? (
                            <>
                              <Check className="h-3 w-3" />
                              Ativa
                            </>
                          ) : (
                            'Aplicar'
                          )}
                        </span>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOverwriteScene(scene.id);
                            }}
                            title="Atualizar esta cena com a iluminação atual"
                            className="flex h-6 items-center gap-1 rounded border border-studio-border bg-studio-bg px-1.5 text-[10px] font-medium text-studio-body hover:border-blue-500/60 hover:text-studio-text whitespace-nowrap"
                          >
                            <Save className="h-3 w-3" />
                            Atualizar
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDuplicateScene(scene.id);
                            }}
                            title="Duplicar cena"
                            aria-label={`Duplicar ${scene.name}`}
                            className="flex h-6 w-6 items-center justify-center rounded border border-studio-border bg-studio-bg text-studio-muted hover:border-blue-500/60 hover:text-studio-text"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleReorderScene(scene.id, 'up');
                            }}
                            title="Mover para cima"
                            aria-label={`Mover ${scene.name} para cima`}
                            className="flex h-6 w-6 items-center justify-center rounded border border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text disabled:opacity-30"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === config.scenes.length - 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleReorderScene(scene.id, 'down');
                            }}
                            title="Mover para baixo"
                            aria-label={`Mover ${scene.name} para baixo`}
                            className="flex h-6 w-6 items-center justify-center rounded border border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text disabled:opacity-30"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          {!scene.builtin && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteScene(scene.id);
                              }}
                              title="Excluir cena"
                              aria-label={`Excluir ${scene.name}`}
                              className="flex h-6 w-6 items-center justify-center rounded border border-studio-border bg-studio-bg text-studio-muted hover:text-rose-400"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Collapsible Auto-Rotation (Lista Automática de Cenas ou Movimentos) */}
            {(() => {
              const items = autoCycle.mode === 'scenes' ? config.scenes : config.chases;
              const selectedIds = autoCycle.itemIds.filter((id) =>
                items.some((item) => item.id === id)
              );
              const remainingSec =
                autoCycle.enabled &&
                !autoCycle.paused &&
                !config.blackout &&
                autoCycle.nextSwitchAt
                  ? Math.max(0, Math.ceil((autoCycle.nextSwitchAt - nowMs) / 1000))
                  : null;
              const toggleItem = (id: string) => {
                const exists = selectedIds.includes(id);
                const next = exists
                  ? selectedIds.filter((itemId) => itemId !== id)
                  : [...selectedIds, id];
                handleUpdateAutoCycle({ itemIds: next });
              };
              return (
                <section className="rounded-xl border border-studio-border bg-studio-panel">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setShowAutoCycle((v) => !v)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <Repeat
                        className={`h-4 w-4 shrink-0 ${
                          autoCycle.enabled ? 'text-blue-500' : 'text-studio-muted'
                        }`}
                      />
                      <span className="truncate text-sm font-semibold text-studio-text">
                        Rotação Automática
                      </span>
                      <span className="truncate text-[11px] text-studio-muted tabular-nums">
                        {autoCycle.enabled
                          ? `· ${autoCycle.mode === 'scenes' ? 'Cenas' : 'Movimentos'} · ${selectedIds.length} itens · ${formatSecondsPt(autoCycle.intervalSeconds)}${
                              autoCycle.paused
                                ? ' · Pausada'
                                : remainingSec !== null
                                  ? ` · próxima em ${remainingSec}s`
                                  : ''
                            }`
                          : '· Desligada'}
                      </span>
                      {showAutoCycle ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-studio-muted" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-studio-muted" />
                      )}
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {autoCycle.enabled && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStepAutoCycle('prev')}
                            title="Item anterior"
                            aria-label="Item anterior da rotação"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated"
                          >
                            <SkipBack className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateAutoCycle({ paused: !autoCycle.paused })}
                            title={autoCycle.paused ? 'Retomar rotação' : 'Pausar rotação'}
                            className="flex h-8 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs font-medium text-studio-text hover:bg-studio-elevated whitespace-nowrap"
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
                            onClick={() => handleStepAutoCycle('next')}
                            title="Próximo item"
                            aria-label="Próximo item da rotação"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated"
                          >
                            <SkipForward className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const enabling = !autoCycle.enabled;
                          handleUpdateAutoCycle({ enabled: enabling, paused: false });
                          if (enabling) setShowAutoCycle(true);
                        }}
                        className={`flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                          autoCycle.enabled
                            ? 'bg-blue-600 text-white hover:bg-blue-500'
                            : 'border border-studio-border bg-studio-bg text-studio-text hover:bg-studio-elevated'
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
                  </div>

                  {showAutoCycle && (
                    <div className="space-y-4 border-t border-studio-border-subtle px-4 py-3.5">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <span className="block text-xs font-medium text-studio-body">
                            O que girar automaticamente
                          </span>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleUpdateAutoCycle({ mode: 'scenes' })}
                              className={`h-8 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                                autoCycle.mode === 'scenes'
                                  ? 'border-blue-500 bg-blue-600 text-white'
                                  : 'border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated'
                              }`}
                            >
                              Cenas ({config.scenes.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateAutoCycle({ mode: 'chases' })}
                              className={`h-8 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                                autoCycle.mode === 'chases'
                                  ? 'border-blue-500 bg-blue-600 text-white'
                                  : 'border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated'
                              }`}
                            >
                              Movimentos ({config.chases.length})
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-studio-body">Tempo por item</span>
                            <span className="font-mono font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                              {formatSecondsPt(autoCycle.intervalSeconds)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={3}
                            max={120}
                            step={1}
                            value={autoCycle.intervalSeconds}
                            onChange={(e) =>
                              handleUpdateAutoCycle({ intervalSeconds: Number(e.target.value) })
                            }
                            aria-label="Tempo em segundos para cada item na rotação"
                            className="h-6 w-full cursor-pointer accent-blue-600"
                          />
                          <div className="flex gap-1">
                            {AUTO_CYCLE_INTERVAL_PRESETS.map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                onClick={() => handleUpdateAutoCycle({ intervalSeconds: sec })}
                                className={`h-6 flex-1 rounded border text-[11px] font-medium tabular-nums transition-colors ${
                                  autoCycle.intervalSeconds === sec
                                    ? 'border-blue-500/70 bg-blue-600/15 text-blue-700 dark:text-blue-300'
                                    : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                                }`}
                              >
                                {sec}s
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-studio-body">
                            Selecione pelo menos 2 {autoCycle.mode === 'scenes' ? 'cenas' : 'movimentos'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateAutoCycle({
                                itemIds:
                                  selectedIds.length === items.length
                                    ? []
                                    : items.map((item) => item.id),
                              })
                            }
                            className="text-[11px] font-medium text-blue-500 hover:underline"
                          >
                            {selectedIds.length === items.length ? 'Limpar' : 'Marcar todos'}
                          </button>
                        </div>

                        {items.length === 0 ? (
                          <p className="text-xs text-studio-muted">
                            Nenhum item disponível para girar neste modo.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                            {items.map((item) => {
                              const checked = selectedIds.includes(item.id);
                              return (
                                <label
                                  key={item.id}
                                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                                    checked
                                      ? 'border-blue-500/60 bg-blue-600/10 text-studio-text'
                                      : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleItem(item.id)}
                                    className="h-3.5 w-3.5 shrink-0 accent-blue-600"
                                  />
                                  <span className="truncate">{item.name}</span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              );
            })()}

            {/* Quick Group Scene Builder (Altar / Laterais / Fundo) */}
            {stageGroups.length > 0 && (
              <section className="rounded-xl border border-studio-border bg-studio-panel p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-studio-text">
                      <Lightbulb className="h-4 w-4 text-amber-400" />
                      Montar Cena por Grupo
                    </h2>
                    <p className="text-xs text-studio-muted">
                      Combine cores e brilho por setor do palco em 1 clique e salve direto aqui embaixo.
                    </p>
                  </div>
                  {groupSavedFeedback && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <Check className="h-3.5 w-3.5" />
                      {groupSavedFeedback}
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  {stageGroups.map(({ name, zones: grpZones }) => {
                    const sampleZone = grpZones.find((z) => z.enabled) ?? grpZones[0];
                    const rendered = sampleZone ? runtime.renderedZones[sampleZone.id] : undefined;
                    const live = rendered ??
                      (sampleZone ? config.liveValues[sampleZone.id] : undefined) ?? {
                        dimmer: 0,
                        r: 0,
                        g: 0,
                        b: 0,
                        w: 0,
                        strobe: 0,
                      };
                    const visualCal =
                      rendered || !sampleZone
                        ? undefined
                        : resolveZoneCalibration(sampleZone, calibration, config.groupCalibrations);
                    const visual = formatZoneVisualRgb(live, config.blackout, visualCal);
                    const groupScopeKey = `group:${name}`;
                    const isGroupActive = selectedScope === groupScopeKey;
                    const groupDimmer = sampleZone
                      ? config.liveValues[sampleZone.id]?.dimmer ?? 0
                      : 0;

                    return (
                      <div
                        key={name}
                        className={`flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 transition-colors ${
                          isGroupActive
                            ? 'border-blue-500/60 bg-studio-elevated'
                            : 'border-studio-border-subtle bg-studio-bg'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedScope(isGroupActive ? 'all' : groupScopeKey)}
                          className="flex min-w-[116px] items-center gap-2 text-left"
                          title={`Selecionar grupo ${name} nos faders`}
                        >
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border border-white/25"
                            style={{
                              backgroundColor: visual.cssColor,
                              boxShadow: visual.pct > 8 ? `0 0 8px ${visual.cssColor}` : undefined,
                            }}
                          />
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-semibold text-studio-text">
                              {name}
                            </span>
                            <span className="block font-mono text-[10px] text-studio-muted tabular-nums">
                              {grpZones.length} PAR · {visual.pct}%
                            </span>
                          </span>
                        </button>

                        <div className="flex flex-1 flex-wrap items-center gap-1.5">
                          {activeColorPalette.map((chip) => (
                            <button
                              key={`${name}-${chip.label}`}
                              type="button"
                              onClick={() => handleApplyColorChip(chip.values, groupScopeKey)}
                              title={`${name}: ${chip.label}`}
                              className="flex h-6 items-center gap-1 rounded-md border border-studio-border bg-studio-surface px-2 text-[10px] font-medium text-studio-body transition-colors hover:border-blue-500/50 hover:bg-studio-elevated hover:text-studio-text whitespace-nowrap"
                            >
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/25"
                                style={{ backgroundColor: chip.hex }}
                              />
                              <span>{chip.label}</span>
                            </button>
                          ))}
                        </div>

                        <div className="flex w-32 shrink-0 items-center gap-2">
                          <input
                            type="range"
                            min={0}
                            max={255}
                            value={groupDimmer}
                            onChange={(e) => handleGroupDimmerChange(name, Number(e.target.value))}
                            aria-label={`Intensidade do grupo ${name}`}
                            className="min-w-0 flex-1 cursor-pointer accent-blue-500"
                          />
                          <span className="w-8 text-right font-mono text-[10px] font-semibold text-studio-body tabular-nums">
                            {Math.round((groupDimmer / 255) * 100)}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Direct Inline Save Bar */}
                <form
                  onSubmit={handleQuickSaveGroupScene}
                  className="flex flex-wrap items-center gap-2 border-t border-studio-border-subtle pt-3"
                >
                  <input
                    type="text"
                    value={groupQuickSceneName}
                    onChange={(e) => setGroupQuickSceneName(e.target.value)}
                    placeholder="Nome para salvar esta combinação como cena..."
                    className="h-8 min-w-[200px] flex-1 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!groupQuickSceneName.trim()}
                    className="flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-45 whitespace-nowrap"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Salvar como Cena
                  </button>
                </form>
              </section>
            )}

            {/* RGBW & Master Dimmer Faders Section */}
            <section className="rounded-xl border border-studio-border bg-studio-panel p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-studio-text">
                    <Sliders className="h-4 w-4 text-blue-400" />
                    Mesa de Faders Master &amp; RGBW
                  </h2>
                  <p className="text-xs text-studio-muted">
                    Ajuste fino ao vivo para{' '}
                    <span className="font-medium text-studio-text">
                      {selectedScope === 'all'
                        ? `todos os ${effectiveTargetZones.filter((z) => z.enabled).length} refletores ativos`
                        : selectedScope.startsWith('group:')
                          ? `grupo ${getDmxScopeDisplayName(selectedScope)} (${effectiveTargetZones.length} PAR)`
                          : effectiveTargetZones[0]?.name || 'refletor'}
                    </span>
                    . Clique em um LED no mapa à direita para isolar um refletor.
                  </p>
                </div>

                {/* Clean Group Tabs + Individual Fixture Selector */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex flex-wrap items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-1">
                    {quickScopes.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setSelectedScope(item.key)}
                        className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                          selectedScope === item.key
                            ? 'bg-blue-600 text-white'
                            : 'text-studio-muted hover:text-studio-text'
                        }`}
                      >
                        {item.label} ({item.count})
                      </button>
                    ))}
                  </div>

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
                    className="h-9 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  >
                    <option value="__group__">Refletor individual...</option>
                    {config.zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} ({channelRangeLabel(z)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Visual Color Wheel + Quick Palette + Brightness (Primary Intuitive Control) */}
              <div className="space-y-4">
                <DmxColorWheel
                  value={displayedValues}
                  customPads={config.customColorPads}
                  showDimmer
                  showWhite
                  size={184}
                  onChangeColor={(rgb) =>
                    handleApplyColorChip({
                      r: rgb.r,
                      g: rgb.g,
                      b: rgb.b,
                      w: rgb.w ?? displayedValues.w,
                      strobe: displayedValues.strobe ?? 0,
                    })
                  }
                  onChangeDimmer={(dim) => handleFaderChange('dimmer', dim)}
                  onChangeWhite={(w) => handleFaderChange('w', w)}
                />

                {/* Master Dimmer Bar */}
                <div className="flex flex-wrap items-center gap-3 border-t border-studio-border-subtle pt-3">
                  <span className="text-xs font-semibold text-blue-700 dark:text-blue-300 whitespace-nowrap">
                    Master Palco
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={255}
                    value={config.masterDimmer}
                    onChange={(e) =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        masterDimmer: Number(e.target.value),
                      }))
                    }
                    aria-label="Master Dimmer Geral do Palco"
                    className="min-w-[140px] flex-1 cursor-pointer accent-blue-600"
                  />
                  <span className="w-12 text-right font-mono text-xs font-bold text-studio-text tabular-nums">
                    {Math.round((config.masterDimmer / 255) * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowFineFaders((v) => !v)}
                    className="flex h-7 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-[11px] font-medium text-studio-body transition-colors hover:bg-studio-elevated whitespace-nowrap"
                  >
                    <Sliders className="h-3 w-3" />
                    {showFineFaders ? 'Ocultar faders RGBW / Strobe' : 'Faders RGBW / Strobe'}
                  </button>
                </div>

                {/* Collapsible Fine Vertical RGBW + Strobe Faders */}
                {showFineFaders && (
                  <div className="grid grid-cols-2 gap-3 border-t border-studio-border-subtle pt-4 sm:grid-cols-3 lg:grid-cols-6">
                    {(
                      [
                        {
                          key: 'dimmer' as const,
                          label: 'Dimmer Zona',
                          accent: 'accent-slate-200',
                          dot: '#CBD5E1',
                        },
                        {
                          key: 'r' as const,
                          label: 'Vermelho (R)',
                          accent: 'accent-rose-500',
                          dot: '#EF4444',
                        },
                        {
                          key: 'g' as const,
                          label: 'Verde (G)',
                          accent: 'accent-emerald-500',
                          dot: '#10B981',
                        },
                        {
                          key: 'b' as const,
                          label: 'Azul (B)',
                          accent: 'accent-blue-500',
                          dot: '#3B82F6',
                        },
                        {
                          key: 'w' as const,
                          label: 'Branco (W)',
                          accent: 'accent-amber-200',
                          dot: '#FDE68A',
                        },
                        {
                          key: 'strobe' as const,
                          label: 'Strobe',
                          accent: 'accent-cyan-400',
                          dot: '#22D3EE',
                        },
                      ] as const
                    ).map((ch) => {
                      const val = displayedValues[ch.key] ?? 0;
                      const pct = Math.round((val / 255) * 100);
                      return (
                        <div
                          key={ch.key}
                          className="flex flex-col items-center rounded-xl border border-studio-border-subtle bg-studio-bg p-3"
                        >
                          <span className="flex items-center gap-1.5 text-[11px] font-medium text-studio-body">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: ch.dot }}
                            />
                            {ch.label}
                          </span>
                          <span className="mt-1 font-mono text-base font-bold text-studio-text tabular-nums">
                            {pct}%
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={255}
                            value={val}
                            onChange={(e) => handleFaderChange(ch.key, Number(e.target.value))}
                            aria-label={ch.label}
                            className={`my-4 h-36 w-4 cursor-pointer ${ch.accent}`}
                            style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                          />
                          <span className="font-mono text-[11px] text-studio-subtle tabular-nums">
                            DMX {val}
                          </span>
                          {ch.key === 'strobe' && val > 0 && (
                            <button
                              type="button"
                              onClick={() => handleFaderChange('strobe', 0)}
                              className="mt-1 rounded border border-studio-border px-2 py-0.5 text-[10px] font-medium text-studio-body hover:bg-studio-elevated"
                            >
                              Zerar
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Right Inspector: Show da Virada + Culto Sync + DMX Patch */}
          <aside className="space-y-5 border-t border-studio-border bg-studio-rail p-5 xl:border-l xl:border-t-0">
            {viradaController && (
              <ViradaShowControlCard
                controller={viradaController}
                dmxBlackout={config.blackout}
                compact
              />
            )}

            {onOpenAiSongDmx && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.06] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  Designer de Iluminação IA
                </div>
                <p className="text-[11px] leading-relaxed text-studio-muted">
                  Analisa letra, clima, tom e seções da música para gerar cenas profissionais que trocam sozinhas ao vivo.
                </p>
                <button
                  type="button"
                  onClick={onOpenAiSongDmx}
                  className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 text-xs font-semibold text-black transition hover:bg-amber-400"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Criar cenas da música (IA)
                </button>
              </div>
            )}

            {/* Worship Service Sync Rules */}
            <div className="rounded-xl border border-studio-border bg-studio-panel p-4 space-y-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-studio-text">
                <Link2 className="h-4 w-4 text-blue-400" />
                Automação com o Culto
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-studio-border-subtle bg-studio-bg p-3">
                <input
                  type="checkbox"
                  checked={config.syncWithBlackout}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      syncWithBlackout: e.target.checked,
                    }))
                  }
                  className="mt-0.5 h-4 w-4 rounded border-studio-border accent-blue-600"
                />
                <div>
                  <div className="text-xs font-medium text-studio-text">
                    Acompanhar Blackout do Telão
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-studio-muted">
                    Ativa e desativa o Blackout das luzes automaticamente junto com a tecla B / Tela Preta.
                  </p>
                </div>
              </label>

              <div className="space-y-3">
                {(
                  [
                    {
                      field: 'logoSceneId' as const,
                      label: 'Tela de Espera / Logo',
                    },
                    {
                      field: 'bibleSceneId' as const,
                      label: 'Leitura Bíblica',
                    },
                    {
                      field: 'sermonSceneId' as const,
                      label: 'Esboço / Pregação',
                    },
                    {
                      field: 'noticeSceneId' as const,
                      label: 'Avisos / PIX / Mídia',
                    },
                  ] as const
                ).map((rule) => (
                  <div key={rule.field}>
                    <label className="mb-1 block text-[11px] font-medium text-studio-body">
                      {rule.label}
                    </label>
                    <select
                      value={config[rule.field] ?? '__none__'}
                      onChange={(e) =>
                        onUpdateConfig((prev) => ({
                          ...prev,
                          [rule.field]: e.target.value === '__none__' ? null : e.target.value,
                        }))
                      }
                      className="h-8 w-full rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                    >
                      <option value="__none__">Manter iluminação atual</option>
                      {config.scenes.map((sc) => (
                        <option key={sc.id} value={sc.id}>
                          {sc.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-studio-border-subtle bg-studio-bg p-2.5 text-[11px] leading-relaxed text-studio-muted">
                <Lightbulb className="mr-1.5 inline h-3.5 w-3.5 text-blue-400" />
                Prioridade automática: <strong className="text-studio-body">Item do Culto</strong> →{' '}
                <strong className="text-studio-body">Música</strong> →{' '}
                <strong className="text-studio-body">Regra do Momento</strong>. Avançar slides dentro do mesmo item não altera ajustes manuais.
              </div>
            </div>

            {/* DMX Address Quick Overview */}
            <div className="rounded-xl border border-studio-border bg-studio-panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-studio-text">
                  Patch DMX (Universo {config.universe || 1})
                </span>
                <button
                  type="button"
                  onClick={() => setShowDmxMonitor((v) => !v)}
                  className="text-[11px] font-medium text-blue-400 hover:underline"
                >
                  {showDmxMonitor
                    ? 'Ocultar Canais'
                    : `Ver CH 01–${String(runtime.universePreview.length).padStart(2, '0')}`}
                </button>
              </div>

              <div className="space-y-2.5">
                {config.zones.map((zone) => (
                  <div
                    key={zone.id}
                    className="rounded-lg border border-studio-border-subtle bg-studio-bg p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-studio-text truncate">{zone.name}</span>
                      <span className="font-mono text-[10px] text-blue-700 dark:text-blue-300">
                        {channelRangeLabel(zone)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {showDmxMonitor && (
                <div className="border-t border-studio-border-subtle pt-3">
                  <div className="mb-1.5 text-[10px] font-medium text-studio-muted">
                    Saída ao vivo (CH 01–{String(runtime.universePreview.length).padStart(2, '0')})
                  </div>
                  <div className="grid max-h-56 grid-cols-8 gap-1 overflow-y-auto pr-0.5">
                    {runtime.universePreview.map((val, idx) => (
                      <div
                        key={idx}
                        className="rounded border border-studio-border-subtle bg-studio-bg py-1 text-center font-mono tabular-nums"
                      >
                        <div className="text-[8px] text-studio-subtle">{idx + 1}</div>
                        <div
                          className={`text-[10px] font-semibold ${
                            val > 0 ? 'text-blue-700 dark:text-blue-300' : 'text-studio-subtle'
                          }`}
                        >
                          {val}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Sub-Tab 2: Calibração & Teste de Branco */}
      {activeSubTab === 'calibration' && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-studio-text">Calibração Geral RGB &amp; Teste de Branco</h2>
              <p className="text-xs text-studio-muted">
                Resolva problemas de desbalanceamento de cor dos PAR LEDs ajustando o ganho global de Vermelho, Verde, Azul e Branco, ou execute o Teste de Branco instantâneo.
              </p>
            </div>
            <button
              type="button"
              onClick={handleWhiteTest}
              className="flex h-9 items-center gap-2 rounded-lg bg-white px-4 text-xs font-bold text-black transition-colors hover:bg-slate-200 shadow-lg"
            >
              <Lightbulb className="h-4 w-4 text-amber-600" />
              Executar Teste de Branco (100%)
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                { key: 'r' as const, label: 'Ganho Vermelho (R)', color: '#EF4444' },
                { key: 'g' as const, label: 'Ganho Verde (G)', color: '#10B981' },
                { key: 'b' as const, label: 'Ganho Azul (B)', color: '#3B82F6' },
                { key: 'w' as const, label: 'Ganho Branco (W)', color: '#FDE68A' },
              ] as const
            ).map((item) => {
              const val = calibration[item.key];
              const pct = Math.round((val / 255) * 100);
              return (
                <div
                  key={item.key}
                  className="rounded-xl border border-studio-border bg-studio-panel p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-xs font-semibold text-studio-text">
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: item.color }} />
                      {item.label}
                    </span>
                    <span className="font-mono text-sm font-bold text-studio-text tabular-nums">
                      {pct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={255}
                    value={val}
                    onChange={(e) => handleCalibrationChange(item.key, Number(e.target.value))}
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-[11px] text-studio-subtle">
                    <span>0 (Off)</span>
                    <span>DMX {val}</span>
                    <span>255 (100%)</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 text-xs text-blue-800 dark:text-blue-200 leading-relaxed">
            <span className="font-semibold text-studio-text">Como calibrar:</span> Se o branco puro estiver puxando para o azul ou verde no palco, reduza levemente o canal correspondente aqui. Todos os faders e cenas ao vivo serão calibrados automaticamente por este ganho.
          </div>

          {config.groupCalibrations && Object.keys(config.groupCalibrations).length > 0 && (
            <div className="space-y-3 border-t border-studio-border pt-5">
              <div>
                <h3 className="text-sm font-semibold text-studio-text">Calibração por Grupo (importada do palco)</h3>
                <p className="text-xs text-studio-muted">
                  Estes ganhos são multiplicados em cima da calibração geral apenas nos refletores do grupo correspondente.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {Object.entries(config.groupCalibrations).map(([groupKey, groupCal]) => {
                  const updateGroupChannel = (channel: 'r' | 'g' | 'b' | 'w', pctValue: number) => {
                    const mult = Math.max(0, Math.min(1, Number((pctValue / 100).toFixed(2))));
                    onUpdateConfig((prev) => ({
                      ...prev,
                      groupCalibrations: {
                        ...(prev.groupCalibrations ?? {}),
                        [groupKey]: {
                          ...(prev.groupCalibrations?.[groupKey] ?? { r: 1, g: 1, b: 1, w: 1 }),
                          [channel]: mult,
                        },
                      },
                    }));
                  };
                  return (
                    <div
                      key={groupKey}
                      className="rounded-xl border border-studio-border bg-studio-panel p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-studio-text">
                          {groupCal.label || groupKey}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateConfig((prev) => ({
                              ...prev,
                              groupCalibrations: {
                                ...(prev.groupCalibrations ?? {}),
                                [groupKey]: {
                                  ...(prev.groupCalibrations?.[groupKey] ?? { r: 1, g: 1, b: 1, w: 1 }),
                                  r: 1,
                                  g: 1,
                                  b: 1,
                                  w: 1,
                                },
                              },
                            }))
                          }
                          className="text-[11px] font-medium text-blue-500 hover:underline"
                        >
                          Restaurar 100%
                        </button>
                      </div>
                      {(
                        [
                          { key: 'r' as const, label: 'R', color: '#EF4444' },
                          { key: 'g' as const, label: 'G', color: '#10B981' },
                          { key: 'b' as const, label: 'B', color: '#3B82F6' },
                          { key: 'w' as const, label: 'W', color: '#FDE68A' },
                        ] as const
                      ).map((ch) => {
                        const pct = Math.round(((groupCal[ch.key] ?? 1) as number) * 100);
                        return (
                          <div key={ch.key} className="flex items-center gap-3">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: ch.color }}
                            />
                            <span className="w-4 text-[11px] font-semibold text-studio-body">
                              {ch.label}
                            </span>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={pct}
                              onChange={(e) => updateGroupChannel(ch.key, Number(e.target.value))}
                              className="min-w-0 flex-1 accent-blue-500 cursor-pointer"
                            />
                            <span className="w-10 text-right font-mono text-[11px] font-semibold text-studio-text tabular-nums">
                              {pct}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-Tab 3: Fixtures & PAR LEDs (Mapeamento) */}
      {activeSubTab === 'fixtures' && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-studio-text">Mapeamento de Fixtures &amp; PAR LEDs</h2>
              <p className="text-xs text-studio-muted">
                Adicione projetores PAR LED, barras de LED ou moving heads, defina o canal DMX inicial e o perfil de canais.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpdateConfig((prev) => {
                    const fresh = createDefaultDmxConfig();
                    return {
                      ...fresh,
                      syncWithBlackout: prev.syncWithBlackout,
                      midiEnabled: prev.midiEnabled,
                      midiMappings: prev.midiMappings,
                    };
                  });
                  setSelectedScope('all');
                }}
                title="Aplicar o palco padrão de 14 refletores (Altar + Laterais + Fundo) com interface Sour Light SL3000"
                className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-500/40 bg-blue-600/15 px-3 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-600/25 dark:text-blue-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restaurar Palco Padrão (SL3000)
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('export')}
                className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-600/15 px-3 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-600/25 dark:text-emerald-300"
              >
                <Upload className="h-3.5 w-3.5" />
                Importar Palco (LuzDMX / JSON)
              </button>
            </div>
          </div>

          {/* Add Fixture Form */}
          <form
            onSubmit={handleAddFixture}
            className="grid grid-cols-1 gap-3 rounded-xl border border-studio-border bg-studio-panel p-4 sm:grid-cols-4"
          >
            <div>
              <label className="mb-1 block text-xs font-medium text-studio-body">Nome da Fixture</label>
              <input
                type="text"
                value={newFixtureName}
                onChange={(e) => setNewFixtureName(e.target.value)}
                placeholder="ex: PAR LED Lateral Direita"
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-studio-body">Canal DMX Inicial (1–512)</label>
              <input
                type="number"
                min={1}
                max={513 - DMX_PROFILE_CHANNEL_COUNT[newFixtureProfile]}
                value={newFixtureAddress}
                onChange={(e) => setNewFixtureAddress(Number(e.target.value) || 1)}
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-xs text-studio-text tabular-nums focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-studio-body">Perfil DMX</label>
              <select
                value={newFixtureProfile}
                onChange={(e) => setNewFixtureProfile(e.target.value as DmxFixtureProfile)}
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
              >
                {(Object.keys(DMX_PROFILE_LABELS) as DmxFixtureProfile[]).map((prof) => (
                  <option key={prof} value={prof}>
                    {DMX_PROFILE_LABELS[prof]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <Plus className="h-4 w-4" />
                Adicionar Fixture
              </button>
            </div>
          </form>

          {/* Fixture List */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {config.zones.map((zone) => (
              <div
                key={zone.id}
                className="rounded-xl border border-studio-border bg-studio-panel p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={zone.name}
                    onChange={(e) => handleUpdateZone(zone.id, { name: e.target.value })}
                    className="h-8 min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 text-sm font-semibold text-studio-text hover:border-studio-border focus:border-blue-500 focus:bg-studio-bg focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteFixture(zone.id)}
                    title="Excluir fixture"
                    className="flex h-7 w-7 items-center justify-center rounded border border-studio-border bg-studio-bg text-studio-muted hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="mb-0.5 block text-[10px] text-studio-subtle">Endereço DMX</span>
                    <input
                      type="number"
                      min={1}
                      max={513 - DMX_PROFILE_CHANNEL_COUNT[zone.profile]}
                      value={zone.startAddress}
                      onChange={(e) =>
                        handleUpdateZone(zone.id, {
                          startAddress: Math.max(
                            1,
                            Math.min(
                              513 - DMX_PROFILE_CHANNEL_COUNT[zone.profile],
                              Number(e.target.value) || 1
                            )
                          ),
                        })
                      }
                      className="h-8 w-full rounded border border-studio-border bg-studio-bg px-2 font-mono text-xs text-studio-text tabular-nums focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <span className="mb-0.5 block text-[10px] text-studio-subtle">Canais</span>
                    <select
                      value={zone.profile}
                      onChange={(e) =>
                        handleUpdateZone(zone.id, {
                          profile: e.target.value as DmxFixtureProfile,
                        })
                      }
                      className="h-8 w-full rounded border border-studio-border bg-studio-bg px-1.5 text-xs text-studio-body focus:border-blue-500 focus:outline-none"
                    >
                      {(Object.keys(DMX_PROFILE_LABELS) as DmxFixtureProfile[]).map((prof) => (
                        <option key={prof} value={prof}>
                          {DMX_PROFILE_LABELS[prof]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-studio-border-subtle pt-2">
                  <span className="font-mono text-xs text-blue-700 dark:text-blue-300">{channelRangeLabel(zone)}</span>
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs text-studio-muted">
                    <input
                      type="checkbox"
                      checked={zone.enabled}
                      onChange={(e) => handleUpdateZone(zone.id, { enabled: e.target.checked })}
                      className="h-3.5 w-3.5 accent-blue-600"
                    />
                    Ativa no Universo
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sub-Tab 4: Movimentos & Efeitos Automáticos (Visual & Intuitivo) */}
      {activeSubTab === 'chases' && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-studio-text">Movimentos &amp; Efeitos Automáticos</h2>
            <p className="text-xs text-studio-muted">
              Escolha um efeito pronto (Onda, Pulsar, Arco-íris ou Varredura), defina as cores, o setor e a velocidade.
            </p>
          </div>

          <DmxMotionCreator
            chases={config.chases}
            activeChaseId={config.activeChaseId}
            groupNames={stageGroups.map((g) => g.name)}
            customPads={config.customColorPads}
            chaseTransitionSeconds={
              config.chaseTransitionSeconds ?? DEFAULT_CHASE_TRANSITION_SECONDS
            }
            onChangeTransitionSeconds={(sec) =>
              onUpdateConfig((prev) => ({
                ...prev,
                chaseTransitionSeconds: clampTransitionSeconds(sec),
              }))
            }
            chasePaused={Boolean(config.chasePaused)}
            onTogglePauseChase={handleToggleChasePause}
            onToggleChase={handleToggleChase}
            onSaveChase={handleSaveChase}
            onDeleteChase={handleDeleteChase}
          />
        </div>
      )}

      {/* Sub-Tab 5: Controle MIDI & MIDI Learn */}
      {activeSubTab === 'midi' && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-studio-text">Controle MIDI, Controladores Bluetooth &amp; MIDI Learn</h2>
              <p className="text-xs text-studio-muted">
                Procure controladores Bluetooth MIDI direto pelo programa (com reconexão automática no último usado) ou conecte interfaces USB MIDI.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {midiRuntime.bleSupported && (
                <button
                  type="button"
                  onClick={() => {
                    if (midiRuntime.bleScanning) {
                      void onCancelBluetoothScan?.();
                    } else {
                      void onScanBluetoothMidi?.();
                    }
                  }}
                  disabled={midiRuntime.bleConnecting}
                  className={`flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold text-white transition-colors ${
                    midiRuntime.bleScanning
                      ? 'bg-amber-600 hover:bg-amber-500'
                      : 'bg-indigo-600 hover:bg-indigo-500'
                  } disabled:opacity-50`}
                >
                  {midiRuntime.bleScanning ? (
                    <BluetoothSearching className="h-4 w-4 animate-pulse" />
                  ) : midiRuntime.bleConnecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Bluetooth className="h-4 w-4" />
                  )}
                  {midiRuntime.bleScanning
                    ? 'Cancelar Busca Bluetooth'
                    : midiRuntime.bleConnecting
                      ? 'Conectando...'
                      : 'Procurar Bluetooth MIDI'}
                </button>
              )}
              <button
                type="button"
                onClick={() => void onInitMidi()}
                className="flex h-9 items-center gap-2 rounded-lg border border-studio-border bg-studio-surface px-3.5 text-xs font-semibold text-studio-text hover:bg-studio-elevated"
              >
                <Radio className="h-4 w-4 text-blue-400" />
                {midiRuntime.permissionGranted ? 'Atualizar MIDI (USB / Sistema)' : 'Ativar MIDI (USB / Sistema)'}
              </button>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-studio-border bg-studio-panel px-3.5 py-2 text-xs font-medium text-studio-text">
                <input
                  type="checkbox"
                  checked={config.midiEnabled}
                  onChange={(e) => onToggleMidiEnabled(e.target.checked)}
                  className="h-4 w-4 rounded accent-blue-600"
                />
                Ativar Escuta MIDI Global
              </label>
            </div>
          </div>

          {midiRuntime.blockedByPolicy && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/50 bg-amber-500/12 px-4 py-3 text-xs text-amber-900 dark:text-amber-100">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <div className="space-y-0.5">
                  <div className="font-semibold">Navegador bloqueou MIDI / Bluetooth dentro desta janela incorporada</div>
                  <p className="text-[11px] opacity-90">
                    Por segurança de iframe do navegador, Web MIDI e Bluetooth não abrem aqui dentro. Abra em uma aba separada ou use o aplicativo Lumina Windows.
                  </p>
                </div>
              </div>
              {typeof window !== 'undefined' && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-500"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Abrir em Nova Aba
                </a>
              )}
            </div>
          )}

          {(midiRuntime.bleError || (!midiRuntime.blockedByPolicy && midiRuntime.lastError)) && (
            <div className="space-y-2">
              {midiRuntime.bleError && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                  <Bluetooth className="h-4 w-4 shrink-0 text-amber-500" />
                  <span>{midiRuntime.bleError}</span>
                </div>
              )}
              {!midiRuntime.blockedByPolicy && midiRuntime.lastError && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                  <span>{midiRuntime.lastError}</span>
                </div>
              )}
            </div>
          )}

          {/* In-App Live Bluetooth Scanner (Desktop & Browser status) */}
          {midiRuntime.bleScanning && (
            <div className="rounded-xl border border-indigo-500/60 bg-indigo-500/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-studio-text">
                  <BluetoothSearching className="h-4 w-4 text-indigo-400 animate-pulse" />
                  <span>Buscando dispositivos Bluetooth próximos...</span>
                </div>
                <button
                  type="button"
                  onClick={() => void onCancelBluetoothScan?.()}
                  className="h-7 rounded-md border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-text hover:bg-studio-elevated"
                >
                  Cancelar
                </button>
              </div>
              {midiRuntime.bleInAppPickerSupported ? (
                midiRuntime.bleScannedDevices.length === 0 ? (
                  <p className="text-xs text-studio-muted">
                    Ligue sua pedaleira ou controlador Bluetooth MIDI agora. Os aparelhos encontrados aparecerão aqui automaticamente...
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {midiRuntime.bleScannedDevices.map((bleDev) => {
                      const isLast =
                        midiRuntime.lastBleDevice &&
                        (bleDev.deviceId === midiRuntime.lastBleDevice.id ||
                          bleDev.deviceName.toLowerCase() === midiRuntime.lastBleDevice.name.toLowerCase());
                      return (
                        <div
                          key={bleDev.deviceId}
                          className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs ${
                            isLast
                              ? 'border-indigo-500/70 bg-studio-panel'
                              : 'border-studio-border bg-studio-bg'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-semibold text-studio-text">
                              <span className="truncate">{bleDev.deviceName}</span>
                              {isLast && (
                                <span className="shrink-0 rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-medium text-indigo-300">
                                  Último usado
                                </span>
                              )}
                            </div>
                            <div className="truncate font-mono text-[10px] text-studio-muted">
                              {bleDev.deviceId}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void onSelectBluetoothDevice?.(bleDev.deviceId)}
                            className="h-7 shrink-0 rounded-md bg-indigo-600 px-3 text-[11px] font-semibold text-white hover:bg-indigo-500"
                          >
                            Conectar
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                <p className="text-xs text-studio-muted">
                  Selecione o seu controlador Bluetooth na janela exibida pelo navegador.
                </p>
              )}
            </div>
          )}

          {/* Last Used Bluetooth Device & Auto-Reconnect Bar */}
          {midiRuntime.bleSupported && (
            <div className="rounded-xl border border-studio-border bg-studio-panel p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  {midiRuntime.bleConnectedDevice ? (
                    <BluetoothConnected className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Bluetooth className="h-4 w-4 shrink-0 text-indigo-400" />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-studio-text">
                      <span>
                        {midiRuntime.bleConnectedDevice
                          ? `Bluetooth conectado: ${midiRuntime.bleConnectedDevice.name}`
                          : midiRuntime.lastBleDevice
                            ? `Último Bluetooth: ${midiRuntime.lastBleDevice.name}`
                            : 'Nenhum dispositivo Bluetooth salvo ainda'}
                      </span>
                      {midiRuntime.bleConnectedDevice && (
                        <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-600 dark:text-emerald-300">
                          Ativo
                        </span>
                      )}
                      {!midiRuntime.bleConnectedDevice && midiRuntime.bleReconnecting && (
                        <span className="rounded bg-indigo-500/15 px-2 py-0.5 font-mono text-[10px] text-indigo-300">
                          Reconectando...
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-studio-muted">
                      {midiRuntime.bleConnectedDevice
                        ? 'Recebendo comandos MIDI sem fio diretamente no Lumina.'
                        : midiRuntime.lastBleDevice
                          ? 'Quando ligar este aparelho, o Lumina tenta reconectar automaticamente.'
                          : 'Clique em “Procurar Bluetooth MIDI” acima para encontrar sua pedaleira ou teclado.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {midiRuntime.bleConnectedDevice ? (
                    <button
                      type="button"
                      onClick={() => onDisconnectBluetoothMidi?.()}
                      className="h-7 rounded-md border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-text hover:bg-studio-elevated"
                    >
                      Desconectar
                    </button>
                  ) : (
                    midiRuntime.lastBleDevice && (
                      <button
                        type="button"
                        disabled={midiRuntime.bleReconnecting || midiRuntime.bleConnecting}
                        onClick={() => void onReconnectBluetoothMidi?.()}
                        className="flex h-7 items-center gap-1.5 rounded-md bg-indigo-600 px-2.5 text-[11px] font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reconectar
                      </button>
                    )
                  )}
                  {midiRuntime.lastBleDevice && (
                    <button
                      type="button"
                      onClick={() => onForgetBluetoothMidi?.()}
                      title="Esquecer dispositivo Bluetooth salvo"
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-studio-border bg-studio-surface text-studio-muted hover:border-rose-500/40 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-studio-body">
                <input
                  type="checkbox"
                  checked={midiRuntime.autoConnectLastBle}
                  onChange={(e) => onToggleBluetoothAutoConnect?.(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-indigo-600"
                />
                Conectar automaticamente no último dispositivo Bluetooth usado ao abrir o Lumina
              </label>
            </div>
          )}

          {/* Connected Devices & Live Message Monitor */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-studio-border bg-studio-panel p-5 space-y-3">
              <h3 className="text-xs font-semibold text-studio-text uppercase tracking-wider">Dispositivos Conectados (Bluetooth / USB)</h3>
              {midiRuntime.devices.length === 0 ? (
                <div className="rounded-lg border border-dashed border-studio-border bg-studio-bg p-6 text-center text-xs text-studio-subtle">
                  Nenhum controlador conectado no momento. Clique em “Procurar Bluetooth MIDI” para buscar seu controle sem fio aqui dentro do programa ou conecte um cabo USB MIDI.
                </div>
              ) : (
                <div className="space-y-2">
                  {midiRuntime.devices.map((dev) => (
                    <div key={dev.id} className="flex items-center justify-between rounded-lg border border-studio-border bg-studio-bg p-3 text-xs">
                      <div className="flex min-w-0 items-center gap-2.5">
                        {dev.transport === 'bluetooth' ? (
                          <BluetoothConnected className="h-4 w-4 shrink-0 text-indigo-400" />
                        ) : (
                          <Cable className="h-4 w-4 shrink-0 text-blue-400" />
                        )}
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-studio-text">{dev.name}</div>
                          <div className="text-[10px] text-studio-muted">{dev.manufacturer || 'MIDI Input'} · {dev.state}</div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded bg-emerald-500/15 px-2 py-1 font-mono text-[10px] text-emerald-700 dark:text-emerald-300">Conectado</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-studio-border bg-studio-panel p-5 space-y-3">
              <h3 className="text-xs font-semibold text-studio-text uppercase tracking-wider">Monitor de Mensagens MIDI ao Vivo</h3>
              <div className="rounded-lg border border-studio-border bg-studio-bg p-4 font-mono text-xs text-blue-700 dark:text-blue-300">
                {midiRuntime.lastMessage ? (
                  <div>Última mensagem recebida: <strong className="text-studio-text">{midiRuntime.lastMessage}</strong></div>
                ) : (
                  <div className="text-studio-subtle">Aguardando sinal MIDI (pressione uma tecla ou pedal)...</div>
                )}
                {midiRuntime.learningKey && (
                  <div className="mt-2 text-amber-400 font-semibold animate-pulse">
                    [MODO MIDI LEARN ATIVO] Pressione o botão ou controle desejado no seu dispositivo MIDI...
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* MIDI Learn Mapping Table */}
          <div className="rounded-xl border border-studio-border bg-studio-panel p-5 space-y-4">
            <h3 className="text-sm font-semibold text-studio-text">Mapeamento de Funções (MIDI Learn)</h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {ALL_LEARNABLE_ACTIONS.map((act) => {
                const mapping = midiMappings[act.id];
                const isLearning = midiRuntime.learningKey === act.id;
                return (
                  <div
                    key={act.id}
                    className={`flex items-center justify-between gap-3 rounded-lg border p-3.5 transition-colors ${
                      isLearning
                        ? 'border-amber-500 bg-amber-500/15 text-white'
                        : 'border-studio-border bg-studio-bg text-studio-body'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-studio-text">{act.label}</div>
                      <div className="mt-0.5 font-mono text-[10px] text-studio-muted">
                        {mapping ? `${mapping.type.toUpperCase()} #${mapping.number}` : 'Não mapeado'}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {mapping && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateConfig((prev) => {
                              const next = { ...(prev.midiMappings ?? {}) };
                              delete next[act.id];
                              return { ...prev, midiMappings: next };
                            });
                          }}
                          title="Remover mapeamento"
                          className="h-7 px-2 text-[10px] text-rose-400 hover:underline"
                        >
                          Limpar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (isLearning) {
                            onCancelLearn();
                          } else {
                            onStartLearn(act.id);
                          }
                        }}
                        className={`h-7 rounded px-3 text-xs font-semibold transition-colors ${
                          isLearning
                            ? 'bg-amber-600 text-white animate-pulse'
                            : 'border border-studio-border bg-studio-surface text-studio-text hover:bg-studio-elevated'
                        }`}
                      >
                        {isLearning ? 'Gravando...' : 'MIDI Learn'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 6: Exportar / Importar para IA (.md / PDF) */}
      {activeSubTab === 'export' && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-studio-text">Exportação e Importação para IA &amp; PDF</h2>
              <p className="text-xs text-studio-muted">
                Exporte seu palco DMX completo em formato Markdown otimizado para IAs (ChatGPT, Claude, Gemini) ou gere um relatório técnico em PDF.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <Download className="h-4 w-4" />
                Baixar Markdown (.md) para IA
              </button>
              <button
                type="button"
                onClick={() => printDmxPdfReport(config)}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-4 text-xs font-semibold text-studio-body hover:bg-studio-elevated hover:text-studio-text"
              >
                <Printer className="h-4 w-4 text-blue-400" />
                Imprimir / Salvar PDF Técnico
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Markdown Preview Box */}
            <div className="rounded-xl border border-studio-border bg-studio-panel p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-studio-text">
                  <FileText className="h-4 w-4 text-blue-400" />
                  Visualização do Markdown Atual
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard
                      ?.writeText(markdownPreview)
                      .then(() => {
                        setCopiedMarkdown(true);
                        if (copyTimerRef.current !== null) {
                          window.clearTimeout(copyTimerRef.current);
                        }
                        copyTimerRef.current = window.setTimeout(() => {
                          copyTimerRef.current = null;
                          setCopiedMarkdown(false);
                        }, 2000);
                      })
                      .catch(() => {});
                  }}
                  className="text-xs font-medium text-blue-400 hover:underline"
                >
                  {copiedMarkdown ? 'Copiado!' : 'Copiar Texto'}
                </button>
              </div>
              <textarea
                readOnly
                value={markdownPreview}
                className="h-64 w-full rounded-lg border border-studio-border bg-studio-bg p-3 font-mono text-[11px] text-studio-body focus:outline-none resize-none"
              />
            </div>

            {/* Import Box */}
            <div className="rounded-xl border border-studio-border bg-studio-panel p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-studio-text">
                  <Upload className="h-4 w-4 text-emerald-400" />
                  Importar Palco DMX (LuzDMX JSON / Markdown)
                </span>
                <button
                  type="button"
                  onClick={() => importFileRef.current?.click()}
                  className="text-xs font-medium text-emerald-400 hover:underline"
                >
                  Carregar Arquivo
                </button>
                <input
                  ref={importFileRef}
                  type="file"
                  accept=".md,.json,.txt"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const text = await file.text();
                      setImportText(text);
                      e.target.value = '';
                    }
                  }}
                />
              </div>

              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Cole aqui o JSON do LuzDMX (luzdmx_stage_v1) ou o Markdown do palco DMX..."
                className="h-40 w-full rounded-lg border border-studio-border bg-studio-bg p-3 font-mono text-[11px] text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none resize-none"
              />

              {importStatus && (
                <p className={`text-xs ${importStatus.startsWith('Erro') ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {importStatus}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleImportConfig}
                  className="flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <Check className="h-3.5 w-3.5" />
                  Aplicar Configuração Importada
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
