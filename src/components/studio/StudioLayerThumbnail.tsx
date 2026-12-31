import { sanitizeInlineSvgMarkup } from '../../lib/htmlUtils';
import {
  Clock,
  Image as ImageIcon,
  Instagram,
  MoveHorizontal,
  QrCode,
  Shield,
  Sparkles,
  Video,
} from 'lucide-react';
import { getStudioGraphicById } from '../../data/studioGraphics';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import { resolveImageTint } from '../../lib/studioPhotoEffects';
import type { StudioLayer } from '../../types/studio';

interface StudioLayerThumbnailProps {
  layer: StudioLayer;
  size?: 'sm' | 'md';
}

const CHECKER_STYLE = {
  backgroundImage:
    'linear-gradient(45deg, rgba(255,255,255,0.08) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.08) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.08) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.08) 75%)',
  backgroundSize: '8px 8px',
  backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
};

function MediaThumb({ layer, dimCls }: { layer: StudioLayer; dimCls: string }) {
  const media = useCustomMediaUrl(layer.mediaId ?? null);
  const tint = resolveImageTint(layer);
  const isVideo = layer.kind === 'video' || media.kind === 'video';

  if (!media.url) {
    return (
      <div
        className={`${dimCls} flex shrink-0 items-center justify-center rounded-md border border-studio-border bg-studio-elevated text-studio-muted`}
      >
        {isVideo ? <Video className="h-3.5 w-3.5" /> : <ImageIcon className="h-3.5 w-3.5" />}
      </div>
    );
  }

  return (
    <div
      className={`${dimCls} relative shrink-0 overflow-hidden rounded-md border border-white/15 bg-zinc-900`}
      style={CHECKER_STYLE}
    >
      {isVideo ? (
        <video src={media.url} muted playsInline className="h-full w-full object-cover" />
      ) : (
        <img src={media.url} alt="" loading="lazy" className="h-full w-full object-contain" />
      )}
      {tint.hasDuotone ? (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `linear-gradient(135deg, ${tint.duotoneShadow}, ${tint.duotoneHighlight})`,
            opacity: Math.min(0.65, tint.duotoneIntensity * 0.65),
            mixBlendMode: 'color',
          }}
        />
      ) : (
        tint.tintOpacity > 0 &&
        tint.tintColor && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundColor: tint.tintColor,
              opacity: Math.min(0.75, tint.tintOpacity),
              mixBlendMode: 'color',
            }}
          />
        )
      )}
      {isVideo && (
        <span className="absolute right-0.5 bottom-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-black/75 text-white">
          <Video className="h-2 w-2" />
        </span>
      )}
    </div>
  );
}

