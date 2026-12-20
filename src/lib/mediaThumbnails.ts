import { loadMediaBlob } from './mediaStorage';

const THUMB_WIDTH = 288;
const THUMB_HEIGHT = 162;

const thumbCache = new Map<string, string>();

/**
 * Generates a compact JPEG thumbnail data URL from an image or video stored in IndexedDB.
 */
export async function generateMediaThumbnailDataUrl(
  mediaId: string,
  kind: 'image' | 'video'
): Promise<string | null> {
  const cached = thumbCache.get(mediaId);
  if (cached) return cached;

  const blob = await loadMediaBlob(mediaId);
  if (!blob) return null;

  const objectUrl = URL.createObjectURL(blob);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = THUMB_WIDTH;
    canvas.height = THUMB_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#090C10';
    ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);

    if (kind === 'image') {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('image_load_failed'));
        el.src = objectUrl;
      });
      drawCover(ctx, img, img.naturalWidth || img.width, img.naturalHeight || img.height);
    } else {
      const video = await new Promise<HTMLVideoElement>((resolve, reject) => {
        const el = document.createElement('video');
        el.muted = true;
        el.playsInline = true;
        el.preload = 'metadata';
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          resolve(el);
        };
        const timer = window.setTimeout(() => {
          if (!settled) {
            settled = true;
            reject(new Error('video_timeout'));
          }
        }, 4000);
        el.onloadeddata = () => {
          try {
            el.currentTime = Math.min(0.4, (el.duration || 0) * 0.1 || 0);
          } catch {
            window.clearTimeout(timer);
            done();
          }
        };
        el.onseeked = () => {
          window.clearTimeout(timer);
          done();
        };
        el.onerror = () => {
          window.clearTimeout(timer);
          if (!settled) {
            settled = true;
            reject(new Error('video_load_failed'));
          }
        };
        el.src = objectUrl;
      });
      drawCover(ctx, video, video.videoWidth || 16, video.videoHeight || 9);
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.68);
    thumbCache.set(mediaId, dataUrl);
    return dataUrl;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number
) {
  if (srcW <= 0 || srcH <= 0) return;
  const targetRatio = THUMB_WIDTH / THUMB_HEIGHT;
  const srcRatio = srcW / srcH;
  let drawW = THUMB_WIDTH;
  let drawH = THUMB_HEIGHT;
  let offsetX = 0;
  let offsetY = 0;
  if (srcRatio > targetRatio) {
    drawW = THUMB_HEIGHT * srcRatio;
    offsetX = (THUMB_WIDTH - drawW) / 2;
  } else {
    drawH = THUMB_WIDTH / srcRatio;
    offsetY = (THUMB_HEIGHT - drawH) / 2;
  }
  ctx.drawImage(source, offsetX, offsetY, drawW, drawH);
}
