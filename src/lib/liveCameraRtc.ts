// Local LAN WebRTC broadcaster & viewer for silky-smooth 30 FPS low-latency streaming
// Zero external servers needed (iceServers: [] works directly over local Wi-Fi & localhost).
// Supports both phone->PC camera+mic (/api/camera/rtc) and PC->phone 9:16 Live return (/api/ig-preview/rtc).

export interface CameraBroadcasterStats {
  mjpegListeners: number;
  rtcConnectedPeers: number;
  activeViewers: number;
}

export interface CameraBroadcasterOptions {
  stream: MediaStream;
  source: 'remote' | 'remote-1' | 'remote-2' | 'local';
  label: string;
  pin?: string;
  maxBitrateBps?: number;
  maxFramerate?: number;
  apiBase?: string; // default '/api/camera/rtc'
  onStatsChange?: (stats: CameraBroadcasterStats) => void;
}

export interface CameraBroadcasterHandle {
  stop: () => void;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const MAX_PENDING_ICE = 64;

async function postJson<T = unknown>(
  url: string,
  body: unknown,
  keepalive = false,
  signal?: AbortSignal
): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive,
      signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** Prefer hardware-accelerated H.264 codec when available for low CPU/heat and fluid motion. */
function preferHardwareVideoCodec(pc: RTCPeerConnection, transceiver: RTCRtpTransceiver): void {
  try {
    if (
      typeof RTCRtpSender === 'undefined' ||
      typeof RTCRtpSender.getCapabilities !== 'function' ||
      typeof transceiver.setCodecPreferences !== 'function'
    ) {
      return;
    }
    const caps = RTCRtpSender.getCapabilities('video');
    if (!caps || !caps.codecs || caps.codecs.length === 0) return;
    const h264: RTCRtpCodec[] = [];
    const vp8: RTCRtpCodec[] = [];
    const rest: RTCRtpCodec[] = [];
    for (const codec of caps.codecs) {
      const mime = codec.mimeType.toLowerCase();
      if (mime === 'video/h264') {
        h264.push(codec);
      } else if (mime === 'video/vp8') {
        vp8.push(codec);
      } else {
        rest.push(codec);
      }
    }
    // Only reorder if H.264 or VP8 exist
    if (h264.length > 0 || vp8.length > 0) {
      void pc;
      transceiver.setCodecPreferences([...h264, ...vp8, ...rest]);
    }
  } catch {
    // Codec preference is optional across browsers
  }
}

export function startCameraBroadcaster(
  options: CameraBroadcasterOptions
): CameraBroadcasterHandle {
  const {
    stream,
    source,
    label,
    pin,
    maxBitrateBps = 2_400_000,
    maxFramerate = 30,
    apiBase = '/api/camera/rtc',
    onStatsChange,
  } = options;
  if (typeof RTCPeerConnection === 'undefined') {
    return { stop: () => {} };
  }

  let stopped = false;
  const pollAbort = new AbortController();
  let sleepTimer: number | null = null;
  let sleepResolve: (() => void) | null = null;
  const sessionId = makeId(source === 'local' ? 'pc' : source === 'remote-2' ? 'phone2' : 'phone1');
  const slotParam = `&slot=${encodeURIComponent(source)}`;
  const peers = new Map<string, RTCPeerConnection>();
  const pendingIce = new Map<string, RTCIceCandidateInit[]>();
  let lastMjpegListeners = 0;
  let lastConnectedCount = 0;
  let lastReportedViewers = 0;

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      if (stopped) {
        resolve();
        return;
      }
      sleepResolve = resolve;
      sleepTimer = window.setTimeout(() => {
        sleepTimer = null;
        sleepResolve = null;
        resolve();
      }, ms);
    });

  // Hint browser encoder to favor smooth motion over static frame sharpness
  for (const track of stream.getVideoTracks()) {
    try {
      if ('contentHint' in track) {
        (track as MediaStreamTrack & { contentHint: string }).contentHint = 'motion';
      }
    } catch {
      // Optional browser hint
    }
  }

  const emitStats = () => {
    let connected = 0;
    for (const pc of peers.values()) {
      if (
        pc.connectionState === 'connected' ||
        pc.iceConnectionState === 'connected' ||
        pc.iceConnectionState === 'completed'
      ) {
        connected += 1;
      }
    }
    lastConnectedCount = connected;
    onStatsChange?.({
      mjpegListeners: lastMjpegListeners,
      rtcConnectedPeers: connected,
      activeViewers: Math.max(connected, lastReportedViewers),
    });
  };

  const closePeer = (viewerId: string) => {
    const pc = peers.get(viewerId);
    if (pc) {
      pc.onicecandidate = null;
      pc.onconnectionstatechange = null;
      pc.oniceconnectionstatechange = null;
      try {
        pc.close();
      } catch {
        // ignore
      }
      peers.delete(viewerId);
    }
    pendingIce.delete(viewerId);
    emitStats();
  };

  const createPeerForViewer = async (viewerId: string) => {
    closePeer(viewerId);
    if (stopped) return;

    const pc = new RTCPeerConnection({
      iceServers: [],
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
    });
    peers.set(viewerId, pc);
    pendingIce.set(viewerId, []);

    for (const track of stream.getVideoTracks()) {
      const sender = pc.addTrack(track, stream);
      const transceiver = pc.getTransceivers().find((t) => t.sender === sender);
      if (transceiver) {
        preferHardwareVideoCodec(pc, transceiver);
      }
      try {
        const params = sender.getParameters();
        if (!params.encodings || params.encodings.length === 0) {
          params.encodings = [{}];
        }
        params.encodings[0].maxBitrate = maxBitrateBps;
        params.encodings[0].maxFramerate = maxFramerate;
        params.encodings[0].priority = 'high';
        params.encodings[0].networkPriority = 'high';
        // Crucial for Wi-Fi fluidity: keep FPS smooth instead of freezing frames on dips!
        (params as RTCRtpSendParameters & { degradationPreference?: string }).degradationPreference =
          'maintain-framerate';
        await sender.setParameters(params);
      } catch {
        // Optional bitrate/framerate tuning
      }
    }

    for (const track of stream.getAudioTracks()) {
      try {
        pc.addTrack(track, stream);
      } catch {
        // Optional audio forwarding
      }
    }

    pc.onicecandidate = (event) => {
      if (stopped || !event.candidate) return;
      void postJson(`${apiBase}/signal`, {
        role: 'broadcaster',
        sessionId,
        viewerId,
        type: 'ice',
        slot: source,
        payload: event.candidate.toJSON(),
        ...(pin ? { pin } : {}),
      });
    };

    const handleState = () => {
      if (stopped) return;
      emitStats();
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        closePeer(viewerId);
      }
    };
    pc.onconnectionstatechange = handleState;
    pc.oniceconnectionstatechange = handleState;

    try {
      const offer = await pc.createOffer({
        offerToReceiveVideo: false,
        offerToReceiveAudio: false,
      });
      if (stopped) return;
      await pc.setLocalDescription(offer);
      await postJson(`${apiBase}/signal`, {
        role: 'broadcaster',
        sessionId,
        viewerId,
        type: 'offer',
        slot: source,
        payload: offer,
        ...(pin ? { pin } : {}),
      });
    } catch {
      closePeer(viewerId);
    }
  };

  const handleMessage = async (msg: { from?: string; type: string; payload: unknown }) => {
    const viewerId = msg.from;
    if (!viewerId) return;

    if (msg.type === 'viewer_join') {
      await createPeerForViewer(viewerId);
      return;
    }

    const pc = peers.get(viewerId);
    if (!pc) return;

    if (msg.type === 'answer' && msg.payload) {
      try {
        await pc.setRemoteDescription(
          new RTCSessionDescription(msg.payload as RTCSessionDescriptionInit)
        );
        const queued = pendingIce.get(viewerId) ?? [];
        pendingIce.set(viewerId, []);
        for (const cand of queued) {
          await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        }
      } catch {
        closePeer(viewerId);
      }
    } else if (msg.type === 'ice' && msg.payload) {
      const cand = msg.payload as RTCIceCandidateInit;
      if (pc.remoteDescription) {
        await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
      } else {
        const queued = pendingIce.get(viewerId) ?? [];
        queued.push(cand);
        if (queued.length > MAX_PENDING_ICE) queued.shift();
        pendingIce.set(viewerId, queued);
      }
    }
  };

  const run = async () => {
    const reg = await postJson<{ ok: boolean; mjpegListeners?: number; activeViewers?: number }>(
      `${apiBase}/broadcaster`,
      {
        sessionId,
        source,
        label,
        pin,
        hasAudio: stream.getAudioTracks().length > 0,
      },
      false,
      pollAbort.signal
    );
    if (stopped) return;
    if (reg) {
      if (typeof reg.mjpegListeners === 'number') lastMjpegListeners = reg.mjpegListeners;
      if (typeof reg.activeViewers === 'number') lastReportedViewers = reg.activeViewers;
      emitStats();
    }

    let quickTicksRemaining = 25;
    while (!stopped) {
      try {
        const pinParam = pin ? `&pin=${encodeURIComponent(pin)}` : '';
        const res = await fetch(
          `${apiBase}/poll?role=broadcaster&sessionId=${encodeURIComponent(sessionId)}${slotParam}${pinParam}`,
          { cache: 'no-store', signal: pollAbort.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            messages?: Array<{ from?: string; type: string; payload: unknown }>;
            mjpegListeners?: number;
            activeViewers?: number;
          };
          if (stopped) break;
          let dirty = false;
          if (
            typeof data.mjpegListeners === 'number' &&
            data.mjpegListeners !== lastMjpegListeners
          ) {
            lastMjpegListeners = data.mjpegListeners;
            dirty = true;
          }
          if (
            typeof data.activeViewers === 'number' &&
            data.activeViewers !== lastReportedViewers
          ) {
            lastReportedViewers = data.activeViewers;
            dirty = true;
          }
          if (dirty) emitStats();

          const messages = data.messages ?? [];
          if (messages.length > 0) {
            quickTicksRemaining = 25;
            for (const msg of messages) {
              if (stopped) break;
              await handleMessage(msg);
            }
          }
        }
      } catch {
        // Retry smoothly on transient LAN blip
      }

      if (stopped) break;
      const delayMs = quickTicksRemaining > 0 || lastConnectedCount === 0 ? 110 : 500;
      if (quickTicksRemaining > 0) quickTicksRemaining -= 1;
      await sleep(delayMs);
    }
  };

  void run();

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      if (sleepTimer !== null) {
        window.clearTimeout(sleepTimer);
        sleepTimer = null;
      }
      if (sleepResolve) {
        const resolve = sleepResolve;
        sleepResolve = null;
        resolve();
      }
      pollAbort.abort();
      for (const viewerId of Array.from(peers.keys())) {
        closePeer(viewerId);
      }
      void postJson(`${apiBase}/stop`, { sessionId, slot: source, ...(pin ? { pin } : {}) }, true);
    },
  };
}