function ShapeThumb({ layer, dimCls }: { layer: StudioLayer; dimCls: string }) {
  const variant = layer.style.shapeVariant ?? 'rect';
  const fill = layer.style.bgColor ?? layer.style.color ?? '#3b82f6';
  const stroke = layer.style.borderColor ?? (fill === 'transparent' ? '#ffffff' : fill);

  const isSvgOutline =
    variant === 'triangle-outline' ||
    variant === 'diamond-outline' ||
    variant === 'hexagon-outline' ||
    variant === 'arch-outline' ||
    variant === 'corner-frame';

  const isOutline =
    isSvgOutline ||
    variant === 'ring' ||
    variant === 'rect-outline' ||
    variant === 'square-outline' ||
    variant === 'rounded-outline' ||
    variant === 'pill-outline' ||
    variant === 'double-frame';

  if (isSvgOutline) {
    return (
      <div
        className={`${dimCls} flex shrink-0 items-center justify-center rounded-md border border-white/15 bg-zinc-900/90`}
      >
        <svg viewBox="0 0 100 100" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="9" strokeLinejoin="round">
          {variant === 'triangle-outline' && <polygon points="50,8 92,90 8,90" />}
          {variant === 'diamond-outline' && <polygon points="50,8 92,50 50,92 8,50" />}
          {variant === 'hexagon-outline' && <polygon points="26,10 74,10 94,50 74,90 26,90 6,50" />}
          {variant === 'arch-outline' && <path d="M 14,90 L 14,48 A 36,36 0 0 1 86,48 L 86,90 Z" />}
          {variant === 'corner-frame' && (
            <>
              <path d="M 10,32 L 10,10 L 32,10" />
              <path d="M 68,10 L 90,10 L 90,32" />
              <path d="M 90,68 L 90,90 L 68,90" />
              <path d="M 32,90 L 10,90 L 10,68" />
            </>
          )}
        </svg>
      </div>
    );
  }

  let shapeClass = 'rounded-[3px]';
  let clipPath: string | undefined;

  if (variant === 'circle' || variant === 'ring') shapeClass = 'rounded-full';
  else if (variant === 'square' || variant === 'square-outline' || variant === 'rect-outline') shapeClass = 'rounded-none';
  else if (variant === 'rounded-outline') shapeClass = 'rounded-[5px]';
  else if (variant === 'pill-frame' || variant === 'pill-outline') shapeClass = 'rounded-full h-3.5 w-6';
  else if (variant === 'arch') shapeClass = 'rounded-t-full rounded-b-[2px]';
  else if (variant === 'diamond') clipPath = 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)';
  else if (variant === 'triangle') clipPath = 'polygon(50% 6%, 96% 94%, 4% 94%)';
  else if (variant === 'pentagon') clipPath = 'polygon(50% 4%, 96% 38%, 78% 95%, 22% 95%, 4% 38%)';
  else if (variant === 'hexagon')
    clipPath = 'polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0% 50%)';
  else if (variant === 'octagon')
    clipPath = 'polygon(30% 4%, 70% 4%, 96% 30%, 96% 70%, 70% 96%, 30% 96%, 4% 70%, 4% 30%)';
  else if (variant === 'cross')
    clipPath = 'polygon(34% 4%, 66% 4%, 66% 34%, 96% 34%, 96% 66%, 66% 66%, 66% 96%, 34% 96%, 34% 66%, 4% 66%, 4% 34%, 34% 34%)';
  else if (variant === 'ribbon')
    clipPath = 'polygon(0% 16%, 100% 16%, 90% 50%, 100% 84%, 0% 84%, 10% 50%)';
  else if (variant === 'star')
    clipPath =
      'polygon(50% 4%, 62% 36%, 96% 38%, 69% 59%, 79% 94%, 50% 73%, 21% 94%, 31% 59%, 4% 38%, 38% 36%)';
  else if (variant === 'line') shapeClass = 'h-1 w-6 rounded-full';

  const cardGrad = layer.style.cardGradient;
  const hasGrad = !isOutline && Array.isArray(cardGrad) && cardGrad.length >= 2;

  return (
    <div
      className={`${dimCls} flex shrink-0 items-center justify-center rounded-md border border-white/15 bg-zinc-900/90`}
    >
      <div
        className={
          variant === 'pill-frame' || variant === 'pill-outline' || variant === 'line'
            ? shapeClass
            : `h-5 w-5 ${shapeClass}`
        }
        style={{
          backgroundColor: isOutline ? 'transparent' : hasGrad ? undefined : fill,
          backgroundImage: hasGrad
            ? `linear-gradient(${layer.style.cardGradientAngle ?? 135}deg, ${cardGrad[0]}, ${cardGrad[1]})`
            : undefined,
          border:
            variant === 'double-frame'
              ? `2.5px double ${stroke}`
              : isOutline
                ? `2px solid ${stroke}`
                : undefined,
          clipPath,
        }}
      />
    </div>
  );
}

