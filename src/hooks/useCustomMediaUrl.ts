import { useEffect, useState } from 'react';
import { isStudioAssetId, resolveStudioAssetUrl } from '../data/studioAssetPack';
import {
  loadCustomMediaMeta,
  loadCustomMediaObjectUrl,
  loadPresentationMediaMeta,
} from '../lib/mediaStorage';

export function useCustomMediaUrl(customMediaId: string | null) {
  const bundledUrl = isStudioAssetId(customMediaId) ? resolveStudioAssetUrl(customMediaId) : null;

  const [resolved, setResolved] = useState<{
    url: string | null;
    kind: 'image' | 'video' | null;
  }>(() => ({
    url: bundledUrl,
    kind: bundledUrl ? 'image' : null,
  }));

  useEffect(() => {
    if (!customMediaId) {
      setResolved({ url: null, kind: null });
      return;
    }

    if (isStudioAssetId(customMediaId)) {
      const url = resolveStudioAssetUrl(customMediaId);
      setResolved({ url, kind: url ? 'image' : null });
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

  if (bundledUrl) {
    return { url: bundledUrl, kind: 'image' as const };
  }

  return resolved;
}
