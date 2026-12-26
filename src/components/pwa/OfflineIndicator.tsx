import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useOfflineTemplatesStatus } from '../../hooks/useOfflineTemplatesStatus';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const { cachedPacks, totalPacks, ready } = useOfflineTemplatesStatus(true);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  const statusText = ready
    ? `Modo offline — fontes, ${totalPacks} modelos PSD e artes funcionam no aparelho`
    : `Modo offline — ${cachedPacks}/${totalPacks} modelos PSD e artes salvas no aparelho`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex shrink-0 items-center justify-center gap-1.5 border-b border-amber-500/30 bg-amber-500/12 px-3 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{statusText}</span>
    </div>
  );
}
