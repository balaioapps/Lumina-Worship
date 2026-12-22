import { useCallback, useEffect, useRef, useState } from 'react';
import { useCustomMediaUrl } from './useCustomMediaUrl';
import { startCameraBroadcaster, startCameraViewer } from '../lib/liveCameraRtc';
import {
  DEFAULT_INSTAGRAM_LIVE_STATUS,
  IG_LIVE_HEIGHT,
  IG_LIVE_STORAGE_KEY,
  IG_LIVE_WIDTH,
  drawInstagramLiveFrame,
  isRemoteVideoSource,
  loadInstagramLiveConfig,
  mergeInstagramLiveConfig,
  saveInstagramLiveConfig,
} from '../lib/instagramLiveCompositor';
import type {
  InstagramLiveConfig,
  InstagramLiveConfigPatch,
  InstagramLiveStatus,
  LiveOutputState,
} from '../types/worship';
import type { CameraFeedStatus } from '../components/operator/LiveCameraModal';

import type { StudioArt } from '../types/studio';
import type { InstagramConfig, PixOfferConfig } from '../types/worship';

interface UseInstagramLiveEngineOptions {
  enabled?: boolean;
  liveState: LiveOutputState;
  feedStatus: CameraFeedStatus;
  localCameraStream: MediaStream | null;
  localCameraActive: boolean;
  onStartLocalCamera: (deviceId?: string) => Promise<boolean>;
  studioArt?: StudioArt | null;
  studioArtStartedAtMs?: number;
  studioArtAsOverlay?: boolean;
  pixConfig?: PixOfferConfig;
  instagramConfig?: InstagramConfig;
}

function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'video/webm';
  const candidates = [
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=h264,opus',
    'video/webm;codecs=vp9,opus',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return 'video/webm';
}

function getOpaque2dContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  return canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d');
}

