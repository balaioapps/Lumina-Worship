import JSZip from 'jszip';
import { resolvePublicAssetUrl } from '../data/studioAssetPack';

const TEMPLATE_ASSET_PREFIX = '/assets/studio-templates/';

const blobUrlCache = new Map<string, string>();
let previewsLoadPromise: Promise<void> | null = null;
const packLoadPromises = new Map<string, Promise<void>>();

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
      const url = resolvePublicAssetUrl('/assets/studio-templates/previews.zip');
      const res = await fetch(url);
      if (!res.ok) return;
      const buf = await res.arrayBuffer();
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
      const url = resolvePublicAssetUrl(`/assets/studio-templates/packs/${encodeURIComponent(slug)}.zip`);
      const res = await fetch(url);
      if (!res.ok) return;
      const buf = await res.arrayBuffer();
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

  return blobUrlCache.get(parsed.normalized) ?? resolvePublicAssetUrl(parsed.normalized);
}
