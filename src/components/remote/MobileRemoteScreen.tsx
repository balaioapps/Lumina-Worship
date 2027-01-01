import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import {
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Flashlight,
  Globe,
  Image as ImageIcon,
  Instagram,
  KeyRound,
  Layers,
  LayoutGrid,
  Lightbulb,
  List,
  ListMusic,
  Loader2,
  Lock,
  LogOut,
  Maximize2,
  Megaphone,
  Menu,
  Mic,
  MicOff,
  Minimize2,
  Moon,
  Music,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  SkipForward,
  Smartphone,
  Sparkles,
  Square,
  Sun,
  Users,
  Video,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useMobileCameraOptics } from '../../hooks/useMobileCameraOptics';
import { useUiPreferences } from '../../hooks/useUiPreferences';
import { useWakeLock } from '../../hooks/useWakeLock';
import { formatLiveDuration } from '../../lib/instagramLiveCompositor';
import { startCameraBroadcaster, startCameraViewer } from '../../lib/liveCameraRtc';
import { matchSongByQuery } from '../../lib/songSearch';
import {
  extractMusicMetadataFromRaw,
  hasChordsInRawText,
  stripChordsFromRawLyrics,
  stripTablaturesFromRawLyrics,
} from '../../lib/typographyEngine';
import type {
  InstagramLiveOverlays,
  RemoteCommand,
  RemoteSnapshot,
  RemoteSongSummary,
  ServiceItem,
} from '../../types/worship';
import { MobileCameraOpticsBar } from './MobileCameraOpticsBar';
import { MobileModeSelector } from './MobileModeSelector';
import { RemoteBibleTab } from './RemoteBibleTab';
import { RemoteDmxTab } from './RemoteDmxTab';
import { RemoteEscalasTab } from './RemoteEscalasTab';
import { RemoteMoreTab } from './RemoteMoreTab';

const MobileAdvancedShell = lazyWithRetry(() =>
  import('./MobileAdvancedShell').then((m) => ({ default: m.MobileAdvancedShell }))
);

type RemoteTab =
  | 'live'
  | 'songs'
  | 'bible'
  | 'emet'
  | 'notices'
  | 'media'
  | 'themes'
  | 'escalas'
  | 'camera'
  | 'dmx'
  | 'settings';
type ServiceSubTab = 'order' | 'outlines' | 'sermons';

interface OnlineSongSearchItem {
  id: string;
  title: string;
  artist: string;
  albumName?: string;
  source: 'cifraclub' | 'lrclib';
  cifraPath?: string;
  plainLyrics?: string;
  matchedBySnippet?: boolean;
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

  const [uiMode, setUiMode] = useState<'choose' | 'control' | 'advanced'>('choose');
  const [activeTab, setActiveTab] = useState<RemoteTab>('live');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [serviceSubTab, setServiceSubTab] = useState<ServiceSubTab>('order');

