import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BookOpen,
  FileText,
  Grid,
  Image as ImageIcon,
  Instagram,
  Layers,
  Lightbulb,
  ListMusic,
  Loader2,
  Megaphone,
  Moon,
  Music,
  Palette,
  Settings,
  Smartphone,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { setRemoteAssetResolver } from '../../hooks/useCustomMediaUrl';
import { useWakeLock } from '../../hooks/useWakeLock';
import type {
  RemoteCommand,
  RemoteCommandPayload,
  RemoteSnapshot,
  RemoteWorkspaceEntry,
  RemoteWorkspaceLibrarySlice,
  RemoteWorkspaceMediaSlice,
  RemoteWorkspaceOperationsSlice,
  RemoteWorkspaceSettingsSlice,
  RemoteWorkspaceSlice,
  RemoteWorkspaceState,
  RemoteWorkspaceStudioSlice,
} from '../../types/worship';
import {
  MobileDmxModule,
  MobileEscalasModule,
  MobileMediaModule,
  MobileNoticesModule,
  MobileOutlinesModule,
  MobileServiceModule,
  MobileSettingsModule,
  MobileSongsModule,
  MobileThemesModule,
} from './MobileAdvancedModules';
import { MobileStudioTouch } from './MobileStudioTouch';
import { RemoteBibleTab } from './RemoteBibleTab';

type AdvancedModule =
  | 'service'
  | 'bible'
  | 'studio'
  | 'live'
  | 'songs'
  | 'emet'
  | 'notices'
  | 'media'
  | 'themes'
  | 'escalas'
  | 'dmx'
  | 'settings';

interface MobileAdvancedShellProps {
  pin: string;
  snapshot: RemoteSnapshot | null;
  connected: boolean;
  theme: 'dark' | 'light';
  cameraTabContent: ReactNode;
  onToggleTheme: () => void;
  onSwitchToControl: () => void;
  onSendCommand: (cmd: RemoteCommand) => void | Promise<void>;
}

const MODULE_TITLES: Record<AdvancedModule, string> = {
  service: 'Culto & Ordem',
  bible: 'Bíblia Sagrada',
  studio: 'Estúdio de Mídia',
  live: 'Live Instagram',
  songs: 'Músicas',
  emet: 'Esboço Emet',
  notices: 'Avisos & Palco',
  media: 'Mídia, PIX & Insta',
  themes: 'Temas & Fundos',
  escalas: 'Escalas',
  dmx: 'Iluminação DMX',
  settings: 'Configurações',
};

