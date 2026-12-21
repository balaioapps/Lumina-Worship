import { Download, RotateCw, X } from 'lucide-react';
import type { DesktopUpdateState } from '../../types/desktop';

interface StableUpdateBannerProps {
  updateState: DesktopUpdateState | null;
  isLiveProjecting: boolean;
  dismissedVersion: string | null;
  onDismiss: (version: string) => void;
  onDownload: () => Promise<void>;
  onInstall: () => Promise<void>;
  onViewReleaseNotes: () => void;
}

/**
 * Discreet top-of-workspace banner for stable channel updates.
 * Automatically stays hidden while projection is live so nothing interrupts worship.
 */
export function StableUpdateBanner({
  updateState,
  isLiveProjecting,
  dismissedVersion,
  onDismiss,
  onDownload,
  onInstall,
  onViewReleaseNotes,
}: StableUpdateBannerProps) {
  if (!updateState || isLiveProjecting) return null;

  const isActionable =
    updateState.status === 'available' ||
    updateState.status === 'downloading' ||
    updateState.status === 'downloaded';

  if (!isActionable) return null;

  const targetVersion = updateState.availableVersion || '';
  if (
    targetVersion &&
    dismissedVersion === targetVersion &&
    updateState.status !== 'downloading'
  ) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border bg-studio-surface px-4 py-2 text-xs text-studio-body"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="font-semibold text-studio-text">
          {updateState.status === 'downloaded'
            ? `Atualização v${targetVersion} pronta para instalar`
            : updateState.status === 'downloading'
              ? `Baixando atualização v${targetVersion}`
              : `Nova versão estável disponível`}
        </span>
        {targetVersion && updateState.status === 'available' && (
          <>
            <span aria-hidden="true" className="text-studio-subtle">
              ·
            </span>
            <span className="font-mono font-medium text-blue-600 tabular-nums dark:text-blue-400">
              v{targetVersion}
            </span>
          </>
        )}
        {updateState.status === 'downloading' && (
          <>
            <span aria-hidden="true" className="text-studio-subtle">
              ·
            </span>
            <span className="font-mono font-medium text-blue-600 tabular-nums dark:text-blue-400">
              {updateState.downloadPercent ?? 0}%
            </span>
          </>
        )}
        {updateState.isPortable && updateState.status === 'available' && (
          <>
            <span aria-hidden="true" className="text-studio-subtle">
              ·
            </span>
            <span className="truncate text-studio-muted">
              Versão portátil: baixe o novo arquivo na página de lançamentos
            </span>
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onViewReleaseNotes}
          className="h-7 whitespace-nowrap rounded-md px-2.5 text-xs font-medium text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
        >
          Ver novidades
        </button>

        {updateState.status === 'available' && !updateState.isPortable && (
          <button
            type="button"
            onClick={() => void onDownload()}
            className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
          >
            <Download className="h-3.5 w-3.5" />
            Baixar agora
          </button>
        )}

        {updateState.status === 'downloaded' && (
          <button
            type="button"
            onClick={() => void onInstall()}
            className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Reiniciar e atualizar
          </button>
        )}

        {updateState.status !== 'downloading' && (
          <button
            type="button"
            onClick={() => onDismiss(targetVersion || 'current')}
            aria-label="Adiar aviso de atualização"
            className="flex h-7 w-7 items-center justify-center rounded-md text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
            title="Lembrar depois"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
