import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Maximize2, Minimize2 } from 'lucide-react';
import {
  LIVE_STATE_STORAGE_KEY,
  SYNC_CHANNEL_NAME,
  loadLiveState,
  type SyncMessage,
} from '../../lib/liveSync';
import { extractTokensAndMarkup } from '../../lib/typographyEngine';
import type { LiveOutputState } from '../../types/worship';

function formatClock(date: Date): string {
  return date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatPreacherTimer(seconds: number): string {
  const isOvertime = seconds < 0;
  const abs = Math.abs(Math.trunc(seconds));
  const hrs = Math.floor(abs / 3600);
  const mins = Math.floor((abs % 3600) / 60);
  const secs = abs % 60;
  const prefix = isOvertime ? '+' : '';
  if (hrs > 0) {
    return `${prefix}${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${prefix}${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function StageReturnScreen() {
  const [liveState, setLiveState] = useState<LiveOutputState>(() => loadLiveState());
  const [now, setNow] = useState(() => new Date());
  const [showHud, setShowHud] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.title = 'Retorno de Palco — Lumina Worship';

    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent<SyncMessage>) => {
      if (event.data?.type === 'STATE_UPDATE') {
        setLiveState(event.data.payload);
      }
    };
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

    const clockTimer = window.setInterval(() => setNow(new Date()), 250);
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));

    window.addEventListener('storage', onStorage);
    document.addEventListener('fullscreenchange', onFullscreenChange);

    return () => {
      channel.close();
      window.clearInterval(clockTimer);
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
      // ignore
    }
  };

  const remainingCountdown =
    liveState.countdown.running && liveState.countdown.targetTimestamp
      ? Math.max(0, Math.ceil((liveState.countdown.targetTimestamp - now.getTime()) / 1000))
      : liveState.countdown.remainingSeconds;

  const preacher = liveState.preacherTimer;
  const preacherSeconds = (() => {
    if (!preacher) return 0;
    if (preacher.running && preacher.targetTimestamp) {
      const diff = Math.ceil((preacher.targetTimestamp - now.getTime()) / 1000);
      return preacher.allowOvertime ? diff : Math.max(0, diff);
    }
    return preacher.remainingSeconds;
  })();

  const preacherOvertime = preacherSeconds < 0;
  const preacherWarning =
    !preacherOvertime && preacherSeconds <= (preacher?.warningThresholdSeconds ?? 300);

  let currentLabel = 'Aguardando projeção';
  let currentText = '';
  let nextText = '';

  if (liveState.content.kind === 'song') {
    currentLabel = `${liveState.content.songTitle} · Slide ${liveState.content.slideIndex + 1}/${liveState.content.totalSlides}${
      liveState.content.slide.section ? ` · ${liveState.content.slide.section}` : ''
    }`;
    currentText = extractTokensAndMarkup(liveState.content.slide.text).tokens.join(' ');
    nextText = liveState.content.nextSlide
      ? extractTokensAndMarkup(liveState.content.nextSlide.text).tokens.join(' ')
      : 'Fim da música';
  } else if (liveState.content.kind === 'bible') {
    const ref =
      liveState.content.endVerse > liveState.content.startVerse
        ? `${liveState.content.bookName} ${liveState.content.chapter}:${liveState.content.startVerse}–${liveState.content.endVerse}`
        : `${liveState.content.bookName} ${liveState.content.chapter}:${liveState.content.startVerse}`;
    currentLabel = liveState.content.secondaryTranslation
      ? `${ref} · ${liveState.content.translation} / ${liveState.content.secondaryTranslation}`
      : `${ref} · ${liveState.content.translation}`;
    currentText = liveState.content.text;
    nextText = liveState.content.nextPreview || '';
  } else if (liveState.content.kind === 'notice') {
    currentLabel = `Aviso · ${liveState.content.title}`;
    currentText = liveState.content.body || liveState.content.title;
  } else if (liveState.content.kind === 'media') {
    currentLabel = `${liveState.content.mediaKind === 'video' ? 'Vídeo em Tela Cheia' : 'Imagem em Tela Cheia'}`;
    currentText = liveState.content.name;
    nextText = liveState.content.mediaKind === 'video'
      ? liveState.content.playing
        ? 'Vídeo em reprodução no telão'
        : 'Vídeo pausado'
      : 'Arte de aviso no telão';
  } else if (liveState.content.kind === 'pix') {
    currentLabel = 'Dízimos e Ofertas · PIX';
    currentText = `${liveState.content.config.headline} — ${liveState.content.config.pixKey}`;
    nextText = liveState.content.config.merchantName;
  }

  return (
    <div className="flex h-screen w-screen flex-col justify-between overflow-hidden bg-[#050709] p-8 text-white select-none">
      {/* Top Stage Header: Song/Ref + Preacher Timer + Live Clock + Countdown */}
      <header className="flex items-center justify-between gap-6 border-b border-[#1E2630] pb-5">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
            Retorno de Palco
          </div>
          <div className="mt-1 truncate text-xl font-semibold text-[#CBD5E1]">{currentLabel}</div>
        </div>

        <div className="flex shrink-0 items-center gap-8">
          {/* Exclusive Preacher Timer (NEVER shown on congregation projector) */}
          {preacher?.active && (
            <div
              className={`rounded-xl border px-5 py-2.5 text-right transition-colors ${
                preacherOvertime
                  ? 'border-rose-500/80 bg-rose-500/20'
                  : preacherWarning
                    ? 'border-amber-500/75 bg-amber-500/18'
                    : 'border-emerald-500/40 bg-emerald-500/10'
              }`}
            >
              <div
                className={`text-[11px] font-bold uppercase tracking-[0.2em] ${
                  preacherOvertime
                    ? 'text-rose-300'
                    : preacherWarning
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                }`}
              >
                {preacherOvertime
                  ? 'Tempo Encerrado'
                  : preacherWarning
                    ? 'Últimos Minutos'
                    : 'Tempo de Pregação'}
                {!preacher.running ? ' · Pausado' : ''}
              </div>
              <div
                className={`font-mono text-5xl font-bold leading-none tabular-nums ${
                  preacherOvertime
                    ? 'text-rose-200'
                    : preacherWarning
                      ? 'text-amber-200'
                      : 'text-white'
                }`}
              >
                {formatPreacherTimer(preacherSeconds)}
              </div>
            </div>
          )}

          {liveState.countdown.active && (
            <div className="text-right">
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-400">
                Contagem
              </div>
              <div className="font-mono text-4xl font-bold text-amber-300 tabular-nums">
                {formatCountdown(remainingCountdown)}
              </div>
            </div>
          )}

          <div className="text-right">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#64748B]">
              Horário Local
            </div>
            <div className="font-mono text-4xl font-bold text-white tabular-nums">
              {formatClock(now)}
            </div>
          </div>
        </div>
      </header>

      {/* Private Operator Alert Banner (Band Only) */}
      {liveState.stageAlert?.active && (
        <div className="mt-5 flex items-center gap-4 rounded-xl border border-amber-500/60 bg-amber-500/18 px-6 py-4 text-amber-200">
          <AlertTriangle className="h-7 w-7 shrink-0 text-amber-400" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
              Mensagem da Mídia para o Palco
            </div>
            <div className="mt-0.5 text-2xl font-bold text-white">
              {liveState.stageAlert.message}
            </div>
          </div>
        </div>
      )}

      {/* Primary Current Slide (Huge high-contrast white) */}
      <main className="flex min-h-0 flex-1 flex-col justify-center py-6">
        <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#8A96A6]">
          <span>Agora no Projetor</span>
          {liveState.blackout && (
            <span className="text-rose-400">· Projetor em Tela Preta (Blackout)</span>
          )}
          {!liveState.blackout && liveState.clearText && (
            <span className="text-amber-400">· Texto Oculto no Projetor</span>
          )}
          {!liveState.blackout && liveState.logoMode && (
            <span className="text-sky-400">· Projetor em Tela de Espera</span>
          )}
        </div>

        <div className="mt-4 text-5xl font-bold leading-tight tracking-tight text-white lg:text-6xl">
          {currentText || 'Nenhum slide ativo'}
        </div>
      </main>

      {/* Next Slide Preview (Warm Amber for quick visual distinction) */}
      <footer className="border-t border-[#1E2630] pt-5">
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400/90">
          Próximo Slide
        </div>
        <div className="mt-2 truncate text-3xl font-medium text-amber-200/85 lg:text-4xl">
          {nextText || '—'}
        </div>
      </footer>

      {/* Auto-hiding Fullscreen trigger */}
      <div
        className={`fixed bottom-5 right-5 z-40 transition-opacity duration-300 ${
          showHud ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          className="flex items-center gap-2 rounded-lg border border-[#2A3544] bg-[#11161D]/90 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-md hover:bg-[#171E27]"
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          {isFullscreen ? 'Sair da Tela Cheia' : 'Tela Cheia (Palco)'}
        </button>
      </div>
    </div>
  );
}
