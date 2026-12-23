import { useState } from 'react';
import { Download, PlusSquare, Share, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  label?: string;
}

export function PWAInstallButton({
  compact = false,
  label = 'Instalar App',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [iosModalOpen, setIosModalOpen] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleClick = () => {
    if (isIOS && !isInstallable) {
      setIosModalOpen(true);
      return;
    }
    void install();
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-blue-500/45 bg-blue-600/15 px-2.5 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-600/25 dark:text-blue-300'
            : 'inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-500'
        }
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span className="whitespace-nowrap">
          {isIOS && !isInstallable ? 'Instalar no iPhone' : label}
        </span>
      </button>

      {iosModalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-3 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-pwa-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-studio-border bg-studio-surface p-4 text-studio-text shadow-2xl">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 id="ios-pwa-title" className="text-sm font-bold text-studio-text">
                Instalar na Tela de Início (iPhone/iPad)
              </h3>
              <button
                type="button"
                onClick={() => setIosModalOpen(false)}
                aria-label="Fechar"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-studio-muted hover:bg-studio-elevated"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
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
                funcionará sem internet.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setIosModalOpen(false)}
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
