import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { getThemeById } from '../../data/themes';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import { buildInstagramUrl, formatInstagramDisplay } from '../../lib/instagramLink';
import { buildPixBrCode } from '../../lib/pixBrCode';
import type {
  StudioArt,
  StudioFontFamily,
  StudioLayer,
} from '../../types/studio';
import type { InstagramConfig, PixOfferConfig } from '../../types/worship';
import { AtmosphericCanvas } from '../projector/AtmosphericCanvas';

export interface StudioArtCanvasProps {
  art: StudioArt;
  pixConfig?: PixOfferConfig;
  instagramConfig?: InstagramConfig;
  churchLogoId?: string | null;
  churchName?: string;
  /** Change this number to replay entrance animations cleanly */
  replayKey?: number;
  /** Epoch ms when the countdown duration mode started (defaults to mount time) */
  countdownStartedAt?: number;
  /** If true, disables pointer-events on inner content & softens heavy FX */
  isPreview?: boolean;
  /** Optional editor overlay rendered inside the scaled coordinate space */
  renderLayerOverlay?: (layer: StudioLayer) => ReactNode;
  /** Optional stage-level overlay (e.g. safe zone guides, snap lines) */
  stageOverlay?: ReactNode;
  /** If true, suppresses animations (e.g., ultra-small static thumbnails) */
  disableAnimations?: boolean;
}

function fontFamilyCss(family: StudioFontFamily | undefined): string {
  switch (family) {
    case 'serif':
      return 'var(--font-serif)';
    case 'classic':
      return 'var(--font-classic)';
    case 'script':
      return 'var(--font-script)';
    case 'mono':
      return 'var(--font-mono)';
    default:
      return 'var(--font-sans)';
  }
}

