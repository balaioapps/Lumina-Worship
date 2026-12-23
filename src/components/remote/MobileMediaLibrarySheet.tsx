import { useMemo, useState, type ComponentType } from 'react';
import { Check, Film, Palette, Search, Star, Upload, X } from 'lucide-react';
import {
  STUDIO_ASSET_CATEGORY_LABELS,
  STUDIO_BACKGROUND_ASSETS,
  type StudioAssetCategory,
  type StudioAssetRatio,
} from '../../data/studioAssetPack';
import {
  THEME_PRESETS,
  THEME_TOPIC_LABELS,
  getThemeTopic,
  matchesThemeFilterAndSearch,
  type ThemeTopicFilterKey,
} from '../../data/themes';
import { useStudioFavorites } from '../../lib/studioFavorites';
import type { StudioArt, StudioBackground } from '../../types/studio';

type MobileLibraryTab = 'photos' | 'loops' | 'mine';

const ASSET_CATEGORIES: Array<{ id: 'all' | StudioAssetCategory; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'retratos', label: 'Retratos' },
  { id: 'adoracao', label: 'Culto & Palco' },
  { id: 'natureza', label: 'Natureza' },
  { id: 'biblia', label: 'Bíblia' },
  { id: 'sacro', label: 'Santa Ceia' },
  { id: 'eventos', label: 'Eventos' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'texturas', label: 'Texturas' },
  { id: 'arquitetura', label: 'Arcos' },
  { id: 'avisos', label: 'Avisos' },
];

const RATIO_OPTIONS: Array<{ id: 'all' | StudioAssetRatio; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: '16:9', label: '16:9' },
  { id: '4:5', label: '4:5' },
  { id: '9:16', label: '9:16' },
  { id: '1:1', label: '1:1' },
];

