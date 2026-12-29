import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Columns,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Music2,
  Palette,
  RotateCcw,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  extractTokensAndMarkup,
  parseChordSheetToBlocks,
  transposeChordLine,
  transposeMusicalKey,
  type ChordSheetBlock,
} from '../../lib/typographyEngine';
import {
  STAGE_THEME_LABELS,
  STAGE_THEME_PALETTES,
  formatStageCountdown as formatCountdown,
  isAlertForProfile,
  loadMusiciansPrefs,
  nextStageTheme,
  saveMusiciansPrefs,
  type MusiciansLayoutPreference,
  type MusiciansLocalPrefs,
} from '../../lib/stagePrefs';
import type {
  LiveOutputState,
  MusiciansLayoutMode,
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
  onToggleAutoListen?: () => void;
}

function cleanSlidePreviewLine(raw: string): string {
  return extractTokensAndMarkup(raw).tokens.join(' ');
}

function formatClockShort(date: Date): string {
  return date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildFallbackBlocksFromSlides(slides: SongSlide[]): ChordSheetBlock[] {
  if (slides.length === 0) return [];
  const blocks: ChordSheetBlock[] = [];
  let currentSection: string | undefined;
  let currentLines: ChordSheetBlock['lines'] = [];
  let counter = 0;

  const flush = () => {
    if (currentLines.length > 0) {
      counter++;
      blocks.push({
        id: `fb-${counter}`,
        section: currentSection,
        lines: currentLines,
      });
      currentLines = [];
    }
  };

  for (const slide of slides) {
    const sec = slide.section?.trim() || undefined;
    if (sec && sec !== currentSection && currentLines.length > 0) {
      flush();
    }
    if (sec) {
      currentSection = sec;
    }

    if (slide.chordLines && slide.chordLines.length > 0) {
      for (const pair of slide.chordLines) {
        if (pair.chords && pair.chords.trim()) {
          currentLines.push({ kind: 'pair', chords: pair.chords, lyric: pair.lyric });
        } else if (pair.lyric && pair.lyric.trim()) {
          currentLines.push({ kind: 'lyric', lyric: pair.lyric });
        }
      }
      continue;
    }

    if (slide.chords && slide.chords.trim()) {
      currentLines.push({ kind: 'chords', chords: slide.chords });
    }

    const rawLines = slide.text
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => extractTokensAndMarkup(line).tokens.join(' '))
      .filter(Boolean);
    for (const line of rawLines) {
      currentLines.push({ kind: 'lyric', lyric: line });
    }
  }
  flush();
  return blocks;
}

function estimateVisualLines(blocks: ChordSheetBlock[], showChords: boolean): number {
  let count = 0;
  for (const block of blocks) {
    if (block.section) count += 1.4;
    for (const line of block.lines) {
      if (line.kind === 'pair') {
        count += showChords ? 2.1 : 1.05;
      } else if (line.kind === 'chords') {
        if (showChords) count += 1.15;
      } else {
        count += 1.05;
      }
    }
    count += 1.0; // spacing between stanza blocks
  }
  return count;
}

