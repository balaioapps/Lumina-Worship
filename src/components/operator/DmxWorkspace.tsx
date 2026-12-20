import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cable,
  Check,
  Download,
  EyeOff,
  FileText,
  Lightbulb,
  Link2,
  Plus,
  Printer,
  Radio,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  Unplug,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  DMX_PROFILE_CHANNEL_COUNT,
  DMX_PROFILE_LABELS,
} from '../../data/defaultDmx';
import {
  exportDmxMarkdown,
  parseDmxMarkdownOrJson,
  printDmxPdfReport,
} from '../../lib/dmxExporter';
import type { MidiEngineRuntimeState } from '../../lib/midiEngine';
import {
  isWebSerialSupported,
  resolveZoneCalibration,
  type DmxDriverRuntimeState,
} from '../../lib/dmxUsbDriver';
import type {
  DmxChase,
  DmxDriverMode,
  DmxFixtureProfile,
  DmxLightingConfig,
  DmxRgbwValues,
  DmxScene,
  DmxZone,
} from '../../types/worship';

interface DmxWorkspaceProps {
  config: DmxLightingConfig;
  runtime: DmxDriverRuntimeState;
  midiRuntime: MidiEngineRuntimeState;
  onUpdateConfig: (updater: (prev: DmxLightingConfig) => DmxLightingConfig) => void;
  onTriggerScene: (sceneId: string) => void;
  onToggleBlackout: () => void;
  onConnectUsb: (mode: Exclude<DmxDriverMode, 'simulation'>) => Promise<void>;
  onDisconnectUsb: () => Promise<void>;
  onInitMidi: () => Promise<void>;
  onToggleMidiEnabled: (enabled: boolean) => void;
  onStartLearn: (actionKey: string) => void;
  onCancelLearn: () => void;
}

const FADE_OPTIONS = [0, 0.8, 1.5, 2.5, 4.0];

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

