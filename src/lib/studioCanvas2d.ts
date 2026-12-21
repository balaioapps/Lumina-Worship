import QRCode from 'qrcode';
import { resolveStudioFontCss } from '../data/studioFonts';
import { getStudioGraphicById } from '../data/studioGraphics';
import { getThemeById } from '../data/themes';
import { buildInstagramUrl, formatInstagramDisplay } from './instagramLink';
import { buildPixBrCode } from './pixBrCode';
import type { StudioArt } from '../types/studio';
import type { InstagramConfig, PixOfferConfig } from '../types/worship';

const qrImageCache = new Map<string, HTMLImageElement>();
const svgGraphicCache = new Map<string, HTMLImageElement>();

function loadCachedQr(
  payload: string,
  fetcher: (text: string) => Promise<string>
): HTMLImageElement | null {
  if (!payload) return null;
  const existing = qrImageCache.get(payload);
  if (existing) return existing.complete ? existing : null;

  const img = new Image();
  qrImageCache.set(payload, img);
  void fetcher(payload)
    .then((dataUrl) => {
      img.src = dataUrl;
    })
    .catch(() => {
      qrImageCache.delete(payload);
    });
  return null;
}

function loadCachedGraphicImg(
  graphicId: string,
  color: string,
  fillMode: 'solid' | 'gradient' | 'outline',
  g1: string,
  g2: string
): HTMLImageElement | null {
  const item = getStudioGraphicById(graphicId);
  if (!item) return null;
  const key = `${graphicId}|${color}|${fillMode}|${g1}|${g2}`;
  const existing = svgGraphicCache.get(key);
  if (existing) return existing.complete && existing.naturalWidth > 0 ? existing : null;

  let body = item.svg;
  let defs = '';
  if (fillMode === 'gradient') {
    defs = `<defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${g1}"/><stop offset="100%" stop-color="${g2}"/></linearGradient></defs>`;
    body = body.replace(/currentColor/g, 'url(#g)');
  } else if (fillMode === 'outline') {
    body = body
      .replace(/fill="currentColor"/g, `fill="none" stroke="${color}" stroke-width="3"`)
      .replace(/stroke="currentColor"/g, `stroke="${color}"`);
  } else {
    body = body.replace(/currentColor/g, color);
  }
  const preserve =
    item.category === 'molduras' || item.category === 'divisores' ? 'none' : 'xMidYMid meet';
  const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${item.viewBox}" preserveAspectRatio="${preserve}">${defs}${body}</svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
  svgGraphicCache.set(key, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

async function makeQrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 360,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#0f172a', light: '#ffffff' },
  });
}

