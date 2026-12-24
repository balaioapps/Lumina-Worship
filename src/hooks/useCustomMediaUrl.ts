import { useEffect, useState } from 'react';
import {
  isStaticPublicAssetPath,
  isStudioAssetId,
  resolvePublicAssetUrl,
  resolveStudioAssetUrl,
} from '../data/studioAssetPack';
import {
  getCachedTemplateAssetUrl,
  isBundledStudioTemplatePath,
  loadTemplateAssetUrl,
} from '../lib/studioTemplateBundleLoader';
import {
  getCachedMediaKindById,
  loadMediaBlob,
  onMediaBlobChanged,
} from '../lib/mediaStorage';

type RemoteAssetResolver = (
  mediaId: string
) => Promise<{ url: string; kind: 'image' | 'video' } | null>;

let activeRemoteAssetResolver: RemoteAssetResolver | null = null;
const remoteAssetListeners = new Set<() => void>();

interface SharedMediaEntry {
  url: string;
  kind: 'image' | 'video';
  refCount: number;
  evictTimer: number | null;
  stale: boolean;
}

const IDLE_REVOKE_DELAY_MS = 5000;
const MAX_IDLE_ENTRIES = 16;
const sharedMediaCache = new Map<string, SharedMediaEntry>();
const inFlightMediaLoads = new Map<string, Promise<SharedMediaEntry | null>>();

function revokeEntryNow(id: string, entry: SharedMediaEntry) {
  if (entry.evictTimer !== null) {
    window.clearTimeout(entry.evictTimer);
    entry.evictTimer = null;
  }
  if (sharedMediaCache.get(id) === entry) {
    sharedMediaCache.delete(id);
  }
  try {
    URL.revokeObjectURL(entry.url);
  } catch {
    // ignore
  }
}

function pruneExcessIdleEntries() {
  let idleCount = 0;
  for (const entry of sharedMediaCache.values()) {
    if (entry.refCount === 0) idleCount += 1;
  }
  if (idleCount <= MAX_IDLE_ENTRIES) return;
  for (const [id, entry] of sharedMediaCache.entries()) {
    if (idleCount <= MAX_IDLE_ENTRIES) break;
    if (entry.refCount === 0) {
      revokeEntryNow(id, entry);
      idleCount -= 1;
    }
  }
}

function retainSharedEntry(entry: SharedMediaEntry) {
  if (entry.evictTimer !== null) {
    window.clearTimeout(entry.evictTimer);
    entry.evictTimer = null;
  }
  entry.refCount += 1;
}

function releaseSharedEntry(id: string, entry: SharedMediaEntry) {
  entry.refCount = Math.max(0, entry.refCount - 1);
  if (entry.refCount > 0) return;

  if (entry.stale || sharedMediaCache.get(id) !== entry) {
    revokeEntryNow(id, entry);
    return;
  }

  if (entry.evictTimer !== null) {
    window.clearTimeout(entry.evictTimer);
  }
  entry.evictTimer = window.setTimeout(() => {
    entry.evictTimer = null;
    if (entry.refCount === 0) {
      revokeEntryNow(id, entry);
    }
  }, IDLE_REVOKE_DELAY_MS);
  pruneExcessIdleEntries();
}

onMediaBlobChanged((id) => {
  const existing = sharedMediaCache.get(id);
  if (!existing) return;
  existing.stale = true;
  sharedMediaCache.delete(id);
  if (existing.refCount === 0) {
    revokeEntryNow(id, existing);
  }
});

async function loadSharedLocalMedia(id: string): Promise<SharedMediaEntry | null> {
  const cached = sharedMediaCache.get(id);
  if (cached && !cached.stale) {
    return cached;
  }

  const inflight = inFlightMediaLoads.get(id);
  if (inflight) {
    return inflight;
  }

  const loader = (async (): Promise<SharedMediaEntry | null> => {
    const blob = await loadMediaBlob(id);
    if (!blob) return null;
    const cachedKind = getCachedMediaKindById(id);
    const kind: 'image' | 'video' =
      cachedKind ?? (blob.type.startsWith('video/') ? 'video' : 'image');
    const url = URL.createObjectURL(blob);
    const entry: SharedMediaEntry = {
      url,
      kind,
      refCount: 0,
      evictTimer: null,
      stale: false,
    };
    const previous = sharedMediaCache.get(id);
    if (previous && previous !== entry) {
      previous.stale = true;
      if (previous.refCount === 0) revokeEntryNow(id, previous);
    }
    sharedMediaCache.set(id, entry);
    return entry;
  })().finally(() => {
    inFlightMediaLoads.delete(id);
  });

  inFlightMediaLoads.set(id, loader);
  return loader;
}

