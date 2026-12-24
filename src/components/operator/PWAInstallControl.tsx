import { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex h-10 w-full items-center gap-3 rounded-lg border border-studio-border bg-studio-surface px-3 text-sm font-medium text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text whitespace-nowrap"
      >
        <Download className="h-4 w-4 shrink-0 text-blue-400" />
        Instalar App Offline
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="flex h-10 w-full items-center gap-3 rounded-lg border border-studio-border bg-studio-surface px-3 text-sm font-medium text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text whitespace-nowrap"
      >
        <Download className="h-4 w-4 shrink-0 text-blue-400" />
        {isIOS ? 'Instalar no iPad / iOS' : 'Como Instalar App'}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-xl border border-studio-border bg-studio-surface p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-studio-text">
                {isIOS ? 'Instalar no iPhone / iPad' : 'Instalar App Offline'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fechar"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-3 space-y-2 text-xs leading-relaxed text-studio-body">
                <li>1. Toque no botão Compartilhar na barra do Safari.</li>
                <li>2. Role a lista e toque em Adicionar à Tela de Início.</li>
                <li>3. Abra pelo ícone criado para usar em tela cheia e offline.</li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-xs leading-relaxed text-studio-body">
                <li>1. Abra o menu do navegador (⋮ no Chrome/Android ou ícone na barra do Edge/Chrome).</li>
                <li>2. Toque em Instalar aplicativo ou Adicionar à tela inicial.</li>
                <li>3. Abra pelo atalho criado para usar em tela cheia e offline.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 h-9 w-full rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/12 px-3.5 py-2 text-xs font-medium text-amber-900 dark:text-amber-200 shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
      <span>Modo Offline — usando acervo e cache local</span>
    </div>
  );
}