function drawRoundedRect2d(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLines2d(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const result: string[] = [];
  for (const para of text.split(/\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      result.push('');
      continue;
    }
    let line = '';
    for (const w of words) {
      const candidate = line ? `${line} ${w}` : w;
      if (ctx.measureText(candidate).width <= maxWidth || !line) {
        line = candidate;
      } else {
        result.push(line);
        line = w;
      }
    }
    if (line) result.push(line);
  }
  return result;
}

/**
 * Renders a published 9:16 StudioArt directly onto the Instagram Live 2D canvas
 * so it transmits natively inside the RTMPS stream and mirrors to the phone return preview.
 */
export function drawStudioArtOnLiveCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  art: StudioArt,
  options: {
    nowMs: number;
    startedAtMs: number;
    pixConfig?: PixOfferConfig;
    instagramConfig?: InstagramConfig;
    logoImg?: HTMLImageElement | null;
    asOverlay?: boolean;
  }
): void {
  const { nowMs, startedAtMs, pixConfig, instagramConfig, logoImg, asOverlay } = options;
  const elapsedSec = Math.max(0, (nowMs - startedAtMs) / 1000);

  ctx.save();

  // Background
  if (!asOverlay) {
    const bg = art.background;
    if (bg.kind === 'solid' || bg.kind === 'pattern') {
      ctx.fillStyle = bg.solidColor;
      ctx.fillRect(0, 0, width, height);
    } else if (bg.kind === 'mesh') {
      const [m1, m2, m3, m4] = bg.meshColors ?? [
        bg.gradientColors[0] || '#050b18',
        bg.gradientColors[1] || '#1d4ed8',
        bg.gradientColors[2] || '#7c3aed',
        '#090d16',
      ];
      ctx.fillStyle = m1;
      ctx.fillRect(0, 0, width, height);
      const drift = bg.gradientAnimated ? Math.sin(elapsedSec * 0.35) * width * 0.08 : 0;
      const blobs: Array<[number, number, number, string]> = [
        [width * 0.18 + drift, height * 0.2, width * 0.85, m2],
        [width * 0.84 - drift, height * 0.24, width * 0.8, m3],
        [width * 0.22 - drift * 0.5, height * 0.84, width * 0.82, m4],
      ];
      for (const [bx, by, br, col] of blobs) {
        const rg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
        rg.addColorStop(0, col);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, width, height);
      }
    } else if (bg.kind === 'gradient') {
      const [c1, c2, c3] = bg.gradientColors;
      const shift = bg.gradientAnimated ? Math.sin(elapsedSec * 0.4) * width * 0.12 : 0;
      const grad =
        bg.gradientStyle === 'radial'
          ? ctx.createRadialGradient(width * 0.35, height * 0.3, 10, width * 0.5, height * 0.5, Math.max(width, height) * 0.85)
          : ctx.createLinearGradient(shift, 0, width - shift, height);
      grad.addColorStop(0, c1);
      grad.addColorStop(0.55, c2);
      grad.addColorStop(1, c3 ?? c2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    } else {
      const theme = getThemeById(bg.themeId);
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, theme.baseColor);
      grad.addColorStop(0.55, theme.midColor);
      grad.addColorStop(1, theme.glowColor);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    // Subtle atmosphere halo / particles on 2D Live canvas
    if (bg.overlayEffect && bg.overlayEffect !== 'none') {
      const inten = Math.max(0, Math.min(1, bg.overlayIntensity ?? 0.6));
      const ocol = bg.overlayColor || '#fbbf24';
      ctx.save();
      ctx.globalAlpha = inten * 0.55;
      if (bg.overlayEffect === 'gold-dust' || bg.overlayEffect === 'embers' || bg.overlayEffect === 'twinkling-stars' || bg.overlayEffect === 'snow-petals') {
        ctx.fillStyle = ocol;
        for (let i = 0; i < 18; i++) {
          const px = ((i * 73 + 17) % 100) * 0.01 * width;
          const dir = bg.overlayEffect === 'snow-petals' ? 1 : -1;
          const speed = bg.overlayEffect === 'twinkling-stars' ? 0 : 28 + (i % 5) * 12;
          const py =
            (((i * 59 + 11) % 100) * 0.01 * height + dir * elapsedSec * speed + height * 10) % height;
          const r = 2 + (i % 4);
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const rg = ctx.createRadialGradient(width * 0.5, height * 0.35, 10, width * 0.5, height * 0.45, width * 0.75);
        rg.addColorStop(0, ocol);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    }

    if ((bg.vignetteStrength ?? 0) > 0) {
      const vg = ctx.createRadialGradient(width / 2, height / 2, width * 0.25, width / 2, height / 2, Math.max(width, height) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, (bg.vignetteStrength ?? 0) * 0.8)})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, width, height);
    }

    if (bg.scrimOpacity > 0) {
      ctx.fillStyle = `rgba(0,0,0,${Math.max(0, Math.min(0.85, bg.scrimOpacity))})`;
      ctx.fillRect(0, 0, width, height);
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, width, height);
  }

  const ordered = [...art.layers].sort((a, b) => a.zIndex - b.zIndex);

  for (const layer of ordered) {
    if (!layer.visible) continue;
    let x = (layer.x / 100) * width;
    let y = (layer.y / 100) * height;
    const w = (layer.width / 100) * width;
    const h = (layer.height / 100) * height;
    let alpha = layer.opacity;
    let scale = 1;
    let extraRot = 0;

    // Gentle live loop transforms
    const phase = (elapsedSec / Math.max(1.2, layer.anim.loopDurationSec)) * Math.PI * 2;
    if (layer.anim.loop === 'float') y += Math.sin(phase) * 8;
    if (layer.anim.loop === 'float-wide') y += Math.sin(phase) * 14;
    if (layer.anim.loop === 'pulse' || layer.anim.loop === 'flash-soft') alpha *= 0.82 + Math.sin(phase) * 0.18;
    if (layer.anim.loop === 'breathe' || layer.anim.loop === 'heartbeat') scale = 1 + Math.sin(phase) * 0.035;
    if (layer.anim.loop === 'drift' || layer.anim.loop === 'pan-x') x += Math.sin(phase) * 8;
    if (layer.anim.loop === 'sway') extraRot = Math.sin(phase) * 2;
    if (layer.anim.loop === 'pendulum') extraRot = Math.sin(phase) * 4.5;
    if (layer.anim.loop === 'spin-slow') extraRot = (elapsedSec / Math.max(2, layer.anim.loopDurationSec)) * 360;
    if (layer.anim.loop === 'spin-reverse') extraRot = -(elapsedSec / Math.max(2, layer.anim.loopDurationSec)) * 360;
    if (layer.anim.loop === 'bounce-soft') y -= Math.abs(Math.sin(phase)) * 10;

    // Entrance fade-in
    const delaySec = layer.anim.entranceDelayMs / 1000;
    const durSec = Math.max(0.1, layer.anim.entranceDurationMs / 1000);
    if (layer.anim.entrance !== 'none' && elapsedSec < delaySec + durSec) {
      const t = Math.max(0, Math.min(1, (elapsedSec - delaySec) / durSec));
      alpha *= t;
      if (layer.anim.entrance === 'rise' || layer.anim.entrance === 'blur-rise' || layer.anim.entrance === 'slide-up-big') {
        y += (1 - t) * 24;
      } else if (layer.anim.entrance === 'drop' || layer.anim.entrance === 'slide-down-big') {
        y -= (1 - t) * 24;
      } else if (layer.anim.entrance === 'slide-left') {
        x -= (1 - t) * 28;
      } else if (layer.anim.entrance === 'slide-right') {
        x += (1 - t) * 28;
      } else if (layer.anim.entrance === 'zoom' || layer.anim.entrance === 'pop' || layer.anim.entrance === 'bounce-in') {
        scale *= 0.85 + 0.15 * t;
      }
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(x + w / 2, y + h / 2);
    const totalRot = (layer.rotation || 0) + extraRot;
    if (totalRot) ctx.rotate((totalRot * Math.PI) / 180);
    if (scale !== 1) ctx.scale(scale, scale);
    ctx.translate(-w / 2, -h / 2);

    const radius = ((layer.style.borderRadius ?? 0) / 1000) * width;
    const fontFamily = resolveStudioFontCss(layer.style.fontFamily);

    if (layer.kind === 'graphic' && layer.graphicId) {
      const col = layer.style.color ?? '#fbbf24';
      const [g1, g2] = layer.style.graphicGradient ?? [col, '#ffffff'];
      const gImg = loadCachedGraphicImg(
        layer.graphicId,
        col,
        layer.style.graphicFillMode ?? 'solid',
        g1,
        g2
      );
      if (gImg) {
        ctx.drawImage(gImg, 0, 0, w, h);
      }
    } else if (layer.kind === 'shape') {
      const variant = layer.style.shapeVariant ?? 'rect';
      if (variant === 'line') {
        ctx.fillStyle = layer.style.bgColor ?? '#60a5fa';
        drawRoundedRect2d(ctx, 0, 0, w, h, h / 2);
        ctx.fill();
      } else if (variant === 'ring' || variant === 'circle') {
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        if (variant === 'circle') {
          ctx.fillStyle = layer.style.bgColor ?? 'rgba(59,130,246,0.35)';
          ctx.fill();
        }
        if ((layer.style.borderWidth ?? 0) > 0 || variant === 'ring') {
          ctx.strokeStyle = layer.style.borderColor ?? '#ffffff';
          ctx.lineWidth = Math.max(1, layer.style.borderWidth ?? 2);
          ctx.stroke();
        }
      } else {
        drawRoundedRect2d(ctx, 0, 0, w, h, radius || 18);
        ctx.fillStyle = layer.style.bgColor ?? '#0f172a';
        ctx.globalAlpha *= layer.style.bgOpacity ?? 0.45;
        ctx.fill();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        if ((layer.style.borderWidth ?? 0) > 0) {
          ctx.strokeStyle = layer.style.borderColor ?? 'rgba(255,255,255,0.25)';
          ctx.lineWidth = layer.style.borderWidth ?? 1;
          ctx.stroke();
        }
      }
    } else if (layer.kind === 'badge') {
      drawRoundedRect2d(ctx, 0, 0, w, h, h / 2);
      if ((layer.style.bgOpacity ?? 0.24) > 0) {
        ctx.save();
        ctx.globalAlpha *= layer.style.bgOpacity ?? 0.24;
        ctx.fillStyle = layer.style.bgColor ?? '#1d4ed8';
        ctx.fill();
        ctx.restore();
      }
      if ((layer.style.borderWidth ?? 0) > 0) {
        ctx.strokeStyle = layer.style.borderColor ?? 'rgba(255,255,255,0.35)';
        ctx.lineWidth = layer.style.borderWidth ?? 1;
        ctx.stroke();
      }
      const fs = ((layer.style.fontSizeCqw ?? 3) / 100) * width;
      ctx.font = `${layer.style.fontWeight ?? 700} ${fs}px ${fontFamily}`;
      ctx.fillStyle = layer.style.color ?? '#bfdbfe';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = layer.style.uppercase ? (layer.text ?? '').toUpperCase() : layer.text ?? '';
      ctx.fillText(label, w / 2, h / 2, w - 16);
    } else if (layer.kind === 'text') {
      const fs = ((layer.style.fontSizeCqw ?? 5) / 100) * width;
      const weight = layer.style.fontWeight ?? 700;
      const italic = layer.style.italic ? 'italic ' : '';
      ctx.font = `${italic}${weight} ${fs}px ${fontFamily}`;
      const align = layer.style.textAlign ?? 'center';
      ctx.textAlign = align;
      ctx.textBaseline = 'top';

      const raw = layer.style.uppercase ? (layer.text ?? '').toUpperCase() : layer.text ?? '';
      const lines = wrapLines2d(ctx, raw, w);
      const lh = fs * (layer.style.lineHeight ?? 1.18);
      const totalH = lines.length * lh;
      const startY = (h - totalH) / 2;
      const tx = align === 'left' ? 0 : align === 'right' ? w : w / 2;

      // Optional highlight bar behind text
      if (layer.style.textHighlightOpacity && layer.style.textHighlightOpacity > 0 && layer.style.textHighlightColor) {
        ctx.save();
        ctx.globalAlpha *= layer.style.textHighlightOpacity;
        ctx.fillStyle = layer.style.textHighlightColor;
        lines.forEach((line, i) => {
          const tw = Math.min(w, ctx.measureText(line).width + fs * 0.5);
          const rx = align === 'left' ? 0 : align === 'right' ? w - tw : (w - tw) / 2;
          drawRoundedRect2d(ctx, rx, startY + i * lh - fs * 0.06, tw, lh * 0.94, fs * 0.16);
          ctx.fill();
        });
        ctx.restore();
      }

      if (layer.style.textShadowStyle === 'neon' || (layer.style.textGlowSize && layer.style.textGlowSize > 0)) {
        ctx.shadowColor = layer.style.textGlowColor ?? '#22d3ee';
        ctx.shadowBlur = Math.max(12, layer.style.textGlowSize ?? 20);
      } else if (layer.style.textShadow || (layer.style.textShadowStyle && layer.style.textShadowStyle !== 'none')) {
        ctx.shadowColor = 'rgba(0,0,0,0.68)';
        ctx.shadowBlur = layer.style.textShadowStyle === 'hard' ? 0 : 18;
        if (layer.style.textShadowStyle === 'hard' || layer.style.textShadowStyle === '3d') {
          ctx.shadowOffsetX = 4;
          ctx.shadowOffsetY = 4;
        }
      }

      if (layer.style.textGradient && layer.style.textGradient.length >= 2) {
        const [g1, g2, g3] = layer.style.textGradient;
        const grad = ctx.createLinearGradient(0, startY, 0, startY + Math.max(lh, totalH));
        grad.addColorStop(0, g1);
        grad.addColorStop(g3 ? 0.5 : 1, g2);
        if (g3) grad.addColorStop(1, g3);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = layer.style.color ?? '#ffffff';
      }

      const strokeW = layer.style.textStrokeWidth ?? 0;
      lines.forEach((line, i) => {
        const ly = startY + i * lh;
        if (strokeW > 0) {
          ctx.strokeStyle = layer.style.textStrokeColor ?? '#09090b';
          ctx.lineWidth = Math.max(1.5, strokeW * fs * 0.045);
          ctx.lineJoin = 'round';
          ctx.strokeText(line, tx, ly, w);
        }
        if (layer.style.color !== 'transparent' || layer.style.textGradient) {
          ctx.fillText(line, tx, ly, w);
        }
      });
    } else if (layer.kind === 'logo' && logoImg && logoImg.complete) {
      const ratio = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
      let dw = w;
      let dh = dw / ratio;
      if (dh > h) {
        dh = h;
        dw = dh * ratio;
      }
      ctx.drawImage(logoImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else if (layer.kind === 'pix-qr') {
      drawRoundedRect2d(ctx, 0, 0, w, h, radius || 20);
      ctx.fillStyle = layer.style.bgColor ?? '#ffffff';
      ctx.fill();
      const useGlobal = layer.pixUseGlobal !== false;
      const key = useGlobal ? pixConfig?.pixKey ?? '' : layer.pixKeyOverride ?? '';
      const payload = key.trim()
        ? buildPixBrCode({
            headline: '',
            subtitle: '',
            pixKey: key,
            merchantName: useGlobal
              ? pixConfig?.merchantName ?? 'IGREJA'
              : layer.pixMerchantOverride || pixConfig?.merchantName || 'IGREJA',
            merchantCity: useGlobal
              ? pixConfig?.merchantCity ?? 'BRASIL'
              : layer.pixCityOverride || pixConfig?.merchantCity || 'BRASIL',
            bankInfo: '',
            verseText: '',
          })
        : '';
      const qrImg = loadCachedQr(payload, makeQrDataUrl);
      const qrSize = Math.min(w, h) * 0.72;
      if (qrImg) {
        ctx.drawImage(qrImg, (w - qrSize) / 2, h * 0.08, qrSize, qrSize);
      }
      ctx.fillStyle = layer.style.color ?? '#064e3b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      if (layer.pixShowKeyText && key) {
        ctx.font = `700 ${Math.max(14, width * 0.028)}px "JetBrains Mono", monospace`;
        ctx.fillText(key, w / 2, h * 0.08 + qrSize + 10, w - 24);
      }
      if (layer.pixCaption) {
        ctx.font = `600 ${Math.max(12, width * 0.024)}px ${fontFamily}`;
        ctx.fillText(layer.pixCaption, w / 2, h * 0.08 + qrSize + 38, w - 24);
      }
    } else if (layer.kind === 'instagram-qr') {
      drawRoundedRect2d(ctx, 0, 0, w, h, radius || 20);
      ctx.fillStyle = layer.style.bgColor ?? '#ffffff';
      ctx.fill();
      const useGlobal = layer.igUseGlobal !== false;
      const rawHandle = useGlobal ? instagramConfig?.handle ?? '' : layer.igHandleOverride ?? '';
      const url = buildInstagramUrl(rawHandle);
      const display = formatInstagramDisplay(rawHandle);
      const qrImg = loadCachedQr(url, makeQrDataUrl);
      const qrSize = Math.min(w, h) * 0.72;
      if (qrImg) {
        ctx.drawImage(qrImg, (w - qrSize) / 2, h * 0.08, qrSize, qrSize);
      }
      ctx.fillStyle = layer.style.color ?? '#831843';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      if (display) {
        ctx.font = `800 ${Math.max(16, width * 0.036)}px ${fontFamily}`;
        ctx.fillText(display, w / 2, h * 0.08 + qrSize + 10, w - 24);
      }
      if (layer.igCaption) {
        ctx.font = `600 ${Math.max(12, width * 0.024)}px ${fontFamily}`;
        ctx.fillText(layer.igCaption, w / 2, h * 0.08 + qrSize + 40, w - 24);
      }
    } else if (layer.kind === 'countdown') {
      let remaining = 0;
      if (layer.countdownMode === 'target-time' && layer.countdownTargetTime) {
        const [hs, ms] = layer.countdownTargetTime.split(':');
        const target = new Date(nowMs);
        target.setHours(Number(hs) || 0, Number(ms) || 0, 0, 0);
        if (target.getTime() < nowMs - 60_000) target.setDate(target.getDate() + 1);
        remaining = Math.max(0, Math.ceil((target.getTime() - nowMs) / 1000));
      } else {
        remaining = Math.max(0, Math.floor((layer.countdownDurationSec ?? 300) - elapsedSec));
      }
      const p = (n: number) => String(n).padStart(2, '0');
      const hrs = Math.floor(remaining / 3600);
      const mins = Math.floor((remaining % 3600) / 60);
      const secs = remaining % 60;
      const text =
        remaining === 0 && layer.countdownFinishText
          ? layer.countdownFinishText
          : hrs > 0
            ? `${p(hrs)}:${p(mins)}:${p(secs)}`
            : `${p(mins)}:${p(secs)}`;
      const fs = ((layer.style.fontSizeCqw ?? 13) / 100) * width * (remaining === 0 ? 0.44 : 1);
      ctx.font = `${layer.style.fontWeight ?? 700} ${fs}px ${resolveStudioFontCss(layer.style.fontFamily ?? 'mono')}`;
      ctx.fillStyle = layer.style.color ?? '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = layer.style.textGlowColor ?? 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = Math.max(16, layer.style.textGlowSize ?? 20);
      ctx.fillText(text, w / 2, h / 2, w);
    } else if (layer.kind === 'agenda') {
      drawRoundedRect2d(ctx, 0, 0, w, h, radius || 18);
      ctx.save();
      ctx.globalAlpha *= layer.style.bgOpacity ?? 0.5;
      ctx.fillStyle = layer.style.bgColor ?? '#0f172a';
      ctx.fill();
      ctx.restore();
      const items = layer.agendaItems ?? [];
      const pad = 26;
      const rowH = Math.min(78, (h - pad * 2 - 36) / Math.max(1, items.length));
      let curY = pad;
      if (layer.agendaTitle) {
        ctx.font = `700 ${Math.max(14, width * 0.025)}px ${fontFamily}`;
        ctx.fillStyle = layer.style.accentColor ?? '#93c5fd';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(layer.agendaTitle.toUpperCase(), pad, curY, w - pad * 2);
        curY += 34;
      }
      items.forEach((row) => {
        ctx.font = `700 ${Math.max(14, width * 0.027)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = layer.style.accentColor ?? '#93c5fd';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(row.time, pad, curY);
        ctx.font = `700 ${Math.max(16, width * 0.032)}px ${fontFamily}`;
        ctx.fillStyle = layer.style.color ?? '#ffffff';
        ctx.fillText(row.label, pad + w * 0.25, curY - 2, w * 0.72 - pad);
        if (row.detail) {
          ctx.font = `500 ${Math.max(12, width * 0.023)}px ${fontFamily}`;
          ctx.fillStyle = layer.style.color ?? '#ffffff';
          ctx.globalAlpha *= 0.75;
          ctx.fillText(row.detail, pad + w * 0.25, curY + 26, w * 0.72 - pad);
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        }
        curY += rowH;
      });
    } else if (layer.kind === 'ticker') {
      ctx.fillStyle = layer.style.bgColor ?? '#1d4ed8';
      ctx.fillRect(0, 0, w, h);
      const raw = `${layer.text ?? 'AVISO'}   ·   ${layer.text ?? 'AVISO'}   ·   `;
      const fs = ((layer.style.fontSizeCqw ?? 3) / 100) * width;
      ctx.font = `700 ${fs}px ${fontFamily}`;
      ctx.fillStyle = layer.style.color ?? '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const speedPx = 70;
      const measured = Math.max(100, ctx.measureText(raw).width / 2);
      const offset = (elapsedSec * speedPx) % measured;
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.clip();
      ctx.fillText(raw, -offset, h / 2);
    }

    ctx.restore();
  }

  ctx.restore();
}
