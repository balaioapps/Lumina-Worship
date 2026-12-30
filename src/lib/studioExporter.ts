import {
  isStaticPublicAssetPath,
  isStudioAssetId,
  resolvePublicAssetUrl,
  resolveStudioAssetUrl,
} from '../data/studioAssetPack';
import {
  isBundledStudioTemplatePath,
  loadTemplateAssetUrl,
} from './studioTemplateBundleLoader';
import { getThemeById } from '../data/themes';
import { loadMediaBlob } from './mediaStorage';
import { drawStudioArtOnLiveCanvas } from './studioCanvas2d';
import { ensureExtraFontsForArt } from './studioFontPackLoader';
import { getStudioArtDimensions, getStudioFormatMeta } from './studioFormats';
import type { StudioArt, StudioFormat } from '../types/studio';
import type { InstagramConfig, PixOfferConfig } from '../types/worship';

export type StudioExportMode = 'png' | 'png-transparent' | 'jpeg';
export type StudioExportScale = 1 | 2;

export interface StudioExportDimensions {
  width: number;
  height: number;
}

export function getStudioExportDimensions(
  format: StudioFormat,
  scale: StudioExportScale = 1,
  customDims?: { customWidth?: number; customHeight?: number } | null
): StudioExportDimensions {
  const meta = customDims
    ? getStudioArtDimensions({ format, customWidth: customDims.customWidth, customHeight: customDims.customHeight })
    : getStudioFormatMeta(format);
  return { width: Math.round(meta.width * scale), height: Math.round(meta.height * scale) };
}

function sanitizeFileSlug(name: string): string {
  const cleaned = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'arte-lumina';
}

export function buildStudioExportFilename(
  artName: string,
  format: StudioFormat,
  mode: StudioExportMode,
  scale: StudioExportScale = 1,
  customDims?: { customWidth?: number; customHeight?: number } | null
): string {
  const { width, height } = getStudioExportDimensions(format, scale, customDims);
  const ext = mode === 'jpeg' ? 'jpg' : 'png';
  const suffix = mode === 'png-transparent' ? '-transparente' : '';
  const scaleSuffix = scale === 2 ? '-2x' : '';
  return `${sanitizeFileSlug(artName)}-${width}x${height}${scaleSuffix}${suffix}.${ext}`;
}

export function formatExportBytes(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
}

async function loadImageFromBlob(blob: Blob | null): Promise<{ img: HTMLImageElement | null; url: string | null }> {
  if (!blob) return { img: null, url: null };
  const url = URL.createObjectURL(blob);
  const img = new Image();
  await new Promise<void>((resolve) => {
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = url;
  });
  return { img: img.naturalWidth > 0 ? img : null, url };
}

async function loadImageFromUrl(url: string | undefined): Promise<HTMLImageElement | null> {
  if (!url) return null;
  const img = new Image();
  if (!url.startsWith('data:') && !url.startsWith('blob:')) {
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
  }
  await new Promise<void>((resolve) => {
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = url;
  });
  return img.naturalWidth > 0 ? img : null;
}

async function loadStudioImageByMediaId(
  mediaId: string
): Promise<{ img: HTMLImageElement | null; urlToRevoke: string | null }> {
  if (isBundledStudioTemplatePath(mediaId)) {
    const resolvedUrl = await loadTemplateAssetUrl(mediaId);
    const img = await loadImageFromUrl(resolvedUrl ?? undefined);
    return { img, urlToRevoke: null };
  }
  if (isStaticPublicAssetPath(mediaId)) {
    const img = await loadImageFromUrl(resolvePublicAssetUrl(mediaId));
    return { img, urlToRevoke: null };
  }
  if (isStudioAssetId(mediaId)) {
    const assetUrl = resolveStudioAssetUrl(mediaId);
    const img = await loadImageFromUrl(assetUrl ?? undefined);
    return { img, urlToRevoke: null };
  }
  const blob = await loadMediaBlob(mediaId);
  const loaded = await loadImageFromBlob(blob);
  return { img: loaded.img, urlToRevoke: loaded.url };
}

export interface RenderStudioArtExportOptions {
  art: StudioArt;
  mode: StudioExportMode;
  scale?: StudioExportScale;
  pixConfig?: PixOfferConfig;
  instagramConfig?: InstagramConfig;
  churchLogoId?: string | null;
}

export interface RenderedStudioExport {
  blob: Blob;
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  mimeType: 'image/png' | 'image/jpeg';
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/png' | 'image/jpeg',
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Não foi possível gerar a imagem final.'));
      },
      mimeType,
      quality
    );
  });
}

/**
 * Renders any StudioArt offline at native (1x) or Ultra-HD (2x) resolution,
 * waiting for fonts, church logo, uploaded image layers, QR codes, and graphics.
 */
