import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { getThemeById } from '../../data/themes';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import { buildPixBrCode } from '../../lib/pixBrCode';
import { parseKineticSlide } from '../../lib/typographyEngine';
import type { LiveOutputState, NoticeCategory } from '../../types/worship';
import { AtmosphericCanvas } from './AtmosphericCanvas';

interface ProjectionCanvasProps {
  state: LiveOutputState;
  customMediaUrl?: string | null;
  customMediaKind?: 'image' | 'video' | null;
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

export function ProjectionCanvas({
  state,
  customMediaUrl,
  customMediaKind,
  isPreview = false,
}: ProjectionCanvasProps) {
  const theme = getThemeById(state.settings.themeId);
  const [liveRemaining, setLiveRemaining] = useState(state.countdown.remainingSeconds);
  const [pixQrDataUrl, setPixQrDataUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Resolve full-screen presentation media directly from IndexedDB so Operator Preview & Projector stay synced
  const activeMediaId = state.content.kind === 'media' ? state.content.mediaId : null;
  const presentationMedia = useCustomMediaUrl(activeMediaId);

  // Countdown tick
  useEffect(() => {
    const computeRemaining = () => {
      if (state.countdown.running && state.countdown.targetTimestamp) {
        return Math.max(0, Math.ceil((state.countdown.targetTimestamp - Date.now()) / 1000));
      }
      return state.countdown.remainingSeconds;
    };

    setLiveRemaining(computeRemaining());
    if (!state.countdown.running || !state.countdown.targetTimestamp) return;

    const interval = window.setInterval(() => {
      setLiveRemaining(computeRemaining());
    }, 250);

    return () => window.clearInterval(interval);
  }, [state.countdown.running, state.countdown.targetTimestamp, state.countdown.remainingSeconds]);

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

  const lineAnimClass =
    transition === 'cinematic'
      ? 'anim-cinematic-line'
      : transition === 'dissolve'
        ? 'anim-dissolve'
        : transition === 'slide'
          ? 'anim-slide'
          : '';

  const serifAnimClass =
    transition === 'cinematic'
      ? 'anim-cinematic-serif'
      : transition === 'dissolve'
        ? 'anim-dissolve'
        : transition === 'slide'
          ? 'anim-slide'
          : '';

  // Unique content key so animations trigger cleanly on every slide/verse change
  const contentKey =
    state.content.kind === 'song'
      ? `song-${state.content.songId}-${state.content.slide.id}-${state.content.slide.text}-${state.content.slide.emphasisIndex ?? 'auto'}-${state.content.slide.alignment ?? 'auto'}`
      : state.content.kind === 'bible'
        ? `bible-${state.content.translation}-${state.content.secondaryTranslation ?? 'single'}-${state.content.bookId}-${state.content.chapter}-${state.content.startVerse}-${state.content.endVerse}`
        : state.content.kind === 'notice'
          ? `notice-${state.content.noticeId}-${state.content.title}-${state.content.body}`
          : state.content.kind === 'media'
            ? `media-${state.content.mediaId}-${state.content.fit}`
            : state.content.kind === 'pix'
              ? `pix-${state.content.config.pixKey}-${state.content.config.headline}`
              : 'idle';

  const isFullscreenMediaStage =
    !state.clearText &&
    !state.countdown.active &&
    !state.logoMode &&
    state.content.kind === 'media';

  const renderPrimaryStage = () => {
    if (state.clearText) {
      return null;
    }

    // Countdown takes stage when active
    if (state.countdown.active) {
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
            className="font-mono tabular-nums font-bold leading-none tracking-tight text-white drop-shadow-[0_6px_32px_rgba(0,0,0,0.55)]"
            style={{
              fontSize: `${(16.5 * fontScale).toFixed(2)}cqw`,
              marginTop: '1.6cqw',
            }}
          >
            {formatCountdown(liveRemaining)}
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

    // Logo / standby screen
    if (state.logoMode || state.content.kind === 'idle') {
      return (
        <div
          key="logo-standby"
          className={`flex h-full w-full flex-col items-center justify-center px-[10cqw] text-center ${lineAnimClass}`}
        >
          <span
            className="font-display-sans font-extrabold uppercase tracking-[0.26em] text-white/75"
            style={{ fontSize: `${(1.8 * fontScale).toFixed(2)}cqw` }}
          >
            {state.settings.churchSubtitle || 'BEM-VINDOS'}
          </span>
          <h1
            className="font-editorial-serif italic font-bold text-white drop-shadow-[0_8px_36px_rgba(0,0,0,0.5)]"
            style={{
              fontSize: `${(8.6 * fontScale).toFixed(2)}cqw`,
              lineHeight: 1.08,
              marginTop: '1.2cqw',
            }}
          >
            {state.settings.churchName || 'Lumina Worship'}
          </h1>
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
                className={`h-full w-full ${fitClass}`}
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
      return (
        <div
          key={contentKey}
          className={`flex h-full w-full items-center justify-between gap-[5cqw] px-[8cqw] py-[6cqw] ${lineAnimClass}`}
        >
          <div className="flex min-w-0 flex-1 flex-col items-start text-left">
            <span
              className="font-display-sans font-extrabold uppercase tracking-[0.24em] text-emerald-300"
              style={{ fontSize: `${(1.55 * fontScale).toFixed(2)}cqw` }}
            >
              CONTRIBUIÇÃO VIA PIX
            </span>
            <h2
              className={`font-editorial-serif italic font-bold text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.5)] ${serifAnimClass}`}
              style={{
                fontSize: `${(6.1 * fontScale).toFixed(2)}cqw`,
                lineHeight: 1.05,
                marginTop: '1cqw',
              }}
            >
              {config.headline || 'Dízimos e Ofertas'}
            </h2>
            {config.subtitle && (
              <p
                className="font-display-sans font-medium text-white/85"
                style={{
                  fontSize: `${(2.15 * fontScale).toFixed(2)}cqw`,
                  lineHeight: 1.35,
                  marginTop: '1.4cqw',
                  maxWidth: '48cqw',
                }}
              >
                {config.subtitle}
              </p>
            )}

            <div
              className="mt-[2.8cqw] rounded-[1.2cqw] border border-white/15 bg-black/45 px-[2.4cqw] py-[1.6cqw] backdrop-blur-md"
              style={{ maxWidth: '50cqw' }}
            >
              <div
                className="font-display-sans font-bold uppercase tracking-[0.18em] text-emerald-300/90"
                style={{ fontSize: `${(1.25 * fontScale).toFixed(2)}cqw` }}
              >
                CHAVE PIX
              </div>
              <div
                className="mt-[0.4cqw] break-all font-mono font-bold text-white tabular-nums"
                style={{ fontSize: `${(2.85 * fontScale).toFixed(2)}cqw` }}
              >
                {config.pixKey || 'Chave não configurada'}
              </div>
              {config.merchantName && (
                <div
                  className="mt-[0.5cqw] font-display-sans font-medium text-white/80"
                  style={{ fontSize: `${(1.55 * fontScale).toFixed(2)}cqw` }}
                >
                  {config.merchantName}
                </div>
              )}
              {config.bankInfo && (
                <div
                  className="mt-[0.3cqw] font-display-sans text-white/65"
                  style={{ fontSize: `${(1.35 * fontScale).toFixed(2)}cqw` }}
                >
                  {config.bankInfo}
                </div>
              )}
            </div>

            {config.verseText && (
              <p
                className="mt-[2.4cqw] font-editorial-serif italic text-white/80"
                style={{
                  fontSize: `${(1.95 * fontScale).toFixed(2)}cqw`,
                  lineHeight: 1.35,
                  maxWidth: '48cqw',
                }}
              >
                {config.verseText}
              </p>
            )}
          </div>

          {/* High-contrast White QR Code Card */}
          <div className="flex shrink-0 flex-col items-center">
            <div className="rounded-[2cqw] bg-white p-[2cqw] shadow-[0_20px_60px_rgba(0,0,0,0.65)]">
              {pixQrDataUrl ? (
                <img
                  src={pixQrDataUrl}
                  alt="QR Code PIX"
                  className="block"
                  style={{ width: '26cqw', height: '26cqw' }}
                />
              ) : (
                <div
                  className="flex items-center justify-center bg-slate-100 text-center font-medium text-slate-600"
                  style={{ width: '26cqw', height: '26cqw', fontSize: '1.5cqw' }}
                >
                  Informe uma chave PIX
                </div>
              )}
            </div>
            <span
              className="mt-[1.4cqw] font-display-sans font-bold uppercase tracking-[0.2em] text-white/75"
              style={{ fontSize: `${(1.3 * fontScale).toFixed(2)}cqw` }}
            >
              ESCANEIE COM O APP DO BANCO
            </span>
          </div>
        </div>
      );
    }

    // Song lyric slide — 4 editorial & LED typography styles
    if (state.content.kind === 'song') {
      const kinetic = parseKineticSlide(state.content.slide, state.content.slideIndex);
      const typoStyle = state.settings.typographyStyle || 'editorial';
      const isLeft = typoStyle === 'editorial' && kinetic.resolvedAlignment === 'left';
      const plainLine = kinetic.tokens.join(' ');

      const charCount = state.content.slide.text.length;
      const lengthFactor = charCount > 44 ? 0.78 : charCount > 32 ? 0.88 : 1.0;

      // Style 2: Minimalista Moderno (clean centered sans with subtle highlight contrast)
      if (typoStyle === 'minimal') {
        const mainSize = 4.65 * fontScale * lengthFactor;
        return (
          <div
            key={`${contentKey}-minimal`}
            className="flex h-full w-full flex-col items-center justify-center px-[9cqw] text-center"
          >
            <p
              className={`max-w-[82cqw] font-display-sans font-medium tracking-[-0.015em] text-white/95 drop-shadow-[0_4px_24px_rgba(0,0,0,0.45)] ${lineAnimClass}`}
              style={{
                fontSize: `${mainSize.toFixed(2)}cqw`,
                lineHeight: 1.24,
                textWrap: 'balance',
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
            className="flex h-full w-full flex-col items-center justify-center px-[9cqw] text-center"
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
              className={`max-w-[82cqw] font-editorial-serif font-semibold text-white drop-shadow-[0_8px_32px_rgba(0,0,0,0.52)] ${serifAnimClass}`}
              style={{
                fontSize: `${serifMain.toFixed(2)}cqw`,
                lineHeight: 1.15,
                textWrap: 'balance',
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
            className="flex h-full w-full flex-col items-center justify-center px-[8cqw] text-center"
          >
            <p
              className={`max-w-[86cqw] font-display-sans font-extrabold uppercase tracking-[0.04em] text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.68)] ${lineAnimClass}`}
              style={{
                fontSize: `${boldSize.toFixed(2)}cqw`,
                lineHeight: 1.14,
                textWrap: 'balance',
              }}
            >
              {plainLine}
            </p>
          </div>
        );
      }

      // Style 1 (Default): Editorial Cinético — exact video style
      const sansSize = 3.25 * fontScale * lengthFactor;
      const serifSize = 10.6 * fontScale * lengthFactor;

      return (
        <div
          key={`${contentKey}-editorial`}
          className={`flex h-full w-full flex-col justify-center ${
            isLeft ? 'items-start px-[9.5cqw] text-left' : 'items-center px-[8cqw] text-center'
          }`}
        >
          <div className={`flex flex-col ${isLeft ? 'items-start max-w-[82cqw]' : 'items-center max-w-[86cqw]'}`}>
            {kinetic.prefix && (
              <div
                className={`font-display-sans font-extrabold uppercase tracking-[0.04em] text-white/95 drop-shadow-[0_3px_18px_rgba(0,0,0,0.5)] ${lineAnimClass}`}
                style={{
                  fontSize: `${sansSize.toFixed(2)}cqw`,
                  lineHeight: 1.18,
                  textWrap: 'balance',
                }}
              >
                {kinetic.prefix}
              </div>
            )}

            {kinetic.emphasisWord && (
              <div
                className={`font-editorial-serif italic font-bold text-white drop-shadow-[0_8px_30px_rgba(0,0,0,0.48)] ${serifAnimClass}`}
                style={{
                  fontSize: `${serifSize.toFixed(2)}cqw`,
                  lineHeight: 0.96,
                  letterSpacing: '-0.015em',
                  marginTop: kinetic.prefix ? '0.25cqw' : '0',
                  marginBottom: kinetic.suffix ? '0.65cqw' : '0',
                  paddingRight: '0.18em',
                }}
              >
                {kinetic.emphasisWord}
              </div>
            )}

            {kinetic.suffix && (
              <div
                className={`font-display-sans font-extrabold uppercase tracking-[0.04em] text-white/95 drop-shadow-[0_3px_18px_rgba(0,0,0,0.5)] ${lineAnimClass}`}
                style={{
                  fontSize: `${sansSize.toFixed(2)}cqw`,
                  lineHeight: 1.18,
                  textWrap: 'balance',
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
            className={`flex h-full w-full flex-col justify-center px-[6.5cqw] py-[5cqw] text-left ${lineAnimClass}`}
          >
            <div className="grid grid-cols-2 items-start gap-[4cqw]">
              <div className="min-w-0 pr-[1cqw]">
                <div
                  className="mb-[1.2cqw] font-mono font-bold uppercase tracking-[0.22em] text-emerald-300"
                  style={{ fontSize: `${(1.45 * fontScale).toFixed(2)}cqw` }}
                >
                  {state.content.translation}
                </div>
                <p
                  className="font-display-sans font-semibold text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.55)]"
                  style={{
                    fontSize: `${dualSize.toFixed(2)}cqw`,
                    lineHeight: 1.38,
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
                  className="font-display-sans font-medium text-white/92 drop-shadow-[0_4px_24px_rgba(0,0,0,0.55)]"
                  style={{
                    fontSize: `${dualSize.toFixed(2)}cqw`,
                    lineHeight: 1.38,
                  }}
                >
                  “{state.content.secondaryText}”
                </p>
              </div>
            </div>

            <div className={`mt-[3.2cqw] flex items-center gap-[1.4cqw] ${serifAnimClass}`}>
              <span
                className="font-editorial-serif italic font-bold text-white/95"
                style={{ fontSize: `${(2.85 * fontScale).toFixed(2)}cqw` }}
              >
                {refText}
              </span>
              <span
                className="font-mono uppercase tracking-[0.18em] text-white/65"
                style={{ fontSize: `${(1.4 * fontScale).toFixed(2)}cqw` }}
              >
                · {state.content.translation} / {state.content.secondaryTranslation}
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
          className={`flex h-full w-full flex-col items-start justify-center px-[9cqw] text-left ${lineAnimClass}`}
        >
          <p
            className="font-display-sans font-semibold text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.55)]"
            style={{
              fontSize: `${verseSize.toFixed(2)}cqw`,
              lineHeight: 1.38,
              maxWidth: '82cqw',
            }}
          >
            “{state.content.text}”
          </p>
          <div className={`mt-[2.8cqw] flex items-center gap-[1.4cqw] ${serifAnimClass}`}>
            <span
              className="font-editorial-serif italic font-bold text-white/95"
              style={{ fontSize: `${(3.1 * fontScale).toFixed(2)}cqw` }}
            >
              {refText}
            </span>
            <span
              className="font-mono uppercase tracking-[0.18em] text-white/65"
              style={{ fontSize: `${(1.55 * fontScale).toFixed(2)}cqw` }}
            >
              · {state.content.translation}
            </span>
          </div>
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
            className="font-display-sans font-bold uppercase tracking-[0.26em] text-emerald-300/90"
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
          scrimOpacity={state.settings.scrimOpacity}
          customMediaUrl={customMediaUrl}
          customMediaKind={customMediaKind}
          isPreview={isPreview}
        />
      )}

      {/* Primary lyric / Bible / Notice / Media / PIX / Countdown layer */}
      <div className="relative z-10 h-full w-full">{renderPrimaryStage()}</div>

      {/* Real-time Lower-Third broadcast overlay (renders cleanly over lyrics/Bible) */}
      {state.lowerThird.active && !state.blackout && (
        <div
          key={`lt-${state.lowerThird.title}-${state.lowerThird.body}`}
          className="anim-lower-third absolute inset-x-[4.5cqw] bottom-[3.6cqw] z-20 flex items-center justify-between gap-[2.4cqw] rounded-[1.1cqw] border border-white/15 bg-black/78 px-[2.8cqw] py-[1.6cqw] backdrop-blur-md shadow-[0_14px_40px_rgba(0,0,0,0.65)]"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-[1cqw]">
              <span
                className="font-display-sans font-extrabold uppercase tracking-[0.2em] text-emerald-400"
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
}
