import type { StudioArt } from '../types/studio';
import type {
  InstagramConfig,
  InstagramLiveConfig,
  InstagramLiveStatus,
  LiveOutputState,
  PixOfferConfig,
} from '../types/worship';
import { drawStudioArtOnLiveCanvas } from './studioCanvas2d';

export const IG_LIVE_WIDTH = 720;
export const IG_LIVE_HEIGHT = 1280;
const IG_LOGICAL_WIDTH = 720;
const IG_LOGICAL_HEIGHT = 1280;
export const IG_LIVE_DEFAULT_RTMP_URL = 'rtmps://live-upload.instagram.com:443/rtmp/';
const IG_LIVE_STORAGE_KEY = 'lumina_instagram_live_config_v1';

let blurBackdropCanvas: HTMLCanvasElement | null = null;
function getBlurBackdropCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!blurBackdropCanvas) {
    blurBackdropCanvas = document.createElement('canvas');
    blurBackdropCanvas.width = 180;
    blurBackdropCanvas.height = 320;
  }
  return blurBackdropCanvas;
}

export const DEFAULT_INSTAGRAM_LIVE_CONFIG: InstagramLiveConfig = {
  videoSource: 'local',
  audioSource: 'local',
  localVideoDeviceId: '',
  localAudioDeviceId: '',
  audioMuted: false,
  audioGain: 1,
  audioDelayMs: 0,
  mirror: false,
  fit: 'cover',
  sceneMode: 'camera',
  rtmpUrl: IG_LIVE_DEFAULT_RTMP_URL,
  streamKey: '',
  overlays: {
    bible: true,
    song: true,
    outline: true,
    lowerThird: true,
    logo: true,
    pix: false,
  },
};

export const DEFAULT_INSTAGRAM_LIVE_STATUS: InstagramLiveStatus = {
  state: 'idle',
  startedAt: null,
  elapsedSeconds: 0,
  error: null,
  ffmpegAvailable: false,
  ffmpegPath: null,
  bytesSent: 0,
  bitrateKbps: 0,
  fps: 0,
  reconnectAttempt: 0,
  spawnSeq: 0,
};

export function loadInstagramLiveConfig(): InstagramLiveConfig {
  try {
    const raw = window.localStorage.getItem(IG_LIVE_STORAGE_KEY);
    if (!raw) return DEFAULT_INSTAGRAM_LIVE_CONFIG;
    const parsed = JSON.parse(raw) as Partial<InstagramLiveConfig>;
    return {
      ...DEFAULT_INSTAGRAM_LIVE_CONFIG,
      ...parsed,
      rtmpUrl:
        typeof parsed.rtmpUrl === 'string' && parsed.rtmpUrl.trim()
          ? parsed.rtmpUrl.trim()
          : IG_LIVE_DEFAULT_RTMP_URL,
      streamKey: typeof parsed.streamKey === 'string' ? parsed.streamKey : '',
      audioGain:
        typeof parsed.audioGain === 'number'
          ? Math.max(0, Math.min(2, parsed.audioGain))
          : 1,
      audioDelayMs:
        typeof parsed.audioDelayMs === 'number'
          ? Math.max(0, Math.min(1000, Math.round(parsed.audioDelayMs)))
          : 0,
      sceneMode:
        parsed.sceneMode === 'camera' ||
        parsed.sceneMode === 'camera-art' ||
        parsed.sceneMode === 'standby'
          ? parsed.sceneMode
          : 'camera',
      overlays: {
        ...DEFAULT_INSTAGRAM_LIVE_CONFIG.overlays,
        ...(parsed.overlays ?? {}),
      },
    };
  } catch {
    return DEFAULT_INSTAGRAM_LIVE_CONFIG;
  }
}

