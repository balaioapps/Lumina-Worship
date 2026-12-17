import { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex h-10 w-full items-center gap-3 rounded-lg border border-[#222B36] bg-[#11161D] px-3 text-sm font-medium text-[#CBD5E1] transition-colors hover:bg-[#171E27] hover:text-white whitespace-nowrap"
      >
        <Download className="h-4 w-4 shrink-0 text-emerald-400" />
        Instalar App Offline
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex h-10 w-full items-center gap-3 rounded-lg border border-[#222B36] bg-[#11161D] px-3 text-sm font-medium text-[#CBD5E1] transition-colors hover:bg-[#171E27] hover:text-white whitespace-nowrap"
        >
          <Download className="h-4 w-4 shrink-0 text-emerald-400" />
          Instalar no iPad / iOS
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-sm rounded-xl border border-[#222B36] bg-[#11161D] p-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Instalar no iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#8A96A6] hover:bg-[#171E27] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-xs leading-relaxed text-[#CBD5E1]">
                <li>1. Toque no botão Compartilhar na barra do Safari.</li>
                <li>2. Role a lista e toque em Adicionar à Tela de Início.</li>
                <li>3. Abra pelo ícone criado para usar em tela cheia e offline.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 h-9 w-full rounded-lg bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-[#1B160C] px-3.5 py-2 text-xs font-medium text-amber-200 shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
      <span>Modo Offline — usando acervo e cache local</span>
    </div>
  );
}