function norm(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

interface MobileMediaLibrarySheetProps {
  activeArt: StudioArt;
  mediaTarget: 'bg' | 'layer';
  standaloneMode: boolean;
  pin: string;
  uploading: boolean;
  uploadError: string | null;
  allMediaItems: Array<{ id: string; name: string; kind: 'image' | 'video' }>;
  onUploadFromPhone: (file: File) => Promise<void>;
  onUpdateBg: (patch: Partial<StudioBackground>, pushUndo?: boolean) => void;
  onSelectMediaForTarget: (
    mediaId: string,
    kind: 'image' | 'video',
    recommendedScrim?: number
  ) => void;
  onSelectThemeBg: (themeId: string) => void;
  LocalMediaThumbnail: ComponentType<{ mediaId: string; alt: string; className?: string }>;
}

export function MobileMediaLibrarySheet({
  activeArt,
  mediaTarget,
  standaloneMode,
  pin,
  uploading,
  uploadError,
  allMediaItems,
  onUploadFromPhone,
  onUpdateBg,
  onSelectMediaForTarget,
  onSelectThemeBg,
  LocalMediaThumbnail,
}: MobileMediaLibrarySheetProps) {
  const { favorites, toggle: toggleFav, isFavorite } = useStudioFavorites();
  const [subTab, setSubTab] = useState<MobileLibraryTab>('photos');
  const [query, setQuery] = useState('');
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [assetCat, setAssetCat] = useState<'all' | StudioAssetCategory>('all');
  const [assetRatio, setAssetRatio] = useState<'all' | StudioAssetRatio>('all');
  const [themeTopic, setThemeTopic] = useState<ThemeTopicFilterKey>('all');
  const [visibleCount, setVisibleCount] = useState(24);
  const [loopVisibleCount, setLoopVisibleCount] = useState(24);
  const [showColorTools, setShowColorTools] = useState(false);

  const effectiveTab: MobileLibraryTab =
    mediaTarget === 'layer' && subTab === 'loops' ? 'photos' : subTab;

  const photoCount = STUDIO_BACKGROUND_ASSETS.length;

  const q = norm(query.trim());

  const filteredAssets = useMemo(() => {
    return STUDIO_BACKGROUND_ASSETS.filter((a) => {
      if (assetCat !== 'all' && a.category !== assetCat) return false;
      if (assetRatio !== 'all' && a.ratio !== assetRatio) return false;
      if (onlyFavs && !favorites.backgrounds.includes(a.mediaId)) return false;
      if (q) {
        const hay = norm(
          `${a.name} ${a.tags.join(' ')} ${STUDIO_ASSET_CATEGORY_LABELS[a.category]} ${a.ratio}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assetCat, assetRatio, favorites.backgrounds, onlyFavs, q]);

  const filteredLoops = useMemo(() => {
    return THEME_PRESETS.filter((preset) => {
      if (onlyFavs && !favorites.backgrounds.includes(preset.id)) return false;
      return matchesThemeFilterAndSearch(preset, { topic: themeTopic, query });
    });
  }, [favorites.backgrounds, onlyFavs, query, themeTopic]);

  const filteredMine = useMemo(() => {
    return allMediaItems.filter((item) => {
      if (q && !norm(item.name).includes(q)) return false;
      return true;
    });
  }, [allMediaItems, q]);

  const slicedAssets = filteredAssets.slice(0, visibleCount);
  const remainingAssets = Math.max(0, filteredAssets.length - slicedAssets.length);
  const slicedLoops = filteredLoops.slice(0, loopVisibleCount);
  const remainingLoops = Math.max(0, filteredLoops.length - slicedLoops.length);

  return (
    <div className="space-y-3.5">
      {/* Upload CTA + Color/Scrim Toggle */}
      <div className="flex items-center gap-2">
        <label className="flex h-12 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 text-sm font-semibold text-white whitespace-nowrap active:scale-[0.99]">
          <Upload className="h-4 w-4 shrink-0" />
          <span className="truncate">
            {standaloneMode
              ? uploading
                ? 'Salvando foto...'
                : 'Galeria do celular'
              : uploading
                ? 'Enviando ao PC...'
                : 'Enviar do celular'}
          </span>
          <input
            type="file"
            accept="image/*,video/*"
            className="sr-only"
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onUploadFromPhone(f);
              e.currentTarget.value = '';
            }}
          />
        </label>
        {mediaTarget === 'bg' && (
          <button
            type="button"
            onClick={() => setShowColorTools((v) => !v)}
            className={`flex h-12 shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold whitespace-nowrap ${
              showColorTools
                ? 'border-blue-500 bg-blue-600/15 text-blue-600 dark:text-blue-300'
                : 'border-studio-border bg-studio-bg text-studio-text'
            }`}
          >
            <Palette className="h-4 w-4" />
            Cor &amp; Luz
          </button>
        )}
      </div>

      {uploadError && <p className="text-xs text-rose-500">{uploadError}</p>}

      {mediaTarget === 'bg' && showColorTools && (
        <div className="space-y-3 rounded-xl border border-studio-border bg-studio-bg p-3">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onUpdateBg({ kind: 'solid' }, true)}
              className={`min-h-[44px] rounded-lg border text-xs font-semibold whitespace-nowrap ${
                activeArt.background.kind === 'solid'
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-studio-border bg-studio-surface text-studio-text'
              }`}
            >
              Sólido
            </button>
            <button
              type="button"
              onClick={() => onUpdateBg({ kind: 'gradient' }, true)}
              className={`min-h-[44px] rounded-lg border text-xs font-semibold whitespace-nowrap ${
                activeArt.background.kind === 'gradient'
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-studio-border bg-studio-surface text-studio-text'
              }`}
            >
              Gradiente
            </button>
            <button
              type="button"
              onClick={() => onUpdateBg({ kind: 'theme' }, true)}
              className={`min-h-[44px] rounded-lg border text-xs font-semibold whitespace-nowrap ${
                activeArt.background.kind === 'theme'
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-studio-border bg-studio-surface text-studio-text'
              }`}
            >
              Loop 60fps
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="color"
              value={
                activeArt.background.kind === 'solid'
                  ? activeArt.background.solidColor
                  : activeArt.background.gradientColors[0]
              }
              onChange={(e) => {
                if (activeArt.background.kind === 'solid') {
                  onUpdateBg({ solidColor: e.target.value });
                } else {
                  onUpdateBg({
                    gradientColors: [
                      e.target.value,
                      activeArt.background.gradientColors[1],
                      activeArt.background.gradientColors[2],
                    ],
                  });
                }
              }}
              className="h-11 w-full cursor-pointer rounded-lg border border-studio-border bg-studio-surface p-1"
            />
            {activeArt.background.kind === 'gradient' && (
              <input
                type="color"
                value={activeArt.background.gradientColors[1]}
                onChange={(e) =>
                  onUpdateBg({
                    gradientColors: [
                      activeArt.background.gradientColors[0],
                      e.target.value,
                      activeArt.background.gradientColors[2],
                    ],
                  })
                }
                className="h-11 w-full cursor-pointer rounded-lg border border-studio-border bg-studio-surface p-1"
              />
            )}
          </div>
          <label className="block space-y-1">
            <span className="text-xs text-studio-muted tabular-nums">
              Escurecer fundo ({Math.round(activeArt.background.scrimOpacity * 100)}%)
            </span>
            <input
              type="range"
              min={0}
              max={0.85}
              step={0.05}
              value={activeArt.background.scrimOpacity}
              onChange={(e) => onUpdateBg({ scrimOpacity: Number(e.target.value) })}
              className="w-full"
            />
          </label>
        </div>
      )}

      {/* Library Sections (scrollable, >=44px touch targets) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {(
          [
            { id: 'photos' as const, label: `Fotos HD (${photoCount})` },
            ...(mediaTarget === 'bg'
              ? [{ id: 'loops' as const, label: `Vídeos 60fps (${THEME_PRESETS.length})` }]
              : []),
            { id: 'mine' as const, label: `Minhas (${allMediaItems.length})` },
          ] as Array<{ id: MobileLibraryTab; label: string }>
        ).map((item) => {
          const active = effectiveTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSubTab(item.id);
                setVisibleCount(24);
                setLoopVisibleCount(24);
              }}
              className={`min-h-[44px] shrink-0 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap tabular-nums transition-colors ${
                active
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-studio-border bg-studio-bg text-studio-muted'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Search & Favorites Row */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(24);
              setLoopVisibleCount(24);
            }}
            placeholder={
              effectiveTab === 'loops'
                ? 'Buscar vídeos/loops (violão, ceia, águas...)'
                : effectiveTab === 'mine'
                  ? 'Buscar nos meus arquivos...'
                  : 'Buscar fotos reais (culto, cachoeira, bíblia...)'
            }
            className="h-11 w-full rounded-xl border border-studio-border bg-studio-bg pl-9 pr-9 text-sm text-studio-text placeholder:text-studio-muted outline-none focus:border-blue-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpar busca"
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-studio-muted"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {effectiveTab !== 'mine' && (
          <button
            type="button"
            onClick={() => setOnlyFavs((v) => !v)}
            aria-label={onlyFavs ? 'Mostrar todos' : 'Filtrar favoritos'}
            aria-pressed={onlyFavs}
            className={`flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap ${
              onlyFavs
                ? 'border-amber-500 bg-amber-500/15 text-amber-500'
                : 'border-studio-border bg-studio-bg text-studio-muted'
            }`}
          >
            <Star className={`h-4 w-4 ${onlyFavs ? 'fill-current' : ''}`} />
            <span className="tabular-nums">{favorites.backgrounds.length}</span>
          </button>
        )}
      </div>

      {/* Realistic Photos View */}
      {effectiveTab === 'photos' && (
        <div className="space-y-2.5">
          {/* Categories */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {ASSET_CATEGORIES.map((cat) => {
              const active = assetCat === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setAssetCat(cat.id);
                    setVisibleCount(24);
                  }}
                  className={`min-h-[44px] shrink-0 rounded-xl border px-3 text-xs font-medium whitespace-nowrap ${
                    active
                      ? 'border-blue-500 bg-blue-600/15 text-blue-600 dark:text-blue-300 font-semibold'
                      : 'border-studio-border bg-studio-bg text-studio-muted'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Aspect Ratio Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="shrink-0 text-xs text-studio-muted pr-1">Formato:</span>
            {RATIO_OPTIONS.map((r) => {
              const active = assetRatio === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setAssetRatio(r.id);
                    setVisibleCount(24);
                  }}
                  className={`min-h-[44px] shrink-0 rounded-xl border px-3 text-xs font-medium tabular-nums whitespace-nowrap ${
                    active
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-studio-border bg-studio-bg text-studio-muted'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>

          {filteredAssets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-studio-border bg-studio-bg px-4 py-8 text-center">
              <p className="text-xs font-semibold text-studio-text">
                Nenhuma imagem encontrada para esse filtro
              </p>
              <button
                type="button"
                onClick={() => {
                  setAssetCat('all');
                  setAssetRatio('all');
                  setQuery('');
                  setOnlyFavs(false);
                }}
                className="mt-3 min-h-[44px] rounded-xl border border-studio-border bg-studio-surface px-4 text-xs font-semibold text-studio-text"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                {slicedAssets.map((asset) => {
                  const fav = isFavorite('backgrounds', asset.mediaId);
                  const isActive =
                    mediaTarget === 'bg' &&
                    activeArt.background.kind === 'media' &&
                    activeArt.background.mediaId === asset.mediaId;
                  return (
                    <div
                      key={asset.id}
                      className={`group relative overflow-hidden rounded-xl border bg-studio-bg transition-colors ${
                        isActive
                          ? 'border-blue-500 ring-2 ring-blue-500/40'
                          : 'border-studio-border'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onSelectMediaForTarget(asset.mediaId, 'image', asset.recommendedScrim)
                        }
                        className="flex w-full flex-col text-left"
                      >
                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950">
                          <img
                            src={asset.url}
                            alt={asset.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                            style={{
                              filter: asset.photoFilter,
                              objectPosition: asset.objectPosition,
                            }}
                          />
                          {isActive && (
                            <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-white shadow">
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </div>
                        <div className="p-2">
                          <div className="truncate text-xs font-semibold text-studio-text">
                            {asset.name}
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-studio-muted tabular-nums">
                            {asset.ratio} · {STUDIO_ASSET_CATEGORY_LABELS[asset.category]}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFav('backgrounds', asset.mediaId)}
                        aria-label={fav ? 'Remover dos favoritos' : 'Favoritar'}
                        className={`absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-lg ${
                          fav ? 'text-amber-400' : 'text-white/80'
                        }`}
                      >
                        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-black/55 backdrop-blur-sm">
                          <Star className={`h-3.5 w-3.5 ${fav ? 'fill-current' : ''}`} />
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {remainingAssets > 0 && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 24)}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text tabular-nums"
                >
                  Carregar mais (+{Math.min(24, remainingAssets)} de {remainingAssets})
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* Animated Loops 60fps View */}
      {effectiveTab === 'loops' && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {THEME_TOPIC_LABELS.map((topic) => {
              const active = themeTopic === topic.id;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => {
                    setThemeTopic(topic.id);
                    setLoopVisibleCount(24);
                  }}
                  className={`min-h-[44px] shrink-0 rounded-xl border px-3 text-xs font-medium whitespace-nowrap ${
                    active
                      ? 'border-blue-500 bg-blue-600/15 text-blue-600 dark:text-blue-300 font-semibold'
                      : 'border-studio-border bg-studio-bg text-studio-muted'
                  }`}
                >
                  {topic.label}
                </button>
              );
            })}
          </div>

          {filteredLoops.length === 0 ? (
            <div className="rounded-xl border border-dashed border-studio-border bg-studio-bg px-4 py-8 text-center">
              <p className="text-xs font-semibold text-studio-text">
                Nenhum vídeo ou loop encontrado para esse filtro
              </p>
              <button
                type="button"
                onClick={() => {
                  setThemeTopic('all');
                  setQuery('');
                  setOnlyFavs(false);
                }}
                className="mt-3 min-h-[44px] rounded-xl border border-studio-border bg-studio-surface px-4 text-xs font-semibold text-studio-text"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                {slicedLoops.map((preset) => {
                  const fav = isFavorite('backgrounds', preset.id);
                  const isActive =
                    activeArt.background.kind === 'theme' &&
                    activeArt.background.themeId === preset.id;
                  const topicLabel =
                    THEME_TOPIC_LABELS.find((x) => x.id === getThemeTopic(preset))?.label ??
                    'Adoração';
                  return (
                    <div
                      key={preset.id}
                      className={`relative overflow-hidden rounded-xl border bg-studio-bg transition-colors ${
                        isActive
                          ? 'border-blue-500 ring-2 ring-blue-500/40'
                          : 'border-studio-border'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectThemeBg(preset.id)}
                        className="flex w-full flex-col text-left"
                      >
                        <div
                          className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950"
                          style={{
                            background: `radial-gradient(circle at 50% 45%, ${preset.glowColor}, ${preset.midColor} 58%, ${preset.baseColor})`,
                          }}
                        >
                          {preset.backdropImageUrl && (
                            <img
                              src={preset.backdropImageUrl}
                              alt={preset.name}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                              style={
                                preset.effect === 'cross' || preset.preserveColor
                                  ? preset.photoFilter || preset.objectPosition
                                    ? { filter: preset.photoFilter, objectPosition: preset.objectPosition }
                                    : undefined
                                  : {
                                      filter: 'grayscale(0.42) contrast(1.08) brightness(0.88)',
                                      objectPosition: preset.objectPosition,
                                    }
                              }
                            />
                          )}
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                          {isActive && (
                            <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-white shadow">
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </div>
                        <div className="p-2">
                          <div className="truncate text-xs font-semibold text-studio-text">
                            {preset.name}
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-studio-muted">
                            60fps · {topicLabel}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFav('backgrounds', preset.id)}
                        aria-label={fav ? 'Remover dos favoritos' : 'Favoritar'}
                        className={`absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-lg ${
                          fav ? 'text-amber-400' : 'text-white/80'
                        }`}
                      >
                        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-black/55 backdrop-blur-sm">
                          <Star className={`h-3.5 w-3.5 ${fav ? 'fill-current' : ''}`} />
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {remainingLoops > 0 && (
                <button
                  type="button"
                  onClick={() => setLoopVisibleCount((c) => c + 24)}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text tabular-nums"
                >
                  Carregar mais (+{Math.min(24, remainingLoops)} de {remainingLoops})
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* User's Saved / PC Uploaded Media */}
      {effectiveTab === 'mine' && (
        <div className="space-y-2.5">
          {filteredMine.length === 0 ? (
            <div className="rounded-xl border border-dashed border-studio-border bg-studio-bg px-4 py-8 text-center">
              <p className="text-xs font-semibold text-studio-text">
                {allMediaItems.length === 0
                  ? standaloneMode
                    ? 'Nenhuma foto salva neste celular ainda'
                    : 'Nenhuma mídia salva no computador ainda'
                  : 'Nenhum arquivo encontrado para essa busca'}
              </p>
              <p className="mt-1 text-[11px] text-studio-muted">
                Use o botão acima para adicionar fotos ou vídeos da sua galeria.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {filteredMine.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMediaForTarget(m.id, m.kind)}
                  className="flex flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-bg text-left"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950">
                    {standaloneMode ? (
                      <LocalMediaThumbnail
                        mediaId={m.id}
                        alt={m.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <img
                        src={`/api/remote/media-thumb/${encodeURIComponent(m.id)}?pin=${encodeURIComponent(pin)}`}
                        alt={m.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    )}
                    {m.kind === 'video' && (
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-blue-300">
                        <Film className="h-3 w-3" />
                        Vídeo
                      </span>
                    )}
                  </div>
                  <div className="p-2">
                    <div className="truncate text-xs font-semibold text-studio-text">{m.name}</div>
                    <div className="mt-0.5 text-[11px] text-studio-muted">
                      {m.kind === 'video' ? 'Vídeo enviado' : 'Foto salva'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
