import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Instagram,
  Layers,
  Loader2,
  Maximize2,
  Megaphone,
  Mic,
  MicOff,
  Minimize2,
  Move,
  Music,
  QrCode,
  Radio,
  RefreshCw,
  RotateCcw,
  Shield,
  Square,
  Video,
  VideoOff,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import {
  DEFAULT_INSTAGRAM_OVERLAY_LAYOUT,
  IG_LIVE_DEFAULT_RTMP_URL,
  IG_LIVE_HEIGHT,
  IG_LIVE_WIDTH,
  drawInstagramLiveFrame,
  formatLiveDuration,
  isRemoteVideoSource,
  measureInstagramOverlayBoxes,
  sanitizeInstagramOverlayLayout,
} from '../../lib/instagramLiveCompositor';
import type { StudioArt } from '../../types/studio';
import type {
  InstagramConfig,
  InstagramLiveConfig,
  InstagramLiveConfigPatch,
  InstagramLiveOverlays,
  InstagramLiveStatus,
  InstagramOverlaySlotKey,
  LiveOutputState,
  PixOfferConfig,
} from '../../types/worship';
import type { CameraFeedStatus } from './LiveCameraModal';

interface InstagramLiveWorkspaceProps {
  config: InstagramLiveConfig;
  status: InstagramLiveStatus;
  liveState: LiveOutputState;
  feedStatus: CameraFeedStatus;
  phoneHasAudio: boolean;
  phone1Ready?: boolean;
  phone2Ready?: boolean;
  phone1HasAudio?: boolean;
  phone2HasAudio?: boolean;
  phone1Transport?: 'webrtc' | 'mjpeg' | 'none';
  phone2Transport?: 'webrtc' | 'mjpeg' | 'none';
  phone1LastFrameAgeMs?: number;
  phone2LastFrameAgeMs?: number;
  failoverNotice?: string | null;
  onClearFailoverNotice?: () => void;
  onReconnectSlot?: (slot: 'remote-1' | 'remote-2') => void;
  localCameraActive: boolean;
  localCameraStarting: boolean;
  localCameraError: string | null;
  localVideoDevices: MediaDeviceInfo[];
  localAudioDevices: MediaDeviceInfo[];
  audioLevel: number; // 0..1
  hasAudioSignal: boolean;
  audioSilenceWarning: boolean;
  phoneTransport: 'webrtc' | 'mjpeg' | 'none';
  igPreviewViewers: number;
  activeVideoEl: HTMLVideoElement | null;
  broadcastCanvasEl?: HTMLCanvasElement | null;
  fallbackImgEl: HTMLImageElement | null;
  logoImgEl: HTMLImageElement | null;
  isDesktopApp: boolean;
  onUpdateConfig: (patch: InstagramLiveConfigPatch) => void;
  onStartLocalCamera: (deviceId?: string) => Promise<boolean>;
  onStopLocalCamera: () => void;
  onStartLive: () => Promise<void>;
  onStopLive: () => Promise<void>;
  onTestSignal: () => Promise<void>;
  onOpenPhoneQrHttps: () => void;
  onRefreshDevices: () => void;
  publishedStudioArts916?: StudioArt[];
  activeStudioArtId?: string | null;
  activeStudioArtAsOverlay?: boolean;
  onSelectStudioArt916?: (artId: string | null) => void;
  onToggleStudioArtOverlay?: (asOverlay: boolean) => void;
  canOpenStudio?: boolean;
  onOpenStudio?: () => void;
  pixConfig?: PixOfferConfig;
  instagramConfig?: InstagramConfig;
}

