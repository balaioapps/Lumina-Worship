import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );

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

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex shrink-0 items-center justify-center gap-1.5 border-b border-amber-500/30 bg-amber-500/12 px-3 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">
        Modo offline — fontes, templates e artes salvas funcionam no aparelho
      </span>
    </div>
  );
}
