import { memo, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { getInstagramQrTheme, getPixQrTheme } from '../../data/qrThemes';
import { getStudioAssetById } from '../../data/studioAssetPack';
import { getThemeById, resolveActiveProjectionThemeId } from '../../data/themes';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import { buildInstagramUrl, formatInstagramDisplay } from '../../lib/instagramLink';
import { buildPixBrCode } from '../../lib/pixBrCode';
import {
  getFreeEditorialSlot,
  parseKineticMultiLineSlide,
  parseKineticSlide,
  sanitizeProjectionSlideText,
} from '../../lib/typographyEngine';
import type { LiveOutputState, NoticeCategory } from '../../types/worship';
import { AtmosphericCanvas } from './AtmosphericCanvas';
import { StudioArtCanvas } from '../studio/StudioArtCanvas';

interface ProjectionCanvasProps {
  state: LiveOutputState;
  customMediaUrl?: string | null;
  customMediaKind?: 'image' | 'video' | null;
  localCameraStream?: MediaStream | null;
  isPreview?: boolean;
}

const CATEGORY_LABELS: Record<NoticeCategory, string> = {
  geral: 'AVISO',
  estacionamento: 'ESTACIONAMENTO',
  oferta: 'CONTRIBUIÇÃO',
  agenda: 'AGENDA DA IGREJA',
};

function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const ProjectionCanvas = memo(function ProjectionCanvas({
  state,
  customMediaUrl,
  customMediaKind,
  localCameraStream: _localCameraStream = null,
  isPreview = false,
}: ProjectionCanvasProps) {
  const theme = getThemeById(
    resolveActiveProjectionThemeId(state.settings, state.content.kind, {
      logoMode: state.logoMode,
      countdownActive: state.countdown.active,
    })
  );
  const [liveRemaining, setLiveRemaining] = useState(state.countdown.remainingSeconds);
  const [pixQrDataUrl, setPixQrDataUrl] = useState<string | null>(null);
  const [instagramQrDataUrl, setInstagramQrDataUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Resolve full-screen presentation media, sermon slides & church logo directly from IndexedDB
  const activeMediaId =
    state.content.kind === 'media'
      ? state.content.mediaId
      : state.content.kind === 'sermon'
        ? state.content.mediaId
        : null;
  const presentationMedia = useCustomMediaUrl(activeMediaId);
  const presentationAsset = getStudioAssetById(activeMediaId);
  const customMediaAsset = getStudioAssetById(state.settings.customMediaId);
  const qrCustomBgId =
    state.content.kind === 'pix'
      ? state.content.config.customBgMediaId ?? null
      : state.content.kind === 'instagram'
        ? state.content.config.customBgMediaId ?? null
        : null;
  const qrCustomBg = useCustomMediaUrl(qrCustomBgId);
  const churchLogo = useCustomMediaUrl(state.settings.churchLogoId);

  // Countdown tick aligned to exact second boundaries so digits & DMX lights lock together
  useEffect(() => {
    const targetTs = state.countdown.targetTimestamp;
    const computeRemaining = () => {
      if (state.countdown.running && targetTs) {
        return Math.max(0, Math.ceil((targetTs - Date.now()) / 1000));
      }
      return state.countdown.remainingSeconds;
    };

    const initial = computeRemaining();
    setLiveRemaining(initial);
    if (!state.countdown.running || !targetTs || initial <= 0) return;

    let timerId: number | null = null;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const now = Date.now();
      const remMs = targetTs - now;
      if (remMs <= 0) {
        setLiveRemaining(0);
        return;
      }
      setLiveRemaining(Math.ceil(remMs / 1000));
      const msUntilNextFlip = ((remMs - 1) % 1000) + 1;
      const waitMs = isPreview && document.hidden ? 500 : Math.min(msUntilNextFlip + 2, 1000);
      timerId = window.setTimeout(tick, waitMs);
    };

    const firstRemMs = targetTs - Date.now();
    if (firstRemMs > 0) {
      const firstFlip = ((firstRemMs - 1) % 1000) + 1;
      timerId = window.setTimeout(
        tick,
        isPreview && document.hidden ? 500 : Math.min(firstFlip + 2, 1000)
      );
    }

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [state.countdown.running, state.countdown.targetTimestamp, state.countdown.remainingSeconds, isPreview]);

  // Generate offline EMVCo BR Code QR whenever PIX slide is active
  const pixPayload =
    state.content.kind === 'pix' ? buildPixBrCode(state.content.config) : '';

  useEffect(() => {
    if (!pixPayload) {
      setPixQrDataUrl(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(pixPayload, {
      width: 520,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#090C10',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setPixQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPixQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [pixPayload]);

  // Generate offline Instagram profile QR code whenever Instagram slide is active
  const instagramUrl =
    state.content.kind === 'instagram' ? buildInstagramUrl(state.content.config.handle) : '';

  useEffect(() => {
    if (!instagramUrl) {
      setInstagramQrDataUrl(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(instagramUrl, {
      width: 520,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#090C10',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setInstagramQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setInstagramQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [instagramUrl]);

  // Sync full-screen video playback state (play/pause/restart)
  const mediaPlaying = state.content.kind === 'media' ? state.content.playing : false;
  const mediaRestartNonce = state.content.kind === 'media' ? state.content.restartNonce : 0;

  useEffect(() => {
    const el = videoRef.current;
    if (!el || state.content.kind !== 'media' || state.content.mediaKind !== 'video') return;
    if (mediaPlaying) {
      void el.play().catch(() => {
        // autoplay policy fallback
      });
    } else {
      el.pause();
    }
  }, [mediaPlaying, presentationMedia.url, state.content.kind]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !mediaRestartNonce) return;
    el.currentTime = 0;
    if (mediaPlaying) {
      void el.play().catch(() => {});
    }
  }, [mediaRestartNonce, mediaPlaying]);

  const fontScale = state.settings.fontScale || 1;
  const transition = state.settings.transition;
  const verticalPos = state.settings.verticalPosition || 'center';
  const verticalAlignClass =
    verticalPos === 'top'
      ? 'justify-start pt-[9cqw]'
      : verticalPos === 'bottom'
        ? 'justify-end pb-[9cqw]'
        : 'justify-center';

  const shadowStrength = Math.max(0.2, Math.min(1, state.settings.textShadowStrength ?? 0.6));
  const lyricTextShadow = `0 ${(0.35 + shadowStrength * 0.45).toFixed(2)}cqw ${(1.2 + shadowStrength * 2.1).toFixed(2)}cqw rgba(0,0,0,${(0.28 + shadowStrength * 0.62).toFixed(2)}), 0 0 ${(0.6 + shadowStrength * 1.1).toFixed(2)}cqw rgba(0,0,0,${(0.18 + shadowStrength * 0.48).toFixed(2)})`;

  const lineAnimClass =
    transition === 'cinematic'
      ? 'anim-cinematic-line'
      : transition === 'dissolve'
        ? 'anim-dissolve'
        : transition === 'slide'
          ? 'anim-slide'
          : transition === 'zoom'
            ? 'anim-zoom'
            : transition === 'blur'
              ? 'anim-blur'
              : '';

  const serifAnimClass =
    transition === 'cinematic'
      ? 'anim-cinematic-serif'
      : transition === 'dissolve'
        ? 'anim-dissolve'
        : transition === 'slide'
          ? 'anim-slide'
          : transition === 'zoom'
            ? 'anim-zoom'
            : transition === 'blur'
              ? 'anim-blur'
              : '';

  // Unique content key so animations trigger cleanly on every slide/verse change
  const contentKey =
    state.content.kind === 'song'
      ? `song-${state.content.songId}-${state.content.slide.id}-${state.content.slide.text}-${state.content.slide.emphasisIndex ?? 'auto'}-${state.content.slide.alignment ?? 'auto'}-${state.settings.typographyStyle || 'editorial'}`
      : state.content.kind === 'bible'
        ? `bible-${state.content.translation}-${state.content.secondaryTranslation ?? 'single'}-${state.content.bookId}-${state.content.chapter}-${state.content.startVerse}-${state.content.endVerse}-${state.content.partIndex ?? 0}`
        : state.content.kind === 'outline'
          ? `outline-${state.content.outlineId}-${state.content.blockIndex}-${state.content.headline}-${state.content.body ?? ''}`
          : state.content.kind === 'notice'
            ? `notice-${state.content.noticeId}-${state.content.title}-${state.content.body}`
            : state.content.kind === 'media'
              ? `media-${state.content.mediaId}-${state.content.fit}`
              : state.content.kind === 'sermon'
                ? `sermon-${state.content.deckId}-${state.content.slideIndex}-${state.content.fit}`
                : state.content.kind === 'pix'
                  ? `pix-${state.content.config.pixKey}-${state.content.config.headline}`
                  : state.content.kind === 'studio-art'
                    ? `studio-${state.content.artId}-${state.content.slideIndex ?? 0}-${state.content.nonce ?? 0}`
                    : 'idle';

  const isFullscreenMediaStage =
    !state.clearText &&
    !state.countdown.active &&
    !state.logoMode &&
    (state.content.kind === 'media' ||
      state.content.kind === 'sermon' ||
      state.content.kind === 'studio-art');

  const renderPrimaryStage = () => {
    if (state.clearText) {
      return null;
    }

    // Countdown takes stage when active
    if (state.countdown.active) {
      const finishMsg = state.countdown.finishMessage?.trim();
      const showFinishMsg = liveRemaining === 0 && Boolean(finishMsg);
      return (
        <div
          key="countdown-view"
          className={`flex h-full w-full flex-col items-center justify-center px-[8cqw] text-center ${lineAnimClass}`}
        >
          <p
            className="font-display-sans font-extrabold uppercase tracking-[0.22em] text-white/80"
            style={{ fontSize: `${(2.1 * fontScale).toFixed(2)}cqw` }}
          >
            {state.countdown.headline || 'O CULTO COMEÇA EM BREVE'}
          </p>
          <div
            className={`leading-none tracking-tight text-white drop-shadow-[0_6px_32px_rgba(0,0,0,0.55)] ${
              showFinishMsg
                ? 'font-display-sans font-black uppercase tracking-[0.06em] text-amber-200 drop-shadow-[0_0_40px_rgba(251,191,36,0.65)]'
                : 'font-mono tabular-nums font-bold'
            }`}
            style={{
              fontSize: `${((showFinishMsg ? 7.8 : 16.5) * fontScale).toFixed(2)}cqw`,
              marginTop: '1.6cqw',
            }}
          >
            {showFinishMsg ? finishMsg : formatCountdown(liveRemaining)}
          </div>
          {state.countdown.subtext && (
            <p
              className="font-editorial-serif italic text-white/85"
              style={{
                fontSize: `${(3.1 * fontScale).toFixed(2)}cqw`,
                marginTop: '1.8cqw',
              }}
            >
              {state.countdown.subtext}
            </p>
          )}
        </div>
      );
    }

    // Logo / standby screen (with optional uploaded Church Logo image)
    if (state.logoMode || state.content.kind === 'idle') {
      const showNameWithLogo = state.settings.showChurchNameWithLogo ?? true;
      return (
        <div
          key="logo-standby"
          className={`flex h-full w-full flex-col items-center justify-center px-[10cqw] text-center ${lineAnimClass}`}
        >
          {churchLogo.url ? (
            <>
              {state.settings.churchSubtitle && (
                <span
                  className="font-display-sans font-extrabold uppercase tracking-[0.26em] text-white/75"
                  style={{
                    fontSize: `${(1.65 * fontScale).toFixed(2)}cqw`,
                    marginBottom: '2cqw',
                  }}
                >
                  {state.settings.churchSubtitle}
                </span>
              )}
              <img
                src={churchLogo.url}
                alt={state.settings.churchName || 'Logo da igreja'}
                className="object-contain drop-shadow-[0_12px_40px_rgba(0,0,0,0.58)]"
                style={{
                  maxHeight: showNameWithLogo ? '26cqw' : '36cqw',
                  maxWidth: '56cqw',
                }}
              />
              {showNameWithLogo && state.settings.churchName && (
                <h1
                  className="font-editorial-serif italic font-bold text-white"
                  style={{
                    fontSize: `${(4.8 * fontScale).toFixed(2)}cqw`,
                    lineHeight: 1.1,
                    marginTop: '2.2cqw',
                    textShadow: lyricTextShadow,
                  }}
                >
                  {state.settings.churchName}
                </h1>
              )}
            </>
          ) : (
            <>
              <span
                className="font-display-sans font-extrabold uppercase tracking-[0.26em] text-white/75"
                style={{ fontSize: `${(1.8 * fontScale).toFixed(2)}cqw` }}
              >
                {state.settings.churchSubtitle || 'BEM-VINDOS'}
              </span>
              <h1
                className="font-editorial-serif italic font-bold text-white"
                style={{
                  fontSize: `${(8.6 * fontScale).toFixed(2)}cqw`,
                  lineHeight: 1.08,
                  marginTop: '1.2cqw',
                  textShadow: lyricTextShadow,
                }}
              >
                {state.settings.churchName || 'Lumina Worship'}
              </h1>
            </>
          )}
        </div>
      );
    }

    // Full-screen Sermon Slide (PDF page or Image slide)
    if (state.content.kind === 'sermon') {
      const fitClass = state.content.fit === 'cover' ? 'object-cover' : 'object-contain';
      return (
        <div
          key={contentKey}
          className={`flex h-full w-full items-center justify-center bg-black ${lineAnimClass}`}
        >
          {presentationMedia.url ? (
            <img
              src={presentationMedia.url}
              alt={`${state.content.deckName} — Slide ${state.content.slideIndex + 1}`}
              className={`h-full w-full ${fitClass}`}
            />
          ) : (
            <div className="text-center text-white/60" style={{ fontSize: '2cqw' }}>
              Carregando slide da pregação...
            </div>
          )}
        </div>
      );
    }

    // Full-screen Media (Image flyer or Announcement Video)
    if (state.content.kind === 'media') {
      const fitClass = state.content.fit === 'cover' ? 'object-cover' : 'object-contain';
      return (
        <div
          key={contentKey}
          className={`flex h-full w-full items-center justify-center bg-black ${lineAnimClass}`}
        >
          {presentationMedia.url ? (
            state.content.mediaKind === 'video' ? (
              <video
                ref={videoRef}
                src={presentationMedia.url}
                autoPlay={state.content.playing}
                loop={state.content.loop}
                muted={isPreview ? true : state.content.muted}
                playsInline
                className={`h-full w-full ${fitClass}`}
              />
            ) : (
              <img
                src={presentationMedia.url}
                alt={state.content.name}
                referrerPolicy="no-referrer"
                className={`h-full w-full ${fitClass}`}
                style={{
                  filter: presentationAsset?.photoFilter,
                  objectPosition: presentationAsset?.objectPosition,
                }}
              />
            )
          ) : (
            <div className="text-center text-white/60" style={{ fontSize: '2cqw' }}>
              Carregando mídia...
            </div>
          )}
        </div>
      );
    }

    // Official PIX Offering Screen
    if (state.content.kind === 'pix') {
      const { config } = state.content;
      const qrTheme = getPixQrTheme(config.themeId);
      const hasCustomBg = Boolean(qrCustomBg.url);
      const useLightText = hasCustomBg ? true : !qrTheme.isLight;
      const showThemedBackdrop = hasCustomBg || qrTheme.id !== 'global';
      const overlayAlpha = Math.max(0.15, Math.min(0.88, config.bgOverlayOpacity ?? 0.55));
      const ts = config.textScales ?? {};
      const clampText = (v?: number) => Math.max(0.5, Math.min(2.2, v ?? 1));
      const clampQr = (v?: number) => Math.max(0.6, Math.min(1.4, v ?? 1));
      const qrDim = `${(25.5 * clampQr(ts.qrSize)).toFixed(2)}cqw`;
      return (
        <div key={contentKey} className={`relative flex h-full w-full items-center ${lineAnimClass}`}>
          {showThemedBackdrop && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {!hasCustomBg && (
                <div
                  className="absolute inset-0"
                  style={{ background: qrTheme.backgroundCss }}
                />
              )}
              {hasCustomBg &&
                (qrCustomBg.kind === 'video' ? (
                  <video
                    src={qrCustomBg.url ?? undefined}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={qrCustomBg.url ?? undefined}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ))}
              {hasCustomBg && (
                <div
                  className="absolute inset-0"
                  style={{ backgroundColor: `rgba(5, 8, 14, ${overlayAlpha})` }}
                />
              )}
            </div>
          )}

          <div className="relative z-10 flex h-full w-full items-center justify-between gap-[4.5cqw] px-[7cqw] py-[5cqw]">
            <div className="flex min-w-0 flex-1 flex-col items-start text-left">
              <span
                className="font-display-sans font-extrabold uppercase tracking-[0.24em]"
                style={{
                  fontSize: `${(1.55 * fontScale * clampText(ts.badge)).toFixed(2)}cqw`,
                  color: hasCustomBg ? '#6ee7b7' : qrTheme.accentHex,
                }}
              >
                CONTRIBUIÇÃO VIA PIX
              </span>
              <h2
                className={`font-editorial-serif italic font-bold drop-shadow-[0_6px_28px_rgba(0,0,0,0.42)] ${serifAnimClass}`}
                style={{
                  fontSize: `${(6.1 * fontScale * clampText(ts.headline)).toFixed(2)}cqw`,
                  lineHeight: 1.05,
                  marginTop: '1cqw',
                  color: useLightText ? '#FFFFFF' : qrTheme.headlineColor,
                }}
              >
                {config.headline || 'Dízimos e Ofertas'}
              </h2>
              {config.subtitle && (
                <p
                  className="font-display-sans font-medium"
                  style={{
                    fontSize: `${(2.15 * fontScale * clampText(ts.subtitle)).toFixed(2)}cqw`,
                    lineHeight: 1.35,
                    marginTop: '1.4cqw',
                    maxWidth: '52cqw',
                    color: useLightText ? 'rgba(255,255,255,0.88)' : qrTheme.subtitleColor,
                  }}
                >
                  {config.subtitle}
                </p>
              )}

              <div
                className="mt-[2.6cqw] rounded-[1.2cqw] border px-[2.4cqw] py-[1.6cqw] backdrop-blur-md"
                style={{
                  maxWidth: '54cqw',
                  backgroundColor: hasCustomBg ? 'rgba(0,0,0,0.52)' : qrTheme.cardBgCss,
                  borderColor: hasCustomBg ? 'rgba(255,255,255,0.22)' : qrTheme.cardBorderCss,
                }}
              >
                <div
                  className="font-display-sans font-bold uppercase tracking-[0.18em]"
                  style={{
                    fontSize: `${(1.25 * fontScale * clampText(ts.keyLabel)).toFixed(2)}cqw`,
                    color: hasCustomBg ? '#6ee7b7' : qrTheme.accentHex,
                  }}
                >
                  CHAVE PIX
                </div>
                <div
                  className="mt-[0.4cqw] break-all font-mono font-bold tabular-nums"
                  style={{
                    fontSize: `${(2.85 * fontScale * clampText(ts.pixKey)).toFixed(2)}cqw`,
                    lineHeight: 1.15,
                    color: useLightText ? '#FFFFFF' : '#0f172a',
                  }}
                >
                  {config.pixKey || 'Chave não configurada'}
                </div>
                {config.merchantName && (
                  <div
                    className="mt-[0.5cqw] font-display-sans font-medium"
                    style={{
                      fontSize: `${(1.55 * fontScale * clampText(ts.merchantName)).toFixed(2)}cqw`,
                      color: useLightText ? 'rgba(255,255,255,0.82)' : 'rgba(30,41,59,0.85)',
                    }}
                  >
                    {config.merchantName}
                  </div>
                )}
                {config.bankInfo && (
                  <div
                    className="mt-[0.3cqw] font-display-sans"
                    style={{
                      fontSize: `${(1.35 * fontScale * clampText(ts.bankInfo)).toFixed(2)}cqw`,
                      color: useLightText ? 'rgba(255,255,255,0.68)' : 'rgba(51,65,85,0.75)',
                    }}
                  >
                    {config.bankInfo}
                  </div>
                )}
              </div>

              {config.verseText && (
                <p
                  className="mt-[2.2cqw] font-editorial-serif italic"
                  style={{
                    fontSize: `${(1.95 * fontScale * clampText(ts.verseText)).toFixed(2)}cqw`,
                    lineHeight: 1.35,
                    maxWidth: '52cqw',
                    color: useLightText ? 'rgba(255,255,255,0.82)' : 'rgba(51,65,85,0.85)',
                  }}
                >
                  {config.verseText}
                </p>
              )}
            </div>

            {/* High-contrast White QR Code Card */}
            <div className="flex shrink-0 flex-col items-center">
              <div
                className="rounded-[2.4cqw] p-[0.45cqw] shadow-[0_20px_60px_rgba(0,0,0,0.45)]"
                style={{
                  background: qrTheme.qrFrameCss,
                }}
              >
                <div className="rounded-[2cqw] bg-white p-[1.9cqw]">
                  {pixQrDataUrl ? (
                    <img
                      src={pixQrDataUrl}
                      alt="QR Code PIX"
                      className="block"
                      style={{ width: qrDim, height: qrDim }}
                    />
                  ) : (
                    <div
                      className="flex items-center justify-center bg-slate-100 text-center font-medium text-slate-600"
                      style={{ width: qrDim, height: qrDim, fontSize: '1.5cqw' }}
                    >
                      Informe uma chave PIX
                    </div>
                  )}
                </div>
              </div>
              <span
                className="mt-[1.4cqw] font-display-sans font-bold uppercase tracking-[0.2em]"
                style={{
                  fontSize: `${(1.3 * fontScale * clampText(ts.qrCaption)).toFixed(2)}cqw`,
                  color: useLightText ? 'rgba(255,255,255,0.8)' : 'rgba(30,41,59,0.75)',
                }}
              >
                ESCANEIE COM O APP DO BANCO
              </span>
            </div>
          </div>
        </div>
      );
    }

    // Native real-time Studio Art (16:9 published snapshot, same model as PIX & Instagram)
    if (state.content.kind === 'studio-art') {
      const { art, pixConfig, instagramConfig, transition, startedAt } = state.content;
      const trMap: Record<string, string> = {
        none: '',
        fade: 'anim-dissolve',
        slide: 'anim-slide',
        'slide-right': 'studio-tr-slide-right',
        'slide-up': 'studio-tr-slide-up',
        'slide-down': 'studio-tr-slide-down',
        zoom: 'anim-zoom',
        'zoom-out': 'studio-tr-zoom-out',
        blur: 'anim-blur',
        flip: 'studio-tr-flip',
        'wipe-right': 'studio-tr-wipe-right',
        'wipe-up': 'studio-tr-wipe-up',
        iris: 'studio-tr-iris',
        'flash-white': 'studio-tr-flash-white',
      };
      const trClass = trMap[transition] ?? 'anim-dissolve';
      return (
        <div key={contentKey} className={`h-full w-full ${trClass}`}>
          <StudioArtCanvas
            art={art}
            pixConfig={pixConfig}
            instagramConfig={instagramConfig}
            churchLogoId={state.settings.churchLogoId}
            churchName={state.settings.churchName}
            replayKey={state.content.nonce ?? 0}
            countdownStartedAt={startedAt}
            isPreview={isPreview}
          />
        </div>
      );
    }

    // Instagram QR Code Screen
    if (state.content.kind === 'instagram') {
      const { config } = state.content;
      const qrTheme = getInstagramQrTheme(config.themeId);
      const hasCustomBg = Boolean(qrCustomBg.url);
      const useLightText = hasCustomBg ? true : !qrTheme.isLight;
      const showThemedBackdrop = hasCustomBg || qrTheme.id !== 'global';
      const overlayAlpha = Math.max(0.15, Math.min(0.88, config.bgOverlayOpacity ?? 0.52));
      const ts = config.textScales ?? {};
      const clampText = (v?: number) => Math.max(0.5, Math.min(2.2, v ?? 1));
      const clampQr = (v?: number) => Math.max(0.6, Math.min(1.4, v ?? 1));
      const qrDim = `${(25.5 * clampQr(ts.qrSize)).toFixed(2)}cqw`;
      const displayHandle = formatInstagramDisplay(config.handle);
      return (
        <div key={contentKey} className={`relative flex h-full w-full items-center ${lineAnimClass}`}>
          {showThemedBackdrop && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {!hasCustomBg && (
                <div
                  className="absolute inset-0"
                  style={{ background: qrTheme.backgroundCss }}
                />
              )}
              {hasCustomBg &&
                (qrCustomBg.kind === 'video' ? (
                  <video
                    src={qrCustomBg.url ?? undefined}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={qrCustomBg.url ?? undefined}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ))}
              {hasCustomBg && (
                <div
                  className="absolute inset-0"
                  style={{ backgroundColor: `rgba(8, 6, 14, ${overlayAlpha})` }}
                />
              )}
            </div>
          )}

          <div className="relative z-10 flex h-full w-full items-center justify-between gap-[4.5cqw] px-[7cqw] py-[5cqw]">
            <div className="flex min-w-0 flex-1 flex-col items-start text-left">
              <span
                className="font-display-sans font-extrabold uppercase tracking-[0.24em]"
                style={{
                  fontSize: `${(1.55 * fontScale * clampText(ts.badge)).toFixed(2)}cqw`,
                  color: hasCustomBg ? '#f9a8d4' : qrTheme.accentHex,
                }}
              >
                INSTAGRAM OFICIAL
              </span>
              <h2
                className={`font-editorial-serif italic font-bold drop-shadow-[0_6px_28px_rgba(0,0,0,0.42)] ${serifAnimClass}`}
                style={{
                  fontSize: `${(6.1 * fontScale * clampText(ts.headline)).toFixed(2)}cqw`,
                  lineHeight: 1.05,
                  marginTop: '1cqw',
                  color: useLightText ? '#FFFFFF' : qrTheme.headlineColor,
                }}
              >
                {config.headline || 'Siga a nossa Igreja'}
              </h2>
              {config.subtitle && (
                <p
                  className="font-display-sans font-medium"
                  style={{
                    fontSize: `${(2.15 * fontScale * clampText(ts.subtitle)).toFixed(2)}cqw`,
                    lineHeight: 1.35,
                    marginTop: '1.4cqw',
                    maxWidth: '52cqw',
                    color: useLightText ? 'rgba(255,255,255,0.88)' : qrTheme.subtitleColor,
                  }}
                >
                  {config.subtitle}
                </p>
              )}

              <div
                className="mt-[2.6cqw] rounded-[1.2cqw] border px-[2.6cqw] py-[1.7cqw] backdrop-blur-md"
                style={{
                  maxWidth: '54cqw',
                  backgroundColor: hasCustomBg ? 'rgba(0,0,0,0.52)' : qrTheme.cardBgCss,
                  borderColor: hasCustomBg ? 'rgba(244,114,182,0.4)' : qrTheme.cardBorderCss,
                }}
              >
                <div
                  className="font-display-sans font-bold uppercase tracking-[0.18em]"
                  style={{
                    fontSize: `${(1.25 * fontScale * clampText(ts.profileLabel)).toFixed(2)}cqw`,
                    color: hasCustomBg ? '#f9a8d4' : qrTheme.accentHex,
                  }}
                >
                  NOSSO PERFIL
                </div>
                <div
                  className="mt-[0.4cqw] break-all font-display-sans font-extrabold"
                  style={{
                    fontSize: `${(3.6 * fontScale * clampText(ts.handle)).toFixed(2)}cqw`,
                    lineHeight: 1.1,
                    color: useLightText ? '#FFFFFF' : '#0f172a',
                  }}
                >
                  {displayHandle || '@suaigreja'}
                </div>
                {config.ctaText && (
                  <div
                    className="mt-[0.7cqw] font-display-sans"
                    style={{
                      fontSize: `${(1.45 * fontScale * clampText(ts.ctaText)).toFixed(2)}cqw`,
                      color: useLightText ? 'rgba(255,255,255,0.78)' : 'rgba(51,65,85,0.78)',
                    }}
                  >
                    {config.ctaText}
                  </div>
                )}
              </div>
            </div>

            {/* High-contrast White QR Code Card with Theme Frame */}
            <div className="flex shrink-0 flex-col items-center">
              <div
                className="rounded-[2.4cqw] p-[0.55cqw] shadow-[0_20px_60px_rgba(0,0,0,0.45)]"
                style={{
                  background: qrTheme.qrFrameCss,
                }}
              >
                <div className="rounded-[2cqw] bg-white p-[1.9cqw]">
                  {instagramQrDataUrl ? (
                    <img
                      src={instagramQrDataUrl}
                      alt={`QR Code Instagram ${displayHandle}`}
                      className="block"
                      style={{ width: qrDim, height: qrDim }}
                    />
                  ) : (
                    <div
                      className="flex items-center justify-center bg-slate-100 text-center font-medium text-slate-600"
                      style={{ width: qrDim, height: qrDim, fontSize: '1.5cqw' }}
                    >
                      Informe o @ da igreja
                    </div>
                  )}
                </div>
              </div>
              <span
                className="mt-[1.4cqw] font-display-sans font-bold uppercase tracking-[0.2em]"
                style={{
                  fontSize: `${(1.3 * fontScale * clampText(ts.qrCaption)).toFixed(2)}cqw`,
                  color: useLightText ? 'rgba(255,255,255,0.82)' : 'rgba(30,41,59,0.75)',
                }}
              >
                APONTE A CÂMERA DO CELULAR
              </span>
            </div>
          </div>
        </div>
      );
    }

    // Song lyric slide — 4 editorial & LED typography styles
    if (state.content.kind === 'song') {
      const cleanSlideText = sanitizeProjectionSlideText(state.content.slide.text);
      const safeSlide =
        cleanSlideText === state.content.slide.text
          ? state.content.slide
          : { ...state.content.slide, text: cleanSlideText };
      const kinetic = parseKineticSlide(safeSlide, state.content.slideIndex);
      const typoStyle = state.settings.typographyStyle || 'editorial';
      const isLeft =
        (typoStyle === 'editorial' || typoStyle === 'editorial-pulse') &&
        kinetic.resolvedAlignment === 'left';
      const plainLine = kinetic.tokens.join(' ');
      const rawSlideText = safeSlide.text;
      const isMultiLineSlide = rawSlideText.includes('\n');
      const displayPlainText = isMultiLineSlide ? rawSlideText.replace(/\*/g, '') : plainLine;
      const charCount = rawSlideText.length;
      const lengthFactor =
        charCount > 110
          ? 0.54
          : charCount > 82
            ? 0.62
            : charCount > 60
              ? 0.7
              : charCount > 44
                ? 0.78
                : charCount > 32
                  ? 0.88
                  : 1.0;

      if (isMultiLineSlide) {
        const multiLines = parseKineticMultiLineSlide(
          safeSlide,
          state.content.slideIndex
        );
        const lineCount = multiLines.length;
        const maxLineLen = multiLines.reduce(
          (max, l) => Math.max(max, l.tokens.join(' ').length),
          0
        );

        // Balanced auto-scale so 2, 3, or 4 lines fit inside the 16:9 safe zone without clipping
        const countFactor =
          lineCount <= 2 ? 0.92 : lineCount === 3 ? 0.78 : lineCount === 4 ? 0.66 : 0.56;
        const widthFactor =
          maxLineLen > 42
            ? 0.68
            : maxLineLen > 34
              ? 0.78
              : maxLineLen > 26
                ? 0.88
                : maxLineLen > 20
                  ? 0.95
                  : 1.0;
        const multiScale = fontScale * countFactor * widthFactor;

        // Editorial styles (clássico, pulsante e livre) — 1 palavra em serifa itálica por linha (2 a 4 no total)
        if (
          typoStyle === 'editorial' ||
          typoStyle === 'editorial-pulse' ||
          typoStyle === 'editorial-pulse-free'
        ) {
          const isFree = typoStyle === 'editorial-pulse-free';
          const isPulse = typoStyle === 'editorial-pulse' || isFree;
          const slot = isFree
            ? getFreeEditorialSlot(state.content.slideIndex, state.content.songId)
            : null;
          const slotScale = slot ? slot.scaleFactor : 1.0;
          const sansMulti = 3.05 * multiScale * slotScale;
          const serifMulti = 5.65 * multiScale * slotScale;
          const alignItemsClass = slot
            ? slot.align === 'left'
              ? 'items-start text-left'
              : slot.align === 'right'
                ? 'items-end text-right'
                : 'items-center text-center'
            : isLeft
              ? 'items-start text-left'
              : 'items-center text-center';
          const justifyLineClass = slot
            ? slot.align === 'left'
              ? 'justify-start'
              : slot.align === 'right'
                ? 'justify-end'
                : 'justify-center'
            : isLeft
              ? 'justify-start'
              : 'justify-center';

          const linesBlock = (
            <div
              className={`flex flex-col ${alignItemsClass}`}
              style={{
                gap: `${(lineCount >= 4 ? 0.75 : lineCount === 3 ? 0.95 : 1.2).toFixed(2)}cqw`,
                textShadow: lyricTextShadow,
              }}
            >
              {multiLines.map((ln, lIdx) => (
                <div
                  key={lIdx}
                  className={`flex flex-wrap items-baseline ${justifyLineClass} ${lineAnimClass}`}
                  style={{
                    columnGap: `${(0.28 * sansMulti).toFixed(2)}cqw`,
                    rowGap: '0.1cqw',
                    lineHeight: 1.08,
                  }}
                >
                  {ln.prefix && (
                    <span
                      className="font-display-sans font-extrabold uppercase tracking-[0.04em] text-white/95"
                      style={{ fontSize: `${sansMulti.toFixed(2)}cqw` }}
                    >
                      {ln.prefix}
                    </span>
                  )}
                  {ln.emphasisWord && (
                    <span
                      className={`font-editorial-serif italic font-bold text-white ${serifAnimClass}`}
                      style={{
                        fontSize: `${serifMulti.toFixed(2)}cqw`,
                        letterSpacing: '-0.015em',
                        lineHeight: 0.94,
                        paddingRight: '0.08em',
                      }}
                    >
                      {isPulse ? (
                        <span
                          className="anim-emphasis-pulse inline-block"
                          style={{ animationDelay: `${(lIdx * 0.35).toFixed(2)}s` }}
                        >
                          {ln.emphasisWord}
                        </span>
                      ) : (
                        ln.emphasisWord
                      )}
                    </span>
                  )}
                  {ln.suffix && (
                    <span
                      className="font-display-sans font-extrabold uppercase tracking-[0.04em] text-white/95"
                      style={{ fontSize: `${sansMulti.toFixed(2)}cqw` }}
                    >
                      {ln.suffix}
                    </span>
                  )}
                </div>
              ))}
            </div>
          );

          if (isFree && slot) {
            // Keep tall 3–5 line blocks strictly inside the 16:9 safe broadcast frame
            const safePositionStyle =
              lineCount >= 3
                ? {
                    top: '50%',
                    ...(slot.align === 'left'
                      ? { left: '7.5%', transform: 'translateY(-50%)' }
                      : slot.align === 'right'
                        ? { right: '7.5%', transform: 'translateY(-50%)' }
                        : { left: '50%', transform: 'translate(-50%, -50%)' }),
                  }
                : slot.positionStyle;
            return (
              <div key={`${contentKey}-grouped-${typoStyle}`} className="relative h-full w-full">
                <div
                  className={`absolute flex flex-col ${alignItemsClass}`}
                  style={{
                    ...safePositionStyle,
                    maxWidth: `${Math.min(86, slot.maxWidthCqw + (lineCount >= 3 ? 18 : 12))}cqw`,
                  }}
                >
                  {linesBlock}
                </div>
              </div>
            );
          }

          return (
            <div
              key={`${contentKey}-grouped-${typoStyle}`}
              className={`flex h-full w-full flex-col ${verticalAlignClass} ${
                isLeft ? 'items-start px-[9cqw] text-left' : 'items-center px-[7.5cqw] text-center'
              }`}
            >
              <div className="max-w-[88cqw]">{linesBlock}</div>
            </div>
          );
        }

        // Script multilinha — 1 palavra em caligrafia de adoração por linha
        if (typoStyle === 'script') {
          const ctxMulti = 2.6 * multiScale;
          const scriptMulti = 5.95 * multiScale;
          return (
            <div
              key={`${contentKey}-grouped-script`}
              className={`flex h-full w-full flex-col items-center px-[7.5cqw] text-center ${verticalAlignClass}`}
            >
              <div
                className={`flex max-w-[88cqw] flex-col items-center ${lineAnimClass}`}
                style={{
                  gap: `${(lineCount >= 4 ? 0.65 : 0.95).toFixed(2)}cqw`,
                  textShadow: lyricTextShadow,
                }}
              >
                {multiLines.map((ln, lIdx) => (
                  <div
                    key={lIdx}
                    className="flex flex-wrap items-baseline justify-center"
                    style={{ columnGap: `${(0.28 * ctxMulti).toFixed(2)}cqw`, lineHeight: 1.06 }}
                  >
                    {ln.prefix && (
                      <span
                        className="font-display-sans font-semibold uppercase tracking-[0.14em] text-white/85"
                        style={{ fontSize: `${ctxMulti.toFixed(2)}cqw` }}
                      >
                        {ln.prefix}
                      </span>
                    )}
                    {ln.emphasisWord && (
                      <span
                        className={`font-worship-script font-bold text-white ${serifAnimClass}`}
                        style={{ fontSize: `${scriptMulti.toFixed(2)}cqw`, lineHeight: 0.96, paddingRight: '0.08em' }}
                      >
                        {ln.emphasisWord}
                      </span>
                    )}
                    {ln.suffix && (
                      <span
                        className="font-display-sans font-semibold uppercase tracking-[0.14em] text-white/85"
                        style={{ fontSize: `${ctxMulti.toFixed(2)}cqw` }}
                      >
                        {ln.suffix}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        }

        // Destaque com Faixa Luminosa multilinha — 1 faixa por linha
        if (typoStyle === 'highlight') {
          const hlMulti = 4.2 * multiScale;
          const ribbonBg = `${theme.glowColor}cc`;
          const ribbonBorder = `${theme.accentColor}88`;
          return (
            <div
              key={`${contentKey}-grouped-highlight`}
              className={`flex h-full w-full flex-col items-center px-[7.5cqw] text-center ${verticalAlignClass}`}
            >
              <div
                className={`flex max-w-[88cqw] flex-col items-center ${lineAnimClass}`}
                style={{
                  gap: `${(lineCount >= 4 ? 0.8 : 1.05).toFixed(2)}cqw`,
                  textShadow: lyricTextShadow,
                }}
              >
                {multiLines.map((ln, lIdx) => (
                  <p
                    key={lIdx}
                    className="font-display-sans font-extrabold tracking-[-0.01em] text-white/92"
                    style={{ fontSize: `${hlMulti.toFixed(2)}cqw`, lineHeight: 1.24, textWrap: 'balance' }}
                  >
                    {ln.tokens.map((tok, idx) => {
                      const isEmph = idx === ln.emphasisIndex;
                      if (!isEmph) {
                        return (
                          <span key={idx}>
                            {idx > 0 ? ' ' : ''}
                            {tok}
                          </span>
                        );
                      }
                      return (
                        <span key={idx}>
                          {idx > 0 ? ' ' : ''}
                          <span
                            className="inline-block rounded-[0.6cqw] px-[1.1cqw] py-[0.08cqw] text-white shadow-[0_8px_28px_rgba(0,0,0,0.45)]"
                            style={{
                              backgroundColor: ribbonBg,
                              border: `1px solid ${ribbonBorder}`,
                            }}
                          >
                            {tok}
                          </span>
                        </span>
                      );
                    })}
                  </p>
                ))}
              </div>
            </div>
          );
        }

        const groupedSize =
          (typoStyle === 'bold'
            ? 4.75
            : typoStyle === 'cinema'
              ? 5.0
              : typoStyle === 'outline'
                ? 4.85
                : typoStyle === 'classic'
                  ? 4.25
                  : typoStyle === 'minimal'
                    ? 4.35
                    : 4.5) * multiScale;

        return (
          <div
            key={`${contentKey}-grouped`}
            className={`flex h-full w-full flex-col ${verticalAlignClass} ${
              isLeft ? 'items-start px-[9cqw] text-left' : 'items-center px-[7.5cqw] text-center'
            }`}
          >
            {typoStyle === 'cinema' && state.content.slide.section && (
              <span
                className={`mb-[1.4cqw] font-display-sans font-semibold uppercase tracking-[0.28em] text-white/55 ${lineAnimClass}`}
                style={{ fontSize: `${(1.3 * fontScale).toFixed(2)}cqw` }}
              >
                {state.content.slide.section}
              </span>
            )}
            {typoStyle === 'classic' && (
              <div
                className={`mb-[1.8cqw] h-[0.14cqw] w-[11cqw] bg-white/45 ${lineAnimClass}`}
                aria-hidden="true"
              />
            )}
            <div
              className={`max-w-[88cqw] space-y-[0.55cqw] ${lineAnimClass}`}
              style={{ textShadow: lyricTextShadow }}
            >
              {multiLines.map((ln, lIdx) => (
                <p
                  key={lIdx}
                  className={
                    typoStyle === 'cinema'
                      ? 'font-editorial-serif font-semibold text-white'
                      : typoStyle === 'classic'
                        ? 'font-classic-serif font-semibold uppercase tracking-[0.08em] text-white'
                        : typoStyle === 'minimal'
                          ? 'font-display-sans font-medium tracking-[-0.01em] text-white/90'
                          : typoStyle === 'outline'
                            ? 'font-display-sans font-extrabold uppercase tracking-[0.03em]'
                            : typoStyle === 'bold'
                              ? 'font-display-sans font-extrabold uppercase tracking-[0.035em] text-white'
                              : 'font-display-sans font-bold uppercase tracking-[0.03em] text-white/95'
                  }
                  style={{
                    fontSize: `${groupedSize.toFixed(2)}cqw`,
                    lineHeight: typoStyle === 'classic' ? 1.28 : 1.2,
                    textWrap: 'balance',
                  }}
                >
                  {typoStyle === 'bold'
                    ? ln.tokens.join(' ')
                    : ln.tokens.map((tok, idx) => {
                        const isEmph = idx === ln.emphasisIndex;
                        const spanClass =
                          typoStyle === 'minimal'
                            ? isEmph
                              ? 'font-extrabold text-white'
                              : 'font-normal text-white/80'
                            : typoStyle === 'cinema'
                              ? isEmph
                                ? 'italic font-bold text-white'
                                : 'text-white/88'
                              : typoStyle === 'outline'
                                ? isEmph
                                  ? 'text-white'
                                  : 'text-outline-worship'
                                : typoStyle === 'classic'
                                  ? isEmph
                                    ? 'font-bold text-white'
                                    : 'text-white/82'
                                  : isEmph
                                    ? 'text-white'
                                    : 'text-white/90';
                        return (
                          <span key={idx} className={spanClass}>
                            {idx > 0 ? ' ' : ''}
                            {tok}
                          </span>
                        );
                      })}
                </p>
              ))}
            </div>
            {typoStyle === 'classic' && (
              <div
                className={`mt-[1.8cqw] h-[0.14cqw] w-[11cqw] bg-white/45 ${lineAnimClass}`}
                aria-hidden="true"
              />
            )}
          </div>
        );
      }

      // Style 2: Minimalista Moderno (clean centered sans with subtle highlight contrast)
      if (typoStyle === 'minimal') {
        const mainSize = 4.65 * fontScale * lengthFactor;
        return (
          <div
            key={`${contentKey}-minimal`}
            className={`flex h-full w-full flex-col items-center px-[9cqw] text-center ${verticalAlignClass}`}
          >
            <p
              className={`max-w-[82cqw] font-display-sans font-medium tracking-[-0.015em] text-white/95 ${lineAnimClass}`}
              style={{
                fontSize: `${mainSize.toFixed(2)}cqw`,
                lineHeight: 1.24,
                textWrap: 'balance',
                textShadow: lyricTextShadow,
              }}
            >
              {kinetic.tokens.map((tok, idx) => {
                const isEmph = idx === kinetic.emphasisIndex;
                return (
                  <span
                    key={idx}
                    className={isEmph ? 'font-extrabold text-white' : 'font-normal text-white/80'}
                  >
                    {idx > 0 ? ' ' : ''}
                    {tok}
                  </span>
                );
              })}
            </p>
          </div>
        );
      }

      // Style 3: Cinematográfico Clássico (refined dramatic all-serif composition)
      if (typoStyle === 'cinema') {
        const serifMain = 6.2 * fontScale * lengthFactor;
        return (
          <div
            key={`${contentKey}-cinema`}
            className={`flex h-full w-full flex-col items-center px-[9cqw] text-center ${verticalAlignClass}`}
          >
            {state.content.slide.section && (
              <span
                className={`mb-[1.6cqw] font-display-sans font-semibold uppercase tracking-[0.28em] text-white/55 ${lineAnimClass}`}
                style={{ fontSize: `${(1.35 * fontScale).toFixed(2)}cqw` }}
              >
                {state.content.slide.section}
              </span>
            )}
            <p
              className={`max-w-[82cqw] font-editorial-serif font-semibold text-white ${serifAnimClass}`}
              style={{
                fontSize: `${serifMain.toFixed(2)}cqw`,
                lineHeight: 1.15,
                textWrap: 'balance',
                textShadow: lyricTextShadow,
              }}
            >
              {kinetic.tokens.map((tok, idx) => {
                const isEmph = idx === kinetic.emphasisIndex;
                return (
                  <span key={idx} className={isEmph ? 'italic font-bold text-white' : 'text-white/90'}>
                    {idx > 0 ? ' ' : ''}
                    {tok}
                  </span>
                );
              })}
            </p>
          </div>
        );
      }

      // Style 4: Impacto LED (ultra-high-contrast extra-bold geometric uppercase)
      if (typoStyle === 'bold') {
        const boldSize = 5.4 * fontScale * lengthFactor;
        return (
          <div
            key={`${contentKey}-bold`}
            className={`flex h-full w-full flex-col items-center px-[8cqw] text-center ${verticalAlignClass}`}
          >
            <p
              className={`max-w-[86cqw] font-display-sans font-extrabold uppercase tracking-[0.04em] text-white ${lineAnimClass}`}
              style={{
                fontSize: `${boldSize.toFixed(2)}cqw`,
                lineHeight: 1.14,
                textWrap: 'balance',
                textShadow: lyricTextShadow,
              }}
            >
              {displayPlainText}
            </p>
          </div>
        );
      }

      // Style 5: Manuscrito / Caligrafia de Adoração
      if (typoStyle === 'script') {
        const ctxSize = 2.75 * fontScale * lengthFactor;
        const scriptSize = 10.4 * fontScale * lengthFactor;
        const fullScriptSize = 7.4 * fontScale * lengthFactor;

        return (
          <div
            key={`${contentKey}-script`}
            className={`flex h-full w-full flex-col items-center px-[8cqw] text-center ${verticalAlignClass}`}
          >
            {kinetic.emphasisWord ? (
              <div className="flex max-w-[86cqw] flex-col items-center">
                {kinetic.prefix && (
                  <div
                    className={`font-display-sans font-semibold uppercase tracking-[0.16em] text-white/85 ${lineAnimClass}`}
                    style={{
                      fontSize: `${ctxSize.toFixed(2)}cqw`,
                      lineHeight: 1.25,
                      textWrap: 'balance',
                      textShadow: lyricTextShadow,
                    }}
                  >
                    {kinetic.prefix}
                  </div>
                )}
                <div
                  className={`font-worship-script font-bold text-white ${serifAnimClass}`}
                  style={{
                    fontSize: `${scriptSize.toFixed(2)}cqw`,
                    lineHeight: 1.08,
                    marginTop: kinetic.prefix ? `${(0.02 * scriptSize).toFixed(2)}cqw` : '0',
                    marginBottom: kinetic.suffix ? `${(0.14 * scriptSize).toFixed(2)}cqw` : '0',
                    paddingLeft: '0.12em',
                    paddingRight: '0.18em',
                    textShadow: lyricTextShadow,
                  }}
                >
                  {kinetic.emphasisWord}
                </div>
                {kinetic.suffix && (
                  <div
                    className={`font-display-sans font-semibold uppercase tracking-[0.16em] text-white/85 ${lineAnimClass}`}
                    style={{
                      fontSize: `${ctxSize.toFixed(2)}cqw`,
                      lineHeight: 1.25,
                      textWrap: 'balance',
                      textShadow: lyricTextShadow,
                    }}
                  >
                    {kinetic.suffix}
                  </div>
                )}
              </div>
            ) : (
              <p
                className={`max-w-[86cqw] font-worship-script font-bold text-white ${serifAnimClass}`}
                style={{
                  fontSize: `${fullScriptSize.toFixed(2)}cqw`,
                  lineHeight: 1.16,
                  textWrap: 'balance',
                  textShadow: lyricTextShadow,
                }}
              >
                {plainLine}
              </p>
            )}
          </div>
        );
      }

      // Style 6: Moderno com Contorno (Outline + Sólido)
      if (typoStyle === 'outline') {
        const outlineSize = 5.65 * fontScale * lengthFactor;
        const focusIdx =
          kinetic.emphasisIndex >= 0
            ? kinetic.emphasisIndex
            : Math.floor(kinetic.tokens.length / 2);
        return (
          <div
            key={`${contentKey}-outline`}
            className={`flex h-full w-full flex-col items-center px-[7.5cqw] text-center ${verticalAlignClass}`}
          >
            <p
              className={`max-w-[88cqw] font-display-sans font-extrabold uppercase tracking-[0.03em] ${lineAnimClass}`}
              style={{
                fontSize: `${outlineSize.toFixed(2)}cqw`,
                lineHeight: 1.14,
                textWrap: 'balance',
              }}
            >
              {kinetic.tokens.map((tok, idx) => {
                const isSolid = idx === focusIdx;
                return (
                  <span
                    key={idx}
                    className={isSolid ? 'text-white' : 'text-outline-worship'}
                    style={{ textShadow: lyricTextShadow }}
                  >
                    {idx > 0 ? ' ' : ''}
                    {tok}
                  </span>
                );
              })}
            </p>
          </div>
        );
      }

      // Style 7: Clássico Solene com Versalete Elegante
      if (typoStyle === 'classic') {
        const classicSize = 4.65 * fontScale * lengthFactor;
        return (
          <div
            key={`${contentKey}-classic`}
            className={`flex h-full w-full flex-col items-center px-[9cqw] text-center ${verticalAlignClass}`}
          >
            <div
              className={`mb-[2cqw] h-[0.14cqw] w-[11cqw] bg-white/45 ${lineAnimClass}`}
              aria-hidden="true"
            />
            <p
              className={`max-w-[82cqw] font-classic-serif font-semibold uppercase tracking-[0.09em] text-white ${serifAnimClass}`}
              style={{
                fontSize: `${classicSize.toFixed(2)}cqw`,
                lineHeight: 1.28,
                textWrap: 'balance',
                textShadow: lyricTextShadow,
              }}
            >
              {kinetic.tokens.map((tok, idx) => {
                const isEmph = idx === kinetic.emphasisIndex;
                return (
                  <span
                    key={idx}
                    className={isEmph ? 'font-bold text-white' : 'text-white/86'}
                  >
                    {idx > 0 ? ' ' : ''}
                    {tok}
                  </span>
                );
              })}
            </p>
            <div
              className={`mt-[2cqw] h-[0.14cqw] w-[11cqw] bg-white/45 ${lineAnimClass}`}
              aria-hidden="true"
            />
          </div>
        );
      }

      // Style 8: Destaque com Faixa Luminosa por Trás
      if (typoStyle === 'highlight') {
        const hlSize = 4.85 * fontScale * lengthFactor;
        const focusIdx = kinetic.emphasisIndex;
        const ribbonBg = `${theme.glowColor}cc`;
        const ribbonBorder = `${theme.accentColor}88`;

        return (
          <div
            key={`${contentKey}-highlight`}
            className={`flex h-full w-full flex-col items-center px-[8cqw] text-center ${verticalAlignClass}`}
          >
            {focusIdx >= 0 ? (
              <p
                className={`max-w-[84cqw] font-display-sans font-extrabold tracking-[-0.01em] text-white/92 ${lineAnimClass}`}
                style={{
                  fontSize: `${hlSize.toFixed(2)}cqw`,
                  lineHeight: 1.38,
                  textWrap: 'balance',
                  textShadow: lyricTextShadow,
                }}
              >
                {kinetic.tokens.map((tok, idx) => {
                  const isEmph = idx === focusIdx;
                  if (!isEmph) {
                    return (
                      <span key={idx}>
                        {idx > 0 ? ' ' : ''}
                        {tok}
                      </span>
                    );
                  }
                  return (
                    <span key={idx}>
                      {idx > 0 ? ' ' : ''}
                      <span
                        className="inline-block rounded-[0.7cqw] px-[1.35cqw] py-[0.12cqw] text-white shadow-[0_8px_30px_rgba(0,0,0,0.45)]"
                        style={{
                          backgroundColor: ribbonBg,
                          border: `1px solid ${ribbonBorder}`,
                        }}
                      >
                        {tok}
                      </span>
                    </span>
                  );
                })}
              </p>
            ) : (
              <div
                className={`max-w-[84cqw] rounded-[1cqw] px-[2.6cqw] py-[1.2cqw] shadow-[0_12px_36px_rgba(0,0,0,0.48)] ${lineAnimClass}`}
                style={{
                  backgroundColor: ribbonBg,
                  border: `1px solid ${ribbonBorder}`,
                }}
              >
                <p
                  className="font-display-sans font-extrabold tracking-[-0.01em] text-white"
                  style={{
                    fontSize: `${hlSize.toFixed(2)}cqw`,
                    lineHeight: 1.24,
                    textWrap: 'balance',
                    textShadow: lyricTextShadow,
                  }}
                >
                  {plainLine}
                </p>
              </div>
            )}
          </div>
        );
      }

      // Style: Editorial Pulsante Livre (dynamic multi-zone composition across center, corners, flanks & quadrants)
      if (typoStyle === 'editorial-pulse-free') {
        const slot = getFreeEditorialSlot(state.content.slideIndex, state.content.songId);
        const freeScale = fontScale * lengthFactor * slot.scaleFactor;
        const freeSansSize = 3.15 * freeScale;
        const freeSerifSize = 10.2 * freeScale;
        const alignItemsClass =
          slot.align === 'left'
            ? 'items-start text-left'
            : slot.align === 'right'
              ? 'items-end text-right'
              : 'items-center text-center';

        return (
          <div
            key={`${contentKey}-${typoStyle}`}
            className="relative h-full w-full"
          >
            <div
              className={`absolute flex flex-col ${alignItemsClass}`}
              style={{
                ...slot.positionStyle,
                maxWidth: `${slot.maxWidthCqw}cqw`,
                width: 'max-content',
              }}
            >
              {kinetic.prefix && (
                <div
                  className={`font-display-sans font-extrabold uppercase tracking-[0.04em] text-white/95 ${lineAnimClass}`}
                  style={{
                    fontSize: `${freeSansSize.toFixed(2)}cqw`,
                    lineHeight: 1.18,
                    textWrap: 'balance',
                    textShadow: lyricTextShadow,
                  }}
                >
                  {kinetic.prefix}
                </div>
              )}

              {kinetic.emphasisWord && (
                <div
                  className={`font-editorial-serif italic font-bold text-white ${serifAnimClass}`}
                  style={{
                    fontSize: `${freeSerifSize.toFixed(2)}cqw`,
                    lineHeight: 1.04,
                    letterSpacing: '-0.015em',
                    marginTop: kinetic.prefix ? `${(0.02 * freeSerifSize).toFixed(2)}cqw` : '0',
                    marginBottom: kinetic.suffix ? `${(0.15 * freeSerifSize).toFixed(2)}cqw` : '0',
                    paddingRight: '0.18em',
                    textShadow: lyricTextShadow,
                  }}
                >
                  <span className="anim-emphasis-pulse">{kinetic.emphasisWord}</span>
                </div>
              )}

              {kinetic.suffix && (
                <div
                  className={`font-display-sans font-extrabold uppercase tracking-[0.04em] text-white/95 ${lineAnimClass}`}
                  style={{
                    fontSize: `${freeSansSize.toFixed(2)}cqw`,
                    lineHeight: 1.18,
                    textWrap: 'balance',
                    textShadow: lyricTextShadow,
                  }}
                >
                  {kinetic.suffix}
                </div>
              )}
            </div>
          </div>
        );
      }

      // Style 1 & 9: Editorial Cinético & Editorial Pulsante
      const sansSize = 3.25 * fontScale * lengthFactor;
      const serifSize = 10.6 * fontScale * lengthFactor;
      const isPulseEditorial = typoStyle === 'editorial-pulse';

      return (
        <div
          key={`${contentKey}-${typoStyle}`}
          className={`flex h-full w-full flex-col ${verticalAlignClass} ${
            isLeft ? 'items-start px-[9.5cqw] text-left' : 'items-center px-[8cqw] text-center'
          }`}
        >
          <div className={`flex flex-col ${isLeft ? 'items-start max-w-[82cqw]' : 'items-center max-w-[86cqw]'}`}>
            {kinetic.prefix && (
              <div
                className={`font-display-sans font-extrabold uppercase tracking-[0.04em] text-white/95 ${lineAnimClass}`}
                style={{
                  fontSize: `${sansSize.toFixed(2)}cqw`,
                  lineHeight: 1.18,
                  textWrap: 'balance',
                  textShadow: lyricTextShadow,
                }}
              >
                {kinetic.prefix}
              </div>
            )}

            {kinetic.emphasisWord && (
              <div
                className={`font-editorial-serif italic font-bold text-white ${serifAnimClass}`}
                style={{
                  fontSize: `${serifSize.toFixed(2)}cqw`,
                  lineHeight: 1.04,
                  letterSpacing: '-0.015em',
                  marginTop: kinetic.prefix ? `${(0.02 * serifSize).toFixed(2)}cqw` : '0',
                  marginBottom: kinetic.suffix ? `${(0.16 * serifSize).toFixed(2)}cqw` : '0',
                  paddingRight: '0.18em',
                  textShadow: lyricTextShadow,
                }}
              >
                {isPulseEditorial ? (
                  <span className="anim-emphasis-pulse">{kinetic.emphasisWord}</span>
                ) : (
                  kinetic.emphasisWord
                )}
              </div>
            )}

            {kinetic.suffix && (
              <div
                className={`font-display-sans font-extrabold uppercase tracking-[0.04em] text-white/95 ${lineAnimClass}`}
                style={{
                  fontSize: `${sansSize.toFixed(2)}cqw`,
                  lineHeight: 1.18,
                  textWrap: 'balance',
                  textShadow: lyricTextShadow,
                }}
              >
                {kinetic.suffix}
              </div>
            )}
          </div>
        </div>
      );
    }

    // Bible verse projection — single-column OR side-by-side dual translation comparison
    if (state.content.kind === 'bible') {
      const refText =
        state.content.endVerse > state.content.startVerse
          ? `${state.content.bookName} ${state.content.chapter}:${state.content.startVerse}–${state.content.endVerse}`
          : `${state.content.bookName} ${state.content.chapter}:${state.content.startVerse}`;

      const partSuffix =
        state.content.totalParts && state.content.totalParts > 1
          ? ` · Parte ${(state.content.partIndex ?? 0) + 1}/${state.content.totalParts}`
          : '';

      const hasDual = Boolean(state.content.secondaryTranslation && state.content.secondaryText);

      if (hasDual) {
        const maxLen = Math.max(
          state.content.text.length,
          (state.content.secondaryText ?? '').length
        );
        const dualSize =
          (maxLen > 280 ? 1.95 : maxLen > 190 ? 2.3 : maxLen > 110 ? 2.7 : 3.15) * fontScale;

        return (
          <div
            key={contentKey}
            className={`flex h-full w-full flex-col px-[6.5cqw] py-[5cqw] text-left ${verticalAlignClass} ${lineAnimClass}`}
          >
            <div className="grid grid-cols-2 items-start gap-[4cqw]">
              <div className="min-w-0 pr-[1cqw]">
                <div
                  className="mb-[1.2cqw] font-mono font-bold uppercase tracking-[0.22em] text-blue-300"
                  style={{ fontSize: `${(1.45 * fontScale).toFixed(2)}cqw` }}
                >
                  {state.content.translation}
                </div>
                <p
                  className="font-display-sans font-semibold text-white"
                  style={{
                    fontSize: `${dualSize.toFixed(2)}cqw`,
                    lineHeight: 1.38,
                    textShadow: lyricTextShadow,
                  }}
                >
                  “{state.content.text}”
                </p>
              </div>

              <div className="min-w-0 border-l border-white/18 pl-[4cqw]">
                <div
                  className="mb-[1.2cqw] font-mono font-bold uppercase tracking-[0.22em] text-white/75"
                  style={{ fontSize: `${(1.45 * fontScale).toFixed(2)}cqw` }}
                >
                  {state.content.secondaryTranslation}
                </div>
                <p
                  className="font-display-sans font-medium text-white/92"
                  style={{
                    fontSize: `${dualSize.toFixed(2)}cqw`,
                    lineHeight: 1.38,
                    textShadow: lyricTextShadow,
                  }}
                >
                  “{state.content.secondaryText}”
                </p>
              </div>
            </div>

            <div className={`mt-[3.2cqw] flex items-center gap-[1.4cqw] ${serifAnimClass}`}>
              <span
                className="font-editorial-serif italic font-bold text-white/95"
                style={{ fontSize: `${(2.85 * fontScale).toFixed(2)}cqw`, textShadow: lyricTextShadow }}
              >
                {refText}
              </span>
              <span
                className="font-mono uppercase tracking-[0.18em] text-white/65 tabular-nums"
                style={{ fontSize: `${(1.4 * fontScale).toFixed(2)}cqw` }}
              >
                · {state.content.translation} / {state.content.secondaryTranslation}
                {partSuffix}
              </span>
            </div>
          </div>
        );
      }

      const len = state.content.text.length;
      const verseSize =
        (len > 300 ? 2.55 : len > 200 ? 3.05 : len > 110 ? 3.65 : 4.35) * fontScale;

      return (
        <div
          key={contentKey}
          className={`flex h-full w-full flex-col items-start px-[9cqw] text-left ${verticalAlignClass} ${lineAnimClass}`}
        >
          <p
            className="font-display-sans font-semibold text-white"
            style={{
              fontSize: `${verseSize.toFixed(2)}cqw`,
              lineHeight: 1.38,
              maxWidth: '82cqw',
              textShadow: lyricTextShadow,
            }}
          >
            “{state.content.text}”
          </p>
          <div className={`mt-[2.8cqw] flex items-center gap-[1.4cqw] ${serifAnimClass}`}>
            <span
              className="font-editorial-serif italic font-bold text-white/95"
              style={{ fontSize: `${(3.1 * fontScale).toFixed(2)}cqw`, textShadow: lyricTextShadow }}
            >
              {refText}
            </span>
            <span
              className="font-mono uppercase tracking-[0.18em] text-white/65 tabular-nums"
              style={{ fontSize: `${(1.55 * fontScale).toFixed(2)}cqw` }}
            >
              · {state.content.translation}
              {partSuffix}
            </span>
          </div>
        </div>
      );
    }

    // Structured Emet Sermon Outline slide (cover, point, quote)
    if (state.content.kind === 'outline') {
      const { blockKind, outlineTitle, label, headline, body, preacher } = state.content;

      if (blockKind === 'cover') {
        const titleLen = headline.length;
        const coverSize = (titleLen > 60 ? 4.8 : titleLen > 34 ? 5.8 : 7.0) * fontScale;
        return (
          <div
            key={contentKey}
            className={`flex h-full w-full flex-col items-center px-[9cqw] text-center ${verticalAlignClass} ${lineAnimClass}`}
          >
            <span
              className="font-display-sans font-bold uppercase tracking-[0.26em] text-blue-300/90"
              style={{ fontSize: `${(1.65 * fontScale).toFixed(2)}cqw`, textShadow: lyricTextShadow }}
            >
              {preacher || 'MENSAGEM'}
            </span>
            <h1
              className={`mt-[1.6cqw] max-w-[82cqw] font-editorial-serif italic font-bold text-white ${serifAnimClass}`}
              style={{
                fontSize: `${coverSize.toFixed(2)}cqw`,
                lineHeight: 1.08,
                textWrap: 'balance',
                textShadow: lyricTextShadow,
              }}
            >
              {headline}
            </h1>
            {body && (
              <p
                className="mt-[2.4cqw] max-w-[74cqw] font-display-sans font-medium tracking-[0.04em] text-white/85"
                style={{
                  fontSize: `${(2.35 * fontScale).toFixed(2)}cqw`,
                  lineHeight: 1.35,
                  textShadow: lyricTextShadow,
                }}
              >
                {body}
              </p>
            )}
          </div>
        );
      }

      if (blockKind === 'quote') {
        const qLen = headline.length;
        const quoteSize = (qLen > 140 ? 3.2 : qLen > 85 ? 4.0 : 4.9) * fontScale;
        return (
          <div
            key={contentKey}
            className={`flex h-full w-full flex-col items-center px-[10cqw] text-center ${verticalAlignClass} ${lineAnimClass}`}
          >
            <p
              className={`max-w-[80cqw] font-editorial-serif italic font-semibold text-white ${serifAnimClass}`}
              style={{
                fontSize: `${quoteSize.toFixed(2)}cqw`,
                lineHeight: 1.24,
                textWrap: 'balance',
                textShadow: lyricTextShadow,
              }}
            >
              “{headline}”
            </p>
            {(body || outlineTitle) && (
              <span
                className="mt-[2.4cqw] font-display-sans font-semibold uppercase tracking-[0.2em] text-white/75"
                style={{ fontSize: `${(1.65 * fontScale).toFixed(2)}cqw`, textShadow: lyricTextShadow }}
              >
                {body || outlineTitle}
              </span>
            )}
          </div>
        );
      }

      // Default sermon point layout
      const headLen = headline.length;
      const pointSize = (headLen > 95 ? 3.55 : headLen > 55 ? 4.35 : 5.25) * fontScale;
      const bodyLen = (body ?? '').length;
      const bodySize = (bodyLen > 140 ? 2.2 : 2.65) * fontScale;

      return (
        <div
          key={contentKey}
          className={`flex h-full w-full flex-col items-start px-[9cqw] text-left ${verticalAlignClass} ${lineAnimClass}`}
        >
          <div
            className="flex items-center gap-[1.2cqw] font-display-sans font-bold uppercase tracking-[0.22em] text-blue-300/90"
            style={{ fontSize: `${(1.55 * fontScale).toFixed(2)}cqw`, textShadow: lyricTextShadow }}
          >
            <span>{label}</span>
            <span className="text-white/40">·</span>
            <span className="text-white/70">{outlineTitle}</span>
          </div>

          <h2
            className={`mt-[1.6cqw] max-w-[82cqw] font-display-sans font-extrabold text-white ${serifAnimClass}`}
            style={{
              fontSize: `${pointSize.toFixed(2)}cqw`,
              lineHeight: 1.14,
              textWrap: 'balance',
              textShadow: lyricTextShadow,
            }}
          >
            {headline}
          </h2>

          {body && (
            <p
              className="mt-[2.2cqw] max-w-[78cqw] font-display-sans font-medium text-white/88"
              style={{
                fontSize: `${bodySize.toFixed(2)}cqw`,
                lineHeight: 1.4,
                textShadow: lyricTextShadow,
              }}
            >
              {body}
            </p>
          )}
        </div>
      );
    }

    // Full-screen Notice slide
    if (state.content.kind === 'notice') {
      return (
        <div
          key={contentKey}
          className={`flex h-full w-full flex-col items-center justify-center px-[10cqw] text-center ${lineAnimClass}`}
        >
          <span
            className="font-display-sans font-bold uppercase tracking-[0.26em] text-blue-300/90"
            style={{ fontSize: `${(1.7 * fontScale).toFixed(2)}cqw` }}
          >
            {CATEGORY_LABELS[state.content.category]}
          </span>
          <h2
            className="font-editorial-serif italic font-bold text-white drop-shadow-[0_6px_26px_rgba(0,0,0,0.5)]"
            style={{
              fontSize: `${(6.4 * fontScale).toFixed(2)}cqw`,
              lineHeight: 1.08,
              marginTop: '1.2cqw',
              textWrap: 'balance',
            }}
          >
            {state.content.title}
          </h2>
          {state.content.body && (
            <p
              className="font-display-sans font-medium text-white/90"
              style={{
                fontSize: `${(2.8 * fontScale).toFixed(2)}cqw`,
                lineHeight: 1.4,
                marginTop: '2.2cqw',
                maxWidth: '72cqw',
              }}
            >
              {state.content.body}
            </p>
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden bg-black"
      style={{ containerType: 'inline-size' }}
    >
      {!isFullscreenMediaStage && (
        <AtmosphericCanvas
          theme={theme}
          motionSpeed={state.settings.motionSpeed}
          smokeIntensity={state.settings.smokeIntensity ?? 0.55}
          smokeSpeed={state.settings.smokeSpeed ?? 0.85}
          scrimOpacity={state.settings.scrimOpacity}
          customMediaUrl={customMediaUrl}
          customMediaKind={customMediaKind}
          customMediaFilter={customMediaAsset?.photoFilter}
          customMediaPosition={customMediaAsset?.objectPosition}
          isPreview={isPreview}
        />
      )}

      {/* Primary lyric / Bible / Notice / Media / Sermon / PIX / Countdown layer */}
      <div className="relative z-10 h-full w-full">{renderPrimaryStage()}</div>

      {/* Optional discreet corner watermark during Song & Bible projection */}
      {state.settings.logoWatermark &&
        churchLogo.url &&
        !state.blackout &&
        !state.logoMode &&
        !state.countdown.active &&
        !state.clearText &&
        (state.content.kind === 'song' ||
          state.content.kind === 'bible' ||
          state.content.kind === 'outline') && (
          <img
            src={churchLogo.url}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[2.6cqw] right-[3cqw] z-15 object-contain opacity-55 drop-shadow-[0_4px_14px_rgba(0,0,0,0.65)]"
            style={{ maxHeight: '5.6cqw', maxWidth: '14cqw' }}
          />
        )}

      {/* Real-time Lower-Third broadcast overlay (renders cleanly over lyrics/Bible) */}
      {state.lowerThird.active && !state.blackout && (
        <div
          key={`lt-${state.lowerThird.title}-${state.lowerThird.body}`}
          className="anim-lower-third absolute inset-x-[4.5cqw] bottom-[3.6cqw] z-20 flex items-center justify-between gap-[2.4cqw] rounded-[1.1cqw] border border-white/15 bg-black/78 px-[2.8cqw] py-[1.6cqw] backdrop-blur-md shadow-[0_14px_40px_rgba(0,0,0,0.65)]"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-[1cqw]">
              <span
                className="font-display-sans font-extrabold uppercase tracking-[0.2em] text-blue-400"
                style={{ fontSize: '1.35cqw' }}
              >
                {CATEGORY_LABELS[state.lowerThird.category]}
              </span>
              {state.lowerThird.title && (
                <>
                  <span className="text-white/35" style={{ fontSize: '1.35cqw' }}>
                    ·
                  </span>
                  <span
                    className="truncate font-display-sans font-bold text-white"
                    style={{ fontSize: '1.85cqw' }}
                  >
                    {state.lowerThird.title}
                  </span>
                </>
              )}
            </div>
            {state.lowerThird.body && (
              <p
                className="mt-[0.35cqw] truncate font-display-sans font-medium text-white/90"
                style={{ fontSize: '2.05cqw' }}
              >
                {state.lowerThird.body}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Smooth Blackout curtain */}
      <div
        className={`pointer-events-none absolute inset-0 z-30 bg-black transition-opacity duration-300 ${
          state.blackout ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
});