export interface CameraViewerOptions {
  onStream: (stream: MediaStream | null) => void;
  onTransportChange?: (transport: 'webrtc' | 'mjpeg') => void;
  apiBase?: string; // default '/api/camera/rtc'
  slot?: 'remote' | 'remote-1' | 'remote-2' | 'local';
  pin?: string;
}

export interface CameraViewerHandle {
  stop: () => void;
}

export function startCameraViewer(options: CameraViewerOptions): CameraViewerHandle {
  const { onStream, onTransportChange, apiBase = '/api/camera/rtc', slot, pin } = options;
  const slotQuery = slot ? `&slot=${encodeURIComponent(slot)}` : '';
  if (typeof RTCPeerConnection === 'undefined') {
    onTransportChange?.('mjpeg');
    return { stop: () => {} };
  }

  let stopped = false;
  const pollAbort = new AbortController();
  let sleepTimer: number | null = null;
  let sleepResolve: (() => void) | null = null;
  let disconnectTimer: number | null = null;
  const viewerId = makeId('view');
  let pc: RTCPeerConnection | null = null;
  let activeSessionId: string | null = null;
  let pendingIce: RTCIceCandidateInit[] = [];
  let connected = false;
  let lastJoinAttemptAt = 0;

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      if (stopped) {
        resolve();
        return;
      }
      sleepResolve = resolve;
      sleepTimer = window.setTimeout(() => {
        sleepTimer = null;
        sleepResolve = null;
        resolve();
      }, ms);
    });

  const clearDisconnectTimer = () => {
    if (disconnectTimer !== null) {
      window.clearTimeout(disconnectTimer);
      disconnectTimer = null;
    }
  };

  const resetPeer = () => {
    clearDisconnectTimer();
    if (pc) {
      pc.ontrack = null;
      pc.onicecandidate = null;
      pc.onconnectionstatechange = null;
      pc.oniceconnectionstatechange = null;
      try {
        pc.close();
      } catch {
        // ignore
      }
      pc = null;
    }
    pendingIce = [];
    if (connected) {
      connected = false;
      onStream(null);
      onTransportChange?.('mjpeg');
    }
  };

  const requestJoin = async () => {
    if (stopped) return;
    lastJoinAttemptAt = Date.now();
    const res = await postJson<{
      ok: boolean;
      broadcaster?: { sessionId: string; source: string } | null;
    }>(
      `${apiBase}/viewer-join`,
      { viewerId, ...(slot ? { slot } : {}), ...(pin ? { pin } : {}) },
      false,
      pollAbort.signal
    );
    if (stopped) return;
    if (res?.broadcaster?.sessionId) {
      activeSessionId = res.broadcaster.sessionId;
    } else {
      activeSessionId = null;
    }
  };

  const handleOffer = async (sessionId: string, offer: RTCSessionDescriptionInit) => {
    resetPeer();
    if (stopped) return;
    activeSessionId = sessionId;

    const peer = new RTCPeerConnection({
      iceServers: [],
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
    });
    pc = peer;

    peer.ontrack = (event) => {
      if (stopped) return;
      // Minimize receiver jitter-buffer delay for real-time fluidity & tight lip-sync
      try {
        const recv = event.receiver as RTCRtpReceiver & {
          playoutDelayHint?: number;
          jitterBufferTarget?: number;
        };
        if (recv) {
          recv.playoutDelayHint = 0;
          if ('jitterBufferTarget' in recv) recv.jitterBufferTarget = 0;
        }
      } catch {
        // Optional browser hint
      }
      const incoming = event.streams[0] ?? new MediaStream([event.track]);
      connected = true;
      onStream(incoming);
      onTransportChange?.('webrtc');
    };

    peer.onicecandidate = (event) => {
      if (stopped || !event.candidate) return;
      void postJson(`${apiBase}/signal`, {
        role: 'viewer',
        sessionId,
        viewerId,
        type: 'ice',
        ...(slot ? { slot } : {}),
        payload: event.candidate.toJSON(),
        ...(pin ? { pin } : {}),
      });
    };

    const handleState = () => {
      if (stopped || pc !== peer) return;
      if (
        peer.connectionState === 'connected' ||
        peer.iceConnectionState === 'connected' ||
        peer.iceConnectionState === 'completed'
      ) {
        clearDisconnectTimer();
        return;
      }
      if (
        peer.connectionState === 'failed' ||
        peer.connectionState === 'closed' ||
        peer.iceConnectionState === 'failed'
      ) {
        resetPeer();
        return;
      }
      if (
        peer.connectionState === 'disconnected' ||
        peer.iceConnectionState === 'disconnected'
      ) {
        if (disconnectTimer === null) {
          disconnectTimer = window.setTimeout(() => {
            disconnectTimer = null;
            if (stopped || pc !== peer) return;
            if (
              peer.connectionState === 'disconnected' ||
              peer.connectionState === 'failed' ||
              peer.connectionState === 'closed' ||
              peer.iceConnectionState === 'disconnected' ||
              peer.iceConnectionState === 'failed'
            ) {
              resetPeer();
            }
          }, 2200);
        }
      }
    };
    peer.onconnectionstatechange = handleState;
    peer.oniceconnectionstatechange = handleState;

    try {
      await peer.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await peer.createAnswer();
      if (stopped) return;
      await peer.setLocalDescription(answer);
      await postJson(
        `${apiBase}/signal`,
        {
          role: 'viewer',
          sessionId,
          viewerId,
          type: 'answer',
          ...(slot ? { slot } : {}),
          payload: answer,
          ...(pin ? { pin } : {}),
        },
        false,
        pollAbort.signal
      );

      const queued = pendingIce;
      pendingIce = [];
      for (const cand of queued) {
        await peer.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
      }
    } catch {
      resetPeer();
    }
  };

  const run = async () => {
    await requestJoin();
    let quickTicksRemaining = 28;

    while (!stopped) {
      try {
        const pinParam = pin ? `&pin=${encodeURIComponent(pin)}` : '';
        const res = await fetch(
          `${apiBase}/poll?role=viewer&viewerId=${encodeURIComponent(viewerId)}${slotQuery}${pinParam}`,
          { cache: 'no-store', signal: pollAbort.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            messages?: Array<{ sessionId?: string; type: string; payload: unknown }>;
            broadcaster?: { sessionId: string; source: string } | null;
          };
          if (stopped) break;

          const serverSessionId = data.broadcaster?.sessionId ?? null;
          if (!serverSessionId && connected) {
            resetPeer();
            activeSessionId = null;
          } else if (
            serverSessionId &&
            (serverSessionId !== activeSessionId ||
              (!connected && !pc && Date.now() - lastJoinAttemptAt > 1800))
          ) {
            resetPeer();
            await requestJoin();
            quickTicksRemaining = 28;
          }

          const messages = data.messages ?? [];
          if (messages.length > 0) {
            quickTicksRemaining = 25;
            for (const msg of messages) {
              if (stopped) break;
              if (msg.type === 'offer' && msg.payload && msg.sessionId) {
                await handleOffer(msg.sessionId, msg.payload as RTCSessionDescriptionInit);
              } else if (msg.type === 'ice' && msg.payload) {
                const cand = msg.payload as RTCIceCandidateInit;
                if (pc && pc.remoteDescription) {
                  await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                } else {
                  pendingIce.push(cand);
                  if (pendingIce.length > MAX_PENDING_ICE) pendingIce.shift();
                }
              }
            }
          }
        }
      } catch {
        // Retry smoothly
      }

      if (stopped) break;
      const delayMs = quickTicksRemaining > 0 || !connected ? 120 : 1000;
      if (quickTicksRemaining > 0) quickTicksRemaining -= 1;
      await sleep(delayMs);
    }
  };

  void run();

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      if (sleepTimer !== null) {
        window.clearTimeout(sleepTimer);
        sleepTimer = null;
      }
      if (sleepResolve) {
        const resolve = sleepResolve;
        sleepResolve = null;
        resolve();
      }
      pollAbort.abort();
      resetPeer();
    },
  };
}
