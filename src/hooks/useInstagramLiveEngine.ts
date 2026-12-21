import { useCallback, useEffect, useRef, useState } from 'react';
import { useCustomMediaUrl } from './useCustomMediaUrl';
import { startCameraBroadcaster, startCameraViewer } from '../lib/liveCameraRtc';
import {
  DEFAULT_INSTAGRAM_LIVE_STATUS,
  IG_LIVE_HEIGHT,
  IG_LIVE_WIDTH,
  drawInstagramLiveFrame,
  loadInstagramLiveConfig,
  saveInstagramLiveConfig,
} from '../lib/instagramLiveCompositor';
import type {
  InstagramLiveConfig,
  InstagramLiveOverlays,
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
    'video/webm;codecs=h264,opus',
    'video/webm;codecs=vp8,opus',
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
  const [phoneStream, setPhoneStream] = useState<MediaStream | null>(null);
  const [phoneTransport, setPhoneTransport] = useState<'webrtc' | 'mjpeg' | 'none'>('none');
  const [phoneHasAudio, setPhoneHasAudio] = useState(false);
  const [previewTestActive, setPreviewTestActive] = useState(false);
  const [igPreviewViewers, setIgPreviewViewers] = useState(0);
  const [igPreviewRtcConnected, setIgPreviewRtcConnected] = useState(0);
  const lastNonSilentAtRef = useRef<number>(0);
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
  const phoneVideoElRef = useRef<HTMLVideoElement | null>(null);
  const phoneMjpegImgRef = useRef<HTMLImageElement | null>(null);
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
      phoneVideoElRef.current = null;
      phoneMjpegImgRef.current = null;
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

    const pv = document.createElement('video');
    pv.autoplay = true;
    pv.playsInline = true;
    pv.muted = true;
    phoneVideoElRef.current = pv;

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
      pv.srcObject = null;
      localVideoElRef.current = null;
      phoneVideoElRef.current = null;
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

  // Subscribe to phone WebRTC stream (video + audio) whenever remote camera is active or selected
  useEffect(() => {
    const shouldListenPhone =
      enabled &&
      ((feedStatus.active && feedStatus.source === 'remote') ||
        config.videoSource === 'remote' ||
        config.audioSource === 'remote');
    if (!shouldListenPhone) {
      setPhoneStream(null);
      setPhoneHasAudio(false);
      setPhoneTransport('none');
      return;
    }

    let gotWebRtc = false;
    const viewer = startCameraViewer({
      onStream: (incoming) => {
        setPhoneStream(incoming);
        const hasAudioTracks = Boolean(incoming && incoming.getAudioTracks().length > 0);
        setPhoneHasAudio(hasAudioTracks);
        if (incoming) {
          gotWebRtc = true;
          setPhoneTransport('webrtc');
        }
      },
      onTransportChange: (t) => {
        if (t === 'webrtc') {
          gotWebRtc = true;
          setPhoneTransport('webrtc');
        } else {
          setPhoneTransport(feedStatus.active && feedStatus.source === 'remote' ? 'mjpeg' : 'none');
        }
      },
    });

    // Give WebRTC a 2.2s head-start before falling back to MJPEG so the phone NEVER double-encodes H.264 + JPEG!
    const fallbackTimer = window.setTimeout(() => {
      if (!gotWebRtc && feedStatus.active && feedStatus.source === 'remote') {
        setPhoneTransport((prev) => (prev === 'webrtc' ? 'webrtc' : 'mjpeg'));
      }
    }, 2200);

    return () => {
      window.clearTimeout(fallbackTimer);
      viewer.stop();
    };
  }, [enabled, feedStatus.active, feedStatus.source, config.videoSource, config.audioSource]);

  // Bind phone WebRTC video stream to offscreen <video>
  useEffect(() => {
    const el = phoneVideoElRef.current;
    if (!el) return;
    if (enabled && phoneStream && phoneStream.getVideoTracks().length > 0) {
      el.srcObject = phoneStream;
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [enabled, phoneStream]);

  // Maintain lightweight MJPEG fallback image ONLY when WebRTC did not connect after the 2.2s head-start
  useEffect(() => {
    const phoneReady = enabled && feedStatus.active && feedStatus.source === 'remote';
    if (phoneReady && phoneTransport === 'mjpeg' && config.videoSource === 'remote') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = `/api/camera/stream?t=${Date.now()}`;
      phoneMjpegImgRef.current = img;
      return () => {
        img.src = '';
        if (phoneMjpegImgRef.current === img) phoneMjpegImgRef.current = null;
      };
    }
    phoneMjpegImgRef.current = null;
  }, [enabled, feedStatus.active, feedStatus.source, phoneTransport, config.videoSource]);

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
          const activeVideo =
            curCfg.videoSource === 'remote' ? phoneVideoElRef.current : localVideoElRef.current;
          const fallbackImg = curCfg.videoSource === 'remote' ? phoneMjpegImgRef.current : null;
          drawInstagramLiveFrame({
            ctx: bCtx,
            width: IG_LIVE_WIDTH,
            height: IG_LIVE_HEIGHT,
            videoEl: activeVideo,
            fallbackImgEl: fallbackImg,
            logoImgEl: logoImgElRef.current,
            config: curCfg,
            liveState: liveStateRef.current,
            showSafeAreaGuide: false,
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
  }, [enabled, igPreviewViewers]);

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
            videoBitsPerSecond: 3_600_000,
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

  // Update & persist config
  const updateConfig = useCallback(
    (
      patch: Partial<Omit<InstagramLiveConfig, 'overlays'>> & {
        overlays?: Partial<InstagramLiveOverlays>;
      }
    ) => {
      setConfig((prev) => {
        const next: InstagramLiveConfig = {
          ...prev,
          ...patch,
          audioGain:
            typeof patch.audioGain === 'number'
              ? Math.max(0, Math.min(2, patch.audioGain))
              : prev.audioGain,
          audioDelayMs:
            typeof patch.audioDelayMs === 'number'
              ? Math.max(0, Math.min(1000, Math.round(patch.audioDelayMs)))
              : prev.audioDelayMs,
          overlays: patch.overlays ? { ...prev.overlays, ...patch.overlays } : prev.overlays,
        };
        saveInstagramLiveConfig(next);
        return next;
      });
    },
    []
  );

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
        if (phoneStream && phoneStream.getAudioTracks().length > 0) {
          try {
            const src = graph.ctx.createMediaStreamSource(
              new MediaStream(phoneStream.getAudioTracks())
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
    config.localAudioDeviceId,
    phoneStream,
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
      const activeVideo =
        curCfg.videoSource === 'remote' ? phoneVideoElRef.current : localVideoElRef.current;
      const fallbackImg = curCfg.videoSource === 'remote' ? phoneMjpegImgRef.current : null;
      drawInstagramLiveFrame({
        ctx,
        width: IG_LIVE_WIDTH,
        height: IG_LIVE_HEIGHT,
        videoEl: activeVideo,
        fallbackImgEl: fallbackImg,
        logoImgEl: logoImgElRef.current,
        config: curCfg,
        liveState: liveStateRef.current,
        showSafeAreaGuide: false,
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
        videoBitsPerSecond: 3_600_000,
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
  }, [ensureAudioGraph, localCameraActive, onStartLocalCamera, refreshDevices, stopLive]);

  const testSignal = useCallback(async () => {
    setPreviewTestActive(true);
    ensureAudioGraph();
    await refreshDevices();
    if (configRef.current.videoSource === 'local' && !localCameraActive) {
      await onStartLocalCamera(configRef.current.localVideoDeviceId || undefined);
    }
  }, [ensureAudioGraph, localCameraActive, onStartLocalCamera, refreshDevices]);

  const activeVideoEl =
    config.videoSource === 'remote' ? phoneVideoElRef.current : localVideoElRef.current;

  return {
    config,
    status,
    localVideoDevices,
    localAudioDevices,
    audioLevel,
    hasAudioSignal,
    audioSilenceWarning,
    phoneHasAudio: phoneHasAudio || Boolean(feedStatus.hasAudio),
    phoneTransport,
    igPreviewViewers,
    igPreviewRtcConnected,
    previewTestActive,
    activeVideoEl,
    broadcastCanvasEl: broadcastCanvasRef.current,
    fallbackImgEl: config.videoSource === 'remote' ? phoneMjpegImgRef.current : null,
    logoImgEl: logoImgElRef.current,
    updateConfig,
    startLive,
    stopLive,
    testSignal,
    refreshDevices,
  };
}
