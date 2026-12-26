import JSZip from 'jszip';
import { resolvePublicAssetUrl } from '../data/studioAssetPack';
import { STUDIO_PACK_SLUGS } from '../data/studioTemplatesPack';

const TEMPLATE_ASSET_PREFIX = '/assets/studio-templates/';
const TEMPLATE_PACK_CACHE_NAME = 'lumina-studio-template-packs-v1';
const WARMUP_CONCURRENCY = 3;

export interface OfflineTemplatesProgress {
  cachedPacks: number;
  totalPacks: number;
  previewsCached: boolean;
  syncing: boolean;
  ready: boolean;
}

const blobUrlCache = new Map<string, string>();
let previewsLoadPromise: Promise<void> | null = null;
const packLoadPromises = new Map<string, Promise<void>>();

let currentProgress: OfflineTemplatesProgress = {
  cachedPacks: 0,
  totalPacks: STUDIO_PACK_SLUGS.length,
  previewsCached: false,
  syncing: false,
  ready: false,
};

let activeWarmPromise: Promise<OfflineTemplatesProgress> | null = null;
let warmupScheduled = false;
const progressListeners = new Set<(progress: OfflineTemplatesProgress) => void>();

function emitProgress(next: OfflineTemplatesProgress): void {
  currentProgress = next;
  for (const listener of progressListeners) {
    try {
      listener(next);
    } catch {
      // ignore listener errors
    }
  }
}

export function getSnapshotOfflineTemplatesProgress(): OfflineTemplatesProgress {
  return currentProgress;
}

export function subscribeOfflineTemplatesProgress(
  listener: (progress: OfflineTemplatesProgress) => void
): () => void {
  progressListeners.add(listener);
  listener(currentProgress);
  return () => {
    progressListeners.delete(listener);
  };
}

function getPreviewsZipUrl(): string {
  return resolvePublicAssetUrl('/assets/studio-templates/previews.zip');
}

function getPackZipUrl(slug: string): string {
  return resolvePublicAssetUrl(`/assets/studio-templates/packs/${encodeURIComponent(slug)}.zip`);
}

function hasCacheApi(): boolean {
  return typeof window !== 'undefined' && 'caches' in window;
}

async function matchCachedZip(url: string): Promise<Response | undefined> {
  if (!hasCacheApi()) return undefined;
  try {
    // ignoreSearch matches both runtime cache entries and Workbox precache (?__WB_REVISION__=...)
    const hit = await window.caches.match(url, { ignoreSearch: true });
    if (hit && (hit.ok || hit.type === 'opaque')) {
      return hit;
    }
  } catch {
    // ignore cache read errors (e.g. restricted webviews)
  }
  return undefined;
}

async function putZipInPersistentCache(url: string, response: Response): Promise<void> {
  if (!hasCacheApi() || !response.ok) return;
  try {
    const cache = await window.caches.open(TEMPLATE_PACK_CACHE_NAME);
    await cache.put(url, response);
  } catch {
    // ignore quota / restricted storage errors
  }
}

async function ensureUrlInPersistentCache(url: string): Promise<boolean> {
  const existing = await matchCachedZip(url);
  if (existing) return true;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }

  try {
    const res = await fetch(url);
    if (!res.ok) return false;
    await putZipInPersistentCache(url, res);
    return true;
  } catch {
    return false;
  }
}

async function fetchZipArrayBuffer(url: string): Promise<ArrayBuffer | null> {
  const cached = await matchCachedZip(url);
  if (cached) {
    try {
      return await cached.arrayBuffer();
    } catch {
      // fall through to network fetch
    }
  }

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    void putZipInPersistentCache(url, res.clone());
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

function normalizeTemplateAssetPath(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.startsWith('./assets/studio-templates/')) {
    return `/${trimmed.slice(2)}`;
  }
  if (trimmed.startsWith(TEMPLATE_ASSET_PREFIX)) {
    return trimmed;
  }
  return null;
}

