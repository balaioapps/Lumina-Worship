import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Film,
  Image as ImageIcon,
  Music,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  STUDIO_ASSET_CATEGORY_LABELS,
  STUDIO_BACKGROUND_ASSETS,
  getStudioAssetById,
  type StudioAssetCategory,
  type StudioAssetRatio,
} from '../../data/studioAssetPack';
import {
  BACKGROUND_EFFECT_LABELS,
  DEFAULT_BIBLE_THEME_ID,
  THEME_PRESETS,
  THEME_TOPIC_LABELS,
  getThemeById,
  matchesThemeFilterAndSearch,
  type BackgroundFilterKey,
  type ThemeTopicFilterKey,
} from '../../data/themes';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import { useFavorites } from '../../hooks/useFavorites';
import { AtmosphericCanvas } from '../projector/AtmosphericCanvas';
import {
  CustomMediaThumbnail,
  EFFECT_SHORT_NAME,
  ThemePresetArtwork,
} from './BackgroundVisualPreview';
import type {
  CustomMediaBg,
  LyricVerticalPosition,
  ProjectionSettings,
  ThemePreset,
  TransitionStyle,
  TypographyStyle,
} from '../../types/worship';

interface ThemesWorkspaceProps {
  settings: ProjectionSettings;
  customMedia: CustomMediaBg[];
  onUpdateSettings: (patch: Partial<ProjectionSettings>) => void;
  onUploadMedia: (file: File) => Promise<void>;
  onDeleteMedia: (id: string) => Promise<void>;
  onUploadChurchLogo: (file: File) => Promise<void>;
  onRemoveChurchLogo: () => Promise<void>;
}

const TRANSITIONS: { id: TransitionStyle; label: string; desc: string }[] = [
  { id: 'cinematic', label: 'Cinematográfico', desc: 'Blur + revelação escalonada do destaque' },
  { id: 'dissolve', label: 'Dissolver Suave', desc: 'Transição de opacidade limpa' },
  { id: 'slide', label: 'Deslizar Editorial', desc: 'Elevação sutil das frases' },
  { id: 'zoom', label: 'Zoom Dinâmico', desc: 'Aproximação suave ao mudar de verso' },
  { id: 'blur', label: 'Desfoque Abstrato', desc: 'Efeito de foco profundo entre slides' },
  { id: 'instant', label: 'Corte Direto', desc: 'Sem animação (zero atraso)' },
];

const TYPOGRAPHY_STYLES: { id: TypographyStyle; label: string; desc: string }[] = [
  {
    id: 'editorial',
    label: 'Editorial Cinético',
    desc: 'Caixa alta forte + palavra focal em itálico serifado gigante',
  },
  {
    id: 'editorial-pulse',
    label: 'Editorial Pulsante',
    desc: 'Igual ao Sans + Serifa, com pulso luminoso na palavra em destaque',
  },
  {
    id: 'editorial-pulse-free',
    label: 'Editorial Pulsante Livre',
    desc: 'Pulso luminoso movendo as letras pelo centro, cantos, laterais e quadrantes da tela',
  },
  {
    id: 'minimal',
    label: 'Minimalista Moderno',
    desc: 'Sans-serif limpa centralizada com contraste sutil de peso',
  },
  {
    id: 'cinema',
    label: 'Cinematográfico',
    desc: 'Composição serifada dramática ideal para adoração e Ceia',
  },
  {
    id: 'bold',
    label: 'Impacto LED',
    desc: 'Caixa alta extra-bold de máxima leitura à distância',
  },
  {
    id: 'script',
    label: 'Manuscrito Adoração',
    desc: 'Palavra focal em caligrafia fluida ampla com texto de apoio limpo',
  },
  {
    id: 'outline',
    label: 'Contorno Moderno',
    desc: 'Estilo conferência misturando texto vazado (outline) e destaque sólido',
  },
  {
    id: 'classic',
    label: 'Clássico Solene',
    desc: 'Versalete elegante com espaçamento amplo e filetes finos',
  },
  {
    id: 'highlight',
    label: 'Faixa Luminosa',
    desc: 'Faixa translúcida na cor do tema por trás do destaque para leitura máxima',
  },
];

const VERTICAL_POSITIONS: { id: LyricVerticalPosition; label: string }[] = [
  { id: 'top', label: 'Topo' },
  { id: 'center', label: 'Centro' },
  { id: 'bottom', label: 'Inferior' },
];

const ThemesPresetCard = memo(function ThemesPresetCard({
  preset,
  active,
  isBiblePreset,
  isFav,
  onHover,
  onSelect,
  onToggleFavorite,
}: {
  preset: ThemePreset;
  active: boolean;
  isBiblePreset: boolean;
  isFav: boolean;
  onHover: (presetId: string | null) => void;
  onSelect: (presetId: string) => void;
  onToggleFavorite: (presetId: string) => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onMouseEnter={() => onHover(preset.id)}
      onMouseLeave={() => onHover(null)}
      onClick={() => onSelect(preset.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(preset.id);
        }
      }}
      className={`group cursor-pointer overflow-hidden rounded-lg border text-left transition-all ${
        active
          ? 'border-blue-500 ring-1 ring-blue-500/45'
          : 'border-studio-border hover:border-studio-muted/50'
      }`}
    >
      <div
        className="relative flex h-24 items-center justify-center overflow-hidden p-3"
        style={{
          background: `radial-gradient(circle at 32% 35%, ${preset.glowColor}88 0%, ${preset.midColor}cc 48%, ${preset.baseColor} 100%)`,
        }}
      >
        <ThemePresetArtwork preset={preset} idSuffix="themes" />
        {isBiblePreset ? (
          <div className="relative z-10 px-1 text-center leading-snug">
            <div className="font-editorial-serif text-xs font-medium text-white/95 drop-shadow">
              “Lâmpada para os meus pés é a tua palavra.”
            </div>
            <div className="mt-0.5 font-display-sans text-[9px] font-bold uppercase tracking-[0.16em] text-amber-200/85">
              SL 119:105
            </div>
          </div>
        ) : (
          <div className="relative z-10 text-center leading-tight">
            <div className="font-display-sans text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/90">
              ELE ENTROU
            </div>
            <div className="font-editorial-serif text-xl italic font-bold text-white drop-shadow">
              em casa
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(preset.id);
          }}
          title={isFav ? 'Remover dos favoritos' : 'Favoritar este fundo'}
          aria-label={isFav ? 'Remover dos favoritos' : 'Favoritar este fundo'}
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
          <div className="absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-white">
            <Check className="h-3 w-3" />
          </div>
        )}
      </div>
      <div className="bg-studio-panel px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-semibold text-studio-text">
            {preset.name}
          </span>
          <span className="shrink-0 text-[10px] font-medium text-studio-muted">
            {EFFECT_SHORT_NAME[preset.effect]}
          </span>
        </div>
        <div className="mt-0.5 line-clamp-1 text-[11px] text-studio-muted">
          {preset.description}
        </div>
      </div>
    </div>
  );
});

