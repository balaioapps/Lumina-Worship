import { useMemo, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  ChevronDown,
  ChevronUp,
  ChevronsDown,
  ChevronsUp,
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  Italic,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  Move,
  Paintbrush,
  Palette,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  Sliders,
  Sparkles,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  Unlock,
  Upload,
  UserRound,
  WrapText,
  X,
} from 'lucide-react';
import {
  STUDIO_FONTS,
  STUDIO_FONT_CATEGORY_LABELS,
  resolveStudioFontCss,
  type StudioFontCategory,
} from '../../data/studioFonts';
import { StudioTextAccentEditor } from '../studio/StudioTextAccentEditor';
import { StudioImageEnhancePanel } from '../studio/StudioImageEnhancePanel';
import { StudioTypographyEnhancements } from '../studio/StudioTypographyEnhancements';
import {
  applyCopiedStyleToLayer,
  copyLayerStyle,
  useStyleClipboard,
} from '../../lib/studioStyleClipboard';
import {
  STUDIO_FONT_LABELS,
  type StudioArt,
  type StudioClipMaskType,
  type StudioFontFamily,
  type StudioLayer,
} from '../../types/studio';
import { StudioLayerThumbnail } from '../studio/StudioLayerThumbnail';
import { detectFontGlyphIssue } from '../../lib/studioFontCoverage';
import { MobileColorSheet, MobileEffectsSheet } from './MobileStudioPickers';
import { MobileCutoutMaskSheetContent, MobilePositionSheetContent } from './MobileStudioCanvaSheets';

type FontFilterTab = 'used' | 'psd' | StudioFontCategory;
type LayerFilterTab = 'all' | 'text' | 'image';

const SWASH_SENSITIVE_FONTS = new Set<string>([
  'dirtyline',
  'great-vibes',
  'alex-brush',
  'script',
  'pacifico',
]);

const PSD_ORIGINAL_FONT_IDS = new Set<string>([
  'tusker-4800',
  'tusker-narrow',
  'tusker-wide',
  'akhand',
  'monument',
  'stretch-pro',
  'dirtyline',
  'komika-title',
  'gotham',
  'urbane',
  'myriad-pro',
  'vogue',
  'classy-vogue',
  'perpetua',
]);

export type InlineEditorTab =
  | 'text'
  | 'font'
  | 'color'
  | 'effects'
  | 'layers'
  | 'position'
  | 'cutout'
  | 'enhance'
  | 'adjust';

interface MobileInlineEditorWorkbenchProps {
  art: StudioArt;
  selectedLayer: StudioLayer;
  activeTab: InlineEditorTab | null;
  onChangeTab: (tab: InlineEditorTab | null) => void;
  onCloseSelection: () => void;
  onSelectLayer: (layerId: string) => void;
  onUpdateLayer: (
    layerId: string,
    updater: (layer: StudioLayer) => StudioLayer,
    commit?: boolean
  ) => void;
  onEnsureEditableText: (layerId: string) => void;
  onRestorePsdVisual?: (layerId: string) => void;
  onRestorePsdStyle?: (layerId: string) => void;
  onDuplicateLayer: (layerId: string) => void;
  onDeleteLayer: (layerId: string) => void;
  onReorderLayer: (layerId: string, direction: 'up' | 'down') => void;
  onMoveLayerExtreme?: (layerId: string, target: 'front' | 'back') => void;
  onAlignLayer: (
    layerId: string,
    action:
      | 'center-h'
      | 'center-v'
      | 'center-both'
      | 'align-left'
      | 'align-right'
      | 'align-top'
      | 'align-bottom'
  ) => void;
  onNudgeLayer: (layerId: string, dx: number, dy: number) => void;
  onScaleDelta: (deltaPct: number) => void;
  onRotateDelta: (deltaDeg: number) => void;
  onResetRotation: () => void;
  onSetClipMask: (mask: StudioClipMaskType) => void;
  onOpenFullFontPicker: () => void;
  onOpenSpeakerSwap: () => void;
  onOpenMediaForLayer: () => void;
  onOpenCutoutBrush?: () => void;
  colorTarget: 'text' | 'bg' | 'accent' | 'border';
  onChangeColorTarget: (target: 'text' | 'bg' | 'accent' | 'border') => void;
  onOpenLayerStackPicker: () => void;
  showAllEffects: boolean;
  onToggleShowAllEffects: (show: boolean) => void;
  documentColors?: string[];
}

const GRADIENT_PRESETS: Array<{ label: string; colors: [string, string]; angle: number }> = [
  { label: 'Ouro', colors: ['#FDE68A', '#D97706'], angle: 135 },
  { label: 'Rosa', colors: ['#F9A8D4', '#A855F7'], angle: 120 },
  { label: 'Ciano', colors: ['#67E8F9', '#2563EB'], angle: 120 },
  { label: 'Fogo', colors: ['#FDBA74', '#E11D48'], angle: 135 },
];

const QUICK_EFFECT_PRESETS: Array<{
  id: string;
  label: string;
  apply: (l: StudioLayer) => StudioLayer;
}> = [
  {
    id: 'clean',
    label: 'Limpo',
    apply: (l) => ({
      ...l,
      style: {
        ...l.style,
        textShadow: false,
        textShadowStyle: 'none',
        textStrokeWidth: 0,
        textGlowSize: 0,
        textGradient: null,
        textEffect: 'none',
        textMetalStyle: 'none',
        bgOpacity: 0,
      },
    }),
  },
  {
    id: 'shadow',
    label: 'Sombra',
    apply: (l) => ({
      ...l,
      style: {
        ...l.style,
        textShadow: true,
        textShadowStyle: 'soft',
        textShadowColor: '#000000',
        textShadowOpacity: 0.7,
        textShadowBlur: 12,
        textShadowOffsetX: 0,
        textShadowOffsetY: 5,
      },
    }),
  },
  {
    id: 'stroke',
    label: 'Borda',
    apply: (l) => ({
      ...l,
      style: {
        ...l.style,
        textStrokeWidth: Math.max(2, l.style.textStrokeWidth ?? 0),
        textStrokeColor: l.style.textStrokeColor || '#000000',
      },
    }),
  },
  {
    id: 'neon',
    label: 'Neon',
    apply: (l) => ({
      ...l,
      style: {
        ...l.style,
        textShadow: true,
        textShadowStyle: 'neon',
        textGlowColor: l.style.color && l.style.color !== '#FFFFFF' ? l.style.color : '#38BDF8',
        textGlowSize: 18,
      },
    }),
  },
  {
    id: '3d',
    label: '3D',
    apply: (l) => ({
      ...l,
      style: {
        ...l.style,
        textShadow: true,
        textShadowStyle: '3d',
      },
    }),
  },
  {
    id: 'bar',
    label: 'Tarja',
    apply: (l) => ({
      ...l,
      style: {
        ...l.style,
        bgColor: l.style.bgColor || '#000000',
        bgOpacity: Math.max(0.7, l.style.bgOpacity ?? 0),
        borderRadius: l.style.borderRadius ?? 12,
        paddingCqw: l.style.paddingCqw ?? 1.8,
      },
    }),
  },
];