function hexToRgba(hex: string | undefined, alpha: number): string {
  if (!hex) return `rgba(15, 23, 42, ${alpha})`;
  const trimmed = hex.trim();
  if (trimmed.startsWith('rgba(') || trimmed.startsWith('rgb(')) {
    return trimmed;
  }
  const clean = trimmed.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(15, 23, 42, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${p(hrs)}:${p(mins)}:${p(secs)}`;
  return `${p(mins)}:${p(secs)}`;
}

function entranceKeyframeName(entrance: StudioLayer['anim']['entrance']): string | null {
  switch (entrance) {
    case 'fade':
      return 'studio-enter-fade';
    case 'rise':
      return 'studio-enter-rise';
    case 'slide-left':
      return 'studio-enter-slide-left';
    case 'slide-right':
      return 'studio-enter-slide-right';
    case 'zoom':
      return 'studio-enter-zoom';
    case 'blur-in':
      return 'studio-enter-blur';
    case 'pop':
      return 'studio-enter-pop';
    default:
      return null;
  }
}

function loopKeyframeName(loop: StudioLayer['anim']['loop']): string | null {
  switch (loop) {
    case 'float':
      return 'studio-loop-float';
    case 'pulse':
      return 'studio-loop-pulse';
    case 'breathe':
      return 'studio-loop-breathe';
    case 'sway':
      return 'studio-loop-sway';
    case 'shimmer':
      return 'studio-loop-shimmer';
    case 'drift':
      return 'studio-loop-drift';
    default:
      return null;
  }
}

function StudioMediaLayer({
  layer,
}: {
  layer: StudioLayer;
}) {
  const media = useCustomMediaUrl(layer.mediaId ?? null);
  const fit = layer.style.mediaFit ?? 'cover';
  const radius = layer.style.borderRadius
    ? `${(layer.style.borderRadius / 10).toFixed(2)}cqw`
    : '0';

  if (!media.url) {
    return (
      <div
        className="flex h-full w-full items-center justify-center border border-dashed border-white/30 bg-white/10 text-center font-display-sans font-medium text-white/75"
        style={{ borderRadius: radius, fontSize: '1.8cqw' }}
      >
        {layer.kind === 'video' ? 'Selecione um vídeo' : 'Selecione uma imagem'}
      </div>
    );
  }

  if (layer.kind === 'video' || media.kind === 'video') {
    return (
      <video
        src={media.url}
        autoPlay
        loop
        muted
        playsInline
        className="h-full w-full"
        style={{ objectFit: fit, borderRadius: radius }}
      />
    );
  }

  return (
    <img
      src={media.url}
      alt={layer.name}
      referrerPolicy="no-referrer"
      className="h-full w-full"
      style={{ objectFit: fit, borderRadius: radius }}
    />
  );
}

function StudioLogoLayer({
  churchLogoId,
  churchName,
  layer,
}: {
  churchLogoId?: string | null;
  churchName?: string;
  layer: StudioLayer;
}) {
  const logo = useCustomMediaUrl(churchLogoId ?? null);
  if (logo.url) {
    return (
      <img
        src={logo.url}
        alt={churchName || 'Logo da igreja'}
        referrerPolicy="no-referrer"
        className="h-full w-full drop-shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
        style={{ objectFit: layer.style.mediaFit ?? 'contain' }}
      />
    );
  }
  const initial = (churchName || 'L').trim().slice(0, 1).toUpperCase();
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div
        className="flex aspect-square h-[88%] max-w-[88%] items-center justify-center rounded-full border border-white/35 bg-white/12 font-classic-serif font-bold text-white"
        style={{ fontSize: '3.2cqw' }}
      >
        {initial}
      </div>
    </div>
  );
}

function StudioPixQrLayer({
  layer,
  pixConfig,
  isVertical,
}: {
  layer: StudioLayer;
  pixConfig?: PixOfferConfig;
  isVertical: boolean;
}) {
  const useGlobal = layer.pixUseGlobal !== false;
  const effectiveKey = useGlobal
    ? pixConfig?.pixKey ?? ''
    : layer.pixKeyOverride ?? '';
  const effectiveMerchant = useGlobal
    ? pixConfig?.merchantName ?? 'IGREJA'
    : layer.pixMerchantOverride || pixConfig?.merchantName || 'IGREJA';
  const effectiveCity = useGlobal
    ? pixConfig?.merchantCity ?? 'BRASIL'
    : layer.pixCityOverride || pixConfig?.merchantCity || 'BRASIL';

  const payload = useMemo(() => {
    if (!effectiveKey.trim()) return '';
    return buildPixBrCode({
      headline: '',
      subtitle: '',
      pixKey: effectiveKey,
      merchantName: effectiveMerchant,
      merchantCity: effectiveCity,
      bankInfo: pixConfig?.bankInfo ?? '',
      verseText: '',
    });
  }, [effectiveKey, effectiveMerchant, effectiveCity, pixConfig?.bankInfo]);

  const [qrUrl, setQrUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!payload) {
      setQrUrl(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(payload, {
      width: 480,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [payload]);

  const radius = layer.style.borderRadius
    ? `${(layer.style.borderRadius / 10).toFixed(2)}cqw`
    : '2.4cqw';
  const borderWidth = layer.style.borderWidth ?? 2;

  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center overflow-hidden p-[2.2cqw]"
      style={{
        backgroundColor: hexToRgba(layer.style.bgColor ?? '#ffffff', layer.style.bgOpacity ?? 0.98),
        borderRadius: radius,
        border:
          borderWidth > 0
            ? `${borderWidth}px solid ${layer.style.borderColor ?? '#34d399'}`
            : 'none',
        boxShadow: layer.style.boxShadow ? '0 18px 50px rgba(0,0,0,0.42)' : 'none',
        color: layer.style.color ?? '#064e3b',
      }}
    >
      <div className="flex min-h-0 w-full flex-1 items-center justify-center">
        {qrUrl ? (
          <img
            src={qrUrl}
            alt="QR Code PIX"
            className="max-h-full max-w-full aspect-square object-contain"
          />
        ) : (
          <div
            className="flex aspect-square h-[88%] max-w-[88%] items-center justify-center rounded-[1.2cqw] border border-dashed border-slate-300 bg-slate-50 px-[2cqw] text-center font-display-sans font-medium text-slate-600"
            style={{ fontSize: isVertical ? '3.1cqw' : '1.4cqw' }}
          >
            Configure a chave PIX
          </div>
        )}
      </div>
      {layer.pixShowKeyText && effectiveKey && (
        <div
          className="mt-[1.1cqw] max-w-full truncate font-mono font-semibold tabular-nums"
          style={{
            fontSize: `${(layer.style.fontSizeCqw ?? (isVertical ? 2.9 : 1.25)).toFixed(2)}cqw`,
          }}
        >
          {effectiveKey}
        </div>
      )}
      {layer.pixCaption && (
        <div
          className="mt-[0.6cqw] text-center font-display-sans font-semibold opacity-80"
          style={{
            fontSize: `${((layer.style.fontSizeCqw ?? (isVertical ? 2.9 : 1.25)) * 0.92).toFixed(2)}cqw`,
            lineHeight: 1.25,
          }}
        >
          {layer.pixCaption}
        </div>
      )}
    </div>
  );
}

function StudioInstagramQrLayer({
  layer,
  instagramConfig,
  isVertical,
}: {
  layer: StudioLayer;
  instagramConfig?: InstagramConfig;
  isVertical: boolean;
}) {
  const useGlobal = layer.igUseGlobal !== false;
  const rawHandle = useGlobal
    ? instagramConfig?.handle ?? ''
    : layer.igHandleOverride ?? '';
  const url = useMemo(() => buildInstagramUrl(rawHandle), [rawHandle]);
  const display = useMemo(() => formatInstagramDisplay(rawHandle), [rawHandle]);

  const [qrUrl, setQrUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!url) {
      setQrUrl(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(url, {
      width: 480,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((res) => {
        if (!cancelled) setQrUrl(res);
      })
      .catch(() => {
        if (!cancelled) setQrUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  const radius = layer.style.borderRadius
    ? `${(layer.style.borderRadius / 10).toFixed(2)}cqw`
    : '2.4cqw';
  const borderWidth = layer.style.borderWidth ?? 2;

  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center overflow-hidden p-[2.2cqw]"
      style={{
        backgroundColor: hexToRgba(layer.style.bgColor ?? '#ffffff', layer.style.bgOpacity ?? 0.98),
        borderRadius: radius,
        border:
          borderWidth > 0
            ? `${borderWidth}px solid ${layer.style.borderColor ?? '#f472b6'}`
            : 'none',
        boxShadow: layer.style.boxShadow ? '0 18px 50px rgba(0,0,0,0.42)' : 'none',
        color: layer.style.color ?? '#831843',
      }}
    >
      <div className="flex min-h-0 w-full flex-1 items-center justify-center">
        {qrUrl ? (
          <img
            src={qrUrl}
            alt={`QR Code Instagram ${display}`}
            className="max-h-full max-w-full aspect-square object-contain"
          />
        ) : (
          <div
            className="flex aspect-square h-[88%] max-w-[88%] items-center justify-center rounded-[1.2cqw] border border-dashed border-slate-300 bg-slate-50 px-[2cqw] text-center font-display-sans font-medium text-slate-600"
            style={{ fontSize: isVertical ? '3.1cqw' : '1.4cqw' }}
          >
            Configure o @ do Instagram
          </div>
        )}
      </div>
      {display && (
        <div
          className="mt-[1.1cqw] max-w-full truncate font-display-sans font-extrabold"
          style={{
            fontSize: `${((layer.style.fontSizeCqw ?? (isVertical ? 3.2 : 1.4)) * 1.15).toFixed(2)}cqw`,
          }}
        >
          {display}
        </div>
      )}
      {layer.igCaption && (
        <div
          className="mt-[0.5cqw] text-center font-display-sans font-semibold opacity-75"
          style={{
            fontSize: `${((layer.style.fontSizeCqw ?? (isVertical ? 3.0 : 1.25)) * 0.92).toFixed(2)}cqw`,
            lineHeight: 1.25,
          }}
        >
          {layer.igCaption}
        </div>
      )}
    </div>
  );
}

function StudioCountdownLayer({
  layer,
  startedAt,
}: {
  layer: StudioLayer;
  startedAt: number;
}) {
  const computeRemaining = () => {
    if (layer.countdownMode === 'target-time' && layer.countdownTargetTime) {
      const [hStr, mStr] = layer.countdownTargetTime.split(':');
      const h = Number(hStr);
      const m = Number(mStr);
      if (Number.isFinite(h) && Number.isFinite(m)) {
        const now = new Date();
        const target = new Date(now);
        target.setHours(h, m, 0, 0);
        if (target.getTime() < now.getTime() - 60_000) {
          target.setDate(target.getDate() + 1);
        }
        return Math.max(0, Math.ceil((target.getTime() - now.getTime()) / 1000));
      }
    }
    const dur = Math.max(0, layer.countdownDurationSec ?? 300);
    const elapsed = Math.floor((Date.now() - startedAt) / 1000);
    return Math.max(0, dur - elapsed);
  };

  const [remaining, setRemaining] = useState<number>(computeRemaining);

  useEffect(() => {
    setRemaining(computeRemaining());
    const id = window.setInterval(() => {
      setRemaining(computeRemaining());
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer.countdownMode, layer.countdownDurationSec, layer.countdownTargetTime, startedAt]);

  const finished = remaining === 0;
  const label = finished && layer.countdownFinishText
    ? layer.countdownFinishText
    : formatClock(remaining);

  return (
    <div
      className="flex h-full w-full items-center justify-center tabular-nums"
      style={{
        fontFamily: fontFamilyCss(layer.style.fontFamily ?? 'mono'),
        fontSize: finished
          ? `${((layer.style.fontSizeCqw ?? 10) * 0.42).toFixed(2)}cqw`
          : `${(layer.style.fontSizeCqw ?? 10).toFixed(2)}cqw`,
        fontWeight: layer.style.fontWeight ?? 700,
        textAlign: layer.style.textAlign ?? 'center',
        color: layer.style.color ?? '#ffffff',
        letterSpacing: finished ? '0.12em' : '0.02em',
        lineHeight: 1.02,
        textShadow: layer.style.textShadow ? '0 8px 34px rgba(0,0,0,0.55)' : 'none',
      }}
    >
      {label}
    </div>
  );
}

export function StudioArtCanvas({
  art,
  pixConfig,
  instagramConfig,
  churchLogoId,
  churchName,
  replayKey = 0,
  countdownStartedAt,
  isPreview = false,
  renderLayerOverlay,
  stageOverlay,
  disableAnimations = false,
}: StudioArtCanvasProps) {
  const isVertical = art.format === '9:16';
  const [mountTime] = useState<number>(() => Date.now());
  const effectiveCountdownStart = countdownStartedAt ?? mountTime;

  const bg = art.background;
  const bgTheme = useMemo(() => getThemeById(bg.themeId), [bg.themeId]);
  const bgMedia = useCustomMediaUrl(bg.kind === 'media' ? bg.mediaId : null);

  const orderedLayers = useMemo(
    () => [...art.layers].sort((a, b) => a.zIndex - b.zIndex),
    [art.layers]
  );

  const gradientCss = useMemo(() => {
    const [c1, c2, c3] = bg.gradientColors;
    const stops = c3 ? `${c1} 0%, ${c2} 52%, ${c3} 100%` : `${c1} 0%, ${c2} 100%`;
    if (bg.gradientStyle === 'radial') {
      return `radial-gradient(circle at 35% 30%, ${stops})`;
    }
    return `linear-gradient(${bg.gradientAngle}deg, ${stops})`;
  }, [bg.gradientAngle, bg.gradientColors, bg.gradientStyle]);

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden bg-black"
      style={{ containerType: 'inline-size' }}
    >
      {/* Background Layer */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ filter: bg.blurPx > 0 ? `blur(${bg.blurPx}px)` : undefined }}
      >
        {bg.kind === 'theme' && (
          <AtmosphericCanvas
            theme={bgTheme}
            motionSpeed={bg.motionSpeed}
            scrimOpacity={bg.scrimOpacity}
            isPreview={isPreview}
          />
        )}

        {bg.kind === 'solid' && (
          <div className="h-full w-full" style={{ backgroundColor: bg.solidColor }} />
        )}

        {bg.kind === 'gradient' && (
          <div
            className={`absolute inset-0 ${
              bg.gradientAnimated && !disableAnimations ? 'studio-bg-animated studio-respect-reduced' : ''
            }`}
            style={{ background: gradientCss }}
          />
        )}

        {bg.kind === 'media' && (
          <>
            {bgMedia.url ? (
              bgMedia.kind === 'video' || bg.mediaKind === 'video' ? (
                <video
                  src={bgMedia.url}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="h-full w-full"
                  style={{ objectFit: bg.mediaFit ?? 'cover' }}
                />
              ) : (
                <img
                  src={bgMedia.url}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className={`h-full w-full ${
                    !disableAnimations ? 'studio-bg-animated studio-respect-reduced' : ''
                  }`}
                  style={{ objectFit: bg.mediaFit ?? 'cover' }}
                />
              )
            ) : (
              <div className="h-full w-full" style={{ background: gradientCss }} />
            )}
          </>
        )}

        {bg.kind !== 'theme' && bg.scrimOpacity > 0 && (
          <div
            className="absolute inset-0"
            style={{ backgroundColor: `rgba(0,0,0,${Math.max(0, Math.min(0.9, bg.scrimOpacity))})` }}
          />
        )}
      </div>

      {/* Content Layers */}
      <div className="relative z-10 h-full w-full">
        {orderedLayers.map((layer) => {
          if (!layer.visible) return null;

          const entranceName = !disableAnimations ? entranceKeyframeName(layer.anim.entrance) : null;
          const loopName = !disableAnimations ? loopKeyframeName(layer.anim.loop) : null;

          const entranceStyle: CSSProperties = entranceName
            ? {
                animation: `${entranceName} ${layer.anim.entranceDurationMs}ms cubic-bezier(0.16,1,0.3,1) ${layer.anim.entranceDelayMs}ms both`,
              }
            : {};

          const loopStyle: CSSProperties = loopName
            ? {
                animation: `${loopName} ${Math.max(1.2, layer.anim.loopDurationSec)}s ease-in-out ${
                  layer.anim.entranceDelayMs + (entranceName ? layer.anim.entranceDurationMs : 0)
                }ms infinite`,
                willChange: 'transform, opacity, filter',
              }
            : {};

          const radius = layer.style.borderRadius
            ? `${(layer.style.borderRadius / 10).toFixed(2)}cqw`
            : undefined;
          const hasBg = typeof layer.style.bgOpacity === 'number' && layer.style.bgOpacity > 0;
          const borderW = layer.style.borderWidth ?? 0;

          const renderContent = () => {
            switch (layer.kind) {
              case 'shape': {
                const variant = layer.style.shapeVariant ?? 'rect';
                if (variant === 'line') {
                  return (
                    <div
                      className="h-full w-full"
                      style={{
                        backgroundColor: hexToRgba(layer.style.bgColor ?? '#60a5fa', layer.style.bgOpacity ?? 1),
                        borderRadius: '999px',
                      }}
                    />
                  );
                }
                if (variant === 'circle' || variant === 'ring') {
                  return (
                    <div
                      className="h-full w-full rounded-full"
                      style={{
                        backgroundColor:
                          variant === 'ring'
                            ? 'transparent'
                            : hexToRgba(layer.style.bgColor ?? '#3b82f6', layer.style.bgOpacity ?? 0.35),
                        border:
                          borderW > 0 || variant === 'ring'
                            ? `${Math.max(1, borderW)}px solid ${layer.style.borderColor ?? '#ffffff'}`
                            : 'none',
                        backdropFilter: layer.style.backdropBlurPx
                          ? `blur(${layer.style.backdropBlurPx}px)`
                          : undefined,
                      }}
                    />
                  );
                }
                return (
                  <div
                    className="h-full w-full"
                    style={{
                      backgroundColor: hexToRgba(layer.style.bgColor ?? '#0f172a', layer.style.bgOpacity ?? 0.45),
                      borderRadius: radius ?? '2.2cqw',
                      border:
                        borderW > 0
                          ? `${borderW}px solid ${layer.style.borderColor ?? 'rgba(255,255,255,0.2)'}`
                          : 'none',
                      backdropFilter: layer.style.backdropBlurPx
                        ? `blur(${layer.style.backdropBlurPx}px)`
                        : undefined,
                      boxShadow: layer.style.boxShadow ? '0 16px 46px rgba(0,0,0,0.4)' : undefined,
                    }}
                  />
                );
              }

              case 'badge':
                return (
                  <div
                    className="flex h-full w-full items-center px-[1.4cqw]"
                    style={{
                      justifyContent:
                        layer.style.textAlign === 'left'
                          ? 'flex-start'
                          : layer.style.textAlign === 'right'
                            ? 'flex-end'
                            : 'center',
                      fontFamily: fontFamilyCss(layer.style.fontFamily ?? 'sans'),
                      fontSize: `${(layer.style.fontSizeCqw ?? (isVertical ? 3 : 1.4)).toFixed(2)}cqw`,
                      fontWeight: layer.style.fontWeight ?? 700,
                      textTransform: layer.style.uppercase ? 'uppercase' : 'none',
                      letterSpacing: `${layer.style.letterSpacingEm ?? 0.2}em`,
                      color: layer.style.color ?? '#bfdbfe',
                      backgroundColor: hasBg
                        ? hexToRgba(layer.style.bgColor ?? '#1d4ed8', layer.style.bgOpacity ?? 0.24)
                        : 'transparent',
                      border:
                        borderW > 0
                          ? `${borderW}px solid ${layer.style.borderColor ?? 'rgba(255,255,255,0.35)'}`
                          : 'none',
                      borderRadius: radius ?? '999px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <span className="truncate">{layer.text ?? ''}</span>
                  </div>
                );

              case 'text':
                return (
                  <div
                    className="flex h-full w-full flex-col justify-center overflow-hidden"
                    style={{
                      fontFamily: fontFamilyCss(layer.style.fontFamily ?? 'sans'),
                      fontSize: `${(layer.style.fontSizeCqw ?? (isVertical ? 5.6 : 2.8)).toFixed(2)}cqw`,
                      fontWeight: layer.style.fontWeight ?? 700,
                      fontStyle: layer.style.italic ? 'italic' : 'normal',
                      textTransform: layer.style.uppercase ? 'uppercase' : 'none',
                      letterSpacing: layer.style.letterSpacingEm
                        ? `${layer.style.letterSpacingEm}em`
                        : undefined,
                      lineHeight: layer.style.lineHeight ?? 1.18,
                      textAlign: layer.style.textAlign ?? 'center',
                      color: layer.style.color ?? '#ffffff',
                      textShadow: layer.style.textShadow
                        ? '0 4px 22px rgba(0,0,0,0.58)'
                        : undefined,
                      backgroundColor: hasBg
                        ? hexToRgba(layer.style.bgColor ?? '#0f172a', layer.style.bgOpacity ?? 0.5)
                        : 'transparent',
                      borderRadius: radius,
                      border:
                        borderW > 0
                          ? `${borderW}px solid ${layer.style.borderColor ?? 'rgba(255,255,255,0.2)'}`
                          : undefined,
                      padding: layer.style.paddingCqw ? `${layer.style.paddingCqw}cqw` : undefined,
                      whiteSpace: 'pre-wrap',
                      textWrap: 'balance',
                    }}
                  >
                    {layer.text ?? ''}
                  </div>
                );

              case 'image':
              case 'video':
                return <StudioMediaLayer layer={layer} />;

              case 'logo':
                return (
                  <StudioLogoLayer
                    churchLogoId={churchLogoId}
                    churchName={churchName}
                    layer={layer}
                  />
                );

              case 'pix-qr':
                return (
                  <StudioPixQrLayer
                    layer={layer}
                    pixConfig={pixConfig}
                    isVertical={isVertical}
                  />
                );

              case 'instagram-qr':
                return (
                  <StudioInstagramQrLayer
                    layer={layer}
                    instagramConfig={instagramConfig}
                    isVertical={isVertical}
                  />
                );

              case 'countdown':
                return (
                  <StudioCountdownLayer
                    layer={layer}
                    startedAt={effectiveCountdownStart}
                  />
                );

              case 'agenda': {
                const items = layer.agendaItems ?? [];
                const fs = layer.style.fontSizeCqw ?? (isVertical ? 3.4 : 1.7);
                return (
                  <div
                    className="flex h-full w-full flex-col justify-center overflow-hidden p-[2.6cqw]"
                    style={{
                      backgroundColor: hexToRgba(layer.style.bgColor ?? '#0f172a', layer.style.bgOpacity ?? 0.48),
                      backdropFilter: layer.style.backdropBlurPx
                        ? `blur(${layer.style.backdropBlurPx}px)`
                        : undefined,
                      borderRadius: radius ?? '2.2cqw',
                      border:
                        borderW > 0
                          ? `${borderW}px solid ${layer.style.borderColor ?? 'rgba(255,255,255,0.22)'}`
                          : 'none',
                      fontFamily: fontFamilyCss(layer.style.fontFamily ?? 'sans'),
                      color: layer.style.color ?? '#ffffff',
                    }}
                  >
                    {layer.agendaTitle && (
                      <div
                        className="mb-[1.8cqw] font-bold uppercase tracking-[0.2em] opacity-80"
                        style={{
                          fontSize: `${(fs * 0.72).toFixed(2)}cqw`,
                          color: layer.style.accentColor ?? '#93c5fd',
                        }}
                      >
                        {layer.agendaTitle}
                      </div>
                    )}
                    <div className="flex flex-col gap-[1.3cqw]">
                      {items.map((row) => (
                        <div
                          key={row.id}
                          className="flex items-baseline gap-[2cqw] border-b border-white/12 pb-[1.1cqw] last:border-b-0 last:pb-0"
                        >
                          <span
                            className="shrink-0 font-mono font-bold tabular-nums"
                            style={{
                              fontSize: `${(fs * 0.94).toFixed(2)}cqw`,
                              color: layer.style.accentColor ?? '#93c5fd',
                              minWidth: isVertical ? '22%' : '20%',
                            }}
                          >
                            {row.time}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div
                              className="truncate font-bold"
                              style={{ fontSize: `${(fs * 1.12).toFixed(2)}cqw`, lineHeight: 1.2 }}
                            >
                              {row.label}
                            </div>
                            {row.detail && (
                              <div
                                className="truncate opacity-75"
                                style={{ fontSize: `${(fs * 0.8).toFixed(2)}cqw`, lineHeight: 1.25 }}
                              >
                                {row.detail}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              }

              case 'ticker': {
                const rawText = (layer.text ?? '').trim() || 'AVISO  ·  SEJAM BEM-VINDOS';
                const repeated = `${rawText}    ·    ${rawText}    ·    `;
                const speed = Math.max(8, layer.tickerSpeedSec ?? 22);
                const dir = layer.tickerDirection === 'right' ? 'studio-ticker-right' : 'studio-ticker-left';
                return (
                  <div
                    className="flex h-full w-full items-center overflow-hidden"
                    style={{
                      backgroundColor: hexToRgba(layer.style.bgColor ?? '#1d4ed8', layer.style.bgOpacity ?? 0.94),
                      color: layer.style.color ?? '#ffffff',
                      fontFamily: fontFamilyCss(layer.style.fontFamily ?? 'sans'),
                      fontSize: `${(layer.style.fontSizeCqw ?? (isVertical ? 3.1 : 1.5)).toFixed(2)}cqw`,
                      fontWeight: layer.style.fontWeight ?? 700,
                      textTransform: layer.style.uppercase ? 'uppercase' : 'none',
                      letterSpacing: `${layer.style.letterSpacingEm ?? 0.16}em`,
                    }}
                  >
                    <div
                      className="flex shrink-0 whitespace-nowrap studio-respect-reduced"
                      style={
                        !disableAnimations
                          ? { animation: `${dir} ${speed}s linear infinite`, willChange: 'transform' }
                          : undefined
                      }
                    >
                      <span className="pr-[4cqw]">{repeated}</span>
                      <span className="pr-[4cqw]">{repeated}</span>
                    </div>
                  </div>
                );
              }
            }
          };

          return (
            <div
              key={`${layer.id}-${replayKey}`}
              className="studio-respect-reduced"
              style={{
                position: 'absolute',
                left: `${layer.x}%`,
                top: `${layer.y}%`,
                width: `${layer.width}%`,
                height: `${layer.height}%`,
                opacity: layer.opacity,
                transform: layer.rotation ? `rotate(${layer.rotation}deg)` : undefined,
                zIndex: layer.zIndex,
                pointerEvents: isPreview && !renderLayerOverlay ? 'none' : undefined,
              }}
            >
              <div className="h-full w-full studio-respect-reduced" style={entranceStyle}>
                <div className="h-full w-full studio-respect-reduced" style={loopStyle}>
                  {renderContent()}
                </div>
              </div>
              {renderLayerOverlay ? renderLayerOverlay(layer) : null}
            </div>
          );
        })}
      </div>

      {stageOverlay ? <div className="pointer-events-none absolute inset-0 z-20">{stageOverlay}</div> : null}
    </div>
  );
}