export function useInstagramLiveEngine({
  enabled = true,
  liveState,
  feedStatus,
  localCameraStream,
  localCameraActive,
  onStartLocalCamera,
  studioArt = null,
  studioArtStartedAtMs = 0,
  studioArtAsOverlay = false,
  pixConfig,
  instagramConfig,
}: UseInstagramLiveEngineOptions) {
  const [config, setConfig] = useState<InstagramLiveConfig>(() => loadInstagramLiveConfig());
  const [status, setStatus] = useState<InstagramLiveStatus>(() => ({
    ...DEFAULT_INSTAGRAM_LIVE_STATUS,
    ffmpegAvailable: Boolean(window.luminaDesktop?.igLive),
  }));
  const [localAudioDevices, setLocalAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [localVideoDevices, setLocalVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioLevel, setAudioLevel] = useState(0);
  const [hasAudioSignal, setHasAudioSignal] = useState(false);
  const [audioSilenceWarning, setAudioSilenceWarning] = useState(false);
  const [phone1Stream, setPhone1Stream] = useState<MediaStream | null>(null);
  const [phone1Transport, setPhone1Transport] = useState<'webrtc' | 'mjpeg' | 'none'>('none');
  const [phone1HasAudio, setPhone1HasAudio] = useState(false);
  const [phone2Stream, setPhone2Stream] = useState<MediaStream | null>(null);
  const [phone2Transport, setPhone2Transport] = useState<'webrtc' | 'mjpeg' | 'none'>('none');
  const [phone2HasAudio, setPhone2HasAudio] = useState(false);
  const [previewTestActive, setPreviewTestActive] = useState(false);
  const [igPreviewViewers, setIgPreviewViewers] = useState(0);
  const [igPreviewRtcConnected, setIgPreviewRtcConnected] = useState(0);
  const [slot1ReconnectNonce, setSlot1ReconnectNonce] = useState(0);
  const [slot2ReconnectNonce, setSlot2ReconnectNonce] = useState(0);
  const [phone1LastFrameAgeMs, setPhone1LastFrameAgeMs] = useState<number>(Infinity);
  const [phone2LastFrameAgeMs, setPhone2LastFrameAgeMs] = useState<number>(Infinity);
  const [failoverNotice, setFailoverNotice] = useState<string | null>(null);
  const lastNonSilentAtRef = useRef<number>(0);
  const phone1LastFrameAtRef = useRef<number>(0);
  const phone2LastFrameAtRef = useRef<number>(0);
  const phone1PrevTimeRef = useRef<number>(-1);
  const phone2PrevTimeRef = useRef<number>(-1);
  const lastFailoverAtRef = useRef<number>(0);
  const liveStartedAtLocalRef = useRef<number>(0);
  const igPreviewViewersRef = useRef(0);
  const igPreviewRtcConnectedRef = useRef(0);
  const isLiveStateRef = useRef(false);

  const liveStateRef = useRef(liveState);
  liveStateRef.current = liveState;
  const configRef = useRef(config);
  configRef.current = config;
  const studioArtRef = useRef(studioArt);
  studioArtRef.current = studioArt;
  const studioArtStartRef = useRef(studioArtStartedAtMs);
  studioArtStartRef.current = studioArtStartedAtMs;
  const studioArtOverlayRef = useRef(studioArtAsOverlay);
  studioArtOverlayRef.current = studioArtAsOverlay;
  const pixConfigRef = useRef(pixConfig);
  pixConfigRef.current = pixConfig;
  const igConfigRef = useRef(instagramConfig);
  igConfigRef.current = instagramConfig;

  // Offscreen DOM media elements shared with the 9:16 preview & broadcast canvas
  const localVideoElRef = useRef<HTMLVideoElement | null>(null);
  const phone1VideoElRef = useRef<HTMLVideoElement | null>(null);
  const phone2VideoElRef = useRef<HTMLVideoElement | null>(null);
  const phone1MjpegImgRef = useRef<HTMLImageElement | null>(null);
  const phone2MjpegImgRef = useRef<HTMLImageElement | null>(null);
  const logoImgElRef = useRef<HTMLImageElement | null>(null);
  const broadcastCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewStreamCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const combinedStreamRef = useRef<MediaStream | null>(null);
  const captureVideoTrackRef = useRef<MediaStreamTrack | null>(null);
  const activeMimeTypeRef = useRef<string>('video/webm');
  const activeRecorderSpawnSeqRef = useRef<number>(0);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());
  const drawTimerRef = useRef<number | null>(null);
  const previewOnlyTimerRef = useRef<number | null>(null);

  // Audio mixing graph refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const delayNodeRef = useRef<DelayNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const activeAudioNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const localMicStreamRef = useRef<MediaStream | null>(null);

  // Resolve church logo URL for canvas watermark
  const churchLogo = useCustomMediaUrl(liveState.settings.churchLogoId ?? null);

  useEffect(() => {
    if (!enabled || !churchLogo.url) {
      logoImgElRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = churchLogo.url;
    logoImgElRef.current = img;
  }, [enabled, churchLogo.url]);

  // Create offscreen video & canvas elements only while the module is enabled
  useEffect(() => {
    if (!enabled) {
      if (drawTimerRef.current !== null) {
        window.clearInterval(drawTimerRef.current);
        drawTimerRef.current = null;
      }
      if (previewOnlyTimerRef.current !== null) {
        window.clearInterval(previewOnlyTimerRef.current);
        previewOnlyTimerRef.current = null;
      }
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.ondataavailable = null;
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      recorderRef.current = null;
      activeRecorderSpawnSeqRef.current = 0;
      if (captureVideoTrackRef.current) {
        try {
          captureVideoTrackRef.current.stop();
        } catch {
          // ignore
        }
        captureVideoTrackRef.current = null;
      }
      combinedStreamRef.current = null;
      if (localMicStreamRef.current) {
        localMicStreamRef.current.getTracks().forEach((t) => t.stop());
        localMicStreamRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
        gainNodeRef.current = null;
        delayNodeRef.current = null;
        analyserRef.current = null;
        audioDestRef.current = null;
        activeAudioNodeRef.current = null;
      }
      localVideoElRef.current = null;
      phone1VideoElRef.current = null;
      phone2VideoElRef.current = null;
      phone1MjpegImgRef.current = null;
      phone2MjpegImgRef.current = null;
      broadcastCanvasRef.current = null;
      previewStreamCanvasRef.current = null;
      setPreviewTestActive(false);
      setAudioLevel(0);
      setHasAudioSignal(false);
      setAudioSilenceWarning(false);
      setIgPreviewViewers(0);
      setIgPreviewRtcConnected(0);
      if (isLiveStateRef.current && window.luminaDesktop?.igLive) {
        void window.luminaDesktop.igLive.stop().catch(() => {});
      }
      return;
    }

    const lv = document.createElement('video');
    lv.autoplay = true;
    lv.playsInline = true;
    lv.muted = true;
    localVideoElRef.current = lv;

    const pv1 = document.createElement('video');
    pv1.autoplay = true;
    pv1.playsInline = true;
    pv1.muted = true;
    phone1VideoElRef.current = pv1;

    const pv2 = document.createElement('video');
    pv2.autoplay = true;
    pv2.playsInline = true;
    pv2.muted = true;
    phone2VideoElRef.current = pv2;

    const canvas = document.createElement('canvas');
    canvas.width = IG_LIVE_WIDTH;
    canvas.height = IG_LIVE_HEIGHT;
    broadcastCanvasRef.current = canvas;

    // Downscaled 360x640 canvas strictly for PC -> Phone 9:16 live return preview (ultra-light & silky smooth!)
    const prevCanvas = document.createElement('canvas');
    prevCanvas.width = 360;
    prevCanvas.height = 640;
    previewStreamCanvasRef.current = prevCanvas;

    return () => {
      if (drawTimerRef.current !== null) {
        window.clearInterval(drawTimerRef.current);
        drawTimerRef.current = null;
      }
      if (previewOnlyTimerRef.current !== null) {
        window.clearInterval(previewOnlyTimerRef.current);
        previewOnlyTimerRef.current = null;
      }
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.ondataavailable = null;
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      recorderRef.current = null;
      activeRecorderSpawnSeqRef.current = 0;
      if (captureVideoTrackRef.current) {
        try {
          captureVideoTrackRef.current.stop();
        } catch {
          // ignore
        }
        captureVideoTrackRef.current = null;
      }
      combinedStreamRef.current = null;
      lv.srcObject = null;
      pv1.srcObject = null;
      pv2.srcObject = null;
      localVideoElRef.current = null;
      phone1VideoElRef.current = null;
      phone2VideoElRef.current = null;
      broadcastCanvasRef.current = null;
      previewStreamCanvasRef.current = null;
      if (localMicStreamRef.current) {
        localMicStreamRef.current.getTracks().forEach((t) => t.stop());
        localMicStreamRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
        gainNodeRef.current = null;
        delayNodeRef.current = null;
        analyserRef.current = null;
        audioDestRef.current = null;
        activeAudioNodeRef.current = null;
      }
    };
  }, [enabled]);

  // Bind local PC camera stream to offscreen video element
  useEffect(() => {
    const el = localVideoElRef.current;
    if (!el) return;
    if (enabled && localCameraStream && localCameraActive) {
      el.srcObject = localCameraStream;
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [enabled, localCameraStream, localCameraActive]);

  const slot1Active = feedStatus.slots
    ? Boolean(feedStatus.slots['remote-1']?.active)
    : feedStatus.active && feedStatus.source === 'remote';
  const slot2Active = feedStatus.slots
    ? Boolean(feedStatus.slots['remote-2']?.active)
    : false;
  const slot1HasAudioMeta = feedStatus.slots
    ? Boolean(feedStatus.slots['remote-1']?.hasAudio)
    : Boolean(feedStatus.hasAudio);
  const slot2HasAudioMeta = feedStatus.slots
    ? Boolean(feedStatus.slots['remote-2']?.hasAudio)
    : false;

  const phone1Ready = slot1Active || phone1Transport === 'webrtc';
  const phone2Ready = slot2Active || phone2Transport === 'webrtc';

  // Subscribe simultaneously to Celular 1 (remote-1) WebRTC stream for zero-lag switching
  useEffect(() => {
    const shouldListen =
      enabled &&
      (slot1Active ||
        config.videoSource === 'remote-1' ||
        config.videoSource === 'remote' ||
        config.audioSource === 'remote');
    if (!shouldListen) {
      setPhone1Stream(null);
      setPhone1HasAudio(false);
      setPhone1Transport('none');
      return;
    }

    let gotWebRtc = false;
    const viewer = startCameraViewer({
      slot: 'remote-1',
      onStream: (incoming) => {
        setPhone1Stream(incoming);
        setPhone1HasAudio(Boolean(incoming && incoming.getAudioTracks().length > 0));
        if (incoming) {
          gotWebRtc = true;
          setPhone1Transport('webrtc');
        }
      },
      onTransportChange: (t) => {
        if (t === 'webrtc') {
          gotWebRtc = true;
          setPhone1Transport('webrtc');
        } else {
          setPhone1Transport(slot1Active ? 'mjpeg' : 'none');
        }
      },
    });

    const fallbackTimer = window.setTimeout(() => {
      if (!gotWebRtc && slot1Active) {
        setPhone1Transport((prev) => (prev === 'webrtc' ? 'webrtc' : 'mjpeg'));
      }
    }, 2200);

    return () => {
      window.clearTimeout(fallbackTimer);
      viewer.stop();
    };
  }, [enabled, slot1Active, config.videoSource, config.audioSource, slot1ReconnectNonce]);

  // Subscribe simultaneously to Celular 2 (remote-2) WebRTC stream for zero-lag switching
  useEffect(() => {
    const shouldListen =
      enabled &&
      (slot2Active ||
        config.videoSource === 'remote-2' ||
        config.audioSource === 'remote');
    if (!shouldListen) {
      setPhone2Stream(null);
      setPhone2HasAudio(false);
      setPhone2Transport('none');
      return;
    }

    let gotWebRtc = false;
    const viewer = startCameraViewer({
      slot: 'remote-2',
      onStream: (incoming) => {
        setPhone2Stream(incoming);
        setPhone2HasAudio(Boolean(incoming && incoming.getAudioTracks().length > 0));
        if (incoming) {
          gotWebRtc = true;
          setPhone2Transport('webrtc');
        }
      },
      onTransportChange: (t) => {
        if (t === 'webrtc') {
          gotWebRtc = true;
          setPhone2Transport('webrtc');
        } else {
          setPhone2Transport(slot2Active ? 'mjpeg' : 'none');
        }
      },
    });

    const fallbackTimer = window.setTimeout(() => {
      if (!gotWebRtc && slot2Active) {
        setPhone2Transport((prev) => (prev === 'webrtc' ? 'webrtc' : 'mjpeg'));
      }
    }, 2200);

    return () => {
      window.clearTimeout(fallbackTimer);
      viewer.stop();
    };
  }, [enabled, slot2Active, config.videoSource, config.audioSource, slot2ReconnectNonce]);

  // Bind Celular 1 & Celular 2 WebRTC video streams to dedicated offscreen <video> elements
  useEffect(() => {
    const el = phone1VideoElRef.current;
    if (!el) return;
    if (enabled && phone1Stream && phone1Stream.getVideoTracks().length > 0) {
      el.srcObject = phone1Stream;
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [enabled, phone1Stream]);

  useEffect(() => {
    const el = phone2VideoElRef.current;
    if (!el) return;
    if (enabled && phone2Stream && phone2Stream.getVideoTracks().length > 0) {
      el.srcObject = phone2Stream;
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [enabled, phone2Stream]);

  // Maintain lightweight MJPEG fallback images ONLY when WebRTC did not connect after the 2.2s head-start
  useEffect(() => {
    if (enabled && slot1Active && phone1Transport === 'mjpeg') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = `/api/camera/stream?slot=remote-1&t=${Date.now()}`;
      phone1MjpegImgRef.current = img;
      return () => {
        img.src = '';
        if (phone1MjpegImgRef.current === img) phone1MjpegImgRef.current = null;
      };
    }
    phone1MjpegImgRef.current = null;
  }, [enabled, slot1Active, phone1Transport]);

  useEffect(() => {
    if (enabled && slot2Active && phone2Transport === 'mjpeg') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = `/api/camera/stream?slot=remote-2&t=${Date.now()}`;
      phone2MjpegImgRef.current = img;
      return () => {
        img.src = '';
        if (phone2MjpegImgRef.current === img) phone2MjpegImgRef.current = null;
      };
    }
    phone2MjpegImgRef.current = null;
  }, [enabled, slot2Active, phone2Transport]);

  // Track frame freshness for Celular 1 & Celular 2 so operators see real health and failover detects frozen feeds
  useEffect(() => {
    if (!enabled) {
      setPhone1LastFrameAgeMs(Infinity);
      setPhone2LastFrameAgeMs(Infinity);
      phone1LastFrameAtRef.current = 0;
      phone2LastFrameAtRef.current = 0;
      return;
    }

    const tick = () => {
      const now = Date.now();

      // Slot 1 health
      if (phone1Transport === 'webrtc') {
        const v1 = phone1VideoElRef.current;
        if (v1 && v1.readyState >= 2) {
          if (v1.currentTime !== phone1PrevTimeRef.current) {
            phone1PrevTimeRef.current = v1.currentTime;
            phone1LastFrameAtRef.current = now;
          } else if (phone1LastFrameAtRef.current === 0) {
            phone1LastFrameAtRef.current = now;
          }
        }
      } else if (phone1Transport === 'mjpeg' && slot1Active) {
        const img1 = phone1MjpegImgRef.current;
        if (img1 && img1.complete && img1.naturalWidth > 0) {
          phone1LastFrameAtRef.current = now;
        }
      } else {
        phone1LastFrameAtRef.current = 0;
        phone1PrevTimeRef.current = -1;
      }

      // Slot 2 health
      if (phone2Transport === 'webrtc') {
        const v2 = phone2VideoElRef.current;
        if (v2 && v2.readyState >= 2) {
          if (v2.currentTime !== phone2PrevTimeRef.current) {
            phone2PrevTimeRef.current = v2.currentTime;
            phone2LastFrameAtRef.current = now;
          } else if (phone2LastFrameAtRef.current === 0) {
            phone2LastFrameAtRef.current = now;
          }
        }
      } else if (phone2Transport === 'mjpeg' && slot2Active) {
        const img2 = phone2MjpegImgRef.current;
        if (img2 && img2.complete && img2.naturalWidth > 0) {
          phone2LastFrameAtRef.current = now;
        }
      } else {
        phone2LastFrameAtRef.current = 0;
        phone2PrevTimeRef.current = -1;
      }

      setPhone1LastFrameAgeMs(
        phone1LastFrameAtRef.current > 0 ? Math.max(0, now - phone1LastFrameAtRef.current) : Infinity
      );
      setPhone2LastFrameAgeMs(
        phone2LastFrameAtRef.current > 0 ? Math.max(0, now - phone2LastFrameAtRef.current) : Infinity
      );

      // Optional auto-failover watchdog while live/starting
      const curCfg = configRef.current;
      const isBroadcasting = status.state === 'live' || status.state === 'starting';
      if (
        isBroadcasting &&
        curCfg.autoFailover &&
        now - lastFailoverAtRef.current > 4000 &&
        isRemoteVideoSource(curCfg.videoSource)
      ) {
        const age1 = phone1LastFrameAtRef.current > 0 ? now - phone1LastFrameAtRef.current : Infinity;
        const age2 = phone2LastFrameAtRef.current > 0 ? now - phone2LastFrameAtRef.current : Infinity;
        const activeIs2 = curCfg.videoSource === 'remote-2' || (curCfg.videoSource === 'remote' && !phone1Ready && phone2Ready);

        if (!activeIs2 && age1 > 3200 && phone2Ready && age2 < 2500) {
          lastFailoverAtRef.current = now;
          setConfig((prev) => {
            const next = { ...prev, videoSource: 'remote-2' as const };
            saveInstagramLiveConfig(next);
            return next;
          });
          setFailoverNotice('Sinal do Celular 1 caiu · trocado para Celular 2');
        } else if (activeIs2 && age2 > 3200 && phone1Ready && age1 < 2500) {
          lastFailoverAtRef.current = now;
          setConfig((prev) => {
            const next = { ...prev, videoSource: 'remote-1' as const };
            saveInstagramLiveConfig(next);
            return next;
          });
          setFailoverNotice('Sinal do Celular 2 caiu · trocado para Celular 1');
        }
      }
    };

    tick();
    const timer = window.setInterval(tick, 650);
    return () => window.clearInterval(timer);
  }, [enabled, phone1Ready, phone2Ready, phone1Transport, phone2Transport, slot1Active, slot2Active, status.state]);

  const reconnectSlot = useCallback((slot: 'remote-1' | 'remote-2') => {
    if (slot === 'remote-1') {
      phone1LastFrameAtRef.current = 0;
      phone1PrevTimeRef.current = -1;
      setSlot1ReconnectNonce((n) => n + 1);
    } else {
      phone2LastFrameAtRef.current = 0;
      phone2PrevTimeRef.current = -1;
      setSlot2ReconnectNonce((n) => n + 1);
    }
  }, []);

  const clearFailoverNotice = useCallback(() => {
    setFailoverNotice(null);
  }, []);

  const resolveActiveMediaRefs = useCallback(
    (source: InstagramLiveConfig['videoSource']) => {
      if (source === 'local') {
        return { videoEl: localVideoElRef.current, fallbackImgEl: null };
      }
      if (source === 'remote-2') {
        return { videoEl: phone2VideoElRef.current, fallbackImgEl: phone2MjpegImgRef.current };
      }
      if (source === 'remote') {
        // Legacy 'remote': prefer slot 1, gracefully fall back to slot 2 if only slot 2 is active
        const useSlot2 = !phone1VideoElRef.current?.srcObject && !phone1MjpegImgRef.current &&
          Boolean(phone2VideoElRef.current?.srcObject || phone2MjpegImgRef.current);
        return useSlot2
          ? { videoEl: phone2VideoElRef.current, fallbackImgEl: phone2MjpegImgRef.current }
          : { videoEl: phone1VideoElRef.current, fallbackImgEl: phone1MjpegImgRef.current };
      }
      return { videoEl: phone1VideoElRef.current, fallbackImgEl: phone1MjpegImgRef.current };
    },
    []
  );

  // Broadcast 360x640 video-only 9:16 Live Return Preview to connected phone remotes over /api/ig-preview/rtc
  useEffect(() => {
    if (!enabled) return;
    const prevCanvas = previewStreamCanvasRef.current;
    if (!prevCanvas || typeof prevCanvas.captureStream !== 'function') return;
    const stream = prevCanvas.captureStream(30);
    const handle = startCameraBroadcaster({
      stream,
      source: 'local',
      label: 'Prévia Live IG',
      apiBase: '/api/ig-preview/rtc',
      maxBitrateBps: 900_000,
      maxFramerate: 30,
      onStatsChange: (stats) => {
        igPreviewViewersRef.current = stats.activeViewers;
        igPreviewRtcConnectedRef.current = stats.rtcConnectedPeers;
        setIgPreviewViewers((prev) => (prev === stats.activeViewers ? prev : stats.activeViewers));
        setIgPreviewRtcConnected((prev) =>
          prev === stats.rtcConnectedPeers ? prev : stats.rtcConnectedPeers
        );
      },
    });
    return () => {
      handle.stop();
      stream.getTracks().forEach((t) => t.stop());
    };
  }, [enabled]);

  useEffect(() => {
    isLiveStateRef.current = status.state === 'live' || status.state === 'starting' || status.state === 'reconnecting';
    if (status.state === 'live' && liveStartedAtLocalRef.current === 0) {
      liveStartedAtLocalRef.current = Date.now();
    } else if (status.state === 'idle' || status.state === 'error') {
      liveStartedAtLocalRef.current = 0;
      setAudioSilenceWarning(false);
    }
  }, [status.state]);

  // Paint broadcast -> 360x640 return preview canvas ONLY when a phone viewer is actively watching (0% CPU when idle)
  useEffect(() => {
    if (!enabled || igPreviewViewers <= 0) {
      if (previewOnlyTimerRef.current !== null) {
        window.clearInterval(previewOnlyTimerRef.current);
        previewOnlyTimerRef.current = null;
      }
      return;
    }

    const bCanvas = broadcastCanvasRef.current;
    const pCanvas = previewStreamCanvasRef.current;
    if (!bCanvas || !pCanvas) return;

    const blitToPreview = () => {
      if (!isLiveStateRef.current) {
        const bCtx = getOpaque2dContext(bCanvas);
        if (bCtx) {
          const curCfg = configRef.current;
          const { videoEl: activeVideo, fallbackImgEl: fallbackImg } = resolveActiveMediaRefs(
            curCfg.videoSource
          );
          drawInstagramLiveFrame({
            ctx: bCtx,
            width: IG_LIVE_WIDTH,
            height: IG_LIVE_HEIGHT,
            videoEl: activeVideo,
            fallbackImgEl: fallbackImg,
            logoImgEl: logoImgElRef.current,
            config: curCfg,
            liveState: liveStateRef.current,
            studioArt: studioArtRef.current,
            studioArtStartedAtMs: studioArtStartRef.current,
            studioArtAsOverlay: studioArtOverlayRef.current,
            pixConfig: pixConfigRef.current,
            instagramConfig: igConfigRef.current,
          });
        }
      }
      const pCtx = getOpaque2dContext(pCanvas);
      if (pCtx) {
        pCtx.drawImage(bCanvas, 0, 0, pCanvas.width, pCanvas.height);
      }
    };

    blitToPreview();
    previewOnlyTimerRef.current = window.setInterval(blitToPreview, 33);

    // Lightweight JPEG fallback (~2 FPS) ONLY when a phone viewer hasn't established WebRTC
    let fallbackBusy = false;
    const fallbackTick = window.setInterval(() => {
      if (igPreviewRtcConnectedRef.current > 0 || igPreviewViewersRef.current <= 0 || fallbackBusy) {
        return;
      }
      fallbackBusy = true;
      pCanvas.toBlob(
        (blob) => {
          if (!blob || blob.size === 0) {
            fallbackBusy = false;
            return;
          }
          void fetch('/api/ig-preview/frame', {
            method: 'POST',
            headers: { 'Content-Type': 'image/jpeg' },
            body: blob,
          })
            .catch(() => {})
            .finally(() => {
              fallbackBusy = false;
            });
        },
        'image/jpeg',
        0.55
      );
    }, 550);

    return () => {
      if (previewOnlyTimerRef.current !== null) {
        window.clearInterval(previewOnlyTimerRef.current);
        previewOnlyTimerRef.current = null;
      }
      window.clearInterval(fallbackTick);
    };
  }, [enabled, igPreviewViewers, resolveActiveMediaRefs]);

  // Subscribe to Electron FFmpeg status updates (and restart MediaRecorder with fresh WebM header on FFmpeg reconnect)
  useEffect(() => {
    if (!enabled) return;
    const api = window.luminaDesktop?.igLive;
    if (!api) return;
    void api
      .getStatus()
      .then((initial) => setStatus(initial))
      .catch(() => {});
    const off = api.onStatusChanged((next) => {
      setStatus(next);
      const nextSeq = typeof next.spawnSeq === 'number' ? next.spawnSeq : 0;
      if (
        next.state === 'reconnecting' &&
        nextSeq > 0 &&
        nextSeq !== activeRecorderSpawnSeqRef.current &&
        combinedStreamRef.current
      ) {
        const prevRec = recorderRef.current;
        recorderRef.current = null;
        if (prevRec && prevRec.state !== 'inactive') {
          try {
            prevRec.ondataavailable = null;
            prevRec.stop();
          } catch {
            // ignore
          }
        }
        try {
          const freshRecorder = new MediaRecorder(combinedStreamRef.current, {
            mimeType: activeMimeTypeRef.current,
            videoBitsPerSecond: 3_000_000,
            audioBitsPerSecond: 128_000,
          });
          activeRecorderSpawnSeqRef.current = nextSeq;
          freshRecorder.ondataavailable = (event) => {
            if (!event.data || event.data.size === 0) return;
            const blob = event.data;
            writeQueueRef.current = writeQueueRef.current
              .then(async () => {
                if (
                  recorderRef.current !== freshRecorder ||
                  activeRecorderSpawnSeqRef.current !== nextSeq
                ) {
                  return;
                }
                const buf = await blob.arrayBuffer();
                if (
                  recorderRef.current !== freshRecorder ||
                  activeRecorderSpawnSeqRef.current !== nextSeq
                ) {
                  return;
                }
                window.luminaDesktop?.igLive?.writeChunk(new Uint8Array(buf), nextSeq);
              })
              .catch(() => {});
          };
          freshRecorder.onerror = () => {
            void stopLiveRef.current();
          };
          freshRecorder.start(250);
          recorderRef.current = freshRecorder;
        } catch {
          // ignore if stream closed
        }
      } else if (next.state === 'idle' || next.state === 'error') {
        if (drawTimerRef.current !== null) {
          window.clearInterval(drawTimerRef.current);
          drawTimerRef.current = null;
        }
        const prevRec = recorderRef.current;
        recorderRef.current = null;
        activeRecorderSpawnSeqRef.current = 0;
        if (prevRec && prevRec.state !== 'inactive') {
          try {
            prevRec.ondataavailable = null;
            prevRec.stop();
          } catch {
            // ignore
          }
        }
        if (captureVideoTrackRef.current) {
          try {
            captureVideoTrackRef.current.stop();
          } catch {
            // ignore
          }
          captureVideoTrackRef.current = null;
        }
        combinedStreamRef.current = null;
      }
    });
    return off;
  }, [enabled]);

  // Refresh available PC video & audio input devices
  const refreshDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      setLocalVideoDevices(list.filter((d) => d.kind === 'videoinput'));
      setLocalAudioDevices(list.filter((d) => d.kind === 'audioinput'));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void refreshDevices();
  }, [enabled, refreshDevices, localCameraActive]);

  // Update & persist config (including nested overlays and overlayLayout slots)
  const updateConfig = useCallback((patch: InstagramLiveConfigPatch) => {
    setConfig((prev) => {
      const next = mergeInstagramLiveConfig(prev, patch);
      saveInstagramLiveConfig(next);
      return next;
    });
  }, []);

  // Keep config in sync if edited from a detached Live Instagram window
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    const handleStorage = (event: StorageEvent) => {
      if (event.key === IG_LIVE_STORAGE_KEY) {
        setConfig(loadInstagramLiveConfig());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [enabled]);

  // Initialize / return Web Audio mixer graph (Gain + Lip-sync Delay + Analyser + StreamDestination)
  const ensureAudioGraph = useCallback(() => {
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return null;
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      const ctx = new AudioContext({ sampleRate: 44100 });
      const gain = ctx.createGain();
      const delay = ctx.createDelay(1.2);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const dest = ctx.createMediaStreamDestination();

      // Tiny silent carrier so FFmpeg always receives a valid stereo AAC track
      const silentOsc = ctx.createOscillator();
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0.00001;
      silentOsc.connect(silentGain);
      silentGain.connect(dest);
      silentOsc.start();

      delay.connect(gain);
      gain.connect(analyser);
      gain.connect(dest);

      audioCtxRef.current = ctx;
      gainNodeRef.current = gain;
      delayNodeRef.current = delay;
      analyserRef.current = analyser;
      audioDestRef.current = dest;
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return {
      ctx,
      gain: gainNodeRef.current!,
      delay: delayNodeRef.current!,
      analyser: analyserRef.current!,
      dest: audioDestRef.current!,
    };
  }, []);

  // Keep gain, mute, and lip-sync delay synchronized with config
  useEffect(() => {
    const gain = gainNodeRef.current;
    const delay = delayNodeRef.current;
    const ctx = audioCtxRef.current;
    if (gain && ctx) {
      gain.gain.setTargetAtTime(config.audioMuted ? 0 : config.audioGain, ctx.currentTime, 0.03);
    }
    if (delay && ctx) {
      delay.delayTime.setTargetAtTime(Math.max(0, Math.min(1, config.audioDelayMs / 1000)), ctx.currentTime, 0.04);
    }
  }, [config.audioMuted, config.audioGain, config.audioDelayMs]);

  // Connect selected audio source (PC soundboard/mic OR Wi-Fi phone WebRTC mic) into mixer
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const disconnectPrev = () => {
      if (activeAudioNodeRef.current) {
        try {
          activeAudioNodeRef.current.disconnect();
        } catch {
          // ignore
        }
        activeAudioNodeRef.current = null;
      }
      if (localMicStreamRef.current) {
        localMicStreamRef.current.getTracks().forEach((t) => t.stop());
        localMicStreamRef.current = null;
      }
    };

    const connectSource = async () => {
      const graph = ensureAudioGraph();
      if (!graph) return;
      disconnectPrev();

      if (config.audioSource === 'remote') {
        const preferredStream =
          config.videoSource === 'remote-2'
            ? phone2Stream && phone2Stream.getAudioTracks().length > 0
              ? phone2Stream
              : phone1Stream
            : phone1Stream && phone1Stream.getAudioTracks().length > 0
              ? phone1Stream
              : phone2Stream;
        if (preferredStream && preferredStream.getAudioTracks().length > 0) {
          try {
            // Smooth 80ms crossfade ramp to avoid pops/clicks during dual-phone switches or failover
            const targetGain = configRef.current.audioMuted ? 0 : configRef.current.audioGain;
            const nowCtx = graph.ctx.currentTime;
            graph.gain.gain.cancelScheduledValues(nowCtx);
            graph.gain.gain.setValueAtTime(0, nowCtx);
            graph.gain.gain.linearRampToValueAtTime(targetGain, nowCtx + 0.08);
            const src = graph.ctx.createMediaStreamSource(
              new MediaStream(preferredStream.getAudioTracks())
            );
            src.connect(graph.delay);
            activeAudioNodeRef.current = src;
          } catch {
            // ignore
          }
        }
        return;
      }

      // Local PC audio input (open when live, camera active, or running quick signal test)
      if (status.state === 'idle' && !localCameraActive && !previewTestActive) return;
      if (!navigator.mediaDevices?.getUserMedia) return;
      try {
        const audioConstraints: MediaTrackConstraints = config.localAudioDeviceId
          ? {
              deviceId: { exact: config.localAudioDeviceId },
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
            }
          : {
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
            };
        const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localMicStreamRef.current = stream;
        const src = graph.ctx.createMediaStreamSource(stream);
        src.connect(graph.delay);
        activeAudioNodeRef.current = src;
        void refreshDevices();
      } catch {
        // Silent fallback oscillator keeps stream alive if mic is unavailable
      }
    };

    void connectSource();
    return () => {
      cancelled = true;
      disconnectPrev();
    };
  }, [
    enabled,
    config.audioSource,
    config.videoSource,
    config.localAudioDeviceId,
    phone1Stream,
    phone2Stream,
    status.state,
    localCameraActive,
    previewTestActive,
    ensureAudioGraph,
    refreshDevices,
  ]);

  // Smooth VU meter reader + audio health / silence warning detector
  useEffect(() => {
    if (!enabled) return;
    const timer = window.setInterval(() => {
      const analyser = analyserRef.current;
      const now = Date.now();
      if (!analyser || configRef.current.audioMuted) {
        setAudioLevel(0);
        setHasAudioSignal(false);
        setAudioSilenceWarning(isLiveStateRef.current && configRef.current.audioMuted);
        return;
      }
      const data = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      const level = Math.min(1, rms * 3.2);
      setAudioLevel(level);
      if (rms > 0.015) {
        lastNonSilentAtRef.current = now;
        setHasAudioSignal(true);
        setAudioSilenceWarning(false);
      } else {
        const silentMs = now - lastNonSilentAtRef.current;
        setHasAudioSignal(silentMs < 3000 && lastNonSilentAtRef.current > 0);
        const liveAgeMs =
          liveStartedAtLocalRef.current > 0 ? now - liveStartedAtLocalRef.current : 0;
        const shouldWarn = isLiveStateRef.current && liveAgeMs > 6000 && silentMs > 6000;
        setAudioSilenceWarning(shouldWarn);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [enabled]);

  const stopLive = useCallback(async () => {
    if (drawTimerRef.current !== null) {
      window.clearInterval(drawTimerRef.current);
      drawTimerRef.current = null;
    }
    const rec = recorderRef.current;
    recorderRef.current = null;
    activeRecorderSpawnSeqRef.current = 0;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.ondataavailable = null;
        rec.stop();
      } catch {
        // ignore
      }
    }
    if (captureVideoTrackRef.current) {
      try {
        captureVideoTrackRef.current.stop();
      } catch {
        // ignore
      }
      captureVideoTrackRef.current = null;
    }
    combinedStreamRef.current = null;
    if (window.luminaDesktop?.igLive) {
      const next = await window.luminaDesktop.igLive.stop();
      setStatus(next);
    } else {
      setStatus((prev) => ({
        ...prev,
        state: 'idle',
        startedAt: null,
        elapsedSeconds: 0,
        bitrateKbps: 0,
        fps: 0,
      }));
    }
  }, []);

  const stopLiveRef = useRef(stopLive);
  stopLiveRef.current = stopLive;

  const startLive = useCallback(async () => {
    const cfg = configRef.current;
    const api = window.luminaDesktop?.igLive;
    if (!api) {
      setStatus((prev) => ({
        ...prev,
        state: 'error',
        error: 'A transmissão RTMPS direta funciona exclusivamente no instalador Windows (.exe).',
      }));
      return;
    }
    if (!cfg.rtmpUrl.trim() || !cfg.streamKey.trim()) {
      setStatus((prev) => ({
        ...prev,
        state: 'error',
        error: 'Informe a URL RTMPS e a Chave de Transmissão do Instagram Live Producer.',
      }));
      return;
    }

    // Auto-start PC camera when selected as video source
    if (cfg.videoSource === 'local' && !localCameraActive) {
      await onStartLocalCamera(cfg.localVideoDeviceId || undefined);
    }

    // Ensure audio graph is unlocked and active (also request PC mic right now if selected)
    const graph = ensureAudioGraph();
    if (cfg.audioSource === 'local' && !localMicStreamRef.current && graph && navigator.mediaDevices?.getUserMedia) {
      try {
        const mic = await navigator.mediaDevices.getUserMedia({
          audio: cfg.localAudioDeviceId
            ? {
                deviceId: { exact: cfg.localAudioDeviceId },
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
              }
            : {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
              },
        });
        localMicStreamRef.current = mic;
        const src = graph.ctx.createMediaStreamSource(mic);
        src.connect(graph.delay);
        activeAudioNodeRef.current = src;
        void refreshDevices();
      } catch {
        // Continue with silent fallback carrier if mic unavailable
      }
    }

    const canvas = broadcastCanvasRef.current;
    if (!canvas || !graph) {
      setStatus((prev) => ({
        ...prev,
        state: 'error',
        error: 'Não foi possível inicializar o compositor de vídeo 9:16.',
      }));
      return;
    }

    const mimeType = pickRecorderMimeType();
    activeMimeTypeRef.current = mimeType;
    const res = await api.start({
      rtmpUrl: cfg.rtmpUrl,
      streamKey: cfg.streamKey,
      mimeType,
    });
    if (!res.ok) {
      setStatus(res.status);
      return;
    }
    setStatus(res.status);
    const spawnSeq = typeof res.status.spawnSeq === 'number' ? res.status.spawnSeq : 0;

    // Paint loop driven by setInterval (never throttled when Windows .exe is minimized!)
    if (drawTimerRef.current !== null) {
      window.clearInterval(drawTimerRef.current);
    }
    const drawTick = () => {
      const ctx = getOpaque2dContext(canvas);
      if (!ctx) return;
      const curCfg = configRef.current;
      const { videoEl: activeVideo, fallbackImgEl: fallbackImg } = resolveActiveMediaRefs(
        curCfg.videoSource
      );
      drawInstagramLiveFrame({
        ctx,
        width: IG_LIVE_WIDTH,
        height: IG_LIVE_HEIGHT,
        videoEl: activeVideo,
        fallbackImgEl: fallbackImg,
        logoImgEl: logoImgElRef.current,
        config: curCfg,
        liveState: liveStateRef.current,
        studioArt: studioArtRef.current,
        studioArtStartedAtMs: studioArtStartRef.current,
        studioArtAsOverlay: studioArtOverlayRef.current,
        pixConfig: pixConfigRef.current,
        instagramConfig: igConfigRef.current,
      });
    };
    drawTick();
    drawTimerRef.current = window.setInterval(drawTick, 33);

    const videoStream = canvas.captureStream(30);
    const videoTracks = videoStream.getVideoTracks();
    captureVideoTrackRef.current = videoTracks[0] ?? null;
    const combinedTracks: MediaStreamTrack[] = [
      ...videoTracks,
      ...graph.dest.stream.getAudioTracks(),
    ];
    const combinedStream = new MediaStream(combinedTracks);
    combinedStreamRef.current = combinedStream;

    try {
      const recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: 3_000_000,
        audioBitsPerSecond: 128_000,
      });
      activeRecorderSpawnSeqRef.current = spawnSeq;
      recorder.ondataavailable = (event) => {
        if (!event.data || event.data.size === 0 || !window.luminaDesktop?.igLive) return;
        const blob = event.data;
        writeQueueRef.current = writeQueueRef.current
          .then(async () => {
            if (recorderRef.current !== recorder || activeRecorderSpawnSeqRef.current !== spawnSeq) {
              return;
            }
            const buf = await blob.arrayBuffer();
            if (recorderRef.current !== recorder || activeRecorderSpawnSeqRef.current !== spawnSeq) {
              return;
            }
            window.luminaDesktop?.igLive?.writeChunk(new Uint8Array(buf), spawnSeq);
          })
          .catch(() => {});
      };
      recorder.onerror = () => {
        void stopLive();
      };
      recorder.start(250);
      recorderRef.current = recorder;
    } catch (err) {
      await stopLive();
      setStatus((prev) => ({
        ...prev,
        state: 'error',
        error: `Falha ao iniciar captura de transmissão: ${err instanceof Error ? err.message : 'erro desconhecido'}`,
      }));
    }
  }, [ensureAudioGraph, localCameraActive, onStartLocalCamera, refreshDevices, resolveActiveMediaRefs, stopLive]);

  const testSignal = useCallback(async () => {
    setPreviewTestActive(true);
    ensureAudioGraph();
    await refreshDevices();
    if (configRef.current.videoSource === 'local' && !localCameraActive) {
      await onStartLocalCamera(configRef.current.localVideoDeviceId || undefined);
    }
  }, [ensureAudioGraph, localCameraActive, onStartLocalCamera, refreshDevices]);

  const activeMedia = resolveActiveMediaRefs(config.videoSource);
  const effectivePhone1HasAudio = phone1HasAudio || slot1HasAudioMeta;
  const effectivePhone2HasAudio = phone2HasAudio || slot2HasAudioMeta;
  const selectedIsRemote2 =
    config.videoSource === 'remote-2' || (config.videoSource === 'remote' && !phone1Ready && phone2Ready);
  const activePhoneReady = selectedIsRemote2 ? phone2Ready : phone1Ready;
  const activePhoneTransport = selectedIsRemote2
    ? phone2Transport
    : phone1Transport !== 'none'
      ? phone1Transport
      : isRemoteVideoSource(config.videoSource)
        ? 'none'
        : phone2Transport;
  const activePhoneHasAudio = selectedIsRemote2
    ? effectivePhone2HasAudio
    : effectivePhone1HasAudio || (config.videoSource === 'local' && effectivePhone2HasAudio);

  return {
    config,
    status,
    localVideoDevices,
    localAudioDevices,
    audioLevel,
    hasAudioSignal,
    audioSilenceWarning,
    phoneReady: activePhoneReady,
    phoneHasAudio: activePhoneHasAudio,
    phoneTransport: activePhoneTransport,
    phone1Ready,
    phone2Ready,
    phone1HasAudio: effectivePhone1HasAudio,
    phone2HasAudio: effectivePhone2HasAudio,
    phone1Transport,
    phone2Transport,
    phone1LastFrameAgeMs,
    phone2LastFrameAgeMs,
    failoverNotice,
    clearFailoverNotice,
    reconnectSlot,
    igPreviewViewers,
    igPreviewRtcConnected,
    previewTestActive,
    activeVideoEl: activeMedia.videoEl,
    broadcastCanvasEl: broadcastCanvasRef.current,
    fallbackImgEl: activeMedia.fallbackImgEl,
    logoImgEl: logoImgElRef.current,
    updateConfig,
    startLive,
    stopLive,
    testSignal,
    refreshDevices,
  };
}