export async function renderStudioArtExport({
  art,
  mode,
  scale = 1,
  pixConfig,
  instagramConfig,
  churchLogoId,
}: RenderStudioArtExportOptions): Promise<RenderedStudioExport> {
  const { width, height } = getStudioExportDimensions(art.format, scale, art);

  try {
    await ensureExtraFontsForArt(art);
  } catch {
    // ignore font pack loading failures
  }

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font loading failures
    }
  }

  let logoImg: HTMLImageElement | null = null;
  let logoUrl: string | null = null;
  if (churchLogoId && art.layers.some((l) => l.visible && l.kind === 'logo')) {
    try {
      const logoBlob = await loadMediaBlob(churchLogoId);
      const loaded = await loadImageFromBlob(logoBlob);
      logoImg = loaded.img;
      logoUrl = loaded.url;
    } catch {
      // ignore missing logo blob
    }
  }

  let themeBackdropImg: HTMLImageElement | null = null;
  if (mode !== 'png-transparent' && art.background.kind === 'theme') {
    const theme = getThemeById(art.background.themeId);
    themeBackdropImg = await loadImageFromUrl(theme.backdropImageUrl);
  }

  const imageLayersMap: Record<string, HTMLImageElement> = {};
  const imageLayerUrls: string[] = [];
  for (const ly of art.layers) {
    if (ly.visible && ly.kind === 'image' && ly.mediaId) {
      try {
        const loaded = await loadStudioImageByMediaId(ly.mediaId);
        if (loaded.img) imageLayersMap[ly.id] = loaded.img;
        if (loaded.urlToRevoke) imageLayerUrls.push(loaded.urlToRevoke);
      } catch {
        // ignore missing image blob
      }
    }
  }

  let bgMediaImg: HTMLImageElement | null = null;
  if (mode !== 'png-transparent' && art.background.kind === 'media' && art.background.mediaId && art.background.mediaKind !== 'video') {
    try {
      const loaded = await loadStudioImageByMediaId(art.background.mediaId);
      bgMediaImg = loaded.img;
      if (loaded.urlToRevoke) imageLayerUrls.push(loaded.urlToRevoke);
    } catch {
      // ignore missing background media
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    if (logoUrl) URL.revokeObjectURL(logoUrl);
    imageLayerUrls.forEach((u) => URL.revokeObjectURL(u));
    throw new Error('Contexto gráfico 2D indisponível neste navegador.');
  }

  const drawOpts = {
    nowMs: Date.now(),
    startedAtMs: 0,
    staticExport: true,
    pixConfig,
    instagramConfig,
    logoImg,
    themeBackdropImg,
    bgMediaImg,
    imageLayersMap,
    transparentBackground: mode === 'png-transparent',
  };

  try {
    // Pass 1 triggers async QR code, SVG graphic, and background pattern caches
    drawStudioArtOnLiveCanvas(ctx, width, height, art, drawOpts);

    const hasAsyncPattern =
      mode !== 'png-transparent' &&
      Boolean(art.background.patternId && art.background.patternId !== 'none');
    const hasAsyncAssets =
      hasAsyncPattern ||
      art.layers.some(
        (l) => l.visible && (l.kind === 'pix-qr' || l.kind === 'instagram-qr' || l.kind === 'graphic')
      );
    if (hasAsyncAssets) {
      await new Promise((r) => window.setTimeout(r, 220));
      ctx.clearRect(0, 0, width, height);
      drawStudioArtOnLiveCanvas(ctx, width, height, art, drawOpts);
    }

    const mimeType: 'image/png' | 'image/jpeg' = mode === 'jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await canvasToBlob(canvas, mimeType, mode === 'jpeg' ? 0.92 : 1);
    return { blob, canvas, width, height, mimeType };
  } finally {
    if (logoUrl) URL.revokeObjectURL(logoUrl);
    imageLayerUrls.forEach((u) => URL.revokeObjectURL(u));
  }
}

export function downloadStudioExportBlob(
  blob: Blob,
  artName: string,
  format: StudioFormat,
  mode: StudioExportMode,
  scale: StudioExportScale = 1,
  customDims?: { customWidth?: number; customHeight?: number } | null
): void {
  const filename = buildStudioExportFilename(artName, format, mode, scale, customDims);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Copies the rendered image to the system clipboard (converting JPEG to PNG when needed
 * because browsers only allow image/png in ClipboardItem).
 */
export async function copyStudioCanvasToClipboard(canvas: HTMLCanvasElement): Promise<void> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    throw new Error('Seu navegador não permite copiar imagens diretamente. Use "Baixar imagem".');
  }
  const pngBlob = await canvasToBlob(canvas, 'image/png', 1);
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
}
