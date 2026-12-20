import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Maximize2, Minimize2, X } from 'lucide-react';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import {
  LIVE_STATE_STORAGE_KEY,
  SYNC_CHANNEL_NAME,
  loadLiveState,
  type SyncMessage,
} from '../../lib/liveSync';
import { extractTokensAndMarkup } from '../../lib/typographyEngine';
import type { LiveOutputState, StageTheme } from '../../types/worship';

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

const STAGE_THEME_CLASSES: Record<
  StageTheme,
  {
    root: string;
    border: string;
    label: string;
    accent: string;
    primaryText: string;
    nextHeader: string;
    nextText: string;
  }
> = {
  obsidian: {
    root: 'bg-[#050709] text-white',
    border: 'border-[#1E2630]',
    label: 'text-[#8A96A6]',
    accent: 'text-blue-400',
    primaryText: 'text-white',
    nextHeader: 'text-amber-400/90',
    nextText: 'text-amber-200/85',
  },
  'high-contrast': {
    root: 'bg-black text-white',
    border: 'border-white/20',
    label: 'text-white/75',
    accent: 'text-yellow-400',
    primaryText: 'text-yellow-300',
    nextHeader: 'text-white/80',
    nextText: 'text-white/85',
  },
  'midnight-blue': {
    root: 'bg-[#071022] text-white',
    border: 'border-[#1C2E4A]',
    label: 'text-sky-200/65',
    accent: 'text-sky-400',
    primaryText: 'text-[#F4F8FF]',
    nextHeader: 'text-blue-300',
    nextText: 'text-sky-100/80',
  },
};