export function setRemoteAssetResolver(resolver: RemoteAssetResolver | null): void {
  activeRemoteAssetResolver = resolver;
  for (const listener of remoteAssetListeners) {
    listener();
  }
}

export function useCustomMediaUrl(customMediaId: string | null) {
  const isBundledTemplate = isBundledStudioTemplatePath(customMediaId);
  const cachedTemplateUrl = isBundledTemplate
    ? getCachedTemplateAssetUrl(customMediaId)
    : null;
  const staticPathUrl =
    !isBundledTemplate && isStaticPublicAssetPath(customMediaId)
      ? resolvePublicAssetUrl(customMediaId)
      : null;
  const bundledUrl =
    cachedTemplateUrl ??
    staticPathUrl ??
    (isStudioAssetId(customMediaId) ? resolveStudioAssetUrl(customMediaId) : null);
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
  }>(() => {
    if (bundledUrl) {
      return { url: bundledUrl, kind: 'image' };
    }
    if (customMediaId && !activeRemoteAssetResolver) {
      const hit = sharedMediaCache.get(customMediaId);
      if (hit && !hit.stale) {
        return { url: hit.url, kind: hit.kind };
      }
    }
    return { url: null, kind: null };
  });

  useEffect(() => {
    if (!customMediaId) {
      setResolved((prev) => (prev.url === null && prev.kind === null ? prev : { url: null, kind: null }));
      return;
    }

    if (isBundledTemplate) {
      if (cachedTemplateUrl) {
        setResolved((prev) =>
          prev.url === cachedTemplateUrl && prev.kind === 'image'
            ? prev
            : { url: cachedTemplateUrl, kind: 'image' }
        );
        return;
      }
      let cancelled = false;
      void loadTemplateAssetUrl(customMediaId).then((url) => {
        if (cancelled) return;
        setResolved({ url, kind: url ? 'image' : null });
      });
      return () => {
        cancelled = true;
      };
    }

    if (staticPathUrl) {
      setResolved({ url: staticPathUrl, kind: 'image' });
      return;
    }

    if (isStudioAssetId(customMediaId)) {
      const url = resolveStudioAssetUrl(customMediaId);
      setResolved({ url, kind: url ? 'image' : null });
      return;
    }

    let cancelled = false;
    let retainedEntry: SharedMediaEntry | null = null;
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

    const immediate = sharedMediaCache.get(customMediaId);
    if (immediate && !immediate.stale) {
      retainSharedEntry(immediate);
      retainedEntry = immediate;
      setResolved((prev) =>
        prev.url === immediate.url && prev.kind === immediate.kind
          ? prev
          : { url: immediate.url, kind: immediate.kind }
      );
      return () => {
        cancelled = true;
        if (retainedEntry) {
          releaseSharedEntry(customMediaId, retainedEntry);
          retainedEntry = null;
        }
      };
    }

    void loadSharedLocalMedia(customMediaId).then((entry) => {
      if (cancelled) {
        if (entry && entry.refCount === 0 && entry.evictTimer === null) {
          releaseSharedEntry(customMediaId, entry);
        }
        return;
      }
      if (!entry) {
        setResolved({ url: null, kind: null });
        return;
      }
      retainSharedEntry(entry);
      retainedEntry = entry;
      setResolved({ url: entry.url, kind: entry.kind });
    });

    return () => {
      cancelled = true;
      if (retainedEntry) {
        releaseSharedEntry(customMediaId, retainedEntry);
        retainedEntry = null;
      }
    };
  }, [customMediaId, resolverVersion]);

  if (bundledUrl) {
    return { url: bundledUrl, kind: 'image' as const };
  }

  return resolved;
}
