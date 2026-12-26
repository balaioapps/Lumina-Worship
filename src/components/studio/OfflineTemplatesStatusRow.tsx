import { CheckCircle2, Download, Loader2, WifiOff } from 'lucide-react';
import { useOfflineTemplatesStatus } from '../../hooks/useOfflineTemplatesStatus';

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
          <span>{totalPacks} offline</span>
        </span>
      );
    }

    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
        <div className="flex min-w-0 items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="truncate font-medium">
            Todos os {totalPacks} modelos PSD salvos para uso offline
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
              Baixando modelos para usar offline...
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
            {cachedPacks}/{totalPacks} modelos salvos — conecte para baixar o restante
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
            ? `Baixar modelos restantes para offline (${cachedPacks}/${totalPacks})`
            : `Baixar todos os ${totalPacks} modelos offline`}
        </span>
      </div>
      <span className="shrink-0 font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
        Baixar
      </span>
    </button>
  );
}