function parseTemplateAssetPath(
  raw: string
): { normalized: string; slug: string; relPath: string } | null {
  const normalized = normalizeTemplateAssetPath(raw);
  if (!normalized) return null;
  const rest = normalized.slice(TEMPLATE_ASSET_PREFIX.length);
  const slashIdx = rest.indexOf('/');
  if (slashIdx <= 0) return null;
  const slug = rest.slice(0, slashIdx);
  const relPath = rest.slice(slashIdx + 1);
  if (!slug || !relPath || slug === 'packs' || slug.includes('..') || relPath.includes('..')) {
    return null;
  }
  return { normalized, slug, relPath };
}

export function isBundledStudioTemplatePath(
  mediaId: string | null | undefined
): mediaId is string {
  if (!mediaId) return false;
  return parseTemplateAssetPath(mediaId) !== null;
}

export function getCachedTemplateAssetUrl(assetPath: string | null | undefined): string | null {
  if (!assetPath) return null;
  const normalized = normalizeTemplateAssetPath(assetPath);
  if (!normalized) return null;
  return blobUrlCache.get(normalized) ?? null;
}

function mimeForPath(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  return 'application/octet-stream';
}

async function ensurePreviewsLoaded(): Promise<void> {
  if (previewsLoadPromise) return previewsLoadPromise;

  previewsLoadPromise = (async () => {
    try {
      const buf = await fetchZipArrayBuffer(getPreviewsZipUrl());
      if (!buf) {
        previewsLoadPromise = null;
        return;
      }
      const zip = await JSZip.loadAsync(buf);
      const entries = Object.values(zip.files).filter((f) => !f.dir && f.name.endsWith('.webp'));
      await Promise.all(
        entries.map(async (entry) => {
          const slug = entry.name.replace(/\.webp$/i, '');
          const key = `${TEMPLATE_ASSET_PREFIX}${slug}/preview.webp`;
          if (blobUrlCache.has(key)) return;
          const rawBytes = await entry.async('arraybuffer');
          const blob = new Blob([rawBytes], { type: 'image/webp' });
          blobUrlCache.set(key, URL.createObjectURL(blob));
        })
      );
    } catch {
      previewsLoadPromise = null;
    }
  })();

  return previewsLoadPromise;
}

async function ensureTemplatePackLoaded(slug: string): Promise<void> {
  const existing = packLoadPromises.get(slug);
  if (existing) return existing;

  const loader = (async () => {
    try {
      const buf = await fetchZipArrayBuffer(getPackZipUrl(slug));
      if (!buf) {
        packLoadPromises.delete(slug);
        return;
      }
      const zip = await JSZip.loadAsync(buf);
      const entries = Object.values(zip.files).filter((f) => !f.dir);
      await Promise.all(
        entries.map(async (entry) => {
          const cleanRel = entry.name.replace(/^\/+/, '');
          const key = `${TEMPLATE_ASSET_PREFIX}${slug}/${cleanRel}`;
          if (blobUrlCache.has(key)) return;
          const rawBytes = await entry.async('arraybuffer');
          const blob = new Blob([rawBytes], { type: mimeForPath(cleanRel) });
          blobUrlCache.set(key, URL.createObjectURL(blob));
        })
      );
    } catch {
      packLoadPromises.delete(slug);
    }
  })();

  packLoadPromises.set(slug, loader);
  return loader;
}

export async function loadTemplateAssetUrl(
  assetPath: string | null | undefined
): Promise<string | null> {
  if (!assetPath) return null;
  const parsed = parseTemplateAssetPath(assetPath);
  if (!parsed) {
    return resolvePublicAssetUrl(assetPath);
  }

  const cached = blobUrlCache.get(parsed.normalized);
  if (cached) return cached;

  if (parsed.relPath === 'preview.webp') {
    await ensurePreviewsLoaded();
  } else {
    await ensureTemplatePackLoaded(parsed.slug);
  }

  return blobUrlCache.get(parsed.normalized) ?? null;
}

