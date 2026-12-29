import JSZip from 'jszip';
import { resolvePublicAssetUrl } from '../data/studioAssetPack';
import { STUDIO_EXTRA_PACK_SLUGS } from '../data/studioTemplatesExtra';
import rawExtraBundlesManifest from '../data/studioExtraBundlesManifest.json';
import { STUDIO_PACK_SLUGS } from '../data/studioTemplatesPack';

interface ExtraBundlesManifest {
  templatePackCount: number;
  previewPackCount: number;
  t: Record<string, number>;
  p: Record<string, number>;
}

const EXTRA_BUNDLES_MANIFEST = rawExtraBundlesManifest as unknown as ExtraBundlesManifest;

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
const extraPreviewPackLoadPromises = new Map<number, Promise<void>>();
const extraTemplateBundleZipPromises = new Map<number, Promise<JSZip | null>>();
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

function padPackNumber(num: number): string {
  return String(num).padStart(2, '0');
}

function getExtraPreviewPackZipUrl(packNum: number): string {
  return resolvePublicAssetUrl(
    `/assets/studio-templates/extra-packs/previews-pack-${padPackNumber(packNum)}.zip`
  );
}

function getExtraTemplateBundleZipUrl(packNum: number): string {
  return resolvePublicAssetUrl(
    `/assets/studio-templates/extra-packs/templates-pack-${padPackNumber(packNum)}.zip`
  );
}

