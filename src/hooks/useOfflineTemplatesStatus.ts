import { useCallback, useEffect, useState } from 'react';
import {
  getOfflineTemplatesProgress,
  getSnapshotOfflineTemplatesProgress,
  scheduleOfflineTemplatesWarmup,
  subscribeOfflineTemplatesProgress,
  warmAllTemplatesForOffline,
  type OfflineTemplatesProgress,
} from '../lib/studioTemplateBundleLoader';

export function useOfflineTemplatesStatus(autoSchedule = false) {
  const [progress, setProgress] = useState<OfflineTemplatesProgress>(() =>
    getSnapshotOfflineTemplatesProgress()
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );

  useEffect(() => {
    const unsubscribe = subscribeOfflineTemplatesProgress(setProgress);
    void getOfflineTemplatesProgress();
    if (autoSchedule) {
      scheduleOfflineTemplatesWarmup();
    }

    const onOnline = () => {
      setIsOnline(true);
      void getOfflineTemplatesProgress();
    };
    const onOffline = () => {
      setIsOnline(false);
      void getOfflineTemplatesProgress();
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      unsubscribe();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [autoSchedule]);

  const downloadAllOffline = useCallback(() => {
    void warmAllTemplatesForOffline();
  }, []);

  return {
    ...progress,
    isOnline,
    downloadAllOffline,
  };
}
