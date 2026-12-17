import { useEffect, useState } from 'react';
import {
  loadCustomMediaMeta,
  loadCustomMediaObjectUrl,
  loadPresentationMediaMeta,
} from '../lib/mediaStorage';

export function useCustomMediaUrl(customMediaId: string | null) {
  const [resolved, setResolved] = useState<{
    url: string | null;
    kind: 'image' | 'video' | null;
  }>({ url: null, kind: null });

  useEffect(() => {
    if (!customMediaId) {
      setResolved({ url: null, kind: null });
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;

    const bgMeta = loadCustomMediaMeta().find((m) => m.id === customMediaId);
    const presMeta = bgMeta ? undefined : loadPresentationMediaMeta().find((m) => m.id === customMediaId);
    const kind = bgMeta?.kind ?? presMeta?.kind ?? 'image';

    void loadCustomMediaObjectUrl(customMediaId).then((url) => {
      if (cancelled) {
        if (url) URL.revokeObjectURL(url);
        return;
      }
      createdUrl = url;
      setResolved({ url, kind: url ? kind : null });
    });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [customMediaId]);

  return resolved;
}