function makeClientMsgId(): string {
  return `adv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function MobileAdvancedShell({
  pin,
  snapshot,
  connected,
  theme,
  cameraTabContent,
  onToggleTheme,
  onSwitchToControl,
  onSendCommand,
}: MobileAdvancedShellProps) {
  const [activeModule, setActiveModule] = useState<AdvancedModule>('studio');
  const [moreOpen, setMoreOpen] = useState(false);
  const [workspace, setWorkspace] = useState<RemoteWorkspaceState>({});
  const [wsConnected, setWsConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [queuedCount, setQueuedCount] = useState(0);

  useWakeLock(true);

  const pendingQueueRef = useRef<RemoteCommand[]>([]);
  const flushingQueueRef = useRef(false);
  const isOnlineRef = useRef(false);

  const versionsRef = useRef<Record<RemoteWorkspaceSlice, number>>({
    library: -1,
    media: -1,
    studio: -1,
    operations: -1,
    settings: -1,
  });

  const assetCacheRef = useRef<Map<string, { url: string; kind: 'image' | 'video' }>>(new Map());
  const inFlightAssetsRef = useRef<Map<string, Promise<{ url: string; kind: 'image' | 'video' } | null>>>(new Map());

  // Install LAN asset resolver so StudioArtCanvas renders real PC IndexedDB images
  useEffect(() => {
    const cache = assetCacheRef.current;
    const inFlight = inFlightAssetsRef.current;

    const resolver = async (
      mediaId: string
    ): Promise<{ url: string; kind: 'image' | 'video' } | null> => {
      const hit = cache.get(mediaId);
      if (hit) return hit;

      const existing = inFlight.get(mediaId);
      if (existing) return existing;

      const promise = (async () => {
        try {
          const res = await fetch(
            `/api/remote/media-asset/${encodeURIComponent(mediaId)}?pin=${encodeURIComponent(pin)}`
          );
          if (res.status === 202 || !res.ok) return null;
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const kind: 'image' | 'video' = blob.type.startsWith('video/') ? 'video' : 'image';
          const entry = { url, kind };
          cache.set(mediaId, entry);
          return entry;
        } catch {
          return null;
        } finally {
          inFlight.delete(mediaId);
        }
      })();

      inFlight.set(mediaId, promise);
      return promise;
    };

    setRemoteAssetResolver(resolver);
    return () => {
      setRemoteAssetResolver(null);
      for (const item of cache.values()) {
        URL.revokeObjectURL(item.url);
      }
      cache.clear();
      inFlight.clear();
    };
  }, [pin]);

  const applySliceEntry = useCallback(
    (slice: RemoteWorkspaceSlice, entry: RemoteWorkspaceEntry | undefined) => {
      if (!entry || typeof entry.version !== 'number') return;
      if (entry.version < versionsRef.current[slice]) return;
      versionsRef.current[slice] = entry.version;
      setWorkspace((prev) => ({
        ...prev,
        [slice]: entry,
      }));
    },
    []
  );

  // Initial REST hydration + live advanced SSE delta channel
  useEffect(() => {
    if (!pin) return;
    let cancelled = false;

    const hydrate = async () => {
      try {
        const res = await fetch(`/api/remote/workspace?pin=${encodeURIComponent(pin)}`);
        if (!res.ok) return;
        const json = (await res.json()) as { slices?: RemoteWorkspaceState };
        if (cancelled || !json.slices) return;
        (Object.keys(json.slices) as RemoteWorkspaceSlice[]).forEach((slice) => {
          applySliceEntry(slice, json.slices?.[slice]);
        });
      } catch {
        // ignore transient errors; SSE will push on connect
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void hydrate();

    const es = new EventSource(
      `/api/remote/events?role=remote&pin=${encodeURIComponent(pin)}&mode=advanced`
    );

    es.onopen = () => {
      setWsConnected(true);
    };
    es.onerror = () => {
      setWsConnected(false);
    };

    es.addEventListener('workspace_sync', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as {
          slices?: RemoteWorkspaceState;
        };
        if (payload.slices) {
          (Object.keys(payload.slices) as RemoteWorkspaceSlice[]).forEach((slice) => {
            applySliceEntry(slice, payload.slices?.[slice]);
          });
        }
        setLoading(false);
      } catch {
        // ignore
      }
    });

    es.addEventListener('workspace_delta', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as {
          slice?: RemoteWorkspaceSlice;
          entry?: RemoteWorkspaceEntry;
          version?: number;
          updatedAt?: number;
          data?: unknown;
        };
        if (!payload.slice) return;
        const entry: RemoteWorkspaceEntry | undefined =
          payload.entry ??
          (typeof payload.version === 'number'
            ? {
                version: payload.version,
                updatedAt: typeof payload.updatedAt === 'number' ? payload.updatedAt : Date.now(),
                data: payload.data,
              }
            : undefined);
        if (entry) {
          applySliceEntry(payload.slice, entry);
        }
      } catch {
        // ignore
      }
    });

    return () => {
      cancelled = true;
      es.close();
    };
  }, [pin, applySliceEntry]);

  const isOnline = connected || wsConnected;
  isOnlineRef.current = isOnline;

  const enqueueCommand = useCallback((cmd: RemoteCommand) => {
    const queue = pendingQueueRef.current;
    // Cap queue to prevent unbounded memory growth if disconnected for a long time
    if (queue.length >= 40) {
      queue.shift();
    }
    queue.push(cmd);
    setQueuedCount(queue.length);
  }, []);

  const flushPendingQueue = useCallback(async () => {
    if (flushingQueueRef.current || !isOnlineRef.current) return;
    if (pendingQueueRef.current.length === 0) return;
    flushingQueueRef.current = true;
    try {
      while (isOnlineRef.current && pendingQueueRef.current.length > 0) {
        const nextCmd = pendingQueueRef.current[0];
        try {
          await onSendCommand(nextCmd);
          pendingQueueRef.current.shift();
          setQueuedCount(pendingQueueRef.current.length);
        } catch {
          break;
        }
      }
    } finally {
      flushingQueueRef.current = false;
    }
  }, [onSendCommand]);

  useEffect(() => {
    if (isOnline && pendingQueueRef.current.length > 0) {
      void flushPendingQueue();
    }
  }, [isOnline, flushPendingQueue]);

  const sendAdvancedCommand = useCallback(
    async (cmd: RemoteCommandPayload) => {
      const fullCmd: RemoteCommand = {
        ...cmd,
        clientMsgId: makeClientMsgId(),
      };
      if (!isOnlineRef.current) {
        enqueueCommand(fullCmd);
        return;
      }
      try {
        await onSendCommand(fullCmd);
      } catch {
        enqueueCommand(fullCmd);
      }
    },
    [enqueueCommand, onSendCommand]
  );

  // Optimistic updaters per slice so touch interactions feel instant
  const updateLibrary = useCallback(
    (updater: (prev: RemoteWorkspaceLibrarySlice) => RemoteWorkspaceLibrarySlice) => {
      setWorkspace((prev) => {
        const cur = prev.library;
        if (!cur) return prev;
        return {
          ...prev,
          library: { ...cur, updatedAt: Date.now(), data: updater(cur.data) },
        };
      });
    },
    []
  );

  const updateMedia = useCallback(
    (updater: (prev: RemoteWorkspaceMediaSlice) => RemoteWorkspaceMediaSlice) => {
      setWorkspace((prev) => {
        const cur = prev.media;
        if (!cur) return prev;
        return {
          ...prev,
          media: { ...cur, updatedAt: Date.now(), data: updater(cur.data) },
        };
      });
    },
    []
  );

  const updateStudio = useCallback(
    (updater: (prev: RemoteWorkspaceStudioSlice) => RemoteWorkspaceStudioSlice) => {
      setWorkspace((prev) => {
        const cur = prev.studio;
        if (!cur) return prev;
        return {
          ...prev,
          studio: { ...cur, updatedAt: Date.now(), data: updater(cur.data) },
        };
      });
    },
    []
  );

  const updateOps = useCallback(
    (updater: (prev: RemoteWorkspaceOperationsSlice) => RemoteWorkspaceOperationsSlice) => {
      setWorkspace((prev) => {
        const cur = prev.operations;
        if (!cur) return prev;
        return {
          ...prev,
          operations: { ...cur, updatedAt: Date.now(), data: updater(cur.data) },
        };
      });
    },
    []
  );

  const updateSettings = useCallback(
    (updater: (prev: RemoteWorkspaceSettingsSlice) => RemoteWorkspaceSettingsSlice) => {
      setWorkspace((prev) => {
        const cur = prev.settings;
        if (!cur) return prev;
        return {
          ...prev,
          settings: { ...cur, updatedAt: Date.now(), data: updater(cur.data) },
        };
      });
    },
    []
  );

  const lib = workspace.library?.data;
  const med = workspace.media?.data;
  const stu = workspace.studio?.data;
  const ops = workspace.operations?.data;
  const set = workspace.settings?.data;

  const moreItems: Array<{
    id: AdvancedModule;
    label: string;
    desc: string;
    icon: typeof Music;
  }> = [
    { id: 'songs', label: 'Músicas', desc: 'Criar, editar letras e projetar', icon: Music },
    { id: 'emet', label: 'Esboço Emet', desc: 'Blocos da pregação e notas', icon: FileText },
    { id: 'notices', label: 'Avisos & Palco', desc: 'Avisos, rodapé, contagem e timer', icon: Megaphone },
    { id: 'media', label: 'Mídia, PIX & Insta', desc: 'Upload, galeria, PIX e Instagram', icon: ImageIcon },
    { id: 'themes', label: 'Temas & Fundos', desc: 'Temas personalizados e tipografia', icon: Palette },
    { id: 'escalas', label: 'Escalas', desc: 'Equipe e montagem de escalas', icon: Users },
    { id: 'dmx', label: 'Iluminação DMX', desc: 'Mesa, cenas, zonas e driver USB', icon: Lightbulb },
    { id: 'settings', label: 'Configurações', desc: 'Igreja, RTMPS e modo do PC', icon: Settings },
  ];

  const isMoreActive = moreItems.some((m) => m.id === activeModule);

  const renderContent = () => {
    if (activeModule === 'bible') {
      return (
        <div className="h-full min-h-0 overflow-hidden p-3">
          <RemoteBibleTab snapshot={snapshot} onSendCommand={sendAdvancedCommand} />
        </div>
      );
    }
    if (activeModule === 'live') {
      return <div className="h-full min-h-0 overflow-hidden p-3">{cameraTabContent}</div>;
    }

    if (loading && !stu && !lib && !ops && !med && !set) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-3 text-studio-muted">
          <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
          <p className="text-xs font-medium">Sincronizando dados completos do PC...</p>
        </div>
      );
    }

    const waitBox = (label: string) => (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-studio-muted">
        <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
        <p className="text-xs">Aguardando {label} do computador...</p>
      </div>
    );

    switch (activeModule) {
      case 'studio':
        if (!stu || !med || !set) return waitBox('Estúdio de Mídia');
        return (
          <MobileStudioTouch
            pin={pin}
            catalog={stu.catalog}
            activeArt916Id={stu.activeArt916Id}
            activeArt916AsOverlay={stu.activeArt916AsOverlay}
            loopState={stu.loopState}
            customMedia={med.customMedia}
            presentationMedia={med.presentationMedia}
            pixConfig={med.pixConfig}
            instagramConfig={med.instagramConfig}
            churchName={set.projectionSettings.churchName || 'Igreja'}
            churchLogoId={set.projectionSettings.churchLogoId ?? null}
            onSendCommand={sendAdvancedCommand}
            onOptimisticCatalog={(updater) =>
              updateStudio((prev) => ({ ...prev, catalog: updater(prev.catalog) }))
            }
          />
        );
      case 'service':
        if (!lib || !stu || !med) return waitBox('Culto');
        return (
          <MobileServiceModule
            snapshot={snapshot}
            library={lib}
            studioCatalog={stu.catalog}
            media={med}
            onSendCommand={sendAdvancedCommand}
            onOptimisticLibrary={updateLibrary}
          />
        );
      case 'songs':
        if (!lib) return waitBox('Músicas');
        return (
          <MobileSongsModule
            library={lib}
            onSendCommand={sendAdvancedCommand}
            onOptimisticLibrary={updateLibrary}
          />
        );
      case 'emet':
        if (!lib) return waitBox('Esboços');
        return (
          <MobileOutlinesModule
            library={lib}
            onSendCommand={sendAdvancedCommand}
            onOptimisticLibrary={updateLibrary}
          />
        );
      case 'notices':
        if (!ops) return waitBox('Avisos');
        return (
          <MobileNoticesModule
            operations={ops}
            onSendCommand={sendAdvancedCommand}
            onOptimisticOps={updateOps}
          />
        );
      case 'media':
        if (!med) return waitBox('Mídias');
        return (
          <MobileMediaModule
            pin={pin}
            media={med}
            onSendCommand={sendAdvancedCommand}
            onOptimisticMedia={updateMedia}
          />
        );
      case 'themes':
        if (!med || !set) return waitBox('Temas');
        return (
          <MobileThemesModule
            media={med}
            settings={set}
            onSendCommand={sendAdvancedCommand}
            onOptimisticMedia={updateMedia}
            onOptimisticSettings={updateSettings}
          />
        );
      case 'escalas':
        if (!ops) return waitBox('Escalas');
        return (
          <MobileEscalasModule
            snapshot={snapshot}
            operations={ops}
            onSendCommand={sendAdvancedCommand}
            onOptimisticOps={updateOps}
          />
        );
      case 'dmx':
        if (!ops) return waitBox('Iluminação DMX');
        return (
          <MobileDmxModule
            snapshot={snapshot}
            operations={ops}
            onSendCommand={sendAdvancedCommand}
            onOptimisticOps={updateOps}
          />
        );
      case 'settings':
        if (!set) return waitBox('Configurações');
        return (
          <MobileSettingsModule
            settings={set}
            theme={theme}
            onToggleTheme={onToggleTheme}
            onSendCommand={sendAdvancedCommand}
            onOptimisticSettings={updateSettings}
          />
        );
    }
  };

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-studio-bg text-studio-text">
      {/* Compact Sticky Top Bar (48px) */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-studio-border bg-studio-panel/95 px-3 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              isOnline ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
            title={isOnline ? 'Conectado ao PC' : 'Reconectando'}
          />
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-studio-text">
              {MODULE_TITLES[activeModule]}
            </div>
            <div className="truncate text-[10px] text-studio-muted">
              Modo Avançado · Sync PC
              {queuedCount > 0 ? (
                <span className="text-amber-600 dark:text-amber-400">
                  {' '}
                  · {queuedCount} {queuedCount === 1 ? 'pendente' : 'pendentes'}
                </span>
              ) : !isOnline ? (
                <span className="text-amber-600 dark:text-amber-400"> · Reconectando</span>
              ) : null}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onSwitchToControl}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-2.5 text-xs font-semibold text-studio-text whitespace-nowrap"
          >
            <Smartphone className="h-3.5 w-3.5 text-blue-500" />
            Controle
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-surface text-studio-body"
          >
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-blue-600" />
            )}
          </button>
        </div>
      </header>

      {/* Active Workspace */}
      <main className="min-h-0 flex-1 overflow-hidden">{renderContent()}</main>

      {/* Fixed Thumb-Zone Bottom Tab Bar (64px) */}
      <nav className="grid h-16 shrink-0 grid-cols-5 border-t border-studio-border bg-studio-panel">
        {[
          { id: 'service' as const, label: 'Culto', icon: ListMusic },
          { id: 'bible' as const, label: 'Bíblia', icon: BookOpen },
          { id: 'studio' as const, label: 'Estúdio', icon: Layers },
          { id: 'live' as const, label: 'Live', icon: Instagram },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeModule === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveModule(tab.id);
                setMoreOpen(false);
              }}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                active ? 'text-blue-600 dark:text-blue-400' : 'text-studio-muted'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
            moreOpen || isMoreActive ? 'text-blue-600 dark:text-blue-400' : 'text-studio-muted'
          }`}
        >
          <Grid className="h-5 w-5" />
          <span>Mais</span>
        </button>
      </nav>

      {/* Slide-Up "Mais" Bottom Sheet */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-[1px]">
          <button
            type="button"
            className="flex-1"
            aria-label="Fechar módulos"
            onClick={() => setMoreOpen(false)}
          />
          <div className="rounded-t-3xl border-t border-studio-border bg-studio-surface p-4 pb-8 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-studio-text">Todos os módulos do PC</h3>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-studio-muted hover:bg-studio-elevated"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {moreItems.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.id);
                      setMoreOpen(false);
                    }}
                    className={`flex min-h-[64px] items-start gap-2.5 rounded-2xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-blue-500/60 bg-blue-600/10'
                        : 'border-studio-border bg-studio-bg hover:bg-studio-elevated'
                    }`}
                  >
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        active ? 'text-blue-600 dark:text-blue-400' : 'text-studio-muted'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-studio-text">{item.label}</div>
                      <div className="line-clamp-2 text-[10px] leading-snug text-studio-muted">
                        {item.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
