import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ListMusic,
  Maximize2,
  Minimize2,
  Music2,
  Palette,
  RotateCcw,
  Rows3,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  extractTokensAndMarkup,
  transposeChordLine,
  transposeMusicalKey,
} from '../../lib/typographyEngine';
import {
  STAGE_THEME_LABELS,
  STAGE_THEME_PALETTES,
  formatStageCountdown as formatCountdown,
  isAlertForProfile,
  loadMusiciansPrefs,
  nextStageTheme,
  saveMusiciansPrefs,
  type MusiciansLocalPrefs,
} from '../../lib/stagePrefs';
import type {
  AlignedChordLine,
  LiveOutputState,
  SongSlide,
  StageBroadcastPayload,
} from '../../types/worship';

interface MusiciansStageViewProps {
  liveState: LiveOutputState;
  payload: StageBroadcastPayload | null;
  now: Date;
  connected: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onSwitchProfile: () => void;
  onExit: () => void;
  onGlobalTranspose: (songId: string, semitones: number, preferFlats?: boolean) => void;
}

function cleanSlideText(raw: string): string {
  return extractTokensAndMarkup(raw).tokens.join(' ');
}

function cleanAlignedLyric(raw: string): string {
  // Strip emphasis asterisks without collapsing leading/internal spaces that align chords
  return raw.replace(/\*/g, '');
}

