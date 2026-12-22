import type { StudioArt } from '../types/studio';
import type {
  InstagramConfig,
  InstagramLiveConfig,
  InstagramLiveConfigPatch,
  InstagramLiveStatus,
  InstagramOverlayItemLayout,
  InstagramOverlayLayoutMap,
  InstagramOverlaySlotKey,
  LiveOutputState,
  PixOfferConfig,
} from '../types/worship';
import { drawStudioArtOnLiveCanvas } from './studioCanvas2d';

export const IG_LIVE_WIDTH = 720;
export const IG_LIVE_HEIGHT = 1280;
export const IG_LOGICAL_WIDTH = 720;
export const IG_LOGICAL_HEIGHT = 1280;
export const IG_LIVE_DEFAULT_RTMP_URL = 'rtmps://live-upload.instagram.com:443/rtmp/';
export const IG_LIVE_STORAGE_KEY = 'lumina_instagram_live_config_v1';

export const DEFAULT_INSTAGRAM_OVERLAY_LAYOUT: InstagramOverlayLayoutMap = {
  primary: { x: 50, y: 63, scale: 1, widthPct: 89 },
  lowerThird: { x: 50, y: 18, scale: 1, widthPct: 89 },
  logo: { x: 85, y: 10.5, scale: 1 },
};

export function isRemoteVideoSource(source: InstagramLiveConfig['videoSource'] | undefined): boolean {
  return source === 'remote' || source === 'remote-1' || source === 'remote-2';
}