export function InstagramLiveWorkspace({
  config,
  status,
  liveState,
  feedStatus,
  phoneHasAudio,
  phone1Ready: phone1ReadyProp,
  phone2Ready: phone2ReadyProp,
  phone1HasAudio: phone1HasAudioProp,
  phone2HasAudio: phone2HasAudioProp,
  phone1Transport: phone1TransportProp,
  phone2Transport: phone2TransportProp,
  phone1LastFrameAgeMs = Infinity,
  phone2LastFrameAgeMs = Infinity,
  failoverNotice = null,
  onClearFailoverNotice,
  onReconnectSlot,
  localCameraActive,
  localCameraStarting,
  localCameraError,
  localVideoDevices,
  localAudioDevices,
  audioLevel,
  hasAudioSignal,
  audioSilenceWarning,
  phoneTransport,
  igPreviewViewers,
  activeVideoEl,
  broadcastCanvasEl = null,
  fallbackImgEl,
  logoImgEl,
  isDesktopApp,
  onUpdateConfig,
  onStartLocalCamera,
  onStopLocalCamera,
  onStartLive,
  onStopLive,
  onTestSignal,
  onOpenPhoneQrHttps,
  onRefreshDevices,
  publishedStudioArts916 = [],
  activeStudioArtId = null,
  activeStudioArtAsOverlay = false,
  onSelectStudioArt916,
  onToggleStudioArtOverlay,
  canOpenStudio = false,
  onOpenStudio,
  pixConfig,
  instagramConfig,
}: InstagramLiveWorkspaceProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewStageRef = useRef<HTMLDivElement | null>(null);
  const [selectedOverlayKey, setSelectedOverlayKey] =
    useState<InstagramOverlaySlotKey>('primary');
  const [dragMode, setDragMode] = useState<'move' | 'scale' | 'width' | null>(null);
  const [snapCenterX, setSnapCenterX] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [showGuideSteps, setShowGuideSteps] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [confirmingStop, setConfirmingStop] = useState(false);
  const [testingSignal, setTestingSignal] = useState(false);
  const [videoDims, setVideoDims] = useState<{ w: number; h: number } | null>(null);

  const liveStateRef = useRef(liveState);
  liveStateRef.current = liveState;
  const configRef = useRef(config);
  configRef.current = config;
  const activeVideoElRef = useRef(activeVideoEl);
  activeVideoElRef.current = activeVideoEl;
  const broadcastCanvasElRef = useRef(broadcastCanvasEl);
  broadcastCanvasElRef.current = broadcastCanvasEl;
  const isStreamingRef = useRef(
    status.state === 'live' || status.state === 'starting' || status.state === 'reconnecting'
  );
  isStreamingRef.current =
    status.state === 'live' || status.state === 'starting' || status.state === 'reconnecting';
  const fallbackImgElRef = useRef(fallbackImgEl);
  fallbackImgElRef.current = fallbackImgEl;
  const logoImgElRef = useRef(logoImgEl);
  logoImgElRef.current = logoImgEl;
  const activeStudioArt = publishedStudioArts916.find((a) => a.id === activeStudioArtId) ?? null;
  const activeStudioArtRef = useRef<StudioArt | null>(activeStudioArt);
  activeStudioArtRef.current = activeStudioArt;
  const activeStudioArtStartedRef = useRef<number>(Date.now());
  const prevStudioArtIdRef = useRef<string | null>(null);
  if (prevStudioArtIdRef.current !== activeStudioArtId) {
    prevStudioArtIdRef.current = activeStudioArtId;
    activeStudioArtStartedRef.current = Date.now();
  }
  const activeStudioOverlayRef = useRef(activeStudioArtAsOverlay);
  activeStudioOverlayRef.current = activeStudioArtAsOverlay;
  const pixConfigRef = useRef(pixConfig);
  pixConfigRef.current = pixConfig;
  const igConfigRef = useRef(instagramConfig);
  igConfigRef.current = instagramConfig;

  const overlayLayout = useMemo(
    () => sanitizeInstagramOverlayLayout(config.overlayLayout),
    [config.overlayLayout]
  );

  const overlayBoxes = useMemo(
    () => measureInstagramOverlayBoxes(config, liveState, logoImgEl),
    [config, liveState, logoImgEl]
  );

  const dragCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.();
      dragCleanupRef.current = null;
    };
  }, []);

  const beginOverlayDrag = (
    e: React.PointerEvent,
    slotKey: InstagramOverlaySlotKey,
    mode: 'move' | 'scale' | 'width'
  ) => {
    e.preventDefault();
    e.stopPropagation();
    dragCleanupRef.current?.();
    const stageEl = previewStageRef.current;
    if (!stageEl) return;
    const rect = stageEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    setSelectedOverlayKey(slotKey);
    setDragMode(mode);

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const initial = sanitizeInstagramOverlayLayout(configRef.current.overlayLayout)[slotKey];
    const minScale = slotKey === 'logo' ? 0.45 : 0.55;
    const maxScale = slotKey === 'logo' ? 2.2 : 1.85;

    const handleMove = (moveEvent: PointerEvent) => {
      const dxPx = moveEvent.clientX - startClientX;
      const dyPx = moveEvent.clientY - startClientY;

      if (mode === 'move') {
        const rawX = Math.max(0, Math.min(100, initial.x + (dxPx / rect.width) * 100));
        const rawY = Math.max(0, Math.min(100, initial.y + (dyPx / rect.height) * 100));
        const nearCenter = Math.abs(rawX - 50) <= 1.5;
        setSnapCenterX(nearCenter);
        const finalX = nearCenter ? 50 : Math.round(rawX * 10) / 10;
        const finalY = Math.round(rawY * 10) / 10;
        onUpdateConfig({
          overlayLayout: {
            [slotKey]: { x: finalX, y: finalY },
          },
        });
      } else if (mode === 'scale') {
        const delta = (dxPx / rect.width + dyPx / rect.height) * 1.45;
        const nextScale = Math.max(minScale, Math.min(maxScale, initial.scale + delta));
        onUpdateConfig({
          overlayLayout: {
            [slotKey]: { scale: Math.round(nextScale * 100) / 100 },
          },
        });
      } else if (mode === 'width' && slotKey !== 'logo') {
        const baseW = initial.widthPct ?? 89;
        const deltaW = (dxPx / rect.width) * 200;
        const nextW = Math.max(40, Math.min(96, Math.round(baseW + deltaW)));
        onUpdateConfig({
          overlayLayout: {
            [slotKey]: { widthPct: nextW },
          },
        });
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      if (dragCleanupRef.current === cleanup) {
        dragCleanupRef.current = null;
      }
    };

    const handleUp = () => {
      setDragMode(null);
      setSnapCenterX(false);
      cleanup();
    };

    dragCleanupRef.current = cleanup;
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  // Render crisp 9:16 live preview canvas reflecting exact Instagram Live broadcast
  useEffect(() => {
    let rafId = 0;
    let lastDraw = 0;
    let cachedCanvas: HTMLCanvasElement | null = null;
    let cachedCtx: CanvasRenderingContext2D | null = null;

    const render = (now: number) => {
      if (!document.hidden && now - lastDraw >= 33) {
        lastDraw = now;
        const canvas = previewCanvasRef.current;
        if (canvas) {
          if (canvas !== cachedCanvas) {
            cachedCanvas = canvas;
            cachedCtx = canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d');
          }
          if (cachedCtx) {
            const sourceBroadcast = broadcastCanvasElRef.current;
            if (isStreamingRef.current && sourceBroadcast) {
              cachedCtx.drawImage(sourceBroadcast, 0, 0, IG_LIVE_WIDTH, IG_LIVE_HEIGHT);
            } else {
              drawInstagramLiveFrame({
                ctx: cachedCtx,
                width: IG_LIVE_WIDTH,
                height: IG_LIVE_HEIGHT,
                videoEl: activeVideoElRef.current,
                fallbackImgEl: fallbackImgElRef.current,
                logoImgEl: logoImgElRef.current,
                config: configRef.current,
                liveState: liveStateRef.current,
                studioArt: activeStudioArtRef.current,
                studioArtStartedAtMs: activeStudioArtStartedRef.current,
                studioArtAsOverlay: activeStudioOverlayRef.current,
                pixConfig: pixConfigRef.current,
                instagramConfig: igConfigRef.current,
              });
            }
          }
        }
      }
      rafId = window.requestAnimationFrame(render);
    };
    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Poll real incoming camera dimensions for discreet preview metadata
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const v = activeVideoElRef.current;
      const img = fallbackImgElRef.current;
      if (v && v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
        setVideoDims((prev) =>
          prev && prev.w === v.videoWidth && prev.h === v.videoHeight
            ? prev
            : { w: v.videoWidth, h: v.videoHeight }
        );
      } else if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
        setVideoDims((prev) =>
          prev && prev.w === img.naturalWidth && prev.h === img.naturalHeight
            ? prev
            : { w: img.naturalWidth, h: img.naturalHeight }
        );
      } else {
        setVideoDims((prev) => (prev === null ? prev : null));
      }
    }, 800);
    return () => window.clearInterval(id);
  }, []);

  const isLive = status.state === 'live';
  const isStarting = status.state === 'starting' || status.state === 'reconnecting';
  const phone1Ready =
    phone1ReadyProp ??
    (feedStatus.slots
      ? Boolean(feedStatus.slots['remote-1']?.active)
      : feedStatus.active && feedStatus.source === 'remote');
  const phone2Ready =
    phone2ReadyProp ??
    (feedStatus.slots ? Boolean(feedStatus.slots['remote-2']?.active) : false);
  const selectedIsRemote2 =
    config.videoSource === 'remote-2' ||
    (config.videoSource === 'remote' && !phone1Ready && phone2Ready);
  const selectedPhoneLabel = selectedIsRemote2 ? 'Celular 2' : 'Celular 1';
  const phoneReady = selectedIsRemote2 ? phone2Ready : phone1Ready;
  const activeSlotTransport = selectedIsRemote2
    ? (phone2TransportProp ?? phoneTransport)
    : (phone1TransportProp ?? phoneTransport);
  const currentSceneMode = config.sceneMode ?? 'camera';
  const canStart = Boolean(config.rtmpUrl.trim() && config.streamKey.trim());

  const handleToggleBroadcast = async () => {
    if (isLive) {
      setConfirmingStop(true);
      return;
    }
    setBusyAction(true);
    try {
      if (isStarting) {
        await onStopLive();
      } else {
        await onStartLive();
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmStopLive = async () => {
    setConfirmingStop(false);
    setBusyAction(true);
    try {
      await onStopLive();
    } finally {
      setBusyAction(false);
    }
  };

  const handleRunSignalTest = async () => {
    setTestingSignal(true);
    try {
      await onTestSignal();
    } finally {
      setTestingSignal(false);
    }
  };

  const overlayOptions: Array<{
    key: keyof InstagramLiveOverlays;
    label: string;
    desc: string;
    icon: typeof BookOpen;
  }> = [
    { key: 'bible', label: 'Versículos', desc: 'Texto bíblico e referência', icon: BookOpen },
    { key: 'song', label: 'Letras', desc: 'Estrofes de louvor no ar', icon: Music },
    { key: 'outline', label: 'Esboço', desc: 'Blocos da pregação', icon: Layers },
    { key: 'lowerThird', label: 'Avisos', desc: 'Faixa de recados no topo', icon: Megaphone },
    { key: 'logo', label: 'Logo', desc: 'Marca discreta no canto', icon: Shield },
    { key: 'pix', label: 'PIX', desc: 'Chave de dízimos e ofertas', icon: QrCode },
  ];

  const vuPercent = Math.min(100, Math.round(audioLevel * 100));

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-studio-bg">
      {/* Header Strip */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-studio-border bg-studio-surface px-6 py-3.5">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              isLive
                ? 'bg-rose-500/20 text-rose-500'
                : 'bg-pink-500/15 text-pink-500'
            }`}
          >
            <Instagram className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-studio-text">Live Instagram (Vertical 9:16)</h1>
              {isLive && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                  NO AR · {formatLiveDuration(status.elapsedSeconds)}
                </span>
              )}
              {status.state === 'reconnecting' && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Reconectando...
                </span>
              )}
            </div>
            <p className="text-xs text-studio-muted">
              Câmera exclusiva para a transmissão no Instagram — nunca vai para o telão da igreja.
            </p>
          </div>
        </div>

        {confirmingStop ? (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-500/15 px-3 py-1.5">
            <span className="text-xs font-semibold text-rose-800 dark:text-rose-200">
              Encerrar a transmissão agora?
            </span>
            <button
              type="button"
              onClick={() => setConfirmingStop(false)}
              className="h-8 rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text hover:bg-studio-elevated"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={busyAction}
              onClick={() => void handleConfirmStopLive()}
              className="flex h-8 items-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              <Square className="h-3 w-3 fill-current" />
              Encerrar
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void handleToggleBroadcast()}
            disabled={busyAction || (!isLive && !isStarting && (!canStart || !isDesktopApp))}
            className={`flex h-10 items-center gap-2 rounded-xl px-5 text-xs font-bold text-white shadow-sm transition-colors disabled:opacity-45 ${
              isLive || isStarting
                ? 'bg-rose-600 hover:bg-rose-500'
                : 'bg-pink-600 hover:bg-pink-500'
            }`}
          >
            {busyAction || status.state === 'starting' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isLive || isStarting ? (
              <Square className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Radio className="h-4 w-4" />
            )}
            {isLive
              ? 'Encerrar Live'
              : isStarting
                ? 'Parar Conexão'
                : 'Iniciar Live no Instagram'}
          </button>
        )}
      </div>

      {/* Main Scrollable Content */}
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
          {/* Left Column: True 9:16 Live Preview */}
          <div className="flex flex-col gap-3">
            <div className="rounded-xl border border-studio-border bg-studio-surface p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-studio-text">
                  Prévia da Live (720×1280 HD)
                </span>
                <span className="flex items-center gap-1 whitespace-nowrap text-[10px] font-medium text-studio-muted">
                  <Move className="h-3 w-3 text-pink-500" />
                  Arraste livremente
                </span>
              </div>

              <div
                ref={previewStageRef}
                className="relative mx-auto aspect-[9/16] w-full max-w-[300px] select-none overflow-hidden rounded-xl border border-studio-border bg-black shadow-lg"
              >
                <canvas
                  ref={previewCanvasRef}
                  width={IG_LIVE_WIDTH}
                  height={IG_LIVE_HEIGHT}
                  className="pointer-events-none h-full w-full object-contain"
                />

                {/* Vertical center alignment guide shown only when snapping near 50% */}
                {dragMode === 'move' && snapCenterX && (
                  <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-pink-400/80" />
                )}

                {/* Interactive Overlay Handles (Primary, Lower-third Notice, Logo) */}
                {(
                  [
                    { key: 'primary', label: 'Texto Principal', allowWidth: true },
                    { key: 'lowerThird', label: 'Aviso', allowWidth: true },
                    { key: 'logo', label: 'Logo', allowWidth: false },
                  ] as const
                ).map(({ key, label, allowWidth }) => {
                  const box = overlayBoxes[key];
                  const isSelected = selectedOverlayKey === key;
                  if (!box.active && !isSelected) return null;

                  return (
                    <div
                      key={key}
                      role="button"
                      tabIndex={0}
                      onPointerDown={(e) => beginOverlayDrag(e, key, 'move')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedOverlayKey(key);
                        }
                      }}
                      title={`${label} — arraste para mover ou use as alças para redimensionar`}
                      style={{
                        left: `${box.xPct}%`,
                        top: `${box.yPct}%`,
                        width: `${box.wPct}%`,
                        height: `${box.hPct}%`,
                      }}
                      className={`group absolute cursor-grab rounded-lg transition-colors active:cursor-grabbing ${
                        isSelected
                          ? 'z-20 border border-pink-400 bg-pink-500/10'
                          : 'z-10 border border-transparent hover:border-white/50 hover:bg-white/5'
                      } ${!box.active && isSelected ? 'border-dashed bg-slate-900/55' : ''}`}
                    >
                      {!box.active && isSelected && (
                        <div className="pointer-events-none flex h-full w-full items-center justify-center px-2 text-center text-[10px] font-semibold text-pink-200">
                          Prévia · {label}
                        </div>
                      )}

                      {isSelected && (
                        <div
                          className={`pointer-events-none absolute left-0 flex items-center gap-1 whitespace-nowrap rounded bg-pink-600 px-1.5 py-0.5 text-[9px] font-bold text-white shadow ${
                            box.yPct < 5 ? 'top-1 left-1' : '-top-5 left-0'
                          }`}
                        >
                          {label}
                        </div>
                      )}

                      {isSelected && allowWidth && (
                        <div
                          onPointerDown={(e) => beginOverlayDrag(e, key, 'width')}
                          title="Arraste para ajustar largura do cartão"
                          className="absolute -right-1.5 top-1/2 h-5 w-2.5 -translate-y-1/2 cursor-ew-resize rounded-sm border border-pink-300 bg-pink-600 shadow"
                        />
                      )}

                      {isSelected && (
                        <div
                          onPointerDown={(e) => beginOverlayDrag(e, key, 'scale')}
                          title="Arraste para aumentar ou diminuir"
                          className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border border-white bg-pink-500 shadow"
                        />
                      )}
                    </div>
                  );
                })}

                {isLive && (
                  <div className="pointer-events-none absolute left-2.5 top-2.5 z-30 flex items-center gap-1.5 rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                    AO VIVO
                  </div>
                )}
              </div>

              {/* 1-Click Scene Switcher */}
              <div className="mt-3 grid grid-cols-3 gap-1 rounded-lg bg-studio-bg p-1">
                {(
                  [
                    { id: 'camera', label: 'Câmera' },
                    { id: 'camera-art', label: 'Câmera + Arte' },
                    { id: 'standby', label: 'Espera / Arte' },
                  ] as const
                ).map((item) => {
                  const active = currentSceneMode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onUpdateConfig({ sceneMode: item.id });
                        if (item.id === 'camera-art') onToggleStudioArtOverlay?.(true);
                        else if (item.id === 'standby') onToggleStudioArtOverlay?.(false);
                      }}
                      className={`h-8 whitespace-nowrap rounded-md px-1.5 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-pink-600 text-white shadow-sm'
                          : 'text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {/* Unboxed real camera resolution & connection metadata */}
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-studio-muted tabular-nums">
                <span>
                  {videoDims ? `${videoDims.w}×${videoDims.h}` : 'Sem sinal de câmera'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isRemoteVideoSource(config.videoSource)
                    ? phoneReady
                      ? activeSlotTransport === 'webrtc'
                        ? `${selectedPhoneLabel} · Fluido`
                        : `${selectedPhoneLabel} · Reserva`
                      : `${selectedPhoneLabel} · Espera`
                    : localCameraActive
                      ? 'Câmera PC'
                      : 'Espera automática'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{config.audioMuted ? 'Áudio mudo' : hasAudioSignal ? 'Áudio ativo' : 'Aguardando áudio'}</span>
              </div>

              <div className="mt-2.5 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ fit: config.fit === 'cover' ? 'contain' : 'cover' })}
                  className="flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-3 text-[11px] font-medium text-studio-body hover:text-studio-text"
                >
                  {config.fit === 'cover' ? (
                    <>
                      <Maximize2 className="h-3 w-3 text-pink-500" />
                      Preencher
                    </>
                  ) : (
                    <>
                      <Minimize2 className="h-3 w-3 text-pink-500" />
                      Inteira
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ mirror: !config.mirror })}
                  className={`flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-medium transition-colors ${
                    config.mirror
                      ? 'border-pink-500/60 bg-pink-500/15 text-pink-700 dark:text-pink-300'
                      : 'border-studio-border bg-studio-bg text-studio-body hover:text-studio-text'
                  }`}
                >
                  <FlipHorizontal2 className="h-3 w-3" />
                  Espelhar
                </button>
              </div>
            </div>

            {isLive && (
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-center">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-rose-700 dark:text-rose-300">
                    Tempo
                  </div>
                  <div className="font-mono text-xs font-bold text-studio-text tabular-nums">
                    {formatLiveDuration(status.elapsedSeconds)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-rose-700 dark:text-rose-300">
                    Bitrate
                  </div>
                  <div className="font-mono text-xs font-bold text-studio-text tabular-nums">
                    {status.bitrateKbps > 0 ? `${status.bitrateKbps}k` : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-rose-700 dark:text-rose-300">
                    FPS
                  </div>
                  <div className="font-mono text-xs font-bold text-studio-text tabular-nums">
                    {status.fps > 0 ? status.fps : '—'}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Controls */}
          <div className="space-y-4">
            {/* Desktop / Error Banners */}
            {!isDesktopApp && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/45 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <div>
                  A transmissão direta via RTMPS roda no <strong>aplicativo Windows (.exe)</strong> com FFmpeg embutido. Aqui você já pode visualizar e preparar toda a cena vertical e overlays.
                </div>
              </div>
            )}

            {isLive && isRemoteVideoSource(config.videoSource) && !phoneReady && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/50 bg-amber-500/15 p-3.5 text-xs text-amber-950 dark:text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <strong>{selectedPhoneLabel} sem fio desconectado.</strong> A Live mudou automaticamente para a tela de espera da igreja para evitar tela preta e retomará o vídeo assim que o celular voltar.
                </div>
              </div>
            )}

            {isLive && (config.audioMuted || audioSilenceWarning) && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/50 bg-amber-500/15 p-3.5 text-xs text-amber-950 dark:text-amber-200">
                <MicOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  {config.audioMuted ? (
                    <>
                      <strong>Áudio da Live está MUDO.</strong> Ative o som na seção de áudio para o público ouvir o culto.
                    </>
                  ) : (
                    <>
                      <strong>Sem sinal de áudio há mais de 6 segundos.</strong> Confira se o microfone ou a mesa de som está ligada e chegando sinal no medidor.
                    </>
                  )}
                </div>
              </div>
            )}

            {status.error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/45 bg-rose-500/10 p-3.5 text-xs text-rose-900 dark:text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <div>{status.error}</div>
              </div>
            )}

            {/* Quick Pre-Service Diagnostics Card */}
            <section className="rounded-xl border border-studio-border bg-studio-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-studio-text">
                    Diagnóstico Rápido
                  </h2>
                  <p className="text-[11px] text-studio-muted">
                    Verifique tudo antes de abrir a transmissão.
                    {igPreviewViewers > 0 && ' · Prévia aberta no celular'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={testingSignal}
                  onClick={() => void handleRunSignalTest()}
                  className="flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-3 text-[11px] font-semibold text-studio-text hover:bg-studio-elevated disabled:opacity-50"
                >
                  {testingSignal && <Loader2 className="h-3 w-3 animate-spin" />}
                  Testar câmera e áudio
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  {
                    label: 'Motor .exe',
                    ok: isDesktopApp && status.ffmpegAvailable,
                    detail: isDesktopApp && status.ffmpegAvailable ? 'FFmpeg pronto' : 'Use o .exe',
                  },
                  {
                    label: 'Vídeo',
                    ok: isRemoteVideoSource(config.videoSource) ? phoneReady : localCameraActive,
                    detail:
                      isRemoteVideoSource(config.videoSource)
                        ? phoneReady
                          ? activeSlotTransport === 'webrtc'
                            ? `${selectedPhoneLabel} · OK`
                            : `${selectedPhoneLabel} · Res.`
                          : `${selectedPhoneLabel} Off`
                        : localCameraActive
                          ? 'Câmera PC OK'
                          : 'Desligada',
                  },
                  {
                    label: 'Áudio',
                    ok: !config.audioMuted && (hasAudioSignal || (config.audioSource === 'remote' && phoneHasAudio)),
                    detail: config.audioMuted
                      ? 'Mudo'
                      : hasAudioSignal
                        ? 'Sinal ativo'
                        : config.audioSource === 'remote' && phoneHasAudio
                          ? 'Mic conectado'
                          : 'Sem sinal',
                  },
                  {
                    label: 'Chave IG',
                    ok: canStart,
                    detail: canStart ? 'Configurada' : 'Pendente',
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`rounded-lg border px-2.5 py-2 ${
                      item.ok
                        ? 'border-emerald-500/35 bg-emerald-500/10'
                        : 'border-studio-border bg-studio-bg'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wider text-studio-muted">
                      <span>{item.label}</span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          item.ok ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                      />
                    </div>
                    <div
                      className={`mt-0.5 truncate text-[11px] font-semibold ${
                        item.ok
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-studio-body'
                      }`}
                    >
                      {item.detail}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 1. Instagram Live Producer RTMPS Settings */}
            <section className="rounded-xl border border-studio-border bg-studio-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-studio-text">
                    Conexão Instagram (Live Producer · RTMPS)
                  </h2>
                  <p className="mt-0.5 text-xs text-studio-muted">
                    Funciona em qualquer igreja com conta Profissional (Empresa ou Criador), sem precisar de app da Meta.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuideSteps((v) => !v)}
                  className="flex h-7 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-[11px] font-medium text-studio-body hover:text-studio-text"
                >
                  Como pegar a chave
                  {showGuideSteps ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              {showGuideSteps && (
                <ol className="mt-3 space-y-1.5 rounded-lg border border-studio-border bg-studio-bg p-3.5 text-xs text-studio-body">
                  <li>1. Acesse <strong>instagram.com</strong> no navegador com a conta profissional da igreja.</li>
                  <li>2. Clique em <strong>Criar (+)</strong> → <strong>Ao vivo</strong>.</li>
                  <li>3. Escolha o título, o público (<em>Prática</em> para testar ou <em>Público</em>) e avance.</li>
                  <li>4. Copie o <strong>URL da transmissão</strong> e a <strong>Chave</strong> abaixo e clique em <strong>Iniciar Live</strong>.</li>
                </ol>
              )}

              <div className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs text-studio-muted">URL do Servidor RTMPS</label>
                  <input
                    type="text"
                    value={config.rtmpUrl}
                    onChange={(e) => onUpdateConfig({ rtmpUrl: e.target.value })}
                    placeholder={IG_LIVE_DEFAULT_RTMP_URL}
                    disabled={isLive}
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-xs text-studio-text placeholder-studio-subtle focus:border-pink-500 focus:outline-none disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-studio-muted">
                    Chave de Transmissão (mantenha em sigilo)
                  </label>
                  <div className="relative">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={config.streamKey}
                      onChange={(e) => onUpdateConfig({ streamKey: e.target.value })}
                      placeholder="Cole aqui a chave gerada pelo Instagram Live Producer"
                      disabled={isLive}
                      className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg pl-3 pr-10 font-mono text-xs text-studio-text placeholder-studio-subtle focus:border-pink-500 focus:outline-none disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      title={showKey ? 'Ocultar chave' : 'Mostrar chave'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-studio-muted hover:text-studio-text"
                    >
                      {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* 2. Video & Audio Sources (Independent PC / Wi-Fi Phone) */}
            <section className="rounded-xl border border-studio-border bg-studio-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-studio-text">Câmera e Áudio</h2>
                <button
                  type="button"
                  onClick={onOpenPhoneQrHttps}
                  className="flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-3 text-[11px] font-semibold text-studio-body hover:text-studio-text"
                >
                  <QrCode className="h-3.5 w-3.5 text-emerald-500" />
                  Conectar Celular (HTTPS)
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Video Source Selector */}
                <div className="space-y-2.5 rounded-xl border border-studio-border bg-studio-bg p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-studio-text">
                      <Video className="h-3.5 w-3.5 text-pink-500" />
                      Origem do Vídeo
                    </span>
                    <span
                      className={`text-[10px] font-semibold ${
                        isRemoteVideoSource(config.videoSource)
                          ? phoneReady
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-studio-muted'
                          : localCameraActive
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-studio-muted'
                      }`}
                    >
                      {isRemoteVideoSource(config.videoSource)
                        ? phoneReady
                          ? `${selectedPhoneLabel} ativo`
                          : `Aguardando ${selectedPhoneLabel}`
                        : localCameraActive
                          ? 'Câmera PC ligada'
                          : 'Desligada'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ videoSource: 'local' })}
                      className={`flex h-9 items-center justify-center gap-1 rounded-lg border px-1.5 text-[11px] font-semibold transition-colors ${
                        config.videoSource === 'local'
                          ? 'border-pink-500 bg-pink-500/15 text-pink-700 dark:text-pink-300'
                          : 'border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          localCameraActive ? 'bg-blue-500' : 'bg-studio-subtle/50'
                        }`}
                      />
                      <span className="truncate">PC</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ videoSource: 'remote-1' })}
                      className={`flex h-9 items-center justify-center gap-1 rounded-lg border px-1.5 text-[11px] font-semibold transition-colors ${
                        config.videoSource === 'remote-1' ||
                        (config.videoSource === 'remote' && !selectedIsRemote2)
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          phone1Ready ? 'bg-emerald-500' : 'bg-studio-subtle/50'
                        }`}
                      />
                      <span className="truncate">Celular 1</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ videoSource: 'remote-2' })}
                      className={`flex h-9 items-center justify-center gap-1 rounded-lg border px-1.5 text-[11px] font-semibold transition-colors ${
                        config.videoSource === 'remote-2' ||
                        (config.videoSource === 'remote' && selectedIsRemote2)
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          phone2Ready ? 'bg-emerald-500' : 'bg-studio-subtle/50'
                        }`}
                      />
                      <span className="truncate">Celular 2</span>
                    </button>
                  </div>

                  {config.videoSource === 'local' && (
                    <div className="space-y-2 pt-1">
                      {localCameraError && (
                        <p className="text-[11px] text-rose-500">{localCameraError}</p>
                      )}
                      {localVideoDevices.length > 0 && (
                        <select
                          value={config.localVideoDeviceId}
                          onChange={(e) => {
                            const id = e.target.value;
                            onUpdateConfig({ localVideoDeviceId: id });
                            if (localCameraActive) void onStartLocalCamera(id);
                          }}
                          className="h-8 w-full rounded-lg border border-studio-border bg-studio-surface px-2.5 text-xs text-studio-text focus:border-pink-500 focus:outline-none"
                        >
                          <option value="">Câmera padrão do PC</option>
                          {localVideoDevices.map((d, i) => (
                            <option key={d.deviceId || i} value={d.deviceId}>
                              {d.label || `Câmera ${i + 1}`}
                            </option>
                          ))}
                        </select>
                      )}
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={localCameraStarting}
                          onClick={() =>
                            localCameraActive
                              ? onStopLocalCamera()
                              : void onStartLocalCamera(config.localVideoDeviceId || undefined)
                          }
                          className={`flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            localCameraActive
                              ? 'border border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25'
                              : 'bg-blue-600 text-white hover:bg-blue-500'
                          }`}
                        >
                          {localCameraStarting ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : localCameraActive ? (
                            <VideoOff className="h-3.5 w-3.5" />
                          ) : (
                            <Video className="h-3.5 w-3.5" />
                          )}
                          {localCameraActive ? 'Desligar câmera PC' : 'Ligar câmera do PC'}
                        </button>
                      </div>
                    </div>
                  )}

                  {failoverNotice && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
                      <span>{failoverNotice}</span>
                      {onClearFailoverNotice && (
                        <button
                          type="button"
                          onClick={onClearFailoverNotice}
                          aria-label="Fechar aviso"
                          className="rounded p-0.5 hover:bg-amber-500/20"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}

                  {/* Dual-Phone Health Monitor & Manual Slot Reconnect */}
                  <div className="space-y-1 border-t border-studio-border/60 pt-2 text-[11px]">
                    {(
                      [
                        {
                          slot: 'remote-1' as const,
                          label: 'Celular 1',
                          ready: phone1Ready,
                          transport: phone1TransportProp ?? (selectedIsRemote2 ? 'none' : phoneTransport),
                          hasAudio: phone1HasAudioProp ?? (feedStatus.slots?.['remote-1']?.hasAudio ?? false),
                          ageMs: phone1LastFrameAgeMs,
                        },
                        {
                          slot: 'remote-2' as const,
                          label: 'Celular 2',
                          ready: phone2Ready,
                          transport: phone2TransportProp ?? (selectedIsRemote2 ? phoneTransport : 'none'),
                          hasAudio: phone2HasAudioProp ?? (feedStatus.slots?.['remote-2']?.hasAudio ?? false),
                          ageMs: phone2LastFrameAgeMs,
                        },
                      ] as const
                    ).map((item) => {
                      const stale = item.ready && Number.isFinite(item.ageMs) && item.ageMs > 3200;
                      const transportLabel =
                        item.transport === 'webrtc'
                          ? 'WebRTC'
                          : item.transport === 'mjpeg'
                            ? 'MJPEG'
                            : 'Sem sinal';
                      return (
                        <div
                          key={item.slot}
                          className="flex items-center justify-between gap-2 text-studio-muted"
                        >
                          <div className="min-w-0 truncate tabular-nums">
                            <span className="font-semibold text-studio-text">{item.label}</span>
                            {' · '}
                            {!item.ready ? (
                              <span>Offline</span>
                            ) : stale ? (
                              <span className="text-amber-600 dark:text-amber-400">
                                Sinal travado ({Math.round(item.ageMs / 1000)}s)
                              </span>
                            ) : (
                              <span className="text-emerald-600 dark:text-emerald-400">
                                {transportLabel}
                                {item.hasAudio ? ' · Áudio ok' : ''}
                              </span>
                            )}
                          </div>
                          {onReconnectSlot && (item.ready || config.videoSource === item.slot) && (
                            <button
                              type="button"
                              onClick={() => onReconnectSlot(item.slot)}
                              title={`Reconectar ${item.label}`}
                              aria-label={`Reconectar ${item.label}`}
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text"
                            >
                              <RefreshCw className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}

                    <label className="flex cursor-pointer items-center justify-between gap-2 pt-1 text-[11px] text-studio-body">
                      <span>Troca automática se o sinal cair</span>
                      <input
                        type="checkbox"
                        checked={Boolean(config.autoFailover)}
                        onChange={(e) => onUpdateConfig({ autoFailover: e.target.checked })}
                        className="h-4 w-4 accent-emerald-500"
                      />
                    </label>
                  </div>

                  {isRemoteVideoSource(config.videoSource) && !phoneReady && (
                    <p className="pt-1 text-[11px] text-studio-muted">
                      No celular, abra a aba <strong>Live Instagram</strong> pelo link HTTPS, selecione <strong>{selectedPhoneLabel}</strong> e ligue a câmera.
                    </p>
                  )}
                  {phone1Ready && phone2Ready && (
                    <p className="pt-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      Os 2 celulares estão conectados — alterne instantaneamente sem reconectar.
                    </p>
                  )}
                </div>

                {/* Audio Source Selector + VU + Gain + Delay */}
                <div className="space-y-2.5 rounded-xl border border-studio-border bg-studio-bg p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-studio-text">
                      <Mic className="h-3.5 w-3.5 text-pink-500" />
                      Origem do Áudio
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ audioMuted: !config.audioMuted })}
                      className={`flex h-6 items-center gap-1 rounded px-2 text-[10px] font-bold transition-colors ${
                        config.audioMuted
                          ? 'bg-rose-600 text-white'
                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {config.audioMuted ? (
                        <>
                          <MicOff className="h-3 w-3" /> Mudo
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3 w-3" /> Ativo
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ audioSource: 'local' })}
                      className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                        config.audioSource === 'local'
                          ? 'border-pink-500 bg-pink-500/15 text-pink-700 dark:text-pink-300'
                          : 'border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      <Mic className="h-3.5 w-3.5" />
                      Mesa / PC
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ audioSource: 'remote' })}
                      className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                        config.audioSource === 'remote'
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      <Wifi className="h-3.5 w-3.5" />
                      Celular Wi-Fi
                    </button>
                  </div>

                  {config.audioSource === 'local' && (
                    <div className="flex items-center gap-1.5">
                      <select
                        value={config.localAudioDeviceId}
                        onChange={(e) => onUpdateConfig({ localAudioDeviceId: e.target.value })}
                        className="h-8 flex-1 rounded-lg border border-studio-border bg-studio-surface px-2.5 text-xs text-studio-text focus:border-pink-500 focus:outline-none"
                      >
                        <option value="">Microfone / entrada padrão</option>
                        {localAudioDevices.map((d, i) => (
                          <option key={d.deviceId || i} value={d.deviceId}>
                            {d.label || `Entrada de áudio ${i + 1}`}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={onRefreshDevices}
                        title="Atualizar lista de dispositivos"
                        className="h-8 rounded-lg border border-studio-border bg-studio-surface px-2 text-[11px] text-studio-muted hover:text-studio-text"
                      >
                        ↻
                      </button>
                    </div>
                  )}

                  {config.audioSource === 'remote' && (
                    <p className="text-[11px] text-studio-muted">
                      {phoneHasAudio
                        ? 'Microfone do celular conectado via Wi-Fi.'
                        : 'Ative “Enviar áudio do celular” na aba Live Instagram do celular.'}
                    </p>
                  )}

                  {/* Live VU meter */}
                  <div className="h-2 w-full overflow-hidden rounded-full bg-studio-surface">
                    <div
                      className={`h-full transition-all duration-75 ${
                        config.audioMuted
                          ? 'bg-studio-subtle'
                          : vuPercent > 82
                            ? 'bg-rose-500'
                            : vuPercent > 55
                              ? 'bg-amber-400'
                              : 'bg-emerald-500'
                      }`}
                      style={{ width: `${config.audioMuted ? 0 : vuPercent}%` }}
                    />
                  </div>

                  {/* Gain & Lip-sync delay */}
                  <div className="grid grid-cols-2 gap-3 pt-0.5 text-[11px]">
                    <label className="space-y-1">
                      <div className="flex justify-between text-studio-muted">
                        <span>Volume</span>
                        <span className="font-mono tabular-nums">
                          {Math.round(config.audioGain * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2}
                        step={0.05}
                        value={config.audioGain}
                        onChange={(e) => onUpdateConfig({ audioGain: Number(e.target.value) })}
                        className="w-full accent-pink-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="flex justify-between text-studio-muted">
                        <span>Atraso (ms)</span>
                        <span className="font-mono tabular-nums">{config.audioDelayMs}ms</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1000}
                        step={20}
                        value={config.audioDelayMs}
                        onChange={(e) => onUpdateConfig({ audioDelayMs: Number(e.target.value) })}
                        className="w-full accent-pink-500"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </section>

            {/* 3. Mirrored Projection Overlays & Per-Item Position/Scale Inspector */}
            <section className="rounded-xl border border-studio-border bg-studio-surface p-5">
              <div className="mb-3">
                <h2 className="text-sm font-bold text-studio-text">
                  Textos, Logo e Posição na Live
                </h2>
                <p className="mt-0.5 text-xs text-studio-muted">
                  Ative o que aparece sobre a câmera e arraste ou ajuste o tamanho e a posição de cada item livremente na prévia 9:16.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {overlayOptions.map(({ key, label, desc, icon: Icon }) => {
                  const enabled = Boolean(config.overlays[key]);
                  const mappedSlot: InstagramOverlaySlotKey =
                    key === 'lowerThird' ? 'lowerThird' : key === 'logo' ? 'logo' : 'primary';
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        onUpdateConfig({ overlays: { [key]: !enabled } });
                        setSelectedOverlayKey(mappedSlot);
                      }}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                        enabled
                          ? 'border-pink-500/70 bg-pink-500/12 text-studio-text'
                          : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      <div
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                          enabled ? 'bg-pink-600 text-white' : 'bg-studio-elevated text-studio-subtle'
                        }`}
                      >
                        {enabled ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-studio-text">{label}</div>
                        <div className="truncate text-[10px] text-studio-muted">{desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Per-Item Position & Scale Controls */}
              {(() => {
                const slotTabs: Array<{
                  key: InstagramOverlaySlotKey;
                  label: string;
                  hint: string;
                }> = [
                  {
                    key: 'primary',
                    label: 'Texto Principal',
                    hint: 'Versículos, letras, esboço e PIX',
                  },
                  { key: 'lowerThird', label: 'Avisos', hint: 'Faixa de recados da igreja' },
                  { key: 'logo', label: 'Logo', hint: 'Marca da igreja sobre a câmera' },
                ];
                const activeSlot = overlayLayout[selectedOverlayKey];
                const isLogoSlot = selectedOverlayKey === 'logo';
                const minScale = isLogoSlot ? 0.45 : 0.55;
                const maxScale = isLogoSlot ? 2.2 : 1.85;
                const activeTabMeta =
                  slotTabs.find((t) => t.key === selectedOverlayKey) ?? slotTabs[0];

                return (
                  <div className="mt-4 rounded-xl border border-studio-border bg-studio-bg p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-studio-border pb-3">
                      <div className="flex items-center gap-1 rounded-lg bg-studio-surface p-1">
                        {slotTabs.map((tab) => {
                          const isTabActive = selectedOverlayKey === tab.key;
                          const isLiveOnStage = overlayBoxes[tab.key].active;
                          return (
                            <button
                              key={tab.key}
                              type="button"
                              onClick={() => setSelectedOverlayKey(tab.key)}
                              className={`flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-[11px] font-semibold transition-colors shrink-0 ${
                                isTabActive
                                  ? 'bg-pink-600 text-white shadow-sm'
                                  : 'text-studio-muted hover:text-studio-text'
                              }`}
                            >
                              <span>{tab.label}</span>
                              {isLiveOnStage && (
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    isTabActive ? 'bg-white' : 'bg-emerald-500'
                                  }`}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateConfig({
                              overlayLayout: {
                                [selectedOverlayKey]:
                                  DEFAULT_INSTAGRAM_OVERLAY_LAYOUT[selectedOverlayKey],
                              },
                            })
                          }
                          className="flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-body hover:text-studio-text shrink-0"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Restaurar item
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateConfig({
                              overlayLayout: DEFAULT_INSTAGRAM_OVERLAY_LAYOUT,
                            })
                          }
                          className="flex h-7 items-center whitespace-nowrap rounded-md border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-muted hover:text-studio-text shrink-0"
                        >
                          Restaurar tudo
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-studio-muted">
                      <span>{activeTabMeta.hint}</span>
                      <span className="font-mono tabular-nums">
                        X {Math.round(activeSlot.x)}% · Y {Math.round(activeSlot.y)}% ·{' '}
                        {Math.round(activeSlot.scale * 100)}%
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="space-y-1 text-[11px]">
                        <div className="flex justify-between text-studio-muted">
                          <span>Tamanho</span>
                          <span className="font-mono text-studio-text tabular-nums">
                            {Math.round(activeSlot.scale * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={minScale}
                          max={maxScale}
                          step={0.05}
                          value={activeSlot.scale}
                          onChange={(e) =>
                            onUpdateConfig({
                              overlayLayout: {
                                [selectedOverlayKey]: { scale: Number(e.target.value) },
                              },
                            })
                          }
                          className="w-full accent-pink-500"
                        />
                      </label>

                      {!isLogoSlot && (
                        <label className="space-y-1 text-[11px]">
                          <div className="flex justify-between text-studio-muted">
                            <span>Largura do Cartão</span>
                            <span className="font-mono text-studio-text tabular-nums">
                              {Math.round(activeSlot.widthPct ?? 89)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={40}
                            max={96}
                            step={1}
                            value={activeSlot.widthPct ?? 89}
                            onChange={(e) =>
                              onUpdateConfig({
                                overlayLayout: {
                                  [selectedOverlayKey]: { widthPct: Number(e.target.value) },
                                },
                              })
                            }
                            className="w-full accent-pink-500"
                          />
                        </label>
                      )}

                      <label className="space-y-1 text-[11px]">
                        <div className="flex justify-between text-studio-muted">
                          <span>Posição Horizontal (X)</span>
                          <span className="font-mono text-studio-text tabular-nums">
                            {Math.round(activeSlot.x)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={0.5}
                          value={activeSlot.x}
                          onChange={(e) =>
                            onUpdateConfig({
                              overlayLayout: {
                                [selectedOverlayKey]: { x: Number(e.target.value) },
                              },
                            })
                          }
                          className="w-full accent-pink-500"
                        />
                      </label>

                      <label className="space-y-1 text-[11px]">
                        <div className="flex justify-between text-studio-muted">
                          <span>Posição Vertical (Y)</span>
                          <span className="font-mono text-studio-text tabular-nums">
                            {Math.round(activeSlot.y)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={0.5}
                          value={activeSlot.y}
                          onChange={(e) =>
                            onUpdateConfig({
                              overlayLayout: {
                                [selectedOverlayKey]: { y: Number(e.target.value) },
                              },
                            })
                          }
                          className="w-full accent-pink-500"
                        />
                      </label>
                    </div>

                    {/* Quick 1-click alignment anchors */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-studio-muted">
                        Alinhar:
                      </span>
                      {(
                        [
                          { label: 'Topo', patch: { y: 12 } },
                          { label: 'Centro V', patch: { y: 50 } },
                          { label: 'Rodapé', patch: { y: 88 } },
                          { label: 'Esquerda', patch: { x: 14 } },
                          { label: 'Centro H', patch: { x: 50 } },
                          { label: 'Direita', patch: { x: 86 } },
                        ] as const
                      ).map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() =>
                            onUpdateConfig({
                              overlayLayout: {
                                [selectedOverlayKey]: preset.patch,
                              },
                            })
                          }
                          className="h-7 whitespace-nowrap rounded-md border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-body hover:border-pink-500/60 hover:text-studio-text shrink-0"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </section>

            {/* 4. Published 9:16 Studio Arts (read-only live trigger) */}
            {onSelectStudioArt916 && (
              <section className="rounded-xl border border-studio-border bg-studio-surface p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-studio-text">
                      Artes 9:16 do Estúdio
                    </h2>
                    <p className="mt-0.5 text-xs text-studio-muted">
                      Telas disponibilizadas no Estúdio para exibir ao vivo na Live do Instagram (como pré-live, aviso ou PIX vertical).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeStudioArtId && (
                      <>
                        {onToggleStudioArtOverlay && (
                          <button
                            type="button"
                            onClick={() => onToggleStudioArtOverlay(!activeStudioArtAsOverlay)}
                            className="rounded-md border border-studio-border px-2.5 py-1 text-[11px] font-medium text-studio-body hover:border-pink-500 hover:text-studio-text"
                          >
                            {activeStudioArtAsOverlay ? 'Sobre câmera' : 'Tela cheia'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onSelectStudioArt916(null)}
                          className="rounded-md bg-rose-600/15 px-2.5 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-600/25"
                        >
                          Ocultar arte
                        </button>
                      </>
                    )}
                    {canOpenStudio && onOpenStudio && (
                      <button
                        type="button"
                        onClick={onOpenStudio}
                        className="rounded-md border border-studio-border px-2.5 py-1 text-[11px] font-medium text-studio-muted hover:text-studio-text"
                      >
                        Editar no Estúdio
                      </button>
                    )}
                  </div>
                </div>

                {publishedStudioArts916.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-studio-border px-3 py-3 text-xs text-studio-muted">
                    Nenhuma arte 9:16 disponibilizada ainda. Crie no Estúdio e clique em{' '}
                    <strong className="text-studio-text">Disponibilizar no programa</strong>.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {publishedStudioArts916.map((art) => {
                      const active = activeStudioArtId === art.id;
                      return (
                        <button
                          key={art.id}
                          type="button"
                          onClick={() => {
                            if (active) {
                              onSelectStudioArt916(null);
                              if (currentSceneMode === 'camera-art') {
                                onUpdateConfig({ sceneMode: 'camera' });
                              }
                            } else {
                              onSelectStudioArt916(art.id);
                              if (currentSceneMode === 'camera') {
                                onUpdateConfig({
                                  sceneMode: activeStudioArtAsOverlay ? 'camera-art' : 'standby',
                                });
                              }
                            }
                          }}
                          className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                            active
                              ? 'border-pink-500 bg-pink-500/15 text-studio-text'
                              : 'border-studio-border bg-studio-bg text-studio-body hover:border-pink-500/50'
                          }`}
                        >
                          <div className="truncate text-xs font-semibold text-studio-text">
                            {art.name}
                          </div>
                          <div className="mt-0.5 text-[10px] text-studio-muted">
                            {active ? 'No ar na Live · Clique p/ ocultar' : '9:16 · Mostrar na Live'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
