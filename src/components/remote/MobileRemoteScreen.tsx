import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eraser,
  ExternalLink,
  EyeOff,
  FileText,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Layers,
  ListMusic,
  Loader2,
  Lock,
  Monitor,
  MonitorOff,
  Moon,
  Music,
  Pause,
  Play,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useUiPreferences } from '../../hooks/useUiPreferences';
import type { RemoteCommand, RemoteSnapshot, ServiceItem } from '../../types/worship';
import { RemoteBibleTab } from './RemoteBibleTab';
import { RemoteMoreTab } from './RemoteMoreTab';

type RemoteTab = 'live' | 'service' | 'songs' | 'bible' | 'camera' | 'more';
type ServiceSubTab = 'order' | 'outlines' | 'sermons';

interface OnlineLyricHit {
  id: string;
  trackName: string;
  artistName: string;
  plainLyrics: string;
}

function getServiceItemMeta(type: ServiceItem['type']) {
  switch (type) {
    case 'song':
      return { label: 'Música', icon: Music };
    case 'bible':
      return { label: 'Bíblia', icon: BookOpen };
    case 'outline':
      return { label: 'Esboço', icon: FileText };
    case 'sermon':
      return { label: 'Slides', icon: Layers };
    case 'media':
      return { label: 'Mídia', icon: ImageIcon };
    case 'pix':
      return { label: 'PIX', icon: QrCode };
    default:
      return { label: 'Item', icon: ListMusic };
  }
}

