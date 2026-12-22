import { useEffect, useRef } from 'react';
import {
  Camera,
  FlipHorizontal2,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Monitor,
  MonitorOff,
  QrCode,
  Smartphone,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import type { LiveCameraState, MediaFitMode } from '../../types/worship';
import { LiveCameraView } from '../projector/LiveCameraView';

export interface CameraSlotStatus {
  active: boolean;
  source: 'remote-1' | 'remote-2' | 'local';
  label: string;
  hasAudio?: boolean;
  updatedAt: number;
  frameSeq: number;
}

export interface CameraFeedStatus {
  active: boolean;
  source: 'remote' | 'local';
  label: string;
  hasAudio?: boolean;
  updatedAt: number;
  frameSeq: number;
  slots?: {
    'remote-1': CameraSlotStatus;
    'remote-2': CameraSlotStatus;
    local: CameraSlotStatus;
  };
}

interface LiveCameraModalProps {
  liveCamera: LiveCameraState;
  feedStatus: CameraFeedStatus;
  localCameraActive: boolean;
  localCameraStarting: boolean;
  localCameraError: string | null;
  localCameraStream: MediaStream | null;
  localCameraDevices: MediaDeviceInfo[];
  selectedLocalCameraId: string;
  onStartLocalCamera: (deviceId?: string) => Promise<boolean>;
  onStopLocalCamera: () => void;
  onSetLiveCamera: (patch: Partial<LiveCameraState>) => void;
  onOpenPhoneQrHttps: () => void;
  onClose: () => void;
}

export function LiveCameraModal({
  liveCamera,
  feedStatus,
  localCameraActive,
  localCameraStarting,
  localCameraError,
  localCameraStream,
  localCameraDevices,
  selectedLocalCameraId,
  onStartLocalCamera,
  onStopLocalCamera,
  onSetLiveCamera,
  onOpenPhoneQrHttps,
  onClose,
}: LiveCameraModalProps) {
  const localPreviewRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const el = localPreviewRef.current;
    if (!el) return;
    if (localCameraStream && localCameraActive) {
      el.srcObject = localCameraStream;
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
    return () => {
      el.srcObject = null;
    };
  }, [localCameraStream, localCameraActive]);

  const phoneReady = feedStatus.active && feedStatus.source === 'remote';
  const isProjectingPhone = liveCamera.active && liveCamera.source === 'remote';
  const isProjectingLocal = liveCamera.active && liveCamera.source === 'local';

  const handleProjectPhone = () => {
    if (isProjectingPhone) {
      onSetLiveCamera({ active: false });
      return;
    }
    onSetLiveCamera({
      active: true,
      source: 'remote',
      sessionId: Date.now(),
    });
  };

  const handleProjectLocal = async () => {
    if (isProjectingLocal) {
      onSetLiveCamera({ active: false });
      return;
    }
    if (!localCameraActive) {
      const ok = await onStartLocalCamera(selectedLocalCameraId || undefined);
      if (!ok) return;
    }
    onSetLiveCamera({
      active: true,
      source: 'local',
      sessionId: Date.now(),
    });
  };

  const setFit = (fit: MediaFitMode) => {
    onSetLiveCamera({ fit });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-panel shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-studio-border bg-studio-surface px-5 py-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                liveCamera.active
                  ? 'bg-rose-500/20 text-rose-400'
                  : 'bg-blue-500/15 text-blue-400'
              }`}
            >
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-studio-text">Projeção de Câmera ao Vivo</h2>
                {liveCamera.active && (
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                    NO AR NO TELÃO
                  </span>
                )}
              </div>
              <p className="text-xs text-studio-muted">
                Projete a câmera do celular (Wi-Fi) ou webcam/captura do computador no telão.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de câmera ao vivo"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          {/* Active Output Banner */}
          {liveCamera.active && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/45 bg-rose-500/10 px-4 py-3">
              <div className="flex items-center gap-2.5 text-xs text-rose-900 dark:text-rose-100">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
                <span>
                  <strong className="text-studio-text">
                    {liveCamera.source === 'remote' ? 'Câmera do Celular' : 'Câmera do Computador'}
                  </strong>{' '}
                  está no telão em modo{' '}
                  <strong className="text-studio-text">
                    {liveCamera.mode === 'fullscreen' ? 'Tela Cheia' : 'Fundo com Letras'}
                  </strong>
                  .
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSetLiveCamera({ active: false })}
                className="flex h-8 items-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-rose-500"
              >
                <MonitorOff className="h-3.5 w-3.5" />
                Tirar do Telão
              </button>
            </div>
          )}

          {/* Projection Mode & Framing Controls */}
          <div className="rounded-xl border border-studio-border bg-studio-surface p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-studio-text">Como exibir no telão</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFit(liveCamera.fit === 'cover' ? 'contain' : 'cover')}
                  className="flex h-7 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-panel px-2.5 text-[11px] font-medium text-studio-body hover:border-studio-border hover:text-studio-text"
                >
                  {liveCamera.fit === 'cover' ? (
                    <>
                      <Maximize2 className="h-3 w-3 text-blue-400" />
                      Preencher Tela
                    </>
                  ) : (
                    <>
                      <Minimize2 className="h-3 w-3 text-blue-400" />
                      Ajustar Inteira
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onSetLiveCamera({ mirror: !liveCamera.mirror })}
                  className={`flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors ${
                    liveCamera.mirror
                      ? 'border-blue-500/60 bg-blue-600/20 text-blue-800 dark:text-blue-200'
                      : 'border-studio-border bg-studio-panel text-studio-body hover:border-studio-border hover:text-studio-text'
                  }`}
                >
                  <FlipHorizontal2 className="h-3 w-3" />
                  Espelhar
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onSetLiveCamera({ mode: 'fullscreen' })}
                className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                  liveCamera.mode === 'fullscreen'
                    ? 'border-blue-500/70 bg-blue-600/15 text-white'
                    : 'border-studio-border bg-studio-panel text-studio-body hover:border-studio-border'
                }`}
              >
                <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
                <div>
                  <div className="text-xs font-semibold">Câmera Tela Cheia</div>
                  <p className="mt-0.5 text-[11px] text-studio-muted">
                    Mostra somente o vídeo ao vivo ocupando o telão (ideal para batismo, palco ou salinha).
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSetLiveCamera({ mode: 'background' })}
                className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                  liveCamera.mode === 'background'
                    ? 'border-blue-500/70 bg-blue-600/15 text-white'
                    : 'border-studio-border bg-studio-panel text-studio-body hover:border-studio-border'
                }`}
              >
                <Layers className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
                <div>
                  <div className="text-xs font-semibold">Fundo ao Vivo com Letras</div>
                  <p className="mt-0.5 text-[11px] text-studio-muted">
                    Usa a câmera como plano de fundo e mantém letras de louvor e Bíblia visíveis por cima.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Two Camera Sources */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Source 1: Phone Camera over Wi-Fi */}
            <div className="flex flex-col justify-between rounded-xl border border-studio-border bg-studio-surface p-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Smartphone className="h-4 w-4 text-emerald-400" />
                    <h3 className="text-sm font-bold text-studio-text">Câmera do Celular (Wi-Fi)</h3>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                      phoneReady
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : 'bg-studio-elevated text-studio-muted'
                    }`}
                  >
                    {phoneReady ? 'Conectada' : 'Aguardando'}
                  </span>
                </div>

                <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-studio-border bg-studio-bg">
                  {phoneReady ? (
                    <>
                      <LiveCameraView
                        sessionId={`preview-phone`}
                        source="remote"
                        fit="cover"
                        mirror={Boolean(liveCamera.mirror)}
                        alt="Prévia da câmera do celular"
                      />
                      <div className="absolute left-2 top-2 flex items-center gap-1.5 rounded bg-emerald-600/90 px-2 py-0.5 text-[10px] font-bold text-white">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                        Sinal do Celular Ativo
                      </div>
                    </>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center p-4 text-center">
                      <Smartphone className="mb-2 h-8 w-8 text-studio-subtle" />
                      <p className="text-xs font-medium text-studio-body">
                        Nenhum celular transmitindo ainda
                      </p>
                      <p className="mt-1 text-[11px] text-studio-muted">
                        Escaneie o QR Code em HTTPS no celular, abra a aba <strong>Câmera</strong> e toque em <strong>Ligar</strong>.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-3 space-y-2">
                {phoneReady ? (
                  <button
                    type="button"
                    onClick={handleProjectPhone}
                    className={`flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-bold text-white transition-colors ${
                      isProjectingPhone
                        ? 'bg-rose-600 hover:bg-rose-500'
                        : 'bg-emerald-600 hover:bg-emerald-500'
                    }`}
                  >
                    {isProjectingPhone ? (
                      <>
                        <MonitorOff className="h-4 w-4" />
                        Tirar Celular do Telão
                      </>
                    ) : (
                      <>
                        <Monitor className="h-4 w-4" />
                        Projetar Câmera do Celular
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenPhoneQrHttps}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-xs font-bold text-white transition-colors hover:bg-blue-500"
                  >
                    <QrCode className="h-4 w-4" />
                    Abrir QR Code do Celular (HTTPS)
                  </button>
                )}
              </div>
            </div>

            {/* Source 2: Local PC Webcam / HDMI Capture Card */}
            <div className="flex flex-col justify-between rounded-xl border border-studio-border bg-studio-surface p-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Video className="h-4 w-4 text-blue-400" />
                    <h3 className="text-sm font-bold text-studio-text">Webcam / Captura do PC</h3>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                      localCameraActive
                        ? 'bg-blue-500/20 text-blue-700 dark:text-blue-300'
                        : 'bg-studio-elevated text-studio-muted'
                    }`}
                  >
                    {localCameraActive ? 'Ligada' : 'Desligada'}
                  </span>
                </div>

                {localCameraError && (
                  <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-800 dark:text-rose-200">
                    {localCameraError}
                  </div>
                )}

                <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-studio-border bg-studio-bg">
                  {localCameraActive ? (
                    <video
                      ref={localPreviewRef}
                      autoPlay
                      playsInline
                      muted
                      className={`h-full w-full object-cover ${liveCamera.mirror ? '-scale-x-100' : ''}`}
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center p-4 text-center">
                      <Video className="mb-2 h-8 w-8 text-studio-subtle" />
                      <p className="text-xs font-medium text-studio-body">
                        Webcam ou Placa de Captura USB/HDMI
                      </p>
                      <p className="mt-1 text-[11px] text-studio-muted">
                        A câmera do computador só é ativada quando você clicar abaixo.
                      </p>
                    </div>
                  )}
                </div>

                {localCameraActive && localCameraDevices.length > 1 && (
                  <select
                    value={selectedLocalCameraId}
                    onChange={(e) => void onStartLocalCamera(e.target.value)}
                    aria-label="Selecionar câmera do computador"
                    className="h-8 w-full rounded-lg border border-studio-border bg-studio-panel px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  >
                    {localCameraDevices.map((dev, idx) => (
                      <option key={dev.deviceId || idx} value={dev.deviceId}>
                        {dev.label || `Câmera do PC ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  disabled={localCameraStarting}
                  onClick={() => void handleProjectLocal()}
                  className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-xl text-xs font-bold text-white transition-colors disabled:opacity-60 ${
                    isProjectingLocal
                      ? 'bg-rose-600 hover:bg-rose-500'
                      : 'bg-blue-600 hover:bg-blue-500'
                  }`}
                >
                  {localCameraStarting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Ligando...
                    </>
                  ) : isProjectingLocal ? (
                    <>
                      <MonitorOff className="h-4 w-4" />
                      Tirar do Telão
                    </>
                  ) : (
                    <>
                      <Monitor className="h-4 w-4" />
                      {localCameraActive ? 'Projetar Câmera do PC' : 'Ligar e Projetar no Telão'}
                    </>
                  )}
                </button>

                {localCameraActive && (
                  <button
                    type="button"
                    onClick={onStopLocalCamera}
                    title="Desligar câmera do computador"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-studio-border bg-studio-panel text-rose-400 transition-colors hover:border-rose-500/50 hover:bg-rose-500/10"
                  >
                    <VideoOff className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