export function StageReturnScreen() {
  const [liveState, setLiveState] = useState<LiveOutputState>(() => loadLiveState());
  const [now, setNow] = useState(() => new Date());
  const [showHud, setShowHud] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [localScaleOffset, setLocalScaleOffset] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('lumina_stage_local_scale') ?? '0');
      return Number.isFinite(saved) ? Math.max(-0.25, Math.min(0.35, saved)) : 0;
    } catch {
      return 0;
    }
  });
  const hideTimerRef = useRef<number | null>(null);

  const adjustLocalScale = (delta: number) => {
    setLocalScaleOffset((prev) => {
      const next = delta === 0 ? 0 : Math.max(-0.25, Math.min(0.35, Number((prev + delta).toFixed(2))));
      try {
        localStorage.setItem('lumina_stage_local_scale', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const currentSermonMediaId =
    liveState.content.kind === 'sermon' ? liveState.content.mediaId : null;
  const nextSermonMediaId =
    liveState.content.kind === 'sermon' ? (liveState.content.nextMediaId ?? null) : null;
  const currentSermonImg = useCustomMediaUrl(currentSermonMediaId);
  const nextSermonImg = useCustomMediaUrl(nextSermonMediaId);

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

  const handleExitStage = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    if (window.luminaDesktop?.isDesktop) {
      void window.luminaDesktop.closeOutput('stage');
      return;
    }
    window.close();
    // If browser did not close the tab (same-tab navigation / popup-blocked), return to Operator Studio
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
        handleExitStage();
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
  }, [handleExitStage]);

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

  const stageSettings = liveState.stageSettings ?? {
    fontScale: 1.0,
    showClock: true,
    showNextSlide: true,
    showPreacherTimer: true,
    showChords: true,
    theme: 'obsidian' as StageTheme,
  };
  const showChords = stageSettings.showChords !== false;
  const palette = STAGE_THEME_CLASSES[stageSettings.theme] ?? STAGE_THEME_CLASSES.obsidian;
  const stageScale = Math.max(
    0.65,
    Math.min(1.65, (stageSettings.fontScale || 1) + localScaleOffset)
  );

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
  let currentChords = '';
  let currentSubtext = '';
  let stageNotes = '';
  let nextText = '';
  let nextChords = '';
  let songMusicalKey = '';
  let songBpm: number | undefined;
  let currentSection = '';
  let nextSection = '';
  let progressPct: number | null = null;

  if (liveState.content.kind === 'song') {
    currentLabel = `${liveState.content.songTitle} · Slide ${liveState.content.slideIndex + 1}/${liveState.content.totalSlides}`;
    currentSection = liveState.content.slide.section?.trim() || '';
    nextSection = liveState.content.nextSlide?.section?.trim() || '';
    progressPct =
      liveState.content.totalSlides > 0
        ? Math.min(100, Math.round(((liveState.content.slideIndex + 1) / liveState.content.totalSlides) * 100))
        : null;
    songMusicalKey = liveState.content.musicalKey ?? '';
    songBpm = liveState.content.bpm;
    currentChords = showChords ? (liveState.content.slide.chords ?? '') : '';
    currentText = extractTokensAndMarkup(liveState.content.slide.text).tokens.join(' ');
    nextChords = showChords ? (liveState.content.nextSlide?.chords ?? '') : '';
    nextText = liveState.content.nextSlide
      ? extractTokensAndMarkup(liveState.content.nextSlide.text).tokens.join(' ')
      : 'Fim da música';
  } else if (liveState.content.kind === 'bible') {
    const ref =
      liveState.content.endVerse > liveState.content.startVerse
        ? `${liveState.content.bookName} ${liveState.content.chapter}:${liveState.content.startVerse}–${liveState.content.endVerse}`
        : `${liveState.content.bookName} ${liveState.content.chapter}:${liveState.content.startVerse}`;
    const partSuffix =
      liveState.content.totalParts && liveState.content.totalParts > 1
        ? ` · Parte ${(liveState.content.partIndex ?? 0) + 1}/${liveState.content.totalParts}`
        : '';
    const emetPrefix = liveState.content.emetContext
      ? `${liveState.content.emetContext.outlineTitle} (${liveState.content.emetContext.blockIndex + 1}/${liveState.content.emetContext.totalBlocks}) · `
      : '';
    currentLabel = liveState.content.secondaryTranslation
      ? `${emetPrefix}${ref} · ${liveState.content.translation} / ${liveState.content.secondaryTranslation}${partSuffix}`
      : `${emetPrefix}${ref} · ${liveState.content.translation}${partSuffix}`;
    currentText = liveState.content.text;
    nextText = liveState.content.nextPreview || '';
  } else if (liveState.content.kind === 'outline') {
    currentLabel = `${liveState.content.outlineTitle} · ${liveState.content.label} (${liveState.content.blockIndex + 1}/${liveState.content.totalBlocks})`;
    progressPct =
      liveState.content.totalBlocks > 0
        ? Math.min(100, Math.round(((liveState.content.blockIndex + 1) / liveState.content.totalBlocks) * 100))
        : null;
    currentText = liveState.content.headline;
    currentSubtext = liveState.content.body ?? '';
    stageNotes = liveState.content.stageNotes ?? '';
    nextText = liveState.content.nextPreview || 'Fim do esboço';
  } else if (liveState.content.kind === 'notice') {
    currentLabel = `Aviso · ${liveState.content.title}`;
    currentText = liveState.content.body || liveState.content.title;
  } else if (liveState.content.kind === 'media') {
    currentLabel = `${liveState.content.mediaKind === 'video' ? 'Vídeo em Tela Cheia' : 'Imagem em Tela Cheia'}`;
    currentText = liveState.content.name;
    nextText =
      liveState.content.mediaKind === 'video'
        ? liveState.content.playing
          ? 'Vídeo em reprodução no telão'
          : 'Vídeo pausado'
        : 'Arte de aviso no telão';
  } else if (liveState.content.kind === 'sermon') {
    currentLabel = `${liveState.content.deckName} · Slide ${liveState.content.slideIndex + 1}/${liveState.content.totalSlides}`;
    progressPct =
      liveState.content.totalSlides > 0
        ? Math.min(100, Math.round(((liveState.content.slideIndex + 1) / liveState.content.totalSlides) * 100))
        : null;
    currentText = `Slide ${liveState.content.slideIndex + 1} de ${liveState.content.totalSlides}`;
    nextText =
      liveState.content.slideIndex + 1 < liveState.content.totalSlides
        ? `Slide ${liveState.content.slideIndex + 2} de ${liveState.content.totalSlides}`
        : 'Fim da apresentação';
  } else if (liveState.content.kind === 'pix') {
    currentLabel = 'Dízimos e Ofertas · PIX';
    currentText = `${liveState.content.config.headline} — ${liveState.content.config.pixKey}`;
    nextText = liveState.content.config.merchantName;
  } else if (liveState.content.kind === 'instagram') {
    const cleanHandle = liveState.content.config.handle.replace(/^@+/, '');
    currentLabel = 'Instagram Oficial';
    currentText = `${liveState.content.config.headline} — ${cleanHandle ? `@${cleanHandle}` : '@suaigreja'}`;
    nextText = 'QR Code no telão';
  }

  return (
    <div
      className={`flex h-screen w-screen flex-col justify-between overflow-hidden p-8 select-none transition-colors ${palette.root}`}
    >
      {/* Top Stage Header: Song/Ref + Preacher Timer + Live Clock + Countdown */}
      <header className={`flex items-center justify-between gap-6 border-b pb-5 ${palette.border}`}>
        <div className="min-w-0">
          <div className={`text-xs font-semibold uppercase tracking-[0.2em] ${palette.accent}`}>
            Retorno de Palco
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <span className="truncate text-xl font-semibold text-[#CBD5E1]">{currentLabel}</span>
            {currentSection && (
              <span className="flex shrink-0 items-center gap-1.5 font-mono text-sm font-bold uppercase tracking-wider text-blue-300">
                <span>{currentSection}</span>
                {nextSection && nextSection !== currentSection && (
                  <>
                    <span className="text-white/40">→</span>
                    <span className="text-amber-300/90">{nextSection}</span>
                  </>
                )}
              </span>
            )}
            {showChords && (songMusicalKey || songBpm) && (
              <div className="flex shrink-0 items-center gap-2 font-mono text-sm font-bold tabular-nums">
                {songMusicalKey && (
                  <span className="rounded-md border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-amber-300">
                    Tom: {songMusicalKey}
                  </span>
                )}
                {songBpm && (
                  <span className="rounded-md border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-white/90">
                    {songBpm} BPM
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-8">
          {/* Exclusive Preacher Timer (NEVER shown on congregation projector) */}
          {stageSettings.showPreacherTimer && preacher?.active && (
            <div
              className={`rounded-xl border px-5 py-2.5 text-right transition-colors ${
                preacherOvertime
                  ? 'border-rose-500/80 bg-rose-500/20'
                  : preacherWarning
                    ? 'border-amber-500/75 bg-amber-500/18'
                    : 'border-blue-500/40 bg-blue-500/10'
              }`}
            >
              <div
                className={`text-[11px] font-bold uppercase tracking-[0.2em] ${
                  preacherOvertime
                    ? 'text-rose-300'
                    : preacherWarning
                      ? 'text-amber-300'
                      : 'text-blue-300'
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

          {stageSettings.showClock && (
            <div className="text-right">
              <div className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${palette.label}`}>
                Horário Local
              </div>
              <div className="font-mono text-4xl font-bold text-white tabular-nums">
                {formatClock(now)}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Subtle Slide Progress Indicator */}
      {progressPct !== null && (
        <div className="h-[3px] w-full shrink-0 overflow-hidden bg-white/[0.08]">
          <div
            className="h-full bg-blue-500/80 transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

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

      {/* Primary Current Slide (Visual preview for Sermon PDF/Images, Scaled high-contrast text otherwise) */}
      <main className="flex min-h-0 flex-1 flex-col justify-center py-6">
        <div className={`flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] ${palette.label}`}>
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

        {liveState.content.kind === 'sermon' ? (
          <div className="mt-4 grid min-h-0 flex-1 grid-cols-12 items-center gap-6">
            <div
              className={`flex h-full min-h-0 items-center justify-center overflow-hidden rounded-xl border bg-black ${
                stageSettings.showNextSlide ? 'col-span-8' : 'col-span-12'
              } ${palette.border}`}
            >
              {currentSermonImg.url ? (
                <img
                  src={currentSermonImg.url}
                  alt={currentText}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="text-lg text-white/60">{currentText}</span>
              )}
            </div>
            {stageSettings.showNextSlide && (
              <div className="col-span-4 flex h-full min-h-0 flex-col justify-center">
                <div className={`mb-2 text-xs font-semibold uppercase tracking-[0.2em] ${palette.nextHeader}`}>
                  Próximo Slide
                </div>
                <div
                  className={`flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl border bg-black ${palette.border}`}
                >
                  {nextSermonImg.url ? (
                    <img
                      src={nextSermonImg.url}
                      alt={nextText}
                      className="max-h-full max-w-full object-contain opacity-90"
                    />
                  ) : (
                    <span className="text-sm text-white/50">{nextText}</span>
                  )}
                </div>
                <div className={`mt-2 text-sm font-medium ${palette.nextText}`}>{nextText}</div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 flex min-h-0 flex-1 flex-col justify-center overflow-y-auto">
            {currentChords && (
              <div
                className="mb-2 font-mono font-bold tracking-wider text-amber-300"
                style={{ fontSize: `${(2.0 * stageScale).toFixed(2)}rem` }}
              >
                {currentChords}
              </div>
            )}
            <div
              className={`font-bold leading-tight tracking-tight ${palette.primaryText}`}
              style={{ fontSize: `${(3.6 * stageScale).toFixed(2)}rem` }}
            >
              {currentText || 'Nenhum slide ativo'}
            </div>
            {currentSubtext && (
              <div
                className="mt-4 font-medium leading-snug text-white/80"
                style={{ fontSize: `${(1.85 * stageScale).toFixed(2)}rem` }}
              >
                {currentSubtext}
              </div>
            )}
            {stageNotes && (
              <div className={`mt-6 rounded-xl border bg-white/[0.04] p-5 ${palette.border}`}>
                <div
                  className={`text-xs font-semibold uppercase tracking-[0.2em] ${palette.accent}`}
                >
                  Notas do Pregador (Exclusivo Palco)
                </div>
                <p
                  className="mt-2 whitespace-pre-line leading-relaxed text-white/85"
                  style={{ fontSize: `${(1.35 * stageScale).toFixed(2)}rem` }}
                >
                  {stageNotes}
                </p>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Next Slide Preview Footer (hidden for sermon since shown side-by-side above) */}
      {stageSettings.showNextSlide && liveState.content.kind !== 'sermon' && (
        <footer className={`border-t pt-5 ${palette.border}`}>
          <div className={`text-xs font-semibold uppercase tracking-[0.2em] ${palette.nextHeader}`}>
            Próximo Slide
          </div>
          {nextChords && (
            <div
              className="mt-1.5 font-mono font-bold tracking-wider text-amber-300/90"
              style={{ fontSize: `${(1.35 * stageScale).toFixed(2)}rem` }}
            >
              {nextChords}
            </div>
          )}
          <div
            className={`mt-1.5 truncate font-medium ${palette.nextText}`}
            style={{ fontSize: `${(2.0 * stageScale).toFixed(2)}rem` }}
          >
            {nextText || '—'}
          </div>
        </footer>
      )}

      {/* Auto-hiding Local Font Scale + Fullscreen + Exit / Close (Esc) controls */}
      <div
        className={`fixed bottom-5 right-5 z-40 flex items-center gap-2 transition-opacity duration-300 ${
          showHud ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="flex items-center gap-1 rounded-lg border border-[#2A3544] bg-[#11161D]/90 p-1 backdrop-blur-md">
          <button
            type="button"
            onClick={() => adjustLocalScale(-0.1)}
            title="Diminuir tamanho da letra neste retorno"
            className="flex h-7 items-center justify-center rounded px-2 font-mono text-xs font-semibold text-[#CBD5E1] hover:bg-[#171E27] hover:text-white"
          >
            A-
          </button>
          <button
            type="button"
            onClick={() => adjustLocalScale(0)}
            title="Resetar escala local da letra"
            className="px-1.5 font-mono text-[11px] text-[#8A96A6] tabular-nums hover:text-white"
          >
            {Math.round(stageScale * 100)}%
          </button>
          <button
            type="button"
            onClick={() => adjustLocalScale(0.1)}
            title="Aumentar tamanho da letra neste retorno"
            className="flex h-7 items-center justify-center rounded px-2 font-mono text-xs font-semibold text-[#CBD5E1] hover:bg-[#171E27] hover:text-white"
          >
            A+
          </button>
        </div>
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          className="flex items-center gap-2 rounded-lg border border-[#2A3544] bg-[#11161D]/90 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-md hover:bg-[#171E27]"
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          {isFullscreen ? 'Sair da Tela Cheia' : 'Tela Cheia (Palco)'}
        </button>
        <button
          type="button"
          onClick={handleExitStage}
          className="flex items-center gap-1.5 rounded-lg border border-rose-500/45 bg-rose-950/85 px-3.5 py-2 text-xs font-semibold text-rose-100 backdrop-blur-md transition-colors hover:bg-rose-900"
        >
          <X className="h-3.5 w-3.5" />
          Voltar / Fechar (Esc)
        </button>
      </div>
    </div>
  );
}