const ThemesCustomMediaCard = memo(function ThemesCustomMediaCard({
  item,
  active,
  isFav,
  onHover,
  onSelect,
  onToggleFavorite,
  onDelete,
}: {
  item: CustomMediaBg;
  active: boolean;
  isFav: boolean;
  onHover: (mediaId: string | null) => void;
  onSelect: (mediaId: string) => void;
  onToggleFavorite: (mediaId: string) => void;
  onDelete: (mediaId: string) => void;
}) {
  return (
    <div
      onMouseEnter={() => onHover(item.id)}
      onMouseLeave={() => onHover(null)}
      onClick={() => onSelect(item.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item.id);
        }
      }}
      className={`group cursor-pointer overflow-hidden rounded-lg border transition-all ${
        active
          ? 'border-blue-500 ring-1 ring-blue-500/45'
          : 'border-studio-border bg-studio-panel hover:border-studio-muted/50'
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
          title={isFav ? 'Remover dos favoritos' : 'Favoritar este fundo'}
          aria-label={isFav ? 'Remover dos favoritos' : 'Favoritar este fundo'}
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
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(item.id);
          }}
          title="Remover mídia"
          className="absolute bottom-2 right-2 z-10 flex h-7 w-7 items-center justify-center rounded-md bg-black/70 text-white/80 opacity-0 backdrop-blur-sm transition-opacity hover:bg-rose-600 hover:text-white group-hover:opacity-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex items-center justify-between gap-2 bg-studio-panel px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          {item.kind === 'video' ? (
            <Film className="h-3.5 w-3.5 shrink-0 text-blue-400" />
          ) : (
            <ImageIcon className="h-3.5 w-3.5 shrink-0 text-sky-400" />
          )}
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-studio-text">{item.name}</div>
            <div className="text-[10px] text-studio-muted">
              {item.kind === 'video' ? 'Vídeo em loop' : 'Imagem de fundo'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export function ThemesWorkspace({
  settings,
  customMedia,
  onUpdateSettings,
  onUploadMedia,
  onDeleteMedia,
  onUploadChurchLogo,
  onRemoveChurchLogo,
}: ThemesWorkspaceProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);
  const [editTarget, setEditTarget] = useState<'worship' | 'bible'>('worship');
  const [effectFilter, setEffectFilter] = useState<BackgroundFilterKey | 'favorites'>('all');
  const [themeTopic, setThemeTopic] = useState<ThemeTopicFilterKey>('all');
  const [themeQuery, setThemeQuery] = useState('');
  const [presetVisibleCount, setPresetVisibleCount] = useState(24);
  const [assetQuery, setAssetQuery] = useState('');
  const [assetCat, setAssetCat] = useState<'all' | StudioAssetCategory>('all');
  const [assetRatio, setAssetRatio] = useState<'all' | StudioAssetRatio>('all');
  const [onlyFavoriteBuiltInAssets, setOnlyFavoriteBuiltInAssets] = useState(false);
  const [assetVisibleCount, setAssetVisibleCount] = useState(24);
  const [onlyFavoriteTypography, setOnlyFavoriteTypography] = useState(false);
  const [onlyFavoriteCustomBg, setOnlyFavoriteCustomBg] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

  const [hoveredPresetId, setHoveredPresetId] = useState<string | null>(null);
  const [hoveredMediaId, setHoveredMediaId] = useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const {
    favorites,
    toggleThemeFavorite,
    toggleCustomMediaBgFavorite,
    toggleTypographyFavorite,
  } = useFavorites();

  const favoriteThemeSet = useMemo(() => new Set(favorites.themes), [favorites.themes]);
  const favoriteCustomBgSet = useMemo(
    () => new Set(favorites.customMediaBg),
    [favorites.customMediaBg]
  );
  const favoriteTypographySet = useMemo(
    () => new Set(favorites.typography),
    [favorites.typography]
  );

  const churchLogoResolved = useCustomMediaUrl(settings.churchLogoId);

  const activeTargetThemeId =
    editTarget === 'bible'
      ? settings.bibleThemeId || DEFAULT_BIBLE_THEME_ID
      : settings.themeId;
  const activeTargetMediaId =
    editTarget === 'bible' ? (settings.bibleCustomMediaId ?? null) : settings.customMediaId;

  const applyTargetTheme = useCallback(
    (presetId: string) => {
      if (editTarget === 'bible') {
        onUpdateSettings({ bibleThemeId: presetId, bibleCustomMediaId: null });
      } else {
        onUpdateSettings({ themeId: presetId, customMediaId: null });
      }
    },
    [editTarget, onUpdateSettings]
  );

  const applyTargetMedia = useCallback(
    (mediaId: string) => {
      if (editTarget === 'bible') {
        onUpdateSettings({
          bibleCustomMediaId: activeTargetMediaId === mediaId ? null : mediaId,
        });
      } else {
        onUpdateSettings({ customMediaId: mediaId });
      }
    },
    [editTarget, activeTargetMediaId, onUpdateSettings]
  );

  const handleHoverPreset = useCallback((presetId: string | null) => {
    if (presetId !== null) setHoveredMediaId(null);
    setHoveredPresetId(presetId);
  }, []);

  const handleHoverMedia = useCallback((mediaId: string | null) => {
    if (mediaId !== null) setHoveredPresetId(null);
    setHoveredMediaId(mediaId);
  }, []);

  const handleDeleteMediaItem = useCallback(
    (mediaId: string) => {
      void onDeleteMedia(mediaId);
    },
    [onDeleteMedia]
  );

  const previewMediaId = hoveredMediaId ?? (hoveredPresetId ? null : activeTargetMediaId);
  const previewMediaResolved = useCustomMediaUrl(previewMediaId);
  const previewTheme = useMemo(
    () => getThemeById(hoveredPresetId ?? activeTargetThemeId),
    [hoveredPresetId, activeTargetThemeId]
  );
  const previewLabel = useMemo(() => {
    if (previewMediaId) {
      const media = customMedia.find((m) => m.id === previewMediaId);
      if (media) return `${media.kind === 'video' ? 'Vídeo' : 'Imagem'} · ${media.name}`;
      const builtIn = getStudioAssetById(previewMediaId);
      if (builtIn) return `Biblioteca · ${builtIn.name}`;
    }
    return `${previewTheme.name} · ${EFFECT_SHORT_NAME[previewTheme.effect]}`;
  }, [previewMediaId, customMedia, previewTheme]);

  const favoritePresetCount = useMemo(
    () => THEME_PRESETS.filter((p) => favoriteThemeSet.has(p.id)).length,
    [favoriteThemeSet]
  );

  const visiblePresets = useMemo(() => {
    return THEME_PRESETS.filter((preset) => {
      if (effectFilter === 'favorites' && !favoriteThemeSet.has(preset.id)) return false;
      return matchesThemeFilterAndSearch(preset, {
        filter: effectFilter === 'favorites' ? 'all' : effectFilter,
        topic: themeTopic,
        query: themeQuery,
      });
    });
  }, [effectFilter, favoriteThemeSet, themeQuery, themeTopic]);

  const previewBuiltInAsset = useMemo(
    () => (previewMediaId ? getStudioAssetById(previewMediaId) : undefined),
    [previewMediaId]
  );

  const filteredBuiltInAssets = useMemo(() => {
    const q = assetQuery
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return STUDIO_BACKGROUND_ASSETS.filter((asset) => {
      if (assetCat !== 'all' && asset.category !== assetCat) return false;
      if (assetRatio !== 'all' && asset.ratio !== assetRatio) return false;
      if (onlyFavoriteBuiltInAssets && !favoriteCustomBgSet.has(asset.mediaId)) return false;
      if (q) {
        const hay = `${asset.name} ${asset.tags.join(' ')} ${STUDIO_ASSET_CATEGORY_LABELS[asset.category]} ${asset.ratio}`
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assetCat, assetQuery, assetRatio, favoriteCustomBgSet, onlyFavoriteBuiltInAssets]);

  const visibleTypography = useMemo(() => {
    if (!onlyFavoriteTypography) return TYPOGRAPHY_STYLES;
    return TYPOGRAPHY_STYLES.filter((st) => favoriteTypographySet.has(st.id));
  }, [onlyFavoriteTypography, favoriteTypographySet]);

  const favoriteCustomBgCount = useMemo(
    () => customMedia.filter((m) => favoriteCustomBgSet.has(m.id)).length,
    [customMedia, favoriteCustomBgSet]
  );

  const visibleCustomMedia = useMemo(() => {
    const list = onlyFavoriteCustomBg
      ? customMedia.filter((m) => favoriteCustomBgSet.has(m.id))
      : customMedia;
    return [...list].sort((a, b) => {
      const aFav = favoriteCustomBgSet.has(a.id) ? 1 : 0;
      const bFav = favoriteCustomBgSet.has(b.id) ? 1 : 0;
      return bFav - aFav;
    });
  }, [customMedia, onlyFavoriteCustomBg, favoriteCustomBgSet]);

  const handleFileChange = async (file: File) => {
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      setUploadError('Envie apenas arquivos de imagem (JPG, PNG, WebP) ou vídeo (MP4, WebM).');
      return;
    }
    setUploadError(null);
    setUploading(true);
    try {
      await onUploadMedia(file);
    } catch {
      if (mountedRef.current) {
        setUploadError('Não foi possível salvar a mídia localmente.');
      }
    } finally {
      if (mountedRef.current) setUploading(false);
    }
  };

  const handleLogoFileChange = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setLogoError('Envie uma imagem da logo (PNG transparente, SVG ou WebP).');
      return;
    }
    setLogoError(null);
    setUploadingLogo(true);
    try {
      await onUploadChurchLogo(file);
    } catch {
      if (mountedRef.current) {
        setLogoError('Não foi possível salvar a logo da igreja localmente.');
      }
    } finally {
      if (mountedRef.current) setUploadingLogo(false);
    }
  };

  return (
    <div className="h-full min-h-0 flex-1 overflow-y-auto bg-studio-bg p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Atmospheric & Generative Animated Presets */}
        <section className="rounded-xl border border-studio-border bg-studio-surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-studio-text">
                Vídeos &amp; Loops Animados em 60fps ({THEME_PRESETS.length})
              </h2>
              <p className="mt-0.5 text-xs text-studio-muted">
                {editTarget === 'bible'
                  ? 'Loops sóbrios e fotográficos aplicados automaticamente sempre que um versículo bíblico for projetado.'
                  : 'Coleção realista Church Motion Graphics e cenários ao vivo para músicas, louvor e tela de espera.'}
              </p>
            </div>

            {/* Target Switcher: Músicas & Culto vs Bíblia Sagrada */}
            <div
              className="flex shrink-0 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-1"
              role="group"
              aria-label="Escolher destino do fundo"
            >
              <button
                type="button"
                onClick={() => {
                  setEditTarget('worship');
                  if (effectFilter === 'bible') setEffectFilter('all');
                }}
                className={`flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                  editTarget === 'worship'
                    ? 'bg-blue-600 text-white'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                <Music className="h-3.5 w-3.5 shrink-0" />
                Músicas &amp; Culto
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditTarget('bible');
                  setEffectFilter('bible');
                }}
                className={`flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                  editTarget === 'bible'
                    ? 'bg-blue-600 text-white'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                Bíblia Sagrada
              </button>
            </div>
          </div>

          {/* Theme Search + Topic Row + Effect Filter Control */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-studio-subtle" />
              <input
                type="text"
                value={themeQuery}
                onChange={(e) => setThemeQuery(e.target.value)}
                placeholder="Buscar loop por tema (ex: violão, cachoeira, bíblia, ceia)..."
                className="h-8 w-full rounded-lg border border-studio-border bg-studio-bg pl-8 pr-8 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
              />
              {themeQuery && (
                <button
                  type="button"
                  onClick={() => setThemeQuery('')}
                  aria-label="Limpar busca de loops"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-studio-muted hover:text-studio-text"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-studio-bg p-1">
              {THEME_TOPIC_LABELS.map((topic) => {
                const active = themeTopic === topic.id;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => setThemeTopic(topic.id)}
                    className={`h-7 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-blue-600/15 border border-blue-500/60 text-blue-600 dark:text-blue-300'
                        : 'text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    {topic.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Effect Filter Control */}
          <div
            className="mt-2 flex flex-wrap items-center gap-1 rounded-lg bg-studio-bg p-1"
            role="group"
            aria-label="Filtrar fundos por estilo de animação"
          >
            <button
              type="button"
              onClick={() => setEffectFilter('favorites')}
              className={`flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                effectFilter === 'favorites'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-amber-700 dark:text-amber-300/90 hover:bg-studio-elevated hover:text-amber-900 dark:text-amber-200'
              }`}
            >
              <Star
                className={`h-3 w-3 ${
                  effectFilter === 'favorites'
                    ? 'fill-slate-950 text-slate-950'
                    : favoritePresetCount > 0
                      ? 'fill-amber-400 text-amber-400'
                      : ''
                }`}
              />
              Favoritos{favoritePresetCount > 0 ? ` (${favoritePresetCount})` : ''}
            </button>
            {BACKGROUND_EFFECT_LABELS.map((item) => {
              const active = effectFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setEffectFilter(item.id)}
                  className={`h-7 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Real-Time Animated Background Preview Stage */}
          <div className="mt-4 flex flex-col gap-4 rounded-xl border border-studio-border bg-studio-bg p-4 md:flex-row md:items-center">
            <div className="relative aspect-video w-full max-w-[360px] shrink-0 overflow-hidden rounded-lg border border-studio-border bg-black shadow-lg">
              <AtmosphericCanvas
                theme={previewTheme}
                motionSpeed={settings.motionSpeed}
                smokeIntensity={settings.smokeIntensity ?? 0.55}
                smokeSpeed={settings.smokeSpeed ?? 0.85}
                scrimOpacity={settings.scrimOpacity}
                customMediaUrl={previewMediaResolved.url}
                customMediaKind={previewMediaResolved.kind}
                customMediaFilter={previewBuiltInAsset?.photoFilter}
                customMediaPosition={previewBuiltInAsset?.objectPosition}
                isPreview
              />
              {editTarget === 'bible' ? (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                  <span className="font-editorial-serif text-sm font-medium leading-snug text-white drop-shadow">
                    “Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito...”
                  </span>
                  <span className="mt-1.5 font-display-sans text-[10px] font-bold uppercase tracking-[0.2em] text-amber-200/90 drop-shadow">
                    JOÃO 3:16 · NVI
                  </span>
                </div>
              ) : (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                  <span className="font-display-sans text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/90 drop-shadow">
                    ELE ESTÁ NA
                  </span>
                  <span className="font-editorial-serif text-3xl italic font-bold text-white drop-shadow">
                    mesa
                  </span>
                </div>
              )}
              <span className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white/90 backdrop-blur-sm">
                {hoveredPresetId || hoveredMediaId
                  ? 'Pré-visualizando'
                  : editTarget === 'bible'
                    ? 'Fundo ativo (Bíblia)'
                    : 'Fundo ativo (Culto)'}{' '}
                · {previewLabel}
              </span>
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-sm font-semibold text-studio-text">{previewLabel}</div>
              <p className="text-xs leading-relaxed text-studio-muted">
                {previewMediaId
                  ? 'Pré-visualização ao vivo da sua mídia local com escurecimento (scrim) aplicado para leitura confortável das letras.'
                  : previewTheme.description}
              </p>
              <p className="text-[11px] text-studio-subtle">
                Passe o mouse sobre qualquer fundo abaixo ou mídia enviada para pré-visualizar em movimento antes de aplicar no telão.
              </p>
            </div>
          </div>

          {visiblePresets.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-studio-border bg-studio-bg px-5 py-8 text-center">
              <Star className="mx-auto h-6 w-6 text-amber-400/70" />
              <p className="mt-2 text-xs font-semibold text-studio-text">
                {effectFilter === 'favorites'
                  ? 'Nenhum fundo animado favoritado ainda'
                  : 'Nenhum fundo encontrado para esse filtro'}
              </p>
              <p className="mt-1 text-[11px] text-studio-muted">
                {effectFilter === 'favorites'
                  ? 'Clique na estrela (★) no canto de qualquer fundo para encontrá-lo rapidamente durante o culto.'
                  : 'Limpe a busca ou troque o filtro de tema para visualizar todos os loops.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setEffectFilter('all');
                  setThemeTopic('all');
                  setThemeQuery('');
                }}
                className="mt-3 rounded-lg border border-studio-border bg-studio-elevated px-3 py-1.5 text-xs font-medium text-studio-text hover:bg-studio-hover"
              >
                Ver todos os fundos
              </button>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {visiblePresets.slice(0, presetVisibleCount).map((preset) => (
                <ThemesPresetCard
                  key={preset.id}
                  preset={preset}
                  active={activeTargetThemeId === preset.id && !activeTargetMediaId}
                  isBiblePreset={editTarget === 'bible' || preset.collection === 'bible'}
                  isFav={favoriteThemeSet.has(preset.id)}
                  onHover={handleHoverPreset}
                  onSelect={applyTargetTheme}
                  onToggleFavorite={toggleThemeFavorite}
                />
              ))}
            </div>
          )}
          {visiblePresets.length > presetVisibleCount && (
            <button
              type="button"
              onClick={() => setPresetVisibleCount((c) => c + 24)}
              className="mt-4 flex h-9 w-full items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-xs font-medium text-studio-text tabular-nums hover:border-blue-500 hover:text-blue-500"
            >
              Carregar mais loops (+{Math.min(24, visiblePresets.length - presetVisibleCount)} de{' '}
              {visiblePresets.length - presetVisibleCount})
            </button>
          )}
        </section>

        {/* Built-in Offline HD Realistic Photo Library for Backgrounds */}
        <section className="rounded-xl border border-studio-border bg-studio-surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-studio-text">
                Biblioteca Pronta Offline ({STUDIO_BACKGROUND_ASSETS.length} Fotos Realistas HD)
              </h2>
              <p className="mt-0.5 text-xs text-studio-muted">
                Fotografias reais de culto, natureza, Bíblia, Santa Ceia e palco 100% offline. Passe o mouse para testar ao vivo acima ou clique para aplicar como fundo.
              </p>
            </div>
            <span className="rounded-md border border-studio-border bg-studio-bg px-2.5 py-1 text-[11px] font-semibold text-studio-text tabular-nums">
              100% Realistas
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-studio-subtle" />
              <input
                type="text"
                value={assetQuery}
                onChange={(e) => {
                  setAssetQuery(e.target.value);
                  setAssetVisibleCount(24);
                }}
                placeholder="Buscar por tema (ex: palco, bíblia, trigo, cachoeira)..."
                className="h-8 w-full rounded-lg border border-studio-border bg-studio-bg pl-8 pr-8 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
              />
              {assetQuery && (
                <button
                  type="button"
                  onClick={() => setAssetQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-studio-muted hover:text-studio-text"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setOnlyFavoriteBuiltInAssets((v) => !v)}
              className={`flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                onlyFavoriteBuiltInAssets
                  ? 'border-amber-500/60 bg-amber-500/20 text-amber-900 dark:text-amber-200'
                  : 'border-studio-border bg-studio-bg text-studio-body hover:text-studio-text'
              }`}
            >
              <Star
                className={`h-3.5 w-3.5 ${
                  onlyFavoriteBuiltInAssets ? 'fill-amber-400 text-amber-400' : 'text-studio-muted'
                }`}
              />
              Favoritos
            </button>
            <div className="flex items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-0.5">
              {(['all', '16:9', '4:5', '9:16', '1:1'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setAssetRatio(r);
                    setAssetVisibleCount(24);
                  }}
                  className={`h-7 rounded-md px-2 text-[11px] font-medium tabular-nums whitespace-nowrap ${
                    assetRatio === r
                      ? 'bg-studio-elevated text-studio-text'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {r === 'all' ? 'Todos' : r}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'adoracao', label: 'Culto & Palco' },
                { id: 'natureza', label: 'Natureza' },
                { id: 'biblia', label: 'Bíblia' },
                { id: 'sacro', label: 'Santa Ceia' },
                { id: 'eventos', label: 'Eventos' },
                { id: 'editorial', label: 'Editorial' },
                { id: 'texturas', label: 'Texturas' },
                { id: 'arquitetura', label: 'Arcos' },
                { id: 'avisos', label: 'Avisos' },
              ] as Array<{ id: 'all' | StudioAssetCategory; label: string }>
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setAssetCat(cat.id);
                  setAssetVisibleCount(24);
                }}
                className={`h-7 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  assetCat === cat.id
                    ? 'bg-blue-600 text-white'
                    : 'border border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {filteredBuiltInAssets.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-studio-border bg-studio-bg px-5 py-8 text-center text-xs text-studio-muted">
              Nenhuma imagem encontrada para esse filtro.
            </div>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {filteredBuiltInAssets.slice(0, assetVisibleCount).map((asset) => {
                  const active = activeTargetMediaId === asset.mediaId;
                  const isFav = favoriteCustomBgSet.has(asset.mediaId);
                  return (
                    <div
                      key={asset.id}
                      role="button"
                      tabIndex={0}
                      onMouseEnter={() => handleHoverMedia(asset.mediaId)}
                      onMouseLeave={() => handleHoverMedia(null)}
                      onClick={() => applyTargetMedia(asset.mediaId)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          applyTargetMedia(asset.mediaId);
                        }
                      }}
                      className={`group relative cursor-pointer overflow-hidden rounded-lg border text-left transition-all ${
                        active
                          ? 'border-blue-500 ring-2 ring-blue-500/40'
                          : 'border-studio-border bg-studio-panel hover:border-studio-muted/50'
                      }`}
                    >
                      <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
                        <img
                          src={asset.url}
                          alt={asset.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          style={{
                            filter: asset.photoFilter,
                            objectPosition: asset.objectPosition,
                          }}
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15" />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCustomMediaBgFavorite(asset.mediaId);
                          }}
                          title={isFav ? 'Remover dos favoritos' : 'Favoritar fundo'}
                          className={`absolute left-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-md backdrop-blur-sm transition-all ${
                            isFav
                              ? 'bg-black/75 text-amber-400 opacity-100'
                              : 'bg-black/55 text-white/75 opacity-0 hover:text-amber-300 group-hover:opacity-100 focus:opacity-100'
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
                        </button>
                        {active && (
                          <span className="absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-white shadow">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                      <div className="px-2.5 py-2">
                        <div className="truncate text-xs font-semibold text-studio-text">
                          {asset.name}
                        </div>
                        <div className="mt-0.5 truncate text-[10px] text-studio-muted tabular-nums">
                          {asset.ratio} · {STUDIO_ASSET_CATEGORY_LABELS[asset.category]}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {filteredBuiltInAssets.length > assetVisibleCount && (
                <button
                  type="button"
                  onClick={() => setAssetVisibleCount((c) => c + 24)}
                  className="mt-4 flex h-9 w-full items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-xs font-medium text-studio-text tabular-nums hover:border-blue-500 hover:text-blue-500"
                >
                  Carregar mais (+{Math.min(24, filteredBuiltInAssets.length - assetVisibleCount)} de{' '}
                  {filteredBuiltInAssets.length - assetVisibleCount})
                </button>
              )}
            </>
          )}
        </section>

        {/* Typography Styles Gallery (10 Writing Styles) */}
        <section className="rounded-xl border border-studio-border bg-studio-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-studio-text">Formas de Escrita das Letras</h2>
              <p className="mt-0.5 text-xs text-studio-muted">
                Escolha o estilo global do projetor ou favorite os estilos preferidos da igreja.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOnlyFavoriteTypography((v) => !v)}
              className={`flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                onlyFavoriteTypography
                  ? 'border-amber-500/60 bg-amber-500/20 text-amber-900 dark:text-amber-200'
                  : 'border-studio-border bg-studio-bg text-studio-body hover:text-studio-text'
              }`}
            >
              <Star
                className={`h-3.5 w-3.5 ${
                  onlyFavoriteTypography || favorites.typography.length > 0
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-studio-muted'
                }`}
              />
              Só Favoritos{favorites.typography.length > 0 ? ` (${favorites.typography.length})` : ''}
            </button>
          </div>
          {visibleTypography.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-studio-border bg-studio-bg p-6 text-center text-xs text-studio-muted">
              Nenhum estilo de letra favoritado ainda. Clique na estrela (★) em qualquer estilo para salvar aqui.
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {visibleTypography.map((st) => {
                const active = (settings.typographyStyle || 'editorial') === st.id;
                const isFav = favoriteTypographySet.has(st.id);
                return (
                  <div
                    key={st.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onUpdateSettings({ typographyStyle: st.id })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onUpdateSettings({ typographyStyle: st.id });
                      }
                    }}
                    className={`group relative flex cursor-pointer flex-col justify-between rounded-lg border p-3.5 text-left transition-all ${
                      active
                        ? 'border-blue-500 bg-blue-500/14 text-white'
                        : 'border-studio-border bg-studio-panel text-studio-body hover:border-studio-muted/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleTypographyFavorite(st.id);
                      }}
                      title={isFav ? 'Remover estilo dos favoritos' : 'Favoritar estilo de escrita'}
                      aria-label={
                        isFav ? 'Remover estilo dos favoritos' : 'Favoritar estilo de escrita'
                      }
                      aria-pressed={isFav}
                      className={`absolute right-2.5 top-2.5 z-10 flex h-6 w-6 items-center justify-center rounded-md transition-all ${
                        isFav
                          ? 'bg-amber-500/15 text-amber-400 opacity-100'
                          : 'bg-black/40 text-white/60 opacity-0 hover:text-amber-300 group-hover:opacity-100 focus:opacity-100'
                      }`}
                    >
                      <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
                    </button>
                    <div className="flex h-16 items-center justify-center rounded-md bg-[#070A0F] px-2 text-center">
                      {st.id === 'editorial' && (
                        <div className="leading-tight">
                          <div className="text-[9px] font-extrabold uppercase tracking-wider text-white/85">
                            ELE ESTÁ NA
                          </div>
                          <div className="my-0.5 font-editorial-serif text-lg italic font-bold leading-none text-white">
                            mesa
                          </div>
                        </div>
                      )}
                      {st.id === 'editorial-pulse' && (
                        <div className="leading-tight">
                          <div className="text-[9px] font-extrabold uppercase tracking-wider text-white/85">
                            ELE ESTÁ NA
                          </div>
                          <div className="my-0.5 font-editorial-serif text-lg italic font-bold leading-none text-white">
                            <span className="anim-emphasis-pulse">mesa</span>
                          </div>
                        </div>
                      )}
                      {st.id === 'editorial-pulse-free' && (
                        <div className="relative h-full w-full">
                          <span className="absolute top-1.5 left-2 h-1 w-1 rounded-full bg-blue-400/50" />
                          <span className="absolute bottom-1.5 left-2.5 h-1 w-1 rounded-full bg-blue-400/40" />
                          <span className="absolute top-2 right-2.5 h-1 w-1 rounded-full bg-blue-400/40" />
                          <div className="absolute right-2.5 bottom-1.5 text-right leading-tight">
                            <div className="text-[8px] font-extrabold uppercase tracking-wider text-white/85">
                              ELE ESTÁ NA
                            </div>
                            <div className="font-editorial-serif text-base italic font-bold leading-none text-white">
                              <span className="anim-emphasis-pulse">mesa</span>
                            </div>
                          </div>
                        </div>
                      )}
                      {st.id === 'minimal' && (
                        <div className="text-xs text-white/80">
                          Ele está na <span className="font-extrabold text-white">mesa</span>
                        </div>
                      )}
                      {st.id === 'cinema' && (
                        <div className="font-editorial-serif text-sm font-semibold text-white/90">
                          Ele está na <span className="italic font-bold text-white">mesa</span>
                        </div>
                      )}
                      {st.id === 'bold' && (
                        <div className="text-xs font-extrabold uppercase tracking-wider text-white">
                          ELE ESTÁ NA MESA
                        </div>
                      )}
                      {st.id === 'script' && (
                        <div className="leading-tight">
                          <div className="text-[8px] font-semibold uppercase tracking-[0.18em] text-white/80">
                            ELE ESTÁ NA
                          </div>
                          <div className="font-worship-script text-2xl font-bold leading-none text-white">
                            mesa
                          </div>
                        </div>
                      )}
                      {st.id === 'outline' && (
                        <div className="text-xs font-extrabold uppercase tracking-wide">
                          <span className="text-outline-worship">ELE ESTÁ </span>
                          <span className="text-white">NA MESA</span>
                        </div>
                      )}
                      {st.id === 'classic' && (
                        <div className="flex flex-col items-center gap-1">
                          <span className="h-px w-8 bg-white/40" aria-hidden="true" />
                          <span className="font-classic-serif text-[11px] font-semibold uppercase tracking-[0.12em] text-white">
                            ELE ESTÁ NA MESA
                          </span>
                          <span className="h-px w-8 bg-white/40" aria-hidden="true" />
                        </div>
                      )}
                      {st.id === 'highlight' && (
                        <div className="text-xs font-extrabold text-white/90">
                          Ele está na{' '}
                          <span className="rounded bg-blue-600/85 px-1.5 py-0.5 text-white">
                            mesa
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="mt-3">
                      <div className="text-xs font-semibold text-studio-text">{st.label}</div>
                      <div className="mt-0.5 text-[11px] leading-snug text-studio-muted">{st.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Custom Local Media Upload (IndexedDB) */}
        <section className="rounded-xl border border-studio-border bg-studio-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-studio-text">Vídeos e Imagens da Igreja</h2>
              <p className="mt-0.5 text-xs text-studio-muted">
                Envie loops de vídeo (.mp4, .webm) ou imagens (.jpg, .png). Ficam salvos localmente no navegador.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {customMedia.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOnlyFavoriteCustomBg((v) => !v)}
                  className={`flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors ${
                    onlyFavoriteCustomBg
                      ? 'border-amber-500/60 bg-amber-500/20 text-amber-900 dark:text-amber-200'
                      : 'border-studio-border bg-studio-bg text-studio-body hover:text-studio-text'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      onlyFavoriteCustomBg || favoriteCustomBgCount > 0
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-studio-muted'
                    }`}
                  />
                  Favoritos{favoriteCustomBgCount > 0 ? ` (${favoriteCustomBgCount})` : ''}
                </button>
              )}
              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="flex h-9 items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
              >
                <Upload className="h-3.5 w-3.5" />
                {uploading ? 'Salvando...' : 'Enviar Fundo Local'}
              </button>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept="image/*,video/mp4,video/webm"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void handleFileChange(file);
                  e.target.value = '';
                }
              }}
            />
          </div>

          {uploadError && <p className="mt-3 text-xs text-rose-400">{uploadError}</p>}

          {customMedia.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-studio-border bg-studio-bg p-6 text-center text-xs text-studio-subtle">
              Nenhum vídeo ou imagem enviado ainda. Clique em “Enviar Fundo Local” para usar seus próprios motion backgrounds.
            </div>
          ) : visibleCustomMedia.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-studio-border bg-studio-bg p-6 text-center text-xs text-studio-muted">
              Nenhum fundo local favoritado ainda. Clique na estrela (★) sobre uma imagem ou vídeo enviado.
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {visibleCustomMedia.map((item) => (
                <ThemesCustomMediaCard
                  key={item.id}
                  item={item}
                  active={activeTargetMediaId === item.id}
                  isFav={favoriteCustomBgSet.has(item.id)}
                  onHover={handleHoverMedia}
                  onSelect={applyTargetMedia}
                  onToggleFavorite={toggleCustomMediaBgFavorite}
                  onDelete={handleDeleteMediaItem}
                />
              ))}
            </div>
          )}
        </section>

        {/* Fine Controls: Position, Shadow, Motion, Scrim, Transition & Church Logo */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-studio-border bg-studio-surface p-5 lg:col-span-6">
            <h3 className="text-sm font-semibold text-studio-text">Ajustes da Projeção</h3>

            {/* Vertical Lyric Position */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-studio-body">Posição Vertical das Letras</span>
                <span className="text-[11px] text-studio-muted">Louvor e Bíblia</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-studio-bg p-1">
                {VERTICAL_POSITIONS.map((pos) => {
                  const active = (settings.verticalPosition || 'center') === pos.id;
                  return (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => onUpdateSettings({ verticalPosition: pos.id })}
                      className={`h-8 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'text-studio-muted hover:bg-studio-elevated hover:text-studio-text'
                      }`}
                    >
                      {pos.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Text Shadow Strength */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-studio-body">Intensidade da Sombra das Letras</span>
                <span className="font-mono text-studio-muted tabular-nums">
                  {Math.round((settings.textShadowStrength ?? 0.6) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1.0}
                step={0.05}
                value={settings.textShadowStrength ?? 0.6}
                onChange={(e) => onUpdateSettings({ textShadowStrength: Number(e.target.value) })}
                className="w-full accent-blue-500"
              />
              <div className="mt-1 flex justify-between text-[10px] text-studio-subtle">
                <span>Suave</span>
                <span>Equilibrada</span>
                <span>Forte</span>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-studio-body">Escala da Tipografia</span>
                <span className="font-mono text-studio-muted tabular-nums">
                  {Math.round(settings.fontScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.8}
                max={1.3}
                step={0.05}
                value={settings.fontScale}
                onChange={(e) => onUpdateSettings({ fontScale: Number(e.target.value) })}
                className="w-full accent-blue-500"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-studio-body">Velocidade da Animação de Fundo</span>
                <span className="font-mono text-studio-muted tabular-nums">
                  {settings.motionSpeed.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.25}
                max={2.0}
                step={0.05}
                value={settings.motionSpeed}
                onChange={(e) => onUpdateSettings({ motionSpeed: Number(e.target.value) })}
                className="w-full accent-blue-500"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-studio-body">Intensidade da Fumaça</span>
                <span className="font-mono text-studio-muted tabular-nums">
                  {Math.round((settings.smokeIntensity ?? 0.55) * 100) === 0
                    ? '0% · Desligada'
                    : `${Math.round((settings.smokeIntensity ?? 0.55) * 100)}%`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.smokeIntensity ?? 0.55}
                onChange={(e) => onUpdateSettings({ smokeIntensity: Number(e.target.value) })}
                className="w-full accent-blue-500"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-studio-body">Velocidade da Fumaça</span>
                <span className="font-mono text-studio-muted tabular-nums">
                  {(settings.smokeSpeed ?? 0.85).toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={2.0}
                step={0.05}
                value={settings.smokeSpeed ?? 0.85}
                onChange={(e) => onUpdateSettings({ smokeSpeed: Number(e.target.value) })}
                className="w-full accent-blue-500"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-studio-body">Escurecimento de Contraste (Scrim)</span>
                <span className="font-mono text-studio-muted tabular-nums">
                  {Math.round(settings.scrimOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.85}
                step={0.05}
                value={settings.scrimOpacity}
                onChange={(e) => onUpdateSettings({ scrimOpacity: Number(e.target.value) })}
                className="w-full accent-blue-500"
              />
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-studio-border bg-studio-surface p-5 lg:col-span-6">
            <h3 className="text-sm font-semibold text-studio-text">Transição e Tela de Espera</h3>

            <div className="grid grid-cols-2 gap-2">
              {TRANSITIONS.map((tr) => {
                const active = settings.transition === tr.id;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => onUpdateSettings({ transition: tr.id })}
                    className={`rounded-lg border p-2.5 text-left transition-colors ${
                      active
                        ? 'border-blue-500 bg-blue-500/14 text-white'
                        : 'border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated'
                    }`}
                  >
                    <div className="text-xs font-semibold">{tr.label}</div>
                    <div className="mt-0.5 text-[11px] text-studio-muted">{tr.desc}</div>
                  </button>
                );
              })}
            </div>

            {/* Church Logo Image Uploader for Standby & Optional Watermark */}
            <div className="rounded-lg border border-studio-border bg-studio-bg p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-studio-border bg-studio-panel p-1.5">
                    {churchLogoResolved.url ? (
                      <img
                        src={churchLogoResolved.url}
                        alt="Logo da igreja"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <ImageIcon className="h-5 w-5 text-studio-subtle" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-studio-text">Logo da Igreja (Imagem)</div>
                    <div className="mt-0.5 text-[11px] text-studio-muted">
                      PNG transparente, SVG ou WebP para a Tela de Espera.
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={uploadingLogo}
                    onClick={() => logoInputRef.current?.click()}
                    className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingLogo ? 'Salvando...' : settings.churchLogoId ? 'Trocar' : 'Enviar Logo'}
                  </button>
                  {settings.churchLogoId && (
                    <button
                      type="button"
                      onClick={() => void onRemoveChurchLogo()}
                      title="Remover imagem da logo"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-surface text-studio-muted hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/svg+xml,image/webp,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      void handleLogoFileChange(file);
                      e.target.value = '';
                    }
                  }}
                />
              </div>

              {logoError && <p className="mt-2 text-xs text-rose-400">{logoError}</p>}

              {settings.churchLogoId && (
                <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-studio-border-subtle pt-2.5 text-xs text-studio-body">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={settings.showChurchNameWithLogo ?? true}
                      onChange={(e) =>
                        onUpdateSettings({ showChurchNameWithLogo: e.target.checked })
                      }
                      className="h-3.5 w-3.5 rounded accent-blue-500"
                    />
                    Mostrar nome abaixo da logo
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={settings.logoWatermark ?? false}
                      onChange={(e) => onUpdateSettings({ logoWatermark: e.target.checked })}
                      className="h-3.5 w-3.5 rounded accent-blue-500"
                    />
                    Marca d&apos;água discreta no canto
                  </label>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="mb-1 block text-xs text-studio-muted">Nome na Tela de Espera</label>
                <input
                  type="text"
                  value={settings.churchName}
                  onChange={(e) => onUpdateSettings({ churchName: e.target.value })}
                  className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-studio-muted">Saudação superior</label>
                <input
                  type="text"
                  value={settings.churchSubtitle}
                  onChange={(e) => onUpdateSettings({ churchSubtitle: e.target.value })}
                  className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