function formatClockShort(date: Date): string {
  return date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function slideHasChords(slide: SongSlide | null | undefined): boolean {
  if (!slide) return false;
  if (slide.chordLines && slide.chordLines.some((l) => Boolean(l.chords.trim()))) return true;
  return Boolean(slide.chords?.trim());
}

/**
 * Renders Cifra Club-style column-aligned chord + lyric pairs where BOTH the chord row
 * and the lyric row share the exact same monospace font, size, and tracking so every chord
 * sits pixel-for-pixel above its exact target word/syllable.
 */
function AlignedChordSlideContent({
  slide,
  showChords,
  chordShift,
  preferFlats,
  baseFontRem,
  chordColorClass,
  lyricColorClass,
  compact = false,
}: {
  slide: SongSlide;
  showChords: boolean;
  chordShift: number;
  preferFlats: boolean;
  baseFontRem: number;
  chordColorClass: string;
  lyricColorClass: string;
  compact?: boolean;
}) {
  const transposeLine = (raw: string) => {
    if (!raw.trim()) return '';
    if (chordShift === 0 && !preferFlats) return raw;
    return transposeChordLine(raw, chordShift, preferFlats);
  };

  // Column-aligned Cifra Club pairs (exact monospace grid)
  const alignedPairs: AlignedChordLine[] | null =
    showChords && slide.chordLines && slide.chordLines.length > 0 ? slide.chordLines : null;

  if (alignedPairs) {
    // Auto-scale slightly on long lines (>38 chars) or 3-4 line slides so lines fit cleanly without horizontal clipping
    const longestLen = alignedPairs.reduce(
      (max, pair) => Math.max(max, pair.lyric.length, pair.chords.length),
      0
    );
    const lineCountFactor =
      alignedPairs.length >= 4 ? 0.78 : alignedPairs.length === 3 ? 0.86 : alignedPairs.length === 2 ? 0.94 : 1;
    const lengthFactor = longestLen > 52 ? 0.76 : longestLen > 42 ? 0.85 : longestLen > 34 ? 0.92 : 1;
    const effectiveRem = Math.max(0.85, baseFontRem * lineCountFactor * lengthFactor);

    return (
      <div className={`overflow-x-auto ${compact ? 'space-y-1.5' : 'space-y-3'}`}>
        {alignedPairs.map((pair, idx) => {
          const transposed = transposeLine(pair.chords);
          const lyricLine = cleanAlignedLyric(pair.lyric);
          return (
            <div key={idx} className="min-w-max">
              {transposed.trim() ? (
                <pre
                  className={`m-0 whitespace-pre font-mono font-extrabold leading-[1.1] tracking-normal [font-variant-ligatures:none] ${chordColorClass}`}
                  style={{ fontSize: `${effectiveRem.toFixed(2)}rem` }}
                >
                  {transposed}
                </pre>
              ) : null}
              <pre
                className={`m-0 whitespace-pre font-mono font-bold leading-[1.22] tracking-normal [font-variant-ligatures:none] ${lyricColorClass}`}
                style={{ fontSize: `${effectiveRem.toFixed(2)}rem` }}
              >
                {lyricLine}
              </pre>
            </div>
          );
        })}
      </div>
    );
  }

  // Legacy flat chords fallback (for songs created before column-aligned import)
  const legacyChords = showChords && slide.chords?.trim() ? transposeLine(slide.chords) : '';
  return (
    <div>
      {legacyChords && (
        <pre
          className={`mb-1.5 overflow-x-auto whitespace-pre-wrap font-mono font-extrabold leading-tight tracking-wide ${chordColorClass}`}
          style={{ fontSize: `${(baseFontRem * 0.92).toFixed(2)}rem` }}
        >
          {legacyChords}
        </pre>
      )}
      <div
        className={`whitespace-pre-line font-bold leading-[1.18] tracking-tight ${lyricColorClass}`}
        style={{ fontSize: `${(baseFontRem * (compact ? 1.05 : 1.25)).toFixed(2)}rem` }}
      >
        {slide.text.includes('\n') ? cleanAlignedLyric(slide.text) : cleanSlideText(slide.text)}
      </div>
    </div>
  );
}

export function MusiciansStageView({
  liveState,
  payload,
  now,
  connected,
  isFullscreen,
  onToggleFullscreen,
  onSwitchProfile,
  onExit,
  onGlobalTranspose,
}: MusiciansStageViewProps) {
  const [prefs, setPrefs] = useState<MusiciansLocalPrefs>(() => loadMusiciansPrefs());
  const [bpmBeat, setBpmBeat] = useState(false);
  const [optimisticTranspose, setOptimisticTranspose] = useState<{
    songId: string;
    semitones: number;
    preferFlats: boolean;
    at: number;
  } | null>(null);
  const activeSlideRef = useRef<HTMLDivElement | null>(null);

  const updatePrefs = (updater: (prev: MusiciansLocalPrefs) => MusiciansLocalPrefs) => {
    setPrefs((prev) => {
      const next = updater(prev);
      saveMusiciansPrefs(next);
      return next;
    });
  };

  const palette = STAGE_THEME_PALETTES[prefs.theme] ?? STAGE_THEME_PALETTES.obsidian;
  const scale = Math.max(0.75, Math.min(1.45, 1 + prefs.fontOffset));

  const songContent = liveState.content.kind === 'song' ? liveState.content : null;
  const isSong = songContent !== null;
  const songId = songContent?.songId ?? '';
  const bpm = songContent?.bpm;

  // Clear optimistic override once the synced server state catches up (or on song switch)
  useEffect(() => {
    if (!optimisticTranspose) return;
    if (optimisticTranspose.songId !== songId) {
      setOptimisticTranspose(null);
      return;
    }
    const syncedSteps = songContent?.transposeSemitones ?? 0;
    const syncedFlats = Boolean(
      songContent?.preferFlats ?? (songContent?.originalKey ?? songContent?.musicalKey)?.includes('b')
    );
    if (
      syncedSteps === optimisticTranspose.semitones &&
      syncedFlats === optimisticTranspose.preferFlats
    ) {
      setOptimisticTranspose(null);
    }
  }, [
    optimisticTranspose,
    songId,
    songContent?.transposeSemitones,
    songContent?.preferFlats,
    songContent?.originalKey,
    songContent?.musicalKey,
  ]);

  // Lightweight BPM visual beat pulse
  useEffect(() => {
    if (!prefs.showBpmPulse || !bpm || bpm < 30 || bpm > 240) {
      setBpmBeat(false);
      return;
    }
    const intervalMs = Math.round(60000 / bpm);
    let beatTimeout: number | null = null;
    const timer = window.setInterval(() => {
      setBpmBeat(true);
      if (beatTimeout) window.clearTimeout(beatTimeout);
      beatTimeout = window.setTimeout(() => setBpmBeat(false), Math.min(160, Math.round(intervalMs * 0.28)));
    }, intervalMs);

    return () => {
      window.clearInterval(timer);
      if (beatTimeout) window.clearTimeout(beatTimeout);
    };
  }, [bpm, prefs.showBpmPulse]);

  // All slides for current song (full song mode + prev/next calculation)
  const allSlides: SongSlide[] = useMemo(() => {
    if (!songContent) return [];
    if (payload?.songSlides && payload.songSlides.length > 0) return payload.songSlides;
    if (songContent.allSlides && songContent.allSlides.length > 0) return songContent.allSlides;
    return [songContent.slide];
  }, [payload?.songSlides, songContent]);

  const currentIndex = songContent?.slideIndex ?? 0;

  const mergeSyncedSlide = (primary: SongSlide | null | undefined, fallback: SongSlide | null): SongSlide | null => {
    if (!primary) return fallback;
    if (primary.chordLines && primary.chordLines.length > 0) return primary;
    if (fallback?.chordLines && fallback.chordLines.length > 0) {
      return { ...primary, chordLines: fallback.chordLines, chords: primary.chords ?? fallback.chords };
    }
    if (primary.chords?.trim()) return primary;
    if (fallback?.chords?.trim()) return { ...primary, chords: fallback.chords };
    return primary;
  };

  const currentSlide: SongSlide | null = useMemo(() => {
    if (!songContent) return null;
    return mergeSyncedSlide(songContent.slide, allSlides[currentIndex] ?? null);
  }, [allSlides, currentIndex, songContent]);

  const prevSlide: SongSlide | null = useMemo(() => {
    if (!songContent) return null;
    const fromAll = currentIndex > 0 ? allSlides[currentIndex - 1] ?? null : null;
    return mergeSyncedSlide(songContent.prevSlide, fromAll);
  }, [allSlides, currentIndex, songContent]);

  const nextSlide: SongSlide | null = useMemo(() => {
    if (!songContent) return null;
    const fromAll = allSlides[currentIndex + 1] ?? null;
    return mergeSyncedSlide(songContent.nextSlide, fromAll);
  }, [allSlides, currentIndex, songContent]);

  const songHasAnyChords = useMemo(
    () => Boolean(slideHasChords(currentSlide) || allSlides.some((s) => slideHasChords(s))),
    [allSlides, currentSlide]
  );

  // Auto-scroll active slide into view in Full Song mode
  useEffect(() => {
    if (prefs.viewMode === 'full' && activeSlideRef.current) {
      activeSlideRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [prefs.viewMode, currentIndex, songId]);

  // Global musician-driven transposition (synced across ALL musicians & saved to Lumina song)
  const useOptimistic =
    optimisticTranspose &&
    optimisticTranspose.songId === songId &&
    Date.now() - optimisticTranspose.at < 4000;

  const syncedTransposeSteps = songContent?.transposeSemitones ?? 0;
  const syncedPreferFlats = Boolean(
    songContent?.preferFlats ?? (songContent?.originalKey ?? songContent?.musicalKey)?.includes('b')
  );

  const transposeSteps = useOptimistic ? optimisticTranspose.semitones : syncedTransposeSteps;
  const preferFlats = useOptimistic ? optimisticTranspose.preferFlats : syncedPreferFlats;

  // Capo remains a personal guitarist fret preference on this device only
  const capoFret = songId ? (prefs.capoBySong[songId] ?? 0) : 0;
  const effectiveChordShift = transposeSteps - capoFret;

  const originalKey = (songContent?.originalKey ?? songContent?.musicalKey ?? '').trim();
  const concertKey = originalKey
    ? transposeMusicalKey(originalKey, transposeSteps, preferFlats)
    : '';
  const shapeKey =
    originalKey && capoFret > 0
      ? transposeMusicalKey(originalKey, effectiveChordShift, preferFlats)
      : '';

  const applyGlobalTranspose = (nextSteps: number, nextFlats: boolean) => {
    if (!songId) return;
    const clamped = Math.max(-11, Math.min(11, Math.round(nextSteps)));
    setOptimisticTranspose({
      songId,
      semitones: clamped,
      preferFlats: nextFlats,
      at: Date.now(),
    });
    onGlobalTranspose(songId, clamped, nextFlats);
  };

  const adjustTranspose = (delta: number) => {
    const nextSteps = delta === 0 ? 0 : Math.max(-11, Math.min(11, transposeSteps + delta));
    applyGlobalTranspose(nextSteps, preferFlats);
  };

  const toggleEnharmonic = () => {
    applyGlobalTranspose(transposeSteps, !preferFlats);
  };

  const cycleCapo = () => {
    if (!songId) return;
    updatePrefs((prev) => {
      const current = prev.capoBySong[songId] ?? 0;
      const next = (current + 1) % 8; // 0..7
      return {
        ...prev,
        capoBySong: {
          ...prev.capoBySong,
          [songId]: next,
        },
      };
    });
  };

  const showAlert = isAlertForProfile(liveState.stageAlert, 'musicians');
  const nextSongInOrder = useMemo(() => {
    const order = payload?.serviceOrder;
    if (!order || order.items.length === 0) return null;
    const activeIdx = order.activeItemId
      ? order.items.findIndex((i) => i.id === order.activeItemId)
      : -1;
    const searchFrom = activeIdx >= 0 ? activeIdx + 1 : 0;
    return order.items.slice(searchFrom).find((i) => i.type === 'song') ?? null;
  }, [payload?.serviceOrder]);

  const progressPct =
    songContent && songContent.totalSlides > 0
      ? Math.min(100, Math.round(((songContent.slideIndex + 1) / songContent.totalSlides) * 100))
      : null;

  const remainingCountdown =
    liveState.countdown.running && liveState.countdown.targetTimestamp
      ? Math.max(0, Math.ceil((liveState.countdown.targetTimestamp - now.getTime()) / 1000))
      : liveState.countdown.remainingSeconds;

  return (
    <div
      className={`flex h-[100dvh] w-full flex-col overflow-hidden select-none transition-colors ${palette.root}`}
    >
      {/* Compact Touch-Friendly Musicians Control Header */}
      <header className={`shrink-0 border-b px-3 py-2.5 sm:px-5 ${palette.border} ${palette.surface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left: Profile identity & Connection */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onSwitchProfile}
              title="Trocar perfil desta tela"
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${palette.button}`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>Músicos</span>
            </button>

            <div className="hidden items-center gap-1.5 text-xs sm:flex">
              {connected ? (
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 text-amber-400" />
              )}
              <span className={`font-mono text-xs font-semibold tabular-nums ${palette.label}`}>
                {formatClockShort(now)}
              </span>
            </div>
          </div>

          {/* Center / Right: Band Global Transposition + Personal View Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Local Chords ON/OFF */}
            <button
              type="button"
              onClick={() => updatePrefs((p) => ({ ...p, showChords: !p.showChords }))}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-bold transition-colors ${
                prefs.showChords
                  ? palette.buttonActive
                  : 'border-amber-500/60 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
              }`}
            >
              <Music2 className="h-3.5 w-3.5" />
              <span>{prefs.showChords ? 'Cifra ON' : 'Cifra OFF'}</span>
            </button>

            {/* GLOBAL Band Transposition Controls (Synced to ALL musicians & Lumina song) */}
            {prefs.showChords && isSong && (
              <div
                className={`flex h-10 items-center overflow-hidden rounded-lg border ${palette.border} ${palette.surfaceMuted}`}
                title="Transposição sincronizada para toda a banda"
              >
                <button
                  type="button"
                  onClick={() => adjustTranspose(-1)}
                  title="Descer ½ tom para toda a banda"
                  className={`flex h-full items-center justify-center px-3 font-mono text-sm font-bold transition-colors hover:bg-blue-500/15 ${palette.primaryText}`}
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => adjustTranspose(0)}
                  title="Clique para voltar ao tom original para toda a banda"
                  className={`flex h-full items-center gap-1 border-x px-2.5 font-mono text-xs font-bold tabular-nums whitespace-nowrap ${palette.border} ${palette.chordText}`}
                >
                  <span>{concertKey || 'Tom'}</span>
                  {transposeSteps !== 0 && (
                    <span className="text-[11px] opacity-85">
                      ({transposeSteps > 0 ? `+${transposeSteps}` : transposeSteps})
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => adjustTranspose(1)}
                  title="Subir ½ tom para toda a banda"
                  className={`flex h-full items-center justify-center px-3 font-mono text-sm font-bold transition-colors hover:bg-blue-500/15 ${palette.primaryText}`}
                >
                  +
                </button>
                {transposeSteps !== 0 && (
                  <button
                    type="button"
                    onClick={() => adjustTranspose(0)}
                    title="Resetar tom original para toda a banda"
                    className={`flex h-full items-center justify-center border-l px-2.5 ${palette.border} ${palette.label} hover:text-blue-400`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Global #/b Enharmonic & Local Guitar Capo */}
            {prefs.showChords && isSong && (
              <>
                <button
                  type="button"
                  onClick={toggleEnharmonic}
                  title="Alternar sustenidos (#) e bemóis (b) para toda a banda"
                  className={`inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border px-2.5 font-mono text-xs font-bold transition-colors ${palette.button}`}
                >
                  {preferFlats ? 'b' : '#'}
                </button>
                <button
                  type="button"
                  onClick={cycleCapo}
                  title="Capotraste pessoal (apenas neste aparelho)"
                  className={`inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-lg border px-2.5 font-mono text-xs font-bold tabular-nums transition-colors ${
                    capoFret > 0 ? palette.buttonActive : palette.button
                  }`}
                >
                  {capoFret > 0 ? `Capo ${capoFret}` : 'Capo 0'}
                </button>
              </>
            )}

            {/* 3 Slides vs Full Song Mode */}
            <div
              className={`flex h-10 items-center overflow-hidden rounded-lg border ${palette.border} ${palette.surfaceMuted}`}
            >
              <button
                type="button"
                onClick={() => updatePrefs((p) => ({ ...p, viewMode: 'triple' }))}
                className={`inline-flex h-full items-center gap-1 whitespace-nowrap px-2.5 text-xs font-semibold transition-colors ${
                  prefs.viewMode === 'triple' ? palette.buttonActive : palette.label
                }`}
              >
                <Rows3 className="h-3.5 w-3.5" />
                <span>3 Slides</span>
              </button>
              <button
                type="button"
                onClick={() => updatePrefs((p) => ({ ...p, viewMode: 'full' }))}
                className={`inline-flex h-full items-center gap-1 whitespace-nowrap border-l px-2.5 text-xs font-semibold transition-colors ${palette.border} ${
                  prefs.viewMode === 'full' ? palette.buttonActive : palette.label
                }`}
              >
                <ListMusic className="h-3.5 w-3.5" />
                <span>Completa</span>
              </button>
            </div>

            {/* Local Font Size */}
            <div
              className={`flex h-10 items-center overflow-hidden rounded-lg border ${palette.border} ${palette.surfaceMuted}`}
            >
              <button
                type="button"
                onClick={() =>
                  updatePrefs((p) => ({
                    ...p,
                    fontOffset: Math.max(-0.25, Number((p.fontOffset - 0.1).toFixed(2))),
                  }))
                }
                className={`flex h-full items-center px-2.5 font-mono text-xs font-bold ${palette.secondaryText}`}
              >
                A-
              </button>
              <button
                type="button"
                onClick={() =>
                  updatePrefs((p) => ({
                    ...p,
                    fontOffset: Math.min(0.45, Number((p.fontOffset + 0.1).toFixed(2))),
                  }))
                }
                className={`flex h-full items-center border-l px-2.5 font-mono text-xs font-bold ${palette.border} ${palette.secondaryText}`}
              >
                A+
              </button>
            </div>

            {/* Local Theme Cycler */}
            <button
              type="button"
              onClick={() => updatePrefs((p) => ({ ...p, theme: nextStageTheme(p.theme) }))}
              title={`Tema: ${STAGE_THEME_LABELS[prefs.theme]}`}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition-colors ${palette.button}`}
            >
              <Palette className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">{STAGE_THEME_LABELS[prefs.theme]}</span>
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors ${palette.button}`}
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>

            {window.luminaDesktop?.isDesktop && (
              <button
                type="button"
                onClick={onExit}
                title="Fechar janela de palco"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-rose-500/45 bg-rose-950/80 text-rose-200 hover:bg-rose-900"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Song Metadata Strip */}
        {songContent && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-xs sm:text-sm border-inherit">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className={`truncate font-bold ${palette.primaryText}`}>
                {songContent.songTitle}
              </span>
              {songContent.artist && (
                <>
                  <span className={palette.label}>·</span>
                  <span className={`truncate ${palette.label}`}>{songContent.artist}</span>
                </>
              )}
              {songContent.slide.section && (
                <>
                  <span className={palette.label}>·</span>
                  <span className={`font-mono font-bold uppercase tracking-wider ${palette.accent}`}>
                    {songContent.slide.section}
                    {nextSlide?.section && nextSlide.section !== songContent.slide.section
                      ? ` → ${nextSlide.section}`
                      : ''}
                  </span>
                </>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs font-bold tabular-nums">
              {prefs.showChords && concertKey && (
                <span className={palette.chordText}>
                  Tom da Banda: {concertKey}
                  {transposeSteps !== 0 && originalKey ? ` (Orig ${originalKey})` : ''}
                  {shapeKey ? ` · Capo ${capoFret} → ${shapeKey}` : ''}
                </span>
              )}
              {bpm && (
                <button
                  type="button"
                  onClick={() => updatePrefs((p) => ({ ...p, showBpmPulse: !p.showBpmPulse }))}
                  className={`inline-flex items-center gap-1.5 ${palette.secondaryText}`}
                  title="Ligar/desligar pulso visual do BPM"
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full transition-transform duration-100 ${
                      prefs.showBpmPulse
                        ? bpmBeat
                          ? 'scale-125 bg-amber-400'
                          : 'scale-100 bg-amber-500/35'
                        : 'bg-slate-600'
                    }`}
                  />
                  <span>{bpm} BPM</span>
                </button>
              )}
              {prefs.showChords && !songHasAnyChords && (
                <span className="text-[11px] font-sans font-medium text-amber-400">
                  Cifra indisponível para esta música
                </span>
              )}
              <span className={palette.label}>
                Slide {songContent.slideIndex + 1}/{songContent.totalSlides}
              </span>
            </div>
          </div>
        )}
      </header>

      {/* Progress Hairline */}
      {progressPct !== null && (
        <div className="h-[3px] w-full shrink-0 bg-blue-500/15">
          <div
            className="h-full bg-blue-500 transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {/* Targeted Stage Alert for Musicians */}
      {showAlert && liveState.stageAlert && (
        <div
          className={`mx-3 mt-3 flex shrink-0 items-center gap-3 rounded-xl border px-4 py-3 sm:mx-5 ${palette.alertBanner}`}
        >
          <AlertTriangle className={`h-6 w-6 shrink-0 ${palette.alertTitle}`} />
          <div className="min-w-0 flex-1">
            <div className={`text-[11px] font-bold uppercase tracking-[0.18em] ${palette.alertTitle}`}>
              {liveState.stageAlert.target === 'musicians'
                ? 'Recado da Mídia para os Músicos'
                : 'Recado da Mídia para o Palco'}
            </div>
            <div className={`mt-0.5 text-lg font-bold sm:text-2xl ${palette.alertText}`}>
              {liveState.stageAlert.message}
            </div>
          </div>
        </div>
      )}

      {/* Main Musicians Canvas */}
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden p-3 sm:p-5">
        {songContent ? (
          prefs.viewMode === 'triple' ? (
            /* 3-SLIDE SIMULTANEOUS VIEW: PREVIOUS + CURRENT (ALIGNED) + NEXT (ALIGNED) */
            <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,0.65fr)_minmax(0,1.7fr)_minmax(0,1.35fr)] gap-3">
              {/* PREVIOUS SLIDE */}
              <section
                className={`flex min-h-0 flex-col justify-center overflow-hidden rounded-xl border px-4 py-2.5 opacity-65 sm:px-6 ${palette.border} ${palette.surfaceMuted}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[11px] font-bold uppercase tracking-[0.18em] ${palette.label}`}>
                    Anterior
                    {prevSlide?.section ? ` · ${prevSlide.section}` : ''}
                  </span>
                  {prevSlide && (
                    <span className={`font-mono text-[11px] tabular-nums ${palette.label}`}>
                      {currentIndex}/{songContent.totalSlides}
                    </span>
                  )}
                </div>
                {prevSlide ? (
                  <div className="mt-1 overflow-hidden">
                    <AlignedChordSlideContent
                      slide={prevSlide}
                      showChords={prefs.showChords}
                      chordShift={effectiveChordShift}
                      preferFlats={preferFlats}
                      baseFontRem={1.05 * scale}
                      chordColorClass={palette.chordNextText}
                      lyricColorClass={palette.secondaryText}
                      compact
                    />
                  </div>
                ) : (
                  <div className={`mt-1 text-sm ${palette.label}`}>Início da música</div>
                )}
              </section>

              {/* CURRENT SLIDE (DOMINANT ANCHOR — CIFRA CLUB ALIGNED) */}
              <section
                className={`flex min-h-0 flex-col justify-center overflow-y-auto rounded-xl border-2 px-5 py-4 sm:px-7 ${palette.borderActive} ${palette.surfaceActive}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`text-xs font-bold uppercase tracking-[0.2em] ${palette.accent}`}>
                    Agora no Telão
                    {songContent.slide.section ? ` · ${songContent.slide.section}` : ''}
                  </span>
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    {liveState.blackout && <span className="text-rose-400">Telão em Blackout</span>}
                    {!liveState.blackout && liveState.clearText && (
                      <span className="text-amber-400">Letra oculta no telão</span>
                    )}
                    {!liveState.blackout && liveState.logoMode && (
                      <span className="text-sky-400">Tela de espera ativa</span>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex flex-1 flex-col justify-center">
                  {currentSlide && (
                    <AlignedChordSlideContent
                      slide={currentSlide}
                      showChords={prefs.showChords}
                      chordShift={effectiveChordShift}
                      preferFlats={preferFlats}
                      baseFontRem={1.95 * scale}
                      chordColorClass={palette.chordText}
                      lyricColorClass={palette.primaryText}
                    />
                  )}
                </div>
              </section>

              {/* NEXT SLIDE (ALWAYS READY — CIFRA CLUB ALIGNED OVER UPCOMING LYRICS) */}
              <section
                className={`flex min-h-0 flex-col justify-center overflow-y-auto rounded-xl border px-5 py-3.5 sm:px-7 ${palette.border} ${palette.surface}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-bold uppercase tracking-[0.2em] ${palette.nextHeader}`}>
                    Próximo Slide
                    {nextSlide?.section ? ` · ${nextSlide.section}` : ''}
                  </span>
                  {nextSlide && (
                    <span className={`font-mono text-xs tabular-nums ${palette.label}`}>
                      {currentIndex + 2}/{songContent.totalSlides}
                    </span>
                  )}
                </div>

                {nextSlide ? (
                  <div className="mt-2 flex flex-1 flex-col justify-center">
                    <AlignedChordSlideContent
                      slide={nextSlide}
                      showChords={prefs.showChords}
                      chordShift={effectiveChordShift}
                      preferFlats={preferFlats}
                      baseFontRem={1.5 * scale}
                      chordColorClass={palette.chordNextText}
                      lyricColorClass={palette.nextText}
                      compact
                    />
                  </div>
                ) : (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <span className={`text-lg font-semibold ${palette.label}`}>
                      Fim desta música
                    </span>
                    {nextSongInOrder && (
                      <span className={`text-sm font-semibold ${palette.accent}`}>
                        Próximo louvor na ordem: {nextSongInOrder.label}
                      </span>
                    )}
                  </div>
                )}
              </section>
            </div>
          ) : (
            /* FULL SONG CONTINUOUS ALIGNED CHORD SHEET VIEW */
            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {allSlides.map((slide, idx) => {
                const isActive = idx === currentIndex;
                const isPast = idx < currentIndex;
                const prevSection = idx > 0 ? allSlides[idx - 1]?.section : undefined;
                const showSectionHeader = Boolean(slide.section && slide.section !== prevSection);

                return (
                  <div key={slide.id || idx} ref={isActive ? activeSlideRef : undefined}>
                    {showSectionHeader && (
                      <div
                        className={`mb-1.5 mt-3 text-xs font-bold uppercase tracking-[0.2em] ${palette.accent}`}
                      >
                        {slide.section}
                      </div>
                    )}
                    <div
                      className={`rounded-xl border px-4 py-3 transition-colors sm:px-6 sm:py-4 ${
                        isActive
                          ? `${palette.borderActive} ${palette.surfaceActive} border-2`
                          : `${palette.border} ${palette.surface} ${isPast ? 'opacity-55' : 'opacity-95'}`
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-[11px] font-bold uppercase tracking-wider ${
                            isActive ? palette.accent : palette.label
                          }`}
                        >
                          {isActive ? 'Agora' : idx === currentIndex + 1 ? 'Próximo' : `Slide ${idx + 1}`}
                        </span>
                        <span className={`font-mono text-[11px] tabular-nums ${palette.label}`}>
                          {idx + 1}/{allSlides.length}
                        </span>
                      </div>
                      <AlignedChordSlideContent
                        slide={slide}
                        showChords={prefs.showChords}
                        chordShift={effectiveChordShift}
                        preferFlats={preferFlats}
                        baseFontRem={(isActive ? 1.45 : 1.25) * scale}
                        chordColorClass={isActive ? palette.chordText : palette.chordNextText}
                        lyricColorClass={isActive ? palette.primaryText : palette.secondaryText}
                        compact
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          /* NON-SONG LIVE CONTENT FALLBACK FOR MUSICIANS */
          <div
            className={`flex min-h-0 flex-1 flex-col items-center justify-center rounded-xl border p-6 text-center ${palette.border} ${palette.surface}`}
          >
            {liveState.countdown.active ? (
              <>
                <div className="text-xs font-bold uppercase tracking-[0.22em] text-amber-400">
                  Contagem Regressiva no Telão
                </div>
                <div className="mt-3 font-mono text-6xl font-bold text-amber-300 tabular-nums sm:text-7xl">
                  {formatCountdown(remainingCountdown)}
                </div>
                <p className={`mt-3 text-base ${palette.label}`}>{liveState.countdown.headline}</p>
              </>
            ) : liveState.content.kind === 'bible' ? (
              <div className="max-w-4xl">
                <div className={`text-xs font-bold uppercase tracking-[0.2em] ${palette.accent}`}>
                  Leitura Bíblica · {liveState.content.bookName} {liveState.content.chapter}:
                  {liveState.content.startVerse}
                  {liveState.content.endVerse > liveState.content.startVerse
                    ? `–${liveState.content.endVerse}`
                    : ''}{' '}
                  ({liveState.content.translation})
                </div>
                <p
                  className={`mt-4 font-semibold leading-snug ${palette.primaryText}`}
                  style={{ fontSize: `${(1.8 * scale).toFixed(2)}rem` }}
                >
                  {liveState.content.text}
                </p>
              </div>
            ) : (
              <div className="max-w-xl">
                <Music2 className={`mx-auto h-10 w-10 ${palette.label}`} />
                <h2 className={`mt-3 text-xl font-bold ${palette.primaryText}`}>
                  Nenhuma música projetada no momento
                </h2>
                <p className={`mt-1.5 text-sm ${palette.label}`}>
                  Assim que o operador iniciar um louvor, as cifras alinhadas e os slides anterior, atual e
                  próximo aparecerão automaticamente aqui.
                </p>
              </div>
            )}

            {nextSongInOrder && (
              <div
                className={`mt-6 rounded-lg border px-4 py-2.5 text-sm ${palette.border} ${palette.surfaceMuted}`}
              >
                <span className={palette.label}>Próximo louvor na ordem do culto: </span>
                <span className={`font-bold ${palette.primaryText}`}>{nextSongInOrder.label}</span>
                {nextSongInOrder.subtitle && (
                  <span className={palette.label}> · {nextSongInOrder.subtitle}</span>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
