import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import { ArrowUpRight, Instagram, Lightbulb } from 'lucide-react';
import { useInstagramLiveEngine } from '../../hooks/useInstagramLiveEngine';
import { useUiPreferences } from '../../hooks/useUiPreferences';
import type { DmxDriverRuntimeState } from '../../lib/dmxUsbDriver';
import type { EmetTranslationId } from '../../lib/emetDataLoader';
import {
  EMET_OUTLINES_STORAGE_KEY,
  INSTAGRAM_CONFIG_STORAGE_KEY,
  LIVE_STATE_STORAGE_KEY,
  PIX_CONFIG_STORAGE_KEY,
  SYNC_CHANNEL_NAME,
  loadDmxConfig,
  loadEmetOutlines,
  loadInstagramConfig,
  loadLiveState,
  loadPixConfig,
  saveEmetOutlines,
  type SyncMessage,
} from '../../lib/liveSync';
import {
  loadCustomMediaMeta,
  loadPresentationMediaMeta,
  savePresentationMediaFile,
} from '../../lib/mediaStorage';
import {
  createInitialMidiRuntimeState,
  midiEngine,
  type MidiEngineRuntimeState,
} from '../../lib/midiEngine';
import { postModuleSync, subscribeModuleSync } from '../../lib/moduleWindowSync';
import {
  STUDIO_STORAGE_KEY,
  loadStudioCatalog,
  saveStudioCatalog,
} from '../../lib/studioStore';
import type { StudioCatalogState } from '../../types/studio';
import type {
  CustomMediaBg,
  DmxDriverMode,
  DmxLightingConfig,
  EmetOutline,
  InstagramConfig,
  LiveOutputState,
  PixOfferConfig,
  PresentationMediaItem,
} from '../../types/worship';
import { EmetPcApp } from '../emet/EmetPcApp';
import type { CameraFeedStatus } from '../operator/LiveCameraModal';

const StudioWorkspace = lazyWithRetry(() =>
  import('../studio/StudioWorkspace').then((m) => ({ default: m.StudioWorkspace }))
);
const DmxWorkspace = lazyWithRetry(() =>
  import('../operator/DmxWorkspace').then((m) => ({ default: m.DmxWorkspace }))
);
const InstagramLiveWorkspace = lazyWithRetry(() =>
  import('../operator/InstagramLiveWorkspace').then((m) => ({
    default: m.InstagramLiveWorkspace,
  }))
);

function focusMainLuminaWindow(): void {
  void window.luminaDesktop?.focusMainWindow?.();
}

function useSyncedLiveOutputState(): LiveOutputState {
  const [liveState, setLiveState] = useState<LiveOutputState>(() => loadLiveState());

  useEffect(() => {
    let ch: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
        ch.addEventListener('message', (event: MessageEvent<SyncMessage>) => {
          const msg = event.data;
          if (msg && msg.type === 'STATE_UPDATE' && msg.payload) {
            setLiveState(msg.payload);
          }
        });
        ch.postMessage({ type: 'REQUEST_STATE' } as SyncMessage);
      } catch {
        // fallback to storage event
      }
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === LIVE_STATE_STORAGE_KEY) {
        setLiveState(loadLiveState());
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      window.removeEventListener('storage', onStorage);
      try {
        ch?.close();
      } catch {
        // ignore
      }
    };
  }, []);

  return liveState;
}

/**
 * 1. Independent Native Window: Estúdio de Artes (?mode=studio)
 */
