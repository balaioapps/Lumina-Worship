// Local LAN WebRTC broadcaster & viewer for 30-60 FPS low-latency Live Camera streaming
// Zero external servers needed (iceServers: [] works directly over local Wi-Fi & localhost).

export interface CameraBroadcasterStats {
  mjpegListeners: number;
  rtcConnectedPeers: number;
}

export interface CameraBroadcasterOptions {
  stream: MediaStream;
  source: 'remote' | 'local';
  label: string;
  pin?: string;
  maxBitrateBps?: number;
  onStatsChange?: (stats: CameraBroadcasterStats) => void;
}

export interface CameraBroadcasterHandle {
  stop: () => void;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

async function postJson<T = unknown>(url: string, body: unknown, keepalive = false): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function startCameraBroadcaster(
  options: CameraBroadcasterOptions
): CameraBroadcasterHandle {
  const { stream, source, label, pin, maxBitrateBps = 2_800_000, onStatsChange } = options;
  if (typeof RTCPeerConnection === 'undefined') {
    return { stop: () => {} };
  }

  let stopped = false;
  const sessionId = makeId(source === 'remote' ? 'phone' : 'pc');
  const peers = new Map<string, RTCPeerConnection>();
  const pendingIce = new Map<string, RTCIceCandidateInit[]>();
  let lastMjpegListeners = 1;
  let lastConnectedCount = 0;

  // Hint browser hardware encoder for smooth motion rather than still-image sharpness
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
      if (pc.connectionState === 'connected' || pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        connected += 1;
      }
    }
    lastConnectedCount = connected;
    onStatsChange?.({
      mjpegListeners: lastMjpegListeners,
      rtcConnectedPeers: connected,
    });
  };

  const closePeer = (viewerId: string) => {
    const pc = peers.get(viewerId);
    if (pc) {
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

    const pc = new RTCPeerConnection({ iceServers: [] });
    peers.set(viewerId, pc);
    pendingIce.set(viewerId, []);

    for (const track of stream.getVideoTracks()) {
      const sender = pc.addTrack(track, stream);
      try {
        const params = sender.getParameters();
        if (!params.encodings || params.encodings.length === 0) {
          params.encodings = [{}];
        }
        params.encodings[0].maxBitrate = maxBitrateBps;
        params.encodings[0].maxFramerate = 60;
        await sender.setParameters(params);
      } catch {
        // Optional bitrate/framerate tuning
      }
    }

    pc.onicecandidate = (event) => {
      if (stopped || !event.candidate) return;
      void postJson('/api/camera/rtc/signal', {
        role: 'broadcaster',
        sessionId,
        viewerId,
        type: 'ice',
        payload: event.candidate.toJSON(),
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
      const offer = await pc.createOffer({ offerToReceiveVideo: false, offerToReceiveAudio: false });
      if (stopped) return;
      await pc.setLocalDescription(offer);
      await postJson('/api/camera/rtc/signal', {
        role: 'broadcaster',
        sessionId,
        viewerId,
        type: 'offer',
        payload: offer,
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
        await pc.setRemoteDescription(new RTCSessionDescription(msg.payload as RTCSessionDescriptionInit));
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
        pendingIce.set(viewerId, queued);
      }
    }
  };

  const run = async () => {
    const reg = await postJson<{ ok: boolean; mjpegListeners?: number }>(
      '/api/camera/rtc/broadcaster',
      { sessionId, source, label, pin }
    );
    if (reg && typeof reg.mjpegListeners === 'number') {
      lastMjpegListeners = reg.mjpegListeners;
      emitStats();
    }

    let quickTicksRemaining = 20;
    while (!stopped) {
      try {
        const res = await fetch(
          `/api/camera/rtc/poll?role=broadcaster&sessionId=${encodeURIComponent(sessionId)}`,
          { cache: 'no-store' }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            messages?: Array<{ from?: string; type: string; payload: unknown }>;
            mjpegListeners?: number;
          };
          if (typeof data.mjpegListeners === 'number' && data.mjpegListeners !== lastMjpegListeners) {
            lastMjpegListeners = data.mjpegListeners;
            emitStats();
          }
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
      const delayMs = quickTicksRemaining > 0 || lastConnectedCount === 0 ? 180 : 650;
      if (quickTicksRemaining > 0) quickTicksRemaining -= 1;
      await new Promise((r) => window.setTimeout(r, delayMs));
    }
  };

  void run();

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      for (const viewerId of Array.from(peers.keys())) {
        closePeer(viewerId);
      }
      void postJson('/api/camera/rtc/stop', { sessionId }, true);
    },
  };
}

export interface CameraViewerOptions {
  onStream: (stream: MediaStream | null) => void;
  onTransportChange?: (transport: 'webrtc' | 'mjpeg') => void;
}

export interface CameraViewerHandle {
  stop: () => void;
}

export function startCameraViewer(options: CameraViewerOptions): CameraViewerHandle {
  const { onStream, onTransportChange } = options;
  if (typeof RTCPeerConnection === 'undefined') {
    onTransportChange?.('mjpeg');
    return { stop: () => {} };
  }

  let stopped = false;
  const viewerId = makeId('view');
  let pc: RTCPeerConnection | null = null;
  let activeSessionId: string | null = null;
  let pendingIce: RTCIceCandidateInit[] = [];
  let connected = false;
  let lastJoinAttemptAt = 0;

  const resetPeer = () => {
    if (pc) {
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
    lastJoinAttemptAt = Date.now();
    const res = await postJson<{
      ok: boolean;
      broadcaster?: { sessionId: string; source: string } | null;
    }>('/api/camera/rtc/viewer-join', { viewerId });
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

    const peer = new RTCPeerConnection({ iceServers: [] });
    pc = peer;

    peer.ontrack = (event) => {
      if (stopped) return;
      const incoming = event.streams[0] ?? new MediaStream([event.track]);
      connected = true;
      onStream(incoming);
      onTransportChange?.('webrtc');
    };

    peer.onicecandidate = (event) => {
      if (stopped || !event.candidate) return;
      void postJson('/api/camera/rtc/signal', {
        role: 'viewer',
        sessionId,
        viewerId,
        type: 'ice',
        payload: event.candidate.toJSON(),
      });
    };

    const handleState = () => {
      if (stopped || pc !== peer) return;
      if (
        peer.connectionState === 'failed' ||
        peer.connectionState === 'disconnected' ||
        peer.connectionState === 'closed' ||
        peer.iceConnectionState === 'failed'
      ) {
        resetPeer();
      }
    };
    peer.onconnectionstatechange = handleState;
    peer.oniceconnectionstatechange = handleState;

    try {
      await peer.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await peer.createAnswer();
      if (stopped) return;
      await peer.setLocalDescription(answer);
      await postJson('/api/camera/rtc/signal', {
        role: 'viewer',
        sessionId,
        viewerId,
        type: 'answer',
        payload: answer,
      });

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
    let quickTicksRemaining = 25;

    while (!stopped) {
      try {
        const res = await fetch(
          `/api/camera/rtc/poll?role=viewer&viewerId=${encodeURIComponent(viewerId)}`,
          { cache: 'no-store' }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            messages?: Array<{ sessionId?: string; type: string; payload: unknown }>;
            broadcaster?: { sessionId: string; source: string } | null;
          };

          const serverSessionId = data.broadcaster?.sessionId ?? null;
          if (!serverSessionId && connected) {
            resetPeer();
            activeSessionId = null;
          } else if (
            serverSessionId &&
            (serverSessionId !== activeSessionId ||
              (!connected && !pc && Date.now() - lastJoinAttemptAt > 2500))
          ) {
            resetPeer();
            await requestJoin();
            quickTicksRemaining = 25;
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
                }
              }
            }
          }
        }
      } catch {
        // Retry smoothly
      }

      if (stopped) break;
      const delayMs = quickTicksRemaining > 0 || !connected ? 200 : 1200;
      if (quickTicksRemaining > 0) quickTicksRemaining -= 1;
      await new Promise((r) => window.setTimeout(r, delayMs));
    }
  };

  void run();

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      resetPeer();
    },
  };
}