export function MobileRemoteScreen() {
  const { prefs: uiPrefs, toggleTheme } = useUiPreferences({ applyZoom: false });
  const initialPin = new URLSearchParams(window.location.search).get('pin') || '';
  const [pin, setPin] = useState(initialPin);
  const [pinInput, setPinInput] = useState(initialPin);
  const [pinError, setPinError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [snapshot, setSnapshot] = useState<RemoteSnapshot | null>(null);
  const [sending, setSending] = useState(false);

  const [activeTab, setActiveTab] = useState<RemoteTab>('live');
  const [desktopRightTab, setDesktopRightTab] = useState<Exclude<RemoteTab, 'live'>>('service');
  const [serviceSubTab, setServiceSubTab] = useState<ServiceSubTab>('order');

  // Songs tab state
  const [songMode, setSongMode] = useState<'library' | 'online'>('library');
  const [songSearch, setSongSearch] = useState('');
  const [onlineQuery, setOnlineQuery] = useState('');
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineResults, setOnlineResults] = useState<OnlineLyricHit[]>([]);

  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    document.title = 'Controle Remoto — Lumina Worship';
  }, []);

  const connectStream = useCallback((activePin: string) => {
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }
    if (activePin.length < 4) return;

    const es = new EventSource(
      `/api/remote/events?role=remote&pin=${encodeURIComponent(activePin)}`
    );
    esRef.current = es;

    es.onopen = () => {
      setConnected(true);
      setPinError(null);
    };

    es.addEventListener('snapshot', (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data) as RemoteSnapshot | null;
        if (data) setSnapshot(data);
        setConnected(true);
        setPinError(null);
      } catch {
        // ignore malformed event
      }
    });

    es.addEventListener('auth_error', () => {
      setConnected(false);
      setPinError('PIN inválido ou expirado. Escaneie o QR Code novamente.');
      es.close();
    });

    es.onerror = () => {
      setConnected(false);
    };
  }, []);

  useEffect(() => {
    if (pin.length >= 4) {
      connectStream(pin);
    }
    return () => {
      esRef.current?.close();
      esRef.current = null;
    };
  }, [pin, connectStream]);

  const sendCommand = useCallback(
    async (command: RemoteCommand) => {
      if (!pin || sending) return;
      setSending(true);
      try {
        const resp = await fetch('/api/remote/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin, command }),
        });
        if (resp.status === 401) {
          setPinError('PIN inválido. Confira o código na tela do operador.');
          setConnected(false);
        }
      } catch {
        setConnected(false);
      } finally {
        window.setTimeout(() => setSending(false), 75);
      }
    },
    [pin, sending]
  );

  const filteredSongs = useMemo(() => {
    const list = snapshot?.songs ?? [];
    const q = songSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) => s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q)
    );
  }, [snapshot?.songs, songSearch]);

  const handleSearchOnlineLyrics = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = onlineQuery.trim();
    if (q.length < 2) {
      setOnlineError('Digite ao menos 2 caracteres.');
      return;
    }
    setOnlineLoading(true);
    setOnlineError(null);
    try {
      const resp = await fetch(`/api/lyrics/search?q=${encodeURIComponent(q)}`);
      const data = (await resp.json()) as { results?: OnlineLyricHit[]; error?: string };
      if (!resp.ok) {
        setOnlineError(data.error || 'Não foi possível buscar letras online.');
        setOnlineResults([]);
      } else {
        const list = data.results ?? [];
        setOnlineResults(list);
        if (list.length === 0) setOnlineError('Nenhuma música encontrada.');
      }
    } catch {
      setOnlineError('Sem conexão com o servidor de letras.');
      setOnlineResults([]);
    } finally {
      setOnlineLoading(false);
    }
  };

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const [cameraProjectMode, setCameraProjectMode] = useState<'fullscreen' | 'background'>('fullscreen');
  const [remoteHttpsUrl, setRemoteHttpsUrl] = useState<string | null>(null);
  const [copiedHelper, setCopiedHelper] = useState<'flag' | 'origin' | null>(null);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraProjectingOnTelao = Boolean(snapshot?.liveCamera?.active);

  const isInsecureLanContext =
    typeof window !== 'undefined' &&
    !window.isSecureContext &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  const isCameraTabOpen = activeTab === 'camera' || desktopRightTab === 'camera';

  useEffect(() => {
    if (!isInsecureLanContext || !isCameraTabOpen || !pin) return;
    let cancelled = false;
    void fetch('/api/remote/info')
      .then((resp) => (resp.ok ? resp.json() : null))
      .then((data: { httpsPort?: number | null; httpsLanUrls?: string[] } | null) => {
        if (cancelled || !data) return;
        if (typeof data.httpsPort === 'number' && data.httpsPort > 0) {
          setRemoteHttpsUrl(
            `https://${window.location.hostname}:${data.httpsPort}/?mode=remote&pin=${encodeURIComponent(pin)}`
          );
        } else if (Array.isArray(data.httpsLanUrls) && data.httpsLanUrls.length > 0) {
          setRemoteHttpsUrl(
            `${data.httpsLanUrls[0]}/?mode=remote&pin=${encodeURIComponent(pin)}`
          );
        }
      })
      .catch(() => {
        // ignore discovery error
      });
    return () => {
      cancelled = true;
    };
  }, [isInsecureLanContext, isCameraTabOpen, pin]);

  const copyTextHelper = async (text: string, kind: 'flag' | 'origin') => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      }
      setCopiedHelper(kind);
      window.setTimeout(() => setCopiedHelper(null), 2000);
    } catch {
      // ignore copy failure
    }
  };

  const stopCamera = useCallback(() => {
    setCameraStream((prev) => {
      if (prev) prev.getTracks().forEach((t) => t.stop());
      return null;
    });
    setCameraActive(false);
    setCameraNotice(null);
    if (pin) {
      void fetch(`/api/camera/stop?source=remote&pin=${encodeURIComponent(pin)}`, {
        method: 'POST',
        keepalive: true,
      }).catch(() => {});
    }
    if (snapshot?.liveCamera?.active && snapshot.liveCamera.source === 'remote') {
      void sendCommand({ action: 'SET_LIVE_CAMERA', active: false });
    }
  }, [pin, sendCommand, snapshot?.liveCamera?.active, snapshot?.liveCamera?.source]);

  const startCamera = useCallback(
    async (opts?: { facing?: 'environment' | 'user'; deviceId?: string }) => {
      setCameraError(null);
      setCameraNotice(null);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        const isInsecure =
          typeof window !== 'undefined' &&
          !window.isSecureContext &&
          window.location.hostname !== 'localhost' &&
          window.location.hostname !== '127.0.0.1';
        setCameraError(
          isInsecure
            ? 'O navegador exige conexão segura (HTTPS) para abrir a câmera no celular. Acesse pelo link HTTPS do aplicativo.'
            : 'Este navegador não disponibilizou acesso à câmera (mediaDevices indisponível).'
        );
        return;
      }

      const targetFacing = opts?.facing ?? cameraFacing;
      const targetDeviceId = opts?.deviceId;

      setCameraStarting(true);
      try {
        // Release any active tracks first so switching cameras never hits NotReadableError
        if (cameraStream) {
          cameraStream.getTracks().forEach((t) => t.stop());
        }

        const primaryVideoConstraints: MediaTrackConstraints = targetDeviceId
          ? { deviceId: { exact: targetDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : {
              facingMode: { ideal: targetFacing },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            };

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: primaryVideoConstraints,
            audio: false,
          });
        } catch (primaryErr) {
          const errName = primaryErr instanceof DOMException ? primaryErr.name : '';
          if (
            errName === 'OverconstrainedError' ||
            errName === 'ConstraintNotSatisfiedError' ||
            errName === 'NotFoundError' ||
            errName === 'AbortError'
          ) {
            stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          } else {
            throw primaryErr;
          }
        }

        const activeTrack = stream.getVideoTracks()[0];
        const activeDeviceId = activeTrack?.getSettings?.().deviceId ?? '';

        setCameraStream(stream);
        setCameraActive(true);
        if (opts?.facing) setCameraFacing(opts.facing);
        if (activeDeviceId) setSelectedCameraId(activeDeviceId);

        if (typeof navigator.mediaDevices.enumerateDevices === 'function') {
          try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            setCameraDevices(devices.filter((d) => d.kind === 'videoinput'));
          } catch {
            // Device list is optional
          }
        }
      } catch (err) {
        setCameraActive(false);
        setCameraStream(null);
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          const inIframe = typeof window !== 'undefined' && window.self !== window.top;
          setCameraError(
            inIframe
              ? 'Esta prévia embutida não libera a câmera automaticamente. Abra o Controle Remoto em uma aba própria (ou pelo QR Code no celular) para autorizar a câmera ao tocar em Ligar.'
              : 'Permissão da câmera bloqueada pelo navegador. Clique no ícone de câmera/cadeado na barra de endereço para permitir o acesso e tente novamente.'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError('Nenhuma câmera foi detectada neste dispositivo.');
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setCameraError(
            'A câmera já está em uso por outro aplicativo ou outra aba. Feche o outro uso e tente novamente.'
          );
        } else if (name === 'SecurityError') {
          setCameraError(
            'O navegador bloqueou a câmera por política de segurança. Abra o aplicativo em uma página HTTPS.'
          );
        } else {
          setCameraError(
            `Não foi possível iniciar a câmera${err instanceof Error && err.message ? `: ${err.message}` : '.'}`
          );
        }
      } finally {
        setCameraStarting(false);
      }
    },
    [cameraFacing, cameraStream]
  );

  // Bind stream to <video> AFTER it mounts when cameraActive flips to true
  useEffect(() => {
    const videoEl = cameraVideoRef.current;
    if (!videoEl) return;
    if (cameraStream && cameraActive) {
      videoEl.srcObject = cameraStream;
      void videoEl.play().catch(() => {
        // Muted playsInline playback starts automatically on supported browsers
      });
    } else {
      videoEl.srcObject = null;
    }
  }, [cameraStream, cameraActive]);

  // Clean up tracks when stream changes or component unmounts
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [cameraStream]);

  // Continuously push adaptive JPEG frames to the local Lumina relay whenever phone camera is active
  useEffect(() => {
    if (!cameraActive || !cameraStream || !pin) return;
    let cancelled = false;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const frameUrl = `/api/camera/frame?source=remote&pin=${encodeURIComponent(pin)}&label=${encodeURIComponent('Celular (Wi-Fi)')}`;

    const captureBlob = (): Promise<Blob | null> =>
      new Promise((resolve) => {
        const video = cameraVideoRef.current;
        if (!video || !ctx || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
          resolve(null);
          return;
        }
        const maxWidth = 960;
        const scale = Math.min(1, maxWidth / video.videoWidth);
        const w = Math.max(2, Math.round(video.videoWidth * scale));
        const h = Math.max(2, Math.round(video.videoHeight * scale));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        ctx.drawImage(video, 0, 0, w, h);
        canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.74);
      });

    const pump = async () => {
      while (!cancelled) {
        const started = performance.now();
        try {
          const blob = await captureBlob();
          if (cancelled) break;
          if (blob && blob.size > 0) {
            await fetch(frameUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'image/jpeg' },
              body: blob,
            });
          }
        } catch {
          // Transient Wi-Fi blip — retry smoothly on next tick
        }
        const elapsed = performance.now() - started;
        const delay = Math.max(40, 66 - elapsed);
        await new Promise((r) => window.setTimeout(r, delay));
      }
    };

    void pump();

    return () => {
      cancelled = true;
      void fetch(`/api/camera/stop?source=remote&pin=${encodeURIComponent(pin)}`, {
        method: 'POST',
        keepalive: true,
      }).catch(() => {});
    };
  }, [cameraActive, cameraStream, pin]);

  const handleFlipCamera = () => {
    const nextFacing = cameraFacing === 'environment' ? 'user' : 'environment';
    void startCamera({ facing: nextFacing });
    if (cameraProjectingOnTelao) {
      void sendCommand({
        action: 'SET_LIVE_CAMERA',
        active: true,
        mode: snapshot?.liveCamera?.mode ?? cameraProjectMode,
        source: 'remote',
        mirror: nextFacing === 'user',
      });
    }
  };

  const handleToggleProjectCamera = () => {
    if (cameraProjectingOnTelao) {
      void sendCommand({ action: 'SET_LIVE_CAMERA', active: false });
      setCameraNotice('Câmera retirada do telão.');
    } else {
      void sendCommand({
        action: 'SET_LIVE_CAMERA',
        active: true,
        mode: cameraProjectMode,
        source: 'remote',
        mirror: cameraFacing === 'user',
      });
      setCameraNotice(
        cameraProjectMode === 'background'
          ? 'Câmera projetada como fundo ao vivo com letras por cima!'
          : 'Câmera projetada em tela cheia no telão!'
      );
    }
  };

  const handleChangeCameraProjectMode = (mode: 'fullscreen' | 'background') => {
    setCameraProjectMode(mode);
    if (cameraProjectingOnTelao) {
      void sendCommand({
        action: 'SET_LIVE_CAMERA',
        active: true,
        mode,
        source: 'remote',
        mirror: cameraFacing === 'user',
      });
    }
  };

  // PIN entry gate when opened manually without QR Code PIN
  if (!pin || pinError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-studio-bg px-6 text-studio-text">
        <div className="w-full max-w-sm rounded-2xl border border-studio-border bg-studio-surface p-6 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
              <KeyRound className="h-5 w-5" />
              <span className="text-sm font-semibold">Conectar Controle Remoto</span>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              title={uiPrefs.theme === 'dark' ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro'}
              aria-label={uiPrefs.theme === 'dark' ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-studio-border bg-studio-elevated text-studio-body transition-colors hover:bg-studio-hover hover:text-studio-text"
            >
              {uiPrefs.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-blue-600" />
              )}
            </button>
          </div>
          <h1 className="mt-2 text-lg font-bold text-studio-text">Lumina Worship</h1>
          <p className="mt-1 text-xs leading-relaxed text-studio-muted">
            Digite o PIN de 4 dígitos exibido na janela “Controle Remoto” do operador ou escaneie o
            QR Code.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = pinInput.trim();
              if (clean.length < 4) {
                setPinError('Digite o PIN de 4 dígitos.');
                return;
              }
              setPinError(null);
              setPin(clean);
            }}
            className="mt-5 space-y-3"
          >
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="0000"
              className="h-14 w-full rounded-xl border border-studio-border bg-studio-bg text-center font-mono text-2xl font-bold tracking-[0.4em] text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
            />
            {pinError && <p className="text-xs text-rose-400">{pinError}</p>}
            <button
              type="submit"
              className="flex h-12 w-full items-center justify-center rounded-xl bg-blue-600 text-sm font-semibold text-white transition-colors hover:bg-blue-500 active:scale-[0.99]"
            >
              Conectar ao Operador
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Reusable Live Cockpit (used as Tab 1 on Mobile and permanently on Left Column on Desktop)
  const liveCockpit = (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* Live Output Status Card */}
      <div
        className={`shrink-0 rounded-2xl border p-3.5 shadow-sm transition-colors ${
          snapshot?.liveCamera?.active
            ? 'border-rose-500/50 bg-studio-surface'
            : snapshot?.blackout
              ? 'border-rose-500/40 bg-studio-surface'
              : 'border-blue-500/40 bg-studio-surface'
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider">
          <span className="flex min-w-0 items-center gap-1.5 truncate text-blue-600 dark:text-blue-400">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                snapshot?.liveCamera?.active
                  ? 'animate-pulse bg-rose-500'
                  : snapshot?.blackout
                    ? 'bg-rose-500'
                    : snapshot?.clearText
                      ? 'bg-amber-500'
                      : 'bg-blue-500'
              }`}
            />
            <span className="truncate">{snapshot?.modeLabel || 'Em Espera'}</span>
          </span>
          {snapshot?.liveCamera?.active ? (
            <span className="shrink-0 rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
              Câmera No Ar
            </span>
          ) : snapshot?.blackout ? (
            <span className="shrink-0 rounded-md bg-rose-600/15 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
              Tela Preta
            </span>
          ) : snapshot?.clearText ? (
            <span className="shrink-0 rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
              Texto Oculto
            </span>
          ) : snapshot?.logoMode ? (
            <span className="shrink-0 rounded-md bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
              Modo Espera
            </span>
          ) : snapshot?.carouselActive ? (
            <span className="shrink-0 rounded-md bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
              Carrossel Ativo
            </span>
          ) : null}
        </div>
        <p className="mt-1.5 line-clamp-3 text-base font-bold leading-snug text-studio-text">
          {snapshot?.currentText || 'Nenhum slide ativo no momento.'}
        </p>
        <div className="mt-2 truncate border-t border-studio-border-subtle pt-2 text-xs text-studio-muted">
          <span className="font-semibold text-amber-700 dark:text-amber-300/90">Próximo: </span>
          {snapshot?.nextText || '—'}
        </div>

        {/* Inline Video Controls when video is live */}
        {snapshot?.mediaControl && (
          <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-studio-border-subtle pt-2.5">
            <button
              type="button"
              onClick={() =>
                void sendCommand({
                  action: 'MEDIA_CONTROL',
                  patch: { playing: !snapshot.mediaControl?.playing },
                })
              }
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-blue-600 text-xs font-semibold text-white"
            >
              {snapshot.mediaControl.playing ? (
                <>
                  <Pause className="h-3.5 w-3.5" /> Pausar Vídeo
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" /> Reproduzir Vídeo
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                void sendCommand({
                  action: 'MEDIA_CONTROL',
                  patch: { muted: !snapshot.mediaControl?.muted },
                })
              }
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated text-xs font-semibold text-studio-body"
            >
              {snapshot.mediaControl.muted ? 'Ativar Áudio' : 'Silenciar Áudio'}
            </button>
          </div>
        )}

        {/* Active Camera / Lower-Third / Countdown quick dismiss strip */}
        {(snapshot?.liveCamera?.active || snapshot?.lowerThird.active || snapshot?.countdown.active) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-studio-border-subtle pt-2.5">
            {snapshot.liveCamera?.active && (
              <button
                type="button"
                onClick={() => void sendCommand({ action: 'SET_LIVE_CAMERA', active: false })}
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white shadow-sm active:scale-[0.98]"
              >
                <MonitorOff className="h-3.5 w-3.5" />
                Tirar Câmera do Telão
              </button>
            )}
            {snapshot.lowerThird.active && (
              <button
                type="button"
                onClick={() => void sendCommand({ action: 'SET_LOWER_THIRD', notice: null })}
                className="min-h-[40px] rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-semibold text-amber-900 dark:text-amber-200"
              >
                Ocultar Rodapé
              </button>
            )}
            {snapshot.countdown.active && (
              <button
                type="button"
                onClick={() => void sendCommand({ action: 'SET_COUNTDOWN', active: false })}
                className="min-h-[40px] rounded-xl border border-blue-500/40 bg-blue-600/15 px-3 text-xs font-semibold text-blue-800 dark:text-blue-200"
              >
                Parar Contagem
              </button>
            )}
          </div>
        )}
      </div>

      {/* Quick Output Control Bar (4 >=44px targets) */}
      <div className="grid shrink-0 grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => void sendCommand({ action: 'TOGGLE_CLEAR' })}
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 text-[11px] font-medium transition-colors active:scale-[0.98] ${
            snapshot?.clearText
              ? 'border-amber-500 bg-amber-600/25 text-amber-900 dark:text-amber-200'
              : 'border-studio-border bg-studio-surface text-studio-body'
          }`}
        >
          <Eraser className="h-4 w-4" />
          Limpar
        </button>
        <button
          type="button"
          onClick={() => void sendCommand({ action: 'TOGGLE_BLACKOUT' })}
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 text-[11px] font-medium transition-colors active:scale-[0.98] ${
            snapshot?.blackout
              ? 'border-rose-500 bg-rose-600/25 text-rose-800 dark:text-rose-200'
              : 'border-studio-border bg-studio-surface text-studio-body'
          }`}
        >
          <EyeOff className="h-4 w-4" />
          Preto
        </button>
        <button
          type="button"
          onClick={() => void sendCommand({ action: 'TOGGLE_LOGO' })}
          className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 text-[11px] font-medium transition-colors active:scale-[0.98] ${
            snapshot?.logoMode
              ? 'border-blue-500 bg-blue-600/25 text-blue-800 dark:text-blue-200'
              : 'border-studio-border bg-studio-surface text-studio-body'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          Logo
        </button>
        <button
          type="button"
          onClick={() => void sendCommand({ action: 'CLEAR_LIVE' })}
          className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl border border-studio-border bg-studio-surface px-1.5 text-[11px] font-medium text-studio-body transition-colors hover:border-rose-500/40 active:scale-[0.98]"
        >
          <Square className="h-4 w-4" />
          Zerar
        </button>
      </div>

      {/* Song Section Quick-Jump Bar (when a song with multiple sections is live) */}
      {snapshot?.contentKind === 'song' &&
        (() => {
          const sections: Array<{ label: string; firstIndex: number; active: boolean }> = [];
          const seen = new Map<string, { label: string; firstIndex: number; active: boolean }>();
          snapshot.cues.forEach((cue) => {
            const label = cue.section?.trim();
            if (!label) return;
            const key = label.toLowerCase();
            const existing = seen.get(key);
            if (existing) {
              if (cue.index === snapshot.activeIndex) existing.active = true;
            } else {
              const entry = {
                label,
                firstIndex: cue.index,
                active: cue.index === snapshot.activeIndex,
              };
              seen.set(key, entry);
              sections.push(entry);
            }
          });
          if (sections.length < 2) return null;
          return (
            <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto pb-0.5">
              {sections.map((sec) => (
                <button
                  key={`${sec.label}-${sec.firstIndex}`}
                  type="button"
                  onClick={() => void sendCommand({ action: 'JUMP', index: sec.firstIndex })}
                  className={`flex min-h-[36px] shrink-0 items-center rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition-colors active:scale-[0.98] ${
                    sec.active
                      ? 'border-blue-500 bg-blue-600/25 text-white'
                      : 'border-studio-border bg-studio-surface text-studio-body'
                  }`}
                >
                  {sec.label}
                </button>
              ))}
            </div>
          );
        })()}

      {/* Scrollable Quick-Jump Cue List */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-surface">
        <div className="flex items-center justify-between border-b border-studio-border px-4 py-2 text-xs font-semibold text-studio-muted">
          <span>Slides / Itens no Ar</span>
          <span className="font-mono text-[11px] tabular-nums">
            {snapshot?.cues.length ?? 0}
          </span>
        </div>
        <div className="min-h-0 flex-1 divide-y divide-studio-border-subtle overflow-y-auto">
          {snapshot && snapshot.cues.length > 0 ? (
            snapshot.cues.map((cue) => {
              const isActive = cue.index === snapshot.activeIndex;
              return (
                <button
                  key={`${cue.index}-${cue.label}`}
                  type="button"
                  onClick={() => void sendCommand({ action: 'JUMP', index: cue.index })}
                  className={`flex min-h-[52px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-blue-600/25 ${
                    isActive
                      ? 'bg-blue-600/20 text-white'
                      : 'text-studio-body hover:bg-studio-elevated'
                  }`}
                >
                  <span
                    className={`w-8 shrink-0 font-mono text-xs font-semibold tabular-nums ${
                      isActive ? 'text-blue-700 dark:text-blue-300' : 'text-studio-subtle'
                    }`}
                  >
                    {cue.label}
                  </span>
                  <div className="min-w-0 flex-1">
                    {cue.section && (
                      <div className="text-[10px] font-medium uppercase tracking-wider text-studio-muted">
                        {cue.section}
                      </div>
                    )}
                    <div className="truncate text-sm font-medium">{cue.text}</div>
                  </div>
                  {isActive && (
                    <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                      No Ar
                    </span>
                  )}
                </button>
              );
            })
          ) : (
            <div className="flex h-full min-h-[140px] flex-col items-center justify-center gap-2 p-6 text-center text-xs text-studio-subtle">
              <p>Escolha uma música, versículo, esboço ou item do culto nas abas abaixo.</p>
            </div>
          )}
        </div>
      </div>

      {/* 1-Tap Service Progression & PIX Row */}
      {snapshot && (snapshot.activeServiceItems.length > 0 || snapshot.pix.configured) && (
        <div className="flex shrink-0 items-center gap-2">
          {snapshot.activeServiceItems.length > 0 && (
            <button
              type="button"
              onClick={() => void sendCommand({ action: 'NEXT_SERVICE_ITEM' })}
              className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-body transition-colors active:scale-[0.98] active:bg-studio-elevated"
            >
              <SkipForward className="h-3.5 w-3.5 text-blue-400" />
              Próx. do Roteiro
            </button>
          )}
          {snapshot.pix.configured && (
            <button
              type="button"
              onClick={() => void sendCommand({ action: 'PROJECT_PIX' })}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors active:scale-[0.98] ${
                snapshot.contentKind === 'pix'
                  ? 'border-blue-500 bg-blue-600/25 text-blue-800 dark:text-blue-200'
                  : 'border-studio-border bg-studio-surface text-studio-body'
              }`}
            >
              <QrCode className="h-3.5 w-3.5 text-blue-400" />
              PIX
            </button>
          )}
        </div>
      )}

      {/* Primary Stepping Buttons (Thumb Zone inside Live View — ≥56px ergonomic touch targets) */}
      <div className="grid shrink-0 grid-cols-2 gap-3">
        <button
          type="button"
          disabled={!snapshot?.canPrev}
          onClick={() => void sendCommand({ action: 'PREV' })}
          className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border border-studio-border bg-studio-elevated text-base font-semibold text-studio-text shadow-sm transition-transform active:scale-[0.98] disabled:opacity-35"
        >
          <ChevronLeft className="h-5 w-5" />
          Anterior
        </button>
        <button
          type="button"
          disabled={!snapshot?.canNext}
          onClick={() => void sendCommand({ action: 'NEXT' })}
          className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-blue-600 text-base font-bold text-white shadow-md shadow-blue-600/20 transition-transform hover:bg-blue-500 active:scale-[0.98] disabled:opacity-35"
        >
          Próximo
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );

  // Reusable Service Order / Outlines / Sermons Tab
  const serviceTabContent = (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-studio-border bg-studio-surface p-1">
        <button
          type="button"
          onClick={() => setServiceSubTab('order')}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
            serviceSubTab === 'order' ? 'bg-blue-600 text-white' : 'text-studio-muted hover:text-white'
          }`}
        >
          <ListMusic className="h-3.5 w-3.5" />
          Ordem ({snapshot?.activeServiceItems.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setServiceSubTab('outlines')}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
            serviceSubTab === 'outlines'
              ? 'bg-blue-600 text-white'
              : 'text-studio-muted hover:text-studio-text'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          Esboços ({snapshot?.outlines.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setServiceSubTab('sermons')}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
            serviceSubTab === 'sermons'
              ? 'bg-blue-600 text-white'
              : 'text-studio-muted hover:text-studio-text'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          Slides ({snapshot?.sermonDecks.length ?? 0})
        </button>
      </div>

      {serviceSubTab === 'order' && snapshot && snapshot.services.length > 0 && (
        <select
          aria-label="Culto ativo"
          value={snapshot.activeServiceId}
          onChange={(e) => void sendCommand({ action: 'SELECT_SERVICE', serviceId: e.target.value })}
          className="h-11 w-full shrink-0 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text focus:border-blue-500 focus:outline-none"
        >
          {snapshot.services.map((svc) => (
            <option key={svc.id} value={svc.id}>
              {svc.name} · {svc.itemCount} itens
            </option>
          ))}
        </select>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-studio-border bg-studio-surface">
        {serviceSubTab === 'order' ? (
          !snapshot || snapshot.activeServiceItems.length === 0 ? (
            <div className="p-6 text-center text-xs text-studio-subtle">
              Nenhum item na ordem deste culto. Adicione louvores ou versículos pela aba Músicas ou
              Bíblia.
            </div>
          ) : (
            <div className="divide-y divide-studio-border-subtle">
              {snapshot.activeServiceItems.map((item, idx) => {
                const meta = getServiceItemMeta(item.type);
                const Icon = meta.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      void sendCommand({ action: 'ACTIVATE_SERVICE_ITEM', itemId: item.id });
                      setActiveTab('live');
                    }}
                    className="flex min-h-[58px] w-full items-center gap-3 px-4 py-3 text-left text-studio-body transition-colors hover:bg-studio-elevated active:bg-blue-600/25"
                  >
                    <span className="w-6 shrink-0 font-mono text-xs text-studio-subtle tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <Icon className="h-4 w-4 shrink-0 text-blue-400" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-studio-text">{item.label}</div>
                      <div className="truncate text-xs text-studio-muted">
                        {meta.label}
                        {item.subtitle ? ` · ${item.subtitle}` : ''}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-blue-700 dark:text-blue-300">Projetar</span>
                  </button>
                );
              })}
            </div>
          )
        ) : serviceSubTab === 'outlines' ? (
          !snapshot || snapshot.outlines.length === 0 ? (
            <div className="p-6 text-center text-xs text-studio-subtle">
              Nenhum esboço do Emet importado ou enviado ao Lumina ainda.
            </div>
          ) : (
            <div className="divide-y divide-studio-border-subtle">
              {snapshot.outlines.map((outline) => {
                const isLive = snapshot.activeIds?.outlineId === outline.id;
                return (
                  <button
                    key={outline.id}
                    type="button"
                    onClick={() => {
                      void sendCommand({
                        action: 'PROJECT_OUTLINE',
                        outlineId: outline.id,
                        blockIndex: 0,
                      });
                      setActiveTab('live');
                    }}
                    className={`flex min-h-[58px] w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                      isLive ? 'bg-blue-600/20 text-white' : 'text-studio-body hover:bg-studio-elevated'
                    }`}
                  >
                    <FileText className="h-4 w-4 shrink-0 text-blue-400" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-studio-text">
                        {outline.title}
                      </div>
                      <div className="truncate text-xs text-studio-muted">
                        {outline.blockCount} blocos · {outline.translation}
                        {outline.preacher ? ` · ${outline.preacher}` : ''}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-blue-700 dark:text-blue-300">
                      {isLive ? 'No Ar' : 'Projetar'}
                    </span>
                  </button>
                );
              })}
            </div>
          )
        ) : !snapshot || snapshot.sermonDecks.length === 0 ? (
          <div className="p-6 text-center text-xs text-studio-subtle">
            Nenhum PDF ou deck de slides de pregação importado.
          </div>
        ) : (
          <div className="divide-y divide-studio-border-subtle">
            {snapshot.sermonDecks.map((deck) => {
              const isLive = snapshot.activeIds?.deckId === deck.id;
              return (
                <button
                  key={deck.id}
                  type="button"
                  onClick={() => {
                    void sendCommand({
                      action: 'PROJECT_SERMON_SLIDE',
                      deckId: deck.id,
                      slideIndex: 0,
                    });
                    setActiveTab('live');
                  }}
                  className={`flex min-h-[58px] w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                    isLive ? 'bg-blue-600/20 text-white' : 'text-studio-body hover:bg-studio-elevated'
                  }`}
                >
                  <Layers className="h-4 w-4 shrink-0 text-blue-400" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-studio-text">{deck.name}</div>
                    <div className="text-xs text-studio-muted tabular-nums">
                      {deck.slideCount} slides
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-blue-700 dark:text-blue-300">
                    {isLive ? 'No Ar' : 'Projetar'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  // Reusable Songs Library + Online Lyrics Search Tab
  const songsTabContent = (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-studio-border bg-studio-surface p-1">
        <button
          type="button"
          onClick={() => setSongMode('library')}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
            songMode === 'library' ? 'bg-blue-600 text-white' : 'text-studio-muted hover:text-white'
          }`}
        >
          <Music className="h-3.5 w-3.5" />
          Acervo ({snapshot?.songs.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setSongMode('online')}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
            songMode === 'online' ? 'bg-blue-600 text-white' : 'text-studio-muted hover:text-white'
          }`}
        >
          <Globe className="h-3.5 w-3.5" />
          Buscar Online
        </button>
      </div>

      {songMode === 'library' ? (
        <>
          <div className="relative shrink-0">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-subtle" />
            <input
              type="search"
              value={songSearch}
              onChange={(e) => setSongSearch(e.target.value)}
              placeholder="Filtrar música ou cantor..."
              className="h-11 w-full rounded-xl border border-studio-border bg-studio-surface pl-10 pr-3 text-sm text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-studio-border bg-studio-surface">
            {filteredSongs.length === 0 ? (
              <div className="p-6 text-center text-xs text-studio-subtle">
                Nenhuma música encontrada no acervo. Use &quot;Buscar Online&quot; para baixar e
                projetar agora.
              </div>
            ) : (
              <div className="divide-y divide-studio-border-subtle">
                {filteredSongs.map((s) => {
                  const isLive = snapshot?.activeIds?.songId === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        void sendCommand({ action: 'PROJECT_SONG', songId: s.id, slideIndex: 0 });
                        setActiveTab('live');
                      }}
                      className={`flex min-h-[56px] w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                        isLive ? 'bg-blue-600/20 text-white' : 'text-studio-body hover:bg-studio-elevated'
                      }`}
                    >
                      <Music className="h-4 w-4 shrink-0 text-blue-400" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-studio-text">{s.title}</div>
                        <div className="truncate text-xs text-studio-muted tabular-nums">
                          {s.artist || 'Louvor'} · {s.slideCount} slides
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-blue-700 dark:text-blue-300">
                        {isLive ? 'No Ar' : 'Projetar'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <form onSubmit={(e) => void handleSearchOnlineLyrics(e)} className="flex shrink-0 gap-2">
            <input
              type="search"
              value={onlineQuery}
              onChange={(e) => setOnlineQuery(e.target.value)}
              placeholder="Nome do louvor ou ministério..."
              className="h-11 min-w-0 flex-1 rounded-xl border border-studio-border bg-studio-surface px-3 text-sm text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={onlineLoading}
              className="flex h-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {onlineLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Buscar'}
            </button>
          </form>

          <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-studio-border bg-studio-surface">
            {onlineError ? (
              <div className="p-6 text-center text-xs text-studio-muted">{onlineError}</div>
            ) : onlineResults.length === 0 ? (
              <div className="p-6 text-center text-xs text-studio-subtle">
                Pesquise qualquer louvor online e toque para importar e projetar no telão.
              </div>
            ) : (
              <div className="divide-y divide-studio-border-subtle">
                {onlineResults.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      void sendCommand({
                        action: 'IMPORT_AND_PROJECT_SONG',
                        title: hit.trackName,
                        artist: hit.artistName,
                        lyrics: hit.plainLyrics,
                      });
                      setActiveTab('live');
                    }}
                    className="flex min-h-[58px] w-full items-center gap-3 px-4 py-3 text-left text-studio-body hover:bg-studio-elevated active:bg-blue-600/25"
                  >
                    <Globe className="h-4 w-4 shrink-0 text-blue-400" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-studio-text">
                        {hit.trackName}
                      </div>
                      <div className="truncate text-xs text-studio-muted">{hit.artistName}</div>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-blue-700 dark:text-blue-300">Projetar</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  const cameraTabContent = (
    <div className="flex h-full flex-col overflow-y-auto bg-studio-bg p-4 text-studio-text">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-studio-text">Câmera ao Vivo para o Telão</h2>
          <p className="text-xs text-studio-muted">
            Ligue a câmera do celular e toque em Projetar no Telão para transmitir ao vivo via Wi-Fi.
          </p>
        </div>
        {cameraActive && cameraDevices.length > 1 && (
          <select
            value={selectedCameraId}
            onChange={(e) => void startCamera({ deviceId: e.target.value })}
            aria-label="Selecionar câmera"
            className="h-9 max-w-[220px] rounded-lg border border-studio-border bg-studio-surface px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
          >
            {cameraDevices.map((dev, idx) => (
              <option key={dev.deviceId || idx} value={dev.deviceId}>
                {dev.label || `Câmera ${idx + 1}`}
              </option>
            ))}
          </select>
        )}
      </div>

      {cameraError && (
        <div className="mb-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200">
          {cameraError}
        </div>
      )}

      {cameraNotice && (
        <div className="mb-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
          {cameraNotice}
        </div>
      )}

      {isInsecureLanContext && !cameraActive && (
        <div className="mb-3 space-y-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <h3 className="text-xs font-bold text-amber-900 dark:text-amber-200">
                Navegador bloqueou a câmera por estar em HTTP
              </h3>
              <p className="mt-1 text-[11px] leading-relaxed text-amber-900 dark:text-amber-100/85">
                Celulares (Android e iPhone) exigem conexão segura (HTTPS) para abrir a câmera na rede Wi-Fi local. Use uma das duas opções abaixo para contornar:
              </p>
            </div>
          </div>

          {/* Option 1: Built-in Local HTTPS */}
          <div className="rounded-xl border border-emerald-500/35 bg-studio-panel/90 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              <Lock className="h-3.5 w-3.5" />
              Opção 1 — Abrir em HTTPS Local (Android e iPhone)
            </div>
            {remoteHttpsUrl ? (
              <>
                <a
                  href={remoteHttpsUrl}
                  className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Abrir Controle em HTTPS e Liberar Câmera
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <p className="mt-2 text-[10px] leading-relaxed text-studio-muted">
                  Na 1ª vez, o navegador mostra um aviso de certificado local da igreja. Toque em{' '}
                  <strong className="text-studio-text">Avançado → Continuar</strong> (Chrome) ou{' '}
                  <strong className="text-studio-text">Mostrar Detalhes → Visitar este site</strong> (Safari).
                </p>
              </>
            ) : (
              <p className="mt-1.5 text-[11px] leading-relaxed text-studio-muted">
                No computador do operador, abra <strong className="text-studio-text">Controle Remoto</strong>, ative{' '}
                <strong className="text-studio-text">Modo HTTPS (Câmera no Celular)</strong> e escaneie o novo QR Code.
              </p>
            )}
          </div>

          {/* Option 2: Chrome Android Flag Bypass */}
          <div className="rounded-xl border border-studio-border bg-studio-panel/90 p-3">
            <div className="text-[11px] font-bold text-blue-700 dark:text-blue-300">
              Opção 2 — Liberar HTTP no Chrome (Android, sem aviso)
            </div>
            <ol className="mt-1.5 list-decimal space-y-2 pl-4 text-[11px] leading-relaxed text-studio-body">
              <li>
                Copie e cole na barra de endereço do Chrome:
                <div className="mt-1 flex items-center gap-1.5">
                  <code className="min-w-0 flex-1 truncate rounded bg-studio-bg px-2 py-1 font-mono text-[10px] text-blue-700 dark:text-blue-300">
                    chrome://flags/#unsafely-treat-insecure-origin-as-secure
                  </code>
                  <button
                    type="button"
                    onClick={() =>
                      void copyTextHelper(
                        'chrome://flags/#unsafely-treat-insecure-origin-as-secure',
                        'flag'
                      )
                    }
                    className="flex shrink-0 items-center gap-1 rounded-lg border border-studio-border bg-studio-elevated px-2 py-1 text-[10px] font-semibold text-studio-text hover:bg-studio-hover"
                  >
                    {copiedHelper === 'flag' ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copiar
                      </>
                    )}
                  </button>
                </div>
              </li>
              <li>
                Cole este endereço no campo da opção, mude para <strong className="text-studio-text">Enabled</strong> e toque em{' '}
                <strong className="text-studio-text">Relaunch</strong>:
                <div className="mt-1 flex items-center gap-1.5">
                  <code className="min-w-0 flex-1 truncate rounded bg-studio-bg px-2 py-1 font-mono text-[10px] text-amber-700 dark:text-amber-300">
                    {window.location.origin}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copyTextHelper(window.location.origin, 'origin')}
                    className="flex shrink-0 items-center gap-1 rounded-lg border border-studio-border bg-studio-elevated px-2 py-1 text-[10px] font-semibold text-studio-text hover:bg-studio-hover"
                  >
                    {copiedHelper === 'origin' ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copiar IP
                      </>
                    )}
                  </button>
                </div>
              </li>
            </ol>
          </div>
        </div>
      )}

      {/* Projection Mode Selector & Direct Telão Action when camera is active */}
      {cameraActive && (
        <div className="mb-3 space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleChangeCameraProjectMode('fullscreen')}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                (cameraProjectingOnTelao ? snapshot?.liveCamera?.mode : cameraProjectMode) === 'fullscreen'
                  ? 'border-blue-500/70 bg-blue-600/20 text-blue-800 dark:text-blue-200'
                  : 'border-studio-border bg-studio-panel text-studio-muted hover:text-studio-text'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              Tela Cheia
            </button>
            <button
              type="button"
              onClick={() => handleChangeCameraProjectMode('background')}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                (cameraProjectingOnTelao ? snapshot?.liveCamera?.mode : cameraProjectMode) === 'background'
                  ? 'border-blue-500/70 bg-blue-600/20 text-blue-800 dark:text-blue-200'
                  : 'border-studio-border bg-studio-panel text-studio-muted hover:text-studio-text'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Fundo c/ Letras
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleProjectCamera}
            className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white shadow-lg transition-colors ${
              cameraProjectingOnTelao
                ? 'bg-rose-600 hover:bg-rose-500'
                : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {cameraProjectingOnTelao ? (
              <>
                <MonitorOff className="h-4 w-4" />
                Tirar Câmera do Telão
              </>
            ) : (
              <>
                <Monitor className="h-4 w-4" />
                Projetar no Telão Agora
              </>
            )}
          </button>
        </div>
      )}

      <div className="relative flex min-h-[240px] flex-1 flex-col items-center justify-center overflow-hidden rounded-2xl border border-studio-border bg-studio-panel">
        {cameraActive ? (
          <>
            <video
              ref={cameraVideoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover"
            />
            <div
              className={`absolute top-3 left-3 flex items-center gap-2 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg backdrop-blur-md ${
                cameraProjectingOnTelao ? 'bg-red-600/95' : 'bg-emerald-600/90'
              }`}
            >
              <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
              {cameraProjectingOnTelao ? 'NO AR NO TELÃO' : 'PRONTA P/ TELÃO'} ·{' '}
              {cameraFacing === 'environment' ? 'Traseira' : 'Frontal'}
            </div>
            <div className="absolute bottom-4 flex flex-wrap items-center justify-center gap-2 px-3">
              <button
                type="button"
                disabled={cameraStarting}
                onClick={handleFlipCamera}
                className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-black/65 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-black/80 disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Alternar Câmera
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="rounded-xl bg-red-600/95 px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-red-500"
              >
                Desligar Câmera
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center p-6 text-center">
            <Camera className="mb-3 h-12 w-12 text-studio-subtle" />
            <h3 className="text-sm font-semibold text-studio-text">Câmera Desativada</h3>
            <p className="mt-1 max-w-xs text-xs text-studio-muted">
              Toque abaixo para ligar a câmera do celular e transmitir ao vivo para o telão.
            </p>
            <button
              type="button"
              disabled={cameraStarting}
              onClick={() => void startCamera()}
              className="mt-5 flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-blue-500 disabled:opacity-60"
            >
              {cameraStarting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {cameraStarting ? 'Conectando câmera...' : 'Ligar Câmera ao Vivo'}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  const mobileTabs: { id: RemoteTab; label: string; icon: typeof Radio }[] = [
    { id: 'live', label: 'Ao Vivo', icon: Radio },
    { id: 'service', label: 'Culto', icon: ListMusic },
    { id: 'songs', label: 'Músicas', icon: Music },
    { id: 'bible', label: 'Bíblia', icon: BookOpen },
    { id: 'camera', label: 'Câmera', icon: Camera },
    { id: 'more', label: 'Mais', icon: SlidersHorizontal },
  ];

  const desktopTabs: { id: Exclude<RemoteTab, 'live'>; label: string; icon: typeof ListMusic }[] = [
    { id: 'service', label: 'Culto & Esboços', icon: ListMusic },
    { id: 'songs', label: 'Músicas', icon: Music },
    { id: 'bible', label: 'Bíblia Sagrada', icon: BookOpen },
    { id: 'camera', label: 'Câmera', icon: Camera },
    { id: 'more', label: 'Palco & Temas', icon: SlidersHorizontal },
  ];

  const renderRightWorkspace = (tab: Exclude<RemoteTab, 'live'>) => {
    if (tab === 'service') return serviceTabContent;
    if (tab === 'songs') return songsTabContent;
    if (tab === 'bible') {
      return <RemoteBibleTab snapshot={snapshot} onSendCommand={sendCommand} />;
    }
    if (tab === 'camera') return cameraTabContent;
    return <RemoteMoreTab snapshot={snapshot} onSendCommand={sendCommand} />;
  };

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-studio-bg text-studio-text">
      {/* Compact Sticky Header (48px) */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-studio-border bg-studio-panel/95 px-3.5 backdrop-blur-md">
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-bold text-studio-text">
            {snapshot?.title || 'Lumina Worship'}
          </div>
          <div className="truncate text-[10px] text-studio-muted">
            {snapshot?.subtitle || 'Aguardando painel do operador'}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
              connected
                ? 'bg-blue-500/10 text-blue-700 dark:text-blue-400'
                : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
            }`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">
              {connected ? 'Conectado' : 'Reconectando'}
            </span>
          </span>
          {!connected && (
            <button
              type="button"
              onClick={() => connectStream(pin)}
              aria-label="Reconectar"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-studio-border bg-studio-surface text-studio-body"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            title={uiPrefs.theme === 'dark' ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro'}
            aria-label={uiPrefs.theme === 'dark' ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-studio-border bg-studio-surface text-studio-body transition-colors hover:bg-studio-hover hover:text-studio-text"
          >
            {uiPrefs.theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-blue-600" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Single-Column Content (< lg) */}
      <main className="min-h-0 flex-1 overflow-hidden p-3 lg:hidden">
        {activeTab === 'live'
          ? liveCockpit
          : renderRightWorkspace(activeTab)}
      </main>

      {/* Desktop / Wide Tablet Two-Column Layout (>= lg) */}
      <main className="mx-auto hidden min-h-0 w-full max-w-6xl flex-1 gap-4 overflow-hidden p-4 lg:grid lg:grid-cols-12">
        <section className="min-h-0 lg:col-span-5">{liveCockpit}</section>
        <section className="flex min-h-0 flex-col gap-3 lg:col-span-7">
          <div className="grid shrink-0 grid-cols-5 gap-1 rounded-xl border border-studio-border bg-studio-surface p-1">
            {desktopTabs.map((t) => {
              const Icon = t.icon;
              const active = desktopRightTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDesktopRightTab(t.id)}
                  className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                    active ? 'bg-blue-600 text-white' : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>
          <div className="min-h-0 flex-1">{renderRightWorkspace(desktopRightTab)}</div>
        </section>
      </main>

      {/* Mobile Sticky Bottom Tab Bar (58px + safe area — 6 ergonomic columns) */}
      <nav
        aria-label="Navegação do controle remoto"
        className="grid h-[58px] shrink-0 grid-cols-6 items-center border-t border-studio-border bg-studio-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const isCameraLive = tab.id === 'camera' && (cameraActive || cameraProjectingOnTelao);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                active
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-[2.5px] w-7 rounded-full bg-blue-600 dark:bg-blue-400"
                />
              )}
              <span className="relative">
                <Icon className="h-5 w-5" />
                {isCameraLive && (
                  <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-studio-panel" />
                )}
              </span>
              <span className="text-[10px] font-semibold tracking-tight">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
