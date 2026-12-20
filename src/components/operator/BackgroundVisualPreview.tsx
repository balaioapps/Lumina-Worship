import { useEffect, useMemo, useState } from 'react';
import { Check, Film, Globe, Image as ImageIcon, Palette, Star, X } from 'lucide-react';
import {
  BACKGROUND_EFFECT_LABELS,
  THEME_PRESETS,
  getThemeById,
  type BackgroundFilterKey,
} from '../../data/themes';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import { useFavorites } from '../../hooks/useFavorites';
import type { BackgroundEffect, CustomMediaBg, ThemePreset } from '../../types/worship';
import { AtmosphericCanvas } from '../projector/AtmosphericCanvas';

export const EFFECT_SHORT_NAME: Record<BackgroundEffect, string> = {
  cross: 'Cruz',
  fire: 'Fogo',
  clouds: 'Nuvens',
  prism: 'Vidro Canelado',
  liquid: 'Líquido',
  halo: 'Halo',
  topo: 'Topográfico',
  mosaic: 'Vitral',
  rays: 'Raios',
  particles: 'Partículas',
  aurora: 'Aurora',
  starfield: 'Estrelas',
  geometric: 'Geométrico',
  fog: 'Névoa',
};

function CrossPresetThumbnail({
  preset,
  uid,
}: {
  preset: ThemePreset;
  uid: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (preset.backdropImageUrl && !imgFailed) {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <img
          src={preset.backdropImageUrl}
          alt={preset.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full scale-[1.06] object-cover object-center transition-transform duration-500"
        />
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(ellipse 72% 72% at 50% 40%, transparent 32%, ${preset.baseColor}b8 100%), linear-gradient(to top, rgba(0,0,0,0.48) 0%, transparent 45%)`,
          }}
        />
      </div>
    );
  }

  const auraId = `cross-aura-${uid}`;
  const fogId = `cross-fog-${uid}`;
  const glowId = `cross-rim-${uid}`;
  return (
    <svg
      viewBox="0 0 240 96"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={auraId} cx="50%" cy="38%" r="46%">
          <stop offset="0%" stopColor={preset.accentColor} stopOpacity="0.88" />
          <stop offset="42%" stopColor={preset.glowColor} stopOpacity="0.4" />
          <stop offset="100%" stopColor={preset.baseColor} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={fogId} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor={preset.baseColor} stopOpacity="0.92" />
          <stop offset="55%" stopColor={preset.midColor} stopOpacity="0.45" />
          <stop offset="100%" stopColor={preset.glowColor} stopOpacity="0" />
        </linearGradient>
        <filter id={glowId} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect width="240" height="96" fill={`url(#${auraId})`} />
      <polygon points="120,34 42,0 78,0" fill={preset.accentColor} fillOpacity="0.16" />
      <polygon points="120,34 162,0 198,0" fill={preset.accentColor} fillOpacity="0.16" />
      <polygon points="120,34 14,96 64,96" fill={preset.glowColor} fillOpacity="0.14" />
      <polygon points="120,34 176,96 226,96" fill={preset.glowColor} fillOpacity="0.14" />
      <g filter={`url(#${glowId})`}>
        <rect x="115.5" y="10" width="9" height="72" rx="1" fill={preset.accentColor} fillOpacity="0.45" />
        <rect x="96" y="29" width="48" height="8" rx="1" fill={preset.accentColor} fillOpacity="0.45" />
      </g>
      <rect x="116.5" y="11" width="7" height="70" rx="0.8" fill={preset.baseColor} />
      <rect x="97" y="30" width="46" height="6" rx="0.8" fill={preset.baseColor} />
      <ellipse cx="64" cy="84" rx="88" ry="22" fill={`url(#${fogId})`} />
      <ellipse cx="182" cy="82" rx="92" ry="24" fill={`url(#${fogId})`} />
    </svg>
  );
}

export function ThemePresetArtwork({
  preset,
  idSuffix = '',
}: {
  preset: ThemePreset;
  idSuffix?: string;
}) {
  const uid = `${preset.id}${idSuffix ? `-${idSuffix}` : ''}`;
  const gradId = `ray-${uid}`;

  if (preset.effect === 'rays') {
    return (
      <svg
        viewBox="0 0 240 96"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-75"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={preset.accentColor} stopOpacity="0.65" />
            <stop offset="100%" stopColor={preset.glowColor} stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points="48,-4 56,-4 18,96 -14,96" fill={`url(#${gradId})`} />
        <polygon points="114,-4 126,-4 152,96 88,96" fill={`url(#${gradId})`} />
        <polygon points="184,-4 192,-4 252,96 210,96" fill={`url(#${gradId})`} />
      </svg>
    );
  }

  if (preset.effect === 'particles') {
    return (
      <svg
        viewBox="0 0 240 96"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <circle cx="34" cy="28" r="10" fill={preset.accentColor} fillOpacity="0.22" />
        <circle cx="196" cy="24" r="12" fill={preset.glowColor} fillOpacity="0.26" />
        <circle cx="152" cy="70" r="8" fill={preset.accentColor} fillOpacity="0.2" />
        <circle cx="58" cy="64" r="2.2" fill="#ffffff" fillOpacity="0.85" />
        <circle cx="94" cy="20" r="1.8" fill={preset.accentColor} fillOpacity="0.9" />
        <circle cx="176" cy="54" r="2.4" fill="#ffffff" fillOpacity="0.8" />
        <circle cx="212" cy="74" r="1.6" fill={preset.accentColor} fillOpacity="0.85" />
        <circle cx="24" cy="76" r="1.8" fill="#ffffff" fillOpacity="0.7" />
        <circle cx="132" cy="18" r="1.5" fill="#ffffff" fillOpacity="0.75" />
      </svg>
    );
  }

  if (preset.effect === 'aurora') {
    return (
      <svg
        viewBox="0 0 240 96"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <path
          d="M0 54 C 55 24, 110 74, 170 42 C 205 24, 224 38, 240 32 L 240 96 L 0 96 Z"
          fill={preset.glowColor}
          fillOpacity="0.3"
        />
        <path
          d="M0 64 C 60 36, 125 82, 185 48 C 212 34, 228 48, 240 42"
          fill="none"
          stroke={preset.accentColor}
          strokeOpacity="0.75"
          strokeWidth="1.6"
        />
        <path
          d="M0 38 C 68 58, 128 16, 195 36 C 216 42, 230 34, 240 30"
          fill="none"
          stroke={preset.accentColor}
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  if (preset.effect === 'starfield') {
    return (
      <svg
        viewBox="0 0 240 96"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        {[
          [22, 18, 1.4],
          [56, 32, 1.1],
          [82, 14, 1.8],
          [112, 24, 1.0],
          [148, 16, 1.5],
          [188, 28, 2.0],
          [218, 18, 1.2],
          [38, 74, 1.3],
          [74, 62, 1.0],
          [166, 72, 1.4],
          [206, 66, 1.7],
          [18, 48, 1.1],
        ].map(([cx, cy, r], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={r}
            fill={idx % 3 === 0 ? preset.accentColor : '#ffffff'}
            fillOpacity="0.88"
          />
        ))}
        <line
          x1="194"
          y1="14"
          x2="164"
          y2="30"
          stroke="#ffffff"
          strokeOpacity="0.55"
          strokeWidth="1.1"
        />
      </svg>
    );
  }

  if (preset.effect === 'geometric') {
    return (
      <svg
        viewBox="0 0 240 96"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <path
          d="M0 24 Q 60 12, 120 24 T 240 24 M0 48 Q 60 36, 120 48 T 240 48 M0 72 Q 60 60, 120 72 T 240 72"
          fill="none"
          stroke={preset.accentColor}
          strokeOpacity="0.32"
          strokeWidth="1"
        />
        <polygon
          points="120,10 156,30 156,66 120,86 84,66 84,30"
          fill="none"
          stroke={preset.accentColor}
          strokeOpacity="0.52"
          strokeWidth="1.2"
        />
        <line
          x1="46"
          y1="0"
          x2="14"
          y2="96"
          stroke={preset.glowColor}
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        <line
          x1="214"
          y1="0"
          x2="182"
          y2="96"
          stroke={preset.glowColor}
          strokeOpacity="0.45"
          strokeWidth="1"
        />
      </svg>
    );
  }

  if (preset.effect === 'cross') {
    return <CrossPresetThumbnail preset={preset} uid={uid} />;
  }

  if (preset.effect === 'fire') {
    const fireId = `fire-${uid}`;
    return (
      <svg
        viewBox="0 0 240 96"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={fireId} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor={preset.accentColor} stopOpacity="0.88" />
            <stop offset="55%" stopColor={preset.glowColor} stopOpacity="0.48" />
            <stop offset="100%" stopColor={preset.baseColor} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 96 L0 64 Q 32 34, 58 60 Q 86 24, 118 52 Q 150 18, 182 54 Q 210 34, 240 58 L240 96 Z"
          fill={`url(#${fireId})`}
        />
        <path
          d="M0 96 L0 74 Q 44 50, 82 72 Q 124 38, 162 68 Q 202 48, 240 72 L240 96 Z"
          fill={preset.accentColor}
          fillOpacity="0.32"
        />
        <circle cx="52" cy="34" r="1.8" fill="#ffffff" fillOpacity="0.88" />
        <circle cx="96" cy="22" r="2.2" fill={preset.accentColor} fillOpacity="0.92" />
        <circle cx="148" cy="28" r="1.6" fill="#ffffff" fillOpacity="0.85" />
        <circle cx="192" cy="18" r="2" fill={preset.accentColor} fillOpacity="0.9" />
        <circle cx="126" cy="40" r="1.4" fill="#ffffff" fillOpacity="0.8" />
      </svg>
    );
  }

  if (preset.effect === 'clouds') {
    const cloudId = `cloud-${uid}`;
    return (
      <svg
        viewBox="0 0 240 96"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={cloudId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={preset.accentColor} stopOpacity="0.62" />
            <stop offset="100%" stopColor={preset.glowColor} stopOpacity="0.14" />
          </linearGradient>
        </defs>
        <ellipse cx="42" cy="76" rx="56" ry="26" fill={`url(#${cloudId})`} />
        <ellipse cx="112" cy="82" rx="68" ry="28" fill={`url(#${cloudId})`} />
        <ellipse cx="194" cy="74" rx="62" ry="28" fill={`url(#${cloudId})`} />
        <ellipse cx="76" cy="56" rx="44" ry="18" fill={preset.accentColor} fillOpacity="0.22" />
        <ellipse cx="164" cy="54" rx="48" ry="19" fill={preset.accentColor} fillOpacity="0.22" />
        <path
          d="M12 58 Q 68 38, 122 50 T 232 48"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.32"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  if (preset.effect === 'prism') {
    const sheenId = `prism-sheen-${uid}`;
    return (
      <svg
        viewBox="0 0 240 96"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={sheenId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={preset.accentColor} stopOpacity="0.45" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.18" />
            <stop offset="100%" stopColor={preset.glowColor} stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <rect width="240" height="96" fill={`url(#${sheenId})`} />
        {Array.from({ length: 16 }).map((_, idx) => {
          const x = idx * 15;
          return (
            <g key={idx}>
              <rect
                x={x}
                y={0}
                width={7.5}
                height={96}
                fill="#ffffff"
                fillOpacity={idx % 2 === 0 ? 0.14 : 0.05}
              />
              <line
                x1={x + 7.5}
                y1={0}
                x2={x + 7.5}
                y2={96}
                stroke={preset.accentColor}
                strokeOpacity="0.38"
                strokeWidth="0.9"
              />
            </g>
          );
        })}
      </svg>
    );
  }

  if (preset.effect === 'liquid') {
    const silkId = `liquid-${uid}`;
    return (
      <svg
        viewBox="0 0 240 96"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={silkId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={preset.glowColor} stopOpacity="0.65" />
            <stop offset="55%" stopColor={preset.accentColor} stopOpacity="0.55" />
            <stop offset="100%" stopColor={preset.midColor} stopOpacity="0.2" />
          </linearGradient>
        </defs>
        <path
          d="M-10 34 C 50 4, 110 78, 178 36 C 210 16, 232 28, 250 20 L 250 66 C 216 74, 186 48, 146 72 C 92 104, 42 52, -10 74 Z"
          fill={`url(#${silkId})`}
        />
        <path
          d="M-10 36 C 50 6, 110 78, 178 36 C 210 16, 232 28, 250 20"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.65"
          strokeWidth="1.6"
        />
        <path
          d="M-10 66 C 48 40, 108 94, 174 56 C 208 36, 230 50, 250 42"
          fill="none"
          stroke={preset.accentColor}
          strokeOpacity="0.72"
          strokeWidth="1.3"
        />
      </svg>
    );
  }

  if (preset.effect === 'halo') {
    const haloId = `halo-${uid}`;
    return (
      <svg
        viewBox="0 0 240 96"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={haloId} cx="50%" cy="50%" r="48%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
            <stop offset="52%" stopColor={preset.accentColor} stopOpacity="0.24" />
            <stop offset="100%" stopColor={preset.baseColor} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="240" height="96" fill={`url(#${haloId})`} />
        <circle
          cx="120"
          cy="48"
          r="34"
          fill="none"
          stroke={preset.accentColor}
          strokeOpacity="0.68"
          strokeWidth="2.2"
        />
        <circle
          cx="120"
          cy="48"
          r="24"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.52"
          strokeWidth="1.1"
        />
        <line
          x1="14"
          y1="48"
          x2="226"
          y2="48"
          stroke={preset.accentColor}
          strokeOpacity="0.65"
          strokeWidth="1.8"
        />
        <line
          x1="54"
          y1="48"
          x2="186"
          y2="48"
          stroke="#ffffff"
          strokeOpacity="0.82"
          strokeWidth="1"
        />
      </svg>
    );
  }

  if (preset.effect === 'topo') {
    return (
      <svg
        viewBox="0 0 240 96"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const y = 14 + i * 13;
          const bend = (i % 2 === 0 ? 1 : -1) * (10 + i * 1.4);
          return (
            <path
              key={i}
              d={`M0 ${y} C 55 ${y - bend}, 110 ${y + bend}, 172 ${y - bend * 0.6} T 240 ${y}`}
              fill="none"
              stroke={i % 2 === 0 ? preset.accentColor : preset.glowColor}
              strokeOpacity={0.34 + i * 0.08}
              strokeWidth={i === 3 ? 1.7 : 1.1}
            />
          );
        })}
      </svg>
    );
  }

  if (preset.effect === 'mosaic') {
    return (
      <svg
        viewBox="0 0 240 96"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <polygon points="0,0 74,0 52,48 0,38" fill={preset.glowColor} fillOpacity="0.34" stroke={preset.accentColor} strokeOpacity="0.38" strokeWidth="0.9" />
        <polygon points="74,0 144,0 116,44 52,48" fill={preset.accentColor} fillOpacity="0.28" stroke={preset.accentColor} strokeOpacity="0.48" strokeWidth="0.9" />
        <polygon points="144,0 240,0 240,36 184,48 116,44" fill={preset.glowColor} fillOpacity="0.26" stroke={preset.accentColor} strokeOpacity="0.36" strokeWidth="0.9" />
        <polygon points="0,38 52,48 76,96 0,96" fill={preset.accentColor} fillOpacity="0.2" stroke={preset.accentColor} strokeOpacity="0.38" strokeWidth="0.9" />
        <polygon points="52,48 116,44 148,96 76,96" fill={preset.glowColor} fillOpacity="0.4" stroke="#ffffff" strokeOpacity="0.42" strokeWidth="0.9" />
        <polygon points="116,44 184,48 202,96 148,96" fill={preset.accentColor} fillOpacity="0.34" stroke={preset.accentColor} strokeOpacity="0.52" strokeWidth="0.9" />
        <polygon points="184,48 240,36 240,96 202,96" fill={preset.glowColor} fillOpacity="0.28" stroke={preset.accentColor} strokeOpacity="0.35" strokeWidth="0.9" />
      </svg>
    );
  }

  return null;
}

export function CustomMediaThumbnail({
  item,
  className = 'h-24 w-full',
}: {
  item: CustomMediaBg;
  className?: string;
}) {
  const resolved = useCustomMediaUrl(item.id);

  if (resolved.url && item.kind === 'image') {
    return (
      <div className={`relative overflow-hidden bg-[#070A0F] ${className}`}>
        <img
          src={resolved.url}
          alt={item.name}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15" />
      </div>
    );
  }

  if (resolved.url && item.kind === 'video') {
    return (
      <div className={`relative overflow-hidden bg-[#070A0F] ${className}`}>
        <video
          src={resolved.url}
          muted
          playsInline
          loop
          autoPlay
          preload="metadata"
          className="h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15" />
        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-blue-300 backdrop-blur-sm">
          <Film className="h-2.5 w-2.5" />
          Vídeo
        </span>
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center bg-[#090D14] text-[#64748B] ${className}`}
    >
      {item.kind === 'video' ? (
        <Film className="h-6 w-6 text-blue-400/70" />
      ) : (
        <ImageIcon className="h-6 w-6 text-sky-400/70" />
      )}
    </div>
  );
}

interface BackgroundPickerModalProps {
  open: boolean;
  songTitle: string;
  sampleLine?: string;
  currentBgValue: string; // '__global__' | 'theme:id' | 'media:id'
  globalThemeId: string;
  globalCustomMediaId: string | null;
  customMedia: CustomMediaBg[];
  onSelect: (value: string) => void;
  onClose: () => void;
}

export function BackgroundPickerModal({
  open,
  songTitle,
  sampleLine,
  currentBgValue,
  globalThemeId,
  globalCustomMediaId,
  customMedia,
  onSelect,
  onClose,
}: BackgroundPickerModalProps) {
  const [effectFilter, setEffectFilter] = useState<BackgroundFilterKey | 'favorites'>('all');
  const [hoveredBgValue, setHoveredBgValue] = useState<string | null>(null);
  const { favorites, toggleThemeFavorite, toggleCustomMediaBgFavorite } = useFavorites();
  const favoriteThemeSet = useMemo(() => new Set(favorites.themes), [favorites.themes]);
  const favoriteCustomBgSet = useMemo(
    () => new Set(favorites.customMediaBg),
    [favorites.customMediaBg]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const previewValue = hoveredBgValue ?? currentBgValue;

  const previewTarget = useMemo(() => {
    if (previewValue === '__global__') {
      const globalMedia = globalCustomMediaId
        ? customMedia.find((m) => m.id === globalCustomMediaId) ?? null
        : null;
      return {
        theme: getThemeById(globalThemeId),
        mediaId: globalMedia?.id ?? null,
        label: globalMedia
          ? `Fundo Global · ${globalMedia.name}`
          : `Fundo Global · ${getThemeById(globalThemeId).name}`,
      };
    }
    if (previewValue.startsWith('media:')) {
      const mediaId = previewValue.slice('media:'.length);
      const item = customMedia.find((m) => m.id === mediaId);
      return {
        theme: getThemeById(globalThemeId),
        mediaId: item?.id ?? null,
        label: item ? `${item.kind === 'video' ? 'Vídeo' : 'Imagem'} · ${item.name}` : 'Mídia local',
      };
    }
    if (previewValue.startsWith('theme:')) {
      const themeId = previewValue.slice('theme:'.length);
      const theme = getThemeById(themeId);
      return {
        theme,
        mediaId: null,
        label: `${theme.name} · ${EFFECT_SHORT_NAME[theme.effect]}`,
      };
    }
    const fallback = getThemeById(globalThemeId);
    return { theme: fallback, mediaId: null, label: fallback.name };
  }, [previewValue, globalThemeId, globalCustomMediaId, customMedia]);

  const resolvedPreviewMedia = useCustomMediaUrl(previewTarget.mediaId);

  const totalFavoriteBgs = useMemo(
    () =>
      THEME_PRESETS.filter((p) => favoriteThemeSet.has(p.id)).length +
      customMedia.filter((m) => favoriteCustomBgSet.has(m.id)).length,
    [favoriteThemeSet, customMedia, favoriteCustomBgSet]
  );

  const visiblePresets = useMemo(() => {
    if (effectFilter === 'favorites') {
      return THEME_PRESETS.filter((p) => favoriteThemeSet.has(p.id));
    }
    if (effectFilter === 'all') return THEME_PRESETS;
    if (effectFilter === 'cmg') return THEME_PRESETS.filter((p) => p.collection === 'cmg');
    return THEME_PRESETS.filter((p) => p.effect === effectFilter);
  }, [effectFilter, favoriteThemeSet]);

  const visibleCustomMedia = useMemo(() => {
    if (effectFilter === 'favorites') {
      return customMedia.filter((m) => favoriteCustomBgSet.has(m.id));
    }
    return customMedia;
  }, [effectFilter, customMedia, favoriteCustomBgSet]);

  if (!open) return null;

  const globalTheme = getThemeById(globalThemeId);
  const globalMediaItem = globalCustomMediaId
    ? customMedia.find((m) => m.id === globalCustomMediaId) ?? null
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Escolher fundo da música"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-panel shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-studio-border bg-studio-rail px-6 py-4">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-base font-bold text-studio-text">
              <Palette className="h-4 w-4 text-blue-400" />
              Escolher Fundo da Música
            </h3>
            <p className="mt-0.5 truncate text-xs text-studio-muted">
              Passe o mouse para pré-visualizar em tempo real ou clique para aplicar em “{songTitle}”.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar seletor de fundo"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-surface text-studio-muted transition-colors hover:text-studio-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Animated Stage Preview Banner */}
        <div className="border-b border-studio-border bg-studio-bg px-6 py-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="relative aspect-video w-full max-w-[340px] shrink-0 overflow-hidden rounded-xl border border-studio-border bg-black shadow-lg">
              <AtmosphericCanvas
                theme={previewTarget.theme}
                motionSpeed={1}
                scrimOpacity={0.38}
                customMediaUrl={resolvedPreviewMedia.url}
                customMediaKind={resolvedPreviewMedia.kind}
                isPreview
              />
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
                <span className="font-display-sans text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/90 drop-shadow">
                  {sampleLine ? sampleLine.slice(0, 38) : 'ELE ESTÁ NA'}
                </span>
                <span className="font-editorial-serif text-2xl italic font-bold text-white drop-shadow">
                  {sampleLine ? 'adoração' : 'mesa'}
                </span>
              </div>
              <div className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white/90 backdrop-blur-sm">
                Pré-visualização ao vivo · {previewTarget.label}
              </div>
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-3">
              {/* Use Global Option Card */}
              <button
                type="button"
                onMouseEnter={() => setHoveredBgValue('__global__')}
                onMouseLeave={() => setHoveredBgValue(null)}
                onClick={() => {
                  onSelect('__global__');
                  onClose();
                }}
                className={`group flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                  currentBgValue === '__global__'
                    ? 'border-blue-500 bg-blue-500/15 ring-1 ring-blue-500/40'
                    : 'border-studio-border bg-studio-surface hover:border-studio-muted/50'
                }`}
              >
                <div
                  className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-white/15"
                  style={
                    globalMediaItem
                      ? undefined
                      : {
                          background: `radial-gradient(circle at 32% 35%, ${globalTheme.glowColor}88 0%, ${globalTheme.midColor}cc 52%, ${globalTheme.baseColor} 100%)`,
                        }
                  }
                >
                  {globalMediaItem ? (
                    <CustomMediaThumbnail item={globalMediaItem} className="h-full w-full" />
                  ) : (
                    <ThemePresetArtwork preset={globalTheme} idSuffix="global-opt" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-studio-text">
                    <Globe className="h-3.5 w-3.5 text-blue-400" />
                    Usar fundo global do projetor
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-studio-muted">
                    Atual: {globalMediaItem ? globalMediaItem.name : globalTheme.name}
                  </div>
                </div>
                {currentBgValue === '__global__' && (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-500 text-white">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                )}
              </button>

              {/* Effect Filter Bar */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEffectFilter('favorites')}
                  className={`flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors ${
                    effectFilter === 'favorites'
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'border border-amber-500/35 bg-studio-surface text-amber-700 dark:text-amber-300 hover:text-amber-900 dark:text-amber-200'
                  }`}
                >
                  <Star
                    className={`h-3 w-3 ${
                      effectFilter === 'favorites'
                        ? 'fill-slate-950 text-slate-950'
                        : totalFavoriteBgs > 0
                          ? 'fill-amber-400 text-amber-400'
                          : ''
                    }`}
                  />
                  Favoritos{totalFavoriteBgs > 0 ? ` (${totalFavoriteBgs})` : ''}
                </button>
                {BACKGROUND_EFFECT_LABELS.map((item) => {
                  const active = effectFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setEffectFilter(item.id)}
                      className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Visual Gallery */}
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-6">
          {effectFilter === 'favorites' &&
            visiblePresets.length === 0 &&
            visibleCustomMedia.length === 0 && (
              <div className="rounded-xl border border-dashed border-studio-border bg-studio-bg px-5 py-10 text-center">
                <Star className="mx-auto h-6 w-6 text-amber-400/70" />
                <p className="mt-2 text-xs font-semibold text-studio-text">
                  Nenhum fundo favoritado ainda
                </p>
                <p className="mt-1 text-[11px] text-studio-muted">
                  Clique na estrela (★) no canto de qualquer fundo para salvá-lo aqui.
                </p>
                <button
                  type="button"
                  onClick={() => setEffectFilter('all')}
                  className="mt-3 rounded-lg border border-studio-border bg-studio-elevated px-3 py-1.5 text-xs font-medium text-studio-text hover:bg-studio-hover"
                >
                  Ver todos os fundos
                </button>
              </div>
            )}

          {/* Atmospheric Theme Presets Grid */}
          {visiblePresets.length > 0 && (
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-studio-muted">
                  Temas Atmosféricos ({visiblePresets.length})
                </h4>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {visiblePresets.map((preset) => {
                  const value = `theme:${preset.id}`;
                  const active = currentBgValue === value;
                  const isFav = favoriteThemeSet.has(preset.id);
                  return (
                    <div
                      key={preset.id}
                      role="button"
                      tabIndex={0}
                      onMouseEnter={() => setHoveredBgValue(value)}
                      onMouseLeave={() => setHoveredBgValue(null)}
                      onClick={() => {
                        onSelect(value);
                        onClose();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelect(value);
                          onClose();
                        }
                      }}
                      className={`group cursor-pointer overflow-hidden rounded-xl border text-left transition-all ${
                        active
                          ? 'border-blue-500 ring-2 ring-blue-500/40'
                          : 'border-studio-border hover:border-studio-muted/50'
                      }`}
                    >
                      <div
                        className="relative flex aspect-video items-center justify-center overflow-hidden p-2"
                        style={{
                          background: `radial-gradient(circle at 32% 35%, ${preset.glowColor}88 0%, ${preset.midColor}cc 48%, ${preset.baseColor} 100%)`,
                        }}
                      >
                        <ThemePresetArtwork preset={preset} idSuffix="picker" />
                        <div className="relative z-10 text-center leading-tight">
                          <div className="font-display-sans text-[8px] font-extrabold uppercase tracking-[0.14em] text-white/90">
                            ELE ENTROU
                          </div>
                          <div className="font-editorial-serif text-base italic font-bold text-white drop-shadow">
                            em casa
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleThemeFavorite(preset.id);
                          }}
                          title={isFav ? 'Remover dos favoritos' : 'Favoritar fundo'}
                          aria-label={isFav ? 'Remover dos favoritos' : 'Favoritar fundo'}
                          aria-pressed={isFav}
                          className={`absolute left-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-md backdrop-blur-sm transition-all ${
                            isFav
                              ? 'bg-black/75 text-amber-400 opacity-100'
                              : 'bg-black/55 text-white/75 opacity-0 hover:bg-black/80 hover:text-amber-300 group-hover:opacity-100 focus:opacity-100'
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
                        </button>
                        {active && (
                          <div className="absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-white shadow">
                            <Check className="h-3 w-3" />
                          </div>
                        )}
                      </div>
                      <div className="bg-studio-surface px-2.5 py-2">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="truncate text-xs font-semibold text-studio-text">
                            {preset.name}
                          </span>
                          <span className="shrink-0 text-[10px] text-studio-muted">
                            {EFFECT_SHORT_NAME[preset.effect]}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Custom Uploaded Church Media Grid */}
          {visibleCustomMedia.length > 0 && (
            <div>
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-studio-muted">
                Vídeos e Imagens Enviados ({visibleCustomMedia.length})
              </h4>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {visibleCustomMedia.map((item) => {
                  const value = `media:${item.id}`;
                  const active = currentBgValue === value;
                  const isFav = favoriteCustomBgSet.has(item.id);
                  return (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onMouseEnter={() => setHoveredBgValue(value)}
                      onMouseLeave={() => setHoveredBgValue(null)}
                      onClick={() => {
                        onSelect(value);
                        onClose();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelect(value);
                          onClose();
                        }
                      }}
                      className={`group relative cursor-pointer overflow-hidden rounded-xl border text-left transition-all ${
                        active
                          ? 'border-blue-500 ring-2 ring-blue-500/40'
                          : 'border-studio-border hover:border-studio-muted/50'
                      }`}
                    >
                      <div className="relative">
                        <CustomMediaThumbnail item={item} className="aspect-video w-full" />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCustomMediaBgFavorite(item.id);
                          }}
                          title={isFav ? 'Remover dos favoritos' : 'Favoritar fundo'}
                          aria-label={isFav ? 'Remover dos favoritos' : 'Favoritar fundo'}
                          aria-pressed={isFav}
                          className={`absolute left-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-md backdrop-blur-sm transition-all ${
                            isFav
                              ? 'bg-black/75 text-amber-400 opacity-100'
                              : 'bg-black/55 text-white/75 opacity-0 hover:bg-black/80 hover:text-amber-300 group-hover:opacity-100 focus:opacity-100'
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
                        </button>
                        {active && (
                          <div className="absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-white shadow">
                            <Check className="h-3 w-3" />
                          </div>
                        )}
                      </div>
                      <div className="bg-studio-surface px-2.5 py-2">
                        <div className="truncate text-xs font-semibold text-studio-text">{item.name}</div>
                        <div className="text-[10px] text-studio-muted">
                          {item.kind === 'video' ? 'Vídeo em loop' : 'Imagem de fundo'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
