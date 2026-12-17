import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Monitor, MonitorOff, Radio } from 'lucide-react';
import type { DesktopDisplay, DesktopOutputStatus } from '../../types/desktop';

interface DesktopOutputsControlProps {
  projectorUrl: string;
  stageUrl: string;
}

export function DesktopOutputsControl({ projectorUrl, stageUrl }: DesktopOutputsControlProps) {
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

    const unsubDisplays = desktop.onDisplaysChanged(applyDisplays);
    const unsubOutputs = desktop.onOutputsChanged(setStatus);

    return () => {
      unsubDisplays();
      unsubOutputs();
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
    return (
      <div className="border-t border-[#222B36] p-3.5 space-y-3">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-medium text-[#8A96A6]">Monitores Detectados</span>
          <span className="font-mono text-[#64748B] tabular-nums">{displays.length} tela(s)</span>
        </div>

        {/* Projector Native Display Selector */}
        <div className="space-y-1.5">
          <label className="block text-[11px] text-[#8A96A6]">Saída do Projetor</label>
          <select
            value={selectedProjectorId ?? ''}
            onChange={(e) => setSelectedProjectorId(Number(e.target.value))}
            className="h-8 w-full rounded-lg border border-[#222B36] bg-[#11161D] px-2 text-xs text-[#E2E8F0] focus:border-emerald-500 focus:outline-none"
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
                ? 'border border-rose-500/60 bg-rose-600/20 text-rose-200 hover:bg-rose-600/30'
                : 'bg-emerald-600 text-white hover:bg-emerald-500'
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

        {/* Stage Return Native Display Selector */}
        <div className="space-y-1.5 border-t border-[#1A212C] pt-2.5">
          <label className="block text-[11px] text-[#8A96A6]">Retorno de Palco</label>
          <select
            value={selectedStageId ?? ''}
            onChange={(e) => setSelectedStageId(Number(e.target.value))}
            className="h-8 w-full rounded-lg border border-[#222B36] bg-[#11161D] px-2 text-xs text-[#E2E8F0] focus:border-amber-500 focus:outline-none"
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
                ? 'border-amber-500/60 bg-amber-600/20 text-amber-200 hover:bg-amber-600/30'
                : 'border-[#222B36] bg-[#11161D] text-[#E2E8F0] hover:bg-[#171E27]'
            }`}
          >
            <Radio className="h-3.5 w-3.5 text-amber-400" />
            {status.stageOpen ? 'Fechar Palco' : 'Abrir Retorno Palco'}
          </button>
        </div>

        <p className="text-[11px] leading-relaxed text-[#64748B]">
          Atalhos: ↑/↓ slides · C limpar · B tela preta · L espera.
        </p>
      </div>
    );
  }

  // Standard Web Browser mode (2nd monitor via dedicated clean tab/window)
  return (
    <div className="border-t border-[#222B36] p-3.5 space-y-2.5">
      <div className="text-[11px] font-medium text-[#8A96A6]">Telas de Saída (2º Monitor)</div>

      <div className="flex items-center gap-1.5">
        <a
          href={projectorUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-9 flex-1 items-center justify-between rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap"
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
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#222B36] bg-[#11161D] text-[#8A96A6] hover:text-white"
        >
          {copiedLink === 'projector' ? (
            <Check className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <a
          href={stageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-9 flex-1 items-center justify-between rounded-lg border border-[#222B36] bg-[#11161D] px-3 text-xs font-medium text-[#E2E8F0] transition-colors hover:bg-[#171E27] whitespace-nowrap"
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
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#222B36] bg-[#11161D] text-[#8A96A6] hover:text-white"
        >
          {copiedLink === 'stage' ? (
            <Check className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      <p className="pt-1 text-[11px] leading-relaxed text-[#64748B]">
        Arraste a janela do Projetor para o 2º monitor e clique em Tela Cheia. Atalhos: ↑/↓, C, B, L.
      </p>
    </div>
  );
}