function clampNum(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function sanitizeOverlayItem(
  raw: Partial<InstagramOverlayItemLayout> | undefined,
  fallback: InstagramOverlayItemLayout,
  hasWidth: boolean
): InstagramOverlayItemLayout {
  const x = typeof raw?.x === 'number' ? clampNum(raw.x, 0, 100) : fallback.x;
  const y = typeof raw?.y === 'number' ? clampNum(raw.y, 0, 100) : fallback.y;
  const scale =
    typeof raw?.scale === 'number'
      ? clampNum(raw.scale, hasWidth ? 0.55 : 0.45, hasWidth ? 1.85 : 2.2)
      : fallback.scale;
  if (!hasWidth) {
    return { x, y, scale };
  }
  const widthPct =
    typeof raw?.widthPct === 'number'
      ? clampNum(raw.widthPct, 40, 96)
      : fallback.widthPct ?? 89;
  return { x, y, scale, widthPct };
}

export function sanitizeInstagramOverlayLayout(
  raw?: Partial<{
    primary: Partial<InstagramOverlayItemLayout>;
    lowerThird: Partial<InstagramOverlayItemLayout>;
    logo: Partial<InstagramOverlayItemLayout>;
  }>,
  base: InstagramOverlayLayoutMap = DEFAULT_INSTAGRAM_OVERLAY_LAYOUT
): InstagramOverlayLayoutMap {
  return {
    primary: sanitizeOverlayItem(raw?.primary, base.primary, true),
    lowerThird: sanitizeOverlayItem(raw?.lowerThird, base.lowerThird, true),
    logo: sanitizeOverlayItem(raw?.logo, base.logo, false),
  };
}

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
  overlayLayout: DEFAULT_INSTAGRAM_OVERLAY_LAYOUT,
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

export function mergeInstagramLiveConfig(
  prev: InstagramLiveConfig,
  patch: InstagramLiveConfigPatch
): InstagramLiveConfig {
  const prevLayout = sanitizeInstagramOverlayLayout(prev.overlayLayout);
  const nextLayout = patch.overlayLayout
    ? {
        primary: sanitizeOverlayItem(patch.overlayLayout.primary, prevLayout.primary, true),
        lowerThird: sanitizeOverlayItem(patch.overlayLayout.lowerThird, prevLayout.lowerThird, true),
        logo: sanitizeOverlayItem(patch.overlayLayout.logo, prevLayout.logo, false),
      }
    : prevLayout;

  return {
    ...prev,
    ...patch,
    audioGain:
      typeof patch.audioGain === 'number'
        ? Math.max(0, Math.min(2, patch.audioGain))
        : prev.audioGain,
    audioDelayMs:
      typeof patch.audioDelayMs === 'number'
        ? Math.max(0, Math.min(1000, Math.round(patch.audioDelayMs)))
        : prev.audioDelayMs,
    overlays: patch.overlays ? { ...prev.overlays, ...patch.overlays } : prev.overlays,
    overlayLayout: nextLayout,
  };
}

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
      overlayLayout: sanitizeInstagramOverlayLayout(parsed.overlayLayout),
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

export interface InstagramOverlayBox {
  key: InstagramOverlaySlotKey;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  active: boolean;
}

interface ComputedLogoGeometry {
  key: 'logo';
  active: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  canDraw: boolean;
}

interface ComputedPrimaryGeometry {
  key: 'primary';
  active: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  scale: number;
  kind: 'bible' | 'song' | 'outline' | 'pix' | 'placeholder';
  lines: string[];
  refText?: string;
  heading?: string;
  lineH: number;
  headerH: number;
  pixKey?: string;
  merchantName?: string;
}

interface ComputedLowerThirdGeometry {
  key: 'lowerThird';
  active: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  scale: number;
  title: string;
  body: string;
}

function placeBoxWithinCanvas(
  centerXPct: number,
  centerYPct: number,
  w: number,
  h: number,
  logicalW: number,
  logicalH: number
): { x: number; y: number } {
  const margin = 8;
  const targetCx = (clampNum(centerXPct, 0, 100) / 100) * logicalW;
  const targetCy = (clampNum(centerYPct, 0, 100) / 100) * logicalH;
  const maxX = Math.max(margin, logicalW - w - margin);
  const maxY = Math.max(margin, logicalH - h - margin);
  return {
    x: clampNum(targetCx - w / 2, margin, maxX),
    y: clampNum(targetCy - h / 2, margin, maxY),
  };
}

function computeOverlayGeometries(
  ctx: CanvasRenderingContext2D,
  config: InstagramLiveConfig,
  liveState: LiveOutputState,
  logoImgEl?: HTMLImageElement | null
): {
  logo: ComputedLogoGeometry;
  primary: ComputedPrimaryGeometry;
  lowerThird: ComputedLowerThirdGeometry;
} {
  const logicalW = IG_LOGICAL_WIDTH;
  const logicalH = IG_LOGICAL_HEIGHT;
  const layout = sanitizeInstagramOverlayLayout(config.overlayLayout);

  // 1. Logo geometry
  const logoLayout = layout.logo;
  const hasLoadedLogo = Boolean(logoImgEl && logoImgEl.complete && logoImgEl.naturalWidth > 0);
  const maxLogoW = 148 * logoLayout.scale;
  const maxLogoH = 74 * logoLayout.scale;
  let lw = Math.round(130 * logoLayout.scale);
  let lh = Math.round(64 * logoLayout.scale);
  if (hasLoadedLogo && logoImgEl) {
    const ratio = Math.min(maxLogoW / logoImgEl.naturalWidth, maxLogoH / logoImgEl.naturalHeight);
    lw = logoImgEl.naturalWidth * ratio;
    lh = logoImgEl.naturalHeight * ratio;
  }
  const logoPos = placeBoxWithinCanvas(logoLayout.x, logoLayout.y, lw, lh, logicalW, logicalH);
  const logo: ComputedLogoGeometry = {
    key: 'logo',
    active: Boolean(config.overlays.logo && hasLoadedLogo),
    canDraw: Boolean(config.overlays.logo && hasLoadedLogo),
    x: logoPos.x,
    y: logoPos.y,
    w: lw,
    h: lh,
  };

  // 2. Primary overlay geometry (bible | song | outline | pix)
  const primaryLayout = layout.primary;
  const ps = primaryLayout.scale;
  const cardW = Math.round(logicalW * ((primaryLayout.widthPct ?? 89) / 100));
  const canShowPrimary = !liveState.blackout && !liveState.clearText && !liveState.logoMode;
  const content = liveState.content;

  let primaryKind: ComputedPrimaryGeometry['kind'] = 'placeholder';
  let lines: string[] = [];
  let refText = '';
  let heading = '';
  let lineH = Math.round(40 * ps);
  let headerH = 0;
  let cardH = Math.round(140 * ps);
  let primaryActive = false;
  let pixKey = '';
  let merchantName = '';

  if (canShowPrimary) {
    if (content.kind === 'bible' && config.overlays.bible) {
      const verseText = content.text?.trim() || '';
      const verseRange =
        content.endVerse > content.startVerse
          ? `${content.startVerse}-${content.endVerse}`
          : String(content.startVerse);
      const baseRef = `${content.bookName} ${content.chapter}:${verseRange}`;
      refText = `${baseRef}${content.translation ? ` · ${content.translation}` : ''}`.trim();
      if (verseText) {
        primaryKind = 'bible';
        primaryActive = true;
        const fontSize = Math.max(14, Math.round(31 * ps));
        ctx.font = `italic 600 ${fontSize}px Georgia, "Times New Roman", serif`;
        const innerPad = Math.round(48 * ps);
        lines = wrapTextLines(ctx, verseText, Math.max(120, cardW - innerPad), 6);
        lineH = Math.round(40 * ps);
        cardH = Math.round(38 * ps) + lines.length * lineH + Math.round(46 * ps);
      }
    } else if (content.kind === 'song' && config.overlays.song) {
      const lyricText = content.slide?.text?.trim() || '';
      if (lyricText) {
        primaryKind = 'song';
        primaryActive = true;
        const fontSize = Math.max(16, Math.round(36 * ps));
        ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
        const innerPad = Math.round(44 * ps);
        lines = wrapTextLines(ctx, lyricText, Math.max(120, cardW - innerPad), 5);
        lineH = Math.round(46 * ps);
        cardH = Math.round(44 * ps) + lines.length * lineH;
      }
    } else if (content.kind === 'outline' && config.overlays.outline) {
      const bodyText = content.body?.trim() || content.headline?.trim() || '';
      const rawHeading = content.body?.trim()
        ? content.headline?.trim() || content.label?.trim() || content.outlineTitle || ''
        : content.outlineTitle || content.label?.trim() || '';
      if (bodyText || rawHeading) {
        primaryKind = 'outline';
        primaryActive = true;
        heading = rawHeading;
        const fontSize = Math.max(14, Math.round(28 * ps));
        ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
        const innerPad = Math.round(48 * ps);
        lines = wrapTextLines(ctx, bodyText || heading, Math.max(120, cardW - innerPad), 5);
        lineH = Math.round(38 * ps);
        headerH = heading && bodyText ? Math.round(34 * ps) : 0;
        cardH = Math.round(42 * ps) + headerH + lines.length * lineH;
      }
    } else if (content.kind === 'pix' && config.overlays.pix && content.config.pixKey) {
      primaryKind = 'pix';
      primaryActive = true;
      pixKey = content.config.pixKey;
      merchantName = content.config.merchantName || '';
      cardH = Math.round(128 * ps);
    }
  }

  const primaryPos = placeBoxWithinCanvas(
    primaryLayout.x,
    primaryLayout.y,
    cardW,
    cardH,
    logicalW,
    logicalH
  );
  const primary: ComputedPrimaryGeometry = {
    key: 'primary',
    active: primaryActive,
    x: primaryPos.x,
    y: primaryPos.y,
    w: cardW,
    h: cardH,
    scale: ps,
    kind: primaryKind,
    lines,
    refText,
    heading,
    lineH,
    headerH,
    pixKey,
    merchantName,
  };

  // 3. Lower-third Church Notice geometry
  const ltLayout = layout.lowerThird;
  const ls = ltLayout.scale;
  const ltW = Math.round(logicalW * ((ltLayout.widthPct ?? 89) / 100));
  const ltActive = Boolean(
    config.overlays.lowerThird && liveState.lowerThird.active && liveState.lowerThird.title
  );
  const ltTitle = ltActive ? liveState.lowerThird.title : 'Aviso da Igreja';
  const ltBody = ltActive ? liveState.lowerThird.body : '';
  const ltH = Math.round((ltBody ? 96 : 64) * ls);
  const ltPos = placeBoxWithinCanvas(ltLayout.x, ltLayout.y, ltW, ltH, logicalW, logicalH);
  const lowerThird: ComputedLowerThirdGeometry = {
    key: 'lowerThird',
    active: ltActive,
    x: ltPos.x,
    y: ltPos.y,
    w: ltW,
    h: ltH,
    scale: ls,
    title: ltTitle,
    body: ltBody,
  };

  return { logo, primary, lowerThird };
}

let measureScratchCanvas: HTMLCanvasElement | null = null;
function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureScratchCanvas) {
    measureScratchCanvas = document.createElement('canvas');
    measureScratchCanvas.width = 16;
    measureScratchCanvas.height = 16;
  }
  return measureScratchCanvas.getContext('2d');
}

