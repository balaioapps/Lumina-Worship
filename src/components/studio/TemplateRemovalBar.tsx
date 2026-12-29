import { CheckSquare, FileDown, Loader2, Trash2, X } from 'lucide-react';

interface TemplateRemovalBarProps {
  selectedCount: number;
  visibleCount: number;
  exporting: boolean;
  statusMessage: { kind: 'ok' | 'err'; text: string } | null;
  onSelectVisible: () => void;
  onClear: () => void;
  onExit: () => void;
  onExportPdf: () => void;
  compact?: boolean;
}

export function TemplateRemovalBar({
  selectedCount,
  visibleCount,
  exporting,
  statusMessage,
  onSelectVisible,
  onClear,
  onExit,
  onExportPdf,
  compact = false,
}: TemplateRemovalBarProps) {
  return (
    <div
      className={`sticky top-0 z-20 rounded-xl border border-rose-500/40 bg-rose-950/90 text-rose-50 shadow-lg backdrop-blur-md ${
        compact ? 'p-2' : 'p-2.5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-rose-500 text-white">
            <Trash2 className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold leading-tight text-white tabular-nums">
              Selecionar p/ remover ({selectedCount})
            </div>
            <div className="truncate text-[10px] leading-tight text-rose-200/80">
              Toque nos modelos que não gostou e gere o PDF
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {visibleCount > 0 && (
            <button
              type="button"
              onClick={onSelectVisible}
              title="Marcar todos os modelos visíveis nesta lista"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-400/30 bg-rose-900/50 px-2 text-[11px] font-semibold text-rose-100 hover:bg-rose-800/70"
            >
              <CheckSquare className="h-3.5 w-3.5" />
              Visíveis
            </button>
          )}
          <button
            type="button"
            disabled={selectedCount === 0 || exporting}
            onClick={onClear}
            className="inline-flex h-8 items-center rounded-lg border border-rose-400/30 bg-rose-900/40 px-2 text-[11px] font-semibold text-rose-100 hover:bg-rose-800/70 disabled:opacity-40"
          >
            Limpar
          </button>
          <button
            type="button"
            disabled={selectedCount === 0 || exporting}
            onClick={onExportPdf}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-rose-500 px-2.5 text-[11px] font-bold text-white shadow-sm hover:bg-rose-400 disabled:opacity-45 tabular-nums"
          >
            {exporting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Gerando PDF...
              </>
            ) : (
              <>
                <FileDown className="h-3.5 w-3.5" />
                Gerar PDF ({selectedCount})
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onExit}
            aria-label="Sair do modo seleção para remoção"
            title="Sair do modo seleção"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-400/25 bg-black/25 text-rose-200 hover:bg-black/45 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`mt-2 rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
            statusMessage.kind === 'ok'
              ? 'bg-emerald-500/20 text-emerald-100'
              : 'bg-amber-500/20 text-amber-100'
          }`}
        >
          {statusMessage.text}
        </div>
      )}
    </div>
  );
}
