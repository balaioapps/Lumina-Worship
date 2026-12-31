import { useMemo, useState } from 'react';
import { sanitizeInlineSvgMarkup } from '../../lib/htmlUtils';
import {
  Check,
  CheckCircle2,
  Clock,
  CloudDownload,
  Film,
  Image as ImageIcon,
  Instagram,
  Layers,
  LayoutTemplate,
  ListMusic,
  Plus,
  QrCode,
  Repeat,
  Search,
  Shapes,
  Sparkles,
  Star,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { UserFontsManager } from './UserFontsManager';
import {
  STUDIO_ASSET_CATEGORY_LABELS,
  STUDIO_BACKGROUND_ASSETS,
  type StudioAssetCategory,
  type StudioAssetRatio,
  type StudioBackgroundAsset,
} from '../../data/studioAssetPack';
import {
  STUDIO_BG_CATEGORY_LABELS,
  STUDIO_COLOR_PALETTES_PRO,
  STUDIO_FRONT_EFFECTS,
  STUDIO_GRADIENT_PRESETS,
  STUDIO_OVERLAY_EFFECTS,
  STUDIO_PATTERNS,
  STUDIO_TEXTURES,
  buildPatternDataUri,
  type StudioBgCategory,
  type StudioGradientPreset,
} from '../../data/studioBackgrounds';
import {
  STUDIO_FONTS,
  STUDIO_FONT_CATEGORY_LABELS,
  STUDIO_FONT_PAIRINGS,
  STUDIO_TEXT_STYLE_CATEGORY_LABELS,
  STUDIO_TEXT_STYLE_PRESETS,
  resolveStudioFontCss,
  type StudioFontCategory,
  type StudioFontPairing,
  type StudioTextStyleCategory,
  type StudioTextStylePreset,
} from '../../data/studioFonts';
import {
  STUDIO_GRAPHICS,
  type StudioGraphicCategory,
} from '../../data/studioGraphics';
import {
  STUDIO_TEXT_COMBOS,
  STUDIO_TEXT_COMBO_CATEGORY_LABELS,
  type StudioTextCombo,
  type StudioTextComboCategory,
} from '../../data/studioTextCombos';
import {
  STUDIO_EXTRA_TEMPLATES,
  STUDIO_PRINCIPAL_TEMPLATES,
  STUDIO_TEMPLATES,
} from '../../data/studioTemplates';
import {
  THEME_PRESETS,
  THEME_TOPIC_LABELS,
  getThemeTopic,
  matchesThemeFilterAndSearch,
  type ThemeTopicFilterKey,
} from '../../data/themes';
import { useLongPressAction } from '../../hooks/useLongPressAction';
import { useExtraTemplatesOfflineStatus } from '../../hooks/useOfflineTemplatesStatus';
import { useTemplateRemovalSelection } from '../../hooks/useTemplateRemovalSelection';
import { useStudioFavorites } from '../../lib/studioFavorites';
import { getStudioFormatMeta } from '../../lib/studioFormats';
import type { StudioUserTemplate } from '../../lib/studioLibrary';
import { ExtraTemplatesOfflineRow, OfflineTemplatesStatusRow } from './OfflineTemplatesStatusRow';
import { StudioArtCanvas } from './StudioArtCanvas';
import { StudioTemplateThumbnail } from './StudioTemplateThumbnail';
import { TemplateRemovalBar } from './TemplateRemovalBar';
import {
  STUDIO_CATEGORY_LABELS,
  STUDIO_FX_VARIANT_META,
  type StudioArt,
  type StudioArtCategory,
  type StudioBackground,
  type StudioColorPalette,
  type StudioFontFamily,
  type StudioFormat,
  type StudioFxLayerVariant,
  type StudioLayer,
  type StudioLayerKind,
  type StudioShapeVariant,
} from '../../types/studio';

export type StudioGalleryTab = 'templates' | 'backgrounds' | 'text' | 'elements';

interface StudioGalleryPanelProps {
  tab: StudioGalleryTab;
  format: StudioFormat;
  activeArt: StudioArt | null;
  selectedLayer: StudioLayer | null;
  availableImages: Array<{ id: string; name: string; kind: 'image' | 'video' }>;
  onCreateFromTemplate: (templateId: string) => void;
  onUpdateBackground: (patch: Partial<StudioBackground>) => void;
  onApplyPalette: (palette: StudioColorPalette) => void;
  onApplyTextStyle: (preset: StudioTextStylePreset) => void;
  onApplyFont: (fontId: StudioFontFamily) => void;
  onApplyFontPairing: (pairing: StudioFontPairing) => void;
  onAddTextCombo?: (combo: StudioTextCombo) => void;
  onAddBlock: (kind: StudioLayerKind) => void;
  onAddGraphic: (graphicId: string) => void;
  onAddShapeVariant?: (variant: StudioShapeVariant, label: string) => void;
  onAddEffect?: (variant: StudioFxLayerVariant) => void;
  onAddAssetLayer?: (asset: StudioBackgroundAsset) => void;
  onUploadMedia?: (files: FileList) => Promise<void>;
  userTemplates?: StudioUserTemplate[];
  onCreateFromUserTemplate?: (template: StudioUserTemplate) => void;
  onDeleteUserTemplate?: (templateId: string) => void;
}

const LIVE_BLOCKS: Array<{ kind: StudioLayerKind; label: string; icon: typeof Type }> = [
  { kind: 'text', label: 'Texto', icon: Type },
  { kind: 'badge', label: 'Selo', icon: Sparkles },
  { kind: 'shape', label: 'Forma / Card', icon: Shapes },
  { kind: 'image', label: 'Imagem', icon: ImageIcon },
  { kind: 'video', label: 'Vídeo', icon: Film },
  { kind: 'pix-qr', label: 'PIX QR', icon: QrCode },
  { kind: 'instagram-qr', label: 'Instagram QR', icon: Instagram },
  { kind: 'countdown', label: 'Contagem', icon: Clock },
  { kind: 'agenda', label: 'Agenda', icon: ListMusic },
  { kind: 'logo', label: 'Logo Igreja', icon: LayoutTemplate },
  { kind: 'ticker', label: 'Letreiro', icon: Repeat },
];

type BgSubTab = 'images' | 'gradients' | 'themes' | 'patterns' | 'atmosphere' | 'palettes' | 'media';
type TextSubTab = 'combos' | 'styles' | 'fonts' | 'pairings';
type ElemSubTab = 'live' | 'shapes' | 'fx' | 'all' | StudioGraphicCategory;

function buildGradientPreviewCss(preset: StudioGradientPreset): string {
  if (preset.kind === 'mesh' && preset.meshColors) {
    const [m1, m2, m3, m4] = preset.meshColors;
    return [
      `radial-gradient(at 15% 20%, ${m2} 0%, transparent 58%)`,
      `radial-gradient(at 85% 18%, ${m3} 0%, transparent 56%)`,
      `radial-gradient(at 82% 85%, ${m4} 0%, transparent 58%)`,
      `radial-gradient(at 18% 82%, ${m1} 0%, transparent 60%)`,
      `linear-gradient(135deg, ${m1}, ${m4})`,
    ].join(', ');
  }
  const stops = preset.colors.filter(Boolean).join(', ');
  if (preset.style === 'radial') {
    return `radial-gradient(circle at 50% 42%, ${stops})`;
  }
  if (preset.style === 'conic') {
    return `conic-gradient(from ${preset.angle}deg at 50% 50%, ${stops}, ${preset.colors[0]})`;
  }
  return `linear-gradient(${preset.angle}deg, ${stops})`;
}

function norm(v: string): string {
  return v
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function SearchAndFavBar({
  query,
  onQueryChange,
  onlyFavs,
  onToggleFavs,
  favCount,
  placeholder,
  showFavToggle = true,
}: {
  query: string;
  onQueryChange: (v: string) => void;
  onlyFavs: boolean;
  onToggleFavs: () => void;
  favCount: number;
  placeholder: string;
  showFavToggle?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-studio-muted" />
        <input
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-md border border-studio-border bg-studio-surface py-1.5 pl-7 pr-6 text-xs text-studio-text placeholder:text-studio-muted outline-none focus:border-blue-500"
        />
        {query && (
          <button
            type="button"
            onClick={() => onQueryChange('')}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-studio-muted hover:text-studio-text"
            title="Limpar busca"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
      {showFavToggle && (
        <button
          type="button"
          onClick={onToggleFavs}
          title={onlyFavs ? 'Mostrar todos' : 'Mostrar somente favoritos'}
          className={`flex shrink-0 items-center gap-1 rounded-md border px-2 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
            onlyFavs
              ? 'border-amber-500/70 bg-amber-500/15 text-amber-500'
              : 'border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
          }`}
        >
          <Star className={`h-3 w-3 ${onlyFavs ? 'fill-current' : ''}`} />
          <span className="tabular-nums">{favCount}</span>
        </button>
      )}
    </div>
  );
}

export function StudioGalleryPanel({
  tab,
  format,
  activeArt,
  selectedLayer,
  availableImages,
  onCreateFromTemplate,
  onUpdateBackground,
  onApplyPalette,
  onApplyTextStyle,
  onApplyFont,
  onApplyFontPairing,
  onAddTextCombo,
  onAddBlock,
  onAddGraphic,
  onAddShapeVariant,
  onAddEffect,
  onAddAssetLayer,
  onUploadMedia,
  userTemplates = [],
  onCreateFromUserTemplate,
  onDeleteUserTemplate,
}: StudioGalleryPanelProps) {
  const { favorites, toggle: toggleFav, isFavorite } = useStudioFavorites();
  const { cachedSlugSet: extraCachedSlugs } = useExtraTemplatesOfflineStatus();
  const templateRemoval = useTemplateRemovalSelection();
  const todosTierLongPress = useLongPressAction({
    durationMs: 1200,
    revealDelayMs: 650,
    onTrigger: () => templateRemoval.activateCuration(),
  });

  // Shared search & favorites filter state per tab
  const [query, setQuery] = useState('');
  const [onlyFavs, setOnlyFavs] = useState(false);

  // Category filters
  const [tplTier, setTplTier] = useState<'principal' | 'extra' | 'all'>('principal');
  const [tplCat, setTplCat] = useState<'all' | 'mine' | StudioArtCategory>('all');
  const [tplVisibleCount, setTplVisibleCount] = useState(24);
  const [bgSub, setBgSub] = useState<BgSubTab>('images');
  const [assetCat, setAssetCat] = useState<'all' | StudioAssetCategory>('all');
  const [assetRatio, setAssetRatio] = useState<'all' | StudioAssetRatio>('all');
  const [assetVisibleCount, setAssetVisibleCount] = useState(30);
  const [themeVisibleCount, setThemeVisibleCount] = useState(24);
  const [bgCat, setBgCat] = useState<'all' | StudioBgCategory>('all');
  const [themeTopic, setThemeTopic] = useState<ThemeTopicFilterKey>('all');
  const [patCat, setPatCat] = useState<'all' | 'geometrico' | 'sacro' | 'editorial' | 'palco'>('all');
  const [palCat, setPalCat] = useState<'all' | StudioBgCategory>('all');
  const [textSub, setTextSub] = useState<TextSubTab>('combos');
  const [comboCat, setComboCat] = useState<'all' | StudioTextComboCategory>('all');
  const [textStyleCat, setTextStyleCat] = useState<'all' | StudioTextStyleCategory>('all');
  const [fontCat, setFontCat] = useState<'all' | StudioFontCategory>('all');
  const [fontVisibleCount, setFontVisibleCount] = useState(40);
  const [elemSub, setElemSub] = useState<ElemSubTab>('live');
  const [fxCat, setFxCat] = useState<'all' | 'flare' | 'smoke' | 'shadow' | 'particles'>('all');

  const q = norm(query.trim());

  // ── 1. MODELOS (Principais auto-offline + Extras sob demanda + próprios) ──
  const filteredUserTemplates = useMemo(() => {
    return userTemplates.filter((ut) => {
      if (q) {
        const hay = norm(`${ut.name} ${STUDIO_CATEGORY_LABELS[ut.category]}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [q, userTemplates]);

  const collectionTemplates = useMemo(() => {
    if (tplTier === 'principal') return STUDIO_PRINCIPAL_TEMPLATES;
    if (tplTier === 'extra') return STUDIO_EXTRA_TEMPLATES;
    return STUDIO_TEMPLATES;
  }, [tplTier]);

  const filteredTemplates = useMemo(() => {
    if (tplCat === 'mine') return [];
    return collectionTemplates.filter((tpl) => {
      if (tplCat !== 'all' && tpl.category !== tplCat) return false;
      if (onlyFavs && !favorites.templates.includes(tpl.id)) return false;
      if (q) {
        const hay = norm(`${tpl.name} ${tpl.description} ${STUDIO_CATEGORY_LABELS[tpl.category]}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [collectionTemplates, favorites.templates, onlyFavs, q, tplCat]);

  // ── 2. FUNDOS ─────────────────────────────────────────────────────────────
  const filteredAssets = useMemo(() => {
    return STUDIO_BACKGROUND_ASSETS.filter((a) => {
      if (assetCat !== 'all' && a.category !== assetCat) return false;
      if (assetRatio !== 'all' && a.ratio !== assetRatio) return false;
      if (onlyFavs && !favorites.backgrounds.includes(a.mediaId)) return false;
      if (q) {
        const hay = norm(`${a.name} ${a.tags.join(' ')} ${STUDIO_ASSET_CATEGORY_LABELS[a.category]} ${a.ratio}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assetCat, assetRatio, favorites.backgrounds, onlyFavs, q]);

  const filteredGradients = useMemo(() => {
    return STUDIO_GRADIENT_PRESETS.filter((g) => {
      if (bgCat !== 'all' && g.category !== bgCat) return false;
      if (onlyFavs && !favorites.backgrounds.includes(g.id)) return false;
      if (q) {
        const hay = norm(`${g.name} ${g.tags.join(' ')} ${STUDIO_BG_CATEGORY_LABELS[g.category]}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bgCat, favorites.backgrounds, onlyFavs, q]);

  const filteredThemes = useMemo(() => {
    return THEME_PRESETS.filter((t) => {
      if (onlyFavs && !favorites.backgrounds.includes(t.id)) return false;
      return matchesThemeFilterAndSearch(t, { topic: themeTopic, query });
    });
  }, [favorites.backgrounds, onlyFavs, query, themeTopic]);

  const filteredPatterns = useMemo(() => {
    return STUDIO_PATTERNS.filter((p) => {
      if (patCat !== 'all' && p.id !== 'none' && p.category !== patCat) return false;
      if (onlyFavs && !favorites.patterns.includes(p.id)) return false;
      if (q) {
        const hay = norm(`${p.name} ${p.category}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [favorites.patterns, onlyFavs, patCat, q]);

  const filteredPalettes = useMemo(() => {
    return STUDIO_COLOR_PALETTES_PRO.filter((p) => {
      if (palCat !== 'all' && p.category !== palCat) return false;
      if (onlyFavs && !favorites.palettes.includes(p.id)) return false;
      if (q) {
        const hay = norm(`${p.name} ${p.category ?? ''}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [favorites.palettes, onlyFavs, palCat, q]);

  // ── 3. TEXTO ──────────────────────────────────────────────────────────────
  const filteredTextStyles = useMemo(() => {
    return STUDIO_TEXT_STYLE_PRESETS.filter((ts) => {
      if (textStyleCat !== 'all' && ts.category !== textStyleCat) return false;
      if (onlyFavs && !favorites.textStyles.includes(ts.id)) return false;
      if (q) {
        const hay = norm(
          `${ts.name} ${ts.sample} ${ts.tags.join(' ')} ${STUDIO_TEXT_STYLE_CATEGORY_LABELS[ts.category]}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [favorites.textStyles, onlyFavs, q, textStyleCat]);

  const filteredFonts = useMemo(() => {
    return STUDIO_FONTS.filter((f) => {
      if (fontCat !== 'all' && f.category !== fontCat) return false;
      if (onlyFavs && !favorites.fonts.includes(f.id)) return false;
      if (q) {
        const hay = norm(`${f.label} ${f.tags.join(' ')} ${STUDIO_FONT_CATEGORY_LABELS[f.category]}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [favorites.fonts, fontCat, onlyFavs, q]);

  const filteredPairings = useMemo(() => {
    return STUDIO_FONT_PAIRINGS.filter((fp) => {
      if (q) {
        const hay = norm(`${fp.name} ${fp.mood}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [q]);

  // ── 4. ELEMENTOS (196+ SVGs Offline) ──────────────────────────────────────
  const filteredGraphics = useMemo(() => {
    if (elemSub === 'live') return [];
    return STUDIO_GRAPHICS.filter((g) => {
      if (elemSub !== 'all' && g.category !== elemSub) return false;
      if (onlyFavs && !favorites.graphics.includes(g.id)) return false;
      if (q) {
        const hay = norm(`${g.name} ${g.tags.join(' ')}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [elemSub, favorites.graphics, onlyFavs, q]);

  // ═══════════════════════════════════════════════════════════════════════════
  // TAB: MODELOS
  // ═══════════════════════════════════════════════════════════════════════════
  if (tab === 'templates') {
    const categoryOrder: StudioArtCategory[] = [
      'contagem',
      'culto',
      'evento',
      'ministerio',
      'agenda',
      'aviso',
      'versiculo',
      'boas-vindas',
      'pix',
      'instagram',
    ];
    const catCountMap = new Map<StudioArtCategory, number>();
    for (const item of collectionTemplates) {
      catCountMap.set(item.category, (catCountMap.get(item.category) ?? 0) + 1);
    }

    const categories: Array<{ id: 'all' | 'mine' | StudioArtCategory; label: string }> = [
      { id: 'all', label: `Todos (${collectionTemplates.length})` },
      { id: 'mine', label: `Meus (${userTemplates.length})` },
      ...categoryOrder
        .filter((cat) => (catCountMap.get(cat) ?? 0) > 0)
        .map((cat) => ({
          id: cat,
          label: `${STUDIO_CATEGORY_LABELS[cat]} (${catCountMap.get(cat) ?? 0})`,
        })),
    ];

    const filteredExtraSlugs = filteredTemplates
      .filter((t) => t.tier === 'extra' && t.packSlug)
      .map((t) => t.packSlug as string);

    return (
      <div className="space-y-2.5">
        <SearchAndFavBar
          query={query}
          onQueryChange={(v) => {
            setQuery(v);
            setTplVisibleCount(24);
          }}
          onlyFavs={onlyFavs}
          onToggleFavs={() => setOnlyFavs((v) => !v)}
          favCount={favorites.templates.length}
          placeholder={`Buscar ${STUDIO_TEMPLATES.length} modelos (${format})...`}
        />

        {/* Seletor Principal (Offline Automático) vs Extras (Sob Demanda) */}
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-studio-border bg-studio-bg p-0.5">
          {(
            [
              {
                id: 'principal',
                label: `Principais (${STUDIO_PRINCIPAL_TEMPLATES.length})`,
                title: 'Salvos automaticamente para uso 100% offline',
              },
              {
                id: 'extra',
                label: `Extras (${STUDIO_EXTRA_TEMPLATES.length})`,
                title: 'Baixados apenas sob demanda caso você queira',
              },
              {
                id: 'all',
                label: `Todos (${STUDIO_TEMPLATES.length})`,
                title: 'Todos os modelos principais e extras',
              },
            ] as const
          ).map((tierBtn) => {
            const isSecretAnchor = tierBtn.id === 'all';
            return (
              <button
                key={tierBtn.id}
                type="button"
                title={tierBtn.title}
                {...(isSecretAnchor ? todosTierLongPress.handlers : {})}
                onClick={() => {
                  if (isSecretAnchor && todosTierLongPress.shouldSuppressClick()) return;
                  if (isSecretAnchor) {
                    templateRemoval.registerSecretTap();
                  }
                  setTplTier(tierBtn.id);
                  if (tplCat === 'mine') setTplCat('all');
                  setTplVisibleCount(24);
                }}
                className={`relative overflow-hidden rounded-md px-1.5 py-1.5 text-[10px] font-semibold whitespace-nowrap transition-colors tabular-nums select-none ${
                  tplTier === tierBtn.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                {tierBtn.label}
                {isSecretAnchor && todosTierLongPress.holdProgress > 0 && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 bottom-0 h-[2px] bg-rose-400"
                    style={{ width: `${Math.round(todosTierLongPress.holdProgress * 100)}%` }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {templateRemoval.curationActive && (
          <TemplateRemovalBar
            compact
            selectedCount={templateRemoval.selectedCount}
            visibleCount={
              tplCat === 'mine' ? 0 : filteredTemplates.slice(0, tplVisibleCount).length
            }
            exporting={templateRemoval.exporting}
            statusMessage={templateRemoval.statusMessage}
            onSelectVisible={() =>
              templateRemoval.selectVisible(
                filteredTemplates.slice(0, tplVisibleCount).map((t) => t.id)
              )
            }
            onClear={templateRemoval.clearSelection}
            onExit={templateRemoval.exitCuration}
            onExportPdf={templateRemoval.generatePdfReport}
          />
        )}

        {tplTier !== 'extra' && <OfflineTemplatesStatusRow />}
        {(tplTier === 'extra' || tplTier === 'all') && (
          <ExtraTemplatesOfflineRow
            filteredExtraSlugs={filteredExtraSlugs}
            filterLabel={
              tplCat !== 'all' && tplCat !== 'mine' ? STUDIO_CATEGORY_LABELS[tplCat] : undefined
            }
          />
        )}

        <div className="flex flex-wrap gap-1">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setTplCat(cat.id);
                setTplVisibleCount(24);
              }}
              className={`rounded px-2 py-0.5 text-[10px] font-medium whitespace-nowrap transition-colors ${
                tplCat === cat.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {tplCat === 'mine' ? (
          filteredUserTemplates.length === 0 ? (
            <p className="py-6 text-center text-xs text-studio-muted">
              Você ainda não salvou modelos próprios. Use o botão “Salvar modelo” no topo do estúdio.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {filteredUserTemplates.map((ut) => {
                const fm = getStudioFormatMeta(ut.format);
                return (
                  <div
                    key={ut.id}
                    className="group relative overflow-hidden rounded-lg border border-studio-border bg-studio-surface shadow-sm transition-all hover:border-blue-500"
                  >
                    <button
                      type="button"
                      onClick={() => onCreateFromUserTemplate?.(ut)}
                      className="block w-full text-left"
                    >
                      <div className={`relative w-full overflow-hidden border-b border-studio-border/60 bg-black ${fm.aspectClass}`}>
                        <StudioArtCanvas
                          art={ut.artSnapshot}
                          isPreview
                          disableAnimations
                        />
                      </div>
                      <div className="p-2">
                        <div className="truncate text-xs font-semibold text-studio-text group-hover:text-blue-500">
                          {ut.name}
                        </div>
                        <div className="mt-0.5 text-[10px] text-studio-muted tabular-nums">
                          {STUDIO_CATEGORY_LABELS[ut.category]} · {fm.label}
                        </div>
                      </div>
                    </button>
                    {onDeleteUserTemplate && (
                      <button
                        type="button"
                        onClick={() => onDeleteUserTemplate(ut.id)}
                        title="Excluir modelo salvo"
                        className="absolute right-1.5 top-1.5 rounded bg-black/60 p-1 text-white/80 backdrop-blur-sm transition-colors hover:bg-rose-600 hover:text-white"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : filteredTemplates.length === 0 ? (
          <p className="py-6 text-center text-xs text-studio-muted">
            Nenhum modelo encontrado para esse filtro.
          </p>
        ) : (
          <>
            <div className={getStudioFormatMeta(format).galleryTwoCol ? 'grid grid-cols-2 gap-2' : 'space-y-2.5'}>
              {filteredTemplates.slice(0, tplVisibleCount).map((tpl) => {
                const fav = isFavorite('templates', tpl.id);
                const twoCol = getStudioFormatMeta(format).galleryTwoCol;
                const isExtra = tpl.tier === 'extra';
                const extraReady = Boolean(tpl.packSlug && extraCachedSlugs.has(tpl.packSlug));
                const isMarkedForRemoval =
                  templateRemoval.curationActive && templateRemoval.selectedIds.has(tpl.id);
                return (
                  <div
                    key={tpl.id}
                    className={`group relative overflow-hidden rounded-lg border bg-studio-surface shadow-sm transition-all ${
                      isMarkedForRemoval
                        ? 'border-rose-500 ring-2 ring-rose-500/80 bg-rose-950/15'
                        : 'border-studio-border hover:border-blue-500 hover:shadow-md'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (templateRemoval.curationActive) {
                          templateRemoval.toggleSelected(tpl.id);
                          return;
                        }
                        onCreateFromTemplate(tpl.id);
                      }}
                      className="block w-full text-left"
                    >
                      <div className="relative overflow-hidden border-b border-studio-border/60 bg-black">
                        <StudioTemplateThumbnail
                          templateId={tpl.id}
                          format={format}
                          fallbackBgCss={tpl.previewBgCss}
                        />
                        {isExtra && !templateRemoval.curationActive && (
                          <span
                            className={`absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-semibold backdrop-blur-sm ${
                              extraReady
                                ? 'bg-emerald-950/75 text-emerald-300'
                                : 'bg-black/65 text-white/85'
                            }`}
                          >
                            {extraReady ? (
                              <>
                                <CheckCircle2 className="h-2.5 w-2.5" />
                                Offline
                              </>
                            ) : (
                              <>
                                <CloudDownload className="h-2.5 w-2.5" />
                                Sob demanda
                              </>
                            )}
                          </span>
                        )}
                        {templateRemoval.curationActive && (
                          <span
                            className={`absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold shadow-sm backdrop-blur-sm ${
                              isMarkedForRemoval
                                ? 'bg-rose-600 text-white'
                                : 'border border-white/30 bg-black/65 text-white/90'
                            }`}
                          >
                            {isMarkedForRemoval ? (
                              <>
                                <Check className="h-2.5 w-2.5" />
                                Remover
                              </>
                            ) : (
                              'Marcar'
                            )}
                          </span>
                        )}
                      </div>
                      <div className={twoCol ? 'p-2' : 'p-2.5 pr-3'}>
                        <div className="truncate text-xs font-semibold text-studio-text group-hover:text-blue-500">
                          {tpl.name}
                        </div>
                        <div className="mt-0.5 line-clamp-1 text-[10px] text-studio-muted">
                          {STUDIO_CATEGORY_LABELS[tpl.category]}
                          {!twoCol ? ` · ${tpl.description}` : ''}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFav('templates', tpl.id)}
                      title={fav ? 'Remover dos favoritos' : 'Favoritar modelo'}
                      className={`absolute right-1.5 top-1.5 rounded bg-black/55 p-1 backdrop-blur-sm transition-colors ${
                        fav ? 'text-amber-400' : 'text-white/80 hover:text-white'
                      }`}
                    >
                      <Star className={`h-3 w-3 ${fav ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                );
              })}
            </div>
            {filteredTemplates.length > tplVisibleCount && (
              <button
                type="button"
                onClick={() => setTplVisibleCount((c) => c + 24)}
                className="w-full rounded-md border border-studio-border bg-studio-surface py-2 text-[11px] font-medium text-studio-text tabular-nums transition-colors hover:border-blue-500 hover:text-blue-500"
              >
                Carregar mais (+{Math.min(24, filteredTemplates.length - tplVisibleCount)} de{' '}
                {filteredTemplates.length - tplVisibleCount})
              </button>
            )}
          </>
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TAB: FUNDOS & PALETAS
  // ═══════════════════════════════════════════════════════════════════════════
  if (tab === 'backgrounds') {
    const subTabs: Array<{ id: BgSubTab; label: string }> = [
      { id: 'images', label: 'Fotos HD' },
      { id: 'gradients', label: 'Degradês' },
      { id: 'themes', label: 'Vídeos & Loops' },
      { id: 'patterns', label: 'Padrões' },
      { id: 'atmosphere', label: 'Atmosfera' },
      { id: 'palettes', label: 'Paletas' },
      { id: 'media', label: 'Mídia' },
    ];

    const assetCats: Array<{ id: 'all' | StudioAssetCategory; label: string }> = [
      { id: 'all', label: 'Todas' },
      { id: 'adoracao', label: 'Adoração' },
      { id: 'natureza', label: 'Natureza' },
      { id: 'biblia', label: 'Bíblia' },
      { id: 'editorial', label: 'Editorial' },
      { id: 'eventos', label: 'Eventos' },
      { id: 'sacro', label: 'Santa Ceia' },
      { id: 'avisos', label: 'Avisos' },
      { id: 'texturas', label: 'Texturas' },
      { id: 'arquitetura', label: 'Arcos' },
    ];

    const bgCats: Array<{ id: 'all' | StudioBgCategory; label: string }> = [
      { id: 'all', label: 'Todos' },
      { id: 'adoracao', label: 'Adoração' },
      { id: 'conferencia', label: 'Conferência' },
      { id: 'ouro', label: 'Ouro' },
      { id: 'solene', label: 'Solene' },
      { id: 'minimal', label: 'LED' },
      { id: 'claro', label: 'Claro' },
      { id: 'natureza', label: 'Natureza' },
      { id: 'festas', label: 'Festas' },
    ];

    const activeBg = activeArt?.background;
    const favBucket =
      bgSub === 'patterns' ? 'patterns' : bgSub === 'palettes' ? 'palettes' : 'backgrounds';

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-1 rounded-md border border-studio-border bg-studio-bg p-0.5">
          {subTabs.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setBgSub(s.id);
                setOnlyFavs(false);
              }}
              className={`rounded px-2 py-1 text-[10px] font-medium whitespace-nowrap transition-colors ${
                bgSub === s.id
                  ? 'bg-blue-600 text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {!activeArt ? (
          <p className="py-6 text-center text-xs text-studio-muted">
            Crie ou selecione uma arte para personalizar o fundo.
          </p>
        ) : (
          <>
            {bgSub !== 'atmosphere' && bgSub !== 'media' && (
              <SearchAndFavBar
                query={query}
                onQueryChange={setQuery}
                onlyFavs={onlyFavs}
                onToggleFavs={() => setOnlyFavs((v) => !v)}
                favCount={favorites[favBucket].length}
                placeholder={
                  bgSub === 'images'
                    ? `Buscar ${STUDIO_BACKGROUND_ASSETS.length} fotos realistas HD...`
                    : bgSub === 'gradients'
                      ? `Buscar ${STUDIO_GRADIENT_PRESETS.length} degradês e meshes...`
                      : bgSub === 'themes'
                        ? `Buscar ${THEME_PRESETS.length} vídeos & loops 60fps...`
                        : bgSub === 'patterns'
                          ? `Buscar ${STUDIO_PATTERNS.length - 1} padrões vetoriais...`
                          : `Buscar ${STUDIO_COLOR_PALETTES_PRO.length} paletas...`
                }
              />
            )}

            {/* Biblioteca de Fotos Realistas HD Offline */}
            {bgSub === 'images' && (() => {
              const visibleAssets = filteredAssets.slice(0, assetVisibleCount);
              const remaining = Math.max(0, filteredAssets.length - visibleAssets.length);
              return (
              <div className="space-y-2">
                <div className="flex items-center justify-between rounded-md border border-studio-border bg-studio-bg px-2.5 py-1.5 text-[10px]">
                  <span className="font-semibold text-studio-text tabular-nums">
                    Fotos Realistas HD ({STUDIO_BACKGROUND_ASSETS.length})
                  </span>
                  <span className="text-studio-muted">100% Offline</span>
                </div>

                <div className="flex flex-wrap gap-1">
                  {assetCats.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setAssetCat(c.id);
                        setAssetVisibleCount(30);
                      }}
                      className={`rounded px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                        assetCat === c.id
                          ? 'bg-blue-600 text-white'
                          : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[10px] text-studio-muted mr-0.5">Formato:</span>
                  {(['all', '1:1', '4:5', '9:16', '16:9'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setAssetRatio(r);
                        setAssetVisibleCount(30);
                      }}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium tabular-nums whitespace-nowrap ${
                        assetRatio === r
                          ? 'bg-blue-600 text-white'
                          : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {r === 'all' ? 'Todos' : r}
                    </button>
                  ))}
                </div>

                {filteredAssets.length === 0 ? (
                  <p className="py-6 text-center text-xs text-studio-muted">
                    Nenhuma foto encontrada para esse filtro.
                  </p>
                ) : (
                  <>
                    <div className="flex items-center justify-between text-[10px] text-studio-muted">
                      <span className="tabular-nums">
                        Mostrando {visibleAssets.length} de {filteredAssets.length} fotos
                      </span>
                      {(assetCat !== 'all' || assetRatio !== 'all' || query) && (
                        <button
                          type="button"
                          onClick={() => {
                            setAssetCat('all');
                            setAssetRatio('all');
                            setQuery('');
                            setAssetVisibleCount(30);
                          }}
                          className="font-medium text-blue-500 hover:underline"
                        >
                          Limpar filtros
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {visibleAssets.map((asset) => {
                        const fav = isFavorite('backgrounds', asset.mediaId);
                        const isActive =
                          activeBg?.kind === 'media' && activeBg.mediaId === asset.mediaId;
                        return (
                          <div
                            key={asset.id}
                            className={`group relative overflow-hidden rounded-md border bg-studio-surface transition-colors ${
                              isActive
                                ? 'border-blue-500 ring-1 ring-blue-500/40'
                                : 'border-studio-border hover:border-blue-500/70'
                            }`}
                          >
                            <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-950">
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
                              <span className="absolute left-1 top-1 rounded bg-black/65 px-1 py-0.5 text-[9px] font-medium text-white tabular-nums backdrop-blur-sm">
                                {asset.ratio}
                              </span>
                              <span className="absolute bottom-1 left-1 rounded bg-amber-500/90 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wide text-slate-950">
                                HD
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleFav('backgrounds', asset.mediaId)}
                                title={fav ? 'Remover dos favoritos' : 'Favoritar fundo'}
                                className={`absolute right-1 top-1 rounded bg-black/55 p-0.5 backdrop-blur-sm ${
                                  fav
                                    ? 'text-amber-400'
                                    : 'text-white/75 opacity-0 group-hover:opacity-100'
                                }`}
                              >
                                <Star className={`h-3 w-3 ${fav ? 'fill-current' : ''}`} />
                              </button>
                            </div>
                            <div className="p-1.5 space-y-1">
                              <div className="truncate text-[10px] font-medium text-studio-text" title={asset.name}>
                                {asset.name}
                              </div>
                              <div className="grid grid-cols-2 gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateBackground({
                                      kind: 'media',
                                      mediaId: asset.mediaId,
                                      mediaKind: 'image',
                                      mediaFit: 'cover',
                                      scrimOpacity: asset.recommendedScrim,
                                      blurPx: 0,
                                    })
                                  }
                                  className="rounded border border-studio-border bg-studio-bg py-0.5 text-[10px] font-medium text-studio-text transition-colors hover:border-blue-500 hover:bg-blue-600 hover:text-white"
                                  title="Definir como plano de fundo da arte"
                                >
                                  Fundo
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onAddAssetLayer?.(asset)}
                                  className="flex items-center justify-center gap-0.5 rounded border border-studio-border bg-studio-bg py-0.5 text-[10px] font-medium text-studio-body transition-colors hover:border-blue-500 hover:text-blue-500"
                                  title="Inserir como camada de imagem (aceita arco, círculo e duotone)"
                                >
                                  <Layers className="h-2.5 w-2.5" />
                                  Camada
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {remaining > 0 && (
                      <button
                        type="button"
                        onClick={() => setAssetVisibleCount((c) => c + 30)}
                        className="w-full rounded-md border border-studio-border bg-studio-surface py-2 text-[11px] font-medium text-studio-text tabular-nums transition-colors hover:border-blue-500 hover:text-blue-500"
                      >
                        Carregar mais (+{Math.min(30, remaining)} de {remaining})
                      </button>
                    )}
                  </>
                )}
              </div>
              );
            })()}

            {/* Degradês & Mesh (84 presets) */}
            {bgSub === 'gradients' && (
              <>
                <div className="flex flex-wrap gap-1">
                  {bgCats.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setBgCat(c.id)}
                      className={`rounded px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                        bgCat === c.id
                          ? 'bg-blue-600 text-white'
                          : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {filteredGradients.map((g) => {
                    const fav = isFavorite('backgrounds', g.id);
                    return (
                      <div
                        key={g.id}
                        className="group relative overflow-hidden rounded-md border border-studio-border bg-studio-surface hover:border-blue-500"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBackground({
                              kind: g.kind,
                              gradientColors: g.colors,
                              meshColors: g.meshColors,
                              gradientAngle: g.angle,
                              gradientStyle: g.style,
                              gradientAnimated: Boolean(g.animated),
                            })
                          }
                          className="w-full text-left"
                        >
                          <div
                            className="h-12 w-full"
                            style={{ background: buildGradientPreviewCss(g) }}
                          />
                          <div className="px-2 py-1.5">
                            <div className="truncate text-[11px] font-medium text-studio-text">
                              {g.name}
                            </div>
                            <div className="text-[10px] text-studio-muted">
                              {g.kind === 'mesh' ? 'Mesh 4 cores' : g.style === 'radial' ? 'Radial' : g.style === 'conic' ? 'Cônico' : 'Linear'}
                              {g.animated ? ' · Animado' : ''}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFav('backgrounds', g.id)}
                          className={`absolute right-1 top-1 rounded bg-black/45 p-0.5 ${
                            fav ? 'text-amber-400' : 'text-white/70 opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <Star className={`h-3 w-3 ${fav ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Vídeos & Loops 60fps */}
            {bgSub === 'themes' && (
              <>
                <div className="flex flex-wrap gap-1">
                  {THEME_TOPIC_LABELS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setThemeTopic(c.id);
                        setThemeVisibleCount(24);
                      }}
                      className={`rounded px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                        themeTopic === c.id
                          ? 'bg-blue-600 text-white'
                          : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
                {filteredThemes.length === 0 ? (
                  <p className="py-6 text-center text-xs text-studio-muted">
                    Nenhum vídeo ou loop encontrado para esse tema.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-1.5">
                      {filteredThemes.slice(0, themeVisibleCount).map((t) => {
                        const active = activeBg?.kind === 'theme' && activeBg.themeId === t.id;
                        const fav = isFavorite('backgrounds', t.id);
                        const topicLabel =
                          THEME_TOPIC_LABELS.find((x) => x.id === getThemeTopic(t))?.label ?? t.effect;
                        return (
                          <div
                            key={t.id}
                            className={`group relative overflow-hidden rounded-md border transition-colors ${
                              active
                                ? 'border-blue-500 bg-blue-600/10'
                                : 'border-studio-border bg-studio-surface hover:border-blue-500/60'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => onUpdateBackground({ kind: 'theme', themeId: t.id })}
                              className="w-full text-left"
                            >
                              <div
                                className="relative h-14 w-full overflow-hidden bg-slate-950"
                                style={{
                                  background: `radial-gradient(circle at 50% 45%, ${t.glowColor}, ${t.midColor} 58%, ${t.baseColor})`,
                                }}
                              >
                                {t.backdropImageUrl && (
                                  <img
                                    src={t.backdropImageUrl}
                                    alt={t.name}
                                    loading="lazy"
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                    style={
                                      t.effect === 'cross' || t.preserveColor
                                        ? t.photoFilter || t.objectPosition
                                          ? { filter: t.photoFilter, objectPosition: t.objectPosition }
                                          : undefined
                                        : {
                                            filter: 'grayscale(0.45) contrast(1.08) brightness(0.88)',
                                            objectPosition: t.objectPosition,
                                          }
                                    }
                                  />
                                )}
                                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                                <span className="absolute bottom-1 left-1 text-[9px] font-semibold text-white/90 drop-shadow">
                                  60fps
                                </span>
                              </div>
                              <div className="px-2 py-1.5">
                                <div className="truncate text-[11px] font-medium text-studio-text">
                                  {t.name}
                                </div>
                                <div className="truncate text-[10px] text-studio-muted">
                                  {topicLabel}
                                </div>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleFav('backgrounds', t.id)}
                              className={`absolute right-1 top-1 rounded bg-black/45 p-0.5 ${
                                fav ? 'text-amber-400' : 'text-white/70 opacity-0 group-hover:opacity-100'
                              }`}
                            >
                              <Star className={`h-3 w-3 ${fav ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                    {filteredThemes.length > themeVisibleCount && (
                      <button
                        type="button"
                        onClick={() => setThemeVisibleCount((c) => c + 24)}
                        className="w-full rounded-md border border-studio-border bg-studio-surface py-2 text-[11px] font-medium text-studio-text tabular-nums transition-colors hover:border-blue-500 hover:text-blue-500"
                      >
                        Carregar mais (+{Math.min(24, filteredThemes.length - themeVisibleCount)} de{' '}
                        {filteredThemes.length - themeVisibleCount})
                      </button>
                    )}
                  </>
                )}
              </>
            )}

            {/* Padrões SVG (36) */}
            {bgSub === 'patterns' && (
              <>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { id: 'all', label: 'Todos' },
                      { id: 'sacro', label: 'Sacros' },
                      { id: 'geometrico', label: 'Geométricos' },
                      { id: 'editorial', label: 'Editorial' },
                      { id: 'palco', label: 'Palco LED' },
                    ] as const
                  ).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setPatCat(c.id)}
                      className={`rounded px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                        patCat === c.id
                          ? 'bg-blue-600 text-white'
                          : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {filteredPatterns.map((p) => {
                    const active = (activeBg?.patternId ?? 'none') === p.id;
                    const fav = isFavorite('patterns', p.id);
                    const preview = buildPatternDataUri(p.id, '#93c5fd');
                    return (
                      <div
                        key={p.id}
                        className={`group relative overflow-hidden rounded-md border transition-colors ${
                          active
                            ? 'border-blue-500 bg-blue-600/10'
                            : 'border-studio-border bg-studio-surface hover:border-blue-500/60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBackground({
                              patternId: p.id,
                              patternOpacity:
                                p.id === 'none'
                                  ? 0
                                  : Math.max(0.18, activeBg?.patternOpacity ?? 0.2),
                              patternColor: activeBg?.patternColor ?? '#ffffff',
                            })
                          }
                          className="w-full text-left"
                        >
                          <div
                            className="h-12 w-full bg-slate-950"
                            style={
                              preview
                                ? {
                                    backgroundImage: preview.uri,
                                    backgroundSize: `${Math.round(preview.tileSize * 0.7)}px ${Math.round(preview.tileSize * 0.7)}px`,
                                  }
                                : undefined
                            }
                          />
                          <div className="truncate px-2 py-1 text-[11px] font-medium text-studio-text">
                            {p.name}
                          </div>
                        </button>
                        {p.id !== 'none' && (
                          <button
                            type="button"
                            onClick={() => toggleFav('patterns', p.id)}
                            className={`absolute right-1 top-1 rounded bg-black/50 p-0.5 ${
                              fav ? 'text-amber-400' : 'text-white/70 opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            <Star className={`h-3 w-3 ${fav ? 'fill-current' : ''}`} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Atmosfera (16 partículas/feixes + 10 texturas) */}
            {bgSub === 'atmosphere' && (
              <div className="space-y-3">
                <div>
                  <div className="mb-1.5 text-[11px] font-semibold text-studio-text">
                    Luzes & Partículas Animadas (16)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {STUDIO_OVERLAY_EFFECTS.map((ef) => {
                      const active = (activeBg?.overlayEffect ?? 'none') === ef.id;
                      return (
                        <button
                          key={ef.id}
                          type="button"
                          onClick={() =>
                            onUpdateBackground({
                              overlayEffect: ef.id,
                              overlayColor: ef.defaultColor,
                              overlayIntensity:
                                ef.id === 'none'
                                  ? 0
                                  : Math.max(0.55, activeBg?.overlayIntensity ?? 0.65),
                            })
                          }
                          className={`rounded-md border px-2 py-1.5 text-left transition-colors ${
                            active
                              ? 'border-blue-500 bg-blue-600/12 text-studio-text'
                              : 'border-studio-border bg-studio-surface text-studio-body hover:border-blue-500/60'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/25"
                              style={{ backgroundColor: ef.defaultColor }}
                            />
                            <span className="truncate text-[11px] font-medium">{ef.name}</span>
                          </div>
                          <div className="mt-0.5 truncate text-[10px] text-studio-muted">
                            {ef.description}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-studio-border pt-3">
                  <div className="mb-1.5 text-[11px] font-semibold text-studio-text">
                    Fumaça &amp; Brilhos na Frente da Arte (Sobre Retratos)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {STUDIO_FRONT_EFFECTS.map((ef) => {
                      const active = (activeBg?.frontEffect ?? 'none') === ef.id;
                      return (
                        <button
                          key={`front-${ef.id}`}
                          type="button"
                          onClick={() =>
                            onUpdateBackground({
                              frontEffect: ef.id,
                              frontEffectColor: ef.id === 'none' ? undefined : ef.defaultColor,
                              frontEffectIntensity:
                                ef.id === 'none'
                                  ? 0
                                  : Math.max(0.55, activeBg?.frontEffectIntensity ?? 0.65),
                            })
                          }
                          className={`rounded-md border px-2 py-1.5 text-left transition-colors ${
                            active
                              ? 'border-blue-500 bg-blue-600/12 text-studio-text'
                              : 'border-studio-border bg-studio-surface text-studio-body hover:border-blue-500/60'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/25"
                              style={{ backgroundColor: ef.defaultColor }}
                            />
                            <span className="truncate text-[11px] font-medium">{ef.name}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-studio-border pt-3">
                  <div className="mb-1.5 text-[11px] font-semibold text-studio-text">
                    Texturas de Superfície (10)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {STUDIO_TEXTURES.map((tx) => {
                      const active = (activeBg?.textureId ?? 'none') === tx.id;
                      return (
                        <button
                          key={tx.id}
                          type="button"
                          onClick={() =>
                            onUpdateBackground({
                              textureId: tx.id,
                              textureOpacity:
                                tx.id === 'none'
                                  ? 0
                                  : Math.max(0.28, activeBg?.textureOpacity ?? 0.35),
                            })
                          }
                          className={`rounded-md border px-2 py-1.5 text-left text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-blue-500 bg-blue-600/12 text-studio-text'
                              : 'border-studio-border bg-studio-surface text-studio-body hover:border-blue-500/60'
                          }`}
                        >
                          {tx.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Paletas (64) */}
            {bgSub === 'palettes' && (
              <>
                <div className="flex flex-wrap gap-1">
                  {bgCats.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setPalCat(c.id)}
                      className={`rounded px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                        palCat === c.id
                          ? 'bg-blue-600 text-white'
                          : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {filteredPalettes.map((pal) => {
                    const fav = isFavorite('palettes', pal.id);
                    return (
                      <div
                        key={pal.id}
                        className="group relative overflow-hidden rounded-md border border-studio-border bg-studio-surface hover:border-blue-500"
                      >
                        <button
                          type="button"
                          onClick={() => onApplyPalette(pal)}
                          className="w-full text-left"
                        >
                          <div className="flex h-7 w-full">
                            <span className="flex-1" style={{ backgroundColor: pal.gradient[0] }} />
                            <span className="flex-1" style={{ backgroundColor: pal.gradient[1] }} />
                            <span className="flex-1" style={{ backgroundColor: pal.gradient[2] }} />
                            <span className="w-5 shrink-0" style={{ backgroundColor: pal.accent }} />
                          </div>
                          <div className="truncate px-2 py-1.5 text-[11px] font-medium text-studio-text">
                            {pal.name}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFav('palettes', pal.id)}
                          className={`absolute right-1 top-1 rounded bg-black/50 p-0.5 ${
                            fav ? 'text-amber-400' : 'text-white/70 opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <Star className={`h-3 w-3 ${fav ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Mídia Local */}
            {bgSub === 'media' && (
              <div className="space-y-2.5">
                {onUploadMedia && (
                  <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-studio-border bg-studio-surface px-3 py-2.5 text-xs font-medium text-studio-body hover:border-blue-500 hover:text-studio-text">
                    <Upload className="h-3.5 w-3.5" />
                    Enviar foto ou vídeo do PC
                    <input
                      type="file"
                      accept="image/*,video/*"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.length) void onUploadMedia(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                )}
                {availableImages.length === 0 ? (
                  <p className="py-4 text-center text-xs text-studio-muted">
                    Nenhuma foto ou vídeo enviado ainda. Envie acima para usar como fundo.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {availableImages.map((m) => {
                      const active = activeBg?.kind === 'media' && activeBg.mediaId === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            onUpdateBackground({
                              kind: 'media',
                              mediaId: m.id,
                              mediaKind: m.kind,
                            })
                          }
                          className={`flex w-full items-center gap-2 rounded-md border px-2.5 py-2 text-left text-xs ${
                            active
                              ? 'border-blue-500 bg-blue-600/12 text-studio-text'
                              : 'border-studio-border bg-studio-surface text-studio-body hover:border-blue-500/60'
                          }`}
                        >
                          {m.kind === 'video' ? (
                            <Film className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                          ) : (
                            <ImageIcon className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                          )}
                          <span className="truncate">{m.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TAB: TEXTO, FONTES & EFEITOS
  // ═══════════════════════════════════════════════════════════════════════════
  if (tab === 'text') {
    const subTabs: Array<{ id: TextSubTab; label: string }> = [
      { id: 'combos', label: `Prontos (${STUDIO_TEXT_COMBOS.length})` },
      { id: 'styles', label: `Efeitos (${STUDIO_TEXT_STYLE_PRESETS.length})` },
      { id: 'fonts', label: `Fontes (${STUDIO_FONTS.length})` },
      { id: 'pairings', label: `Pares (${STUDIO_FONT_PAIRINGS.length})` },
    ];

    const comboCats: Array<{ id: 'all' | StudioTextComboCategory; label: string }> = [
      { id: 'all', label: 'Todos' },
      { id: 'culto', label: 'Culto' },
      { id: 'instagram', label: 'Instagram' },
      { id: 'editorial', label: 'Editorial' },
      { id: 'conferencia', label: 'Conferência' },
    ];

    const filteredCombos = STUDIO_TEXT_COMBOS.filter((c) => {
      if (comboCat !== 'all' && c.category !== comboCat) return false;
      if (q) {
        const hay = norm(
          `${c.name} ${STUDIO_TEXT_COMBO_CATEGORY_LABELS[c.category]} ${c.tags.join(' ')} ${c.pieces.map((p) => p.text).join(' ')}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const styleCats: Array<{ id: 'all' | StudioTextStyleCategory; label: string }> = [
      { id: 'all', label: 'Todos' },
      { id: 'metalicos', label: 'Metálicos' },
      { id: 'neon', label: 'Neon' },
      { id: 'degrade', label: 'Degradê' },
      { id: 'contorno', label: 'Contorno' },
      { id: '3d-impacto', label: '3D' },
      { id: 'editorial', label: 'Editorial' },
    ];

    const fontCats: Array<{ id: 'all' | StudioFontCategory; label: string }> = [
      { id: 'all', label: 'Todas' },
      { id: 'display', label: 'Display' },
      { id: 'sans', label: 'Sans' },
      { id: 'serif', label: 'Serif' },
      { id: 'classic', label: 'Sacra' },
      { id: 'script', label: 'Cursiva' },
      { id: 'mono', label: 'Mono' },
    ];

    const selectedTextLike =
      selectedLayer &&
      (selectedLayer.kind === 'text' ||
        selectedLayer.kind === 'badge' ||
        selectedLayer.kind === 'ticker' ||
        selectedLayer.kind === 'countdown');

    return (
      <div className="space-y-2.5">
        {/* Quick add text actions */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onAddBlock('text')}
            className="flex items-center justify-center gap-1 rounded-md border border-studio-border bg-studio-surface py-1.5 text-[11px] font-medium text-studio-text hover:border-blue-500"
          >
            <Plus className="h-3 w-3 text-blue-500" />
            Adicionar Texto
          </button>
          <button
            type="button"
            onClick={() => onAddBlock('badge')}
            className="flex items-center justify-center gap-1 rounded-md border border-studio-border bg-studio-surface py-1.5 text-[11px] font-medium text-studio-text hover:border-blue-500"
          >
            <Sparkles className="h-3 w-3 text-blue-500" />
            Adicionar Selo
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-md border border-studio-border bg-studio-bg p-0.5">
          {subTabs.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setTextSub(s.id);
                setOnlyFavs(false);
              }}
              className={`rounded px-1 py-1 text-[10px] font-medium whitespace-nowrap transition-colors ${
                textSub === s.id
                  ? 'bg-blue-600 text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <SearchAndFavBar
          query={query}
          onQueryChange={setQuery}
          onlyFavs={onlyFavs}
          onToggleFavs={() => setOnlyFavs((v) => !v)}
          favCount={textSub === 'fonts' ? favorites.fonts.length : favorites.textStyles.length}
          showFavToggle={textSub === 'styles' || textSub === 'fonts'}
          placeholder={
            textSub === 'combos'
              ? 'Buscar combinação de texto...'
              : textSub === 'styles'
                ? 'Buscar ouro, neon, contorno, 3D...'
                : textSub === 'fonts'
                  ? 'Buscar fonte (Bebas, Cinzel, Playfair...)'
                  : 'Buscar par de fontes...'
          }
        />

        {textSub === 'combos' && (
          <>
            <p className="text-[10px] text-studio-muted">
              Clique para inserir o conjunto tipográfico já agrupado no palco.
            </p>
            <div className="flex flex-wrap gap-1">
              {comboCats.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setComboCat(c.id)}
                  className={`rounded px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                    comboCat === c.id
                      ? 'bg-blue-600 text-white'
                      : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {filteredCombos.map((combo) => {
                const mainPiece =
                  combo.pieces.find((p) => (p.style.fontSizeCqw ?? 0) >= 6) ??
                  combo.pieces[1] ??
                  combo.pieces[0];
                const kicker = combo.pieces[0] !== mainPiece ? combo.pieces[0] : null;
                const eff = mainPiece.style.textEffect ?? 'none';
                const effCol = mainPiece.style.textEffectColor ?? '#38bdf8';
                return (
                  <button
                    key={combo.id}
                    type="button"
                    onClick={() => onAddTextCombo?.(combo)}
                    className="group overflow-hidden rounded-lg border border-studio-border text-left transition-colors hover:border-blue-500"
                  >
                    <div
                      className="flex h-24 flex-col items-center justify-center gap-0.5 px-2 text-center"
                      style={{ background: combo.previewBg }}
                    >
                      {kicker && (
                        <span
                          className="max-w-full truncate text-[7px] font-bold tracking-widest uppercase"
                          style={{
                            fontFamily: resolveStudioFontCss(kicker.style.fontFamily),
                            color: kicker.style.color ?? '#cbd5e1',
                            backgroundColor: kicker.style.textHighlightColor
                              ? kicker.style.textHighlightColor
                              : undefined,
                            padding: kicker.style.textHighlightColor ? '1px 4px' : undefined,
                            borderRadius: kicker.style.textHighlightColor ? '3px' : undefined,
                          }}
                        >
                          {kicker.text.split('\n')[0]}
                        </span>
                      )}
                      <span
                        className="max-w-full truncate text-[15px] font-extrabold leading-tight"
                        style={{
                          fontFamily: resolveStudioFontCss(mainPiece.style.fontFamily),
                          fontStyle: mainPiece.style.italic ? 'italic' : 'normal',
                          textDecoration: mainPiece.style.underline ? 'underline' : undefined,
                          color:
                            eff === 'hollow' || eff === 'splice'
                              ? 'transparent'
                              : mainPiece.style.color ?? '#ffffff',
                          WebkitTextStroke:
                            eff === 'hollow' || eff === 'splice'
                              ? `1px ${mainPiece.style.color ?? '#ffffff'}`
                              : undefined,
                          textShadow:
                            eff === 'splice'
                              ? `2px 2px 0 ${effCol}`
                              : eff === 'echo'
                                ? `2px 2px 0 ${effCol}88, 4px 4px 0 ${effCol}44`
                                : eff === 'glitch'
                                  ? `-1.5px 0 0 #00f5ff, 1.5px 0 0 ${effCol}`
                                  : undefined,
                        }}
                      >
                        {mainPiece.text.split('\n')[0]}
                      </span>
                    </div>
                    <div className="truncate bg-studio-surface px-2 py-1 text-[10px] font-medium text-studio-text">
                      {combo.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {textSub === 'styles' && (
          <>
            <p className="text-[10px] text-studio-muted">
              {selectedTextLike
                ? `Clique para aplicar em "${selectedLayer.name}".`
                : 'Clique para criar um novo texto já estilizado no palco.'}
            </p>
            <div className="flex flex-wrap gap-1">
              {styleCats.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setTextStyleCat(c.id)}
                  className={`rounded px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                    textStyleCat === c.id
                      ? 'bg-blue-600 text-white'
                      : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {filteredTextStyles.map((ts) => {
                const fav = isFavorite('textStyles', ts.id);
                const st = ts.style;
                const hasGrad = Boolean(st.textGradient && st.textGradient.length >= 2);
                const gradCss = hasGrad
                  ? `linear-gradient(${st.textGradientAngle ?? 180}deg, ${st.textGradient!.filter(Boolean).join(', ')})`
                  : undefined;
                const strokePx = st.textStrokeWidth ? Math.min(2, st.textStrokeWidth * 0.55) : 0;
                const glowShadow =
                  st.textGlowSize && st.textGlowSize > 0
                    ? `0 0 ${Math.min(14, st.textGlowSize * 0.6)}px ${st.textGlowColor ?? st.color ?? '#60a5fa'}`
                    : st.textShadowStyle === '3d'
                      ? '1px 1px 0 rgba(0,0,0,0.8), 2px 2px 0 rgba(0,0,0,0.65), 3px 3px 0 rgba(0,0,0,0.5)'
                      : st.textShadowStyle === 'hard'
                        ? '2px 2px 0 rgba(0,0,0,0.9)'
                        : undefined;
                const hasHighlight = Boolean(st.textHighlightOpacity && st.textHighlightOpacity > 0);
                return (
                  <div
                    key={ts.id}
                    className="group relative overflow-hidden rounded-md border border-studio-border bg-studio-surface hover:border-blue-500"
                  >
                    <button
                      type="button"
                      onClick={() => onApplyTextStyle(ts)}
                      className="w-full text-left"
                    >
                      <div className="flex h-12 items-center justify-center bg-slate-950 px-2">
                        <span
                          className="max-w-full truncate text-sm leading-none"
                          style={{
                            fontFamily: resolveStudioFontCss(st.fontFamily),
                            fontWeight: st.fontWeight ?? 700,
                            fontStyle: st.italic ? 'italic' : 'normal',
                            textTransform: st.uppercase ? 'uppercase' : 'none',
                            letterSpacing: st.letterSpacingEm ? `${Math.min(0.14, st.letterSpacingEm)}em` : undefined,
                            color: hasGrad ? 'transparent' : (st.color ?? '#ffffff'),
                            backgroundImage: gradCss,
                            WebkitBackgroundClip: hasGrad ? 'text' : undefined,
                            backgroundClip: hasGrad ? 'text' : undefined,
                            WebkitTextStroke:
                              strokePx > 0
                                ? `${strokePx}px ${st.textStrokeColor ?? '#ffffff'}`
                                : undefined,
                            textShadow: glowShadow,
                            backgroundColor: hasHighlight
                              ? st.textHighlightColor ?? '#f59e0b'
                              : undefined,
                            padding: hasHighlight ? '2px 6px' : undefined,
                            borderRadius: hasHighlight ? '3px' : undefined,
                          }}
                        >
                          {ts.sample}
                        </span>
                      </div>
                      <div className="truncate px-2 py-1 text-[10px] font-medium text-studio-text">
                        {ts.name}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFav('textStyles', ts.id)}
                      className={`absolute right-1 top-1 rounded bg-black/55 p-0.5 ${
                        fav ? 'text-amber-400' : 'text-white/70 opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      <Star className={`h-3 w-3 ${fav ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {textSub === 'fonts' && (
          <>
            <UserFontsManager
              compact
              activeFontId={selectedLayer?.style.fontFamily}
              onSelectFont={(fontId) => onApplyFont(fontId)}
            />
            <div className="flex flex-wrap gap-1">
              {fontCats.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setFontCat(c.id);
                    setFontVisibleCount(40);
                  }}
                  className={`rounded px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                    fontCat === c.id
                      ? 'bg-blue-600 text-white'
                      : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="space-y-1">
              {filteredFonts.slice(0, q ? filteredFonts.length : fontVisibleCount).map((f) => {
                const active = selectedLayer?.style.fontFamily === f.id;
                const fav = isFavorite('fonts', f.id);
                return (
                  <div
                    key={f.id}
                    className={`flex items-center justify-between rounded-md border px-2.5 py-1.5 transition-colors ${
                      active
                        ? 'border-blue-500 bg-blue-600/12'
                        : 'border-studio-border bg-studio-surface hover:border-blue-500/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onApplyFont(f.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div
                        className="truncate text-sm text-studio-text"
                        style={{ fontFamily: f.cssFamily }}
                      >
                        {f.label}
                      </div>
                      <div className="text-[10px] text-studio-muted">
                        {STUDIO_FONT_CATEGORY_LABELS[f.category]}
                        {f.bundled ? ' · Embutida' : ' · Sistema'}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFav('fonts', f.id)}
                      className={`ml-1 shrink-0 p-1 ${
                        fav ? 'text-amber-400' : 'text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      <Star className={`h-3 w-3 ${fav ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                );
              })}
              {!q && filteredFonts.length > fontVisibleCount && (
                <button
                  type="button"
                  onClick={() => setFontVisibleCount((c) => c + 48)}
                  className="mt-1.5 w-full rounded-md border border-studio-border bg-studio-surface py-1.5 text-[11px] font-medium text-blue-500 hover:border-blue-500"
                >
                  Mostrar mais fontes ({filteredFonts.length - fontVisibleCount} restantes)
                </button>
              )}
            </div>
          </>
        )}

        {textSub === 'pairings' && (
          <div className="space-y-1.5">
            <p className="text-[10px] text-studio-muted">
              Aplica título, subtítulo e selo em harmonia com 1 clique.
            </p>
            {filteredPairings.map((fp) => (
              <button
                key={fp.id}
                type="button"
                onClick={() => onApplyFontPairing(fp)}
                className="w-full rounded-md border border-studio-border bg-studio-surface px-2.5 py-2 text-left transition-colors hover:border-blue-500"
              >
                <div
                  className="truncate text-sm font-bold text-studio-text"
                  style={{ fontFamily: resolveStudioFontCss(fp.headline) }}
                >
                  {fp.name}
                </div>
                <div
                  className="mt-0.5 truncate text-[11px] text-studio-muted"
                  style={{ fontFamily: resolveStudioFontCss(fp.subtitle) }}
                >
                  {fp.mood}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TAB: ELEMENTOS (11 Blocos Ao Vivo + 196+ Vetores SVG 4K Offline)
  // ═══════════════════════════════════════════════════════════════════════════
  const SHAPE_QUICK_SOLID: Array<{ id: StudioShapeVariant; label: string }> = [
    { id: 'square', label: 'Quadrado' },
    { id: 'rect', label: 'Retângulo' },
    { id: 'circle', label: 'Círculo' },
    { id: 'pill-frame', label: 'Pílula' },
    { id: 'arch', label: 'Arco / Portal' },
    { id: 'triangle', label: 'Triângulo' },
    { id: 'diamond', label: 'Losango' },
    { id: 'pentagon', label: 'Pentágono' },
    { id: 'hexagon', label: 'Hexágono' },
    { id: 'octagon', label: 'Octógono' },
    { id: 'star', label: 'Estrela' },
    { id: 'cross', label: 'Cruz' },
    { id: 'ribbon', label: 'Fita' },
    { id: 'line', label: 'Linha' },
  ];

  const SHAPE_QUICK_OUTLINE: Array<{ id: StudioShapeVariant; label: string }> = [
    { id: 'square-outline', label: 'Quadrado vazado' },
    { id: 'rect-outline', label: 'Retângulo vazado' },
    { id: 'rounded-outline', label: 'Arredondado vazado' },
    { id: 'ring', label: 'Círculo vazado' },
    { id: 'pill-outline', label: 'Pílula vazada' },
    { id: 'arch-outline', label: 'Arco vazado' },
    { id: 'triangle-outline', label: 'Triângulo vazado' },
    { id: 'diamond-outline', label: 'Losango vazado' },
    { id: 'hexagon-outline', label: 'Hexágono vazado' },
    { id: 'double-frame', label: 'Moldura dupla' },
    { id: 'corner-frame', label: 'Cantoneiras' },
  ];

  const renderShapeGlyph = (id: StudioShapeVariant) => {
    const stroke = '#60a5fa';
    const fill = '#3b82f6';
    switch (id) {
      case 'square':
        return <div className="h-7 w-7 bg-blue-500" />;
      case 'rect':
        return <div className="h-5 w-9 rounded-[3px] bg-blue-500" />;
      case 'circle':
        return <div className="h-7 w-7 rounded-full bg-blue-500" />;
      case 'pill-frame':
        return <div className="h-5 w-9 rounded-full bg-blue-500" />;
      case 'arch':
        return <div className="h-8 w-6 rounded-t-full bg-blue-500" />;
      case 'line':
        return <div className="h-1 w-9 rounded-full bg-blue-500" />;
      case 'square-outline':
        return <div className="h-7 w-7 border-2 border-white" />;
      case 'rect-outline':
        return <div className="h-5 w-9 border-2 border-white" />;
      case 'rounded-outline':
        return <div className="h-7 w-7 rounded-md border-2 border-white" />;
      case 'ring':
        return <div className="h-7 w-7 rounded-full border-2 border-white" />;
      case 'pill-outline':
        return <div className="h-5 w-9 rounded-full border-2 border-white" />;
      case 'double-frame':
        return (
          <div className="flex h-7 w-9 items-center justify-center border border-white p-1">
            <div className="h-full w-full border border-white/80" />
          </div>
        );
      default:
        return (
          <svg viewBox="0 0 100 100" className="h-7 w-7" fill="none">
            {id === 'triangle' && <polygon points="50,8 94,92 6,92" fill={fill} />}
            {id === 'diamond' && <polygon points="50,6 94,50 50,94 6,50" fill={fill} />}
            {id === 'pentagon' && <polygon points="50,6 95,40 78,94 22,94 5,40" fill={fill} />}
            {id === 'hexagon' && <polygon points="25,8 75,8 96,50 75,92 25,92 4,50" fill={fill} />}
            {id === 'octagon' && <polygon points="30,6 70,6 94,30 94,70 70,94 30,94 6,70 6,30" fill={fill} />}
            {id === 'star' && (
              <polygon
                points="50,4 62,36 96,38 69,59 79,94 50,73 21,94 31,59 4,38 38,36"
                fill={fill}
              />
            )}
            {id === 'cross' && (
              <polygon
                points="34,6 66,6 66,34 94,34 94,66 66,66 66,94 34,94 34,66 6,66 6,34 34,34"
                fill={fill}
              />
            )}
            {id === 'ribbon' && (
              <polygon points="4,22 96,22 86,50 96,78 4,78 14,50" fill={fill} />
            )}
            {id === 'arch-outline' && (
              <path d="M 14,92 L 14,48 A 36,38 0 0 1 86,48 L 86,92 Z" stroke="#ffffff" strokeWidth="7" strokeLinejoin="round" />
            )}
            {id === 'triangle-outline' && (
              <polygon points="50,10 92,90 8,90" stroke="#ffffff" strokeWidth="7" strokeLinejoin="round" />
            )}
            {id === 'diamond-outline' && (
              <polygon points="50,8 92,50 50,92 8,50" stroke="#ffffff" strokeWidth="7" strokeLinejoin="round" />
            )}
            {id === 'hexagon-outline' && (
              <polygon points="26,10 74,10 94,50 74,90 26,90 6,50" stroke="#ffffff" strokeWidth="7" strokeLinejoin="round" />
            )}
            {id === 'corner-frame' && (
              <g stroke={stroke} strokeWidth="8" strokeLinecap="square">
                <path d="M 10,34 L 10,10 L 34,10" />
                <path d="M 66,10 L 90,10 L 90,34" />
                <path d="M 90,66 L 90,90 L 66,90" />
                <path d="M 34,90 L 10,90 L 10,66" />
              </g>
            )}
          </svg>
        );
    }
  };

  const elemSubTabs: Array<{ id: ElemSubTab; label: string }> = [
    { id: 'live', label: 'Ao Vivo' },
    { id: 'shapes', label: `Formas (${SHAPE_QUICK_SOLID.length + SHAPE_QUICK_OUTLINE.length})` },
    { id: 'fx', label: `Luz, Fumaça & Sombras (${Object.keys(STUDIO_FX_VARIANT_META).length})` },
    { id: 'all', label: `Todos (${STUDIO_GRAPHICS.length})` },
    { id: 'cristaos', label: 'Cristãos' },
    { id: 'selos', label: 'Selos & Fitas' },
    { id: 'botanico', label: 'Botânico' },
    { id: 'redes', label: 'Redes & Avisos' },
    { id: 'abstratos', label: 'Abstratos' },
    { id: 'molduras', label: 'Molduras' },
    { id: 'divisores', label: 'Divisores' },
    { id: 'formas', label: 'Vetores' },
  ];

  const fxAllKeys = Object.keys(STUDIO_FX_VARIANT_META) as StudioFxLayerVariant[];
  const filteredFxKeys =
    fxCat === 'all' ? fxAllKeys : fxAllKeys.filter((v) => STUDIO_FX_VARIANT_META[v].category === fxCat);

  const fxCategories: Array<{ id: 'all' | 'flare' | 'smoke' | 'shadow' | 'particles'; label: string }> = [
    { id: 'all', label: 'Todos' },
    { id: 'flare', label: 'Flares' },
    { id: 'smoke', label: 'Fumaça' },
    { id: 'shadow', label: 'Sombras' },
    { id: 'particles', label: 'Partículas' },
  ];

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap gap-1">
        {elemSubTabs.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setElemSub(s.id);
              setOnlyFavs(false);
            }}
            className={`rounded px-2 py-1 text-[10px] font-medium whitespace-nowrap transition-colors ${
              elemSub === s.id
                ? 'bg-blue-600 text-white'
                : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {elemSub === 'live' ? (
        <div className="grid grid-cols-2 gap-1.5">
          {LIVE_BLOCKS.map(({ kind, label, icon: Icon }) => (
            <button
              key={kind}
              type="button"
              onClick={() => onAddBlock(kind)}
              className="flex flex-col items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-2 py-3 text-xs font-medium text-studio-body transition-colors hover:border-blue-500 hover:text-studio-text"
            >
              <Icon className="h-4 w-4 text-blue-500" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      ) : elemSub === 'shapes' ? (
        <div className="space-y-3">
          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
              Vazadas (somente a borda)
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {SHAPE_QUICK_OUTLINE.map((sh) => (
                <button
                  key={sh.id}
                  type="button"
                  onClick={() => (onAddShapeVariant ? onAddShapeVariant(sh.id, sh.label) : onAddBlock('shape'))}
                  className="flex flex-col items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-1.5 py-2.5 text-center transition-colors hover:border-blue-500"
                >
                  <div className="flex h-9 w-full items-center justify-center rounded bg-zinc-950/90">
                    {renderShapeGlyph(sh.id)}
                  </div>
                  <span className="w-full truncate text-[10px] font-medium text-studio-body">
                    {sh.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
              Sólidas / Preenchidas
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {SHAPE_QUICK_SOLID.map((sh) => (
                <button
                  key={sh.id}
                  type="button"
                  onClick={() => (onAddShapeVariant ? onAddShapeVariant(sh.id, sh.label) : onAddBlock('shape'))}
                  className="flex flex-col items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-1.5 py-2.5 text-center transition-colors hover:border-blue-500"
                >
                  <div className="flex h-9 w-full items-center justify-center rounded bg-zinc-950/90">
                    {renderShapeGlyph(sh.id)}
                  </div>
                  <span className="w-full truncate text-[10px] font-medium text-studio-body">
                    {sh.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : elemSub === 'fx' ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1">
            {fxCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFxCat(cat.id)}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-colors ${
                  fxCat === cat.id
                    ? 'bg-amber-500 text-zinc-950'
                    : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-studio-muted">
            Flares ópticos, fumaças coloridas, sombras e partículas 100% offline. Clique para adicionar ao palco.
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {filteredFxKeys.map((variant) => {
              const meta = STUDIO_FX_VARIANT_META[variant];
              const isShadow = meta.category === 'shadow';
              const isSmoke = meta.category === 'smoke';
              const isBlackSmoke = variant === 'smoke-black';
              const previewBg = isShadow
                ? variant === 'top-vignette'
                  ? `linear-gradient(to bottom, ${meta.defaultColor} 0%, ${meta.defaultColor}aa 48%, #475569 100%)`
                  : variant === 'side-shadow-left'
                    ? `linear-gradient(to right, ${meta.defaultColor} 0%, ${meta.defaultColor}aa 48%, #475569 100%)`
                    : variant === 'side-shadow-right'
                      ? `linear-gradient(to left, ${meta.defaultColor} 0%, ${meta.defaultColor}aa 48%, #475569 100%)`
                      : variant === 'radial-shadow'
                        ? `radial-gradient(circle, #64748b 25%, ${meta.defaultColor}ee 85%, ${meta.defaultColor} 100%)`
                        : `linear-gradient(to top, ${meta.defaultColor} 0%, ${meta.defaultColor}aa 48%, #475569 100%)`
                : isSmoke
                  ? isBlackSmoke
                    ? 'radial-gradient(ellipse 65% 60% at 32% 76%, #050507 0%, #18181b88 55%, #52525b 100%)'
                    : `radial-gradient(ellipse 58% 48% at 34% 72%, ${meta.defaultColor}cc 0%, transparent 72%), radial-gradient(ellipse 54% 46% at 68% 76%, ${meta.defaultColor}aa 0%, transparent 74%), #070b14`
                  : variant === 'flare-prism'
                    ? `radial-gradient(circle at 22% 28%, ${meta.defaultColor}cc 0%, transparent 56%), radial-gradient(circle at 80% 76%, #38bdf8cc 0%, transparent 58%), #050811`
                    : variant === 'flare-duo-stage'
                      ? `linear-gradient(145deg, ${meta.defaultColor}bb 0%, transparent 52%), linear-gradient(215deg, #f59e0baa 0%, transparent 52%), #050811`
                      : variant === 'flare-ring-halo'
                        ? `radial-gradient(circle, #ffffff 0%, ${meta.defaultColor}55 24%, transparent 44%), radial-gradient(circle, transparent 48%, ${meta.defaultColor}cc 55%, transparent 64%), #050811`
                        : `radial-gradient(circle at 50% 55%, ${meta.defaultColor}aa 0%, ${meta.defaultColor}33 44%, #050811 90%)`;

              const catLabel =
                meta.category === 'flare'
                  ? 'Luz / Flare'
                  : meta.category === 'smoke'
                    ? 'Fumaça'
                    : meta.category === 'shadow'
                      ? 'Sombra'
                      : 'Partículas';
              return (
                <button
                  key={variant}
                  type="button"
                  onClick={() => (onAddEffect ? onAddEffect(variant) : onAddBlock('effect'))}
                  className="group overflow-hidden rounded-lg border border-studio-border bg-studio-surface text-left transition-colors hover:border-blue-500"
                >
                  <div
                    className="relative flex h-14 items-center justify-center overflow-hidden bg-slate-950"
                    style={{ background: previewBg }}
                  >
                    {meta.category === 'flare' && <Sparkles className="h-4 w-4 text-white drop-shadow" />}
                    {meta.category === 'particles' && (
                      <div className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-white/90 blur-[1px]" />
                        <span className="h-3 w-3 rounded-full opacity-80 blur-[1.5px]" style={{ backgroundColor: meta.defaultColor }} />
                        <span className="h-1.5 w-1.5 rounded-full bg-white/80" />
                      </div>
                    )}
                  </div>
                  <div className="px-2 py-1.5">
                    <div className="truncate text-[11px] font-semibold text-studio-text">
                      {meta.label}
                    </div>
                    <div className="truncate text-[10px] text-studio-muted">
                      {catLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          <SearchAndFavBar
            query={query}
            onQueryChange={setQuery}
            onlyFavs={onlyFavs}
            onToggleFavs={() => setOnlyFavs((v) => !v)}
            favCount={favorites.graphics.length}
            placeholder={`Buscar em ${STUDIO_GRAPHICS.length} vetores, selos e ícones...`}
          />

          {filteredGraphics.length === 0 ? (
            <p className="py-6 text-center text-xs text-studio-muted">
              Nenhum vetor encontrado para esse filtro.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {filteredGraphics.map((item) => {
                const fav = isFavorite('graphics', item.id);
                return (
                  <div
                    key={item.id}
                    className="group relative flex flex-col overflow-hidden rounded-md border border-studio-border bg-studio-surface hover:border-blue-500"
                  >
                    <button
                      type="button"
                      onClick={() => onAddGraphic(item.id)}
                      title={item.name}
                      className="flex flex-col items-center p-2 text-center"
                    >
                      <div className="flex h-11 w-full items-center justify-center text-studio-text group-hover:text-blue-500">
                        <svg
                          viewBox={item.viewBox}
                          className="max-h-10 max-w-full"
                          preserveAspectRatio="xMidYMid meet"
                          dangerouslySetInnerHTML={{ __html: sanitizeInlineSvgMarkup(item.svg) }}
                        />
                      </div>
                      <span className="mt-1 w-full truncate text-[9px] text-studio-muted">
                        {item.name}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFav('graphics', item.id)}
                      className={`absolute right-0.5 top-0.5 rounded p-0.5 ${
                        fav
                          ? 'text-amber-400'
                          : 'text-studio-muted opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      <Star className={`h-2.5 w-2.5 ${fav ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