export function StudioModuleWindow() {
  useUiPreferences();
  const liveState = useSyncedLiveOutputState();
  const [catalog, setCatalog] = useState<StudioCatalogState>(() => loadStudioCatalog());
  const [initialArtId, setInitialArtId] = useState<string | null>(() => {
    const raw = new URLSearchParams(window.location.search).get('artId');
    return raw ? raw.trim() : null;
  });
  const [pixConfig, setPixConfig] = useState<PixOfferConfig>(() => loadPixConfig());
  const [instagramConfig, setInstagramConfig] = useState<InstagramConfig>(() =>
    loadInstagramConfig()
  );
  const [customMedia, setCustomMedia] = useState<CustomMediaBg[]>(() => loadCustomMediaMeta());
  const [presentationMedia, setPresentationMedia] = useState<PresentationMediaItem[]>(() =>
    loadPresentationMediaMeta()
  );

  useEffect(() => {
    document.title = 'Estúdio de Artes — Lumina Worship';
  }, []);

  const handleChangeCatalog = useCallback(
    (updater: StudioCatalogState | ((prev: StudioCatalogState) => StudioCatalogState)) => {
      setCatalog((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        saveStudioCatalog(next);
        postModuleSync({ type: 'studio:catalog-updated', catalog: next });
        return next;
      });
    },
    []
  );

  useEffect(() => {
    const unsub = subscribeModuleSync((msg) => {
      if (msg.type === 'studio:catalog-updated') {
        setCatalog(msg.catalog);
      } else if (msg.type === 'studio:open-art' && msg.artId) {
        setInitialArtId(msg.artId);
      } else if (msg.type === 'studio:media-updated') {
        setCustomMedia(loadCustomMediaMeta());
        setPresentationMedia(loadPresentationMediaMeta());
      }
    });

    const onStorage = (e: StorageEvent) => {
      if (e.key === STUDIO_STORAGE_KEY) {
        setCatalog(loadStudioCatalog());
      } else if (e.key === PIX_CONFIG_STORAGE_KEY) {
        setPixConfig(loadPixConfig());
      } else if (e.key === INSTAGRAM_CONFIG_STORAGE_KEY) {
        setInstagramConfig(loadInstagramConfig());
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      unsub();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const handleUploadMedia = useCallback(async (files: FileList | File[]) => {
    const added: PresentationMediaItem[] = [];
    for (const file of Array.from(files)) {
      const saved = await savePresentationMediaFile(file);
      added.push(saved);
    }
    if (added.length > 0) {
      setPresentationMedia((prev) => [...added, ...prev]);
      postModuleSync({ type: 'studio:media-updated' });
    }
  }, []);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-studio-bg text-studio-text">
      <Suspense
        fallback={
          <div className="flex flex-1 items-center justify-center bg-studio-bg text-xs text-studio-muted">
            Carregando Estúdio de Artes...
          </div>
        }
      >
        <StudioWorkspace
          catalog={catalog}
          initialArtId={initialArtId}
          pixConfig={pixConfig}
          instagramConfig={instagramConfig}
          churchLogoId={liveState.settings.churchLogoId}
          churchName={liveState.settings.churchName}
          customMedia={customMedia}
          presentationMedia={presentationMedia}
          onChangeCatalog={handleChangeCatalog}
          onUploadMedia={handleUploadMedia}
          onClearInitialArt={() => setInitialArtId(null)}
          onBackToLumina={focusMainLuminaWindow}
        />
      </Suspense>
    </div>
  );
}

/**
 * 2. Independent Native Window: Emet PC (?mode=emet-pc)
 */
export function EmetPcModuleWindow() {
  useUiPreferences();
  const [luminaOutlines, setLuminaOutlines] = useState<EmetOutline[]>(() => loadEmetOutlines());
  const [isLuminaOpen, setIsLuminaOpen] = useState<boolean>(true);

  useEffect(() => {
    document.title = 'Emet · Estudo Bíblico e Sermões';
  }, []);

  useEffect(() => {
    const desktop = window.luminaDesktop;
    if (!desktop) return;
    let active = true;
    if (desktop.isMainWindowOpen) {
      void desktop
        .isMainWindowOpen()
        .then((open) => {
          if (active) setIsLuminaOpen(Boolean(open));
        })
        .catch(() => {});
    }
    const unsubMain = desktop.onMainWindowStateChanged?.((open) => {
      if (active) setIsLuminaOpen(Boolean(open));
    });
    return () => {
      active = false;
      unsubMain?.();
    };
  }, []);

  useEffect(() => {
    const unsub = subscribeModuleSync((msg) => {
      if (msg.type === 'emet:outlines-updated') {
        setLuminaOutlines(msg.outlines);
      }
    });
    const onStorage = (e: StorageEvent) => {
      if (e.key === EMET_OUTLINES_STORAGE_KEY) {
        setLuminaOutlines(loadEmetOutlines());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      unsub();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const upsertSharedLuminaOutline = useCallback((outline: EmetOutline) => {
    const current = loadEmetOutlines();
    const exists = current.some((item) => item.id === outline.id);
    const next = exists
      ? current.map((item) => (item.id === outline.id ? outline : item))
      : [outline, ...current];
    saveEmetOutlines(next);
    setLuminaOutlines(next);
  }, []);

  const handleProjectVerse = useCallback(
    (
      bookId: number,
      chapter: number,
      verse: number,
      text: string,
      translation: EmetTranslationId
    ) => {
      if (!isLuminaOpen) return;
      postModuleSync({
        type: 'emet:project-verse',
        bookId,
        chapter,
        verse,
        text,
        translation,
      });
    },
    [isLuminaOpen]
  );

  const handleSendOutlineToLumina = useCallback(
    (outline: EmetOutline, options: { addToService: boolean; openInLumina: boolean }) => {
      if (!isLuminaOpen) {
        upsertSharedLuminaOutline(outline);
        return;
      }
      postModuleSync({
        type: 'emet:send-outline',
        outline,
        options,
      });
      if (options.openInLumina) {
        focusMainLuminaWindow();
      }
    },
    [isLuminaOpen, upsertSharedLuminaOutline]
  );

  const handleProjectOutlineBlock = useCallback(
    (outline: EmetOutline, blockIndex: number) => {
      if (!isLuminaOpen) {
        upsertSharedLuminaOutline(outline);
        return;
      }
      postModuleSync({
        type: 'emet:project-outline-block',
        outline,
        blockIndex,
      });
    },
    [isLuminaOpen, upsertSharedLuminaOutline]
  );

  const handleBackToLumina = useCallback(() => {
    if (!isLuminaOpen) return;
    focusMainLuminaWindow();
  }, [isLuminaOpen]);

  return (
    <EmetPcApp
      luminaOutlines={luminaOutlines}
      isLuminaConnected={isLuminaOpen}
      onBackToLumina={handleBackToLumina}
      onProjectVerse={handleProjectVerse}
      onSendOutlineToLumina={handleSendOutlineToLumina}
      onProjectOutlineBlock={handleProjectOutlineBlock}
    />
  );
}

/**
 * 3. Independent Native Window: Mesa DMX (?mode=dmx)
 * Hardware USB DMX + MIDI engines stay hosted in Lumina Main Window so minimizing
 * or closing this window NEVER interrupts live stage lighting.
 */
const INITIAL_DMX_RUNTIME: DmxDriverRuntimeState = {
  connectionStatus: 'disconnected',
  portLabel: 'Simulação interna',
  driverMode: 'simulation',
  fps: 0,
  lastError: null,
  activeFlashId: null,
  viradaPhase: null,
  renderedZones: {},
  universePreview: new Array(48).fill(0),
};

const INITIAL_MIDI_RUNTIME: MidiEngineRuntimeState = createInitialMidiRuntimeState();

export function DmxModuleWindow() {
  useUiPreferences();
  const [config, setConfig] = useState<DmxLightingConfig>(() => loadDmxConfig());
  const configRef = useRef(config);
  configRef.current = config;
  const [runtime, setRuntime] = useState<DmxDriverRuntimeState>(INITIAL_DMX_RUNTIME);
  const [midiRuntime, setMidiRuntime] = useState<MidiEngineRuntimeState>(INITIAL_MIDI_RUNTIME);
  const [localMidiRuntime, setLocalMidiRuntime] = useState<MidiEngineRuntimeState>(INITIAL_MIDI_RUNTIME);
  const [selectedScope, setSelectedScope] = useState<string>('all');

  useEffect(() => {
    document.title = 'Mesa DMX · Iluminação — Lumina Worship';
  }, []);

  useEffect(() => {
    midiEngine.syncConfig(config, { skipAutoReconnect: true });
  }, [config]);

  useEffect(() => {
    const unsubState = midiEngine.subscribeState(setLocalMidiRuntime);
    const unsubActions = midiEngine.subscribeActions((actionId, value) => {
      postModuleSync({ type: 'dmx:midi-action', actionId, value });
    });
    return () => {
      unsubState();
      unsubActions();
    };
  }, []);

  const effectiveMidiRuntime = useMemo<MidiEngineRuntimeState>(() => {
    const useLocalBle = Boolean(
      localMidiRuntime.bleConnectedDevice ||
        localMidiRuntime.bleScanning ||
        localMidiRuntime.bleConnecting ||
        localMidiRuntime.bleReconnecting ||
        localMidiRuntime.bleError
    );
    const seenIds = new Set<string>();
    const mergedDevices = [...localMidiRuntime.devices, ...midiRuntime.devices].filter((d) => {
      if (seenIds.has(d.id)) return false;
      seenIds.add(d.id);
      return true;
    });
    return {
      ...midiRuntime,
      supported: localMidiRuntime.supported || midiRuntime.supported,
      permissionGranted: localMidiRuntime.permissionGranted || midiRuntime.permissionGranted,
      blockedByPolicy: localMidiRuntime.blockedByPolicy || midiRuntime.blockedByPolicy,
      devices: mergedDevices,
      lastMessage: localMidiRuntime.lastMessage || midiRuntime.lastMessage,
      learningKey: localMidiRuntime.learningKey || midiRuntime.learningKey,
      lastError: localMidiRuntime.lastError || midiRuntime.lastError,
      bleSupported: localMidiRuntime.bleSupported || midiRuntime.bleSupported,
      bleInAppPickerSupported:
        localMidiRuntime.bleInAppPickerSupported || midiRuntime.bleInAppPickerSupported,
      bleScanning: useLocalBle ? localMidiRuntime.bleScanning : midiRuntime.bleScanning,
      bleConnecting: useLocalBle ? localMidiRuntime.bleConnecting : midiRuntime.bleConnecting,
      bleReconnecting: useLocalBle ? localMidiRuntime.bleReconnecting : midiRuntime.bleReconnecting,
      bleScannedDevices:
        localMidiRuntime.bleScannedDevices.length > 0
          ? localMidiRuntime.bleScannedDevices
          : midiRuntime.bleScannedDevices,
      bleConnectedDevice:
        localMidiRuntime.bleConnectedDevice || midiRuntime.bleConnectedDevice,
      lastBleDevice: localMidiRuntime.lastBleDevice || midiRuntime.lastBleDevice,
      autoConnectLastBle: localMidiRuntime.autoConnectLastBle,
      bleError: localMidiRuntime.bleError ?? midiRuntime.bleError,
    };
  }, [localMidiRuntime, midiRuntime]);

  useEffect(() => {
    const unsub = subscribeModuleSync((msg) => {
      if (msg.type === 'dmx:state-sync') {
        if (msg.config) {
          configRef.current = msg.config;
          setConfig(msg.config);
        }
        setRuntime(msg.runtime);
        setMidiRuntime(msg.midiRuntime);
      }
    });
    postModuleSync({ type: 'dmx:request-state' });
    const retry = window.setTimeout(() => {
      postModuleSync({ type: 'dmx:request-state' });
    }, 600);

    return () => {
      window.clearTimeout(retry);
      unsub();
    };
  }, []);

  const handleUpdateConfig = useCallback(
    (updater: (prev: DmxLightingConfig) => DmxLightingConfig) => {
      const next = updater(configRef.current);
      configRef.current = next;
      setConfig(next);
      postModuleSync({ type: 'dmx:update-config', config: next });
    },
    []
  );

  const handleConnectUsb = useCallback(async (mode: Exclude<DmxDriverMode, 'simulation'>) => {
    let portGranted = false;
    let portInfo: { usbVendorId?: number; usbProductId?: number } | undefined;
    try {
      const nav = navigator as Navigator & {
        serial?: {
          requestPort?: () => Promise<{
            getInfo?: () => { usbVendorId?: number; usbProductId?: number };
          }>;
        };
      };
      if (nav.serial && typeof nav.serial.requestPort === 'function') {
        const granted = await nav.serial.requestPort();
        portGranted = true;
        portInfo = granted?.getInfo?.();
      }
    } catch {
      // User cancelled or port already granted; let main window attempt reconnect if available
    }
    postModuleSync({ type: 'dmx:connect-usb', mode, portGranted, portInfo });
  }, []);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-studio-bg text-studio-text">
      <header className="flex h-10 shrink-0 items-center justify-between gap-4 border-b border-studio-border bg-studio-panel px-4">
        <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-studio-text">
          <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span className="truncate font-semibold">Mesa DMX · Iluminação</span>
          <span className="text-studio-subtle" aria-hidden="true">
            ·
          </span>
          <span className="truncate text-studio-muted">
            Fechar esta janela mantém as luzes ativas no Lumina
          </span>
        </div>
        <button
          type="button"
          onClick={focusMainLuminaWindow}
          className="flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-studio-border bg-studio-surface px-2.5 text-xs font-medium text-studio-text transition-colors hover:bg-studio-elevated whitespace-nowrap"
        >
          <span>Ir para Lumina</span>
          <ArrowUpRight className="h-3.5 w-3.5 opacity-75" />
        </button>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center bg-studio-bg text-xs text-studio-muted">
              Carregando módulo de Iluminação DMX...
            </div>
          }
        >
          <DmxWorkspace
            config={config}
            runtime={runtime}
            midiRuntime={effectiveMidiRuntime}
            selectedScope={selectedScope}
            onSelectScope={setSelectedScope}
            onUpdateConfig={handleUpdateConfig}
            onTriggerScene={(sceneId) => postModuleSync({ type: 'dmx:trigger-scene', sceneId })}
            onToggleBlackout={() => postModuleSync({ type: 'dmx:toggle-blackout' })}
            onHoldFlash={(buttonId) => postModuleSync({ type: 'dmx:flash-hold', buttonId })}
            onReleaseFlash={(buttonId) => postModuleSync({ type: 'dmx:flash-release', buttonId })}
            flashHeartbeatMs={700}
            onConnectUsb={handleConnectUsb}
            onDisconnectUsb={async () => {
              postModuleSync({ type: 'dmx:disconnect-usb' });
            }}
            onInitMidi={async () => {
              // Run directly inside this window first so browser user-gesture permission prompt succeeds
              const ok = await midiEngine.initMidi();
              if (ok) {
                handleUpdateConfig((prev) => (prev.midiEnabled ? prev : { ...prev, midiEnabled: true }));
              }
              postModuleSync({ type: 'dmx:init-midi' });
            }}
            onScanBluetoothMidi={async () => {
              // Web Bluetooth requestDevice requires a direct user gesture in the clicked window
              const ok = await midiEngine.scanAndConnectBluetooth();
              if (ok) {
                handleUpdateConfig((prev) => (prev.midiEnabled ? prev : { ...prev, midiEnabled: true }));
              }
              return ok;
            }}
            onSelectBluetoothDevice={async (deviceId) => {
              await midiEngine.selectBluetoothScanDevice(deviceId);
            }}
            onCancelBluetoothScan={async () => {
              await midiEngine.cancelBluetoothScan();
              postModuleSync({ type: 'dmx:cancel-ble' });
            }}
            onReconnectBluetoothMidi={async () => {
              const ok = await midiEngine.tryAutoReconnectBluetooth({ manual: true });
              if (ok) {
                handleUpdateConfig((prev) => (prev.midiEnabled ? prev : { ...prev, midiEnabled: true }));
                return true;
              }
              postModuleSync({ type: 'dmx:reconnect-ble' });
              return false;
            }}
            onDisconnectBluetoothMidi={() => {
              midiEngine.disconnectBluetooth();
              postModuleSync({ type: 'dmx:disconnect-ble' });
            }}
            onForgetBluetoothMidi={() => {
              midiEngine.forgetLastBluetoothDevice();
              postModuleSync({ type: 'dmx:forget-ble' });
            }}
            onToggleBluetoothAutoConnect={(enabled) => {
              midiEngine.setAutoConnectLastBle(enabled);
              postModuleSync({ type: 'dmx:toggle-ble-auto', enabled });
            }}
            onToggleMidiEnabled={(enabled) => {
              handleUpdateConfig((prev) => ({ ...prev, midiEnabled: enabled }));
              if (enabled) {
                void midiEngine.initMidi();
              }
              postModuleSync({ type: 'dmx:toggle-midi', enabled });
            }}
            onStartLearn={(actionKey) => {
              midiEngine.startLearn(actionKey, (mapping) => {
                handleUpdateConfig((prev) => ({
                  ...prev,
                  midiMappings: {
                    ...(prev.midiMappings ?? {}),
                    [actionKey]: mapping,
                  },
                }));
              });
              postModuleSync({ type: 'dmx:start-learn', actionKey });
            }}
            onCancelLearn={() => {
              midiEngine.cancelLearn();
              postModuleSync({ type: 'dmx:cancel-learn' });
            }}
          />
        </Suspense>
      </div>
    </div>
  );
}

/**
 * 4. Independent Native Window: Live Instagram (?mode=instagram-live)
 * Runs with backgroundThrottling: false so minimizing to use Lumina keeps
 * the 9:16 compositor & FFmpeg RTMPS stream running at full FPS.
 */
export function InstagramLiveModuleWindow() {
  useUiPreferences();
  const liveState = useSyncedLiveOutputState();
  const isDesktopApp = Boolean(window.luminaDesktop?.isDesktop);
  const [studioCatalog, setStudioCatalog] = useState<StudioCatalogState>(() => loadStudioCatalog());
  const [activeStudioArt916Id, setActiveStudioArt916Id] = useState<string | null>(null);
  const [activeStudioArt916StartedAt, setActiveStudioArt916StartedAt] = useState<number>(0);
  const [activeStudioArt916AsOverlay, setActiveStudioArt916AsOverlay] = useState<boolean>(false);
  const [pixConfig, setPixConfig] = useState<PixOfferConfig>(() => loadPixConfig());
  const [instagramConfig, setInstagramConfig] = useState<InstagramConfig>(() =>
    loadInstagramConfig()
  );

  const [localCameraStream, setLocalCameraStream] = useState<MediaStream | null>(null);
  const [localCameraActive, setLocalCameraActive] = useState(false);
  const [localCameraStarting, setLocalCameraStarting] = useState(false);
  const [localCameraError, setLocalCameraError] = useState<string | null>(null);
  const [cameraFeedStatus, setCameraFeedStatus] = useState<CameraFeedStatus>({
    active: false,
    source: 'remote',
    label: '',
    hasAudio: false,
    updatedAt: 0,
    frameSeq: 0,
  });

  useEffect(() => {
    document.title = 'Live Instagram (9:16) — Lumina Worship';
  }, []);

  // Poll phone camera / remote camera feed status
  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch('/api/camera/status', { cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as Partial<CameraFeedStatus>;
        if (!cancelled) {
          setCameraFeedStatus({
            active: Boolean(data.active),
            source: data.source === 'local' ? 'local' : 'remote',
            label: typeof data.label === 'string' ? data.label : '',
            hasAudio: Boolean(data.hasAudio),
            updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
            frameSeq: typeof data.frameSeq === 'number' ? data.frameSeq : 0,
          });
        }
      } catch {
        // ignore transient poll error
      }
    };
    void poll();
    const id = window.setInterval(() => void poll(), 1600);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  // Sync studio catalog & PIX/Instagram config updates from other windows
  useEffect(() => {
    const unsub = subscribeModuleSync((msg) => {
      if (msg.type === 'studio:catalog-updated') {
        setStudioCatalog(msg.catalog);
      }
    });
    const onStorage = (e: StorageEvent) => {
      if (e.key === STUDIO_STORAGE_KEY) {
        setStudioCatalog(loadStudioCatalog());
      } else if (e.key === PIX_CONFIG_STORAGE_KEY) {
        setPixConfig(loadPixConfig());
      } else if (e.key === INSTAGRAM_CONFIG_STORAGE_KEY) {
        setInstagramConfig(loadInstagramConfig());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      unsub();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const publishedStudioArts916 = useMemo(
    () =>
      studioCatalog.arts
        .map((r) => r.published)
        .filter((a): a is NonNullable<typeof a> => Boolean(a && a.format === '9:16')),
    [studioCatalog.arts]
  );

  const activeStudioArt916 = useMemo(
    () => publishedStudioArts916.find((a) => a.id === activeStudioArt916Id) ?? null,
    [publishedStudioArts916, activeStudioArt916Id]
  );

  const startLocalCameraRef = useRef<(deviceId?: string) => Promise<boolean>>(async () => false);
  const handleStartLocalCameraForLive = useCallback(
    (deviceId?: string) => startLocalCameraRef.current(deviceId),
    []
  );

  const igLive = useInstagramLiveEngine({
    enabled: true,
    liveState,
    feedStatus: cameraFeedStatus,
    localCameraStream,
    localCameraActive,
    onStartLocalCamera: handleStartLocalCameraForLive,
    studioArt: activeStudioArt916,
    studioArtStartedAtMs: activeStudioArt916StartedAt,
    studioArtAsOverlay: activeStudioArt916AsOverlay,
    pixConfig,
    instagramConfig,
  });

  const stopLocalCamera = useCallback(() => {
    setLocalCameraStream((prev) => {
      if (prev) prev.getTracks().forEach((t) => t.stop());
      return null;
    });
    setLocalCameraActive(false);
    setLocalCameraError(null);
  }, []);

  const startLocalCamera = useCallback(
    async (deviceId?: string): Promise<boolean> => {
      setLocalCameraError(null);
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setLocalCameraError('Acesso à câmera indisponível neste dispositivo.');
        return false;
      }
      setLocalCameraStarting(true);
      try {
        if (localCameraStream) {
          localCameraStream.getTracks().forEach((t) => t.stop());
        }
        const constraints: MediaTrackConstraints = deviceId
          ? {
              deviceId: { exact: deviceId },
              width: { ideal: 1280 },
              height: { ideal: 720 },
              frameRate: { ideal: 30, max: 60 },
            }
          : {
              width: { ideal: 1280 },
              height: { ideal: 720 },
              frameRate: { ideal: 30, max: 60 },
            };

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: constraints, audio: false });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }

        setLocalCameraStream(stream);
        setLocalCameraActive(true);
        void igLive.refreshDevices();
        return true;
      } catch (err) {
        setLocalCameraActive(false);
        setLocalCameraStream(null);
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setLocalCameraError('Permissão da câmera bloqueada pelo sistema.');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setLocalCameraError('Nenhuma webcam ou placa de captura detectada.');
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setLocalCameraError('A câmera está sendo usada por outro programa.');
        } else {
          setLocalCameraError('Não foi possível abrir a câmera do computador.');
        }
        return false;
      } finally {
        setLocalCameraStarting(false);
      }
    },
    [localCameraStream, igLive]
  );

  startLocalCameraRef.current = startLocalCamera;

  // Release camera cleanly when closing window
  useEffect(() => {
    return () => {
      setLocalCameraStream((prev) => {
        if (prev) prev.getTracks().forEach((t) => t.stop());
        return null;
      });
    };
  }, []);

  // Protect against accidental close only while actively streaming
  useEffect(() => {
    const isStreaming =
      igLive.status.state === 'live' ||
      igLive.status.state === 'starting' ||
      igLive.status.state === 'reconnecting';
    if (!isStreaming) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [igLive.status.state]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-studio-bg text-studio-text">
      <header className="flex h-10 shrink-0 items-center justify-between gap-4 border-b border-studio-border bg-studio-panel px-4">
        <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-studio-text">
          <Instagram className="h-3.5 w-3.5 shrink-0 text-pink-400" />
          <span className="truncate font-semibold">Live Instagram (9:16)</span>
          <span className="text-studio-subtle" aria-hidden="true">
            ·
          </span>
          <span className="truncate text-studio-muted">
            {igLive.status.state === 'live'
              ? 'Ao vivo — pode minimizar para operar o Lumina normalmente'
              : 'Janela independente — minimize para operar o Lumina'}
          </span>
        </div>
        <button
          type="button"
          onClick={focusMainLuminaWindow}
          className="flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-studio-border bg-studio-surface px-2.5 text-xs font-medium text-studio-text transition-colors hover:bg-studio-elevated whitespace-nowrap"
        >
          <span>Ir para Lumina</span>
          <ArrowUpRight className="h-3.5 w-3.5 opacity-75" />
        </button>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center bg-studio-bg text-xs text-studio-muted">
              Carregando Live Instagram (9:16)...
            </div>
          }
        >
          <InstagramLiveWorkspace
            config={igLive.config}
            status={igLive.status}
            liveState={liveState}
            feedStatus={cameraFeedStatus}
            phoneHasAudio={igLive.phoneHasAudio}
            localCameraActive={localCameraActive}
            localCameraStarting={localCameraStarting}
            localCameraError={localCameraError}
            localVideoDevices={igLive.localVideoDevices}
            localAudioDevices={igLive.localAudioDevices}
            audioLevel={igLive.audioLevel}
            hasAudioSignal={igLive.hasAudioSignal}
            audioSilenceWarning={igLive.audioSilenceWarning}
            phoneTransport={igLive.phoneTransport}
            igPreviewViewers={igLive.igPreviewViewers}
            activeVideoEl={igLive.activeVideoEl}
            broadcastCanvasEl={igLive.broadcastCanvasEl}
            fallbackImgEl={igLive.fallbackImgEl}
            logoImgEl={igLive.logoImgEl}
            isDesktopApp={isDesktopApp}
            onUpdateConfig={igLive.updateConfig}
            onStartLocalCamera={startLocalCamera}
            onStopLocalCamera={stopLocalCamera}
            onStartLive={igLive.startLive}
            onStopLive={igLive.stopLive}
            onTestSignal={igLive.testSignal}
            onOpenPhoneQrHttps={() => {
              postModuleSync({ type: 'ig:open-phone-qr-https' });
              focusMainLuminaWindow();
            }}
            onRefreshDevices={() => void igLive.refreshDevices()}
            publishedStudioArts916={publishedStudioArts916}
            activeStudioArtId={activeStudioArt916Id}
            activeStudioArtAsOverlay={activeStudioArt916AsOverlay}
            onSelectStudioArt916={(id) => {
              setActiveStudioArt916Id(id);
              setActiveStudioArt916StartedAt(Date.now());
            }}
            onToggleStudioArtOverlay={setActiveStudioArt916AsOverlay}
            canOpenStudio={true}
            onOpenStudio={() => {
              if (window.luminaDesktop?.openModule) {
                void window.luminaDesktop.openModule('studio');
              } else {
                postModuleSync({ type: 'ig:open-studio' });
              }
            }}
            pixConfig={pixConfig}
            instagramConfig={instagramConfig}
          />
        </Suspense>
      </div>
    </div>
  );
}
