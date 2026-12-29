import { CheckCircle2, CloudDownload, Download, Loader2, WifiOff } from 'lucide-react';
import {
  useExtraTemplatesOfflineStatus,
  useOfflineTemplatesStatus,
} from '../../hooks/useOfflineTemplatesStatus';

interface OfflineTemplatesStatusRowProps {
  compact?: boolean;
}

export function OfflineTemplatesStatusRow({ compact = false }: OfflineTemplatesStatusRowProps) {
  const { cachedPacks, totalPacks, previewsCached, syncing, ready, isOnline, downloadAllOffline } =
    useOfflineTemplatesStatus(true);

  const pct = totalPacks > 0 ? Math.min(100, Math.round((cachedPacks / totalPacks) * 100)) : 100;

  if (ready) {
    if (compact) {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>Principais: {totalPacks} offline</span>
        </span>
      );
    }

    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
        <div className="flex min-w-0 items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="truncate font-medium">
            Principais: todos os {totalPacks} modelos salvos offline
          </span>
        </div>
      </div>
    );
  }

  if (syncing) {
    return (
      <div className="overflow-hidden rounded-xl border border-blue-500/30 bg-blue-500/8 px-3 py-2">
        <div className="flex items-center justify-between gap-2 text-xs text-blue-600 dark:text-blue-300">
          <div className="flex min-w-0 items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
            <span className="truncate font-medium">
              Salvando principais para uso offline...
            </span>
          </div>
          <span className="shrink-0 font-semibold tabular-nums">
            {cachedPacks}/{totalPacks}
          </span>
        </div>
        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-blue-500/20">
          <div
            className="h-full bg-blue-500 transition-[width] duration-300"
            style={{ width: `${Math.max(4, pct)}%` }}
          />
        </div>
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <div className="flex min-w-0 items-center gap-2">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate font-medium">
            Principais: {cachedPacks}/{totalPacks} salvos — conecte para baixar o restante
          </span>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={downloadAllOffline}
      className={`flex w-full items-center justify-between gap-2 rounded-xl border border-studio-border bg-studio-surface text-left transition-colors hover:border-blue-500/50 hover:bg-studio-elevated ${
        compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2 text-studio-text">
        <Download className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
        <span className="truncate font-medium">
          {previewsCached
            ? `Baixar principais restantes (${cachedPacks}/${totalPacks})`
            : `Baixar todos os ${totalPacks} principais offline`}
        </span>
      </div>
      <span className="shrink-0 font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
        Baixar
      </span>
    </button>
  );
}

interface ExtraTemplatesOfflineRowProps {
  /** Slugs currently visible in the active category/filter (all extra slugs matching filter). */
  filteredExtraSlugs?: string[];
  /** Label of active category/filter when filtered (e.g. "Culto"). */
  filterLabel?: string;
}

export function ExtraTemplatesOfflineRow({
  filteredExtraSlugs = [],
  filterLabel,
}: ExtraTemplatesOfflineRowProps) {
  const {
    cachedPacks,
    totalPacks,
    cachedSlugSet,
    syncing,
    ready,
    batchDone,
    batchTotal,
    isOnline,
    downloadExtraOffline,
  } = useExtraTemplatesOfflineStatus();

  if (totalPacks === 0) return null;

  const filteredMissingSlugs = filteredExtraSlugs.filter((s) => !cachedSlugSet.has(s));
  const showFilterDownload =
    Boolean(filterLabel) &&
    filteredMissingSlugs.length > 0 &&
    filteredMissingSlugs.length < totalPacks - cachedPacks;

  if (ready) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
        <div className="flex min-w-0 items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="truncate font-medium">
            Extras: todos os {totalPacks} modelos salvos offline
          </span>
        </div>
      </div>
    );
  }

  if (syncing) {
    const total = Math.max(1, batchTotal || totalPacks);
    const done = batchTotal > 0 ? batchDone : cachedPacks;
    const pct = Math.min(100, Math.round((done / total) * 100));
    return (
      <div className="overflow-hidden rounded-xl border border-blue-500/30 bg-blue-500/8 px-3 py-2">
        <div className="flex items-center justify-between gap-2 text-xs text-blue-600 dark:text-blue-300">
          <div className="flex min-w-0 items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
            <span className="truncate font-medium">Baixando extras selecionados...</span>
          </div>
          <span className="shrink-0 font-semibold tabular-nums">
            {done}/{total}
          </span>
        </div>
        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-blue-500/20">
          <div
            className="h-full bg-blue-500 transition-[width] duration-300"
            style={{ width: `${Math.max(4, pct)}%` }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5 rounded-xl border border-studio-border bg-studio-surface/70 px-3 py-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-studio-muted">
          <CloudDownload className="h-3.5 w-3.5 shrink-0 text-blue-500" />
          <span className="truncate">
            Extras sob demanda ·{' '}
            <strong className="font-semibold text-studio-text tabular-nums">
              {cachedPacks}/{totalPacks}
            </strong>{' '}
            salvos offline
          </span>
        </div>
        {!isOnline && (
          <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-amber-500">
            <WifiOff className="h-3 w-3" /> Offline
          </span>
        )}
      </div>
      {isOnline && (
        <div className="flex flex-wrap items-center gap-1.5">
          {showFilterDownload && (
            <button
              type="button"
              onClick={() => downloadExtraOffline(filteredMissingSlugs)}
              className="inline-flex items-center gap-1 rounded-md border border-blue-500/40 bg-blue-600/12 px-2 py-1 text-[11px] font-semibold text-blue-600 transition-colors hover:bg-blue-600/20 dark:text-blue-400"
            >
              <Download className="h-3 w-3" />
              Baixar {filterLabel} ({filteredMissingSlugs.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => downloadExtraOffline()}
            className="inline-flex items-center gap-1 rounded-md border border-studio-border bg-studio-bg px-2 py-1 text-[11px] font-medium text-studio-text transition-colors hover:border-blue-500/50 hover:text-blue-500"
          >
            <Download className="h-3 w-3" />
            Baixar todos extras ({totalPacks - cachedPacks})
          </button>
        </div>
      )}
    </div>
  );
}