export function measureInstagramOverlayBoxes(
  config: InstagramLiveConfig,
  liveState: LiveOutputState,
  logoImgEl?: HTMLImageElement | null
): Record<InstagramOverlaySlotKey, InstagramOverlayBox> {
  const ctx = getMeasureContext();
  if (!ctx) {
    const layout = sanitizeInstagramOverlayLayout(config.overlayLayout);
    return {
      primary: {
        key: 'primary',
        xPct: Math.max(0, layout.primary.x - (layout.primary.widthPct ?? 89) / 2),
        yPct: Math.max(0, layout.primary.y - 6),
        wPct: layout.primary.widthPct ?? 89,
        hPct: 12,
        active: false,
      },
      lowerThird: {
        key: 'lowerThird',
        xPct: Math.max(0, layout.lowerThird.x - (layout.lowerThird.widthPct ?? 89) / 2),
        yPct: Math.max(0, layout.lowerThird.y - 3),
        wPct: layout.lowerThird.widthPct ?? 89,
        hPct: 6,
        active: false,
      },
      logo: {
        key: 'logo',
        xPct: Math.max(0, layout.logo.x - 9),
        yPct: Math.max(0, layout.logo.y - 2.5),
        wPct: 18,
        hPct: 5,
        active: false,
      },
    };
  }

  const g = computeOverlayGeometries(ctx, config, liveState, logoImgEl);
  const toBox = (item: {
    key: InstagramOverlaySlotKey;
    x: number;
    y: number;
    w: number;
    h: number;
    active: boolean;
  }): InstagramOverlayBox => ({
    key: item.key,
    xPct: (item.x / IG_LOGICAL_WIDTH) * 100,
    yPct: (item.y / IG_LOGICAL_HEIGHT) * 100,
    wPct: (item.w / IG_LOGICAL_WIDTH) * 100,
    hPct: (item.h / IG_LOGICAL_HEIGHT) * 100,
    active: item.active,
  });

  return {
    primary: toBox(g.primary),
    lowerThird: toBox(g.lowerThird),
    logo: toBox(g.logo),
  };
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
          : isRemoteVideoSource(config.videoSource)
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

  // 3. Subtle top readability gradient
  const topGrad = ctx.createLinearGradient(0, 0, 0, 210);
  topGrad.addColorStop(0, 'rgba(0,0,0,0.45)');
  topGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, logicalW, 210);

  const geom = computeOverlayGeometries(ctx, config, liveState, logoImgEl);

  // 4. Church Logo (free position & scale)
  if (geom.logo.canDraw && logoImgEl) {
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 12;
    ctx.drawImage(logoImgEl, geom.logo.x, geom.logo.y, geom.logo.w, geom.logo.h);
    ctx.restore();
  }

  // 5. Primary Mirrored Projection Overlay (free position, width & scale)
  if (geom.primary.active) {
    const p = geom.primary;
    const ps = p.scale;

    if (p.kind === 'bible') {
      ctx.fillStyle = 'rgba(7, 10, 16, 0.78)';
      drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 20 * ps);
      ctx.fill();
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.55)';
      ctx.lineWidth = Math.max(1.2, 2 * ps);
      ctx.stroke();

      // Blue left accent bar
      ctx.fillStyle = '#3b82f6';
      drawRoundedRect(
        ctx,
        p.x + 12 * ps,
        p.y + 18 * ps,
        Math.max(3, 5 * ps),
        Math.max(16, p.h - 36 * ps),
        3 * ps
      );
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const fontSize = Math.max(14, Math.round(31 * ps));
      ctx.font = `italic 600 ${fontSize}px Georgia, "Times New Roman", serif`;
      p.lines.forEach((line, idx) => {
        ctx.fillText(line, p.x + 30 * ps, p.y + 24 * ps + idx * p.lineH);
      });

      if (p.refText) {
        ctx.fillStyle = '#93c5fd';
        const refSize = Math.max(11, Math.round(20 * ps));
        ctx.font = `700 ${refSize}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(p.refText.toUpperCase(), p.x + 30 * ps, p.y + p.h - 34 * ps);
      }
    } else if (p.kind === 'song') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
      drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 20 * ps);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 10;
      const fontSize = Math.max(16, Math.round(36 * ps));
      ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
      p.lines.forEach((line, idx) => {
        ctx.fillText(line, p.x + p.w / 2, p.y + 24 * ps + idx * p.lineH);
      });
      ctx.shadowBlur = 0;
    } else if (p.kind === 'outline') {
      ctx.fillStyle = 'rgba(9, 12, 18, 0.78)';
      drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 20 * ps);
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = Math.max(1.2, 2 * ps);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      let cursorY = p.y + 22 * ps;
      if (p.headerH > 0 && p.heading) {
        ctx.fillStyle = '#fbbf24';
        const hSize = Math.max(11, Math.round(18 * ps));
        ctx.font = `700 ${hSize}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(p.heading.toUpperCase().slice(0, 44), p.x + 24 * ps, cursorY);
        cursorY += p.headerH;
      }
      ctx.fillStyle = '#FFFFFF';
      const fontSize = Math.max(14, Math.round(28 * ps));
      ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
      p.lines.forEach((line, idx) => {
        ctx.fillText(line, p.x + 24 * ps, cursorY + idx * p.lineH);
      });
    } else if (p.kind === 'pix' && p.pixKey) {
      ctx.fillStyle = 'rgba(6, 36, 28, 0.88)';
      drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 18 * ps);
      ctx.fill();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.65)';
      ctx.lineWidth = Math.max(1.2, 2 * ps);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#6ee7b7';
      ctx.font = `700 ${Math.max(10, Math.round(16 * ps))}px system-ui, -apple-system, sans-serif`;
      ctx.fillText('CONTRIBUIÇÃO VIA PIX', p.x + 24 * ps, p.y + 18 * ps);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.max(14, Math.round(26 * ps))}px ui-monospace, SFMono-Regular, monospace`;
      ctx.fillText(p.pixKey.slice(0, 38), p.x + 24 * ps, p.y + 46 * ps);

      if (p.merchantName) {
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.font = `500 ${Math.max(11, Math.round(18 * ps))}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(p.merchantName.slice(0, 42), p.x + 24 * ps, p.y + 86 * ps);
      }
    }
  }

  // 6. Lower-third Church Notice (free position, width & scale)
  if (geom.lowerThird.active) {
    const lt = geom.lowerThird;
    const ls = lt.scale;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    drawRoundedRect(ctx, lt.x, lt.y, lt.w, lt.h, 16 * ls);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(1, 1.5 * ls);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#fbbf24';
    ctx.font = `800 ${Math.max(12, Math.round(20 * ls))}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(lt.title.slice(0, 46), lt.x + 20 * ls, lt.y + 16 * ls);
    if (lt.body) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = `500 ${Math.max(11, Math.round(18 * ls))}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(lt.body.slice(0, 62), lt.x + 20 * ls, lt.y + 50 * ls);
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

  ctx.restore();
}

