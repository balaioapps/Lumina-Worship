import { useEffect, useMemo, useRef, useState } from 'react';
import { STUDIO_TEMPLATES, createArtFromTemplate } from '../../data/studioTemplates';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import type { StudioArt, StudioFormat } from '../../types/studio';
import type { InstagramConfig, PixOfferConfig } from '../../types/worship';
import { getStudioFormatMeta } from '../../lib/studioFormats';
import { StudioArtCanvas } from './StudioArtCanvas';

const templateArtCache = new Map<string, StudioArt>();
const MAX_TEMPLATE_ART_CACHE = 60;

function getCachedTemplateArt(templateId: string, format: StudioFormat): StudioArt {
  const key = `${templateId}:${format}`;
  const existing = templateArtCache.get(key);
  if (existing) return existing;
  const generated = createArtFromTemplate(templateId, format);
  if (templateArtCache.size >= MAX_TEMPLATE_ART_CACHE) {
    const oldestKey = templateArtCache.keys().next().value;
    if (oldestKey) templateArtCache.delete(oldestKey);
  }
  templateArtCache.set(key, generated);
  return generated;
}

interface StudioTemplateThumbnailProps {
  templateId: string;
  format: StudioFormat;
  fallbackBgCss: string;
  pixConfig?: PixOfferConfig;
  instagramConfig?: InstagramConfig;
  churchLogoId?: string | null;
  churchName?: string;
}

/**
 * Lazy-mounted real miniature preview of a Studio template in the exact active aspect ratio
 * (16:9, 9:16, 1:1, or 4:5) with animations paused for smooth gallery scrolling.
 */
export function StudioTemplateThumbnail({
  templateId,
  format,
  fallbackBgCss,
  pixConfig,
  instagramConfig,
  churchLogoId,
  churchName,
}: StudioTemplateThumbnailProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const meta = getStudioFormatMeta(format);
  const tplDef = useMemo(
    () => STUDIO_TEMPLATES.find((t) => t.id === templateId),
    [templateId]
  );
  const hasPreviewImage = Boolean(tplDef?.previewImageUrl);
  const resolvedPreview = useCustomMediaUrl(visible && hasPreviewImage ? tplDef?.previewImageUrl ?? null : null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    if (
      rect.width > 0 &&
      rect.height > 0 &&
      rect.top < window.innerHeight + 280 &&
      rect.bottom > -280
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
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '280px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [templateId]);

  const previewArt = useMemo(
    () => (!hasPreviewImage && visible ? getCachedTemplateArt(templateId, format) : null),
    [hasPreviewImage, visible, templateId, format]
  );

  if (hasPreviewImage) {
    const matchesNative = !tplDef?.nativeFormat || tplDef.nativeFormat === format;
    return (
      <div
        ref={hostRef}
        className={`relative w-full overflow-hidden bg-zinc-950 ${meta.aspectClass}`}
        style={{ background: fallbackBgCss }}
      >
        {resolvedPreview.url && (
          <img
            src={resolvedPreview.url}
            alt={tplDef?.name ?? ''}
            loading="lazy"
            className={`h-full w-full ${matchesNative ? 'object-cover' : 'object-contain'}`}
          />
        )}
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      className={`relative w-full overflow-hidden bg-black ${meta.aspectClass}`}
      style={previewArt ? undefined : { background: fallbackBgCss }}
    >
      {previewArt && (
        <div className="pointer-events-none absolute inset-0">
          <StudioArtCanvas
            art={previewArt}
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
