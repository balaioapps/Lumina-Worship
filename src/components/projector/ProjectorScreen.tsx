import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, X } from 'lucide-react';
import { resolveActiveProjectionCustomMediaId } from '../../data/themes';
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

  const customMedia = useCustomMediaUrl(
    resolveActiveProjectionCustomMediaId(liveState.settings, liveState.content.kind, {
      logoMode: liveState.logoMode,
      countdownActive: liveState.countdown.active,
    })
  );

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

  const handleExitProjector = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    if (window.luminaDesktop?.isDesktop) {
      void window.luminaDesktop.closeOutput('projector');
      return;
    }
    window.close();
    window.setTimeout(() => {
      window.location.href = `${window.location.origin}${window.location.pathname}`;
    }, 120);
  }, []);

  useEffect(() => {
    const scheduleHide = () => {
      setShowHud(true);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = window.setTimeout(() => setShowHud(false), 3200);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleExitProjector();
      }
    };

    scheduleHide();
    window.addEventListener('mousemove', scheduleHide);
    window.addEventListener('touchstart', scheduleHide);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousemove', scheduleHide);
      window.removeEventListener('touchstart', scheduleHide);
      window.removeEventListener('keydown', onKeyDown);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [handleExitProjector]);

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

      {/* Auto-hiding Fullscreen + Exit / Close (Esc) controls */}
      <div
        className={`fixed bottom-5 right-5 z-40 flex items-center gap-2 transition-opacity duration-300 ${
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
        <button
          type="button"
          onClick={handleExitProjector}
          className="flex items-center gap-1.5 rounded-lg border border-rose-500/45 bg-rose-950/85 px-3.5 py-2 text-xs font-semibold text-rose-100 backdrop-blur-md transition-colors hover:bg-rose-900"
        >
          <X className="h-3.5 w-3.5" />
          Voltar / Fechar (Esc)
        </button>
      </div>
    </div>
  );
}