function getExtraPreviewUrl(slug: string): string {
  return resolvePublicAssetUrl(`/assets/studio-templates/previews-extra/${encodeURIComponent(slug)}.webp`);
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
): { normalized: string; slug: string; relPath: string; isExtraPreview?: boolean } | null {
  const normalized = normalizeTemplateAssetPath(raw);
  if (!normalized) return null;
  const rest = normalized.slice(TEMPLATE_ASSET_PREFIX.length);
  const slashIdx = rest.indexOf('/');
  if (slashIdx <= 0) return null;
  const slug = rest.slice(0, slashIdx);
  const relPath = rest.slice(slashIdx + 1);
  if (!slug || !relPath || slug === 'packs' || slug === 'extra-packs' || slug.includes('..') || relPath.includes('..')) {
    return null;
  }
  if (slug === 'previews-extra') {
    if (!relPath.endsWith('.webp')) return null;
    const extraSlug = relPath.slice(0, -'.webp'.length);
    if (!extraSlug || !EXTRA_BUNDLES_MANIFEST.p[extraSlug]) return null;
    return { normalized, slug: extraSlug, relPath, isExtraPreview: true };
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

async function ensureExtraPreviewPackLoaded(packNum: number): Promise<void> {
  const existing = extraPreviewPackLoadPromises.get(packNum);
  if (existing) return existing;

  const loader = (async () => {
    try {
      const buf = await fetchZipArrayBuffer(getExtraPreviewPackZipUrl(packNum));
      if (!buf) {
        extraPreviewPackLoadPromises.delete(packNum);
        return;
      }
      const zip = await JSZip.loadAsync(buf);
      const entries = Object.values(zip.files).filter((f) => !f.dir && f.name.endsWith('.webp'));
      await Promise.all(
        entries.map(async (entry) => {
          const slug = entry.name.replace(/\.webp$/i, '');
          const key = `${TEMPLATE_ASSET_PREFIX}previews-extra/${slug}.webp`;
          if (blobUrlCache.has(key)) return;
          const rawBytes = await entry.async('arraybuffer');
          const blob = new Blob([rawBytes], { type: 'image/webp' });
          blobUrlCache.set(key, URL.createObjectURL(blob));
        })
      );
    } catch {
      extraPreviewPackLoadPromises.delete(packNum);
    }
  })();

  extraPreviewPackLoadPromises.set(packNum, loader);
  return loader;
}

function loadExtraTemplateBundleZip(packNum: number): Promise<JSZip | null> {
  const existing = extraTemplateBundleZipPromises.get(packNum);
  if (existing) return existing;

  const loader = (async (): Promise<JSZip | null> => {
    try {
      const buf = await fetchZipArrayBuffer(getExtraTemplateBundleZipUrl(packNum));
      if (!buf) {
        extraTemplateBundleZipPromises.delete(packNum);
        return null;
      }
      return await JSZip.loadAsync(buf);
    } catch {
      extraTemplateBundleZipPromises.delete(packNum);
      return null;
    }
  })();

  extraTemplateBundleZipPromises.set(packNum, loader);
  return loader;
}

async function fetchTemplatePackBuffer(slug: string): Promise<ArrayBuffer | null> {
  const bundleNum = EXTRA_BUNDLES_MANIFEST.t[slug];
  if (bundleNum) {
    const outerZip = await loadExtraTemplateBundleZip(bundleNum);
    const innerEntry = outerZip?.file(`${slug}.zip`);
    if (innerEntry) {
      return await innerEntry.async('arraybuffer');
    }
  }
  return fetchZipArrayBuffer(getPackZipUrl(slug));
}

async function ensureTemplatePackLoaded(slug: string): Promise<void> {
  const existing = packLoadPromises.get(slug);
  if (existing) return existing;

  const loader = (async () => {
    try {
      const buf = await fetchTemplatePackBuffer(slug);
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
      if (EXTRA_PACK_SLUG_SET.has(slug)) {
        void getExtraOfflineTemplatesProgress();
      }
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

  if (parsed.isExtraPreview) {
    const packNum = EXTRA_BUNDLES_MANIFEST.p[parsed.slug];
    if (packNum) {
      await ensureExtraPreviewPackLoaded(packNum);
    }
  } else if (parsed.relPath === 'preview.webp') {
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

// ─── Extra Templates (On-Demand ONLY, never auto-synced) ──────────────────────

const EXTRA_PACK_SLUG_SET = new Set(STUDIO_EXTRA_PACK_SLUGS);

export interface ExtraOfflineTemplatesProgress {
  cachedPacks: number;
  totalPacks: number;
  cachedSlugs: string[];
  syncing: boolean;
  ready: boolean;
  batchDone: number;
  batchTotal: number;
}

let currentExtraProgress: ExtraOfflineTemplatesProgress = {
  cachedPacks: 0,
  totalPacks: STUDIO_EXTRA_PACK_SLUGS.length,
  cachedSlugs: [],
  syncing: false,
  ready: false,
  batchDone: 0,
  batchTotal: 0,
};

let activeExtraDownloadPromise: Promise<ExtraOfflineTemplatesProgress> | null = null;
const extraProgressListeners = new Set<(progress: ExtraOfflineTemplatesProgress) => void>();

function emitExtraProgress(next: ExtraOfflineTemplatesProgress): void {
  currentExtraProgress = next;
  for (const listener of extraProgressListeners) {
    try {
      listener(next);
    } catch {
      // ignore listener errors
    }
  }
}

export function getSnapshotExtraOfflineTemplatesProgress(): ExtraOfflineTemplatesProgress {
  return currentExtraProgress;
}

export function subscribeExtraOfflineTemplatesProgress(
  listener: (progress: ExtraOfflineTemplatesProgress) => void
): () => void {
  extraProgressListeners.add(listener);
  listener(currentExtraProgress);
  return () => {
    extraProgressListeners.delete(listener);
  };
}

export async function getExtraOfflineTemplatesProgress(): Promise<ExtraOfflineTemplatesProgress> {
  const totalPacks = STUDIO_EXTRA_PACK_SLUGS.length;
  if (!hasCacheApi() || totalPacks === 0) {
    const next: ExtraOfflineTemplatesProgress = {
      cachedPacks: 0,
      totalPacks,
      cachedSlugs: [],
      syncing: Boolean(activeExtraDownloadPromise),
      ready: totalPacks === 0,
      batchDone: currentExtraProgress.batchDone,
      batchTotal: currentExtraProgress.batchTotal,
    };
    emitExtraProgress(next);
    return next;
  }

  // Check grouped bundle ZIPs first (only 13 Cache API lookups instead of 191)
  const bundleNums = Array.from(
    new Set(
      STUDIO_EXTRA_PACK_SLUGS.map((slug) => EXTRA_BUNDLES_MANIFEST.t[slug]).filter(
        (n): n is number => typeof n === 'number' && n > 0
      )
    )
  );
  const bundleHitEntries = await Promise.all(
    bundleNums.map(async (num) => [num, Boolean(await matchCachedZip(getExtraTemplateBundleZipUrl(num)))] as const)
  );
  const cachedBundleNums = new Set(bundleHitEntries.filter(([, hit]) => hit).map(([num]) => num));

  const cachedSlugs: string[] = [];
  const unbundledCheckSlugs: string[] = [];
  for (const slug of STUDIO_EXTRA_PACK_SLUGS) {
    const bundleNum = EXTRA_BUNDLES_MANIFEST.t[slug];
    if (bundleNum && cachedBundleNums.has(bundleNum)) {
      cachedSlugs.push(slug);
    } else if (!bundleNum) {
      unbundledCheckSlugs.push(slug);
    }
  }
  if (unbundledCheckSlugs.length > 0) {
    const hits = await Promise.all(
      unbundledCheckSlugs.map(async (slug) => ({
        slug,
        cached: Boolean(await matchCachedZip(getPackZipUrl(slug))),
      }))
    );
    for (const h of hits) {
      if (h.cached) cachedSlugs.push(h.slug);
    }
  }

  const next: ExtraOfflineTemplatesProgress = {
    cachedPacks: cachedSlugs.length,
    totalPacks,
    cachedSlugs,
    syncing: Boolean(activeExtraDownloadPromise),
    ready: cachedSlugs.length >= totalPacks,
    batchDone: activeExtraDownloadPromise ? currentExtraProgress.batchDone : 0,
    batchTotal: activeExtraDownloadPromise ? currentExtraProgress.batchTotal : 0,
  };
  emitExtraProgress(next);
  return next;
}

export async function downloadExtraTemplatesOffline(
  targetSlugs?: string[]
): Promise<ExtraOfflineTemplatesProgress> {
  if (activeExtraDownloadPromise) return activeExtraDownloadPromise;

  activeExtraDownloadPromise = (async () => {
    const initial = await getExtraOfflineTemplatesProgress();
    if (!hasCacheApi()) return initial;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return initial;

    const requested =
      targetSlugs && targetSlugs.length > 0
        ? targetSlugs.filter((s) => EXTRA_PACK_SLUG_SET.has(s))
        : STUDIO_EXTRA_PACK_SLUGS;

    const cachedSet = new Set(initial.cachedSlugs);
    const missing = requested.filter((slug) => !cachedSet.has(slug));
    if (missing.length === 0) {
      return initial;
    }

    // Group missing slugs by their bundle ZIP pack so each bundle is fetched once
    const bundleToSlugs = new Map<number, string[]>();
    const looseSlugs: string[] = [];
    const neededPreviewPacks = new Set<number>();

    for (const slug of missing) {
      const pNum = EXTRA_BUNDLES_MANIFEST.p[slug];
      if (pNum) neededPreviewPacks.add(pNum);
      const tNum = EXTRA_BUNDLES_MANIFEST.t[slug];
      if (tNum) {
        const list = bundleToSlugs.get(tNum) ?? [];
        list.push(slug);
        bundleToSlugs.set(tNum, list);
      } else {
        looseSlugs.push(slug);
      }
    }

    // Also include all slugs belonging to each downloaded bundle so cached count reflects real offline state
    const allSlugsByBundle = new Map<number, string[]>();
    for (const slug of STUDIO_EXTRA_PACK_SLUGS) {
      const tNum = EXTRA_BUNDLES_MANIFEST.t[slug];
      if (!tNum) continue;
      const list = allSlugsByBundle.get(tNum) ?? [];
      list.push(slug);
      allSlugsByBundle.set(tNum, list);
    }

    let batchDone = 0;
    const batchTotal = missing.length;
    emitExtraProgress({
      ...initial,
      syncing: true,
      batchDone,
      batchTotal,
    });

    // Warm needed preview packs first (fast ~5 MB each)
    const previewPackList = Array.from(neededPreviewPacks);
    await Promise.all(
      previewPackList.map((pNum) => ensureUrlInPersistentCache(getExtraPreviewPackZipUrl(pNum)))
    );

    const bundleEntries = Array.from(bundleToSlugs.entries());
    let bundleCursor = 0;
    const bundleWorker = async () => {
      while (bundleCursor < bundleEntries.length) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          break;
        }
        const idx = bundleCursor++;
        const [tNum, slugsInReq] = bundleEntries[idx];
        const ok = await ensureUrlInPersistentCache(getExtraTemplateBundleZipUrl(tNum));
        batchDone += slugsInReq.length;
        if (ok) {
          for (const s of allSlugsByBundle.get(tNum) ?? slugsInReq) {
            cachedSet.add(s);
          }
        }
        emitExtraProgress({
          cachedPacks: cachedSet.size,
          totalPacks: STUDIO_EXTRA_PACK_SLUGS.length,
          cachedSlugs: Array.from(cachedSet),
          syncing: true,
          ready: cachedSet.size >= STUDIO_EXTRA_PACK_SLUGS.length,
          batchDone: Math.min(batchDone, batchTotal),
          batchTotal,
        });
      }
    };

    if (bundleEntries.length > 0) {
      await Promise.all(
        Array.from({ length: Math.min(WARMUP_CONCURRENCY, bundleEntries.length) }, () =>
          bundleWorker()
        )
      );
    }

    let looseCursor = 0;
    const looseWorker = async () => {
      while (looseCursor < looseSlugs.length) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          break;
        }
        const idx = looseCursor++;
        const slug = looseSlugs[idx];
        const [packOk] = await Promise.all([
          ensureUrlInPersistentCache(getPackZipUrl(slug)),
          ensureUrlInPersistentCache(getExtraPreviewUrl(slug)),
        ]);
        batchDone += 1;
        if (packOk) {
          cachedSet.add(slug);
        }
        emitExtraProgress({
          cachedPacks: cachedSet.size,
          totalPacks: STUDIO_EXTRA_PACK_SLUGS.length,
          cachedSlugs: Array.from(cachedSet),
          syncing: true,
          ready: cachedSet.size >= STUDIO_EXTRA_PACK_SLUGS.length,
          batchDone: Math.min(batchDone, batchTotal),
          batchTotal,
        });
      }
    };

    if (looseSlugs.length > 0) {
      await Promise.all(
        Array.from({ length: Math.min(WARMUP_CONCURRENCY, looseSlugs.length) }, () => looseWorker())
      );
    }

    activeExtraDownloadPromise = null;
    return getExtraOfflineTemplatesProgress();
  })().finally(() => {
    activeExtraDownloadPromise = null;
  });

  return activeExtraDownloadPromise;
}