const LAYOUT_OPTIONS: Array<{ id: MusiciansLayoutPreference; label: string }> = [
  { id: 'global', label: 'Auto/Op' },
  { id: '1col', label: '1 Col' },
  { id: '2col', label: '2 Col' },
  { id: '3col', label: '3 Col' },
];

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
  onToggleAutoListen,
}: MusiciansStageViewProps) {
  const [prefs, setPrefs] = useState<MusiciansLocalPrefs>(() => loadMusiciansPrefs());
  const [bpmBeat, setBpmBeat] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  useEffect(() => {
    const onResize = () =>
      setViewportWidth((prev) => (prev === window.innerWidth ? prev : window.innerWidth));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const updatePrefs = (updater: (prev: MusiciansLocalPrefs) => MusiciansLocalPrefs) => {
    setPrefs((prev) => {
      const next = updater(prev);
      saveMusiciansPrefs(next);
      return next;
    });
  };

  const palette = STAGE_THEME_PALETTES[prefs.theme] ?? STAGE_THEME_PALETTES.obsidian;

  // Dual scale: Operator baseline * (or +) Local musician adjustment
  const operatorScale = liveState.stageSettings?.musiciansFontScale ?? 1.0;
  const combinedScale = Math.max(0.55, Math.min(1.9, Number((operatorScale + prefs.fontOffset).toFixed(2))));

  const songContent = liveState.content.kind === 'song' ? liveState.content : null;
  const songId = songContent?.songId ?? '';
  const bpm = songContent?.bpm;

  // Lightweight BPM visual beat pulse
  useEffect(() => {
    if (!prefs.showBpmPulse || !bpm || bpm < 30 || bpm > 240) {
      setBpmBeat(false);
      return;
    }
    const intervalMs = Math.round(60000 / bpm);
    let beatTimeout: number | null = null;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setBpmBeat(true);
      if (beatTimeout) window.clearTimeout(beatTimeout);
      beatTimeout = window.setTimeout(
        () => setBpmBeat(false),
        Math.min(160, Math.round(intervalMs * 0.28))
      );
    }, intervalMs);

    return () => {
      window.clearInterval(timer);
      if (beatTimeout) window.clearTimeout(beatTimeout);
    };
  }, [bpm, prefs.showBpmPulse]);

  const allSlides: SongSlide[] = useMemo(() => {
    if (!songContent) return [];
    if (payload?.songSlides && payload.songSlides.length > 0) return payload.songSlides;
    if (songContent.allSlides && songContent.allSlides.length > 0) return songContent.allSlides;
    return [songContent.slide];
  }, [payload?.songSlides, songContent]);

  const rawChordSheet = payload?.songChordSheet || songContent?.chordSheet || '';

  const parsedBlocks: ChordSheetBlock[] = useMemo(() => {
    if (!songContent) return [];
    if (rawChordSheet.trim()) {
      const fromSheet = parseChordSheetToBlocks(rawChordSheet);
      if (fromSheet.length > 0) return fromSheet;
    }
    return buildFallbackBlocksFromSlides(allSlides);
  }, [allSlides, rawChordSheet, songContent]);

  const hasChordData = useMemo(
    () =>
      parsedBlocks.some((blk) =>
        blk.lines.some((line) => line.kind === 'pair' || line.kind === 'chords')
      ),
    [parsedBlocks]
  );

  // When Cifra OFF, keep only vocal lyric lines (hide chord-only blocks cleanly)
  const visibleBlocks: ChordSheetBlock[] = useMemo(() => {
    if (prefs.showChords || !hasChordData) return parsedBlocks;
    const lyricOnly: ChordSheetBlock[] = [];
    for (const blk of parsedBlocks) {
      const lines = blk.lines
        .filter((l) => l.kind === 'pair' || l.kind === 'lyric')
        .map((l) => ({ kind: 'lyric' as const, lyric: (l.lyric ?? '').trim() }))
        .filter((l) => Boolean(l.lyric));
      if (lines.length > 0) {
        lyricOnly.push({ ...blk, lines });
      }
    }
    return lyricOnly.length > 0 ? lyricOnly : buildFallbackBlocksFromSlides(allSlides);
  }, [allSlides, hasChordData, parsedBlocks, prefs.showChords]);

  // Band global transposition + personal device capo
  const bandTranspose = songContent?.transposeSemitones ?? 0;
  const baseOriginalKey =
    payload?.songOriginalKey ?? songContent?.originalKey ?? songContent?.musicalKey ?? '';
  const bandPreferFlats =
    songContent?.preferFlats ??
    Boolean(baseOriginalKey.includes('b') || baseOriginalKey.includes('♭'));
  const bandDisplayKey = baseOriginalKey
    ? transposeMusicalKey(baseOriginalKey, bandTranspose, bandPreferFlats)
    : songContent?.musicalKey ?? '';

  const localCapo = songId ? prefs.capoBySong[songId] ?? 0 : 0;
  const effectiveChordShift = bandTranspose - localCapo;
  const capoShapesKey = baseOriginalKey
    ? transposeMusicalKey(baseOriginalKey, effectiveChordShift, bandPreferFlats)
    : '';

  // Columns resolution: local override -> operator setting -> smart viewport/length auto
  const operatorLayout: MusiciansLayoutMode = liveState.stageSettings?.musiciansLayout ?? 'auto';
  const effectiveLayoutMode: MusiciansLayoutMode =
    prefs.layoutOverride === 'global' ? operatorLayout : prefs.layoutOverride;

  const estimatedLines = useMemo(
    () => estimateVisualLines(visibleBlocks, prefs.showChords && hasChordData),
    [hasChordData, prefs.showChords, visibleBlocks]
  );

  const resolvedColumns = useMemo(() => {
    if (effectiveLayoutMode === '1col') return 1;
    if (effectiveLayoutMode === '2col') return viewportWidth < 640 ? 1 : 2;
    if (effectiveLayoutMode === '3col') {
      if (viewportWidth < 640) return 1;
      if (viewportWidth < 980) return 2;
      return 3;
    }
    // 'auto'
    if (viewportWidth < 720) return 1;
    if (viewportWidth < 1120) return estimatedLines > 16 ? 2 : 1;
    if (estimatedLines > 44) return 3;
    if (estimatedLines > 16) return 2;
    return 1;
  }, [effectiveLayoutMode, estimatedLines, viewportWidth]);

  // Subtle auto-fit scale compensation on dense 3-col sheets when user scale is near 100%
  const autoDensityFactor =
    effectiveLayoutMode === 'auto' && estimatedLines > 78
      ? 0.88
      : effectiveLayoutMode === 'auto' && estimatedLines > 54
        ? 0.94
        : 1.0;

  const baseSheetFontRem =
    (resolvedColumns === 3 ? 0.92 : resolvedColumns === 2 ? 1.02 : 1.15) *
    combinedScale *
    autoDensityFactor;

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

  const remainingCountdown =
    liveState.countdown.running && liveState.countdown.targetTimestamp
      ? Math.max(0, Math.ceil((liveState.countdown.targetTimestamp - now.getTime()) / 1000))
      : liveState.countdown.remainingSeconds;

  const currentProjectorLine = songContent ? cleanSlidePreviewLine(songContent.slide.text) : '';
  const nextProjectorLine = songContent?.nextSlide
    ? cleanSlidePreviewLine(songContent.nextSlide.text)
    : '';

  return (
    <div
      className={`flex h-[100dvh] w-full flex-col overflow-hidden select-none transition-colors ${palette.root}`}
    >
      {/* Musicians Toolbar */}
      <header className={`shrink-0 border-b px-3 py-2 sm:px-5 ${palette.border} ${palette.surface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left: Profile switch + Clock */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onSwitchProfile}
              title="Trocar perfil desta tela"
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition-colors ${palette.button}`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>Músicos</span>
            </button>

            {onToggleAutoListen && (
              <button
                type="button"
                onClick={onToggleAutoListen}
                disabled={Boolean(
                  payload?.autoListen &&
                    !payload.autoListen.modelReady &&
                    !payload.autoListen.enabled
                )}
                title={
                  payload?.autoListen?.enabled
                    ? 'Pausar troca automática por escuta'
                    : 'Ativar troca automática por escuta'
                }
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  payload?.autoListen?.enabled
                    ? payload.autoListen.status === 'paused-manual'
                      ? 'border-amber-500/70 bg-amber-600/85 text-white'
                      : payload.autoListen.status === 'listening-bible' ||
                          payload.autoListen.status === 'waiting-song'
                        ? 'border-sky-500/70 bg-sky-600 text-white'
                        : 'border-emerald-500/70 bg-emerald-600 text-white'
                    : palette.button
                }`}
              >
                {payload?.autoListen?.enabled ? (
                  <Mic className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <MicOff className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>
                  {payload?.autoListen?.enabled
                    ? payload.autoListen.status === 'listening-bible' ||
                      payload.autoListen.status === 'waiting-song'
                      ? 'Ouvindo · Bíblia'
                      : 'Ouvindo'
                    : 'Ouvir'}
                </span>
              </button>
            )}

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

          {/* Right: Cifra toggle, Transposition, Capo, Columns, Font Scale, Theme */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Cifra ON / OFF */}
            {hasChordData && (
              <button
                type="button"
                onClick={() => updatePrefs((p) => ({ ...p, showChords: !p.showChords }))}
                title="Mostrar ou ocultar cifras neste aparelho"
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                  prefs.showChords ? palette.buttonActive : palette.button
                }`}
              >
                <Music2 className="h-3.5 w-3.5" />
                <span>{prefs.showChords ? 'Cifra ON' : 'Só Letra'}</span>
              </button>
            )}

            {/* Band Transposition Controls */}
            {songContent && hasChordData && prefs.showChords && (
              <div
                className={`flex h-9 items-center overflow-hidden rounded-lg border ${palette.border} ${palette.surfaceMuted}`}
                title="Transposição global da banda (sincronizada para todos os músicos)"
              >
                <button
                  type="button"
                  onClick={() =>
                    onGlobalTranspose(
                      songId,
                      bandTranspose <= -11 ? 11 : bandTranspose - 1,
                      bandPreferFlats
                    )
                  }
                  className={`flex h-full items-center px-2.5 font-mono text-xs font-bold transition-colors hover:opacity-80 ${palette.secondaryText}`}
                  aria-label="Descer meio tom"
                >
                  −
                </button>
                <span
                  className={`flex h-full items-center border-x px-2.5 font-mono text-xs font-bold tabular-nums ${palette.border} ${palette.chordText}`}
                >
                  {bandDisplayKey
                    ? bandDisplayKey
                    : bandTranspose === 0
                      ? 'Tom Orig.'
                      : `${bandTranspose > 0 ? '+' : ''}${bandTranspose}`}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onGlobalTranspose(
                      songId,
                      bandTranspose >= 11 ? -11 : bandTranspose + 1,
                      bandPreferFlats
                    )
                  }
                  className={`flex h-full items-center px-2.5 font-mono text-xs font-bold transition-colors hover:opacity-80 ${palette.secondaryText}`}
                  aria-label="Subir meio tom"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => onGlobalTranspose(songId, bandTranspose, !bandPreferFlats)}
                  title="Alternar sustenidos (#) e bemóis (b)"
                  className={`flex h-full items-center border-l px-2 font-mono text-[11px] font-bold ${palette.border} ${palette.label}`}
                >
                  {bandPreferFlats ? 'b' : '#'}
                </button>
                {bandTranspose !== 0 && (
                  <button
                    type="button"
                    onClick={() => onGlobalTranspose(songId, 0)}
                    title="Voltar ao tom original"
                    className={`flex h-full items-center border-l px-2 ${palette.border} ${palette.label}`}
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            {/* Personal Capo Selector (local to device) */}
            {songContent && hasChordData && prefs.showChords && (
              <div
                className={`flex h-9 items-center overflow-hidden rounded-lg border ${palette.border} ${palette.surfaceMuted}`}
                title="Capotraste pessoal (apenas neste aparelho)"
              >
                <button
                  type="button"
                  onClick={() =>
                    updatePrefs((p) => ({
                      ...p,
                      capoBySong: { ...p.capoBySong, [songId]: Math.max(0, localCapo - 1) },
                    }))
                  }
                  disabled={localCapo <= 0}
                  className={`flex h-full items-center px-2 font-mono text-xs font-bold disabled:opacity-35 ${palette.secondaryText}`}
                  aria-label="Diminuir capo"
                >
                  −
                </button>
                <span
                  className={`flex h-full items-center border-x px-2 font-mono text-[11px] font-semibold tabular-nums ${palette.border} ${
                    localCapo > 0 ? palette.accent : palette.label
                  }`}
                >
                  Capo {localCapo}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updatePrefs((p) => ({
                      ...p,
                      capoBySong: { ...p.capoBySong, [songId]: Math.min(7, localCapo + 1) },
                    }))
                  }
                  disabled={localCapo >= 7}
                  className={`flex h-full items-center px-2 font-mono text-xs font-bold disabled:opacity-35 ${palette.secondaryText}`}
                  aria-label="Aumentar capo"
                >
                  +
                </button>
              </div>
            )}

            {/* Multi-Column Layout Picker */}
            <div
              className={`hidden h-9 items-center overflow-hidden rounded-lg border sm:flex ${palette.border} ${palette.surfaceMuted}`}
              title="Colunas da folha inteira"
            >
              <span className={`px-2 ${palette.label}`}>
                <Columns className="h-3.5 w-3.5" />
              </span>
              {LAYOUT_OPTIONS.map((opt) => {
                const active = prefs.layoutOverride === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updatePrefs((p) => ({ ...p, layoutOverride: opt.id }))}
                    className={`flex h-full items-center border-l px-2 text-[11px] font-semibold whitespace-nowrap transition-colors ${palette.border} ${
                      active ? palette.buttonActive : palette.label
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Local Font Size Adjustment */}
            <div
              className={`flex h-9 items-center overflow-hidden rounded-lg border ${palette.border} ${palette.surfaceMuted}`}
              title="Ajuste local de tamanho (soma ao ajuste do operador)"
            >
              <button
                type="button"
                onClick={() =>
                  updatePrefs((p) => ({
                    ...p,
                    fontOffset: Math.max(-0.35, Number((p.fontOffset - 0.08).toFixed(2))),
                  }))
                }
                className={`flex h-full items-center px-2.5 font-mono text-xs font-bold ${palette.secondaryText}`}
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => updatePrefs((p) => ({ ...p, fontOffset: 0 }))}
                title="Zerar ajuste local"
                className={`flex h-full items-center border-x px-2 font-mono text-[11px] font-semibold tabular-nums ${palette.border} ${palette.label}`}
              >
                {Math.round(combinedScale * 100)}%
              </button>
              <button
                type="button"
                onClick={() =>
                  updatePrefs((p) => ({
                    ...p,
                    fontOffset: Math.min(0.55, Number((p.fontOffset + 0.08).toFixed(2))),
                  }))
                }
                className={`flex h-full items-center px-2.5 font-mono text-xs font-bold ${palette.secondaryText}`}
              >
                A+
              </button>
            </div>

            {/* Local Theme Cycler */}
            <button
              type="button"
              onClick={() => updatePrefs((p) => ({ ...p, theme: nextStageTheme(p.theme) }))}
              title={`Tema: ${STAGE_THEME_LABELS[prefs.theme]}`}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition-colors ${palette.button}`}
            >
              <Palette className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{STAGE_THEME_LABELS[prefs.theme]}</span>
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${palette.button}`}
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>

            {window.luminaDesktop?.isDesktop && (
              <button
                type="button"
                onClick={onExit}
                title="Fechar janela de palco"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-500/45 bg-rose-950/80 text-rose-200 hover:bg-rose-900"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Song Identity & Discreet Passive Projector Reference Bar */}
        {songContent && (
          <div className="mt-2 flex flex-col gap-1.5 border-t border-inherit pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5">
                <span className={`truncate font-bold ${palette.primaryText}`}>
                  {songContent.songTitle}
                </span>
                {songContent.artist && (
                  <>
                    <span className={palette.label}>·</span>
                    <span className={`truncate ${palette.label}`}>{songContent.artist}</span>
                  </>
                )}
                {bandDisplayKey && hasChordData && prefs.showChords && (
                  <>
                    <span className={palette.label}>·</span>
                    <span className={`font-mono font-bold ${palette.chordText}`}>
                      Tom {bandDisplayKey}
                    </span>
                    {localCapo > 0 && capoShapesKey && (
                      <span className={`font-mono text-xs ${palette.accent}`}>
                        (Capo {localCapo} · Shapes {capoShapesKey})
                      </span>
                    )}
                  </>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs font-bold tabular-nums">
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
                {nextSongInOrder && (
                  <span className={`hidden md:inline font-sans font-medium ${palette.label}`}>
                    Próx. música: <strong className={palette.secondaryText}>{nextSongInOrder.label}</strong>
                  </span>
                )}
              </div>
            </div>

            {/* Passive single-line projector cue (does not scroll or disturb the full sheet) */}
            <div
              className={`flex items-center justify-between gap-3 rounded-md border px-2.5 py-1 text-xs ${palette.border} ${palette.surfaceMuted}`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2 truncate">
                <span className={`shrink-0 font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${palette.accent}`}>
                  No telão
                  {songContent.slide.section ? ` · ${songContent.slide.section}` : ''}
                </span>
                <span className={`truncate font-medium ${palette.secondaryText}`}>
                  {currentProjectorLine || '—'}
                </span>
                {nextProjectorLine && (
                  <span className={`hidden lg:inline truncate ${palette.label}`}>
                    · Próx: {nextProjectorLine}
                  </span>
                )}
              </div>
              <span className={`shrink-0 font-mono text-[11px] tabular-nums ${palette.label}`}>
                {songContent.slideIndex + 1}/{songContent.totalSlides}
              </span>
            </div>
          </div>
        )}
      </header>

      {/* Targeted Stage Alert for Musicians */}
      {showAlert && liveState.stageAlert && (
        <div
          className={`mx-3 mt-2.5 flex shrink-0 items-center gap-3 rounded-xl border px-4 py-2.5 sm:mx-5 ${palette.alertBanner}`}
        >
          <AlertTriangle className={`h-5 w-5 shrink-0 ${palette.alertTitle}`} />
          <div className="min-w-0 flex-1">
            <div className={`text-[11px] font-bold uppercase tracking-[0.18em] ${palette.alertTitle}`}>
              {liveState.stageAlert.target === 'musicians'
                ? 'Recado da Mídia para os Músicos'
                : 'Recado da Mídia para o Palco'}
            </div>
            <div className={`mt-0.5 text-base font-bold sm:text-xl ${palette.alertText}`}>
              {liveState.stageAlert.message}
            </div>
          </div>
        </div>
      )}

      {/* Main Full-Song Sheet Canvas */}
      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5 sm:px-6 sm:py-4">
        {songContent ? (
          <>
            {!hasChordData && (
              <div
                className={`mb-3 flex items-center justify-between rounded-lg border px-3.5 py-2 text-xs ${palette.border} ${palette.surfaceMuted}`}
              >
                <span className={palette.label}>
                  Esta música está cadastrada apenas com letra (sem cifras). Para que os acordes apareçam aqui, importe a música online ou cole a cifra no Acervo (aba Cifra dos Músicos).
                </span>
              </div>
            )}
            <div
              className={`${resolvedColumns === 1 ? 'mx-auto max-w-4xl' : 'w-full'} [font-variant-ligatures:none]`}
            style={{
              columnCount: resolvedColumns,
              columnGap: resolvedColumns > 1 ? '1.75rem' : undefined,
              columnRule:
                resolvedColumns > 1
                  ? palette.isLight
                    ? '1px solid #D6D0C4'
                    : '1px solid rgba(148, 163, 184, 0.16)'
                  : undefined,
            }}
          >
            {visibleBlocks.map((block) => (
              <section
                key={block.id}
                className="mb-4 break-inside-avoid"
                style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
              >
                {block.section && (
                  <div
                    className={`mb-1 font-mono font-bold uppercase tracking-[0.16em] ${palette.accent}`}
                    style={{ fontSize: `${Math.max(0.7, baseSheetFontRem * 0.78).toFixed(2)}rem` }}
                  >
                    [{block.section}]
                  </div>
                )}

                <div
                  className="space-y-1 font-mono"
                  style={{ fontSize: `${baseSheetFontRem.toFixed(2)}rem` }}
                >
                  {block.lines.map((line, lineIdx) => {
                    if (line.kind === 'pair' && prefs.showChords && hasChordData) {
                      const shiftedChords = transposeChordLine(
                        line.chords ?? '',
                        effectiveChordShift,
                        bandPreferFlats
                      );
                      return (
                        <div key={lineIdx} className="leading-[1.22]">
                          <pre
                            className={`whitespace-pre-wrap break-words font-mono font-bold ${palette.chordText}`}
                          >
                            {shiftedChords}
                          </pre>
                          <pre
                            className={`whitespace-pre-wrap break-words font-mono font-semibold ${palette.primaryText}`}
                          >
                            {line.lyric}
                          </pre>
                        </div>
                      );
                    }

                    if (line.kind === 'chords') {
                      if (!prefs.showChords) return null;
                      const shiftedChords = transposeChordLine(
                        line.chords ?? '',
                        effectiveChordShift,
                        bandPreferFlats
                      );
                      return (
                        <pre
                          key={lineIdx}
                          className={`whitespace-pre-wrap break-words font-mono font-bold leading-[1.3] ${palette.chordText}`}
                        >
                          {shiftedChords}
                        </pre>
                      );
                    }

                    return (
                      <pre
                        key={lineIdx}
                        className={`whitespace-pre-wrap break-words font-sans font-semibold leading-[1.35] ${palette.primaryText}`}
                      >
                        {line.lyric}
                      </pre>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </>
      ) : (
          /* Non-Song Live Content Fallback */
          <div
            className={`flex h-full flex-col items-center justify-center rounded-xl border p-6 text-center ${palette.border} ${palette.surface}`}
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
                  style={{ fontSize: `${(1.8 * combinedScale).toFixed(2)}rem` }}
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
                  Assim que o operador iniciar um louvor, a folha inteira com cifra e letra aparecerá automaticamente aqui para a banda.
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
