import { useState } from 'react';
import { Download, MoreVertical, PlusSquare, Share, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  iconOnly?: boolean;
  showFallbackGuide?: boolean;
  label?: string;
}

export function PWAInstallButton({
  compact = false,
  iconOnly = false,
  showFallbackGuide = false,
  label = 'Instalar App',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS && !showFallbackGuide)) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install().then((accepted) => {
        if (!accepted && !isInstalled) return;
      });
      return;
    }
    setGuideOpen(true);
  };

  const ariaLabel = isIOS && !isInstallable ? 'Instalar no iPhone ou iPad' : label;

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label={ariaLabel}
        title={ariaLabel}
        className={
          iconOnly
            ? 'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-500/40 bg-blue-600/12 text-blue-600 transition-colors hover:bg-blue-600/20 dark:text-blue-300'
            : compact
              ? 'inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-blue-500/45 bg-blue-600/15 px-2.5 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-600/25 dark:text-blue-300'
              : 'inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-500'
        }
      >
        <Download className={iconOnly ? 'h-4 w-4 shrink-0' : 'h-3.5 w-3.5 shrink-0'} />
        {!iconOnly && (
          <span className="whitespace-nowrap">
            {isIOS && !isInstallable ? 'Instalar no iPhone' : label}
          </span>
        )}
      </button>

      {guideOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-3 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-studio-border bg-studio-surface p-4 text-studio-text shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 id="pwa-install-guide-title" className="text-sm font-bold text-studio-text">
                {isIOS
                  ? 'Instalar na Tela de Início (iPhone/iPad)'
                  : 'Instalar o app no dispositivo'}
              </h3>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Fechar"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-studio-muted hover:bg-studio-elevated"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs text-studio-body">
                <li className="flex items-start gap-2.5 rounded-xl border border-studio-border bg-studio-bg p-2.5">
                  <Share className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
                  <span>
                    1. Toque no botão <strong>Compartilhar</strong> na barra inferior ou superior do
                    Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl border border-studio-border bg-studio-bg p-2.5">
                  <PlusSquare className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
                  <span>
                    2. Role as opções e toque em <strong>Adicionar à Tela de Início</strong>.
                  </span>
                </li>
                <li className="rounded-xl border border-studio-border bg-studio-bg p-2.5">
                  3. Toque em <strong>Adicionar</strong>. O Lumina Studio abrirá em tela cheia e
                  funcionará offline.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-studio-body">
                <li className="flex items-start gap-2.5 rounded-xl border border-studio-border bg-studio-bg p-2.5">
                  <MoreVertical className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
                  <span>
                    1. Abra o menu do navegador (<strong>⋮</strong> no Chrome/Android ou ícone de
                    instalação na barra de endereço no desktop).
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl border border-studio-border bg-studio-bg p-2.5">
                  <Download className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
                  <span>
                    2. Selecione <strong>Instalar aplicativo</strong> ou{' '}
                    <strong>Adicionar à tela inicial</strong>.
                  </span>
                </li>
                <li className="rounded-xl border border-studio-border bg-studio-bg p-2.5">
                  3. Confirme para abrir em tela cheia com funcionamento offline.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="mt-4 flex h-11 w-full items-center justify-center rounded-xl bg-blue-600 text-xs font-semibold text-white"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