export async function getOfflineTemplatesProgress(): Promise<OfflineTemplatesProgress> {
  const totalPacks = STUDIO_PACK_SLUGS.length;
  if (!hasCacheApi()) {
    const next: OfflineTemplatesProgress = {
      cachedPacks: 0,
      totalPacks,
      previewsCached: false,
      syncing: Boolean(activeWarmPromise),
      ready: false,
    };
    emitProgress(next);
    return next;
  }

  const [previewsHit, ...packHits] = await Promise.all([
    matchCachedZip(getPreviewsZipUrl()),
    ...STUDIO_PACK_SLUGS.map((slug) => matchCachedZip(getPackZipUrl(slug))),
  ]);

  const cachedPacks = packHits.filter(Boolean).length;
  const previewsCached = Boolean(previewsHit);
  const ready = previewsCached && cachedPacks >= totalPacks;
  const next: OfflineTemplatesProgress = {
    cachedPacks,
    totalPacks,
    previewsCached,
    syncing: Boolean(activeWarmPromise),
    ready,
  };
  emitProgress(next);
  return next;
}

export async function warmAllTemplatesForOffline(): Promise<OfflineTemplatesProgress> {
  if (activeWarmPromise) return activeWarmPromise;

  activeWarmPromise = (async () => {
    const totalPacks = STUDIO_PACK_SLUGS.length;
    const initial = await getOfflineTemplatesProgress();

    if (initial.ready || !hasCacheApi()) {
      const done: OfflineTemplatesProgress = { ...initial, syncing: false };
      emitProgress(done);
      return done;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const paused: OfflineTemplatesProgress = { ...initial, syncing: false };
      emitProgress(paused);
      return paused;
    }

    let cachedPacks = initial.cachedPacks;
    let previewsCached = initial.previewsCached;
    emitProgress({
      cachedPacks,
      totalPacks,
      previewsCached,
      syncing: true,
      ready: false,
    });

    if (!previewsCached) {
      previewsCached = await ensureUrlInPersistentCache(getPreviewsZipUrl());
      emitProgress({
        cachedPacks,
        totalPacks,
        previewsCached,
        syncing: true,
        ready: false,
      });
    }

    const hitList = await Promise.all(
      STUDIO_PACK_SLUGS.map(async (slug) => ({
        slug,
        cached: Boolean(await matchCachedZip(getPackZipUrl(slug))),
      }))
    );

    const missingSlugs = hitList.filter((item) => !item.cached).map((item) => item.slug);
    cachedPacks = totalPacks - missingSlugs.length;

    let cursor = 0;
    const worker = async () => {
      while (cursor < missingSlugs.length) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          break;
        }
        const idx = cursor++;
        const slug = missingSlugs[idx];
        const ok = await ensureUrlInPersistentCache(getPackZipUrl(slug));
        if (ok) {
          cachedPacks += 1;
          emitProgress({
            cachedPacks: Math.min(cachedPacks, totalPacks),
            totalPacks,
            previewsCached,
            syncing: true,
            ready: previewsCached && cachedPacks >= totalPacks,
          });
        }
      }
    };

    if (missingSlugs.length > 0) {
      await Promise.all(
        Array.from({ length: Math.min(WARMUP_CONCURRENCY, missingSlugs.length) }, () => worker())
      );
    }

    activeWarmPromise = null;
    return getOfflineTemplatesProgress();
  })().finally(() => {
    activeWarmPromise = null;
  });

  return activeWarmPromise;
}

export function scheduleOfflineTemplatesWarmup(): void {
  if (typeof window === 'undefined' || warmupScheduled) return;
  warmupScheduled = true;

  const runWarmup = () => {
    void warmAllTemplatesForOffline();
  };

  window.addEventListener('online', runWarmup);

  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof w.requestIdleCallback === 'function') {
    w.requestIdleCallback(runWarmup, { timeout: 2000 });
  } else {
    window.setTimeout(runWarmup, 1000);
  }
}
