import { useEffect, useRef, useState } from 'react';
import { getStudioArtDimensions } from '../../lib/studioFormats';
import type { StudioArt } from '../../types/studio';
import type { InstagramConfig, PixOfferConfig } from '../../types/worship';
import { StudioArtCanvas } from './StudioArtCanvas';

interface StudioArtThumbnailProps {
  art: StudioArt;
  pixConfig?: PixOfferConfig;
  instagramConfig?: InstagramConfig;
  churchLogoId?: string | null;
  churchName?: string;
  /** Optional wrapper aspect override; defaults to centering the exact art ratio cleanly. */
  fitInsideSquare?: boolean;
}

/**
 * Lazy-mounted miniature preview of a saved user StudioArt.
 * Renders the paused StudioArtCanvas only once the card approaches the viewport
 * so scrolling through dozens of offline designs stays fluid on mobile.
 */
export function StudioArtThumbnail({
  art,
  pixConfig,
  instagramConfig,
  churchLogoId,
  churchName,
  fitInsideSquare = true,
}: StudioArtThumbnailProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const dims = getStudioArtDimensions(art);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    if (
      rect.width > 0 &&
      rect.height > 0 &&
      rect.top < window.innerHeight + 320 &&
      rect.bottom > -320
    ) {
      setVisible(true);
      return;
    }

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '320px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fallbackBg =
    art.background.kind === 'solid'
      ? art.background.solidColor || '#0f172a'
      : art.background.gradientColors?.length >= 2
        ? `linear-gradient(${art.background.gradientAngle || 135}deg, ${art.background.gradientColors.join(', ')})`
        : '#0f172a';

  if (fitInsideSquare) {
    const isPortrait = dims.ratio < 0.98;
    const isLandscape = dims.ratio > 1.02;
    return (
      <div
        ref={hostRef}
        className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-studio-bg p-3"
      >
        <div
          className="relative overflow-hidden rounded-md shadow-sm ring-1 ring-black/10 dark:ring-white/10"
          style={{
            aspectRatio: `${dims.width} / ${dims.height}`,
            height: isPortrait ? '100%' : undefined,
            width: isLandscape ? '100%' : !isPortrait ? '100%' : undefined,
            maxWidth: '100%',
            maxHeight: '100%',
            background: visible ? undefined : fallbackBg,
          }}
        >
          {visible && (
            <div className="pointer-events-none absolute inset-0">
              <StudioArtCanvas
                art={art}
                pixConfig={pixConfig}
                instagramConfig={instagramConfig}
                churchLogoId={churchLogoId}
                churchName={churchName}
                isPreview
                disableAnimations
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      className="relative w-full overflow-hidden rounded-lg bg-zinc-950"
      style={{
        aspectRatio: `${dims.width} / ${dims.height}`,
        background: visible ? undefined : fallbackBg,
      }}
    >
      {visible && (
        <div className="pointer-events-none absolute inset-0">
          <StudioArtCanvas
            art={art}
            pixConfig={pixConfig}
            instagramConfig={instagramConfig}
            churchLogoId={churchLogoId}
            churchName={churchName}
            isPreview
            disableAnimations
          />
        </div>
      )}
    </div>
  );
}
