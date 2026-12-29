import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  downloadExtraTemplatesOffline,
  getExtraOfflineTemplatesProgress,
  getOfflineTemplatesProgress,
  getSnapshotExtraOfflineTemplatesProgress,
  getSnapshotOfflineTemplatesProgress,
  scheduleOfflineTemplatesWarmup,
  subscribeExtraOfflineTemplatesProgress,
  subscribeOfflineTemplatesProgress,
  warmAllTemplatesForOffline,
  type ExtraOfflineTemplatesProgress,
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

export function useExtraTemplatesOfflineStatus() {
  const [progress, setProgress] = useState<ExtraOfflineTemplatesProgress>(() =>
    getSnapshotExtraOfflineTemplatesProgress()
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );

  useEffect(() => {
    const unsubscribe = subscribeExtraOfflineTemplatesProgress(setProgress);
    void getExtraOfflineTemplatesProgress();

    const onOnline = () => {
      setIsOnline(true);
      void getExtraOfflineTemplatesProgress();
    };
    const onOffline = () => {
      setIsOnline(false);
      void getExtraOfflineTemplatesProgress();
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      unsubscribe();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const cachedSlugSet = useMemo(() => new Set(progress.cachedSlugs), [progress.cachedSlugs]);

  const downloadExtraOffline = useCallback((slugs?: string[]) => {
    void downloadExtraTemplatesOffline(slugs);
  }, []);

  return {
    ...progress,
    cachedSlugSet,
    isOnline,
    downloadExtraOffline,
  };
}