export function saveInstagramLiveConfig(config: InstagramLiveConfig): void {
  try {
    window.localStorage.setItem(IG_LIVE_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export function formatLiveDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = text
    .split(/\n+/)
    .map((p) => p.replace(/\*/g, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(' ');
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
        if (lines.length >= maxLines) break;
      }
    }
    if (current && lines.length < maxLines) {
      lines.push(current);
    }
    if (lines.length >= maxLines) break;
  }

  if (lines.length === maxLines && paragraphs.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = `${last.replace(/[.,;:\s]+$/, '')}...`;
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export interface DrawInstagramLiveFrameOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  videoEl: HTMLVideoElement | null;
  fallbackImgEl?: HTMLImageElement | null;
  logoImgEl?: HTMLImageElement | null;
  config: InstagramLiveConfig;
  liveState: LiveOutputState;
  showSafeAreaGuide?: boolean;
  studioArt?: StudioArt | null;
  studioArtStartedAtMs?: number;
  studioArtAsOverlay?: boolean;
  pixConfig?: PixOfferConfig;
  instagramConfig?: InstagramConfig;
}

export function drawInstagramLiveFrame({
  ctx,
  width,
  height,
  videoEl,
  fallbackImgEl,
  logoImgEl,
  config,
  liveState,
  showSafeAreaGuide = false,
  studioArt = null,
  studioArtStartedAtMs = 0,
  studioArtAsOverlay = false,
  pixConfig,
  instagramConfig,
}: DrawInstagramLiveFrameOptions): void {
  // 1. Background fill
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#07090D';
  ctx.fillRect(0, 0, width, height);

  // 2. Draw active video source (or MJPEG fallback image) framed for 9:16
  let sourceEl: HTMLVideoElement | HTMLImageElement | null = null;
  let srcW = 0;
  let srcH = 0;

  if (videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
    sourceEl = videoEl;
    srcW = videoEl.videoWidth;
    srcH = videoEl.videoHeight;
  } else if (
    fallbackImgEl &&
    fallbackImgEl.complete &&
    fallbackImgEl.naturalWidth > 0 &&
    fallbackImgEl.naturalHeight > 0
  ) {
    sourceEl = fallbackImgEl;
    srcW = fallbackImgEl.naturalWidth;
    srcH = fallbackImgEl.naturalHeight;
  }

  const hasActiveVideo = Boolean(sourceEl && srcW > 0 && srcH > 0);
  const sceneMode = config.sceneMode ?? (studioArt ? (studioArtAsOverlay ? 'camera-art' : 'standby') : 'camera');
  const shouldDrawStandby = sceneMode === 'standby' || !hasActiveVideo;

  const drawInstitutionalStandby = (sublabel: string) => {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#09101f');
    grad.addColorStop(0.5, '#0c1528');
    grad.addColorStop(1, '#111827');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const halo = ctx.createRadialGradient(
      width / 2,
      height * 0.42,
      width * 0.04,
      width / 2,
      height * 0.42,
      width * 0.56
    );
    halo.addColorStop(0, 'rgba(59, 130, 246, 0.22)');
    halo.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, width, height);

    if (logoImgEl && logoImgEl.complete && logoImgEl.naturalWidth > 0) {
      const maxW = Math.round(width * 0.44);
      const maxH = Math.round(height * 0.16);
      const r = Math.min(maxW / logoImgEl.naturalWidth, maxH / logoImgEl.naturalHeight);
      const lw = logoImgEl.naturalWidth * r;
      const lh = logoImgEl.naturalHeight * r;
      ctx.save();
      ctx.globalAlpha = 0.94;
      ctx.drawImage(logoImgEl, (width - lw) / 2, height * 0.37 - lh / 2, lw, lh);
      ctx.restore();
    }

    const titleText = liveState.settings.churchName?.trim() || 'Transmissão ao Vivo';
    ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
    ctx.font = `700 ${Math.round(width * 0.042)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(titleText.slice(0, 32), width / 2, height * 0.52);

    ctx.fillStyle = 'rgba(203, 213, 225, 0.68)';
    ctx.font = `500 ${Math.round(width * 0.025)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(sublabel, width / 2, height * 0.565);
  };

  if (shouldDrawStandby) {
    if (studioArt) {
      drawStudioArtOnLiveCanvas(ctx, width, height, studioArt, {
        nowMs: Date.now(),
        startedAtMs: studioArtStartedAtMs || Date.now(),
        pixConfig,
        instagramConfig,
        logoImg: logoImgEl,
        asOverlay: false,
      });
    } else {
      drawInstitutionalStandby(
        sceneMode === 'standby'
          ? 'Já voltamos ao vivo'
          : config.videoSource === 'remote'
            ? 'Aguardando sinal da câmera sem fio...'
            : 'Aguardando câmera do computador...'
      );
    }
  } else if (sourceEl && srcW > 0 && srcH > 0) {
    const scale =
      config.fit === 'contain'
        ? Math.min(width / srcW, height / srcH)
        : Math.max(width / srcW, height / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    const drawX = (width - drawW) / 2;
    const drawY = (height - drawH) / 2;

    if (config.fit === 'contain') {
      // Fast downscaled blurred backdrop (180x320) avoids expensive full-HD Gaussian blur every frame
      const blurCanvas = getBlurBackdropCanvas();
      const bgScale = Math.max(width / srcW, height / srcH);
      const bw = srcW * bgScale;
      const bh = srcH * bgScale;
      if (blurCanvas) {
        const bCtx = blurCanvas.getContext('2d', { alpha: false });
        if (bCtx) {
          const sx = blurCanvas.width / width;
          const sy = blurCanvas.height / height;
          bCtx.save();
          bCtx.fillStyle = '#07090D';
          bCtx.fillRect(0, 0, blurCanvas.width, blurCanvas.height);
          bCtx.filter = 'blur(6px) brightness(0.45)';
          bCtx.drawImage(
            sourceEl,
            ((width - bw) / 2) * sx,
            ((height - bh) / 2) * sy,
            bw * sx,
            bh * sy
          );
          bCtx.restore();
          ctx.drawImage(blurCanvas, 0, 0, width, height);
        }
      }
    }

    ctx.save();
    if (config.mirror) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(sourceEl, drawX, drawY, drawW, drawH);
    ctx.restore();
  }

  // 3..6. Scale logical 720x1280 overlay coordinates proportionally to native canvas (e.g. 1080x1920)
  const overlayScaleX = width / IG_LOGICAL_WIDTH;
  const overlayScaleY = height / IG_LOGICAL_HEIGHT;
  ctx.save();
  ctx.scale(overlayScaleX, overlayScaleY);
  const logicalW = IG_LOGICAL_WIDTH;
  const logicalH = IG_LOGICAL_HEIGHT;

  // 3. Subtle readability gradient (top & safe-area bottom)
  const topGrad = ctx.createLinearGradient(0, 0, 0, 210);
  topGrad.addColorStop(0, 'rgba(0,0,0,0.45)');
  topGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, logicalW, 210);

  // 4. Church Logo (top-right inside safe area)
  if (config.overlays.logo && logoImgEl && logoImgEl.complete && logoImgEl.naturalWidth > 0) {
    const maxLogoW = 148;
    const maxLogoH = 74;
    const ratio = Math.min(maxLogoW / logoImgEl.naturalWidth, maxLogoH / logoImgEl.naturalHeight);
    const lw = logoImgEl.naturalWidth * ratio;
    const lh = logoImgEl.naturalHeight * ratio;
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 12;
    ctx.drawImage(logoImgEl, logicalW - lw - 34, 96, lw, lh);
    ctx.restore();
  }

  // 5. Primary Mirrored Projection Overlay (SAFE AREA: Y = 620..880 — above IG comments!)
  const safeAnchorBottom = Math.round(logicalH * 0.695); // ~890px (leaves bottom ~30% for Instagram comments!)
  const padX = 38;
  const maxCardW = logicalW - padX * 2;
  const canShowPrimary = !liveState.blackout && !liveState.clearText && !liveState.logoMode;

  if (canShowPrimary) {
    const content = liveState.content;

    if (content.kind === 'bible' && config.overlays.bible) {
      const verseText = content.text?.trim() || '';
      const verseRange =
        content.endVerse > content.startVerse
          ? `${content.startVerse}-${content.endVerse}`
          : String(content.startVerse);
      const baseRef = `${content.bookName} ${content.chapter}:${verseRange}`;
      const refText = `${baseRef}${content.translation ? ` · ${content.translation}` : ''}`.trim();
      if (verseText) {
        ctx.font = 'italic 600 31px Georgia, "Times New Roman", serif';
        const lines = wrapTextLines(ctx, verseText, maxCardW - 48, 6);
        const lineH = 40;
        const cardH = 38 + lines.length * lineH + 46;
        const cardY = safeAnchorBottom - cardH;

        ctx.fillStyle = 'rgba(7, 10, 16, 0.78)';
        drawRoundedRect(ctx, padX, cardY, maxCardW, cardH, 20);
        ctx.fill();
        ctx.strokeStyle = 'rgba(96, 165, 250, 0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Blue left accent bar
        ctx.fillStyle = '#3b82f6';
        drawRoundedRect(ctx, padX + 12, cardY + 18, 5, cardH - 36, 3);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = 'italic 600 31px Georgia, "Times New Roman", serif';
        lines.forEach((line, idx) => {
          ctx.fillText(line, padX + 30, cardY + 24 + idx * lineH);
        });

        ctx.fillStyle = '#93c5fd';
        ctx.font = '700 20px system-ui, -apple-system, sans-serif';
        ctx.fillText(refText.toUpperCase(), padX + 30, cardY + cardH - 34);
      }
    } else if (content.kind === 'song' && config.overlays.song) {
      const lyricText = content.slide?.text?.trim() || '';
      if (lyricText) {
        ctx.font = '800 36px system-ui, -apple-system, sans-serif';
        const lines = wrapTextLines(ctx, lyricText, maxCardW - 44, 5);
        const lineH = 46;
        const cardH = 44 + lines.length * lineH;
        const cardY = safeAnchorBottom - cardH;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
        drawRoundedRect(ctx, padX, cardY, maxCardW, cardH, 20);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 10;
        lines.forEach((line, idx) => {
          ctx.fillText(line, logicalW / 2, cardY + 24 + idx * lineH);
        });
        ctx.shadowBlur = 0;
      }
    } else if (content.kind === 'outline' && config.overlays.outline) {
      const bodyText = content.body?.trim() || content.headline?.trim() || '';
      const heading = content.body?.trim()
        ? content.headline?.trim() || content.label?.trim() || content.outlineTitle || ''
        : content.outlineTitle || content.label?.trim() || '';
      if (bodyText || heading) {
        ctx.font = '600 28px system-ui, -apple-system, sans-serif';
        const lines = wrapTextLines(ctx, bodyText || heading, maxCardW - 48, 5);
        const lineH = 38;
        const headerH = heading && bodyText ? 34 : 0;
        const cardH = 42 + headerH + lines.length * lineH;
        const cardY = safeAnchorBottom - cardH;

        ctx.fillStyle = 'rgba(9, 12, 18, 0.78)';
        drawRoundedRect(ctx, padX, cardY, maxCardW, cardH, 20);
        ctx.fill();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        let cursorY = cardY + 22;
        if (headerH > 0) {
          ctx.fillStyle = '#fbbf24';
          ctx.font = '700 18px system-ui, -apple-system, sans-serif';
          ctx.fillText(heading.toUpperCase().slice(0, 44), padX + 24, cursorY);
          cursorY += headerH;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '600 28px system-ui, -apple-system, sans-serif';
        lines.forEach((line, idx) => {
          ctx.fillText(line, padX + 24, cursorY + idx * lineH);
        });
      }
    } else if (content.kind === 'pix' && config.overlays.pix && content.config.pixKey) {
      const cardH = 128;
      const cardY = safeAnchorBottom - cardH;
      ctx.fillStyle = 'rgba(6, 36, 28, 0.88)';
      drawRoundedRect(ctx, padX, cardY, maxCardW, cardH, 18);
      ctx.fill();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#6ee7b7';
      ctx.font = '700 16px system-ui, -apple-system, sans-serif';
      ctx.fillText('CONTRIBUIÇÃO VIA PIX', padX + 24, cardY + 18);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 26px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(content.config.pixKey.slice(0, 38), padX + 24, cardY + 46);

      if (content.config.merchantName) {
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.font = '500 18px system-ui, -apple-system, sans-serif';
        ctx.fillText(content.config.merchantName.slice(0, 42), padX + 24, cardY + 86);
      }
    }
  }

  // 6. Lower-third Church Notice (positioned near top safe zone so it never overlaps primary verse/lyric)
  if (config.overlays.lowerThird && liveState.lowerThird.active && liveState.lowerThird.title) {
    const ltY = 186;
    const ltH = liveState.lowerThird.body ? 96 : 64;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    drawRoundedRect(ctx, padX, ltY, maxCardW, ltH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(liveState.lowerThird.title.slice(0, 46), padX + 20, ltY + 16);
    if (liveState.lowerThird.body) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = '500 18px system-ui, -apple-system, sans-serif';
      ctx.fillText(liveState.lowerThird.body.slice(0, 62), padX + 20, ltY + 50);
    }
  }

  ctx.restore();

  // 6b. Published 9:16 Studio Art overlaid when in camera-art scene mode
  if (!shouldDrawStandby && studioArt && (sceneMode === 'camera-art' || (config.sceneMode === undefined && studioArtAsOverlay))) {
    drawStudioArtOnLiveCanvas(ctx, width, height, studioArt, {
      nowMs: Date.now(),
      startedAtMs: studioArtStartedAtMs || Date.now(),
      pixConfig,
      instagramConfig,
      logoImg: logoImgEl,
      asOverlay: true,
    });
  }

  // 7. Optional visual Safe Area guide (PREVIEW ONLY — never sent to Instagram!)
  if (showSafeAreaGuide) {
    drawInstagramSafeAreaGuide(ctx, width, height);
  }

  ctx.restore();
}

export function drawInstagramSafeAreaGuide(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const overlayScaleX = width / IG_LOGICAL_WIDTH;
  const overlayScaleY = height / IG_LOGICAL_HEIGHT;
  const logicalW = IG_LOGICAL_WIDTH;
  const logicalH = IG_LOGICAL_HEIGHT;

  ctx.save();
  ctx.scale(overlayScaleX, overlayScaleY);
  // Top Instagram UI bar area
  ctx.fillStyle = 'rgba(236, 72, 153, 0.14)';
  ctx.fillRect(0, 0, logicalW, 86);
  // Bottom Instagram comments/actions zone
  const bottomZoneY = Math.round(logicalH * 0.71);
  ctx.fillRect(0, bottomZoneY, logicalW, logicalH - bottomZoneY);

  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = 'rgba(244, 114, 182, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 86);
  ctx.lineTo(logicalW, 86);
  ctx.moveTo(0, bottomZoneY);
  ctx.lineTo(logicalW, bottomZoneY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '700 18px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ÁREA DO TOPO DO INSTAGRAM', logicalW / 2, 43);
  ctx.fillText('ÁREA DE COMENTÁRIOS DO INSTAGRAM', logicalW / 2, bottomZoneY + 46);
  ctx.restore();
}
