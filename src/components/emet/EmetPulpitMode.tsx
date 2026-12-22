import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  List,
  Loader2,
  MonitorPlay,
  Moon,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
import {
  loadEmetChapter,
  type EmetTranslationId,
} from '../../lib/emetDataLoader';
import { extractBibleReferencesFromText } from '../../lib/emetPdfParser';
import { printSermonSheet } from '../../lib/emetPrint';
import {
  BLOCK_KIND_META,
  type EmetPcSermon,
} from '../../lib/emetStudioStore';
import {
  EMET_PULPIT_CHANNEL,
  EMET_PULPIT_STORAGE_KEY,
  publishPulpitSnapshot,
  type EmetPulpitSnapshot,
} from './EmetPulpitReturnScreen';
import type { EmetBibleRef } from '../../types/worship';

interface EmetPulpitModeProps {
  sermon: EmetPcSermon;
  initialDark: boolean;
  onClose: () => void;
  onProjectBlock: (sermon: EmetPcSermon, blockIndex: number) => void;
  onProjectVerse: (
    bookId: number,
    chapter: number,
    verse: number,
    text: string,
    translation: EmetTranslationId
  ) => void;
}

function formatTimer(totalSec: number): string {
  const abs = Math.abs(Math.floor(totalSec));
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  return `${totalSec < 0 ? '-' : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function EmetPulpitMode({
  sermon,
  initialDark,
  onClose,
  onProjectBlock,
  onProjectVerse,
}: EmetPulpitModeProps) {
  const [dark, setDark] = useState(initialDark);
  const [blockIndex, setBlockIndex] = useState(0);
  const [fontSize, setFontSize] = useState(26);
  const [showOutlineRail, setShowOutlineRail] = useState(false);

  // Elapsed preaching timer
  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Inline Scripture preview
  const [previewRef, setPreviewRef] = useState<EmetBibleRef | null>(null);
  const [previewText, setPreviewText] = useState<string>('');
  const [loadingRef, setLoadingRef] = useState(false);
  const [projectedFlash, setProjectedFlash] = useState(false);

  const blocks = sermon.blocks;
  const safeIndex = Math.max(0, Math.min(Math.max(blocks.length - 1, 0), blockIndex));
  const current = blocks[safeIndex] ?? null;

  const pulpitUrl = useMemo(() => {
    const url = new URL(window.location.href);
    url.search = '?mode=pulpit';
    return url.toString();
  }, []);

  // Broadcast live snapshot to standalone second-screen pulpit view (?mode=pulpit)
  useEffect(() => {
    publishPulpitSnapshot({
      sermon,
      blockIndex: safeIndex,
      elapsedSec,
      running,
      dark,
      fontSize,
      updatedAt: Date.now(),
      origin: 'host',
    });
  }, [sermon, safeIndex, running, dark, fontSize, elapsedSec]);

  // Listen for block navigation triggered from second-screen pulpit view
  useEffect(() => {
    const applyRemote = (data: EmetPulpitSnapshot | null | undefined) => {
      if (data && data.origin === 'remote' && data.sermon?.id === sermon.id) {
        setBlockIndex(data.blockIndex);
      }
    };
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === EMET_PULPIT_STORAGE_KEY && ev.newValue) {
        try {
          applyRemote(JSON.parse(ev.newValue) as EmetPulpitSnapshot);
        } catch {
          // ignore malformed payload
        }
      }
    };
    window.addEventListener('storage', onStorage);

    let ch: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(EMET_PULPIT_CHANNEL);
      ch.onmessage = (ev: MessageEvent<EmetPulpitSnapshot>) => {
        applyRemote(ev.data);
      };
    }
    return () => {
      window.removeEventListener('storage', onStorage);
      ch?.close();
    };
  }, [sermon.id]);

  const handleClose = useCallback(() => {
    publishPulpitSnapshot({
      sermon,
      blockIndex: safeIndex,
      elapsedSec,
      running: false,
      dark,
      fontSize,
      updatedAt: Date.now(),
      origin: 'host',
    });
    onClose();
  }, [sermon, safeIndex, elapsedSec, dark, fontSize, onClose]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const step = useCallback(
    (delta: number) => {
      setBlockIndex((prev) => Math.max(0, Math.min(Math.max(blocks.length - 1, 0), prev + delta)));
    },
    [blocks.length]
  );

  // Keyboard navigation inside Pulpit Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (previewRef) setPreviewRef(null);
        else handleClose();
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        step(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        step(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step, handleClose, previewRef]);

  const blockRefs = useMemo(() => {
    if (!current) return [];
    const source = [current.bibleRefLabel, current.headline, current.body]
      .filter(Boolean)
      .join(' ');
    return extractBibleReferencesFromText(source, false);
  }, [current]);

  const openBiblePreview = async (ref: EmetBibleRef) => {
    setPreviewRef(ref);
    setPreviewText('');
    setLoadingRef(true);
    try {
      const ch = await loadEmetChapter(sermon.translation, ref.bookId, ref.chapter);
      const slice = ch.filter((v) => v.verse >= ref.startVerse && v.verse <= ref.endVerse);
      if (slice.length === 0) {
        setPreviewText('Versículo não encontrado nesta tradução.');
      } else {
        setPreviewText(
          slice.map((v) => (slice.length > 1 ? `${v.verse}. ${v.text}` : v.text)).join(' ')
        );
      }
    } catch {
      setPreviewText('Não foi possível carregar o texto bíblico.');
    } finally {
      setLoadingRef(false);
    }
  };

  const targetSec = Math.max(5, sermon.durationMin || 35) * 60;
  const remainingSec = targetSec - elapsedSec;
  const isNearEnd = remainingSec <= 300 && remainingSec >= 0;
  const isOvertime = remainingSec < 0;

  const triggerProjectBlock = () => {
    onProjectBlock(sermon, safeIndex);
    setProjectedFlash(true);
    window.setTimeout(() => setProjectedFlash(false), 1400);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col ${
        dark ? 'dark bg-[#0D0E10] text-stone-100' : 'bg-[#FBF8F1] text-stone-900'
      }`}
    >
      {/* Minimal Pulpit Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-stone-200/80 bg-[#F3EFE6]/90 px-4 dark:border-stone-800 dark:bg-[#141518]/90">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setShowOutlineRail((v) => !v)}
            title="Índice de blocos"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-300 bg-white/80 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1D1F23] dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <List className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="truncate font-serif text-sm font-semibold">{sermon.title || 'Sem título'}</div>
            <div className="truncate text-[10px] text-stone-500 dark:text-stone-400">
              Modo Púlpito · Bloco {blocks.length ? safeIndex + 1 : 0}/{blocks.length}
              {sermon.baseScripture ? ` · ${sermon.baseScripture}` : ''}
            </div>
          </div>
        </div>

        {/* Center Pacing Timer */}
        <div className="flex items-center gap-1.5 rounded-lg border border-stone-300/80 bg-white/90 px-2.5 py-1 dark:border-stone-700 dark:bg-[#1D1F23]">
          <Clock
            className={`h-3.5 w-3.5 ${
              isOvertime
                ? 'text-rose-600 dark:text-rose-400'
                : isNearEnd
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-stone-500 dark:text-stone-400'
            }`}
          />
          <span
            className={`font-mono text-sm font-bold tabular-nums ${
              isOvertime
                ? 'text-rose-600 dark:text-rose-400'
                : isNearEnd
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-stone-900 dark:text-stone-100'
            }`}
            title={`Decorrido / Meta (${sermon.durationMin} min)`}
          >
            {formatTimer(elapsedSec)}
          </span>
          <span className="hidden font-mono text-[10px] text-stone-400 tabular-nums sm:inline">
            / {sermon.durationMin}m
          </span>
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            title={running ? 'Pausar cronômetro' : 'Iniciar cronômetro'}
            className="ml-1 flex h-6 w-6 items-center justify-center rounded text-stone-700 hover:bg-stone-200/70 dark:text-stone-300 dark:hover:bg-stone-700"
          >
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setElapsedSec(0);
            }}
            title="Zerar cronômetro"
            className="flex h-6 w-6 items-center justify-center rounded text-stone-500 hover:bg-stone-200/70 dark:text-stone-400 dark:hover:bg-stone-700"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.max(18, s - 2))}
            className="hidden h-8 rounded-lg border border-stone-300 bg-white/80 px-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 sm:inline-flex sm:items-center dark:border-stone-700 dark:bg-[#1D1F23] dark:text-stone-300 dark:hover:bg-stone-800"
          >
            A-
          </button>
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.min(44, s + 2))}
            className="hidden h-8 rounded-lg border border-stone-300 bg-white/80 px-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 sm:inline-flex sm:items-center dark:border-stone-700 dark:bg-[#1D1F23] dark:text-stone-300 dark:hover:bg-stone-800"
          >
            A+
          </button>
          <button
            type="button"
            onClick={() => printSermonSheet(sermon, { includeStageNotes: true, mode: 'pulpit' })}
            title="Imprimir folha de púlpito / PDF"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 bg-white/80 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1D1F23] dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <Printer className="h-3.5 w-3.5" />
          </button>
          <a
            href={pulpitUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Abrir 2ª tela de púlpito sincronizada"
            className="flex h-8 items-center gap-1 rounded-lg border border-stone-300 bg-white/80 px-2 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1D1F23] dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">2ª Tela</span>
          </a>
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            title={dark ? 'Papel claro' : 'Fundo escuro'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 bg-white/80 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1D1F23] dark:text-stone-300 dark:hover:bg-stone-800"
          >
            {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={triggerProjectBlock}
            className="flex h-8 items-center gap-1.5 rounded-lg bg-amber-700 px-3 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
          >
            <MonitorPlay className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {projectedFlash ? 'Projetado' : 'Projetar bloco'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="flex h-8 items-center gap-1 rounded-lg border border-stone-300 bg-white/80 px-2.5 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1D1F23] dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <X className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>
      </header>

      {/* Main Pulpit Stage */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {showOutlineRail && (
          <aside className="w-64 shrink-0 overflow-y-auto border-r border-stone-200 bg-[#F3EFE6] p-3 dark:border-stone-800 dark:bg-[#141518]">
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Estrutura do Esboço
            </div>
            <div className="space-y-1">
              {blocks.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBlockIndex(idx)}
                  className={`block w-full rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                    idx === safeIndex
                      ? 'bg-amber-700/15 font-semibold text-amber-900 dark:bg-amber-400/15 dark:text-amber-300'
                      : 'text-stone-700 hover:bg-stone-200/70 dark:text-stone-300 dark:hover:bg-stone-800/70'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] opacity-75">
                    <span>{b.dayLabel?.trim() || b.label || BLOCK_KIND_META[b.kind].shortLabel}</span>
                    <span className="font-mono tabular-nums">{idx + 1}</span>
                  </div>
                  <div className="truncate">{b.headline || '(Sem título)'}</div>
                </button>
              ))}
            </div>
          </aside>
        )}

        <main className="flex min-w-0 flex-1 flex-col items-center overflow-y-auto px-6 py-10 md:px-14">
          {current ? (
            <div className="my-auto w-full max-w-3xl">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-[0.16em] text-amber-800 dark:text-amber-400">
                  {current.dayLabel?.trim() || current.label || BLOCK_KIND_META[current.kind].label}
                </span>
                <span className="text-xs text-stone-400">·</span>
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  {BLOCK_KIND_META[current.kind].label}
                </span>
                {(current.scheduledDateLabel?.trim() || current.ministerName?.trim()) && (
                  <>
                    <span className="text-xs text-stone-400">·</span>
                    <span className="text-xs font-medium text-stone-600 dark:text-stone-300">
                      {[
                        current.scheduledDateLabel?.trim() || '',
                        current.ministerName?.trim()
                          ? `Ministrante: ${current.ministerName.trim()}`
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </>
                )}
              </div>

              <h1
                className="font-serif font-semibold leading-tight tracking-tight text-stone-950 dark:text-stone-50"
                style={{ fontSize: Math.round(fontSize * 1.45) }}
              >
                {current.headline || sermon.title}
              </h1>

              {current.body && (
                <div
                  className={`mt-6 whitespace-pre-line font-serif leading-[1.6] ${
                    current.kind === 'quote' || current.kind === 'scripture'
                      ? 'border-l-4 border-amber-600/60 pl-5 italic text-stone-800 dark:border-amber-400/50 dark:text-stone-200'
                      : 'text-stone-800 dark:text-stone-200'
                  }`}
                  style={{ fontSize }}
                >
                  {current.body}
                </div>
              )}

              {/* Discreet Private Pulpit Notes */}
              {current.stageNotes?.trim() && (
                <div className="mt-8 rounded-xl border border-amber-600/30 bg-amber-500/[0.08] px-4 py-3 text-sm text-amber-950 dark:border-amber-400/25 dark:bg-amber-400/[0.07] dark:text-amber-100">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
                    Nota privada de púlpito
                  </div>
                  <p className="whitespace-pre-line leading-relaxed">{current.stageNotes}</p>
                </div>
              )}

              {/* Clickable Bible Reference Chips */}
              {blockRefs.length > 0 && (
                <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-stone-200/80 pt-5 dark:border-stone-800">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Referências:
                  </span>
                  {blockRefs.map((ref) => (
                    <button
                      key={ref.id}
                      type="button"
                      onClick={() => void openBiblePreview(ref)}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 transition-colors hover:border-amber-600 hover:bg-amber-50 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-amber-300 dark:hover:border-amber-400"
                    >
                      <BookOpen className="h-3 w-3" />
                      {ref.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="my-auto text-sm text-stone-500">Este esboço ainda não possui blocos.</p>
          )}
        </main>

        {/* Inline Bible Reference Drawer */}
        {previewRef && (
          <div className="w-80 shrink-0 overflow-y-auto border-l border-stone-200 bg-[#F3EFE6] p-4 lg:w-96 dark:border-stone-800 dark:bg-[#141518]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold">{previewRef.label}</div>
                <div className="text-[10px] text-stone-500 dark:text-stone-400">
                  Tradução {sermon.translation}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRef(null)}
                className="flex h-7 w-7 items-center justify-center rounded-md text-stone-500 hover:bg-stone-200/70 dark:hover:bg-stone-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {loadingRef ? (
              <div className="flex items-center gap-2 py-8 text-xs text-stone-500">
                <Loader2 className="h-4 w-4 animate-spin text-amber-700 dark:text-amber-400" />
                <span>Carregando texto...</span>
              </div>
            ) : (
              <>
                <p className="font-serif text-base leading-relaxed text-stone-800 dark:text-stone-200">
                  {previewText}
                </p>
                {previewText && (
                  <button
                    type="button"
                    onClick={() =>
                      onProjectVerse(
                        previewRef.bookId,
                        previewRef.chapter,
                        previewRef.startVerse,
                        previewText,
                        sermon.translation
                      )
                    }
                    className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-700 py-2 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
                  >
                    <MonitorPlay className="h-3.5 w-3.5" />
                    Projetar {previewRef.label} no Lumina
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Bottom Slide Step Bar */}
      <footer className="flex h-14 shrink-0 items-center justify-between border-t border-stone-200/80 bg-[#F3EFE6]/90 px-4 dark:border-stone-800 dark:bg-[#141518]/90">
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={safeIndex <= 0}
          className="flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-4 py-1.5 text-xs font-semibold text-stone-800 transition-colors hover:bg-stone-100 disabled:opacity-35 dark:border-stone-700 dark:bg-[#1D1F23] dark:text-stone-200 dark:hover:bg-stone-800"
        >
          <ChevronLeft className="h-4 w-4" />
          Anterior
        </button>

        <div className="flex items-center gap-1.5 overflow-x-auto px-2">
          {blocks.map((b, idx) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBlockIndex(idx)}
              title={b.headline}
              className={`h-2 rounded-full transition-all ${
                idx === safeIndex
                  ? 'w-7 bg-amber-700 dark:bg-amber-400'
                  : 'w-2 bg-stone-300 hover:bg-stone-400 dark:bg-stone-700 dark:hover:bg-stone-500'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => step(1)}
          disabled={safeIndex >= blocks.length - 1}
          className="flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-800 disabled:opacity-35 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
        >
          Próximo
          <ChevronRight className="h-4 w-4" />
        </button>
      </footer>
    </div>
  );
}
