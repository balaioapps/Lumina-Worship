import { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import {
  LIVE_STATE_STORAGE_KEY,
  SYNC_CHANNEL_NAME,
  loadLiveState,
  type SyncMessage,
} from '../../lib/liveSync';
import type { LiveOutputState } from '../../types/worship';
import { ProjectionCanvas } from './ProjectionCanvas';

export function ProjectorScreen() {
  const [liveState, setLiveState] = useState<LiveOutputState>(() => loadLiveState());
  const [showHud, setShowHud] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  const customMedia = useCustomMediaUrl(liveState.settings.customMediaId);

  useEffect(() => {
    document.title = 'Projetor — Lumina Worship';

    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent<SyncMessage>) => {
      if (event.data?.type === 'STATE_UPDATE') {
        setLiveState(event.data.payload);
      }
    };

    // Ask operator tab for immediate latest state
    channel.postMessage({ type: 'REQUEST_STATE' } satisfies SyncMessage);

    const onStorage = (e: StorageEvent) => {
      if (e.key === LIVE_STATE_STORAGE_KEY && e.newValue) {
        try {
          setLiveState(JSON.parse(e.newValue) as LiveOutputState);
        } catch {
          // ignore
        }
      }
    };

    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    window.addEventListener('storage', onStorage);
    document.addEventListener('fullscreenchange', onFullscreenChange);

    return () => {
      channel.close();
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, []);

  useEffect(() => {
    const scheduleHide = () => {
      setShowHud(true);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = window.setTimeout(() => setShowHud(false), 2600);
    };

    scheduleHide();
    window.addEventListener('mousemove', scheduleHide);
    return () => {
      window.removeEventListener('mousemove', scheduleHide);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if blocked by iframe policy
    }
  };

  return (
    <div
      className={`relative h-screen w-screen overflow-hidden bg-black ${
        showHud ? 'cursor-default' : 'cursor-none'
      }`}
    >
      <ProjectionCanvas
        state={liveState}
        customMediaUrl={customMedia.url}
        customMediaKind={customMedia.kind}
      />

      {/* Auto-hiding minimal Fullscreen trigger */}
      <div
        className={`fixed bottom-5 right-5 z-40 transition-opacity duration-300 ${
          showHud ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          className="flex items-center gap-2 rounded-lg border border-white/15 bg-black/75 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-black/90"
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          {isFullscreen ? 'Sair da Tela Cheia' : 'Tela Cheia (Projetor)'}
        </button>
      </div>
    </div>
  );
}
