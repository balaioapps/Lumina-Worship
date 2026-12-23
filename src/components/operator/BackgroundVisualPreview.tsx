import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Film, Globe, Image as ImageIcon, Palette, Star, X } from 'lucide-react';
import { getStudioAssetById } from '../../data/studioAssetPack';
import {
  BACKGROUND_EFFECT_LABELS,
  THEME_PRESETS,
  getThemeById,
  matchesBackgroundFilter,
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

export const ThemePresetArtwork = memo(function ThemePresetArtwork({
  preset,
  idSuffix = '',
}: {
  preset: ThemePreset;
  idSuffix?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = preset.backdropImageUrl;
  const preserveColor = preset.effect === 'cross' || Boolean(preset.preserveColor);
  const showImage = Boolean(src && src !== failedSrc);

  // Clean atmospheric gradient fallback if an image ever fails to load
  if (!showImage) {
    return (
      <div
        data-artwork={idSuffix || preset.id}
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background: `radial-gradient(ellipse 85% 75% at 50% 35%, ${preset.accentColor}44 0%, ${preset.glowColor}66 36%, ${preset.midColor}cc 68%, ${preset.baseColor} 100%)`,
        }}
      />
    );
  }

  return (
    <div
      data-artwork={idSuffix || preset.id}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <img
        src={src}
        alt={preset.name}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailedSrc(src ?? null)}
        className="h-full w-full scale-[1.06] object-cover object-center transition-transform duration-500 group-hover:scale-[1.12]"
        style={
          preserveColor
            ? preset.photoFilter || preset.objectPosition
              ? {
                  filter: preset.photoFilter,
                  objectPosition: preset.objectPosition,
                }
              : undefined
            : {
                filter: preset.minimal
                  ? 'grayscale(0.75) contrast(1.1) brightness(0.45)'
                  : 'grayscale(0.48) contrast(1.12) brightness(0.88)',
                opacity: preset.minimal ? 0.58 : 1,
                objectPosition: preset.objectPosition,
              }
        }
      />

      {/* Palette color grading preserves 100% of photographic grain, highlights and shadows */}
      {!preserveColor && (
        <>
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(135deg, ${preset.midColor} 0%, ${preset.glowColor} 58%, ${preset.accentColor} 100%)`,
              mixBlendMode: 'color',
              opacity: preset.minimal ? 0.55 : 0.88,
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(ellipse 78% 70% at 50% 36%, ${preset.accentColor}55 0%, ${preset.glowColor}38 45%, transparent 80%)`,
              mixBlendMode: 'soft-light',
              opacity: preset.minimal ? 0.4 : 0.82,
            }}
          />
        </>
      )}

      {/* Measured photographic vignette & bottom contrast falloff */}
      <div
        className="absolute inset-0"
        style={{
          background: preserveColor
            ? `radial-gradient(ellipse 72% 72% at 50% 40%, transparent 32%, ${preset.baseColor}b8 100%), linear-gradient(to top, rgba(0,0,0,0.48) 0%, transparent 45%)`
            : `radial-gradient(ellipse 74% 72% at 50% 42%, transparent 26%, ${preset.baseColor}c8 100%), linear-gradient(to top, rgba(0,0,0,0.52) 0%, transparent 50%)`,
        }}
      />
    </div>
  );
});

