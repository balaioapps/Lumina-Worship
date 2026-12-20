import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  DownloadCloud,
  ExternalLink,
  Monitor,
  MonitorOff,
  Radio,
} from 'lucide-react';
import type {
  DesktopDisplay,
  DesktopOutputStatus,
  DesktopUpdateState,
} from '../../types/desktop';
import { DesktopUpdaterModal } from './DesktopUpdaterModal';

interface DesktopOutputsControlProps {
  projectorUrl: string;
  stageUrl: string;
  isBasicMode?: boolean;
  showStageOutput?: boolean;
  showUpdates?: boolean;
  collapsed?: boolean;
}

export function DesktopOutputsControl({
  projectorUrl,
  stageUrl,
  isBasicMode = false,
  showStageOutput,
  showUpdates,
  collapsed = false,
}: DesktopOutputsControlProps) {
  const canShowStage = showStageOutput ?? !isBasicMode;
  const canShowUpdates = showUpdates ?? !isBasicMode;
  const desktop = typeof window !== 'undefined' ? window.luminaDesktop : undefined;
  const isDesktop = Boolean(desktop?.isDesktop);

  const [displays, setDisplays] = useState<DesktopDisplay[]>([]);
  const [selectedProjectorId, setSelectedProjectorId] = useState<number | undefined>(undefined);
  const [selectedStageId, setSelectedStageId] = useState<number | undefined>(undefined);
  const [status, setStatus] = useState<DesktopOutputStatus>({
    projectorOpen: false,
    stageOpen: false,
    projectorDisplayId: null,
    stageDisplayId: null,
  });
  const [updateState, setUpdateState] = useState<DesktopUpdateState>({
    status: 'unconfigured',
    currentVersion: '1.0.0',
    repo: '',
    hasToken: false,
    isPortable: false,
  });
  const [showUpdaterModal, setShowUpdaterModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState<'projector' | 'stage' | null>(null);

  useEffect(() => {
    if (!desktop) return;

    const applyDisplays = (list: DesktopDisplay[]) => {
      setDisplays(list);
      const externals = list.filter((d) => !d.isPrimary);
      const defaultProj = externals[0] ?? list[0];
      const defaultStage = externals[1] ?? externals[0] ?? list[0];

      setSelectedProjectorId((prev) =>
        prev && list.some((d) => d.id === prev) ? prev : defaultProj?.id
      );
      setSelectedStageId((prev) =>
        prev && list.some((d) => d.id === prev) ? prev : defaultStage?.id
      );
    };

    void desktop.getDisplays().then(applyDisplays);
    void desktop.getOutputs().then(setStatus);
    void desktop.getUpdateState?.().then((s) => {
      if (s) setUpdateState(s);
    });

    const unsubDisplays = desktop.onDisplaysChanged(applyDisplays);
    const unsubOutputs = desktop.onOutputsChanged(setStatus);
    const unsubUpdater = desktop.onUpdateStateChanged?.(setUpdateState);

    return () => {
      unsubDisplays();
      unsubOutputs();
      unsubUpdater?.();
    };
  }, [desktop]);

  const copyScreenUrl = async (kind: 'projector' | 'stage') => {
    try {
      await navigator.clipboard.writeText(kind === 'projector' ? projectorUrl : stageUrl);
      setCopiedLink(kind);
      window.setTimeout(() => setCopiedLink(null), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  if (isDesktop && desktop) {
    const hasUpdateReady =
      updateState.status === 'available' || updateState.status === 'downloaded';

    if (collapsed) {
      return (
        <>
          <div className="flex flex-col items-center gap-2 border-t border-studio-border p-2.5">
            <button
              type="button"
              onClick={() =>
                void (status.projectorOpen
                  ? desktop.closeOutput('projector')
                  : desktop.openOutput('projector', selectedProjectorId)
                ).then(setStatus)
              }
              title={
                status.projectorOpen
                  ? 'Fechar Projetor (F5)'
                  : 'Projetar no 2º Monitor (F5)'
              }
              className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                status.projectorOpen
                  ? 'border border-rose-500/60 bg-rose-600/20 text-rose-800 dark:text-rose-200 hover:bg-rose-600/30'
                  : 'bg-blue-600 text-white hover:bg-blue-500'
              }`}
            >
              {status.projectorOpen ? (
                <MonitorOff className="h-4 w-4" />
              ) : (
                <Monitor className="h-4 w-4" />
              )}
            </button>

            {canShowStage && (
              <button
                type="button"
                onClick={() =>
                  void (status.stageOpen
                    ? desktop.closeOutput('stage')
                    : desktop.openOutput('stage', selectedStageId)
                  ).then(setStatus)
                }
                title={status.stageOpen ? 'Fechar Retorno Palco' : 'Abrir Retorno de Palco'}
                className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                  status.stageOpen
                    ? 'border-amber-500/60 bg-amber-600/20 text-amber-900 dark:text-amber-200 hover:bg-amber-600/30'
                    : 'border-studio-border bg-studio-surface text-amber-400 hover:bg-studio-elevated'
                }`}
              >
                <Radio className="h-4 w-4" />
              </button>
            )}

            {(canShowUpdates || hasUpdateReady) && (
              <button
                type="button"
                onClick={() => setShowUpdaterModal(true)}
                title={`Atualizações (v${updateState.currentVersion})`}
                className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                  hasUpdateReady
                    ? 'border-blue-500/60 bg-blue-500/15 text-blue-700 dark:text-blue-300 hover:bg-blue-500/25'
                    : 'border-studio-border bg-studio-surface text-studio-muted hover:bg-studio-elevated hover:text-studio-text'
                }`}
              >
                <DownloadCloud className="h-4 w-4" />
              </button>
            )}
          </div>

          {showUpdaterModal && (
            <DesktopUpdaterModal
              updateState={updateState}
              onUpdateState={setUpdateState}
              onClose={() => setShowUpdaterModal(false)}
            />
          )}
        </>
      );
    }

    return (
      <>
        <div className="border-t border-studio-border p-3.5 space-y-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-studio-muted">Monitores Detectados</span>
            <span className="font-mono text-studio-subtle tabular-nums">{displays.length} tela(s)</span>
          </div>

          {/* Projector Native Display Selector */}
          <div className="space-y-1.5">
            <label className="block text-[11px] text-studio-muted">Saída do Projetor</label>
            <select
              value={selectedProjectorId ?? ''}
              onChange={(e) => setSelectedProjectorId(Number(e.target.value))}
              className="h-8 w-full rounded-lg border border-studio-border bg-studio-surface px-2 text-xs text-studio-body focus:border-blue-500 focus:outline-none"
            >
              {displays.map((d) => (
                <option key={d.id} value={d.id}>
                  Monitor {d.index} · {d.isPrimary ? 'Principal' : 'Externo'} ({d.width}×{d.height})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                void (status.projectorOpen
                  ? desktop.closeOutput('projector')
                  : desktop.openOutput('projector', selectedProjectorId)
                ).then(setStatus)
              }
              className={`flex h-9 w-full items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                status.projectorOpen
                  ? 'border border-rose-500/60 bg-rose-600/20 text-rose-800 dark:text-rose-200 hover:bg-rose-600/30'
                  : 'bg-blue-600 text-white hover:bg-blue-500'
              }`}
            >
              {status.projectorOpen ? (
                <>
                  <MonitorOff className="h-3.5 w-3.5" />
                  Fechar Projetor
                </>
              ) : (
                <>
                  <Monitor className="h-3.5 w-3.5" />
                  Projetar no Monitor
                </>
              )}
            </button>
          </div>

          {/* Stage Return Native Display Selector (Advanced Mode only) */}
          {canShowStage && (
            <div className="space-y-1.5 border-t border-studio-border-subtle pt-2.5">
              <label className="block text-[11px] text-studio-muted">Retorno de Palco</label>
              <select
                value={selectedStageId ?? ''}
                onChange={(e) => setSelectedStageId(Number(e.target.value))}
                className="h-8 w-full rounded-lg border border-studio-border bg-studio-surface px-2 text-xs text-studio-body focus:border-amber-500 focus:outline-none"
              >
                {displays.map((d) => (
                  <option key={d.id} value={d.id}>
                    Monitor {d.index} · {d.isPrimary ? 'Principal' : 'Externo'} ({d.width}×{d.height})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() =>
                  void (status.stageOpen
                    ? desktop.closeOutput('stage')
                    : desktop.openOutput('stage', selectedStageId)
                  ).then(setStatus)
                }
                className={`flex h-9 w-full items-center justify-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  status.stageOpen
                    ? 'border-amber-500/60 bg-amber-600/20 text-amber-900 dark:text-amber-200 hover:bg-amber-600/30'
                    : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated'
                }`}
              >
                <Radio className="h-3.5 w-3.5 text-amber-400" />
                {status.stageOpen ? 'Fechar Palco' : 'Abrir Retorno Palco'}
              </button>
            </div>
          )}

          {/* GitHub Auto-Update Trigger (always shown in Advanced, or in Basic only when update is ready) */}
          {(canShowUpdates || hasUpdateReady) && (
            <div className="border-t border-studio-border-subtle pt-2.5">
              <button
                type="button"
                onClick={() => setShowUpdaterModal(true)}
                className={`flex h-9 w-full items-center justify-between rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  hasUpdateReady
                    ? 'border-blue-500/60 bg-blue-500/15 text-blue-800 dark:text-blue-200 hover:bg-blue-500/25'
                    : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated hover:text-studio-text'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <DownloadCloud
                    className={`h-3.5 w-3.5 shrink-0 ${hasUpdateReady ? 'text-blue-400' : 'text-studio-muted'}`}
                  />
                  {updateState.status === 'downloaded'
                    ? `Instalar v${updateState.availableVersion}`
                    : updateState.status === 'available'
                      ? `Nova v${updateState.availableVersion}`
                      : updateState.status === 'downloading'
                        ? `Baixando ${updateState.downloadPercent ?? 0}%`
                        : 'Atualizações'}
                </span>
                <span className="font-mono text-[10px] text-studio-muted tabular-nums">
                  v{updateState.currentVersion}
                </span>
              </button>
            </div>
          )}
        </div>

        {showUpdaterModal && (
          <DesktopUpdaterModal
            updateState={updateState}
            onUpdateState={setUpdateState}
            onClose={() => setShowUpdaterModal(false)}
          />
        )}
      </>
    );
  }

  // Standard Web Browser mode (2nd monitor via dedicated clean tab/window)
  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-2 border-t border-studio-border p-2.5">
        <a
          href={projectorUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Abrir Projetor em nova aba (2º Monitor)"
          className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-white transition-colors hover:bg-blue-500"
        >
          <Monitor className="h-4 w-4" />
        </a>
        {canShowStage && (
          <a
            href={stageUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Abrir Retorno de Palco em nova aba"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-studio-border bg-studio-surface text-amber-400 transition-colors hover:bg-studio-elevated"
          >
            <Radio className="h-4 w-4" />
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="border-t border-studio-border p-3.5 space-y-2.5">
      <div className="text-[11px] font-medium text-studio-muted">Telas de Saída (2º Monitor)</div>

      <div className="flex items-center gap-1.5">
        <a
          href={projectorUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-9 flex-1 items-center justify-between rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap"
        >
          <span className="flex items-center gap-2">
            <Monitor className="h-3.5 w-3.5" />
            Abrir Projetor
          </span>
          <ExternalLink className="h-3 w-3 opacity-80" />
        </a>
        <button
          type="button"
          onClick={() => void copyScreenUrl('projector')}
          title="Copiar link da tela do projetor"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text"
        >
          {copiedLink === 'projector' ? (
            <Check className="h-3.5 w-3.5 text-blue-400" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {canShowStage && (
        <div className="flex items-center gap-1.5">
          <a
            href={stageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-9 flex-1 items-center justify-between rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-medium text-studio-body transition-colors hover:bg-studio-elevated whitespace-nowrap"
          >
            <span className="flex items-center gap-2">
              <Radio className="h-3.5 w-3.5 text-amber-400" />
              Retorno Palco
            </span>
            <ExternalLink className="h-3 w-3 opacity-70" />
          </a>
          <button
            type="button"
            onClick={() => void copyScreenUrl('stage')}
            title="Copiar link do retorno de palco"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text"
          >
            {copiedLink === 'stage' ? (
              <Check className="h-3.5 w-3.5 text-blue-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      )}

      <p className="pt-1 text-[11px] leading-relaxed text-studio-subtle">
        Arraste a janela do Projetor para o 2º monitor e clique em Tela Cheia. Atalhos: ↑/↓, C, B, L.
      </p>
    </div>
  );
}
