import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Play,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import { useWakeLock } from '../../hooks/useWakeLock';
import {
  LIVE_STATE_STORAGE_KEY,
  STAGE_PAYLOAD_STORAGE_KEY,
  SYNC_CHANNEL_NAME,
  loadLiveState,
  loadStagePayload,
  type SyncMessage,
} from '../../lib/liveSync';
import {
  STAGE_THEME_PALETTES,
  formatPreacherTimer,
  formatStageClock as formatClock,
  formatStageCountdown as formatCountdown,
  isAlertForProfile,
  loadSavedStageProfile,
  parseProfileFromUrl,
  saveStageProfile,
} from '../../lib/stagePrefs';
import { extractTokensAndMarkup } from '../../lib/typographyEngine';
import type {
  LiveOutputState,
  StageBroadcastPayload,
  StageProfile,
  StageTheme,
} from '../../types/worship';
import { MusiciansStageView } from './MusiciansStageView';
import { PulpitStageView } from './PulpitStageView';
import { StageProfilePicker } from './StageProfilePicker';


export function StageReturnScreen() {
  const [stagePayload, setStagePayload] = useState<StageBroadcastPayload | null>(() =>
    loadStagePayload()
  );
  const [liveState, setLiveState] = useState<LiveOutputState>(
    () => loadStagePayload()?.liveState ?? loadLiveState()
  );
  const [profile, setProfile] = useState<StageProfile | null>(
    () => parseProfileFromUrl() ?? loadSavedStageProfile()
  );
  const [sseConnected, setSseConnected] = useState(false);
  const [localSynced, setLocalSynced] = useState(false);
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
  const exitTimerRef = useRef<number | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  // Keep stage tablet/phone display awake while a stage profile is active
  useWakeLock(Boolean(profile));

  const handleGlobalTranspose = useCallback(
    (songId: string, semitones: number, preferFlats?: boolean) => {
      const clamped = Math.max(-11, Math.min(11, Math.round(semitones)));
      // 1. Instant local same-PC delivery via BroadcastChannel
      try {
        channelRef.current?.postMessage({
          type: 'STAGE_TRANSPOSE',
          payload: { songId, semitones: clamped, preferFlats },
        } satisfies SyncMessage);
      } catch {
        // ignore closed channel
      }
      // 2. LAN & global persistence via server -> operator SSE -> broadcast to all musicians
      void fetch('/api/stage/transpose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          songId,
          semitones: clamped,
          ...(typeof preferFlats === 'boolean' ? { preferFlats } : {}),
        }),
      }).catch(() => {
        // ignore transient network errors
      });
    },
    []
  );

  const handleToggleAutoListen = useCallback(() => {
    // 1. Instant same-PC delivery via BroadcastChannel
    try {
      channelRef.current?.postMessage({
        type: 'STAGE_AUTO_LISTEN',
        payload: { toggle: true },
      } satisfies SyncMessage);
    } catch {
      // ignore closed channel
    }
    // 2. LAN relay via server -> operator SSE
    void fetch('/api/stage/auto-listen', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toggle: true }),
    }).catch(() => {
      // ignore transient network errors
    });
  }, []);

  const handleStageVerseAction = useCallback(
    (
      action: 'preview' | 'project' | 'dismiss',
      verse: {
        id: string;
        bookId: number;
        chapter: number;
        startVerse: number;
        endVerse: number;
        projectionTranslation: string;
        sourceTranslation: string;
        text: string;
      }
    ) => {
      const payload = {
        action,
        verse: {
          id: verse.id,
          bookId: verse.bookId,
          chapter: verse.chapter,
          startVerse: verse.startVerse,
          endVerse: verse.endVerse,
          translation: verse.projectionTranslation,
          sourceTranslation: verse.sourceTranslation,
          ...(action === 'project' ? { text: verse.text } : {}),
        },
      };
      try {
        channelRef.current?.postMessage({
          type: 'STAGE_VERSE_ACTION',
          payload,
        } satisfies SyncMessage);
      } catch {
        // ignore closed channel
      }
      void fetch('/api/stage/verse-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => {
        // ignore transient network errors
      });
    },
    []
  );

  const selectProfile = (next: StageProfile | null) => {
    setProfile(next);
    saveStageProfile(next);
  };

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
    profile === 'general' && liveState.content.kind === 'sermon' ? liveState.content.mediaId : null;
  const nextSermonMediaId =
    profile === 'general' && liveState.content.kind === 'sermon'
      ? (liveState.content.nextMediaId ?? null)
      : null;
  const currentSermonImg = useCustomMediaUrl(currentSermonMediaId);
  const nextSermonImg = useCustomMediaUrl(nextSermonMediaId);

  useEffect(() => {
    const titleSuffix =
      profile === 'musicians'
        ? 'Tela dos Músicos'
        : profile === 'pulpit'
          ? 'Tela do Púlpito'
          : 'Retorno de Palco';
    document.title = `${titleSuffix} — Lumina Worship`;
  }, [profile]);

  // Dual Real-Time Sync: Same-PC (BroadcastChannel + localStorage) + LAN Wi-Fi Devices (SSE /api/stage/events)
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channelRef.current = channel;
      channel.onmessage = (event: MessageEvent<SyncMessage>) => {
        if (event.data?.type === 'STAGE_PAYLOAD') {
          setStagePayload(event.data.payload);
          setLiveState(event.data.payload.liveState);
          setLocalSynced(true);
        } else if (event.data?.type === 'STATE_UPDATE') {
          setLiveState(event.data.payload);
          setLocalSynced(true);
        }
      };
      channel.postMessage({ type: 'REQUEST_STATE' } satisfies SyncMessage);
    } catch {
      // BroadcastChannel unavailable on some older mobile browsers
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === STAGE_PAYLOAD_STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as StageBroadcastPayload;
          if (parsed?.liveState) {
            setStagePayload(parsed);
            setLiveState(parsed.liveState);
            setLocalSynced(true);
          }
        } catch {
          // ignore
        }
      } else if (e.key === LIVE_STATE_STORAGE_KEY && e.newValue) {
        try {
          setLiveState(JSON.parse(e.newValue) as LiveOutputState);
          setLocalSynced(true);
        } catch {
          // ignore
        }
      }
    };

    // Read-only LAN SSE stream for external tablets/phones/TVs via QR Code
    let eventSource: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;

    const connectSse = () => {
      if (disposed || document.hidden) return;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
      try {
        eventSource = new EventSource('/api/stage/events');
        eventSource.onopen = () => setSseConnected(true);
        eventSource.addEventListener('stage_payload', (ev) => {
          try {
            const parsed = JSON.parse((ev as MessageEvent).data) as StageBroadcastPayload;
            if (parsed?.liveState) {
              setStagePayload(parsed);
              setLiveState(parsed.liveState);
              setSseConnected(true);
            }
          } catch {
            // ignore malformed payload
          }
        });
        eventSource.onerror = () => {
          setSseConnected(false);
          eventSource?.close();
          eventSource = null;
          if (!disposed && !document.hidden) {
            if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
            reconnectTimer = window.setTimeout(connectSse, 2500);
          }
        };
      } catch {
        setSseConnected(false);
      }
    };

    connectSse();

    let lastClockSec = Math.floor(Date.now() / 1000);
    const syncClock = () => {
      if (document.hidden) return;
      const curSec = Math.floor(Date.now() / 1000);
      if (curSec !== lastClockSec) {
        lastClockSec = curSec;
        setNow(new Date());
      }
    };
    const clockTimer = window.setInterval(syncClock, 1000);
    const onVisibilityChange = () => {
      if (!document.hidden) {
        syncClock();
        if (!eventSource && !disposed) {
          connectSse();
        }
      }
    };
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));

    window.addEventListener('storage', onStorage);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      disposed = true;
      channel?.close();
      channelRef.current = null;
      eventSource?.close();
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      window.clearInterval(clockTimer);
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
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
    if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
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
      if (e.key === 'Escape' && profile === 'general') {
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
  }, [handleExitStage, profile]);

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

  const isConnected = sseConnected || localSynced;

  // Profile Picker (first time scanning the unified QR Code or after clicking "Trocar tela")
  if (!profile) {
    return <StageProfilePicker connected={isConnected} onSelect={(p) => selectProfile(p)} />;
  }

  const suggestedVerse = stagePayload?.autoListen?.suggestedVerse ?? null;
  const suggestedBanner = suggestedVerse ? (
    <div className="fixed bottom-16 left-5 z-50 w-[min(92vw,440px)] rounded-xl border border-amber-400/50 bg-[#11161D]/95 p-3 text-white shadow-2xl backdrop-blur-md">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <BookOpen className="h-4 w-4 shrink-0 text-amber-300" />
            <span className="text-sm font-bold text-white">{suggestedVerse.referenceLabel}</span>
            <span className="rounded bg-amber-500/25 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
              {suggestedVerse.sourceTranslation}
            </span>
            <span className="text-[10px] text-slate-300">
              {suggestedVerse.matchedBy === 'reference' ? 'Ref. falada' : 'Trecho citado'}
            </span>
          </div>
          <p className="mt-1 line-clamp-2 text-xs leading-snug text-slate-200">
            {suggestedVerse.text}
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleStageVerseAction('dismiss', suggestedVerse)}
          title="Dispensar sugestão"
          aria-label="Dispensar sugestão de versículo"
          className="shrink-0 rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-2.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => handleStageVerseAction('preview', suggestedVerse)}
          className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/15"
        >
          <BookOpen className="h-3.5 w-3.5" />
          Prévia
        </button>
        <button
          type="button"
          onClick={() => handleStageVerseAction('project', suggestedVerse)}
          className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
        >
          <Play className="h-3.5 w-3.5" />
          Projetar
        </button>
      </div>
    </div>
  ) : null;

  // Dedicated Musicians Screen
  if (profile === 'musicians') {
    return (
      <>
        <MusiciansStageView
          liveState={liveState}
          payload={stagePayload}
          now={now}
          connected={isConnected}
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => void toggleFullscreen()}
          onSwitchProfile={() => selectProfile(null)}
          onExit={handleExitStage}
          onGlobalTranspose={handleGlobalTranspose}
          onToggleAutoListen={handleToggleAutoListen}
        />
        {suggestedBanner}
      </>
    );
  }

  // Dedicated Pulpit Screen
  if (profile === 'pulpit') {
    return (
      <>
        <PulpitStageView
          liveState={liveState}
          payload={stagePayload}
          now={now}
          connected={isConnected}
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => void toggleFullscreen()}
          onSwitchProfile={() => selectProfile(null)}
          onExit={handleExitStage}
          onToggleAutoListen={handleToggleAutoListen}
        />
        {suggestedBanner}
      </>
    );
  }

  // General Stage Return Screen (Classic TV / Stage Monitor)
  const stageSettings = liveState.stageSettings ?? {
    fontScale: 1.0,
    showClock: true,
    showNextSlide: true,
    showPreacherTimer: true,
    showChords: true,
    theme: 'obsidian' as StageTheme,
  };
  const showChords = false;
  const palette = STAGE_THEME_PALETTES[stageSettings.theme] ?? STAGE_THEME_PALETTES.obsidian;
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
  const currentChords = '';
  let currentSubtext = '';
  let stageNotes = '';
  let nextText = '';
  const nextChords = '';
  const songMusicalKey = '';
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
    songBpm = liveState.content.bpm;
    currentText = extractTokensAndMarkup(liveState.content.slide.text).tokens.join(' ');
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

  const showGeneralAlert = isAlertForProfile(liveState.stageAlert, 'general');

  return (
    <div
      className={`flex h-[100dvh] w-full flex-col justify-between overflow-hidden p-4 sm:p-6 md:p-8 select-none transition-colors ${palette.root}`}
    >
      {/* Top Stage Header */}
      <header className={`flex items-center justify-between gap-6 border-b pb-5 ${palette.border}`}>
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <span className={`text-xs font-semibold uppercase tracking-[0.2em] ${palette.accent}`}>
              Retorno Geral
            </span>
            {isConnected ? (
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-amber-400" />
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <span className={`truncate text-xl font-semibold ${palette.secondaryText}`}>
              {currentLabel}
            </span>
            {currentSection && (
              <span className={`flex shrink-0 items-center gap-1.5 font-mono text-sm font-bold uppercase tracking-wider ${palette.accent}`}>
                <span>{currentSection}</span>
                {nextSection && nextSection !== currentSection && (
                  <>
                    <span className={palette.label}>→</span>
                    <span className={palette.chordText}>{nextSection}</span>
                  </>
                )}
              </span>
            )}
            {showChords && (songMusicalKey || songBpm) && (
              <div className="flex shrink-0 items-center gap-2 font-mono text-sm font-bold tabular-nums">
                {songMusicalKey && <span className={palette.chordText}>Tom: {songMusicalKey}</span>}
                {songMusicalKey && songBpm && <span className={palette.label}>·</span>}
                {songBpm && <span className={palette.secondaryText}>{songBpm} BPM</span>}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-8">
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
                    ? 'text-rose-400'
                    : preacherWarning
                      ? 'text-amber-400'
                      : palette.accent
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
                    ? 'text-rose-300'
                    : preacherWarning
                      ? 'text-amber-300'
                      : palette.primaryText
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
              <div className={`font-mono text-4xl font-bold tabular-nums ${palette.primaryText}`}>
                {formatClock(now)}
              </div>
            </div>
          )}
        </div>
      </header>

      {progressPct !== null && (
        <div className="h-[3px] w-full shrink-0 overflow-hidden bg-blue-500/15">
          <div
            className="h-full bg-blue-500/80 transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {showGeneralAlert && liveState.stageAlert && (
        <div className={`mt-5 flex items-center gap-4 rounded-xl border px-6 py-4 ${palette.alertBanner}`}>
          <AlertTriangle className={`h-7 w-7 shrink-0 ${palette.alertTitle}`} />
          <div className="min-w-0 flex-1">
            <div className={`text-xs font-bold uppercase tracking-[0.2em] ${palette.alertTitle}`}>
              Mensagem da Mídia para o Palco
            </div>
            <div className={`mt-0.5 text-2xl font-bold ${palette.alertText}`}>
              {liveState.stageAlert.message}
            </div>
          </div>
        </div>
      )}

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
                className={`mb-2 font-mono font-bold tracking-wider ${palette.chordText}`}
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
                className={`mt-4 font-medium leading-snug ${palette.secondaryText}`}
                style={{ fontSize: `${(1.85 * stageScale).toFixed(2)}rem` }}
              >
                {currentSubtext}
              </div>
            )}
            {stageNotes && (
              <div className={`mt-6 rounded-xl border p-5 ${palette.border} ${palette.surfaceMuted}`}>
                <div className={`text-xs font-semibold uppercase tracking-[0.2em] ${palette.accent}`}>
                  Notas do Pregador (Exclusivo Palco)
                </div>
                <p
                  className={`mt-2 whitespace-pre-line leading-relaxed ${palette.secondaryText}`}
                  style={{ fontSize: `${(1.35 * stageScale).toFixed(2)}rem` }}
                >
                  {stageNotes}
                </p>
              </div>
            )}
          </div>
        )}
      </main>

      {stageSettings.showNextSlide && liveState.content.kind !== 'sermon' && (
        <footer className={`border-t pt-5 ${palette.border}`}>
          <div className={`text-xs font-semibold uppercase tracking-[0.2em] ${palette.nextHeader}`}>
            Próximo Slide
          </div>
          {nextChords && (
            <div
              className={`mt-1.5 font-mono font-bold tracking-wider ${palette.chordNextText}`}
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

      {/* Auto-hiding HUD: Trocar tela + Local Font Scale + Fullscreen + Exit */}
      <div
        className={`fixed bottom-5 right-5 z-40 flex flex-wrap items-center gap-2 transition-opacity duration-300 ${
          showHud ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <button
          type="button"
          onClick={handleToggleAutoListen}
          disabled={Boolean(stagePayload?.autoListen && !stagePayload.autoListen.modelReady && !stagePayload.autoListen.enabled)}
          title={
            stagePayload?.autoListen?.enabled
              ? 'Pausar troca automática por escuta'
              : stagePayload?.autoListen && !stagePayload.autoListen.modelReady
                ? 'Baixe o modelo offline no computador do operador'
                : 'Ativar troca automática por escuta'
          }
          className={`flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold backdrop-blur-md transition-colors disabled:opacity-50 ${
            stagePayload?.autoListen?.enabled
              ? stagePayload.autoListen.status === 'paused-manual'
                ? 'border-amber-500/70 bg-amber-600/85 text-white'
                : stagePayload.autoListen.status === 'listening-bible' ||
                    stagePayload.autoListen.status === 'waiting-song'
                  ? 'border-sky-500/70 bg-sky-600/90 text-white'
                  : 'border-emerald-500/70 bg-emerald-600/90 text-white'
              : 'border-[#2A3544] bg-[#11161D]/90 text-white hover:bg-[#171E27]'
          }`}
        >
          {stagePayload?.autoListen?.enabled ? (
            <Mic className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <MicOff className="h-3.5 w-3.5 shrink-0" />
          )}
          {stagePayload?.autoListen?.enabled
            ? stagePayload.autoListen.status === 'listening-bible' ||
              stagePayload.autoListen.status === 'waiting-song'
              ? 'Ouvindo · Bíblia'
              : 'Ouvindo · Louvor'
            : 'Ouvir'}
        </button>
        <button
          type="button"
          onClick={() => selectProfile(null)}
          className="flex items-center gap-1.5 rounded-lg border border-[#2A3544] bg-[#11161D]/90 px-3 py-2 text-xs font-semibold text-white backdrop-blur-md hover:bg-[#171E27]"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Trocar tela
        </button>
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
          {isFullscreen ? 'Sair da Tela Cheia' : 'Tela Cheia'}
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
      {suggestedBanner}
    </div>
  );
}
