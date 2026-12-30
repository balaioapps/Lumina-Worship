/**
 * On-demand ZIP font loader for the 268 extra Studio font families.
 * Fonts are packed into 6 compact ZIP archives (~4.6–6.3 MB each) under
 * /assets/studio-fonts-pack/ (fonts-pack-1.zip .. fonts-pack-6.zip) to keep
 * repository file count tiny while preserving 100% offline/runtime availability
 * via JSZip + CSS Font Loading API.
 */

import type JSZip from 'jszip';
import rawManifest from '../data/extraStudioFontManifest.json';
import type { StudioArt } from '../types/studio';

interface ExtraFontPackManifestEntry {
  /** Pack number (1..6) matching fonts-pack-{p}.zip */
  p: number;
  /** CSS font-family name */
  f: string;
  /** List of [filename, fontWeight, fontStyle] */
  v: [string, string, string][];
}

const FONT_PACK_MANIFEST = rawManifest as unknown as Record<string, ExtraFontPackManifestEntry>;

const packZipPromises = new Map<number, Promise<JSZip | null>>();
const familyLoadPromises = new Map<string, Promise<boolean>>();
const loadedFamilies = new Set<string>();
const fontLoadedListeners = new Set<(familyId: string) => void>();

export function subscribeExtraFontLoaded(listener: (familyId: string) => void): () => void {
  fontLoadedListeners.add(listener);
  return () => {
    fontLoadedListeners.delete(listener);
  };
}

function emitExtraFontLoaded(familyId: string): void {
  for (const listener of fontLoadedListeners) {
    try {
      listener(familyId);
    } catch {
      // ignore listener errors
    }
  }
}

function getPackZipUrl(packNumber: number): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}assets/studio-fonts-pack/fonts-pack-${packNumber}.zip`;
}

function getLooseFontUrl(filename: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}assets/studio-fonts-pack/${encodeURIComponent(filename)}`;
}

function loadFontPackZip(packNumber: number): Promise<JSZip | null> {
  const existing = packZipPromises.get(packNumber);
  if (existing) return existing;

  const promise = (async (): Promise<JSZip | null> => {
    try {
      const [{ default: JSZipLib }, response] = await Promise.all([
        import('jszip'),
        fetch(getPackZipUrl(packNumber)),
      ]);
      if (!response.ok) {
        packZipPromises.delete(packNumber);
        return null;
      }
      const buffer = await response.arrayBuffer();
      return await JSZipLib.loadAsync(buffer);
    } catch {
      packZipPromises.delete(packNumber);
      return null;
    }
  })();

  packZipPromises.set(packNumber, promise);
  return promise;
}

async function registerFaceFromBuffer(
  familyName: string,
  buffer: ArrayBuffer,
  weight: string,
  style: string
): Promise<boolean> {
  if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) {
    return false;
  }

  try {
    const face = new FontFace(familyName, buffer.slice(0), {
      weight,
      style,
      display: 'swap',
    });
    const loaded = await face.load();
    document.fonts.add(loaded);
    return true;
  } catch {
    // Fallback for browsers that reject weight ranges like "100 900" in FontFaceDescriptors
    try {
      const fallbackWeight = weight.includes(' ') ? 'normal' : weight;
      const face = new FontFace(familyName, buffer.slice(0), {
        weight: fallbackWeight,
        style,
        display: 'swap',
      });
      const loaded = await face.load();
      document.fonts.add(loaded);
      return true;
    } catch {
      try {
        const face = new FontFace(familyName, buffer.slice(0), {
          display: 'swap',
        });
        const loaded = await face.load();
        document.fonts.add(loaded);
        return true;
      } catch {
        return false;
      }
    }
  }
}

export function isExtraPackFontId(familyId?: string | null): boolean {
  if (!familyId) return false;
  return Object.prototype.hasOwnProperty.call(FONT_PACK_MANIFEST, familyId);
}

/**
 * Ensures the given extra font family is loaded (from loose files when unpacked,
 * or extracted from its ZIP pack) and registered into document.fonts.
 */
export function ensureExtraFontLoaded(familyId?: string | null): Promise<boolean> {
  if (!familyId || typeof document === 'undefined') {
    return Promise.resolve(false);
  }
  if (loadedFamilies.has(familyId)) {
    return Promise.resolve(true);
  }
  const entry = FONT_PACK_MANIFEST[familyId];
  if (!entry) {
    return Promise.resolve(false);
  }

  const inFlight = familyLoadPromises.get(familyId);
  if (inFlight) return inFlight;

  const promise = (async (): Promise<boolean> => {
    let results: boolean[];

    if (entry.p === 0) {
      results = await Promise.all(
        entry.v.map(async ([filename, weight, style]) => {
          try {
            const response = await fetch(getLooseFontUrl(filename));
            if (!response.ok) return false;
            const buffer = await response.arrayBuffer();
            return registerFaceFromBuffer(entry.f, buffer, weight, style);
          } catch {
            return false;
          }
        })
      );
    } else {
      const zip = await loadFontPackZip(entry.p);
      if (!zip) {
        familyLoadPromises.delete(familyId);
        return false;
      }

      results = await Promise.all(
        entry.v.map(async ([filename, weight, style]) => {
          const zipEntry = zip.file(filename);
          if (!zipEntry) return false;
          const buffer = await zipEntry.async('arraybuffer');
          return registerFaceFromBuffer(entry.f, buffer, weight, style);
        })
      );
    }

    const ok = results.some(Boolean);
    if (ok) {
      loadedFamilies.add(familyId);
      emitExtraFontLoaded(familyId);
    } else {
      familyLoadPromises.delete(familyId);
    }
    return ok;
  })();

  familyLoadPromises.set(familyId, promise);
  return promise;
}

/**
 * Fire-and-forget trigger suitable for synchronous render paths (e.g. resolveStudioFontCss).
 */
export function triggerExtraFontLoad(familyId?: string | null): void {
  if (!familyId || typeof document === 'undefined') return;
  if (loadedFamilies.has(familyId) || familyLoadPromises.has(familyId)) return;
  if (!FONT_PACK_MANIFEST[familyId]) return;
  void ensureExtraFontLoaded(familyId);
}

/**
 * Awaits loading of all extra pack fonts referenced by a StudioArt (both active
 * text layers and unconverted psdTextData layers) before rendering or export.
 */
export async function ensureExtraFontsForArt(art: StudioArt): Promise<void> {
  const ids = new Set<string>();
  const collectStyle = (style?: { fontFamily?: string; textAccentRuns?: Array<{ fontFamily?: string }> } | null) => {
    if (!style) return;
    if (style.fontFamily && FONT_PACK_MANIFEST[style.fontFamily]) {
      ids.add(style.fontFamily);
    }
    if (style.textAccentRuns) {
      for (const run of style.textAccentRuns) {
        if (run.fontFamily && FONT_PACK_MANIFEST[run.fontFamily]) {
          ids.add(run.fontFamily);
        }
      }
    }
  };
  const collectLayer = (layer: StudioArt['layers'][number]) => {
    collectStyle(layer.style);
    collectStyle(layer.psdTextData?.style);
  };
  for (const layer of art.layers) {
    collectLayer(layer);
  }
  if (art.pages) {
    for (const page of art.pages) {
      for (const layer of page.layers) {
        collectLayer(layer);
      }
    }
  }
  if (ids.size === 0) return;
  await Promise.all(Array.from(ids).map((id) => ensureExtraFontLoaded(id)));
}
