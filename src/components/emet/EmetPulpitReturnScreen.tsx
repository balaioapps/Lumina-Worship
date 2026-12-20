import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Moon,
  Sun,
} from 'lucide-react';
import { BLOCK_KIND_META, type EmetPcSermon } from '../../lib/emetStudioStore';

export const EMET_PULPIT_CHANNEL = 'emet-pulpit-sync-v1';
export const EMET_PULPIT_STORAGE_KEY = 'emet_pulpit_live_snapshot_v1';

export interface EmetPulpitSnapshot {
  sermon: EmetPcSermon;
  blockIndex: number;
  elapsedSec: number;
  running: boolean;
  dark: boolean;
  fontSize: number;
  updatedAt: number;
  origin: 'host' | 'remote';
}

export function publishPulpitSnapshot(snapshot: EmetPulpitSnapshot): void {
  try {
    window.localStorage.setItem(EMET_PULPIT_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage errors
  }
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel(EMET_PULPIT_CHANNEL);
    ch.postMessage(snapshot);
    ch.close();
  }
}

function loadPulpitSnapshot(): EmetPulpitSnapshot | null {
  try {
    const raw = window.localStorage.getItem(EMET_PULPIT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as EmetPulpitSnapshot;
  } catch {
    return null;
  }
}

function formatTimer(totalSec: number): string {
  const abs = Math.abs(Math.floor(totalSec));
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  return `${totalSec < 0 ? '-' : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Standalone Second-Screen Pulpit Display (`?mode=pulpit`),
 * synchronized live with Emet PC's Modo Púlpito via BroadcastChannel + localStorage.
 */
export function EmetPulpitReturnScreen() {
  const [snap, setSnap] = useState<EmetPulpitSnapshot | null>(() => loadPulpitSnapshot());
  const [dark, setDark] = useState<boolean>(snap?.dark ?? true);
  const [tickSec, setTickSec] = useState<number>(snap?.elapsedSec ?? 0);

  useEffect(() => {
    const applySnap = (incoming: EmetPulpitSnapshot) => {
      setSnap(incoming);
      setTickSec(incoming.elapsedSec);
      setDark(incoming.dark);
    };

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === EMET_PULPIT_STORAGE_KEY && ev.newValue) {
        try {
          applySnap(JSON.parse(ev.newValue) as EmetPulpitSnapshot);
        } catch {
          // ignore parse error
        }
      }
    };
    window.addEventListener('storage', onStorage);

    let ch: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(EMET_PULPIT_CHANNEL);
      ch.onmessage = (ev: MessageEvent<EmetPulpitSnapshot>) => {
        if (ev.data && ev.data.sermon) applySnap(ev.data);
      };
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      ch?.close();
    };
  }, []);

  useEffect(() => {
    if (!snap?.running) return;
    const id = window.setInterval(() => setTickSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [snap?.running, snap?.updatedAt]);

  const sendStep = (delta: number) => {
    if (!snap) return;
    const nextIdx = Math.max(
      0,
      Math.min(Math.max(snap.sermon.blocks.length - 1, 0), snap.blockIndex + delta)
    );
    const next: EmetPulpitSnapshot = {
      ...snap,
      blockIndex: nextIdx,
      elapsedSec: tickSec,
      updatedAt: Date.now(),
      origin: 'remote',
    };
    setSnap(next);
    publishPulpitSnapshot(next);
  };

  if (!snap) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#0D0E10] px-6 text-center text-stone-200">
        <h1 className="font-serif text-2xl font-semibold">Segunda Tela de Púlpito · Emet PC</h1>
        <p className="mt-2 max-w-md text-sm text-stone-400">
          Abra um esboço no <strong>Modo Púlpito</strong> do Emet PC para sincronizar os blocos e o cronômetro nesta tela em tempo real.
        </p>
      </div>
    );
  }

  const blocks = snap.sermon.blocks;
  const safeIndex = Math.max(0, Math.min(Math.max(blocks.length - 1, 0), snap.blockIndex));
  const current = blocks[safeIndex] ?? null;
  const targetSec = Math.max(5, snap.sermon.durationMin || 35) * 60;
  const remaining = targetSec - tickSec;
  const isOver = remaining < 0;
  const isNear = remaining <= 300 && remaining >= 0;

  return (
    <div
      className={`flex h-screen w-screen flex-col ${
        dark ? 'dark bg-[#0D0E10] text-stone-100' : 'bg-[#FBF8F1] text-stone-900'
      }`}
    >
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-stone-200/80 px-6 dark:border-stone-800">
        <div className="truncate font-serif text-sm font-semibold">
          {snap.sermon.title || 'Sem título'} ·{' '}
          <span className="font-mono text-xs opacity-70 tabular-nums">
            {safeIndex + 1}/{blocks.length}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 font-mono text-base font-bold tabular-nums">
            <Clock
              className={`h-4 w-4 ${
                isOver
                  ? 'text-rose-500'
                  : isNear
                    ? 'text-amber-500'
                    : 'text-stone-400'
              }`}
            />
            <span className={isOver ? 'text-rose-500' : isNear ? 'text-amber-500' : ''}>
              {formatTimer(tickSec)}
            </span>
            <span className="text-xs font-normal opacity-50">/ {snap.sermon.durationMin}m</span>
          </div>
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            aria-label={dark ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
            title={dark ? 'Papel claro' : 'Fundo escuro'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 dark:border-stone-700"
          >
            {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-8 py-12">
        {current && (
          <div className="my-auto w-full max-w-4xl">
            <div className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-400">
              {current.label || BLOCK_KIND_META[current.kind].label}
            </div>
            <h1
              className="font-serif font-semibold leading-tight"
              style={{ fontSize: Math.round((snap.fontSize || 28) * 1.55) }}
            >
              {current.headline || snap.sermon.title}
            </h1>
            {current.body && (
              <p
                className="mt-6 whitespace-pre-line font-serif leading-[1.58] opacity-90"
                style={{ fontSize: snap.fontSize || 28 }}
              >
                {current.body}
              </p>
            )}
            {current.stageNotes?.trim() && (
              <div className="mt-8 rounded-xl border border-amber-600/35 bg-amber-500/[0.08] px-5 py-3 text-base text-amber-950 dark:border-amber-400/30 dark:text-amber-100">
                {current.stageNotes}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="flex h-16 shrink-0 items-center justify-between border-t border-stone-200/80 px-6 dark:border-stone-800">
        <button
          type="button"
          onClick={() => sendStep(-1)}
          disabled={safeIndex <= 0}
          className="flex items-center gap-1.5 rounded-lg border border-stone-300 px-5 py-2 text-sm font-semibold disabled:opacity-30 dark:border-stone-700"
        >
          <ChevronLeft className="h-4 w-4" />
          Anterior
        </button>
        <div className="truncate text-xs opacity-60">
          {blocks[safeIndex + 1]
            ? `Próximo: ${blocks[safeIndex + 1].headline}`
            : 'Último bloco'}
        </div>
        <button
          type="button"
          onClick={() => sendStep(1)}
          disabled={safeIndex >= blocks.length - 1}
          className="flex items-center gap-1.5 rounded-lg bg-amber-700 px-5 py-2 text-sm font-semibold text-white disabled:opacity-30 dark:bg-amber-500 dark:text-stone-950"
        >
          Próximo
          <ChevronRight className="h-4 w-4" />
        </button>
      </footer>
    </div>
  );
}