export function StudioLayerThumbnail({ layer, size = 'md' }: StudioLayerThumbnailProps) {
  const dimCls = size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';

  if (layer.kind === 'image' || layer.kind === 'video') {
    return <MediaThumb layer={layer} dimCls={dimCls} />;
  }

  if (layer.kind === 'text' || layer.kind === 'badge') {
    const fg = layer.style.textGradient?.[0] ?? layer.style.color ?? '#ffffff';
    const bg =
      layer.kind === 'badge' ? layer.style.bgColor ?? 'rgba(59,130,246,0.28)' : '#18181b';
    const snippet = (layer.text || layer.name || 'T').trim().slice(0, 8);
    return (
      <div
        className={`${dimCls} flex shrink-0 flex-col items-center justify-center overflow-hidden rounded-md border border-white/15 px-0.5 text-center`}
        style={{ backgroundColor: bg }}
      >
        <span className="text-[11px] font-black leading-none" style={{ color: fg }}>
          Aa
        </span>
        <span
          className="mt-0.5 max-w-full truncate text-[7px] font-medium opacity-80"
          style={{ color: fg }}
        >
          {snippet}
        </span>
      </div>
    );
  }

  if (layer.kind === 'shape') {
    return <ShapeThumb layer={layer} dimCls={dimCls} />;
  }

  if (layer.kind === 'graphic') {
    const graphic = getStudioGraphicById(layer.graphicId);
    const color = layer.style.color ?? '#fbbf24';
    if (graphic) {
      return (
        <div
          className={`${dimCls} flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-white/15 bg-zinc-900 p-1`}
          style={{ color }}
        >
          <svg
            viewBox={graphic.viewBox}
            className="h-full w-full"
            dangerouslySetInnerHTML={{ __html: sanitizeInlineSvgMarkup(graphic.svg) }}
          />
        </div>
      );
    }
    return (
      <div
        className={`${dimCls} flex shrink-0 items-center justify-center rounded-md border border-white/15 bg-zinc-900`}
        style={{ color }}
      >
        <Sparkles className="h-3.5 w-3.5" />
      </div>
    );
  }

  if (layer.kind === 'effect') {
    const glow = layer.style.fxColor ?? layer.style.accentColor ?? layer.style.color ?? '#fbbf24';
    return (
      <div
        className={`${dimCls} relative flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-white/15 bg-zinc-950`}
      >
        <div
          className="h-6 w-6 rounded-full blur-[5px]"
          style={{ backgroundColor: glow, opacity: 0.9 }}
        />
        <Sparkles className="relative h-3 w-3 text-white/90" />
      </div>
    );
  }

  if (layer.kind === 'pix-qr') {
    return (
      <div
        className={`${dimCls} flex shrink-0 items-center justify-center rounded-md border border-emerald-500/35 bg-emerald-950/60 text-emerald-400`}
      >
        <QrCode className="h-4 w-4" />
      </div>
    );
  }

  if (layer.kind === 'instagram-qr') {
    return (
      <div
        className={`${dimCls} flex shrink-0 items-center justify-center rounded-md border border-pink-500/35 bg-pink-950/50 text-pink-400`}
      >
        <Instagram className="h-4 w-4" />
      </div>
    );
  }

  if (layer.kind === 'logo') {
    return (
      <div
        className={`${dimCls} flex shrink-0 items-center justify-center rounded-md border border-blue-500/35 bg-blue-950/50 text-blue-300`}
      >
        <Shield className="h-4 w-4" />
      </div>
    );
  }

  if (layer.kind === 'countdown') {
    return (
      <div
        className={`${dimCls} flex shrink-0 items-center justify-center rounded-md border border-amber-500/35 bg-amber-950/50 text-amber-300`}
      >
        <Clock className="h-4 w-4" />
      </div>
    );
  }

  return (
    <div
      className={`${dimCls} flex shrink-0 items-center justify-center rounded-md border border-studio-border bg-zinc-900 text-studio-muted`}
    >
      <MoveHorizontal className="h-3.5 w-3.5" />
    </div>
  );
}