function getLayerTypeLabel(layer: StudioLayer): string {
  if (layer.psdTextData) return 'Texto PSD';
  switch (layer.kind) {
    case 'text':
      return 'Texto';
    case 'badge':
      return 'Selo';
    case 'image':
      return 'Imagem';
    case 'shape':
      return 'Forma';
    case 'countdown':
      return 'Contagem';
    case 'agenda':
      return 'Agenda';
    case 'ticker':
      return 'Letreiro';
    case 'pix-qr':
      return 'PIX QR';
    case 'instagram-qr':
      return 'Instagram';
    default:
      return 'Item';
  }
}

export function MobileInlineEditorWorkbench({
  art,
  selectedLayer,
  activeTab,
  onChangeTab,
  onCloseSelection,
  onSelectLayer,
  onUpdateLayer,
  onEnsureEditableText,
  onRestorePsdVisual,
  onRestorePsdStyle,
  onDuplicateLayer,
  onDeleteLayer,
  onReorderLayer,
  onMoveLayerExtreme,
  onAlignLayer,
  onNudgeLayer,
  onScaleDelta,
  onRotateDelta,
  onResetRotation,
  onSetClipMask,
  onOpenFullFontPicker,
  onOpenSpeakerSwap,
  onOpenMediaForLayer,
  onOpenCutoutBrush,
  colorTarget,
  onChangeColorTarget,
  onOpenLayerStackPicker,
  showAllEffects,
  onToggleShowAllEffects,
  documentColors = [],
}: MobileInlineEditorWorkbenchProps) {
  const [fontFilter, setFontFilter] = useState('');
  const [fontCategoryTab, setFontCategoryTab] = useState<FontFilterTab>('psd');
  const [layerFilter, setLayerFilter] = useState<LayerFilterTab>('all');
  const copiedStyle = useStyleClipboard();
  const [layerSearch, setLayerSearch] = useState('');
  const [panelHeightMode, setPanelHeightMode] = useState<'balanced' | 'tall'>('balanced');

  const isTextLike =
    selectedLayer.kind === 'text' ||
    selectedLayer.kind === 'badge' ||
    Boolean(selectedLayer.psdTextData);
  const isImageLike = selectedLayer.kind === 'image' && !selectedLayer.psdTextData;

  const layersOrdered = useMemo(
    () => [...art.layers].sort((a, b) => b.zIndex - a.zIndex),
    [art.layers]
  );

  const filteredLayers = useMemo(() => {
    const q = layerSearch.trim().toLowerCase();
    return layersOrdered.filter((layer) => {
      const layerIsText =
        layer.kind === 'text' || layer.kind === 'badge' || Boolean(layer.psdTextData);
      const layerIsImage =
        (layer.kind === 'image' && !layer.psdTextData) || layer.kind === 'video';
      if (layerFilter === 'text' && !layerIsText) return false;
      if (layerFilter === 'image' && !layerIsImage) return false;
      if (q) {
        const hay = `${layer.name || ''} ${layer.text || ''} ${getLayerTypeLabel(layer)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [layersOrdered, layerFilter, layerSearch]);

  const usedFontIds = useMemo(() => {
    const ids = new Set<string>();
    for (const l of art.layers) {
      const f = l.style.fontFamily || l.psdTextData?.style?.fontFamily;
      if (f) ids.add(f);
    }
    return ids;
  }, [art.layers]);

  const quickFonts = useMemo(() => {
    const q = fontFilter.trim().toLowerCase();
    if (q) {
      return STUDIO_FONTS.filter(
        (f) =>
          f.label.toLowerCase().includes(q) ||
          f.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    if (fontCategoryTab === 'used') {
      const used = STUDIO_FONTS.filter((f) => usedFontIds.has(f.id));
      return used.length > 0 ? used : STUDIO_FONTS.filter((f) => f.bundled);
    }
    if (fontCategoryTab === 'psd') {
      return STUDIO_FONTS.filter((f) => PSD_ORIGINAL_FONT_IDS.has(f.id));
    }
    return STUDIO_FONTS.filter((f) => f.category === fontCategoryTab);
  }, [fontFilter, fontCategoryTab, usedFontIds]);

  const tabs: Array<{ id: InlineEditorTab; label: string; icon: typeof Type }> = useMemo(() => {
    if (isTextLike) {
      return [
        { id: 'text', label: 'Texto', icon: Type },
        { id: 'font', label: 'Fonte', icon: WrapText },
        { id: 'color', label: 'Cor', icon: Palette },
        { id: 'effects', label: 'Efeitos', icon: Sparkles },
        { id: 'layers', label: 'Camadas', icon: Layers },
        { id: 'position', label: 'Posição', icon: Move },
      ];
    }
    if (isImageLike) {
      return [
        { id: 'cutout', label: 'Remover fundo', icon: Scissors },
        { id: 'enhance', label: 'Melhorar', icon: Sparkles },
        { id: 'effects', label: 'Efeitos', icon: Palette },
        { id: 'layers', label: 'Camadas', icon: Layers },
        { id: 'position', label: 'Posição', icon: Move },
        { id: 'adjust', label: 'Ajustes', icon: Sliders },
      ];
    }
    return [
      { id: 'color', label: 'Cor', icon: Palette },
      { id: 'effects', label: 'Efeitos', icon: Sparkles },
      { id: 'layers', label: 'Camadas', icon: Layers },
      { id: 'position', label: 'Posição', icon: Move },
      { id: 'adjust', label: 'Ajustes', icon: Sliders },
    ];
  }, [isTextLike, isImageLike]);

  const currentTabValid = activeTab && tabs.some((t) => t.id === activeTab);
  const resolvedTab = currentTabValid ? activeTab : null;
  const isExpanded = Boolean(resolvedTab);

  const handleTabPress = (tabId: InlineEditorTab) => {
    if (resolvedTab === tabId) {
      onChangeTab(null);
      return;
    }
    if (
      isTextLike &&
      selectedLayer.psdTextData &&
      selectedLayer.kind === 'image' &&
      (tabId === 'text' || tabId === 'font' || tabId === 'color' || tabId === 'effects')
    ) {
      onEnsureEditableText(selectedLayer.id);
    }
    if (tabId === 'color') {
      if (isTextLike) onChangeColorTarget('text');
      else if (selectedLayer.kind === 'shape') onChangeColorTarget('bg');
    }
    onChangeTab(tabId);
  };

  const activeFontId = (selectedLayer.style.fontFamily ||
    selectedLayer.psdTextData?.style?.fontFamily ||
    'sans') as StudioFontFamily;
  const activeFontLabel = STUDIO_FONT_LABELS[activeFontId] || 'Plus Jakarta Sans';
  const currentTextValue = selectedLayer.text ?? selectedLayer.psdTextData?.text ?? '';
  const hasShadow =
    Boolean(selectedLayer.style.textShadow) ||
    (selectedLayer.style.textShadowStyle && selectedLayer.style.textShadowStyle !== 'none');
  const hasStroke = (selectedLayer.style.textStrokeWidth ?? 0) > 0;
  const hasGradient = Array.isArray(selectedLayer.style.textGradient) && selectedLayer.style.textGradient.length >= 2;
  const gradColors: [string, string] = hasGradient
    ? [selectedLayer.style.textGradient![0], selectedLayer.style.textGradient![1]]
    : ['#F9A8D4', '#A855F7'];

  return (
    <div className="flex shrink-0 flex-col border-t border-studio-border bg-studio-surface pb-[env(safe-area-inset-bottom)]">
      {/* Rich Horizontal Contextual Ribbon */}
      <div className="flex h-[58px] shrink-0 items-center gap-1 overflow-x-auto px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button
          type="button"
          onClick={onCloseSelection}
          aria-label="Concluir seleção"
          title="Concluir"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-studio-border bg-studio-bg text-studio-text transition-transform active:scale-95"
        >
          <X className="h-5 w-5" />
        </button>

        {isImageLike && (
          <button
            type="button"
            onClick={onOpenSpeakerSwap}
            className="flex min-h-[46px] min-w-[54px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl bg-blue-600/12 px-2 text-[11px] font-semibold text-blue-600 dark:text-blue-400 active:scale-[0.97]"
          >
            <UserRound className="h-[17px] w-[17px]" />
            <span className="whitespace-nowrap">Trocar</span>
          </button>
        )}

        <div className="mx-0.5 h-7 w-px shrink-0 bg-studio-border" />

        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = resolvedTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabPress(tab.id)}
              className={`flex min-h-[46px] min-w-[56px] flex-1 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] transition-colors ${
                active
                  ? 'bg-blue-600 font-semibold text-white'
                  : 'font-medium text-studio-text active:bg-studio-elevated'
              }`}
            >
              <Icon className="h-[17px] w-[17px]" />
              <span className="whitespace-nowrap">
                {tab.id === 'layers' ? `Camadas ${art.layers.length}` : tab.label}
              </span>
            </button>
          );
        })}

        <div className="mx-0.5 h-7 w-px shrink-0 bg-studio-border" />

        <button
          type="button"
          onClick={() => onDuplicateLayer(selectedLayer.id)}
          aria-label="Duplicar camada"
          title="Duplicar"
          className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
        >
          <Copy className="h-[17px] w-[17px]" />
        </button>
        <button
          type="button"
          onClick={() => onDeleteLayer(selectedLayer.id)}
          aria-label="Excluir camada"
          title="Excluir"
          className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-rose-500 transition-colors hover:bg-rose-500/10"
        >
          <Trash2 className="h-[17px] w-[17px]" />
        </button>
        <button
          type="button"
          onClick={() => onChangeTab(isExpanded ? null : tabs[0].id)}
          aria-label={isExpanded ? 'Recolher painel' : 'Expandir painel'}
          title={isExpanded ? 'Recolher' : 'Expandir'}
          className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-studio-text transition-colors hover:bg-studio-elevated"
        >
          {isExpanded ? <ChevronDown className="h-5 w-5" /> : <ChevronUp className="h-5 w-5" />}
        </button>
      </div>

      {/* Expandable Balanced Inline Inspector (never overlays canvas!) */}
      {isExpanded && resolvedTab && (
        <div
          className={`flex flex-col border-t border-studio-border bg-studio-bg transition-[height] duration-150 ${
            panelHeightMode === 'tall'
              ? 'h-[clamp(310px,58dvh,520px)]'
              : 'h-[clamp(240px,43dvh,390px)]'
          }`}
        >
          {/* Thin Panel Sub-Header */}
          <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-studio-border px-3.5">
            <div className="flex min-w-0 items-center gap-1.5 text-xs">
              <span className="truncate font-semibold text-studio-text">{selectedLayer.name}</span>
              <span aria-hidden="true" className="text-studio-muted">
                ·
              </span>
              <span className="shrink-0 text-studio-muted">{getLayerTypeLabel(selectedLayer)}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setPanelHeightMode((m) => (m === 'balanced' ? 'tall' : 'balanced'))
                }
                aria-label={panelHeightMode === 'tall' ? 'Altura equilibrada' : 'Ampliar painel'}
                className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
              >
                {panelHeightMode === 'tall' ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                <span className="whitespace-nowrap">
                  {panelHeightMode === 'tall' ? 'Médio' : 'Alto'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTab(null)}
                className="flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
              >
                <span className="whitespace-nowrap">Recolher</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Scrollable Tab Content */}
          <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3">
            {/* ═══ TAB: TEXTO COMPLETO ═══ */}
            {resolvedTab === 'text' && isTextLike && (
              <div className="space-y-3.5">
                <textarea
                  rows={2}
                  value={currentTextValue}
                  placeholder="Digite o texto aqui..."
                  onChange={(e) => {
                    const nextText = e.target.value;
                    onUpdateLayer(
                      selectedLayer.id,
                      (l) => ({
                        ...l,
                        text: nextText,
                        name: nextText.split('\n')[0]?.trim().slice(0, 32) || l.name,
                      }),
                      false
                    );
                  }}
                  onBlur={() => onUpdateLayer(selectedLayer.id, (l) => l, true)}
                  className="w-full resize-none rounded-xl border border-studio-border bg-studio-surface px-3 py-2 text-sm text-studio-text outline-none focus:border-blue-500"
                />

                {/* Active font + color quick row */}
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeTab('font')}
                    className="flex min-h-[44px] min-w-0 items-center justify-between gap-2 rounded-xl border border-studio-border bg-studio-surface px-3 text-left transition-colors active:bg-studio-elevated"
                  >
                    <span
                      className="truncate text-sm font-medium text-studio-text"
                      style={{ fontFamily: resolveStudioFontCss(activeFontId) }}
                    >
                      {activeFontLabel}
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-blue-600 dark:text-blue-400">
                      Fonte
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeColorTarget('text');
                      onChangeTab('color');
                    }}
                    aria-label="Trocar cor do texto"
                    className="flex min-h-[44px] items-center gap-2 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text active:bg-studio-elevated"
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-black/15 dark:border-white/25"
                      style={{ backgroundColor: selectedLayer.style.color || '#FFFFFF' }}
                    />
                    <span>Cor</span>
                  </button>
                </div>

                {/* Safe PSD Revert Controls */}
                {(selectedLayer.psdOriginSnapshot || selectedLayer.psdTextData) && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-studio-border pt-2.5">
                    {selectedLayer.psdOriginSnapshot && onRestorePsdVisual && (
                      <button
                        type="button"
                        onClick={() => onRestorePsdVisual(selectedLayer.id)}
                        className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-blue-600 dark:text-blue-400 active:bg-studio-elevated"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span className="whitespace-nowrap">Restaurar visual PSD</span>
                      </button>
                    )}
                    {onRestorePsdStyle && (
                      <button
                        type="button"
                        onClick={() => onRestorePsdStyle(selectedLayer.id)}
                        className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-medium text-studio-text active:bg-studio-elevated"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span className="whitespace-nowrap">Resetar estilo original</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Smart Case Selector + Swash Safeguard */}
                <div className="space-y-1.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLayer(
                          selectedLayer.id,
                          (l) => ({
                            ...l,
                            style: { ...l.style, uppercase: false },
                          }),
                          true
                        )
                      }
                      className={`flex h-10 items-center justify-center rounded-xl border text-xs font-medium transition-colors ${
                        !selectedLayer.style.uppercase
                          ? 'border-blue-500 bg-blue-600 text-white font-semibold'
                          : 'border-studio-border bg-studio-surface text-studio-text'
                      }`}
                    >
                      Original
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLayer(
                          selectedLayer.id,
                          (l) => ({
                            ...l,
                            style: { ...l.style, uppercase: true },
                          }),
                          true
                        )
                      }
                      className={`flex h-10 items-center justify-center rounded-xl border text-xs font-semibold transition-colors ${
                        selectedLayer.style.uppercase
                          ? 'border-blue-500 bg-blue-600 text-white'
                          : 'border-studio-border bg-studio-surface text-studio-text'
                      }`}
                    >
                      MAIÚSCULAS
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const baseText = selectedLayer.text ?? selectedLayer.psdTextData?.text ?? '';
                        onUpdateLayer(
                          selectedLayer.id,
                          (l) => ({
                            ...l,
                            text: baseText.toLowerCase(),
                            style: { ...l.style, uppercase: false },
                          }),
                          true
                        );
                      }}
                      className="flex h-10 items-center justify-center rounded-xl border border-studio-border bg-studio-surface text-xs font-medium text-studio-text active:bg-studio-elevated"
                    >
                      minúsculas
                    </button>
                  </div>
                  {selectedLayer.style.uppercase && SWASH_SENSITIVE_FONTS.has(activeFontId) && (
                    <p className="text-[11px] leading-snug text-amber-600 dark:text-amber-400">
                      A fonte {activeFontLabel} usa detalhes que mudam entre maiúsculas e minúsculas. Use Original para preservar o desenho.
                    </p>
                  )}
                  {(() => {
                    const glyphIssue = detectFontGlyphIssue(
                      activeFontId,
                      selectedLayer.text ?? selectedLayer.psdTextData?.text,
                      selectedLayer.style.uppercase
                    );
                    if (!glyphIssue) return null;
                    return (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-2">
                        <p className="min-w-0 text-[11px] leading-snug text-amber-700 dark:text-amber-300">
                          {glyphIssue.message}
                        </p>
                        {glyphIssue.fallbackFont && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateLayer(
                                selectedLayer.id,
                                (l) => ({
                                  ...l,
                                  style: {
                                    ...l.style,
                                    fontFamily: glyphIssue.fallbackFont!,
                                  },
                                }),
                                true
                              )
                            }
                            className="h-8 shrink-0 whitespace-nowrap rounded-lg bg-amber-600 px-2.5 text-[11px] font-semibold text-white hover:bg-amber-500"
                          >
                            Usar {glyphIssue.fallbackLabel}
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Font Size Slider + Step Buttons */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-studio-muted">Tamanho</span>
                    <span className="font-semibold text-studio-text tabular-nums">
                      {(selectedLayer.style.fontSizeCqw ?? 4).toFixed(1)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Diminuir fonte"
                      onClick={() =>
                        onUpdateLayer(
                          selectedLayer.id,
                          (l) => ({
                            ...l,
                            style: {
                              ...l.style,
                              fontSizeCqw: Math.max(1, Number(((l.style.fontSizeCqw ?? 4) - 0.5).toFixed(1))),
                            },
                          }),
                          true
                        )
                      }
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-studio-border bg-studio-surface text-studio-text"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      type="range"
                      min={1}
                      max={28}
                      step={0.2}
                      value={selectedLayer.style.fontSizeCqw ?? 4}
                      onChange={(e) =>
                        onUpdateLayer(
                          selectedLayer.id,
                          (l) => ({
                            ...l,
                            style: { ...l.style, fontSizeCqw: Number(e.target.value) },
                          }),
                          false
                        )
                      }
                      onPointerUp={() => onUpdateLayer(selectedLayer.id, (l) => l, true)}
                      className="h-2 flex-1 accent-blue-600"
                    />
                    <button
                      type="button"
                      aria-label="Aumentar fonte"
                      onClick={() =>
                        onUpdateLayer(
                          selectedLayer.id,
                          (l) => ({
                            ...l,
                            style: {
                              ...l.style,
                              fontSizeCqw: Math.min(28, Number(((l.style.fontSizeCqw ?? 4) + 0.5).toFixed(1))),
                            },
                          }),
                          true
                        )
                      }
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-studio-border bg-studio-surface text-studio-text"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Style & Format Toggles */}
                <div className="grid grid-cols-5 gap-1.5">
                  <button
                    type="button"
                    aria-label="Negrito"
                    onClick={() =>
                      onUpdateLayer(
                        selectedLayer.id,
                        (l) => ({
                          ...l,
                          style: {
                            ...l.style,
                            fontWeight: (l.style.fontWeight ?? 400) >= 700 ? 400 : 700,
                          },
                        }),
                        true
                      )
                    }
                    className={`flex h-11 items-center justify-center rounded-xl border text-xs font-bold transition-colors ${
                      (selectedLayer.style.fontWeight ?? 400) >= 700
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-studio-border bg-studio-surface text-studio-text'
                    }`}
                  >
                    <Bold className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Itálico"
                    onClick={() =>
                      onUpdateLayer(
                        selectedLayer.id,
                        (l) => ({ ...l, style: { ...l.style, italic: !l.style.italic } }),
                        true
                      )
                    }
                    className={`flex h-11 items-center justify-center rounded-xl border text-xs transition-colors ${
                      selectedLayer.style.italic
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-studio-border bg-studio-surface text-studio-text'
                    }`}
                  >
                    <Italic className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Sublinhado"
                    onClick={() =>
                      onUpdateLayer(
                        selectedLayer.id,
                        (l) => ({ ...l, style: { ...l.style, underline: !l.style.underline } }),
                        true
                      )
                    }
                    className={`flex h-11 items-center justify-center rounded-xl border text-xs transition-colors ${
                      selectedLayer.style.underline
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-studio-border bg-studio-surface text-studio-text'
                    }`}
                  >
                    <Underline className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Tachado"
                    onClick={() =>
                      onUpdateLayer(
                        selectedLayer.id,
                        (l) => ({
                          ...l,
                          style: { ...l.style, strikethrough: !l.style.strikethrough },
                        }),
                        true
                      )
                    }
                    className={`flex h-11 items-center justify-center rounded-xl border text-xs transition-colors ${
                      selectedLayer.style.strikethrough
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-studio-border bg-studio-surface text-studio-text'
                    }`}
                  >
                    <Strikethrough className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Sem quebra de linha"
                    onClick={() =>
                      onUpdateLayer(
                        selectedLayer.id,
                        (l) => ({ ...l, style: { ...l.style, noWrap: !l.style.noWrap } }),
                        true
                      )
                    }
                    className={`flex h-11 items-center justify-center rounded-xl border text-xs transition-colors ${
                      selectedLayer.style.noWrap
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-studio-border bg-studio-surface text-studio-text'
                    }`}
                    title="Sem quebra de linha"
                  >
                    <WrapText className="h-4 w-4" />
                  </button>
                </div>

                {/* Alignment */}
                <div className="grid grid-cols-3 gap-1.5">
                  {(['left', 'center', 'right'] as const).map((align) => {
                    const Icon =
                      align === 'left' ? AlignLeft : align === 'center' ? AlignCenter : AlignRight;
                    const active = (selectedLayer.style.textAlign || 'center') === align;
                    return (
                      <button
                        key={align}
                        type="button"
                        onClick={() =>
                          onUpdateLayer(
                            selectedLayer.id,
                            (l) => ({ ...l, style: { ...l.style, textAlign: align } }),
                            true
                          )
                        }
                        className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition-colors ${
                          active
                            ? 'border-blue-500 bg-blue-600 text-white'
                            : 'border-studio-border bg-studio-surface text-studio-text'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>
                          {align === 'left' ? 'Esquerda' : align === 'center' ? 'Centro' : 'Direita'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Letter spacing & Line height */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-studio-muted">Espaçamento</span>
                      <span className="font-medium text-studio-text tabular-nums">
                        {(selectedLayer.style.letterSpacingEm ?? 0).toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-0.12}
                      max={0.6}
                      step={0.01}
                      value={selectedLayer.style.letterSpacingEm ?? 0}
                      onChange={(e) =>
                        onUpdateLayer(
                          selectedLayer.id,
                          (l) => ({
                            ...l,
                            style: { ...l.style, letterSpacingEm: Number(e.target.value) },
                          }),
                          false
                        )
                      }
                      onPointerUp={() => onUpdateLayer(selectedLayer.id, (l) => l, true)}
                      className="h-2 w-full accent-blue-600"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-studio-muted">Entrelinha</span>
                      <span className="font-medium text-studio-text tabular-nums">
                        {(selectedLayer.style.lineHeight ?? 1.1).toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.7}
                      max={2.2}
                      step={0.02}
                      value={selectedLayer.style.lineHeight ?? 1.1}
                      onChange={(e) =>
                        onUpdateLayer(
                          selectedLayer.id,
                          (l) => ({
                            ...l,
                            style: { ...l.style, lineHeight: Number(e.target.value) },
                          }),
                          false
                        )
                      }
                      onPointerUp={() => onUpdateLayer(selectedLayer.id, (l) => l, true)}
                      className="h-2 w-full accent-blue-600"
                    />
                  </div>
                </div>

                {/* Opacity & Rotation */}
                <div className="grid grid-cols-2 gap-3 border-t border-studio-border pt-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-studio-muted">Opacidade</span>
                      <span className="font-medium text-studio-text tabular-nums">
                        {Math.round(selectedLayer.opacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={1}
                      step={0.05}
                      value={selectedLayer.opacity}
                      onChange={(e) =>
                        onUpdateLayer(
                          selectedLayer.id,
                          (l) => ({ ...l, opacity: Number(e.target.value) }),
                          false
                        )
                      }
                      onPointerUp={() => onUpdateLayer(selectedLayer.id, (l) => l, true)}
                      className="h-2 w-full accent-blue-600"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-studio-muted">Rotação</span>
                      <span className="font-medium text-studio-text tabular-nums">
                        {selectedLayer.rotation}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={1}
                      value={selectedLayer.rotation}
                      onChange={(e) =>
                        onUpdateLayer(
                          selectedLayer.id,
                          (l) => ({ ...l, rotation: Number(e.target.value) }),
                          false
                        )
                      }
                      onPointerUp={() => onUpdateLayer(selectedLayer.id, (l) => l, true)}
                      className="h-2 w-full accent-blue-600"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ═══ TAB: FONTE (CATEGORIAS + ORIGINAIS PSD + PRÉVIA REAL) ═══ */}
            {resolvedTab === 'font' && isTextLike && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-muted" />
                    <input
                      type="text"
                      value={fontFilter}
                      onChange={(e) => setFontFilter(e.target.value)}
                      placeholder="Buscar entre 65 fontes..."
                      className="h-10 w-full rounded-xl border border-studio-border bg-studio-surface pl-9 pr-3 text-sm text-studio-text outline-none focus:border-blue-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={onOpenFullFontPicker}
                    className="h-10 shrink-0 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    Catálogo
                  </button>
                </div>

                {/* Novos recursos de tipografia: caixa inteligente, pares, espaço e marca-texto */}
                <details className="rounded-xl border border-studio-border bg-studio-surface px-3 py-2">
                  <summary className="flex min-h-[28px] cursor-pointer select-none items-center justify-between text-xs font-semibold text-studio-text">
                    <span>Caixa, Pares e Marca-texto</span>
                    <span className="text-[11px] font-normal text-studio-muted">Ajustar</span>
                  </summary>
                  <div className="pt-2.5">
                    <StudioTypographyEnhancements
                      layer={selectedLayer}
                      artFormat={art.format}
                      onUpdateLayer={(updater) => onUpdateLayer(selectedLayer.id, updater, true)}
                    />
                  </div>
                </details>

                {/* Category Filter Tabs */}
                {!fontFilter.trim() && (
                  <div className="flex items-center gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {(
                      [
                        { id: 'used', label: 'Na arte' },
                        { id: 'psd', label: 'Originais PSD' },
                        { id: 'display', label: STUDIO_FONT_CATEGORY_LABELS.display.split(' ')[0] },
                        { id: 'sans', label: 'Sans' },
                        { id: 'serif', label: 'Serif' },
                        { id: 'classic', label: 'Clássicas' },
                        { id: 'script', label: 'Script' },
                        { id: 'mono', label: 'Mono' },
                      ] as Array<{ id: FontFilterTab; label: string }>
                    ).map((cat) => {
                      const active = fontCategoryTab === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setFontCategoryTab(cat.id)}
                          className={`h-8 shrink-0 rounded-lg px-2.5 text-xs whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-blue-600 font-semibold text-white'
                              : 'border border-studio-border bg-studio-surface font-medium text-studio-muted hover:text-studio-text'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {quickFonts.length === 0 ? (
                  <p className="py-6 text-center text-xs text-studio-muted">
                    Nenhuma fonte encontrada para "{fontFilter}".
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {quickFonts.map((font) => {
                      const active = activeFontId === font.id;
                      const isPsdOriginal = PSD_ORIGINAL_FONT_IDS.has(font.id);
                      const sampleText =
                        currentTextValue.split('\n')[0]?.trim().slice(0, 18) || font.label;
                      return (
                        <button
                          key={font.id}
                          type="button"
                          onClick={() =>
                            onUpdateLayer(
                              selectedLayer.id,
                              (l) => ({ ...l, style: { ...l.style, fontFamily: font.id } }),
                              true
                            )
                          }
                          className={`flex min-h-[58px] min-w-0 flex-col items-start justify-center gap-0.5 rounded-xl border px-3 py-1.5 text-left transition-colors ${
                            active
                              ? 'border-blue-500 bg-blue-600/12 text-blue-600 dark:text-blue-300'
                              : 'border-studio-border bg-studio-surface text-studio-text hover:bg-studio-elevated'
                          }`}
                        >
                          <span
                            className="w-full truncate text-base leading-tight"
                            style={{ fontFamily: font.cssFamily }}
                          >
                            {sampleText}
                          </span>
                          <span className="w-full truncate text-[11px] font-normal text-studio-muted">
                            {font.label}
                            {isPsdOriginal ? ' · PSD' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <StudioTextAccentEditor
                  layer={selectedLayer}
                  documentColors={documentColors}
                  onUpdateLayer={(updater, commit) =>
                    onUpdateLayer(selectedLayer.id, updater, commit)
                  }
                />
              </div>
            )}

            {/* ═══ TAB: COR (REUSO COMPLETO INLINE) ═══ */}
            {resolvedTab === 'color' && (
              <MobileColorSheet
                art={art}
                layer={selectedLayer}
                target={colorTarget}
                onTargetChange={onChangeColorTarget}
                documentColors={documentColors}
                onUpdateLayer={(updater, commit) =>
                  onUpdateLayer(selectedLayer.id, updater, commit)
                }
              />
            )}

            {/* ═══ TAB: EFEITOS (SOMBRA, BORDA, DEGRADÊ FÁCEIS + TUDO) ═══ */}
            {resolvedTab === 'effects' && (
              <div className="space-y-3.5">
                {isTextLike && !showAllEffects && (
                  <>
                    {/* 1-Tap Presets */}
                    <div className="grid grid-cols-3 gap-1.5">
                      {QUICK_EFFECT_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onUpdateLayer(selectedLayer.id, preset.apply, true)}
                          className="flex h-10 items-center justify-center rounded-xl border border-studio-border bg-studio-surface text-xs font-semibold text-studio-text transition-colors active:bg-blue-600 active:text-white"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    {/* Shadow Controls */}
                    <div className="space-y-2 border-t border-studio-border pt-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-studio-text">Sombra</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateLayer(
                              selectedLayer.id,
                              (l) => ({
                                ...l,
                                style: {
                                  ...l.style,
                                  textShadow: !hasShadow,
                                  textShadowStyle: !hasShadow ? 'soft' : 'none',
                                  textShadowBlur: l.style.textShadowBlur ?? 12,
                                  textShadowOpacity: l.style.textShadowOpacity ?? 0.7,
                                  textShadowColor: l.style.textShadowColor || '#000000',
                                },
                              }),
                              true
                            )
                          }
                          className={`h-8 rounded-lg px-3 text-xs font-semibold ${
                            hasShadow
                              ? 'bg-blue-600 text-white'
                              : 'border border-studio-border bg-studio-surface text-studio-muted'
                          }`}
                        >
                          {hasShadow ? 'Ativa' : 'Ativar'}
                        </button>
                      </div>
                      {hasShadow && (
                        <div className="grid grid-cols-[44px_1fr_1fr] items-center gap-2.5">
                          <input
                            type="color"
                            value={selectedLayer.style.textShadowColor || '#000000'}
                            onChange={(e) =>
                              onUpdateLayer(
                                selectedLayer.id,
                                (l) => ({
                                  ...l,
                                  style: { ...l.style, textShadowColor: e.target.value },
                                }),
                                false
                              )
                            }
                            aria-label="Cor da sombra"
                            className="h-10 w-11 cursor-pointer rounded-lg border border-studio-border bg-studio-surface p-0.5"
                          />
                          <div>
                            <div className="flex justify-between text-[11px] text-studio-muted">
                              <span>Desfoque</span>
                              <span className="tabular-nums">
                                {selectedLayer.style.textShadowBlur ?? 12}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={40}
                              step={1}
                              value={selectedLayer.style.textShadowBlur ?? 12}
                              onChange={(e) =>
                                onUpdateLayer(
                                  selectedLayer.id,
                                  (l) => ({
                                    ...l,
                                    style: { ...l.style, textShadowBlur: Number(e.target.value) },
                                  }),
                                  false
                                )
                              }
                              onPointerUp={() => onUpdateLayer(selectedLayer.id, (l) => l, true)}
                              className="h-2 w-full accent-blue-600"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between text-[11px] text-studio-muted">
                              <span>Distância Y</span>
                              <span className="tabular-nums">
                                {selectedLayer.style.textShadowOffsetY ?? 4}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={-24}
                              max={24}
                              step={1}
                              value={selectedLayer.style.textShadowOffsetY ?? 4}
                              onChange={(e) =>
                                onUpdateLayer(
                                  selectedLayer.id,
                                  (l) => ({
                                    ...l,
                                    style: { ...l.style, textShadowOffsetY: Number(e.target.value) },
                                  }),
                                  false
                                )
                              }
                              onPointerUp={() => onUpdateLayer(selectedLayer.id, (l) => l, true)}
                              className="h-2 w-full accent-blue-600"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Stroke / Border Controls */}
                    <div className="space-y-2 border-t border-studio-border pt-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-studio-text">Borda / Contorno</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateLayer(
                              selectedLayer.id,
                              (l) => ({
                                ...l,
                                style: {
                                  ...l.style,
                                  textStrokeWidth: hasStroke ? 0 : 2,
                                  textStrokeColor: l.style.textStrokeColor || '#000000',
                                },
                              }),
                              true
                            )
                          }
                          className={`h-8 rounded-lg px-3 text-xs font-semibold ${
                            hasStroke
                              ? 'bg-blue-600 text-white'
                              : 'border border-studio-border bg-studio-surface text-studio-muted'
                          }`}
                        >
                          {hasStroke ? 'Ativa' : 'Ativar'}
                        </button>
                      </div>
                      {hasStroke && (
                        <div className="grid grid-cols-[44px_1fr] items-center gap-2.5">
                          <input
                            type="color"
                            value={selectedLayer.style.textStrokeColor || '#000000'}
                            onChange={(e) =>
                              onUpdateLayer(
                                selectedLayer.id,
                                (l) => ({
                                  ...l,
                                  style: { ...l.style, textStrokeColor: e.target.value },
                                }),
                                false
                              )
                            }
                            aria-label="Cor do contorno"
                            className="h-10 w-11 cursor-pointer rounded-lg border border-studio-border bg-studio-surface p-0.5"
                          />
                          <div>
                            <div className="flex justify-between text-[11px] text-studio-muted">
                              <span>Espessura</span>
                              <span className="tabular-nums">
                                {(selectedLayer.style.textStrokeWidth ?? 0).toFixed(1)}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.5}
                              max={6}
                              step={0.5}
                              value={selectedLayer.style.textStrokeWidth ?? 2}
                              onChange={(e) =>
                                onUpdateLayer(
                                  selectedLayer.id,
                                  (l) => ({
                                    ...l,
                                    style: { ...l.style, textStrokeWidth: Number(e.target.value) },
                                  }),
                                  false
                                )
                              }
                              onPointerUp={() => onUpdateLayer(selectedLayer.id, (l) => l, true)}
                              className="h-2 w-full accent-blue-600"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Gradient Controls */}
                    <div className="space-y-2 border-t border-studio-border pt-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-studio-text">Degradê</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateLayer(
                              selectedLayer.id,
                              (l) => ({
                                ...l,
                                style: {
                                  ...l.style,
                                  textGradient: hasGradient ? null : ['#F9A8D4', '#A855F7'],
                                  textGradientAngle: l.style.textGradientAngle ?? 120,
                                },
                              }),
                              true
                            )
                          }
                          className={`h-8 rounded-lg px-3 text-xs font-semibold ${
                            hasGradient
                              ? 'bg-blue-600 text-white'
                              : 'border border-studio-border bg-studio-surface text-studio-muted'
                          }`}
                        >
                          {hasGradient ? 'Ativo' : 'Ativar'}
                        </button>
                      </div>
                      {hasGradient && (
                        <>
                          <div className="grid grid-cols-[44px_44px_1fr] items-center gap-2">
                            <input
                              type="color"
                              value={gradColors[0]}
                              onChange={(e) =>
                                onUpdateLayer(
                                  selectedLayer.id,
                                  (l) => ({
                                    ...l,
                                    style: {
                                      ...l.style,
                                      textGradient: [e.target.value, gradColors[1]],
                                    },
                                  }),
                                  false
                                )
                              }
                              aria-label="Cor inicial do degradê"
                              className="h-10 w-11 cursor-pointer rounded-lg border border-studio-border bg-studio-surface p-0.5"
                            />
                            <input
                              type="color"
                              value={gradColors[1]}
                              onChange={(e) =>
                                onUpdateLayer(
                                  selectedLayer.id,
                                  (l) => ({
                                    ...l,
                                    style: {
                                      ...l.style,
                                      textGradient: [gradColors[0], e.target.value],
                                    },
                                  }),
                                  false
                                )
                              }
                              aria-label="Cor final do degradê"
                              className="h-10 w-11 cursor-pointer rounded-lg border border-studio-border bg-studio-surface p-0.5"
                            />
                            <div>
                              <div className="flex justify-between text-[11px] text-studio-muted">
                                <span>Ângulo</span>
                                <span className="tabular-nums">
                                  {selectedLayer.style.textGradientAngle ?? 120}°
                                </span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={360}
                                step={5}
                                value={selectedLayer.style.textGradientAngle ?? 120}
                                onChange={(e) =>
                                  onUpdateLayer(
                                    selectedLayer.id,
                                    (l) => ({
                                      ...l,
                                      style: {
                                        ...l.style,
                                        textGradientAngle: Number(e.target.value),
                                      },
                                    }),
                                    false
                                  )
                                }
                                onPointerUp={() => onUpdateLayer(selectedLayer.id, (l) => l, true)}
                                className="h-2 w-full accent-blue-600"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-4 gap-1.5">
                            {GRADIENT_PRESETS.map((gp) => (
                              <button
                                key={gp.label}
                                type="button"
                                onClick={() =>
                                  onUpdateLayer(
                                    selectedLayer.id,
                                    (l) => ({
                                      ...l,
                                      style: {
                                        ...l.style,
                                        textGradient: gp.colors,
                                        textGradientAngle: gp.angle,
                                      },
                                    }),
                                    true
                                  )
                                }
                                className="h-9 rounded-lg border border-studio-border text-[11px] font-semibold text-white shadow-sm"
                                style={{
                                  backgroundImage: `linear-gradient(${gp.angle}deg, ${gp.colors[0]}, ${gp.colors[1]})`,
                                }}
                              >
                                {gp.label}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleShowAllEffects(true)}
                      className="flex h-10 w-full items-center justify-center rounded-xl border border-studio-border bg-studio-surface text-xs font-semibold text-blue-600 dark:text-blue-400"
                    >
                      Mais efeitos avançados (curva, metálico, neon, tarja)
                    </button>
                  </>
                )}

                {(!isTextLike || showAllEffects) && (
                  <div className="space-y-3">
                    {isTextLike && showAllEffects && (
                      <button
                        type="button"
                        onClick={() => onToggleShowAllEffects(false)}
                        className="flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-studio-elevated"
                      >
                        ← Voltar aos controles rápidos
                      </button>
                    )}
                    <MobileEffectsSheet
                      art={art}
                      layer={selectedLayer}
                      accentColor={art.accentColor || '#3B82F6'}
                      onUpdateLayer={(updater, commit) =>
                        onUpdateLayer(selectedLayer.id, updater, commit)
                      }
                      onOpenPhotoReplace={onOpenMediaForLayer}
                    />
                  </div>
                )}
              </div>
            )}

            {/* ═══ TAB: CAMADAS (MINIATURAS REAIS + FILTROS + BUSCA + ORDEM RÁPIDA) ═══ */}
            {resolvedTab === 'layers' && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 rounded-lg bg-studio-surface p-0.5 border border-studio-border">
                    {(
                      [
                        { id: 'all', label: `Todas (${art.layers.length})` },
                        { id: 'text', label: 'Textos' },
                        { id: 'image', label: 'Imagens' },
                      ] as Array<{ id: LayerFilterTab; label: string }>
                    ).map((f) => {
                      const active = layerFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setLayerFilter(f.id)}
                          className={`h-8 rounded-md px-2.5 text-xs whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-blue-600 font-semibold text-white'
                              : 'font-medium text-studio-muted hover:text-studio-text'
                          }`}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyLayerStyle(selectedLayer)}
                      className="flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-2.5 text-xs font-medium text-studio-text active:bg-studio-elevated"
                    >
                      <Paintbrush className="h-3.5 w-3.5 text-blue-500" />
                      <span>Copiar estilo</span>
                    </button>
                    {copiedStyle && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateLayer(
                            selectedLayer.id,
                            (l) => applyCopiedStyleToLayer(l, copiedStyle),
                            true
                          )
                        }
                        className="flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 text-xs font-semibold text-emerald-500 active:bg-emerald-500/20"
                      >
                        <ClipboardPaste className="h-3.5 w-3.5" />
                        <span>Colar estilo</span>
                      </button>
                    )}
                  </div>

                  {onMoveLayerExtreme && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onMoveLayerExtreme(selectedLayer.id, 'front')}
                        aria-label="Trazer camada para frente"
                        title="Trazer para frente"
                        className="flex h-9 items-center gap-1 rounded-lg border border-studio-border bg-studio-surface px-2 text-xs font-medium text-studio-text active:bg-studio-elevated"
                      >
                        <ChevronsUp className="h-3.5 w-3.5" />
                        <span>Topo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveLayerExtreme(selectedLayer.id, 'back')}
                        aria-label="Enviar camada para trás"
                        title="Enviar para trás"
                        className="flex h-9 items-center gap-1 rounded-lg border border-studio-border bg-studio-surface px-2 text-xs font-medium text-studio-text active:bg-studio-elevated"
                      >
                        <ChevronsDown className="h-3.5 w-3.5" />
                        <span>Fundo</span>
                      </button>
                    </div>
                  )}
                </div>

                {art.layers.length > 6 && (
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-muted" />
                    <input
                      type="text"
                      value={layerSearch}
                      onChange={(e) => setLayerSearch(e.target.value)}
                      placeholder="Buscar camada..."
                      className="h-9 w-full rounded-xl border border-studio-border bg-studio-surface pl-9 pr-3 text-xs text-studio-text outline-none focus:border-blue-500"
                    />
                  </div>
                )}

                {filteredLayers.length === 0 ? (
                  <p className="py-6 text-center text-xs text-studio-muted">
                    Nenhuma camada encontrada neste filtro.
                  </p>
                ) : (
                  <div className="divide-y divide-studio-border">
                    {filteredLayers.map((layer) => {
                      const isSelected = layer.id === selectedLayer.id;
                      return (
                        <div
                          key={layer.id}
                          className={`flex min-h-[56px] items-center gap-2 py-1.5 ${
                            isSelected ? 'rounded-xl bg-blue-600/10 px-2' : 'px-1'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectLayer(layer.id)}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            <StudioLayerThumbnail layer={layer} size="sm" />
                            <div className="flex min-w-0 flex-1 flex-col">
                              <span
                                className={`truncate text-xs ${
                                  isSelected
                                    ? 'font-bold text-blue-600 dark:text-blue-300'
                                    : 'font-medium text-studio-text'
                                }`}
                              >
                                {layer.name || getLayerTypeLabel(layer)}
                              </span>
                              <span className="truncate text-[11px] text-studio-muted">
                                {getLayerTypeLabel(layer)}
                                {layer.psdOriginSnapshot ? ' · Editada (PSD)' : ''}
                                {!layer.visible ? ' · Oculta' : ''}
                                {layer.locked ? ' · Travada' : ''}
                              </span>
                            </div>
                          </button>

                          <button
                            type="button"
                            aria-label="Subir camada"
                            onClick={() => onReorderLayer(layer.id, 'up')}
                            className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Descer camada"
                            onClick={() => onReorderLayer(layer.id, 'down')}
                            className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={layer.visible ? 'Ocultar camada' : 'Mostrar camada'}
                            onClick={() =>
                              onUpdateLayer(layer.id, (l) => ({ ...l, visible: !l.visible }), true)
                            }
                            className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
                          >
                            {layer.visible ? (
                              <Eye className="h-4 w-4" />
                            ) : (
                              <EyeOff className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label={layer.locked ? 'Destravar camada' : 'Travar camada'}
                            onClick={() =>
                              onUpdateLayer(layer.id, (l) => ({ ...l, locked: !l.locked }), true)
                            }
                            className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
                          >
                            {layer.locked ? (
                              <Lock className="h-4 w-4 text-amber-500" />
                            ) : (
                              <Unlock className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ═══ TAB: POSIÇÃO ═══ */}
            {resolvedTab === 'position' && (
              <MobilePositionSheetContent
                layer={selectedLayer}
                onAlign={(action) => onAlignLayer(selectedLayer.id, action)}
                onReorder={(dir) => onReorderLayer(selectedLayer.id, dir)}
                onNudge={(dx, dy) => onNudgeLayer(selectedLayer.id, dx, dy)}
                onOpenStackPicker={onOpenLayerStackPicker}
                onToggleLock={() =>
                  onUpdateLayer(selectedLayer.id, (l) => ({ ...l, locked: !l.locked }), true)
                }
                onScaleDelta={onScaleDelta}
                onRotateDelta={onRotateDelta}
                onResetRotation={onResetRotation}
              />
            )}

            {/* ═══ TAB: RECORTE (IMAGENS) ═══ */}
            {resolvedTab === 'cutout' && isImageLike && (
              <MobileCutoutMaskSheetContent
                layer={selectedLayer}
                onUpdateLayer={(updater) => onUpdateLayer(selectedLayer.id, updater, true)}
                onSetClipMask={(mask) => onSetClipMask(mask)}
                onOpenSpeakerSwap={onOpenSpeakerSwap}
                onOpenCutoutBrush={onOpenCutoutBrush}
              />
            )}

            {/* ═══ TAB: MELHORAR (NITIDEZ · GRAIN · 2x/4x) ═══ */}
            {resolvedTab === 'enhance' && isImageLike && (
              <StudioImageEnhancePanel
                layer={selectedLayer}
                onUpdateLayer={(updater, commit) =>
                  onUpdateLayer(selectedLayer.id, updater, commit ?? true)
                }
              />
            )}

            {/* ═══ TAB: AJUSTES (IMAGENS / FORMAS / DINÂMICOS) ═══ */}
            {resolvedTab === 'adjust' && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-studio-muted">Opacidade</span>
                      <span className="font-medium text-studio-text tabular-nums">
                        {Math.round(selectedLayer.opacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={1}
                      step={0.05}
                      value={selectedLayer.opacity}
                      onChange={(e) =>
                        onUpdateLayer(
                          selectedLayer.id,
                          (l) => ({ ...l, opacity: Number(e.target.value) }),
                          false
                        )
                      }
                      onPointerUp={() => onUpdateLayer(selectedLayer.id, (l) => l, true)}
                      className="h-2 w-full accent-blue-600"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-studio-muted">Rotação</span>
                      <span className="font-medium text-studio-text tabular-nums">
                        {selectedLayer.rotation}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={1}
                      value={selectedLayer.rotation}
                      onChange={(e) =>
                        onUpdateLayer(
                          selectedLayer.id,
                          (l) => ({ ...l, rotation: Number(e.target.value) }),
                          false
                        )
                      }
                      onPointerUp={() => onUpdateLayer(selectedLayer.id, (l) => l, true)}
                      className="h-2 w-full accent-blue-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-studio-muted">Fundo</span>
                      <span className="font-medium text-studio-text tabular-nums">
                        {Math.round((selectedLayer.style.bgOpacity ?? 0) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={selectedLayer.style.bgOpacity ?? 0}
                      onChange={(e) =>
                        onUpdateLayer(
                          selectedLayer.id,
                          (l) => ({
                            ...l,
                            style: { ...l.style, bgOpacity: Number(e.target.value) },
                          }),
                          false
                        )
                      }
                      onPointerUp={() => onUpdateLayer(selectedLayer.id, (l) => l, true)}
                      className="h-2 w-full accent-blue-600"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-studio-muted">Borda</span>
                      <span className="font-medium text-studio-text tabular-nums">
                        {selectedLayer.style.borderRadius ?? 0}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={80}
                      step={2}
                      value={selectedLayer.style.borderRadius ?? 0}
                      onChange={(e) =>
                        onUpdateLayer(
                          selectedLayer.id,
                          (l) => ({
                            ...l,
                            style: { ...l.style, borderRadius: Number(e.target.value) },
                          }),
                          false
                        )
                      }
                      onPointerUp={() => onUpdateLayer(selectedLayer.id, (l) => l, true)}
                      className="h-2 w-full accent-blue-600"
                    />
                  </div>
                </div>

                {isImageLike && (
                  <button
                    type="button"
                    onClick={onOpenMediaForLayer}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-studio-border bg-studio-surface text-xs font-semibold text-studio-text"
                  >
                    <Upload className="h-4 w-4 text-blue-500" />
                    Trocar imagem da camada
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
