import { useEffect, useState } from 'react';
import { isStudioAssetId, resolveStudioAssetUrl } from '../data/studioAssetPack';
import {
  loadCustomMediaMeta,
  loadCustomMediaObjectUrl,
  loadPresentationMediaMeta,
} from '../lib/mediaStorage';

type RemoteAssetResolver = (
  mediaId: string
) => Promise<{ url: string; kind: 'image' | 'video' } | null>;

let activeRemoteAssetResolver: RemoteAssetResolver | null = null;
const remoteAssetListeners = new Set<() => void>();

export function setRemoteAssetResolver(resolver: RemoteAssetResolver | null): void {
  activeRemoteAssetResolver = resolver;
  for (const listener of remoteAssetListeners) {
    listener();
  }
}

export function useCustomMediaUrl(customMediaId: string | null) {
  const bundledUrl = isStudioAssetId(customMediaId) ? resolveStudioAssetUrl(customMediaId) : null;
  const [resolverVersion, setResolverVersion] = useState(0);

  useEffect(() => {
    const onChange = () => setResolverVersion((v) => v + 1);
    remoteAssetListeners.add(onChange);
    return () => {
      remoteAssetListeners.delete(onChange);
    };
  }, []);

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
    let retryTimer: number | null = null;

    if (activeRemoteAssetResolver) {
      const resolver = activeRemoteAssetResolver;
      const attempt = async (triesLeft: number) => {
        const res = await resolver(customMediaId).catch(() => null);
        if (cancelled) return;
        if (res) {
          setResolved({ url: res.url, kind: res.kind });
        } else if (triesLeft > 0) {
          retryTimer = window.setTimeout(() => void attempt(triesLeft - 1), 650);
        }
      };
      void attempt(5);
      return () => {
        cancelled = true;
        if (retryTimer !== null) window.clearTimeout(retryTimer);
      };
    }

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
  }, [customMediaId, resolverVersion]);

  if (bundledUrl) {
    return { url: bundledUrl, kind: 'image' as const };
  }

  return resolved;
}