export function DmxWorkspace({
  config,
  runtime,
  midiRuntime,
  onUpdateConfig,
  onTriggerScene,
  onToggleBlackout,
  onConnectUsb,
  onDisconnectUsb,
  onInitMidi,
  onToggleMidiEnabled,
  onStartLearn,
  onCancelLearn,
}: DmxWorkspaceProps) {
  const [activeSubTab, setActiveSubTab] = useState<'live' | 'calibration' | 'fixtures' | 'chases' | 'midi' | 'export'>('live');
  const [selectedScope, setSelectedScope] = useState<'all' | string>('all');
  const [creatingScene, setCreatingScene] = useState(false);
  const [newSceneName, setNewSceneName] = useState('');
  const [newSceneAccent, setNewSceneAccent] = useState('#2563EB');
  const [showDmxMonitor, setShowDmxMonitor] = useState(false);

  // New Fixture Form State
  const [newFixtureName, setNewFixtureName] = useState('');
  const [newFixtureAddress, setNewFixtureAddress] = useState(1);
  const [newFixtureProfile, setNewFixtureProfile] = useState<DmxFixtureProfile>('dimmer-rgbw-5ch');

  // New Chase Form State
  const [newChaseName, setNewChaseName] = useState('');
  const [newChaseBpm, setNewChaseBpm] = useState(120);
  const [newChaseEffect, setNewChaseEffect] = useState<DmxChase['effect']>('rainbow');

  // Import text area state
  const [importText, setImportText] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const webSerialAvailable = isWebSerialSupported();
  const isHardwareConnected = runtime.connectionStatus === 'connected';
  const isConnecting = runtime.connectionStatus === 'connecting';

  const calibration = config.rgbCalibration ?? { r: 255, g: 255, b: 255, w: 255 };

  const effectiveTargetZones = useMemo(() => {
    if (selectedScope !== 'all') {
      return config.zones.filter((z) => z.id === selectedScope);
    }
    return config.zones;
  }, [config.zones, selectedScope]);

  const displayedValues: DmxRgbwValues = useMemo(() => {
    const scopeZones =
      selectedScope === 'all'
        ? config.zones.filter((z) => z.enabled)
        : config.zones.filter((z) => z.id === selectedScope);
    const first = scopeZones[0] ?? config.zones[0];
    if (!first) return { dimmer: 255, r: 255, g: 200, b: 120, w: 180 };
    return config.liveValues[first.id] ?? { dimmer: 200, r: 255, g: 200, b: 120, w: 150 };
  }, [config.zones, config.liveValues, selectedScope]);

  const handleFaderChange = (channel: keyof DmxRgbwValues, value: number) => {
    const clamped = Math.max(0, Math.min(255, Math.round(value)));
    onUpdateConfig((prev) => {
      const nextLive = { ...prev.liveValues };
      const targets =
        selectedScope === 'all'
          ? prev.zones.filter((z) => z.enabled).map((z) => z.id)
          : [selectedScope];

      for (const zoneId of targets) {
        const cur = nextLive[zoneId] ?? { dimmer: 255, r: 0, g: 0, b: 0, w: 0 };
        nextLive[zoneId] = { ...cur, [channel]: clamped };
      }
      return {
        ...prev,
        activeSceneId: null,
        liveValues: nextLive,
      };
    });
  };

  const handleApplyColorChip = (chip: Omit<DmxRgbwValues, 'dimmer'>) => {
    onUpdateConfig((prev) => {
      const nextLive = { ...prev.liveValues };
      const targets =
        selectedScope === 'all'
          ? prev.zones.filter((z) => z.enabled).map((z) => z.id)
          : [selectedScope];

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
        liveValues: nextLive,
      };
    });
  };

  const handleCreateScene = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSceneName.trim();
    if (!clean) return;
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
      accentHex: newSceneAccent,
      fadeSeconds: config.fadeSeconds,
      masterDimmer: config.masterDimmer,
      zones: snapshotZones,
      builtin: false,
    };
    onUpdateConfig((prev) => ({
      ...prev,
      activeSceneId: id,
      scenes: [...prev.scenes, created],
    }));
    setNewSceneName('');
    setCreatingScene(false);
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

  const handleAddChase = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newChaseName.trim();
    if (!name) return;
    const id = `chase-${Date.now().toString(36)}`;
    const newChase: DmxChase = {
      id,
      name,
      speedBpm: newChaseBpm,
      effect: newChaseEffect,
      active: false,
    };
    onUpdateConfig((prev) => ({
      ...prev,
      chases: [...prev.chases, newChase],
    }));
    setNewChaseName('');
  };

  const handleToggleChase = (chaseId: string) => {
    onUpdateConfig((prev) => ({
      ...prev,
      activeChaseId: prev.activeChaseId === chaseId ? null : chaseId,
      chases: prev.chases.map((c) => ({
        ...c,
        active: c.id === chaseId ? prev.activeChaseId !== chaseId : false,
      })),
    }));
  };

  const handleDeleteChase = (chaseId: string) => {
    onUpdateConfig((prev) => ({
      ...prev,
      activeChaseId: prev.activeChaseId === chaseId ? null : prev.activeChaseId,
      chases: prev.chases.filter((c) => c.id !== chaseId),
    }));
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
              className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                config.driverMode === 'open-dmx-ftdi'
                  ? 'bg-studio-elevated text-studio-text'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              Open DMX / FTDI RS-485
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

        {/* Crossfade & Master Lighting Blackout */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-studio-muted">
            <span>Fade</span>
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
                  {sec.toFixed(1).replace('.0', '')}s
                </button>
              ))}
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

      {/* Live Visual Stage Fixture Monitor */}
      <div className="border-b border-studio-border bg-studio-rail px-6 py-3">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {config.zones.map((zone) => {
            const rendered = runtime.renderedZones[zone.id];
            const live = rendered ??
              config.liveValues[zone.id] ?? { dimmer: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
            // runtime.renderedZones already has global + group + per-zone calibration applied;
            // only apply resolveZoneCalibration when falling back to raw config.liveValues.
            const visualCal = rendered
              ? undefined
              : resolveZoneCalibration(zone, calibration, config.groupCalibrations);
            const visual = formatZoneVisualRgb(live, config.blackout || !zone.enabled, visualCal);
            const selected = selectedScope === zone.id;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => setSelectedScope(selected ? 'all' : zone.id)}
                className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                  selected
                    ? 'border-blue-500 bg-studio-elevated'
                    : 'border-studio-border-subtle bg-studio-rail hover:border-studio-border'
                } ${!zone.enabled ? 'opacity-45' : ''}`}
              >
                <div
                  className="h-9 w-9 shrink-0 rounded-lg border border-white/15 transition-colors"
                  style={{
                    backgroundColor: visual.cssColor,
                    boxShadow:
                      visual.pct > 8 ? `0 0 18px ${visual.cssColor}` : 'inset 0 0 8px rgba(0,0,0,0.6)',
                  }}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-studio-text">{zone.name}</span>
                    <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                      {visual.pct}%
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between font-mono text-[10px] text-studio-subtle tabular-nums">
                    <span>{channelRangeLabel(zone)}</span>
                    <span>{zone.enabled ? `DMX ${Math.round(live.dimmer)}` : 'Inativa'}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-Tab 1: Mesa ao Vivo & Cenas */}
      {activeSubTab === 'live' && (
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto xl:grid-cols-[1fr_340px]">
          {/* Left/Center Console: Quick Scenes + RGBW Faders */}
          <div className="space-y-6 p-6">
            {/* Quick Scenes Section */}
            <section>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-studio-text">
                    <Sparkles className="h-4 w-4 text-blue-400" />
                    Cenas Rápidas do Palco
                  </h2>
                  <p className="text-xs text-studio-muted">
                    Dispare atmosferas prontas com crossfade suave ou salve a regulagem atual dos faders.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCreatingScene((v) => !v)}
                  className="flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-medium text-studio-body transition-colors hover:bg-studio-elevated"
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
                          newSceneAccent === hex ? 'scale-110 border-white' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="flex h-8 items-center gap-1 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Criar
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {config.scenes.map((scene) => {
                  const isActive = config.activeSceneId === scene.id && !config.blackout;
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
                      className={`group relative cursor-pointer overflow-hidden rounded-xl border p-3.5 transition-colors ${
                        isActive
                          ? 'border-blue-500 bg-studio-elevated'
                          : 'border-studio-border bg-studio-panel hover:border-studio-border hover:bg-studio-surface'
                      }`}
                    >
                      <div
                        className="absolute inset-y-0 left-0 w-1"
                        style={{ backgroundColor: scene.accentHex }}
                      />
                      <div className="flex items-start justify-between gap-2 pl-1.5">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-studio-text">
                            {scene.name}
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-studio-muted">
                            {scene.description || 'Cena DMX'}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-studio-muted tabular-nums">
                          {scene.fadeSeconds.toFixed(1)}s
                        </span>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2 pl-1.5">
                        <span
                          className={`text-[11px] font-medium ${
                            isActive ? 'text-blue-400' : 'text-studio-subtle'
                          }`}
                        >
                          {isActive ? 'Cena Ativa' : 'Clique para aplicar'}
                        </span>

                        <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOverwriteScene(scene.id);
                            }}
                            title="Sobrescrever esta cena com os faders atuais"
                            className="flex h-6 items-center gap-1 rounded border border-studio-border bg-studio-bg px-1.5 text-[10px] text-studio-body hover:border-blue-500/60 hover:text-studio-text"
                          >
                            <Save className="h-3 w-3" />
                            Atualizar
                          </button>
                          {!scene.builtin && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteScene(scene.id);
                              }}
                              title="Excluir cena"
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
                        ? `todas as ${effectiveTargetZones.filter((z) => z.enabled).length} zonas ativas`
                        : effectiveTargetZones[0]?.name || 'zona'}
                    </span>
                    .
                  </p>
                </div>

                {/* Zone Scope Switcher */}
                <div className="flex flex-wrap items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-1">
                  <button
                    type="button"
                    onClick={() => setSelectedScope('all')}
                    className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      selectedScope === 'all'
                        ? 'bg-blue-600 text-white'
                        : 'text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    Todas
                  </button>
                  {config.zones.map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setSelectedScope(z.id)}
                      className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        selectedScope === z.id
                          ? 'bg-studio-elevated text-studio-text'
                          : 'text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {z.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* 6 Precision Sliders */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {/* Master Geral */}
                <div className="flex flex-col items-center rounded-xl border border-blue-500/30 bg-studio-bg p-3">
                  <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">Master Palco</span>
                  <span className="mt-1 font-mono text-base font-bold text-studio-text tabular-nums">
                    {Math.round((config.masterDimmer / 255) * 100)}%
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
                    className="my-4 h-36 w-4 cursor-pointer accent-blue-500"
                    style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                  />
                  <span className="font-mono text-[11px] text-studio-subtle tabular-nums">
                    DMX {config.masterDimmer}
                  </span>
                </div>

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
                  ] as const
                ).map((ch) => {
                  const val = displayedValues[ch.key];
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
                    </div>
                  );
                })}
              </div>

              {/* Instant Color Swatches */}
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-studio-border-subtle pt-4">
                <span className="text-[11px] font-medium text-studio-muted">Cores rápidas:</span>
                {(config.customColorPads && config.customColorPads.length > 0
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
                  : COLOR_CHIPS
                ).map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => handleApplyColorChip(chip.values)}
                    className="flex h-7 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-body transition-colors hover:border-studio-muted/50 hover:bg-studio-elevated"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-white/20"
                      style={{ backgroundColor: chip.hex }}
                    />
                    {chip.label}
                  </button>
                ))}
              </div>
            </section>
          </div>

          {/* Right Inspector: Culto Sync + DMX Patch */}
          <aside className="space-y-5 border-t border-studio-border bg-studio-rail p-5 xl:border-l xl:border-t-0">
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

              <div>
                <label className="mb-1.5 block text-[11px] font-medium text-studio-body">
                  Cena ao entrar em Tela de Espera / Logo
                </label>
                <select
                  value={config.logoSceneId ?? '__none__'}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      logoSceneId: e.target.value === '__none__' ? null : e.target.value,
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                >
                  <option value="__none__">Manter iluminação atual</option>
                  {config.scenes.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-lg border border-studio-border-subtle bg-studio-bg p-2.5 text-[11px] leading-relaxed text-studio-muted">
                <Lightbulb className="mr-1.5 inline h-3.5 w-3.5 text-blue-400" />
                Dica: na aba <strong className="text-studio-body">Músicas &amp; Culto</strong>, escolha a{' '}
                <strong className="text-studio-body">Cena DMX da música</strong> para trocar as luzes automaticamente ao projetar o primeiro slide.
              </div>
            </div>

            {/* DMX Address Quick Overview */}
            <div className="rounded-xl border border-studio-border bg-studio-panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-studio-text">Patch DMX (Universo 1)</span>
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
            <button
              type="button"
              onClick={() => setActiveSubTab('export')}
              className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-600/15 px-3 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-600/25 dark:text-emerald-300"
            >
              <Upload className="h-3.5 w-3.5" />
              Importar Palco (LuzDMX / JSON)
            </button>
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

      {/* Sub-Tab 4: Movimentos & Chases (Efeitos Automáticos) */}
      {activeSubTab === 'chases' && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-studio-text">Movimentos &amp; Chases Automáticos</h2>
              <p className="text-xs text-studio-muted">
                Crie efeitos em loop sincronizados por BPM (arco-íris, pulso de cor, ondas e strobe sweep) para animar o palco.
              </p>
            </div>
          </div>

          {/* Add Chase Form */}
          <form
            onSubmit={handleAddChase}
            className="grid grid-cols-1 gap-3 rounded-xl border border-studio-border bg-studio-panel p-4 sm:grid-cols-4"
          >
            <div>
              <label className="mb-1 block text-xs font-medium text-studio-body">Nome do Chase</label>
              <input
                type="text"
                value={newChaseName}
                onChange={(e) => setNewChaseName(e.target.value)}
                placeholder="ex: Rainbow Louvor Rápido"
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-studio-body">Velocidade (BPM)</label>
              <input
                type="number"
                min={40}
                max={220}
                value={newChaseBpm}
                onChange={(e) => setNewChaseBpm(Number(e.target.value) || 120)}
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-xs text-studio-text tabular-nums focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-studio-body">Efeito de Movimento</label>
              <select
                value={newChaseEffect}
                onChange={(e) => setNewChaseEffect(e.target.value as DmxChase['effect'])}
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
              >
                <option value="rainbow">Ciclo Arco-Íris (Rainbow)</option>
                <option value="pulse">Pulso de Intensidade (Pulse)</option>
                <option value="wave">Onda Sequencial (Wave)</option>
                <option value="strobe-sweep">Varredura Strobe</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <Wand2 className="h-4 w-4" />
                Criar Chase
              </button>
            </div>
          </form>

          {/* Chase List */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {config.chases.map((chase) => {
              const active = config.activeChaseId === chase.id;
              return (
                <div
                  key={chase.id}
                  className={`rounded-xl border p-4 space-y-3 transition-colors ${
                    active ? 'border-blue-500 bg-studio-elevated' : 'border-studio-border bg-studio-panel'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-studio-text truncate">{chase.name}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteChase(chase.id)}
                      title="Excluir chase"
                      className="flex h-7 w-7 items-center justify-center rounded border border-studio-border bg-studio-bg text-studio-muted hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-xs text-studio-muted">
                    <span>Efeito: <strong className="text-studio-text uppercase">{chase.effect}</strong></span>
                    <span className="font-mono text-blue-700 dark:text-blue-300">{chase.speedBpm} BPM</span>
                  </div>

                  <div className="flex items-center justify-between border-t border-studio-border-subtle pt-2">
                    <button
                      type="button"
                      onClick={() => handleToggleChase(chase.id)}
                      className={`flex h-8 items-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'border border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated'
                      }`}
                    >
                      {active ? 'Chase Rodando' : 'Disparar Chase'}
                    </button>
                    <span className="font-mono text-[10px] text-studio-subtle">
                      {active ? 'Ativo ~30Hz' : 'Em espera'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Sub-Tab 5: Controle MIDI & MIDI Learn */}
      {activeSubTab === 'midi' && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-studio-text">Controle MIDI, Controladores Bluetooth &amp; MIDI Learn</h2>
              <p className="text-xs text-studio-muted">
                Conecte pedaleiras, teclados ou pads MIDI (USB ou Bluetooth MIDI pareados pelo sistema) e mapeie qualquer função.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void onInitMidi()}
                className="flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <Radio className="h-4 w-4" />
                {midiRuntime.permissionGranted ? 'Reconectar / Atualizar Dispositivos' : 'Ativar Acesso MIDI'}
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

          {/* Connected Devices & Live Message Monitor */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-studio-border bg-studio-panel p-5 space-y-3">
              <h3 className="text-xs font-semibold text-studio-text uppercase tracking-wider">Dispositivos Conectados (USB / Bluetooth)</h3>
              {midiRuntime.devices.length === 0 ? (
                <div className="rounded-lg border border-dashed border-studio-border bg-studio-bg p-6 text-center text-xs text-studio-subtle">
                  Nenhum dispositivo MIDI detectado. Conecte sua controladora USB ou pareie seu teclado/pedal Bluetooth nas configurações do sistema operacional e clique em “Ativar Acesso MIDI”.
                </div>
              ) : (
                <div className="space-y-2">
                  {midiRuntime.devices.map((dev) => (
                    <div key={dev.id} className="flex items-center justify-between rounded-lg border border-studio-border bg-studio-bg p-3 text-xs">
                      <div>
                        <div className="font-semibold text-studio-text">{dev.name}</div>
                        <div className="text-[10px] text-studio-muted">{dev.manufacturer || 'MIDI Input'} · {dev.state}</div>
                      </div>
                      <span className="rounded bg-emerald-500/15 px-2 py-1 font-mono text-[10px] text-emerald-700 dark:text-emerald-300">Conectado</span>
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
                  <div className="text-studio-subtle">Aguardando sinal MIDI (pressione uma tecla ou gire um knob)...</div>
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
                    void navigator.clipboard.writeText(exportDmxMarkdown(config));
                    setCopiedMarkdown(true);
                    window.setTimeout(() => setCopiedMarkdown(false), 2000);
                  }}
                  className="text-xs font-medium text-blue-400 hover:underline"
                >
                  {copiedMarkdown ? 'Copiado!' : 'Copiar Texto'}
                </button>
              </div>
              <textarea
                readOnly
                value={exportDmxMarkdown(config)}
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