export const CustomMediaThumbnail = memo(function CustomMediaThumbnail({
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
});

const PickerPresetCard = memo(function PickerPresetCard({
  preset,
  active,
  isFav,
  onHoverValue,
  onPickValue,
  onToggleFavorite,
}: {
  preset: ThemePreset;
  active: boolean;
  isFav: boolean;
  onHoverValue: (value: string | null) => void;
  onPickValue: (value: string) => void;
  onToggleFavorite: (id: string) => void;
}) {
  const value = `theme:${preset.id}`;
  return (
    <div
      role="button"
      tabIndex={0}
      onMouseEnter={() => onHoverValue(value)}
      onMouseLeave={() => onHoverValue(null)}
      onClick={() => onPickValue(value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPickValue(value);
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
            onToggleFavorite(preset.id);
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
});

const PickerCustomMediaCard = memo(function PickerCustomMediaCard({
  item,
  active,
  isFav,
  onHoverValue,
  onPickValue,
  onToggleFavorite,
}: {
  item: CustomMediaBg;
  active: boolean;
  isFav: boolean;
  onHoverValue: (value: string | null) => void;
  onPickValue: (value: string) => void;
  onToggleFavorite: (id: string) => void;
}) {
  const value = `media:${item.id}`;
  return (
    <div
      role="button"
      tabIndex={0}
      onMouseEnter={() => onHoverValue(value)}
      onMouseLeave={() => onHoverValue(null)}
      onClick={() => onPickValue(value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPickValue(value);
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
            onToggleFavorite(item.id);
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
});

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

  const handleHoverValue = useCallback((value: string | null) => {
    setHoveredBgValue(value);
  }, []);

  const handlePickValue = useCallback(
    (value: string) => {
      onSelect(value);
      onClose();
    },
    [onSelect, onClose]
  );

  const previewValue = hoveredBgValue ?? currentBgValue;

  const previewTarget = useMemo(() => {
    if (previewValue === '__global__') {
      const globalMedia = globalCustomMediaId
        ? customMedia.find((m) => m.id === globalCustomMediaId) ?? null
        : null;
      const globalBuiltIn = !globalMedia && globalCustomMediaId
        ? getStudioAssetById(globalCustomMediaId)
        : undefined;
      return {
        theme: getThemeById(globalThemeId),
        mediaId: globalMedia?.id ?? globalBuiltIn?.mediaId ?? null,
        mediaFilter: globalBuiltIn?.photoFilter,
        mediaPosition: globalBuiltIn?.objectPosition,
        label: globalMedia
          ? `Fundo Global · ${globalMedia.name}`
          : globalBuiltIn
            ? `Fundo Global · ${globalBuiltIn.name}`
            : `Fundo Global · ${getThemeById(globalThemeId).name}`,
      };
    }
    if (previewValue.startsWith('media:')) {
      const mediaId = previewValue.slice('media:'.length);
      const item = customMedia.find((m) => m.id === mediaId);
      const builtIn = !item ? getStudioAssetById(mediaId) : undefined;
      return {
        theme: getThemeById(globalThemeId),
        mediaId: item?.id ?? builtIn?.mediaId ?? null,
        mediaFilter: builtIn?.photoFilter,
        mediaPosition: builtIn?.objectPosition,
        label: item
          ? `${item.kind === 'video' ? 'Vídeo' : 'Imagem'} · ${item.name}`
          : builtIn
            ? `Biblioteca · ${builtIn.name}`
            : 'Mídia local',
      };
    }
    if (previewValue.startsWith('theme:')) {
      const themeId = previewValue.slice('theme:'.length);
      const theme = getThemeById(themeId);
      return {
        theme,
        mediaId: null,
        mediaFilter: undefined,
        mediaPosition: undefined,
        label: `${theme.name} · ${EFFECT_SHORT_NAME[theme.effect]}`,
      };
    }
    const fallback = getThemeById(globalThemeId);
    return {
      theme: fallback,
      mediaId: null,
      mediaFilter: undefined,
      mediaPosition: undefined,
      label: fallback.name,
    };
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
    return THEME_PRESETS.filter((p) => matchesBackgroundFilter(p, effectFilter));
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
  const globalBuiltInAsset =
    !globalMediaItem && globalCustomMediaId ? getStudioAssetById(globalCustomMediaId) : undefined;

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
                customMediaFilter={previewTarget.mediaFilter}
                customMediaPosition={previewTarget.mediaPosition}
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
                    globalMediaItem || globalBuiltInAsset
                      ? undefined
                      : {
                          background: `radial-gradient(circle at 32% 35%, ${globalTheme.glowColor}88 0%, ${globalTheme.midColor}cc 52%, ${globalTheme.baseColor} 100%)`,
                        }
                  }
                >
                  {globalMediaItem ? (
                    <CustomMediaThumbnail item={globalMediaItem} className="h-full w-full" />
                  ) : globalBuiltInAsset ? (
                    <img
                      src={globalBuiltInAsset.url}
                      alt={globalBuiltInAsset.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                      style={{
                        filter: globalBuiltInAsset.photoFilter,
                        objectPosition: globalBuiltInAsset.objectPosition,
                      }}
                    />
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
                    Atual:{' '}
                    {globalMediaItem
                      ? globalMediaItem.name
                      : globalBuiltInAsset
                        ? globalBuiltInAsset.name
                        : globalTheme.name}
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
                {visiblePresets.map((preset) => (
                  <PickerPresetCard
                    key={preset.id}
                    preset={preset}
                    active={currentBgValue === `theme:${preset.id}`}
                    isFav={favoriteThemeSet.has(preset.id)}
                    onHoverValue={handleHoverValue}
                    onPickValue={handlePickValue}
                    onToggleFavorite={toggleThemeFavorite}
                  />
                ))}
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
                {visibleCustomMedia.map((item) => (
                  <PickerCustomMediaCard
                    key={item.id}
                    item={item}
                    active={currentBgValue === `media:${item.id}`}
                    isFav={favoriteCustomBgSet.has(item.id)}
                    onHoverValue={handleHoverValue}
                    onPickValue={handlePickValue}
                    onToggleFavorite={toggleCustomMediaBgFavorite}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
