import { Keyboard, X } from 'lucide-react';

interface ShortcutsHelpModalProps {
  open: boolean;
  onClose: () => void;
}

export const NAVIGATION_SHORTCUTS = [
  { keys: ['↓', '→', 'PgDn'], label: 'Avançar para o próximo slide' },
  { keys: ['↑', '←', 'PgUp'], label: 'Voltar para o slide anterior' },
  { keys: ['1', '–', '9'], label: 'Saltar direto para o slide 1 a 9 da projeção ativa' },
  { keys: ['Alt + 1', '–', '9'], label: 'Saltar direto para a seção da música (Verso, Refrão, Ponte)' },
  { keys: ['Esc'], label: 'Fechar janelas, sair do palco ou da prévia expandida' },
];

export const OUTPUT_SHORTCUTS = [
  { keys: ['F5'], label: 'Abrir ou fechar a tela do Projetor no 2º monitor' },
  { keys: ['Ctrl + K'], label: 'Abrir Busca Rápida Global (músicas, Bíblia e comandos)' },
  { keys: ['P'], label: 'Projetar tela de Ofertas / PIX em 1 toque' },
  { keys: ['B'], label: 'Tela Preta (Blackout) no projetor' },
  { keys: ['C'], label: 'Limpar Texto (manter somente o fundo visual)' },
  { keys: ['L'], label: 'Tela de Espera / Logo da igreja' },
  { keys: ['?'], label: 'Abrir ou fechar este guia de atalhos' },
];

export const EMET_PC_SHORTCUTS = [
  { keys: ['Ctrl + K'], label: 'Busca unificada (versículo, Strong, esboço, série ou Spurgeon)' },
  { keys: ['→', 'Espaço', 'PgDn'], label: 'Próximo bloco no Modo Púlpito' },
  { keys: ['←', 'PgUp'], label: 'Bloco anterior no Modo Púlpito' },
  { keys: ['Esc'], label: 'Fechar busca rápida, prévia ou sair do Modo Púlpito' },
];

export function ShortcutsHelpModal({ open, onClose }: ShortcutsHelpModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Atalhos de teclado"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-panel shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-studio-border px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600/20 text-blue-400">
              <Keyboard className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-studio-text">Atalhos de Operação Ao Vivo</h2>
              <p className="text-xs text-studio-muted">
                Disponíveis sempre que nenhum campo de texto estiver em edição.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar atalhos"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-2">
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-studio-muted">
              Navegação de Slides
            </h3>
            <div className="divide-y divide-studio-border-subtle">
              {NAVIGATION_SHORTCUTS.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-xs text-studio-body">{row.label}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    {row.keys.map((k, idx) =>
                      k === '–' ? (
                        <span key={idx} className="text-xs text-studio-subtle">
                          –
                        </span>
                      ) : (
                        <kbd
                          key={k}
                          className="rounded border border-studio-border bg-studio-bg px-1.5 py-0.5 font-mono text-[11px] font-semibold text-studio-text tabular-nums"
                        >
                          {k}
                        </kbd>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-studio-muted">
              Telão & Busca Rápida
            </h3>
            <div className="divide-y divide-studio-border-subtle">
              {OUTPUT_SHORTCUTS.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-xs text-studio-body">{row.label}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    {row.keys.map((k) => (
                      <kbd
                        key={k}
                        className="rounded border border-studio-border bg-studio-bg px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-300 tabular-nums"
                      >
                        {k}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-studio-border bg-studio-bg px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-lg border border-studio-border bg-studio-surface px-4 text-xs font-medium text-studio-text hover:bg-studio-elevated"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