  // Songs tab state
  const [songMode, setSongMode] = useState<'library' | 'online'>('library');
  const [songSearch, setSongSearch] = useState('');
  const [onlineQuery, setOnlineQuery] = useState('');
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineFetchingId, setOnlineFetchingId] = useState<string | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineResults, setOnlineResults] = useState<OnlineSongSearchItem[]>([]);

  // Live lyrics / slides layout preferences
  const [cueViewMode, setCueViewMode] = useState<'block' | 'list'>(() => {
    try {
      return window.localStorage.getItem('lumina_remote_cue_view_v1') === 'list' ? 'list' : 'block';
    } catch {
      return 'block';
    }
  });
  const [lyricsFullHeight, setLyricsFullHeight] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('lumina_remote_lyrics_fullheight_v1') !== 'false';
    } catch {
      return true;
    }
  });
  const [manualCuesExpanded, setManualCuesExpanded] = useState(false);
  const cueItemRefs = useRef<Map<number, HTMLButtonElement | null>>(new Map());

  const handleChangeCueViewMode = useCallback((mode: 'block' | 'list') => {
    setCueViewMode(mode);
    try {
      window.localStorage.setItem('lumina_remote_cue_view_v1', mode);
    } catch {
      // ignore storage error
    }
  }, []);

  const handleToggleLyricsFullHeight = useCallback(
    (next: boolean) => {
      if (snapshot?.contentKind === 'song') {
        setLyricsFullHeight(next);
        setManualCuesExpanded(false);
        try {
          window.localStorage.setItem('lumina_remote_lyrics_fullheight_v1', String(next));
        } catch {
          // ignore storage error
        }
      } else {
        setManualCuesExpanded(next);
      }
    },
    [snapshot?.contentKind]
  );

  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    document.title = 'Controle Remoto — Lumina Worship';
  }, []);

  useEffect(() => {
    if (activeTab === 'dmx' && !snapshot?.dmx) {
      setActiveTab('live');
    } else if (activeTab === 'camera' && !snapshot?.instagramLive) {
      setActiveTab('live');
    }
  }, [activeTab, snapshot?.dmx, snapshot?.instagramLive]);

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

  const sendCommandStrict = useCallback(
    async (command: RemoteCommand) => {
      if (!pin) throw new Error('PIN ausente');
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 4500);
      try {
        const resp = await fetch('/api/remote/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin, command }),
          signal: controller.signal,
        });
        if (resp.status === 401) {
          setPinError('PIN inválido. Confira o código na tela do operador.');
          setConnected(false);
          throw new Error('PIN inválido');
        }
        if (resp.status === 400) {
          throw new Error('Comando não reconhecido pelo servidor.');
        }
        if (!resp.ok) {
          if (resp.status >= 500) setConnected(false);
          throw new Error(`Falha ao enviar comando (${resp.status})`);
        }
      } finally {
        window.clearTimeout(timeoutId);
      }
    },
    [pin]
  );

  const sendCommand = useCallback(
    async (command: RemoteCommand) => {
      if (!pin) return;
      try {
        await sendCommandStrict(command);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (!msg.includes('não reconhecido')) {
          setConnected(false);
        }
      }
    },
    [pin, sendCommandStrict]
  );

  const filteredSongMatches = useMemo(() => {
    const list = snapshot?.songs ?? [];
    const hasQuery = Boolean(songSearch.trim());
    const matches: Array<{
      song: RemoteSongSummary;
      score: number;
      matchedBy: 'title' | 'artist' | 'lyrics';
      matchedSnippet?: string;
    }> = [];
    for (const s of list) {
      if (!hasQuery) {
        matches.push({ song: s, score: 1, matchedBy: 'title' });
        continue;
      }
      const res = matchSongByQuery(s, songSearch);
      if (res.matched) {
        matches.push({
          song: s,
          score: res.score,
          matchedBy: res.matchedBy,
          matchedSnippet: res.matchedSnippet,
        });
      }
    }
    return hasQuery ? matches.sort((a, b) => b.score - a.score) : matches;
  }, [snapshot?.songs, songSearch]);

  useEffect(() => {
    if (activeTab !== 'live') return;
    const idx = snapshot?.activeIndex;
    if (typeof idx !== 'number' || idx < 0) return;
    const node = cueItemRefs.current.get(idx);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [snapshot?.activeIndex, activeTab, cueViewMode, lyricsFullHeight, manualCuesExpanded]);

  const executeOnlineSearch = useCallback(async (rawQuery: string) => {
    const q = rawQuery.trim();
    if (q.length < 2) {
      setOnlineError('Digite ao menos 2 caracteres.');
      return;
    }
    setOnlineQuery(q);
    setOnlineLoading(true);
    setOnlineError(null);
    setOnlineFetchingId(null);
    try {
      const resp = await fetch(`/api/songs/search?q=${encodeURIComponent(q)}`);
      const data = (await resp.json()) as { results?: OnlineSongSearchItem[]; error?: string };
      if (!resp.ok) {
        setOnlineError(data.error || 'Não foi possível buscar letras online.');
        setOnlineResults([]);
      } else {
        const list = Array.isArray(data.results) ? data.results : [];
        setOnlineResults(list);
        if (list.length === 0) {
          setOnlineError(
            'Nenhuma música encontrada para essa busca. Tente outro trecho da letra, o nome do louvor ou cantor.'
          );
        }
      }
    } catch {
      setOnlineError('Sem conexão com o servidor de letras.');
      setOnlineResults([]);
    } finally {
      setOnlineLoading(false);
    }
  }, []);

  const handleSearchOnlineLyrics = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeOnlineSearch(onlineQuery);
  };

  const handleSelectOnlineSong = useCallback(
    async (item: OnlineSongSearchItem) => {
      if (onlineFetchingId) return;
      setOnlineError(null);

      if (item.source === 'lrclib' && item.plainLyrics) {
        const detected = extractMusicMetadataFromRaw(item.plainLyrics);
        await sendCommand({
          action: 'IMPORT_AND_PROJECT_SONG',
          title: item.title,
          artist: item.artist,
          lyrics: item.plainLyrics,
          musicalKey: detected.musicalKey,
        });
        setActiveTab('live');
        return;
      }

      setOnlineFetchingId(item.id);
      try {
        const params = new URLSearchParams();
        if (item.cifraPath) params.set('path', item.cifraPath);
        params.set('title', item.title);
        params.set('artist', item.artist);
        const resp = await fetch(`/api/songs/fetch?${params.toString()}`);
        const data = (await resp.json()) as {
          rawText?: string;
          musicalKey?: string;
          hasChords?: boolean;
          error?: string;
        };
        if (!resp.ok || !data.rawText) {
          setOnlineError(data.error || 'Não foi possível baixar esta letra agora.');
          return;
        }
        const withoutTabs = stripTablaturesFromRawLyrics(data.rawText);
        const cleanedLyrics = stripChordsFromRawLyrics(withoutTabs);
        const detected = extractMusicMetadataFromRaw(data.rawText);
        const resolvedKey = (data.musicalKey || detected.musicalKey || '').trim() || undefined;
        const containsChords = Boolean(data.hasChords) || hasChordsInRawText(withoutTabs);
        const cleanedChordSheet = containsChords
          ? withoutTabs.replace(/\r\n/g, '\n').replace(/^\s*\n+|\s+$/g, '') || undefined
          : undefined;

        await sendCommand({
          action: 'IMPORT_AND_PROJECT_SONG',
          title: item.title,
          artist: item.artist,
          lyrics: cleanedLyrics || withoutTabs,
          musicalKey: resolvedKey,
          chordSheet: cleanedChordSheet,
        });
        setActiveTab('live');
      } catch {
        setOnlineError('Erro de conexão ao baixar a letra.');
      } finally {
        setOnlineFetchingId(null);
      }
    },
    [onlineFetchingId, sendCommand]
  );

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const [pageHiddenWarning, setPageHiddenWarning] = useState(false);
  const [cameraIncludeAudio, setCameraIncludeAudio] = useState(true);
  const [cameraAudioMode, setCameraAudioMode] = useState<'music' | 'voice'>(() => {
    try {
      return window.localStorage.getItem('lumina_remote_camera_audio_mode_v1') === 'voice'
        ? 'voice'
        : 'music';
    } catch {
      return 'music';
    }
  });
  const [cameraQualityPreset, setCameraQualityPreset] = useState<'smooth' | 'hd' | 'fhd'>(() => {
    try {
      const saved = window.localStorage.getItem('lumina_remote_camera_quality_v1');
      return saved === 'smooth' || saved === 'hd' || saved === 'fhd' ? saved : 'fhd';
    } catch {
      return 'fhd';
    }
  });
  const [phoneSlot, setPhoneSlot] = useState<'remote-1' | 'remote-2'>(() => {
    try {
      return window.localStorage.getItem('lumina_remote_camera_slot_v1') === 'remote-2'
        ? 'remote-2'
        : 'remote-1';
    } catch {
      return 'remote-1';
    }
  });
  const handleSelectPhoneSlot = useCallback((next: 'remote-1' | 'remote-2') => {
    setPhoneSlot(next);
    try {
      window.localStorage.setItem('lumina_remote_camera_slot_v1', next);
    } catch {
      // ignore storage error
    }
  }, []);
  const phoneSlotLabel = phoneSlot === 'remote-2' ? 'Celular 2' : 'Celular 1';
  const [remoteHttpsUrl, setRemoteHttpsUrl] = useState<string | null>(null);
  const [copiedHelper, setCopiedHelper] = useState<'flag' | 'origin' | null>(null);
  const [showRemoteIgKey, setShowRemoteIgKey] = useState(false);
  const [showRemoteRtmpPanel, setShowRemoteRtmpPanel] = useState(false);
  const [remoteRtmpUrl, setRemoteRtmpUrl] = useState('rtmps://live-upload.instagram.com:443/rtmp/');
  const [remoteStreamKey, setRemoteStreamKey] = useState('');
  const [remoteIgKeySaved, setRemoteIgKeySaved] = useState(false);
  const [confirmingRemoteStop, setConfirmingRemoteStop] = useState(false);
  const [showLiveReturnPreview, setShowLiveReturnPreview] = useState(true);
  const [igPreviewStream, setIgPreviewStream] = useState<MediaStream | null>(null);
  const [igPreviewTransport, setIgPreviewTransport] = useState<'webrtc' | 'jpeg' | 'idle'>('idle');
  const [igPreviewFallbackUrl, setIgPreviewFallbackUrl] = useState<string>('');
  const remoteRtmpDirtyRef = useRef(false);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraViewfinderRef = useRef<HTMLDivElement | null>(null);
  const igPreviewVideoRef = useRef<HTMLVideoElement | null>(null);
  const [zoomHudVisible, setZoomHudVisible] = useState(false);
  const zoomHudTimerRef = useRef<number | null>(null);
  const cameraOptics = useMobileCameraOptics(cameraStream, cameraActive);
  const cameraOpticsZoomRef = useRef(cameraOptics.values.zoom);
  cameraOpticsZoomRef.current = cameraOptics.values.zoom;
  const igLiveSnap = snapshot?.instagramLive ?? null;
  const igLiveIsLive = igLiveSnap?.status.state === 'live';
  const igLiveIsStarting =
    igLiveSnap?.status.state === 'starting' || igLiveSnap?.status.state === 'reconnecting';

  useEffect(() => {
    if (!remoteRtmpDirtyRef.current && igLiveSnap?.config.rtmpUrl) {
      setRemoteRtmpUrl(igLiveSnap.config.rtmpUrl);
    }
  }, [igLiveSnap?.config.rtmpUrl]);

  const isInsecureLanContext =
    typeof window !== 'undefined' &&
    !window.isSecureContext &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  const isCameraTabOpen = activeTab === 'camera';

  useWakeLock(cameraActive || isCameraTabOpen);

  useEffect(() => {
    if (!cameraActive) {
      setPageHiddenWarning(false);
      return;
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setPageHiddenWarning(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [cameraActive]);

  useEffect(() => {
    if (!isInsecureLanContext || !isCameraTabOpen || !pin) return;
    let cancelled = false;
    void fetch(`/api/remote/info?pin=${encodeURIComponent(pin)}`)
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
      void fetch(`/api/camera/stop?source=${encodeURIComponent(phoneSlot)}&pin=${encodeURIComponent(pin)}`, {
        method: 'POST',
        keepalive: true,
      }).catch(() => {});
    }
  }, [pin, phoneSlot]);

  const startCamera = useCallback(
    async (opts?: {
      facing?: 'environment' | 'user';
      deviceId?: string;
      includeAudio?: boolean;
      qualityPreset?: 'smooth' | 'hd' | 'fhd';
      audioMode?: 'music' | 'voice';
    }) => {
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
            ? 'O navegador exige conexão segura (HTTPS) para abrir a câmera e o microfone no celular. Acesse pelo link HTTPS do aplicativo.'
            : 'Este navegador não disponibilizou acesso à câmera (mediaDevices indisponível).'
        );
        return;
      }

      const targetFacing = opts?.facing ?? cameraFacing;
      const targetDeviceId = opts?.deviceId;
      const wantAudio = opts?.includeAudio ?? cameraIncludeAudio;
      const targetQuality = opts?.qualityPreset ?? cameraQualityPreset;
      const targetAudioMode = opts?.audioMode ?? cameraAudioMode;

      setCameraStarting(true);
      try {
        // Release any active tracks first so switching cameras never hits NotReadableError
        if (cameraStream) {
          cameraStream.getTracks().forEach((t) => t.stop());
        }

        const isPortrait =
          typeof window !== 'undefined' ? window.innerHeight >= window.innerWidth : true;
        const longSide = targetQuality === 'fhd' ? 1920 : 1280;
        const shortSide = targetQuality === 'fhd' ? 1080 : 720;
        const idealWidth = isPortrait ? shortSide : longSide;
        const idealHeight = isPortrait ? longSide : shortSide;

        const primaryVideoConstraints: MediaTrackConstraints = targetDeviceId
          ? {
              deviceId: { exact: targetDeviceId },
              width: { ideal: idealWidth },
              height: { ideal: idealHeight },
              frameRate: { ideal: 30, max: 60 },
            }
          : {
              facingMode: { ideal: targetFacing },
              width: { ideal: idealWidth },
              height: { ideal: idealHeight },
              frameRate: { ideal: 30, max: 60 },
            };

        const audioConstraints: MediaTrackConstraints | boolean = wantAudio
          ? targetAudioMode === 'voice'
            ? {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
                sampleRate: { ideal: 48000 },
              }
            : {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
                channelCount: { ideal: 2 },
                sampleRate: { ideal: 48000 },
              }
          : false;

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: primaryVideoConstraints,
            audio: audioConstraints,
          });
        } catch (primaryErr) {
          if (wantAudio) {
            try {
              // Retry without microphone if user denied mic or device lacks mic constraint
              stream = await navigator.mediaDevices.getUserMedia({
                video: primaryVideoConstraints,
                audio: false,
              });
              setCameraNotice('Câmera ligada sem microfone (permissão de áudio indisponível).');
            } catch {
              stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
              setCameraNotice('Câmera ligada sem microfone.');
            }
          } else {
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
    [cameraFacing, cameraStream, cameraIncludeAudio, cameraQualityPreset, cameraAudioMode]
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

  const showTemporaryZoomHud = useCallback(() => {
    setZoomHudVisible(true);
    if (zoomHudTimerRef.current !== null) {
      window.clearTimeout(zoomHudTimerRef.current);
    }
    zoomHudTimerRef.current = window.setTimeout(() => {
      setZoomHudVisible(false);
      zoomHudTimerRef.current = null;
    }, 1200);
  }, []);

  useEffect(() => {
    return () => {
      if (zoomHudTimerRef.current !== null) {
        window.clearTimeout(zoomHudTimerRef.current);
      }
    };
  }, []);

  // Native 2-finger pinch-to-zoom directly on the phone camera viewfinder when zoom capability exists
  const hasZoomCapability = Boolean(cameraOptics.capabilities.zoom);
  const setCameraZoom = cameraOptics.setZoom;
  useEffect(() => {
    const el = cameraViewfinderRef.current;
    if (!el || !cameraActive || !hasZoomCapability) return;

    let pinching = false;
    let startDist = 0;
    let startZoom = 1;

    const getTouchDist = (touches: TouchList) => {
      const a = touches[0];
      const b = touches[1];
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dist = getTouchDist(e.touches);
        if (dist > 8) {
          pinching = true;
          startDist = dist;
          startZoom = cameraOpticsZoomRef.current;
          showTemporaryZoomHud();
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pinching || e.touches.length !== 2 || startDist <= 0) return;
      e.preventDefault();
      const curDist = getTouchDist(e.touches);
      const nextZoom = startZoom * (curDist / startDist);
      setCameraZoom(nextZoom);
      showTemporaryZoomHud();
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinching = false;
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [cameraActive, hasZoomCapability, setCameraZoom, showTemporaryZoomHud]);

  // Stream phone camera smoothly over LAN WebRTC (H.264 30fps, zero dual-encoding stutter!)
  useEffect(() => {
    if (!cameraActive || !cameraStream || !pin) return;
    let cancelled = false;
    let mjpegListeners = 0;
    let rtcConnectedPeers = 0;
    const startedAt = Date.now();

    const slotLabel = `${phoneSlotLabel} (Wi-Fi)`;
    const rtcHandle = startCameraBroadcaster({
      stream: cameraStream,
      source: phoneSlot,
      label: slotLabel,
      pin,
      maxBitrateBps:
        cameraQualityPreset === 'fhd'
          ? 5_500_000
          : cameraQualityPreset === 'hd'
            ? 3_800_000
            : 2_400_000,
      maxFramerate: 30,
      onStatsChange: (stats) => {
        mjpegListeners = stats.mjpegListeners;
        rtcConnectedPeers = stats.rtcConnectedPeers;
      },
    });

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const frameUrl = `/api/camera/frame?source=${encodeURIComponent(phoneSlot)}&pin=${encodeURIComponent(pin)}&label=${encodeURIComponent(slotLabel)}`;
    // Keep MJPEG fallback reasonably crisp while staying safe for local Wi-Fi
    const maxWidth = cameraQualityPreset === 'smooth' ? 540 : 720;
    const jpegQuality = cameraQualityPreset === 'smooth' ? 0.6 : 0.72;
    const targetFrameMs = cameraQualityPreset === 'smooth' ? 66 : 50; // ~15-20 FPS only if WebRTC fails

    const captureBlob = (): Promise<Blob | null> =>
      new Promise((resolve) => {
        const video = cameraVideoRef.current;
        if (!video || !ctx || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
          resolve(null);
          return;
        }
        const scale = Math.min(1, maxWidth / video.videoWidth);
        const w = Math.max(2, Math.round(video.videoWidth * scale));
        const h = Math.max(2, Math.round(video.videoHeight * scale));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        ctx.drawImage(video, 0, 0, w, h);
        canvas.toBlob((blob) => resolve(blob), 'image/jpeg', jpegQuality);
      });

    const pump = async () => {
      let sentInitialSnapshot = false;
      while (!cancelled) {
        // Pause JPEG fallback pumping while the screen/app is hidden to save battery and CPU
        if (document.hidden) {
          await new Promise((r) => window.setTimeout(r, 750));
          continue;
        }
        // After 1 fast initial snapshot, yield completely to WebRTC for 2.2s so phone CPU stays free during handshake
        const withinHandshake = Date.now() - startedAt < 2200;
        if (sentInitialSnapshot && (rtcConnectedPeers > 0 || mjpegListeners === 0 || withinHandshake)) {
          await new Promise((r) => window.setTimeout(r, rtcConnectedPeers > 0 ? 750 : 250));
          continue;
        }

        const started = performance.now();
        const abortCtrl = new AbortController();
        const timeoutId = window.setTimeout(() => abortCtrl.abort(), 1200);
        try {
          const blob = await captureBlob();
          if (cancelled) break;
          if (blob && blob.size > 0) {
            const resp = await fetch(frameUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'image/jpeg' },
              body: blob,
              signal: abortCtrl.signal,
            });
            sentInitialSnapshot = true;
            if (resp.ok) {
              const data = (await resp.json().catch(() => null)) as { mjpegListeners?: number } | null;
              if (data && typeof data.mjpegListeners === 'number') {
                mjpegListeners = data.mjpegListeners;
              }
            }
          }
        } catch {
          // Transient Wi-Fi blip or timeout — retry cleanly
        } finally {
          window.clearTimeout(timeoutId);
        }
        const elapsed = performance.now() - started;
        const delay = Math.max(0, targetFrameMs - elapsed);
        if (delay > 0) {
          await new Promise((r) => window.setTimeout(r, delay));
        }
      }
    };

    void pump();

    return () => {
      cancelled = true;
      rtcHandle.stop();
      void fetch(`/api/camera/stop?source=${encodeURIComponent(phoneSlot)}&pin=${encodeURIComponent(pin)}`, {
        method: 'POST',
        keepalive: true,
      }).catch(() => {});
    };
  }, [cameraActive, cameraStream, pin, cameraQualityPreset, phoneSlot, phoneSlotLabel]);

  // Subscribe to PC -> Phone 9:16 Live Return Preview over WebRTC (/api/ig-preview/rtc) when tab is open
  useEffect(() => {
    if (!isCameraTabOpen || !showLiveReturnPreview || !pin) {
      setIgPreviewStream(null);
      setIgPreviewTransport('idle');
      setIgPreviewFallbackUrl('');
      return;
    }

    let gotRtc = false;
    let fallbackTimer: number | null = null;
    let jpegInterval: number | null = null;

    const viewer = startCameraViewer({
      apiBase: '/api/ig-preview/rtc',
      pin,
      onStream: (incoming) => {
        setIgPreviewStream(incoming);
        if (incoming) {
          gotRtc = true;
          setIgPreviewTransport('webrtc');
          setIgPreviewFallbackUrl('');
        }
      },
      onTransportChange: (t) => {
        if (t === 'webrtc') {
          gotRtc = true;
          setIgPreviewTransport('webrtc');
          setIgPreviewFallbackUrl('');
        } else if (!gotRtc) {
          setIgPreviewTransport('jpeg');
        }
      },
    });

    fallbackTimer = window.setTimeout(() => {
      if (!gotRtc) {
        setIgPreviewTransport('jpeg');
        const refresh = () => {
          if (document.hidden) return;
          setIgPreviewFallbackUrl(`/api/ig-preview/latest.jpg?pin=${encodeURIComponent(pin)}&t=${Date.now()}`);
        };
        refresh();
        jpegInterval = window.setInterval(refresh, 750);
      }
    }, 2000);

    return () => {
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      if (jpegInterval !== null) window.clearInterval(jpegInterval);
      viewer.stop();
    };
  }, [isCameraTabOpen, showLiveReturnPreview, pin]);

  useEffect(() => {
    const el = igPreviewVideoRef.current;
    if (!el) return;
    if (igPreviewStream) {
      el.srcObject = igPreviewStream;
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [igPreviewStream]);

  const handleFlipCamera = () => {
    const nextFacing = cameraFacing === 'environment' ? 'user' : 'environment';
    void startCamera({ facing: nextFacing });
  };

  const handleToggleCameraIncludeAudio = () => {
    const next = !cameraIncludeAudio;
    setCameraIncludeAudio(next);
    if (cameraActive && cameraStream) {
      const audioTracks = cameraStream.getAudioTracks();
      if (audioTracks.length > 0) {
        audioTracks.forEach((t) => {
          t.enabled = next;
        });
      } else if (next) {
        void startCamera({ includeAudio: true });
      }
    }
  };

  const handleSelectCameraAudioMode = (nextMode: 'music' | 'voice') => {
    setCameraAudioMode(nextMode);
    try {
      window.localStorage.setItem('lumina_remote_camera_audio_mode_v1', nextMode);
    } catch {
      // ignore storage errors
    }
    if (cameraActive && cameraIncludeAudio) {
      void startCamera({ audioMode: nextMode });
    }
  };

  const handleSelectCameraQuality = (nextQuality: 'smooth' | 'hd' | 'fhd') => {
    setCameraQualityPreset(nextQuality);
    try {
      window.localStorage.setItem('lumina_remote_camera_quality_v1', nextQuality);
    } catch {
      // ignore storage errors
    }
    if (cameraActive) {
      void startCamera({ qualityPreset: nextQuality });
    }
  };

  const handleSaveRemoteIgKey = () => {
    const trimmedUrl = remoteRtmpUrl.trim();
    const trimmedKey = remoteStreamKey.trim();
    const patch: { rtmpUrl?: string; streamKey?: string } = {};
    if (trimmedUrl) patch.rtmpUrl = trimmedUrl;
    if (trimmedKey) patch.streamKey = trimmedKey;
    if (Object.keys(patch).length === 0) return;
    void sendCommand({ action: 'IG_LIVE_UPDATE_CONFIG', patch });
    remoteRtmpDirtyRef.current = false;
    setRemoteStreamKey('');
    setRemoteIgKeySaved(true);
    window.setTimeout(() => setRemoteIgKeySaved(false), 2500);
  };

  // PIN entry gate when opened manually without QR Code PIN
  if (!pin || pinError) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-studio-bg px-6 text-studio-text">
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

  // Reusable Live Cockpit (supports Full-Height Block/List Lyrics view when projecting songs)
  const cuesList = snapshot?.cues ?? [];
  const hasCues = cuesList.length > 0;
  const isSongLive = snapshot?.contentKind === 'song';
  const isCuesExpanded = hasCues && ((isSongLive && lyricsFullHeight) || manualCuesExpanded);

  const songSections = useMemo(() => {
    if (snapshot?.contentKind !== 'song') return [];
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
    return sections.length >= 2 ? sections : [];
  }, [snapshot?.contentKind, snapshot?.cues, snapshot?.activeIndex]);

  const sectionQuickJumpBar =
    songSections.length > 0 ? (
      <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto pb-0.5">
        {songSections.map((sec) => (
          <button
            key={`${sec.label}-${sec.firstIndex}`}
            type="button"
            onClick={() => void sendCommand({ action: 'JUMP', index: sec.firstIndex })}
            className={`flex min-h-[38px] shrink-0 items-center rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition-colors active:scale-[0.98] ${
              sec.active
                ? 'border-blue-500 bg-blue-600/20 text-blue-900 dark:bg-blue-600/30 dark:text-white'
                : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated'
            }`}
          >
            {sec.label}
          </button>
        ))}
      </div>
    ) : null;

  const cueViewSwitcher = (
    <div className="flex items-center gap-0.5 rounded-lg border border-studio-border bg-studio-bg p-0.5">
      <button
        type="button"
        onClick={() => handleChangeCueViewMode('block')}
        aria-pressed={cueViewMode === 'block'}
        title="Visualizar trechos em blocos"
        className={`flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-semibold whitespace-nowrap transition-colors ${
          cueViewMode === 'block'
            ? 'bg-blue-600 text-white'
            : 'text-studio-muted hover:text-studio-text'
        }`}
      >
        <LayoutGrid className="h-3.5 w-3.5" />
        Bloco
      </button>
      <button
        type="button"
        onClick={() => handleChangeCueViewMode('list')}
        aria-pressed={cueViewMode === 'list'}
        title="Visualizar trechos em lista"
        className={`flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-semibold whitespace-nowrap transition-colors ${
          cueViewMode === 'list'
            ? 'bg-blue-600 text-white'
            : 'text-studio-muted hover:text-studio-text'
        }`}
      >
        <List className="h-3.5 w-3.5" />
        Lista
      </button>
    </div>
  );

  const renderCuesScrollContent = () => {
    if (!snapshot || snapshot.cues.length === 0) {
      return (
        <div className="flex h-full min-h-[140px] flex-col items-center justify-center gap-2 p-6 text-center text-xs text-studio-subtle">
          <p>Escolha uma música, versículo, esboço ou item do culto nas abas abaixo.</p>
        </div>
      );
    }

    if (cueViewMode === 'block') {
      return (
        <div className="grid grid-cols-2 gap-2 p-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {snapshot.cues.map((cue) => {
            const isActive = cue.index === snapshot.activeIndex;
            return (
              <button
                key={`${cue.index}-${cue.label}`}
                ref={(node) => {
                  if (node) {
                    cueItemRefs.current.set(cue.index, node);
                  } else {
                    cueItemRefs.current.delete(cue.index);
                  }
                }}
                type="button"
                onClick={() => void sendCommand({ action: 'JUMP', index: cue.index })}
                className={`flex min-h-[96px] flex-col justify-between gap-1.5 rounded-xl border p-2.5 text-left transition-colors active:scale-[0.98] ${
                  isActive
                    ? 'border-blue-500 bg-blue-600/20 text-blue-950 ring-1 ring-blue-500/45 dark:bg-blue-600/30 dark:text-white'
                    : 'border-studio-border-subtle bg-studio-bg text-studio-text hover:bg-studio-elevated'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1.5">
                  <span
                    className={`font-mono text-[11px] font-bold tabular-nums ${
                      isActive ? 'text-blue-700 dark:text-blue-300' : 'text-studio-muted'
                    }`}
                  >
                    {cue.label}
                    {cue.section ? ` · ${cue.section}` : ''}
                  </span>
                  {isActive && (
                    <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                      No Ar
                    </span>
                  )}
                </div>
                <div
                  className={`w-full whitespace-pre-line break-words text-[13px] font-semibold leading-snug line-clamp-5 ${
                    isActive ? 'text-blue-950 dark:text-white' : 'text-studio-body'
                  }`}
                >
                  {cue.text}
                </div>
              </button>
            );
          })}
        </div>
      );
    }

    return (
      <div className="divide-y divide-studio-border-subtle">
        {snapshot.cues.map((cue) => {
          const isActive = cue.index === snapshot.activeIndex;
          return (
            <button
              key={`${cue.index}-${cue.label}`}
              ref={(node) => {
                if (node) {
                  cueItemRefs.current.set(cue.index, node);
                } else {
                  cueItemRefs.current.delete(cue.index);
                }
              }}
              type="button"
              onClick={() => void sendCommand({ action: 'JUMP', index: cue.index })}
              className={`flex min-h-[58px] w-full items-start gap-3 px-3.5 py-3 text-left transition-colors active:bg-blue-600/20 ${
                isActive
                  ? 'bg-blue-600/18 text-blue-950 dark:bg-blue-600/25 dark:text-white'
                  : 'text-studio-body hover:bg-studio-elevated'
              }`}
            >
              <span
                className={`mt-0.5 w-8 shrink-0 font-mono text-xs font-bold tabular-nums ${
                  isActive ? 'text-blue-700 dark:text-blue-300' : 'text-studio-subtle'
                }`}
              >
                {cue.label}
              </span>
              <div className="min-w-0 flex-1">
                {cue.section && (
                  <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wider text-studio-muted">
                    {cue.section}
                  </div>
                )}
                <div className="whitespace-pre-line break-words text-sm font-medium leading-snug">
                  {cue.text}
                </div>
              </div>
              {isActive && (
                <span className="mt-0.5 shrink-0 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                  No Ar
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  const liveCockpit = isCuesExpanded ? (
    <div className="flex h-full min-h-0 flex-col gap-2">
      {/* Slim Full-Height Header: Song title, slide position, Block/List switch, and Controls toggle */}
      <div className="flex shrink-0 items-center justify-between gap-2 rounded-2xl border border-studio-border bg-studio-surface px-3 py-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-bold text-studio-text">
            {snapshot?.title || snapshot?.modeLabel || 'Slides no Ar'}
          </div>
          <div className="flex items-center gap-1.5 truncate text-[11px] text-studio-muted tabular-nums">
            <span>
              Slide {Math.max(1, (snapshot?.activeIndex ?? 0) + 1)}/{cuesList.length}
            </span>
            {snapshot?.blackout ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-rose-600 dark:text-rose-400">Tela Preta</span>
              </>
            ) : snapshot?.clearText ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-amber-600 dark:text-amber-300">Texto Oculto</span>
              </>
            ) : snapshot?.logoMode ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-sky-600 dark:text-sky-300">Logo</span>
              </>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {cueViewSwitcher}
          <button
            type="button"
            onClick={() => handleToggleLyricsFullHeight(false)}
            title="Mostrar painel completo de controles"
            className="flex h-8 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2 text-[11px] font-semibold text-studio-body whitespace-nowrap hover:bg-studio-elevated"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            Controles
          </button>
        </div>
      </div>

      {sectionQuickJumpBar}

      {/* Full-Height Lyrics Grid / List */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-surface">
        <div className="min-h-0 flex-1 overflow-y-auto">{renderCuesScrollContent()}</div>
      </div>

      {/* Compact Thumb-Zone Bottom Bar (Limpar + Anterior + Próximo + Preto) */}
      <div className="grid shrink-0 grid-cols-[auto_1fr_1fr_auto] gap-2">
        <button
          type="button"
          onClick={() => void sendCommand({ action: 'TOGGLE_CLEAR' })}
          aria-label="Ocultar ou mostrar texto"
          title="Limpar texto"
          className={`flex min-h-[50px] min-w-[54px] flex-col items-center justify-center rounded-2xl border px-2 text-[10px] font-semibold transition-colors active:scale-[0.98] ${
            snapshot?.clearText
              ? 'border-amber-500 bg-amber-500/25 text-amber-900 dark:text-amber-200'
              : 'border-studio-border bg-studio-surface text-studio-body'
          }`}
        >
          <Eraser className="h-4 w-4" />
          <span>Limpar</span>
        </button>
        <button
          type="button"
          disabled={!snapshot?.canPrev}
          onClick={() => void sendCommand({ action: 'PREV' })}
          className="flex min-h-[50px] items-center justify-center gap-1.5 rounded-2xl border border-studio-border bg-studio-elevated px-2 text-sm font-semibold text-studio-text shadow-sm transition-transform active:scale-[0.98] disabled:opacity-35"
        >
          <ChevronLeft className="h-5 w-5 shrink-0" />
          <span>Anterior</span>
        </button>
        <button
          type="button"
          disabled={!snapshot?.canNext}
          onClick={() => void sendCommand({ action: 'NEXT' })}
          className="flex min-h-[50px] items-center justify-center gap-1.5 rounded-2xl bg-blue-600 px-2 text-sm font-bold text-white shadow-md shadow-blue-600/20 transition-transform hover:bg-blue-500 active:scale-[0.98] disabled:opacity-35"
        >
          <span>Próximo</span>
          <ChevronRight className="h-5 w-5 shrink-0" />
        </button>
        <button
          type="button"
          onClick={() => void sendCommand({ action: 'TOGGLE_BLACKOUT' })}
          aria-label="Tela preta"
          title="Tela preta"
          className={`flex min-h-[50px] min-w-[54px] flex-col items-center justify-center rounded-2xl border px-2 text-[10px] font-semibold transition-colors active:scale-[0.98] ${
            snapshot?.blackout
              ? 'border-rose-500 bg-rose-600/25 text-rose-800 dark:text-rose-200'
              : 'border-studio-border bg-studio-surface text-studio-body'
          }`}
        >
          <EyeOff className="h-4 w-4" />
          <span>Preto</span>
        </button>
      </div>
    </div>
  ) : (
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

        {/* Active Live Instagram / Lower-Third / Countdown quick dismiss strip */}
        {(igLiveIsLive || snapshot?.lowerThird.active || snapshot?.countdown.active) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-studio-border-subtle pt-2.5">
            {igLiveIsLive && (
              <button
                type="button"
                onClick={() => handleSelectModule('camera')}
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white shadow-sm active:scale-[0.98]"
              >
                <Instagram className="h-3.5 w-3.5" />
                Live IG NO AR · Abrir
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

      {/* Auto-Listen Remote Toggle & Suggested Bible Verse Card (>=44px touch targets) */}
      {(() => {
        const al = snapshot?.autoListen;
        const isOn = Boolean(al?.enabled);
        const isDownloading = al?.status === 'downloading';
        const isLoading = al?.status === 'loading';
        const isBusy = isDownloading || isLoading;
        const isBibleListen =
          isOn && (al?.status === 'listening-bible' || al?.status === 'waiting-song');
        const isHold = isOn && al?.status === 'paused-manual';
        const label =
          isDownloading
            ? `Baixando modelo offline (${Math.round((al.downloadProgress ?? 0) * 100)}%)`
            : isLoading
              ? `${al.downloadLabel || 'Iniciando escuta no PC...'} · Cancelar`
              : isOn
                ? isHold
                  ? 'Escuta em pausa manual · Parar'
                  : isBibleListen
                    ? 'Ouvindo · Bíblia · Parar'
                    : 'Ouvindo · Louvor · Parar'
                : al && !al.modelReady
                  ? 'Escuta offline (baixar modelo no PC)'
                  : 'Ouvir e trocar / sugerir versículo';
        const suggested = al?.suggestedVerse ?? null;
        return (
          <div className="flex shrink-0 flex-col gap-2">
            <button
              type="button"
              disabled={
                !connected || isDownloading || (Boolean(al) && !al?.modelReady && !isOn && !isLoading)
              }
              onClick={() => void sendCommand({ action: 'TOGGLE_AUTO_LISTEN' })}
              className={`flex min-h-[44px] w-full shrink-0 items-center justify-between gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors active:scale-[0.99] disabled:opacity-50 ${
                isOn && isBibleListen
                  ? 'border-sky-500 bg-sky-600 text-white'
                  : isOn && !isHold
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : isHold
                      ? 'border-amber-500 bg-amber-600/20 text-amber-800 dark:text-amber-200'
                      : 'border-studio-border bg-studio-surface text-studio-text hover:bg-studio-elevated'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                {isBusy ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                ) : isOn ? (
                  <Mic className="h-4 w-4 shrink-0" />
                ) : (
                  <MicOff className="h-4 w-4 shrink-0 text-studio-muted" />
                )}
                <span className="truncate">{label}</span>
              </span>
              {isOn && al?.lastHeardText ? (
                <span className="max-w-[36%] shrink-0 truncate text-[10px] font-normal italic opacity-90">
                  “{al.lastHeardText}”
                </span>
              ) : (
                <span
                  className={`shrink-0 text-[10px] font-semibold uppercase tracking-wide ${
                    isOn ? 'opacity-90' : 'text-studio-muted'
                  }`}
                >
                  {isOn ? 'Ativa' : 'Off'}
                </span>
              )}
            </button>

            {suggested && (
              <div className="rounded-xl border border-amber-500/45 bg-amber-500/10 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <BookOpen className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                      <span className="text-xs font-bold text-studio-text">
                        {suggested.referenceLabel}
                      </span>
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-800 dark:text-amber-200">
                        {suggested.sourceTranslation}
                      </span>
                      <span className="text-[10px] font-medium text-studio-muted">
                        {suggested.matchedBy === 'reference' ? 'Ref. falada' : 'Trecho citado'}
                      </span>
                      <span className="font-mono text-[10px] tabular-nums text-studio-muted">
                        {Math.round(suggested.confidence * 100)}%
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-snug text-studio-body">
                      {suggested.text}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!connected}
                    onClick={() =>
                      void sendCommand({ action: 'DISMISS_SUGGESTED_VERSE', id: suggested.id })
                    }
                    aria-label="Dispensar sugestão de versículo"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!connected}
                    onClick={() =>
                      void sendCommand({
                        action: 'OPEN_SUGGESTED_VERSE',
                        verse: {
                          bookId: suggested.bookId,
                          chapter: suggested.chapter,
                          startVerse: suggested.startVerse,
                          endVerse: suggested.endVerse,
                          translation: suggested.projectionTranslation,
                          sourceTranslation: suggested.sourceTranslation,
                        },
                      })
                    }
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-panel px-3 text-xs font-semibold text-studio-text transition-colors active:scale-[0.99] disabled:opacity-50"
                  >
                    <BookOpen className="h-4 w-4" />
                    Prévia
                  </button>
                  <button
                    type="button"
                    disabled={!connected}
                    onClick={() =>
                      void sendCommand({
                        action: 'PROJECT_SUGGESTED_VERSE',
                        verse: {
                          bookId: suggested.bookId,
                          chapter: suggested.chapter,
                          startVerse: suggested.startVerse,
                          endVerse: suggested.endVerse,
                          translation: suggested.projectionTranslation,
                          sourceTranslation: suggested.sourceTranslation,
                          text: suggested.text,
                        },
                      })
                    }
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white transition-colors active:scale-[0.99] disabled:opacity-50"
                  >
                    <Play className="h-4 w-4" />
                    Projetar
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {sectionQuickJumpBar}

      {/* Scrollable Quick-Jump Cue List / Block Grid */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-surface">
        <div className="flex items-center justify-between gap-2 border-b border-studio-border px-3 py-1.5 text-xs font-semibold text-studio-muted">
          <span className="truncate">
            Slides / Itens no Ar{' '}
            <span className="font-mono text-[11px] tabular-nums">({cuesList.length})</span>
          </span>
          {hasCues && (
            <div className="flex shrink-0 items-center gap-1.5">
              {cueViewSwitcher}
              <button
                type="button"
                onClick={() => handleToggleLyricsFullHeight(true)}
                title="Expandir trechos para ocupar toda altura da tela"
                className="flex h-7 items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-600/12 px-2 text-[11px] font-semibold text-blue-700 whitespace-nowrap hover:bg-blue-600/20 dark:text-blue-300"
              >
                <Maximize2 className="h-3 w-3" />
                Tela cheia
              </button>
            </div>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{renderCuesScrollContent()}</div>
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
          <div className="grid grid-cols-2 gap-2.5 p-3">
            {snapshot.sermonDecks.map((deck) => {
              const isLive = snapshot.activeIds?.deckId === deck.id;
              const thumbUrl =
                deck.hasThumb && deck.coverMediaId && pin
                  ? `/api/remote/media-thumb/${encodeURIComponent(deck.coverMediaId)}?pin=${encodeURIComponent(pin)}`
                  : null;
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
                  className={`group overflow-hidden rounded-xl border text-left transition-all ${
                    isLive
                      ? 'border-blue-500 bg-blue-600/15 ring-1 ring-blue-500/45'
                      : 'border-studio-border bg-studio-bg hover:border-studio-muted/60'
                  }`}
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-black">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={deck.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-blue-400/80">
                        <Layers className="h-5 w-5" />
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/85 via-black/35 to-transparent px-2 pb-1.5 pt-4 text-[10px]">
                      <span className="font-mono font-semibold text-white/95 tabular-nums">
                        {deck.slideCount} {deck.slideCount === 1 ? 'slide' : 'slides'}
                      </span>
                      {isLive && (
                        <span className="font-bold uppercase tracking-wider text-blue-300">
                          No Ar
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="truncate px-2.5 py-2 text-[11px] font-semibold text-studio-text">
                    {deck.name}
                  </div>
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
              placeholder="Nome, cantor ou trecho da letra..."
              className="h-11 w-full rounded-xl border border-studio-border bg-studio-surface pl-10 pr-3 text-sm text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-studio-border bg-studio-surface">
            {filteredSongMatches.length === 0 ? (
              <div className="flex flex-col items-center gap-3 p-6 text-center text-xs text-studio-subtle">
                <p>
                  {songSearch.trim()
                    ? `Nenhuma música encontrada no acervo para “${songSearch.trim()}”.`
                    : 'Nenhuma música cadastrada no acervo ainda.'}
                </p>
                {songSearch.trim().length >= 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSongMode('online');
                      void executeOnlineSearch(songSearch);
                    }}
                    className="flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    Buscar trecho online
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-studio-border-subtle">
                {filteredSongMatches.map(({ song: s, matchedBy, matchedSnippet }) => {
                  const isLive = snapshot?.activeIds?.songId === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        void sendCommand({ action: 'PROJECT_SONG', songId: s.id, slideIndex: 0 });
                        setActiveTab('live');
                      }}
                      className={`flex min-h-[58px] w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                        isLive
                          ? 'bg-blue-600/18 text-blue-950 dark:bg-blue-600/25 dark:text-white'
                          : 'text-studio-body hover:bg-studio-elevated'
                      }`}
                    >
                      <Music className="h-4 w-4 shrink-0 text-blue-400" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-studio-text">{s.title}</div>
                        <div className="truncate text-xs text-studio-muted tabular-nums">
                          {s.artist || 'Louvor'} · {s.slideCount} slides
                        </div>
                        {matchedBy === 'lyrics' && matchedSnippet && songSearch.trim() && (
                          <div className="mt-0.5 truncate text-[11px] italic text-blue-600 dark:text-blue-400">
                            “{matchedSnippet}”
                          </div>
                        )}
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-blue-700 dark:text-blue-300">
                        {isLive ? 'No Ar' : 'Projetar'}
                      </span>
                    </button>
                  );
                })}
                {songSearch.trim().length >= 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSongMode('online');
                      void executeOnlineSearch(songSearch);
                    }}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 px-4 text-xs font-semibold text-blue-700 hover:bg-studio-elevated dark:text-blue-300"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    Buscar “{songSearch.trim()}” também online
                  </button>
                )}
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
              placeholder="Nome, cantor ou trecho da letra..."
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
                Pesquise pelo nome da música, cantor ou qualquer trecho da letra para importar e
                projetar no telão.
              </div>
            ) : (
              <div className="divide-y divide-studio-border-subtle">
                {onlineResults.map((hit) => {
                  const isFetchingThis = onlineFetchingId === hit.id;
                  return (
                    <button
                      key={hit.id}
                      type="button"
                      disabled={Boolean(onlineFetchingId)}
                      onClick={() => void handleSelectOnlineSong(hit)}
                      className="flex min-h-[58px] w-full items-center gap-3 px-4 py-3 text-left text-studio-body hover:bg-studio-elevated active:bg-blue-600/25 disabled:opacity-60"
                    >
                      {isFetchingThis ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-500" />
                      ) : (
                        <Globe className="h-4 w-4 shrink-0 text-blue-400" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-studio-text">
                          {hit.title}
                        </div>
                        <div className="truncate text-xs text-studio-muted">
                          {hit.artist}
                          {hit.matchedBySnippet ? ' · Encontrado pelo trecho' : ''}
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-blue-700 dark:text-blue-300">
                        {isFetchingThis ? 'Baixando...' : 'Projetar'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  const cameraTabContent = (
    <div className="flex h-full flex-col gap-3 overflow-y-auto bg-studio-bg p-4 text-studio-text">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              igLiveIsLive ? 'bg-rose-500/20 text-rose-500' : 'bg-pink-500/15 text-pink-500'
            }`}
          >
            <Instagram className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-studio-text">Live Instagram (9:16)</h2>
              {igLiveIsLive && (
                <span className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                  NO AR · {formatLiveDuration(igLiveSnap?.status.elapsedSeconds ?? 0)}
                </span>
              )}
              {igLiveSnap?.status.state === 'reconnecting' && (
                <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                  Reconectando...
                </span>
              )}
            </div>
            <p className="text-xs text-studio-muted">
              Câmera e microfone do celular vão direto para a Live (nunca para o telão).
            </p>
          </div>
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

      {pageHiddenWarning && cameraActive && (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
          <span>
            Mantenha esta tela aberta para o celular não interromper a câmera ou o áudio na Live.
          </span>
          <button
            type="button"
            onClick={() => setPageHiddenWarning(false)}
            aria-label="Fechar aviso"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg hover:bg-amber-500/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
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

      {/* Primary Start/Stop Broadcast CTA with in-app stop confirmation */}
      {confirmingRemoteStop ? (
        <div className="space-y-2 rounded-xl border border-rose-500/50 bg-rose-500/15 p-3">
          <p className="text-center text-xs font-semibold text-rose-900 dark:text-rose-200">
            Tem certeza que deseja encerrar a Live no Instagram agora?
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setConfirmingRemoteStop(false)}
              className="flex min-h-[42px] items-center justify-center rounded-xl border border-studio-border bg-studio-surface text-xs font-semibold text-studio-text"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmingRemoteStop(false);
                void sendCommand({ action: 'IG_LIVE_STOP' });
              }}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-rose-600 text-xs font-bold text-white"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Confirmar Encerrar
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={
            !igLiveIsLive &&
            !igLiveIsStarting &&
            (!igLiveSnap?.config.hasStreamKey || !igLiveSnap?.status.ffmpegAvailable)
          }
          onClick={() => {
            if (igLiveIsLive) {
              setConfirmingRemoteStop(true);
            } else {
              void sendCommand({ action: igLiveIsStarting ? 'IG_LIVE_STOP' : 'IG_LIVE_START' });
            }
          }}
          className={`flex min-h-[46px] w-full shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-bold text-white shadow-md transition-colors disabled:opacity-45 ${
            igLiveIsLive || igLiveIsStarting
              ? 'bg-rose-600 hover:bg-rose-500'
              : 'bg-pink-600 hover:bg-pink-500'
          }`}
        >
          {igLiveIsLive || igLiveIsStarting ? (
            <>
              <Square className="h-4 w-4 fill-current" />
              {igLiveIsLive ? 'Encerrar Live no Instagram' : 'Parar Conexão'}
            </>
          ) : (
            <>
              <Radio className="h-4 w-4" />
              Iniciar Live no Instagram
            </>
          )}
        </button>
      )}

      {igLiveIsLive && (igLiveSnap?.config.audioMuted || igLiveSnap?.audioSilenceWarning) && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-950 dark:text-amber-200">
          <MicOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            {igLiveSnap?.config.audioMuted
              ? 'Atenção: o áudio da Live está MUDO.'
              : 'Atenção: sem sinal de áudio há mais de 6s. Verifique o microfone/mesa.'}
          </span>
        </div>
      )}

      {igLiveSnap?.status.error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200">
          {igLiveSnap.status.error}
        </div>
      )}

      {/* Compact Readiness Diagnostics Row */}
      {igLiveSnap && (
        <div className="grid grid-cols-4 gap-1.5">
          {[
            {
              label: 'PC .exe',
              ok: igLiveSnap.status.ffmpegAvailable,
              val: igLiveSnap.status.ffmpegAvailable ? 'OK' : 'Offline',
            },
            {
              label: 'Vídeo',
              ok:
                igLiveSnap.config.videoSource === 'local'
                  ? true
                  : igLiveSnap.config.videoSource === 'remote-2'
                    ? Boolean(igLiveSnap.phone2Ready)
                    : igLiveSnap.phoneReady,
              val:
                igLiveSnap.config.videoSource === 'remote-2'
                  ? igLiveSnap.phone2Ready
                    ? igLiveSnap.phone2Transport === 'webrtc'
                      ? 'C2 Fluido'
                      : 'C2 Res.'
                    : 'C2 Off'
                  : igLiveSnap.config.videoSource !== 'local'
                    ? igLiveSnap.phoneReady
                      ? igLiveSnap.phoneTransport === 'webrtc'
                        ? 'C1 Fluido'
                        : 'C1 Res.'
                      : 'C1 Off'
                    : 'PC',
            },
            {
              label: 'Áudio',
              ok:
                !igLiveSnap.config.audioMuted &&
                Boolean(
                  igLiveSnap.hasAudioSignal ||
                    (igLiveSnap.config.audioSource === 'remote' && igLiveSnap.phoneHasAudio)
                ),
              val: igLiveSnap.config.audioMuted
                ? 'Mudo'
                : igLiveSnap.hasAudioSignal
                  ? 'OK'
                  : 'Sem sinal',
            },
            {
              label: 'Chave',
              ok: igLiveSnap.config.hasStreamKey,
              val: igLiveSnap.config.hasStreamKey ? 'OK' : 'Falta',
            },
          ].map((chip) => (
            <div
              key={chip.label}
              className={`rounded-lg border px-2 py-1.5 text-center ${
                chip.ok
                  ? 'border-emerald-500/35 bg-emerald-500/10'
                  : 'border-studio-border bg-studio-surface'
              }`}
            >
              <div className="text-[9px] font-bold uppercase tracking-wider text-studio-muted">
                {chip.label}
              </div>
              <div
                className={`truncate text-[10px] font-semibold ${
                  chip.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {chip.val}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PC -> Phone 9:16 Live Return Preview Monitor (ultra-fluid WebRTC) */}
      <div className="rounded-2xl border border-studio-border bg-studio-surface p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-studio-text">
              Retorno da Live (9:16)
            </span>
            {showLiveReturnPreview && igPreviewTransport === 'webrtc' && (
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                Fluido
              </span>
            )}
            {showLiveReturnPreview && igPreviewTransport === 'jpeg' && (
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                Reserva
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowLiveReturnPreview((v) => !v)}
            className="flex h-7 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-[11px] font-semibold text-studio-body"
          >
            {showLiveReturnPreview ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            {showLiveReturnPreview ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>

        {showLiveReturnPreview && (
          <div className="relative mx-auto mt-2.5 aspect-[9/16] w-full max-w-[200px] overflow-hidden rounded-xl border border-studio-border bg-black shadow-lg">
            {igPreviewStream ? (
              <video
                ref={igPreviewVideoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-contain"
              />
            ) : igPreviewFallbackUrl ? (
              <img
                src={igPreviewFallbackUrl}
                alt="Retorno da Live"
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center px-3 text-center text-[11px] text-white/60">
                <Loader2 className="mb-2 h-5 w-5 animate-spin text-pink-400" />
                Conectando prévia vertical do PC...
              </div>
            )}
            {igLiveIsLive && (
              <div className="absolute left-2 top-2 flex items-center gap-1 rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-bold text-white shadow">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                AO VIVO
              </div>
            )}
          </div>
        )}
      </div>

      {/* Phone Camera Preview & Local Mic Sender */}
      <div
        ref={cameraViewfinderRef}
        className="relative flex min-h-[220px] shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl border border-studio-border bg-studio-panel"
      >
        {cameraActive ? (
          <>
            <video
              ref={cameraVideoRef}
              autoPlay
              playsInline
              muted
              className="h-[240px] w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
            {(() => {
              const curSrc = igLiveSnap?.config.videoSource;
              const isThisPhoneOnAir =
                curSrc === phoneSlot || (phoneSlot === 'remote-1' && curSrc === 'remote');
              return (
                <div
                  className={`absolute left-3 top-3 flex items-center gap-2 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg backdrop-blur-md ${
                    isThisPhoneOnAir ? 'bg-emerald-600/95' : 'bg-amber-600/90'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full bg-white ${
                      isThisPhoneOnAir ? 'animate-pulse' : 'opacity-80'
                    }`}
                  />
                  {isThisPhoneOnAir ? `NO AR · ${phoneSlotLabel}` : `EM ESPERA · ${phoneSlotLabel}`}
                </div>
              );
            })()}

            {cameraOptics.capabilities.zoom &&
              (zoomHudVisible || cameraOptics.values.zoom > cameraOptics.capabilities.zoom.min + 0.05) && (
                <div className="pointer-events-none absolute right-3 top-3 rounded-lg bg-black/70 px-2.5 py-1 font-mono text-xs font-bold text-white tabular-nums backdrop-blur-md">
                  {cameraOptics.values.zoom.toFixed(1)}×
                </div>
              )}

            <div className="absolute bottom-3 flex flex-wrap items-center justify-center gap-2 px-3">
              <button
                type="button"
                disabled={cameraStarting}
                onClick={handleFlipCamera}
                className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/20 bg-black/65 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md hover:bg-black/80 disabled:opacity-60 shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Alternar
              </button>
              {cameraOptics.capabilities.torch && (
                <button
                  type="button"
                  onClick={cameraOptics.toggleTorch}
                  className={`flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold backdrop-blur-md transition-colors shrink-0 ${
                    cameraOptics.values.torch
                      ? 'border-amber-400 bg-amber-500 text-slate-950'
                      : 'border-white/20 bg-black/65 text-white hover:bg-black/80'
                  }`}
                >
                  <Flashlight className="h-3.5 w-3.5" />
                  Lanterna
                </button>
              )}
              <button
                type="button"
                onClick={stopCamera}
                className="min-h-[44px] whitespace-nowrap rounded-xl bg-red-600/95 px-4 py-2 text-xs font-semibold text-white shadow-lg hover:bg-red-500 shrink-0"
              >
                Desligar
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center p-5 text-center">
            <Camera className="mb-2.5 h-10 w-10 text-studio-subtle" />
            <h3 className="text-sm font-semibold text-studio-text">Câmera do Celular Desativada</h3>
            <p className="mt-1 max-w-xs text-xs text-studio-muted">
              Ligue para enviar imagem e microfone ao computador via Wi-Fi para a Live.
            </p>
            <button
              type="button"
              disabled={cameraStarting}
              onClick={() => void startCamera()}
              className="mt-4 flex min-h-[44px] items-center gap-2 rounded-xl bg-pink-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg hover:bg-pink-500 disabled:opacity-60"
            >
              {cameraStarting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {cameraStarting ? 'Conectando...' : 'Ligar Câmera e Microfone'}
            </button>
          </div>
        )}
      </div>

      {cameraActive && (
        <MobileCameraOpticsBar
          capabilities={cameraOptics.capabilities}
          values={cameraOptics.values}
          onChangeZoom={(z) => {
            cameraOptics.setZoom(z);
            showTemporaryZoomHud();
          }}
          onChangeFocusMode={cameraOptics.setFocusMode}
          onChangeFocusDistance={cameraOptics.setFocusDistance}
          onChangeExposure={cameraOptics.setExposure}
        />
      )}

      {/* Phone Mic + Quality Controls */}
      <div className="grid grid-cols-1 gap-2 rounded-2xl border border-studio-border bg-studio-surface p-3">
        <button
          type="button"
          onClick={handleToggleCameraIncludeAudio}
          className={`flex min-h-[40px] items-center justify-between rounded-xl border px-3 text-xs font-semibold transition-colors ${
            cameraIncludeAudio
              ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
              : 'border-studio-border bg-studio-bg text-studio-muted'
          }`}
        >
          <span className="flex items-center gap-2">
            {cameraIncludeAudio ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
            Incluir áudio do celular (microfone)
          </span>
          <span className="text-[10px] font-bold uppercase">
            {cameraIncludeAudio ? 'Ligado' : 'Desligado'}
          </span>
        </button>

        {cameraIncludeAudio && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleSelectCameraAudioMode('music')}
              className={`flex h-8 items-center justify-center rounded-lg border text-[11px] font-semibold transition-colors ${
                cameraAudioMode === 'music'
                  ? 'border-emerald-500/70 bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-studio-border bg-studio-panel text-studio-muted'
              }`}
            >
              Som Música (sem corte)
            </button>
            <button
              type="button"
              onClick={() => handleSelectCameraAudioMode('voice')}
              className={`flex h-8 items-center justify-center rounded-lg border text-[11px] font-semibold transition-colors ${
                cameraAudioMode === 'voice'
                  ? 'border-emerald-500/70 bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-studio-border bg-studio-panel text-studio-muted'
              }`}
            >
              Voz (tira ruído)
            </button>
          </div>
        )}

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => handleSelectCameraQuality('smooth')}
            className={`flex h-8 items-center justify-center rounded-lg border text-[11px] font-semibold transition-colors ${
              cameraQualityPreset === 'smooth'
                ? 'border-emerald-500/70 bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                : 'border-studio-border bg-studio-panel text-studio-muted'
            }`}
          >
            Fluido (720p)
          </button>
          <button
            type="button"
            onClick={() => handleSelectCameraQuality('hd')}
            className={`flex h-8 items-center justify-center rounded-lg border text-[11px] font-semibold transition-colors ${
              cameraQualityPreset === 'hd'
                ? 'border-emerald-500/70 bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                : 'border-studio-border bg-studio-panel text-studio-muted'
            }`}
          >
            HD (720p+)
          </button>
          <button
            type="button"
            onClick={() => handleSelectCameraQuality('fhd')}
            className={`flex h-8 items-center justify-center rounded-lg border text-[11px] font-semibold transition-colors ${
              cameraQualityPreset === 'fhd'
                ? 'border-pink-500/70 bg-pink-600/15 text-pink-700 dark:text-pink-300'
                : 'border-studio-border bg-studio-panel text-studio-muted'
            }`}
          >
            Full HD (1080p)
          </button>
        </div>
      </div>

      {/* Synced Live Configuration on Windows .exe */}
      <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-surface p-3.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-studio-muted">
            Configuração da Live (PC .exe)
          </h3>
          {igLiveSnap && (
            <span className="text-[10px] text-studio-muted">
              {igLiveSnap.config.hasStreamKey
                ? `Chave ••••${igLiveSnap.config.streamKeyLast4}`
                : 'Sem chave salva'}
            </span>
          )}
        </div>

        {/* Phone Slot Identity Selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-studio-text">
              <Smartphone className="h-3.5 w-3.5 text-emerald-500" /> Este celular transmite como
            </span>
            <span className="text-[10px] text-studio-muted">
              {phoneSlotLabel}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(['remote-1', 'remote-2'] as const).map((slotId) => {
              const selected = phoneSlot === slotId;
              const isSlotOnline =
                slotId === 'remote-1'
                  ? Boolean(igLiveSnap?.phone1Ready)
                  : Boolean(igLiveSnap?.phone2Ready);
              return (
                <button
                  key={slotId}
                  type="button"
                  onClick={() => handleSelectPhoneSlot(slotId)}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                    selected
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border-studio-border bg-studio-bg text-studio-muted'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSlotOnline ? 'bg-emerald-500' : 'bg-studio-subtle/50'
                    }`}
                  />
                  {slotId === 'remote-1' ? 'Celular 1' : 'Celular 2'}
                </button>
              );
            })}
          </div>
        </div>

        {/* Video source instant cut */}
        <div className="space-y-1.5 border-t border-studio-border-subtle pt-3">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-studio-text">
            <Video className="h-3.5 w-3.5 text-pink-500" /> Cortar Câmera na Live
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() =>
                void sendCommand({
                  action: 'IG_LIVE_UPDATE_CONFIG',
                  patch: { videoSource: 'local' },
                })
              }
              className={`flex h-9 items-center justify-center gap-1 rounded-xl border px-1.5 text-[11px] font-semibold ${
                igLiveSnap?.config.videoSource === 'local'
                  ? 'border-pink-500 bg-pink-500/15 text-pink-700 dark:text-pink-300'
                  : 'border-studio-border bg-studio-bg text-studio-muted'
              }`}
            >
              PC
            </button>
            <button
              type="button"
              onClick={() =>
                void sendCommand({
                  action: 'IG_LIVE_UPDATE_CONFIG',
                  patch: { videoSource: 'remote-1' },
                })
              }
              className={`flex h-9 items-center justify-center gap-1 rounded-xl border px-1.5 text-[11px] font-semibold ${
                igLiveSnap?.config.videoSource === 'remote-1' ||
                igLiveSnap?.config.videoSource === 'remote'
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-studio-border bg-studio-bg text-studio-muted'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  igLiveSnap?.phone1Ready ? 'bg-emerald-500' : 'bg-studio-subtle/50'
                }`}
              />
              Celular 1
            </button>
            <button
              type="button"
              onClick={() =>
                void sendCommand({
                  action: 'IG_LIVE_UPDATE_CONFIG',
                  patch: { videoSource: 'remote-2' },
                })
              }
              className={`flex h-9 items-center justify-center gap-1 rounded-xl border px-1.5 text-[11px] font-semibold ${
                igLiveSnap?.config.videoSource === 'remote-2'
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-studio-border bg-studio-bg text-studio-muted'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  igLiveSnap?.phone2Ready ? 'bg-emerald-500' : 'bg-studio-subtle/50'
                }`}
              />
              Celular 2
            </button>
          </div>
        </div>

        {/* Audio source + mute + gain + delay */}
        <div className="space-y-2 border-t border-studio-border-subtle pt-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-studio-text">
              <Mic className="h-3.5 w-3.5 text-pink-500" /> Origem do Áudio
            </span>
            <button
              type="button"
              onClick={() =>
                void sendCommand({
                  action: 'IG_LIVE_UPDATE_CONFIG',
                  patch: { audioMuted: !igLiveSnap?.config.audioMuted },
                })
              }
              className={`flex h-6 items-center gap-1 rounded-md px-2 text-[10px] font-bold ${
                igLiveSnap?.config.audioMuted
                  ? 'bg-rose-600 text-white'
                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {igLiveSnap?.config.audioMuted ? (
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
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                void sendCommand({
                  action: 'IG_LIVE_UPDATE_CONFIG',
                  patch: { audioSource: 'local' },
                })
              }
              className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold ${
                igLiveSnap?.config.audioSource === 'local'
                  ? 'border-pink-500 bg-pink-500/15 text-pink-700 dark:text-pink-300'
                  : 'border-studio-border bg-studio-bg text-studio-muted'
              }`}
            >
              <Mic className="h-3.5 w-3.5" /> Mesa / PC
            </button>
            <button
              type="button"
              onClick={() =>
                void sendCommand({
                  action: 'IG_LIVE_UPDATE_CONFIG',
                  patch: { audioSource: 'remote' },
                })
              }
              className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold ${
                igLiveSnap?.config.audioSource === 'remote'
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-studio-border bg-studio-bg text-studio-muted'
              }`}
            >
              <Wifi className="h-3.5 w-3.5" /> Celular Wi-Fi
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 text-[11px]">
            <label className="space-y-1">
              <div className="flex justify-between text-studio-muted">
                <span>Volume</span>
                <span className="font-mono">
                  {Math.round((igLiveSnap?.config.audioGain ?? 1) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.05}
                value={igLiveSnap?.config.audioGain ?? 1}
                onChange={(e) =>
                  void sendCommand({
                    action: 'IG_LIVE_UPDATE_CONFIG',
                    patch: { audioGain: Number(e.target.value) },
                  })
                }
                className="w-full accent-pink-500"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between text-studio-muted">
                <span>Atraso (ms)</span>
                <span className="font-mono">{igLiveSnap?.config.audioDelayMs ?? 0}ms</span>
              </div>
              <input
                type="range"
                min={0}
                max={1000}
                step={20}
                value={igLiveSnap?.config.audioDelayMs ?? 0}
                onChange={(e) =>
                  void sendCommand({
                    action: 'IG_LIVE_UPDATE_CONFIG',
                    patch: { audioDelayMs: Number(e.target.value) },
                  })
                }
                className="w-full accent-pink-500"
              />
            </label>
          </div>
        </div>

        {/* Overlays toggles */}
        <div className="space-y-2 border-t border-studio-border-subtle pt-3">
          <span className="text-xs font-semibold text-studio-text">
            Textos sobrepostos na Live
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { key: 'bible', label: 'Versículos', icon: BookOpen },
                { key: 'song', label: 'Letras', icon: Music },
                { key: 'outline', label: 'Esboço', icon: Layers },
                { key: 'lowerThird', label: 'Avisos', icon: Megaphone },
                { key: 'logo', label: 'Logo', icon: Shield },
                { key: 'pix', label: 'PIX', icon: QrCode },
              ] as Array<{ key: keyof InstagramLiveOverlays; label: string; icon: typeof BookOpen }>
            ).map(({ key, label, icon: Icon }) => {
              const active = Boolean(igLiveSnap?.config.overlays[key]);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() =>
                    void sendCommand({
                      action: 'IG_LIVE_UPDATE_CONFIG',
                      patch: { overlays: { [key]: !active } },
                    })
                  }
                  className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'border-pink-500/70 bg-pink-500/15 text-pink-700 dark:text-pink-300'
                      : 'border-studio-border bg-studio-bg text-studio-muted'
                  }`}
                >
                  <Icon className="h-3 w-3 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Collapsible RTMPS URL & Stream Key panel */}
        <div className="border-t border-studio-border-subtle pt-2">
          <button
            type="button"
            onClick={() => setShowRemoteRtmpPanel((v) => !v)}
            className="flex w-full items-center justify-between py-1 text-xs font-semibold text-studio-body hover:text-studio-text"
          >
            <span>Servidor RTMPS &amp; Chave do Instagram</span>
            {showRemoteRtmpPanel ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
          {showRemoteRtmpPanel && (
            <div className="mt-2 space-y-2">
              <input
                type="text"
                value={remoteRtmpUrl}
                onChange={(e) => {
                  remoteRtmpDirtyRef.current = true;
                  setRemoteRtmpUrl(e.target.value);
                }}
                placeholder="rtmps://live-upload.instagram.com:443/rtmp/"
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-[11px] text-studio-text focus:border-pink-500 focus:outline-none"
              />
              <div className="relative">
                <input
                  type={showRemoteIgKey ? 'text' : 'password'}
                  value={remoteStreamKey}
                  onChange={(e) => setRemoteStreamKey(e.target.value)}
                  placeholder={
                    igLiveSnap?.config.hasStreamKey
                      ? `Chave atual (••••${igLiveSnap.config.streamKeyLast4}) — cole nova para trocar`
                      : 'Cole a chave do Instagram Live Producer'
                  }
                  className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg pl-3 pr-9 font-mono text-[11px] text-studio-text focus:border-pink-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowRemoteIgKey((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-studio-muted"
                >
                  {showRemoteIgKey ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <button
                type="button"
                onClick={handleSaveRemoteIgKey}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-pink-600 text-xs font-semibold text-white hover:bg-pink-500"
              >
                {remoteIgKeySaved ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> Salvo no Notebook!
                  </>
                ) : (
                  'Salvar chave no PC'
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const sidebarNavItems: Array<{ id: RemoteTab; label: string; icon: typeof Radio }> = [
    { id: 'live', label: 'Ao Vivo', icon: Radio },
    { id: 'songs', label: 'Músicas & Culto', icon: Music },
    { id: 'bible', label: 'Bíblia Sagrada', icon: BookOpen },
    { id: 'emet', label: 'Esboço Emet', icon: FileText },
    { id: 'notices', label: 'Avisos & Palco', icon: Megaphone },
    { id: 'media', label: 'Mídia, PIX & Insta', icon: ImageIcon },
    { id: 'themes', label: 'Temas & Fundos', icon: Palette },
    { id: 'escalas', label: 'Escalas de Mídia', icon: Users },
    ...(snapshot?.instagramLive
      ? [{ id: 'camera' as RemoteTab, label: 'Live Instagram', icon: Instagram }]
      : []),
    ...(snapshot?.dmx ? [{ id: 'dmx' as RemoteTab, label: 'Iluminação DMX', icon: Lightbulb }] : []),
    { id: 'settings', label: 'Configurações', icon: Settings },
  ];

  const handleSelectModule = (tab: RemoteTab) => {
    setActiveTab(tab);
    setDrawerOpen(false);
    if (tab === 'emet') {
      setServiceSubTab('outlines');
    } else if (tab === 'songs') {
      setServiceSubTab('order');
    }
  };

  const activeModuleMeta =
    sidebarNavItems.find((item) => item.id === activeTab) ?? sidebarNavItems[0];

  const settingsTabContent = (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto pb-2 pr-0.5">
      <div className="rounded-2xl border border-studio-border bg-studio-surface p-4 space-y-3">
        <h3 className="text-sm font-semibold text-studio-text">Aparência neste Celular</h3>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              if (uiPrefs.theme !== 'dark') toggleTheme();
            }}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-colors ${
              uiPrefs.theme === 'dark'
                ? 'border-blue-500 bg-blue-600/15 text-blue-700 dark:text-blue-300'
                : 'border-studio-border bg-studio-bg text-studio-body'
            }`}
          >
            <Moon className="h-4 w-4" />
            Tema Escuro
          </button>
          <button
            type="button"
            onClick={() => {
              if (uiPrefs.theme !== 'light') toggleTheme();
            }}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-colors ${
              uiPrefs.theme === 'light'
                ? 'border-blue-500 bg-blue-600/15 text-blue-700 dark:text-blue-300'
                : 'border-studio-border bg-studio-bg text-studio-body'
            }`}
          >
            <Sun className="h-4 w-4" />
            Tema Claro
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-studio-border bg-studio-surface p-4 space-y-3">
        <h3 className="text-sm font-semibold text-studio-text">Conexão com o Computador</h3>
        <div className="space-y-1.5 text-xs text-studio-muted">
          <div className="flex items-center justify-between">
            <span>Status</span>
            <span className={`font-semibold ${connected ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
              {connected ? 'Conectado via Wi-Fi' : 'Reconectando...'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>PIN atual</span>
            <span className="font-mono font-semibold text-studio-text tabular-nums">{pin || '—'}</span>
          </div>
          {snapshot?.dmx && (
            <div className="flex items-center justify-between">
              <span>Palco DMX</span>
              <span className="font-medium text-studio-text">
                {snapshot.dmx.zones.length} refletores sincronizados
              </span>
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => connectStream(pin)}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text"
          >
            <RefreshCw className="h-4 w-4" />
            Reconectar
          </button>
          <button
            type="button"
            onClick={() => {
              if (esRef.current) {
                esRef.current.close();
                esRef.current = null;
              }
              setConnected(false);
              setPin('');
              setPinInput('');
              setSnapshot(null);
            }}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-600/10 text-xs font-semibold text-rose-700 dark:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
            Trocar PIN
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-studio-border bg-studio-surface p-4 space-y-2 text-xs text-studio-muted">
        <h3 className="text-sm font-semibold text-studio-text">Uso em Equipe</h3>
        <p>
          {snapshot?.dmx ? (
            <>
              Vários celulares podem ficar conectados ao mesmo tempo neste PIN — por exemplo, um operador cuidando da projeção e outro na aba <strong className="text-studio-text">Iluminação DMX</strong>.
            </>
          ) : snapshot?.instagramLive ? (
            'Vários celulares podem ficar conectados ao mesmo tempo neste PIN — por exemplo, um operador cuidando da projeção e outro da Live Instagram ou dos avisos.'
          ) : (
            'Vários celulares podem ficar conectados ao mesmo tempo neste PIN — por exemplo, um operador cuidando da projeção e outro dos avisos ou da escala.'
          )}
        </p>
      </div>
    </div>
  );

  const renderActiveWorkspace = (tab: RemoteTab) => {
    switch (tab) {
      case 'live':
        return liveCockpit;
      case 'songs':
        return (
          <div className="flex h-full min-h-0 flex-col gap-3">
            <div className="grid shrink-0 grid-cols-2 gap-1 rounded-xl border border-studio-border bg-studio-surface p-1">
              <button
                type="button"
                onClick={() => setServiceSubTab('order')}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold ${
                  serviceSubTab === 'order' ? 'bg-blue-600 text-white' : 'text-studio-muted'
                }`}
              >
                <ListMusic className="h-3.5 w-3.5" />
                Ordem do Culto
              </button>
              <button
                type="button"
                onClick={() => setServiceSubTab('sermons')}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold ${
                  serviceSubTab === 'sermons' ? 'bg-blue-600 text-white' : 'text-studio-muted'
                }`}
              >
                <Music className="h-3.5 w-3.5" />
                Biblioteca
              </button>
            </div>
            <div className="min-h-0 flex-1">
              {serviceSubTab === 'order' ? serviceTabContent : songsTabContent}
            </div>
          </div>
        );
      case 'bible':
        return <RemoteBibleTab snapshot={snapshot} onSendCommand={sendCommand} />;
      case 'emet':
        return serviceTabContent;
      case 'notices':
        return <RemoteMoreTab snapshot={snapshot} onSendCommand={sendCommand} pin={pin} forcedSection="stage" />;
      case 'media':
        return <RemoteMoreTab snapshot={snapshot} onSendCommand={sendCommand} pin={pin} forcedSection="media" />;
      case 'themes':
        return <RemoteMoreTab snapshot={snapshot} onSendCommand={sendCommand} pin={pin} forcedSection="visual" />;
      case 'escalas':
        return <RemoteEscalasTab snapshot={snapshot} onSendCommand={sendCommand} />;
      case 'camera':
        return cameraTabContent;
      case 'dmx':
        return <RemoteDmxTab snapshot={snapshot} onSendCommand={sendCommand} />;
      case 'settings':
        return settingsTabContent;
    }
  };

  const renderSidebarList = (collapsed: boolean, isDrawer: boolean) => (
    <div className={`space-y-1 ${collapsed ? 'p-2' : 'p-2.5'}`}>
      {sidebarNavItems.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        const isCameraLive = item.id === 'camera' && (cameraActive || igLiveIsLive);
        const isDmxBlackout = item.id === 'dmx' && Boolean(snapshot?.dmx?.blackout);
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelectModule(item.id)}
            title={item.label}
            className={`relative flex min-h-[44px] w-full items-center rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
              collapsed ? 'justify-center px-0' : 'gap-3 px-3'
            } ${
              active
                ? 'bg-blue-600/12 text-blue-700 font-semibold dark:bg-blue-600/18 dark:text-blue-300'
                : 'text-studio-body hover:bg-studio-elevated hover:text-studio-text'
            }`}
          >
            <Icon
              className={`h-4 w-4 shrink-0 ${
                active
                  ? 'text-blue-600 dark:text-blue-400'
                  : isDmxBlackout
                    ? 'text-rose-500'
                    : 'text-studio-muted'
              }`}
            />
            {(!collapsed || isDrawer) && (
              <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>
            )}
            {isCameraLive && (
              <span
                className={`h-2 w-2 shrink-0 rounded-full bg-rose-500 ${
                  collapsed && !isDrawer ? 'absolute right-2 top-2' : ''
                }`}
              />
            )}
          </button>
        );
      })}
    </div>
  );

  if (uiMode === 'choose') {
    return (
      <MobileModeSelector
        connected={connected}
        churchTitle={snapshot?.title}
        theme={uiPrefs.theme}
        onToggleTheme={toggleTheme}
        onSelectMode={(mode) => setUiMode(mode)}
      />
    );
  }

  if (uiMode === 'advanced') {
    return (
      <Suspense
        fallback={
          <div className="flex h-[100dvh] w-full flex-col items-center justify-center gap-3 bg-studio-bg text-studio-muted">
            <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
            <span className="text-xs font-medium">Carregando Modo Avançado...</span>
          </div>
        }
      >
        <MobileAdvancedShell
          pin={pin}
          snapshot={snapshot}
          connected={connected}
          theme={uiPrefs.theme}
          cameraTabContent={cameraTabContent}
          onToggleTheme={toggleTheme}
          onSwitchToControl={() => setUiMode('control')}
          onSendCommand={sendCommandStrict}
        />
      </Suspense>
    );
  }

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-studio-bg text-studio-text">
      {/* Desktop / Wide Tablet Collapsible Left Sidebar (mirrors PC app) */}
      <aside
        className={`hidden min-h-0 shrink-0 flex-col border-r border-studio-border bg-studio-rail transition-[width] duration-150 lg:flex ${
          sidebarCollapsed ? 'w-16' : 'w-56'
        }`}
      >
        <div
          className={`flex h-12 shrink-0 items-center border-b border-studio-border ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-3.5'
          }`}
        >
          {!sidebarCollapsed && (
            <span className="text-sm font-bold tracking-tight text-studio-text whitespace-nowrap">
              Lumina <span className="font-editorial-serif italic text-blue-600 dark:text-blue-400">Remoto</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={sidebarCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {renderSidebarList(sidebarCollapsed, false)}
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer Overlay */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
          />
          <aside className="relative z-10 flex h-full w-[272px] max-w-[82vw] flex-col border-r border-studio-border bg-studio-rail shadow-2xl">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-studio-border px-4">
              <span className="text-base font-bold tracking-tight text-studio-text whitespace-nowrap">
                Lumina <span className="font-editorial-serif italic text-blue-600 dark:text-blue-400">Worship</span>
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fechar menu lateral"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto py-1">
              {renderSidebarList(false, true)}
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Compact Sticky Header (48px — stays well below 15% mobile height cap) */}
        <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-studio-border bg-studio-panel/95 px-2.5 backdrop-blur-md">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Abrir menu de módulos"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-studio-text hover:bg-studio-elevated lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-bold text-studio-text">
                {activeModuleMeta.label}
              </div>
              <div className="truncate text-[10px] text-studio-muted">
                {snapshot?.title || 'Aguardando painel do operador'}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setUiMode('advanced')}
              title="Abrir Modo Avançado completo"
              className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-600/12 px-2 text-[11px] font-semibold text-blue-700 whitespace-nowrap hover:bg-blue-600/20 dark:text-blue-300"
            >
              <Layers className="h-3.5 w-3.5" />
              Avançado
            </button>
            {activeTab !== 'dmx' && snapshot?.dmx && (
              <button
                type="button"
                onClick={() => handleSelectModule('dmx')}
                title="Abrir mesa Palco DMX"
                aria-label="Abrir mesa Palco DMX"
                className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                  snapshot.dmx.blackout
                    ? 'border-rose-500/60 bg-rose-600/15 text-rose-600 dark:text-rose-300'
                    : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated'
                }`}
              >
                <Lightbulb className="h-4 w-4" />
              </button>
            )}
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

        {/* Workspace Content */}
        <main className="min-h-0 flex-1 overflow-hidden p-3 lg:p-4">
          <div className="mx-auto h-full w-full max-w-5xl min-h-0">
            {renderActiveWorkspace(activeTab)}
          </div>
        </main>
      </div>
    </div>
  );
}
