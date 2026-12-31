import { useMemo, useState } from 'react';
import { sanitizeInlineSvgMarkup } from '../../lib/htmlUtils';
import {
  ArrowLeftRight,
  Check,
  Image as ImageIcon,
  Layers,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Type,
  Wand2,
  X,
} from 'lucide-react';
import {
  STUDIO_BG_CATEGORY_LABELS,
  STUDIO_FRONT_EFFECTS,
  STUDIO_GRADIENT_PRESETS,
  STUDIO_OVERLAY_EFFECTS,
  STUDIO_PATTERNS,
  STUDIO_TEXTURES,
  buildPatternDataUri,
  type StudioBgCategory,
} from '../../data/studioBackgrounds';
import {
  STUDIO_FONTS,
  STUDIO_FONT_CATEGORY_LABELS,
  resolveStudioFontCss,
  type StudioFontCategory,
} from '../../data/studioFonts';
import {
  STUDIO_GRAPHICS,
  STUDIO_GRAPHIC_CATEGORY_LABELS,
  type StudioGraphicCategory,
  type StudioGraphicItem,
} from '../../data/studioGraphics';
import { IMAGE_MASK_OPTIONS } from '../../lib/studioFormats';
import { STUDIO_METAL_SPECS } from '../../lib/studioMetalFx';
import {
  DUOTONE_PRESETS,
  resolveImageTint,
  suggestDuotonePalettesForArt,
} from '../../lib/studioPhotoEffects';
import {
  STUDIO_BLEND_MODE_LABELS,
  STUDIO_FX_VARIANT_META,
  STUDIO_METAL_LABELS,
  STUDIO_TEXT_EFFECT_LABELS,
  STUDIO_TEXT_SHADOW_LABELS,
  type StudioArt,
  type StudioBackground,
  type StudioBlendMode,
  type StudioBorderStyle,
  type StudioFontFamily,
  type StudioFxLayerVariant,
  type StudioImageMask,
  type StudioLayer,
  type StudioLayerKind,
  type StudioMetalPreset,
  type StudioShapeVariant,
  type StudioTextEffect,
  type StudioTextShadowStyle,
} from '../../types/studio';
import { CanvaColorGrid } from '../studio/CanvaColorPopover';

export function extractDocumentColors(art: StudioArt, brandColors: string[] = []): string[] {
  const pool: string[] = [...brandColors];
  if (art.accentColor) pool.push(art.accentColor);
  if (art.background.solidColor) pool.push(art.background.solidColor);
  if (art.background.gradientColors) {
    for (const c of art.background.gradientColors) {
      if (c) pool.push(c);
    }
  }
  if (art.background.meshColors) {
    for (const c of art.background.meshColors) {
      if (c) pool.push(c);
    }
  }
  if (art.background.overlayColor) pool.push(art.background.overlayColor);
  for (const ly of art.layers) {
    if (ly.style.color) pool.push(ly.style.color);
    if (ly.style.bgColor) pool.push(ly.style.bgColor);
    if (ly.style.borderColor) pool.push(ly.style.borderColor);
    if (ly.style.accentColor) pool.push(ly.style.accentColor);
    if (ly.style.textEffectColor) pool.push(ly.style.textEffectColor);
  }
  return Array.from(new Set(pool.filter((c) => /^#[0-9a-fA-F]{3,6}$/.test(c.trim())))).slice(0, 12);
}

// ─── Visual Font Picker ──────────────────────────────────────────────────────

interface MobileFontPickerSheetProps {
  selectedFont: StudioFontFamily;
  sampleText?: string;
  onSelectFont: (font: StudioFontFamily) => void;
}

export function MobileFontPickerSheet({
  selectedFont,
  sampleText,
  onSelectFont,
}: MobileFontPickerSheetProps) {
  const [cat, setCat] = useState<'all' | StudioFontCategory>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(40);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STUDIO_FONTS.filter((f) => {
      if (cat !== 'all' && f.category !== cat) return false;
      if (!q) return true;
      return (
        f.label.toLowerCase().includes(q) ||
        f.tags.some((t) => t.toLowerCase().includes(q)) ||
        STUDIO_FONT_CATEGORY_LABELS[f.category].toLowerCase().includes(q)
      );
    });
  }, [cat, query]);

  const previewSample = (sampleText ?? '').trim().slice(0, 26) || 'Culto da Família';
  const displayed = query.trim() ? filtered : filtered.slice(0, visibleCount);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-muted" />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setVisibleCount(40);
          }}
          placeholder="Buscar fonte (Bebas, Playfair, Script...)"
          className="h-11 w-full rounded-xl border border-studio-border bg-studio-bg pl-9 pr-9 text-sm text-studio-text outline-none focus:border-blue-500"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setVisibleCount(40);
            }}
            aria-label="Limpar busca"
            className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-studio-muted"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => {
            setCat('all');
            setVisibleCount(40);
          }}
          className={`h-11 shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
            cat === 'all'
              ? 'bg-blue-600 text-white'
              : 'border border-studio-border bg-studio-bg text-studio-muted'
          }`}
        >
          Todas ({STUDIO_FONTS.length})
        </button>
        {(Object.keys(STUDIO_FONT_CATEGORY_LABELS) as StudioFontCategory[]).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setCat(c);
              setVisibleCount(40);
            }}
            className={`h-11 shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
              cat === c
                ? 'bg-blue-600 text-white'
                : 'border border-studio-border bg-studio-bg text-studio-muted'
            }`}
          >
            {STUDIO_FONT_CATEGORY_LABELS[c]}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        {displayed.map((f) => {
          const active = selectedFont === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => onSelectFont(f.id)}
              className={`flex min-h-[54px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left transition-colors ${
                active
                  ? 'border-blue-500 bg-blue-600/12'
                  : 'border-studio-border bg-studio-bg hover:bg-studio-elevated'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div
                  className="truncate text-base leading-tight text-studio-text"
                  style={{ fontFamily: resolveStudioFontCss(f.id) }}
                >
                  {previewSample}
                </div>
                <div className="mt-0.5 truncate text-[11px] text-studio-muted">
                  {f.label} · {STUDIO_FONT_CATEGORY_LABELS[f.category]}
                </div>
              </div>
              {active && <Check className="h-4 w-4 shrink-0 text-blue-500" />}
            </button>
          );
        })}
        {!query.trim() && filtered.length > visibleCount && (
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + 48)}
            className="h-11 w-full rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-blue-500"
          >
            Mostrar mais fontes ({filtered.length - visibleCount} restantes)
          </button>
        )}
        {filtered.length === 0 && (
          <p className="py-6 text-center text-xs text-studio-muted">Nenhuma fonte encontrada.</p>
        )}
      </div>
    </div>
  );
}

// ─── Canva-Style Color & Gradient Picker ─────────────────────────────────────

export type MobileColorTarget = 'text' | 'bg' | 'border' | 'accent';

interface MobileColorSheetProps {
  art: StudioArt;
  layer: StudioLayer;
  target: MobileColorTarget;
  onTargetChange: (next: MobileColorTarget) => void;
  documentColors: string[];
  onUpdateLayer: (updater: (layer: StudioLayer) => StudioLayer, immediate?: boolean) => void;
}

export function MobileColorSheet({
  layer,
  target,
  onTargetChange,
  documentColors,
  onUpdateLayer,
}: MobileColorSheetProps) {
  const showText =
    layer.kind === 'text' ||
    layer.kind === 'badge' ||
    layer.kind === 'countdown' ||
    layer.kind === 'ticker' ||
    layer.kind === 'agenda' ||
    layer.kind === 'graphic';
  const showAccent = layer.kind === 'agenda' || layer.kind === 'shape';

  const currentHex =
    target === 'text'
      ? layer.style.color ?? '#ffffff'
      : target === 'bg'
        ? layer.style.bgColor ?? '#0f172a'
        : target === 'border'
          ? layer.style.borderColor ?? '#ffffff'
          : layer.style.accentColor ?? '#60a5fa';

  const hasTextGrad = Boolean(layer.style.textGradient && layer.style.textGradient.length >= 2);
  const gradColors: [string, string] = [
    layer.style.textGradient?.[0] ?? '#ffffff',
    layer.style.textGradient?.[1] ?? '#fbbf24',
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-1.5 overflow-x-auto">
        {showText && (
          <button
            type="button"
            onClick={() => onTargetChange('text')}
            className={`h-11 shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
              target === 'text'
                ? 'bg-blue-600 text-white'
                : 'border border-studio-border bg-studio-bg text-studio-muted'
            }`}
          >
            {layer.kind === 'graphic' ? 'Cor principal' : 'Texto'}
          </button>
        )}
        <button
          type="button"
          onClick={() => onTargetChange('bg')}
          className={`h-11 shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
            target === 'bg'
              ? 'bg-blue-600 text-white'
              : 'border border-studio-border bg-studio-bg text-studio-muted'
          }`}
        >
          {layer.kind === 'shape' ? 'Preenchimento' : 'Fundo'}
        </button>
        <button
          type="button"
          onClick={() => onTargetChange('border')}
          className={`h-11 shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
            target === 'border'
              ? 'bg-blue-600 text-white'
              : 'border border-studio-border bg-studio-bg text-studio-muted'
          }`}
        >
          Borda
        </button>
        {showAccent && (
          <button
            type="button"
            onClick={() => onTargetChange('accent')}
            className={`h-11 shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
              target === 'accent'
                ? 'bg-blue-600 text-white'
                : 'border border-studio-border bg-studio-bg text-studio-muted'
            }`}
          >
            Destaque
          </button>
        )}
      </div>

      <CanvaColorGrid
        value={currentHex}
        documentColors={documentColors}
        allowTransparent={target === 'bg' || target === 'border'}
        clearLabel={target === 'bg' ? 'Deixar fundo transparente' : 'Remover borda'}
        onClear={() => {
          if (target === 'bg') {
            onUpdateLayer((l) => ({ ...l, style: { ...l.style, bgOpacity: 0 } }), true);
          } else if (target === 'border') {
            onUpdateLayer((l) => ({ ...l, style: { ...l.style, borderWidth: 0 } }), true);
          }
        }}
        onChange={(hex) => {
          onUpdateLayer((l) => {
            if (target === 'text') {
              return { ...l, style: { ...l.style, color: hex, textGradient: null } };
            }
            if (target === 'bg') {
              return {
                ...l,
                style: {
                  ...l.style,
                  bgColor: hex,
                  bgOpacity: (l.style.bgOpacity ?? 0) > 0 ? l.style.bgOpacity : 0.9,
                },
              };
            }
            if (target === 'border') {
              return {
                ...l,
                style: {
                  ...l.style,
                  borderColor: hex,
                  borderWidth: (l.style.borderWidth ?? 0) > 0 ? l.style.borderWidth : 2,
                },
              };
            }
            return { ...l, style: { ...l.style, accentColor: hex } };
          });
        }}
      />

      {target === 'text' && layer.kind === 'text' && (
        <div className="space-y-2.5 rounded-xl border border-studio-border bg-studio-bg p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-studio-text">Gradiente no texto</span>
            <button
              type="button"
              onClick={() =>
                onUpdateLayer(
                  (l) => ({
                    ...l,
                    style: {
                      ...l.style,
                      textGradient: hasTextGrad
                        ? null
                        : [l.style.color || '#ffffff', '#fbbf24'],
                      textGradientAngle: l.style.textGradientAngle ?? 135,
                    },
                  }),
                  true
                )
              }
              className={`h-11 rounded-xl px-3.5 text-xs font-semibold ${
                hasTextGrad
                  ? 'bg-blue-600 text-white'
                  : 'border border-studio-border bg-studio-surface text-studio-text'
              }`}
            >
              {hasTextGrad ? 'Gradiente ativo' : 'Ativar gradiente'}
            </button>
          </div>
          {hasTextGrad && (
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] text-studio-muted">Cor inicial</span>
                <input
                  type="color"
                  value={gradColors[0]}
                  onChange={(e) =>
                    onUpdateLayer((l) => ({
                      ...l,
                      style: {
                        ...l.style,
                        textGradient: [e.target.value, gradColors[1]],
                      },
                    }))
                  }
                  className="h-11 w-full cursor-pointer rounded-xl border border-studio-border bg-studio-surface p-1"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-studio-muted">Cor final</span>
                <input
                  type="color"
                  value={gradColors[1]}
                  onChange={(e) =>
                    onUpdateLayer((l) => ({
                      ...l,
                      style: {
                        ...l.style,
                        textGradient: [gradColors[0], e.target.value],
                      },
                    }))
                  }
                  className="h-11 w-full cursor-pointer rounded-xl border border-studio-border bg-studio-surface p-1"
                />
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Visual Effects, Filters, Masks, Shadows Sheet ───────────────────────────

interface MobileEffectsSheetProps {
  layer: StudioLayer;
  art?: StudioArt;
  accentColor: string;
  onUpdateLayer: (updater: (layer: StudioLayer) => StudioLayer, immediate?: boolean) => void;
  onOpenPhotoReplace?: () => void;
}

const SHAPE_VARIANTS: Array<{ id: StudioShapeVariant; label: string; outline?: boolean }> = [
  // Sólidas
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
  // Vazadas (somente a borda)
  { id: 'square-outline', label: 'Quadrado vaz.', outline: true },
  { id: 'rect-outline', label: 'Retâng. vaz.', outline: true },
  { id: 'rounded-outline', label: 'Arred. vaz.', outline: true },
  { id: 'ring', label: 'Círculo vaz.', outline: true },
  { id: 'pill-outline', label: 'Pílula vaz.', outline: true },
  { id: 'arch-outline', label: 'Arco vazado', outline: true },
  { id: 'triangle-outline', label: 'Triâng. vaz.', outline: true },
  { id: 'diamond-outline', label: 'Losango vaz.', outline: true },
  { id: 'hexagon-outline', label: 'Hexág. vaz.', outline: true },
  { id: 'double-frame', label: 'Moldura dupla', outline: true },
  { id: 'corner-frame', label: 'Cantoneiras', outline: true },
];

const FX_QUICK_SWATCHES = [
  '#050404',
  '#e2e8f0',
  '#fbbf24',
  '#f97316',
  '#dc2626',
  '#ec4899',
  '#9333ea',
  '#2563eb',
  '#38bdf8',
  '#10b981',
];

export function MobileEffectsSheet({
  layer,
  art,
  accentColor,
  onUpdateLayer,
  onOpenPhotoReplace,
}: MobileEffectsSheetProps) {
  const st = layer.style;
  const [fxCat, setFxCat] = useState<'all' | 'flare' | 'smoke' | 'shadow' | 'particles'>('all');

  if (layer.kind === 'image') {
    const brightness = st.filterBrightness ?? 1;
    const contrast = st.filterContrast ?? 1;
    const saturate = st.filterSaturate ?? 1;
    const blur = st.filterBlur ?? 0;

    return (
      <div className="space-y-4">
        {onOpenPhotoReplace && (
          <button
            type="button"
            onClick={onOpenPhotoReplace}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-blue-500/40 bg-blue-600/12 text-xs font-semibold text-blue-600 dark:text-blue-400"
          >
            <ImageIcon className="h-4 w-4" /> Trocar foto ou vídeo
          </button>
        )}

        {/* Recorte 100% Offline & Luz de Recorte (Rim Light) */}
        <div className="space-y-3 rounded-xl border border-studio-border bg-studio-bg p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-studio-text">Remover fundo (offline)</div>
              <div className="text-[11px] text-studio-muted">
                Remove fundo sólido ou de palco sem internet
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateLayer(
                  (l) => {
                    const next = !l.imageAutoCutout;
                    return {
                      ...l,
                      imageAutoCutout: next,
                      imageCutoutMode: l.imageCutoutMode ?? 'auto-edge',
                      imageCutoutTolerance: l.imageCutoutTolerance ?? 28,
                      imageCutoutSoftness: l.imageCutoutSoftness ?? 2,
                      imageMask:
                        next && (!l.imageMask || l.imageMask === 'none')
                          ? 'fade-bottom'
                          : l.imageMask,
                    };
                  },
                  true
                )
              }
              className={`h-11 shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
                layer.imageAutoCutout
                  ? 'bg-blue-600 text-white'
                  : 'border border-studio-border bg-studio-surface text-studio-text'
              }`}
            >
              {layer.imageAutoCutout ? 'Fundo Removido' : 'Remover Fundo'}
            </button>
          </div>

          {layer.imageAutoCutout && (
            <div className="space-y-2.5 border-t border-studio-border pt-2.5">
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'auto-edge', label: 'Auto' },
                    { id: 'light-studio', label: 'Claro' },
                    { id: 'dark-stage', label: 'Escuro' },
                    { id: 'chroma', label: 'Cor' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() =>
                      onUpdateLayer((l) => ({ ...l, imageCutoutMode: mode.id }), true)
                    }
                    className={`h-10 rounded-xl border px-1.5 text-[11px] font-semibold whitespace-nowrap ${
                      (layer.imageCutoutMode ?? 'auto-edge') === mode.id
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-studio-border bg-studio-surface text-studio-text'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
              {layer.imageCutoutMode === 'chroma' && (
                <div className="flex items-center gap-2">
                  {['#FFFFFF', '#000000', '#00B140', '#1E293B', '#D4D4D8'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        onUpdateLayer((l) => ({ ...l, imageCutoutColor: hex }), true)
                      }
                      className={`h-7 w-7 shrink-0 rounded-full border-2 ${
                        (layer.imageCutoutColor ?? '#FFFFFF').toUpperCase() === hex
                          ? 'border-blue-500 scale-105'
                          : 'border-studio-border'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={layer.imageCutoutColor ?? '#FFFFFF'}
                    onChange={(e) =>
                      onUpdateLayer((l) => ({ ...l, imageCutoutColor: e.target.value }), true)
                    }
                    className="h-7 w-9 cursor-pointer rounded border border-studio-border bg-transparent p-0"
                    title="Cor do fundo para remover"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] text-studio-muted tabular-nums">
                    Tolerância ({layer.imageCutoutTolerance ?? 28})
                  </span>
                  <input
                    type="range"
                    min={6}
                    max={80}
                    step={1}
                    value={layer.imageCutoutTolerance ?? 28}
                    onChange={(e) =>
                      onUpdateLayer((l) => ({
                        ...l,
                        imageCutoutTolerance: Number(e.target.value),
                      }))
                    }
                    className="w-full"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-studio-muted tabular-nums">
                    Suavidade ({layer.imageCutoutSoftness ?? 2}px)
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={6}
                    step={1}
                    value={layer.imageCutoutSoftness ?? 2}
                    onChange={(e) =>
                      onUpdateLayer((l) => ({
                        ...l,
                        imageCutoutSoftness: Number(e.target.value),
                      }))
                    }
                    className="w-full"
                  />
                </label>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 border-t border-studio-border pt-2.5">
            <label className="space-y-1">
              <span className="text-[11px] text-studio-muted">Luz de Contorno (Rim)</span>
              <input
                type="color"
                value={layer.imageRimColor ?? accentColor ?? '#fbbf24'}
                onChange={(e) =>
                  onUpdateLayer((l) => ({
                    ...l,
                    imageRimColor: e.target.value,
                    imageRimSize: Math.max(8, l.imageRimSize ?? 14),
                  }))
                }
                className="h-10 w-full cursor-pointer rounded-xl border border-studio-border bg-studio-surface p-0.5"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-studio-muted tabular-nums">
                Brilho Rim ({layer.imageRimSize ?? 0}px)
              </span>
              <input
                type="range"
                min={0}
                max={40}
                step={2}
                value={layer.imageRimSize ?? 0}
                onChange={(e) =>
                  onUpdateLayer((l) => ({
                    ...l,
                    imageRimSize: Number(e.target.value),
                    imageRimColor: l.imageRimColor ?? accentColor ?? '#fbbf24',
                  }))
                }
                className="mt-2 w-full"
              />
            </label>
          </div>
        </div>

        {/* Máscaras Geométricas */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-studio-muted">Máscara da imagem</span>
          <div className="grid grid-cols-3 gap-1.5">
            {IMAGE_MASK_OPTIONS.map((m) => {
              const active = (layer.imageMask ?? 'none') === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    onUpdateLayer((l) => ({ ...l, imageMask: m.id as StudioImageMask }), true)
                  }
                  className={`h-11 rounded-xl border text-xs font-semibold whitespace-nowrap ${
                    active
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-studio-border bg-studio-bg text-studio-text'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Duotone 1-Toque + Cor Personalizada + Intensidade */}
        <div className="space-y-3 rounded-xl border border-studio-border bg-studio-bg p-3">
          <span className="text-xs font-semibold text-studio-text">Duotone & Cores</span>
          <div className="grid grid-cols-4 gap-1.5">
            {DUOTONE_PRESETS.map((duo) => {
              const active = (layer.imageDuotone ?? 'none') === duo.id;
              return (
                <button
                  key={duo.id}
                  type="button"
                  onClick={() =>
                    onUpdateLayer(
                      (l) => ({
                        ...l,
                        imageDuotone: duo.id,
                        imageDuotoneShadow: duo.id === 'none' ? undefined : duo.shadowColor,
                        imageDuotoneHighlight: duo.id === 'none' ? undefined : duo.highlightColor,
                        imageDuotoneIntensity:
                          duo.id === 'none' ? 0 : Math.max(0.15, l.imageDuotoneIntensity ?? 1),
                        imageTintColor: undefined,
                        imageTintOpacity: undefined,
                      }),
                      true
                    )
                  }
                  className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl border p-1.5 text-center ${
                    active
                      ? 'border-blue-500 bg-blue-600/15'
                      : 'border-studio-border bg-studio-surface'
                  }`}
                >
                  <span
                    className="h-5 w-full rounded-md border border-white/15"
                    style={{ background: duo.swatch }}
                  />
                  <span className="w-full truncate text-[10px] font-semibold text-studio-text">
                    {duo.label}
                  </span>
                </button>
              );
            })}
          </div>

          {(() => {
            const resolvedDuo = resolveImageTint(layer);
            const suggestions = suggestDuotonePalettesForArt(
              art ?? {
                accentColor,
                background: {
                  kind: 'solid',
                  themeId: '',
                  solidColor: accentColor,
                  gradientColors: [accentColor, '#090d16'],
                  gradientAngle: 135,
                  gradientStyle: 'linear',
                  gradientAnimated: false,
                  mediaId: null,
                  scrimOpacity: 0,
                  blurPx: 0,
                  motionSpeed: 1,
                },
                layers: [],
              }
            );
            return (
              <div className="space-y-2.5 border-t border-studio-border pt-2.5">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-studio-muted">
                    Sugestões do modelo atual
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {suggestions.map((sug) => {
                      const active =
                        resolvedDuo.hasDuotone &&
                        resolvedDuo.duotoneShadow.toUpperCase() === sug.shadowColor.toUpperCase() &&
                        resolvedDuo.duotoneHighlight.toUpperCase() === sug.highlightColor.toUpperCase();
                      return (
                        <button
                          key={sug.id}
                          type="button"
                          onClick={() =>
                            onUpdateLayer(
                              (l) => ({
                                ...l,
                                imageDuotone: 'custom',
                                imageDuotoneShadow: sug.shadowColor,
                                imageDuotoneHighlight: sug.highlightColor,
                                imageDuotoneIntensity: Math.max(0.2, l.imageDuotoneIntensity ?? 0.85),
                              }),
                              true
                            )
                          }
                          className={`flex h-10 items-center gap-2 rounded-xl border px-2.5 text-left text-[11px] font-semibold ${
                            active
                              ? 'border-blue-500 bg-blue-600/15 text-studio-text'
                              : 'border-studio-border bg-studio-surface text-studio-text'
                          }`}
                        >
                          <span
                            className="h-5 w-8 shrink-0 rounded-md border border-white/15"
                            style={{
                              background: `linear-gradient(135deg, ${sug.shadowColor}, ${sug.highlightColor})`,
                            }}
                          />
                          <span className="truncate">{sug.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-studio-muted">Sombras</span>
                    <input
                      type="color"
                      value={resolvedDuo.duotoneShadow}
                      onChange={(e) =>
                        onUpdateLayer((l) => ({
                          ...l,
                          imageDuotone: 'custom',
                          imageDuotoneShadow: e.target.value,
                          imageDuotoneHighlight:
                            l.imageDuotoneHighlight ?? resolvedDuo.duotoneHighlight,
                          imageDuotoneIntensity:
                            l.imageDuotoneIntensity && l.imageDuotoneIntensity > 0
                              ? l.imageDuotoneIntensity
                              : 0.85,
                        }))
                      }
                      className="h-10 w-full cursor-pointer rounded-xl border border-studio-border bg-studio-surface p-0.5"
                    />
                  </label>
                  <button
                    type="button"
                    aria-label="Inverter sombras e luzes"
                    onClick={() =>
                      onUpdateLayer(
                        (l) => ({
                          ...l,
                          imageDuotone: 'custom',
                          imageDuotoneShadow: resolvedDuo.duotoneHighlight,
                          imageDuotoneHighlight: resolvedDuo.duotoneShadow,
                          imageDuotoneIntensity:
                            l.imageDuotoneIntensity && l.imageDuotoneIntensity > 0
                              ? l.imageDuotoneIntensity
                              : 0.85,
                        }),
                        true
                      )
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-studio-border bg-studio-surface text-studio-text"
                  >
                    <ArrowLeftRight className="h-4 w-4" />
                  </button>
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-studio-muted">Luzes</span>
                    <input
                      type="color"
                      value={resolvedDuo.duotoneHighlight}
                      onChange={(e) =>
                        onUpdateLayer((l) => ({
                          ...l,
                          imageDuotone: 'custom',
                          imageDuotoneShadow: l.imageDuotoneShadow ?? resolvedDuo.duotoneShadow,
                          imageDuotoneHighlight: e.target.value,
                          imageDuotoneIntensity:
                            l.imageDuotoneIntensity && l.imageDuotoneIntensity > 0
                              ? l.imageDuotoneIntensity
                              : 0.85,
                        }))
                      }
                      className="h-10 w-full cursor-pointer rounded-xl border border-studio-border bg-studio-surface p-0.5"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-studio-muted">Intensidade do Duotone</span>
                    <span className="font-semibold tabular-nums text-studio-text">
                      {Math.round(resolvedDuo.duotoneIntensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={resolvedDuo.duotoneIntensity}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      onUpdateLayer((l) => ({
                        ...l,
                        imageDuotone:
                          next <= 0
                            ? 'none'
                            : l.imageDuotone && l.imageDuotone !== 'none'
                              ? l.imageDuotone
                              : 'custom',
                        imageDuotoneShadow: l.imageDuotoneShadow ?? resolvedDuo.duotoneShadow,
                        imageDuotoneHighlight:
                          l.imageDuotoneHighlight ?? resolvedDuo.duotoneHighlight,
                        imageDuotoneIntensity: next,
                      }));
                    }}
                    className="h-8 w-full accent-blue-500"
                  />
                </label>
              </div>
            );
          })()}
        </div>

        {/* Filtros de Foto */}
        <div className="space-y-3 rounded-xl border border-studio-border bg-studio-bg p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-studio-text">Ajustes de Foto</span>
            <button
              type="button"
              onClick={() =>
                onUpdateLayer(
                  (l) => ({
                    ...l,
                    imageDuotone: 'none',
                    imageDuotoneShadow: undefined,
                    imageDuotoneHighlight: undefined,
                    imageDuotoneIntensity: 0,
                    style: {
                      ...l.style,
                      filterBrightness: 1,
                      filterContrast: 1,
                      filterSaturate: 1,
                      filterBlur: 0,
                    },
                  }),
                  true
                )
              }
              className="flex h-9 items-center gap-1 rounded-lg border border-studio-border px-2.5 text-[11px] font-semibold text-studio-muted"
            >
              <RotateCcw className="h-3 w-3" /> Resetar
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] text-studio-muted tabular-nums">
                Brilho ({Math.round(brightness * 100)}%)
              </span>
              <input
                type="range"
                min={0.4}
                max={1.8}
                step={0.05}
                value={brightness}
                onChange={(e) =>
                  onUpdateLayer((l) => ({
                    ...l,
                    style: { ...l.style, filterBrightness: Number(e.target.value) },
                  }))
                }
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-studio-muted tabular-nums">
                Contraste ({Math.round(contrast * 100)}%)
              </span>
              <input
                type="range"
                min={0.4}
                max={1.8}
                step={0.05}
                value={contrast}
                onChange={(e) =>
                  onUpdateLayer((l) => ({
                    ...l,
                    style: { ...l.style, filterContrast: Number(e.target.value) },
                  }))
                }
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-studio-muted tabular-nums">
                Saturação ({Math.round(saturate * 100)}%)
              </span>
              <input
                type="range"
                min={0}
                max={2.2}
                step={0.05}
                value={saturate}
                onChange={(e) =>
                  onUpdateLayer((l) => ({
                    ...l,
                    style: { ...l.style, filterSaturate: Number(e.target.value) },
                  }))
                }
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-studio-muted tabular-nums">
                Desfoque ({blur}px)
              </span>
              <input
                type="range"
                min={0}
                max={16}
                step={1}
                value={blur}
                onChange={(e) =>
                  onUpdateLayer((l) => ({
                    ...l,
                    style: { ...l.style, filterBlur: Number(e.target.value) },
                  }))
                }
                className="w-full"
              />
            </label>
          </div>
        </div>

        {/* Enquadramento, Borda & Sombra */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() =>
              onUpdateLayer((l) => ({ ...l, style: { ...l.style, mediaFit: 'cover' } }), true)
            }
            className={`h-11 rounded-xl border text-xs font-semibold ${
              (st.mediaFit ?? 'cover') === 'cover'
                ? 'border-blue-500 bg-blue-600 text-white'
                : 'border-studio-border bg-studio-bg text-studio-text'
            }`}
          >
            Preencher
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateLayer((l) => ({ ...l, style: { ...l.style, mediaFit: 'contain' } }), true)
            }
            className={`h-11 rounded-xl border text-xs font-semibold ${
              st.mediaFit === 'contain'
                ? 'border-blue-500 bg-blue-600 text-white'
                : 'border-studio-border bg-studio-bg text-studio-text'
            }`}
          >
            Ajustar
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateLayer(
                (l) => ({ ...l, style: { ...l.style, boxShadow: !l.style.boxShadow } }),
                true
              )
            }
            className={`h-11 rounded-xl border text-xs font-semibold ${
              st.boxShadow
                ? 'border-blue-500 bg-blue-600 text-white'
                : 'border-studio-border bg-studio-bg text-studio-text'
            }`}
          >
            Sombra
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] text-studio-muted tabular-nums">
              Arredondar ({st.borderRadius ?? 0}px)
            </span>
            <input
              type="range"
              min={0}
              max={64}
              step={2}
              value={st.borderRadius ?? 0}
              onChange={(e) =>
                onUpdateLayer((l) => ({
                  ...l,
                  style: { ...l.style, borderRadius: Number(e.target.value) },
                }))
              }
              className="w-full"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-studio-muted tabular-nums">
              Espessura borda ({st.borderWidth ?? 0}px)
            </span>
            <input
              type="range"
              min={0}
              max={12}
              step={1}
              value={st.borderWidth ?? 0}
              onChange={(e) =>
                onUpdateLayer((l) => ({
                  ...l,
                  style: {
                    ...l.style,
                    borderWidth: Number(e.target.value),
                    borderColor: l.style.borderColor ?? '#ffffff',
                  },
                }))
              }
              className="w-full"
            />
          </label>
        </div>
      </div>
    );
  }

  const isTextLike =
    layer.kind === 'text' ||
    layer.kind === 'badge' ||
    layer.kind === 'countdown' ||
    layer.kind === 'ticker';

  if (isTextLike) {
    const activeEffect = st.textEffect ?? 'none';
    const activeShadow = st.textShadowStyle ?? (st.textShadow ? 'deep' : 'none');

    return (
      <div className="space-y-4">
        {layer.kind === 'text' && (
          <div className="space-y-2">
            <span className="text-xs font-semibold text-studio-muted">Efeito de Texto</span>
            <div className="grid grid-cols-5 gap-1.5">
              {(Object.keys(STUDIO_TEXT_EFFECT_LABELS) as StudioTextEffect[]).map((eff) => (
                <button
                  key={eff}
                  type="button"
                  onClick={() =>
                    onUpdateLayer(
                      (l) => ({
                        ...l,
                        style: {
                          ...l.style,
                          textEffect: eff,
                          textEffectThickness: l.style.textEffectThickness ?? 3,
                          textEffectOffset: l.style.textEffectOffset ?? 6,
                          textEffectColor:
                            eff === 'glitch'
                              ? l.style.textEffectColor ?? '#ff006e'
                              : l.style.textEffectColor ?? accentColor ?? '#38bdf8',
                        },
                      }),
                      true
                    )
                  }
                  className={`h-11 rounded-xl border text-xs font-semibold whitespace-nowrap ${
                    activeEffect === eff
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-studio-border bg-studio-bg text-studio-text'
                  }`}
                >
                  {STUDIO_TEXT_EFFECT_LABELS[eff]}
                </button>
              ))}
            </div>
            {activeEffect !== 'none' && (
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-studio-border bg-studio-bg p-3">
                <label className="space-y-1">
                  <span className="text-[11px] text-studio-muted tabular-nums">
                    Deslocamento ({st.textEffectOffset ?? 6})
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={15}
                    step={1}
                    value={st.textEffectOffset ?? 6}
                    onChange={(e) =>
                      onUpdateLayer((l) => ({
                        ...l,
                        style: { ...l.style, textEffectOffset: Number(e.target.value) },
                      }))
                    }
                    className="w-full"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-studio-muted">Cor do efeito</span>
                  <input
                    type="color"
                    value={st.textEffectColor ?? accentColor ?? '#38bdf8'}
                    onChange={(e) =>
                      onUpdateLayer((l) => ({
                        ...l,
                        style: { ...l.style, textEffectColor: e.target.value },
                      }))
                    }
                    className="h-9 w-full cursor-pointer rounded-lg border border-studio-border bg-studio-surface p-0.5"
                  />
                </label>
              </div>
            )}

            {/* Metal 3D Flyer Pro */}
            <div className="space-y-2 border-t border-studio-border pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-studio-muted">Metal 3D (Flyer Pro)</span>
                {st.textMetalStyle && st.textMetalStyle !== 'none' && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLayer(
                        (l) => ({ ...l, style: { ...l.style, textMetalStyle: 'none' } }),
                        true
                      )
                    }
                    className="text-[11px] font-semibold text-blue-500"
                  >
                    Limpar
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(STUDIO_METAL_LABELS) as StudioMetalPreset[]).map((preset) => {
                  const active = (st.textMetalStyle ?? 'none') === preset;
                  const swatch =
                    preset === 'none'
                      ? undefined
                      : STUDIO_METAL_SPECS[preset]?.swatch;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        onUpdateLayer(
                          (l) => ({
                            ...l,
                            style: { ...l.style, textMetalStyle: preset },
                          }),
                          true
                        )
                      }
                      className={`flex h-11 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-semibold whitespace-nowrap ${
                        active
                          ? 'border-blue-500 bg-blue-600 text-white'
                          : 'border-studio-border bg-studio-bg text-studio-text'
                      }`}
                    >
                      {swatch && (
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/25"
                          style={{ background: swatch }}
                        />
                      )}
                      <span className="truncate">{STUDIO_METAL_LABELS[preset]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Curvatura & Anel Orbital 360° */}
            <div className="space-y-2.5 border-t border-studio-border pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-studio-muted">
                  Curvatura & Anel 360°
                </span>
                {((st.textCurve ?? 0) !== 0 || st.textCurveMode === 'circle') && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLayer(
                        (l) => ({
                          ...l,
                          style: { ...l.style, textCurve: 0, textCurveMode: 'arc' },
                        }),
                        true
                      )
                    }
                    className="text-[11px] font-semibold text-blue-500"
                  >
                    Deixar reto
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLayer(
                      (l) => ({ ...l, style: { ...l.style, textCurveMode: 'arc' } }),
                      true
                    )
                  }
                  className={`h-11 rounded-xl border text-xs font-semibold whitespace-nowrap ${
                    (st.textCurveMode ?? 'arc') === 'arc'
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-studio-border bg-studio-bg text-studio-text'
                  }`}
                >
                  Arco Curvo
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLayer(
                      (l) => ({
                        ...l,
                        style: {
                          ...l.style,
                          textCurveMode: 'circle',
                          textCurveRadius: l.style.textCurveRadius ?? 74,
                        },
                      }),
                      true
                    )
                  }
                  className={`h-11 rounded-xl border text-xs font-semibold whitespace-nowrap ${
                    st.textCurveMode === 'circle'
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-studio-border bg-studio-bg text-studio-text'
                  }`}
                >
                  Anel 360°
                </button>
              </div>
              {st.textCurveMode === 'circle' ? (
                <label className="block space-y-1">
                  <span className="text-[11px] text-studio-muted tabular-nums">
                    Raio do anel ({st.textCurveRadius ?? 74}%)
                  </span>
                  <input
                    type="range"
                    min={28}
                    max={98}
                    step={2}
                    value={st.textCurveRadius ?? 74}
                    onChange={(e) =>
                      onUpdateLayer((l) => ({
                        ...l,
                        style: { ...l.style, textCurveRadius: Number(e.target.value) },
                      }))
                    }
                    className="w-full"
                  />
                </label>
              ) : (
                <label className="block space-y-1">
                  <span className="text-[11px] text-studio-muted tabular-nums">
                    Curva do arco ({st.textCurve ?? 0}%)
                  </span>
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    step={2}
                    value={st.textCurve ?? 0}
                    onChange={(e) =>
                      onUpdateLayer((l) => ({
                        ...l,
                        style: { ...l.style, textCurve: Number(e.target.value) },
                      }))
                    }
                    className="w-full"
                  />
                </label>
              )}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <span className="text-xs font-semibold text-studio-muted">Sombra & Brilho</span>
          <div className="grid grid-cols-3 gap-1.5">
            {(Object.keys(STUDIO_TEXT_SHADOW_LABELS) as StudioTextShadowStyle[]).map((sh) => (
              <button
                key={sh}
                type="button"
                onClick={() =>
                  onUpdateLayer(
                    (l) => ({
                      ...l,
                      style: {
                        ...l.style,
                        textShadowStyle: sh,
                        textShadow: sh !== 'none',
                      },
                    }),
                    true
                  )
                }
                className={`h-11 rounded-xl border px-2 text-xs font-semibold truncate ${
                  activeShadow === sh
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-studio-border bg-studio-bg text-studio-text'
                }`}
              >
                {STUDIO_TEXT_SHADOW_LABELS[sh]}
              </button>
            ))}
          </div>
        </div>

        {/* Contorno, Espaçamento & Caixa */}
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-studio-border bg-studio-bg p-3">
          <label className="space-y-1">
            <span className="text-[11px] text-studio-muted tabular-nums">
              Contorno ({st.textStrokeWidth ?? 0}px)
            </span>
            <input
              type="range"
              min={0}
              max={6}
              step={0.5}
              value={st.textStrokeWidth ?? 0}
              onChange={(e) =>
                onUpdateLayer((l) => ({
                  ...l,
                  style: {
                    ...l.style,
                    textStrokeWidth: Number(e.target.value),
                    textStrokeColor: l.style.textStrokeColor ?? '#000000',
                  },
                }))
              }
              className="w-full"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-studio-muted">Cor do contorno</span>
            <input
              type="color"
              value={st.textStrokeColor ?? '#000000'}
              onChange={(e) =>
                onUpdateLayer((l) => ({
                  ...l,
                  style: { ...l.style, textStrokeColor: e.target.value },
                }))
              }
              className="h-9 w-full cursor-pointer rounded-lg border border-studio-border bg-studio-surface p-0.5"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-studio-muted tabular-nums">
              Entre letras ({(st.letterSpacingEm ?? 0).toFixed(2)}em)
            </span>
            <input
              type="range"
              min={-0.06}
              max={0.4}
              step={0.02}
              value={st.letterSpacingEm ?? 0}
              onChange={(e) =>
                onUpdateLayer((l) => ({
                  ...l,
                  style: { ...l.style, letterSpacingEm: Number(e.target.value) },
                }))
              }
              className="w-full"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-studio-muted tabular-nums">
              Altura linha ({(st.lineHeight ?? 1.15).toFixed(2)})
            </span>
            <input
              type="range"
              min={0.85}
              max={1.85}
              step={0.05}
              value={st.lineHeight ?? 1.15}
              onChange={(e) =>
                onUpdateLayer((l) => ({
                  ...l,
                  style: { ...l.style, lineHeight: Number(e.target.value) },
                }))
              }
              className="w-full"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] text-studio-muted tabular-nums">
              Opacidade fundo ({Math.round((st.bgOpacity ?? 0) * 100)}%)
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={st.bgOpacity ?? 0}
              onChange={(e) =>
                onUpdateLayer((l) => ({
                  ...l,
                  style: {
                    ...l.style,
                    bgColor: l.style.bgColor || '#0f172a',
                    bgOpacity: Number(e.target.value),
                  },
                }))
              }
              className="w-full"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-studio-muted tabular-nums">
              Cantos ({st.borderRadius ?? 0}px)
            </span>
            <input
              type="range"
              min={0}
              max={64}
              step={2}
              value={st.borderRadius ?? 0}
              onChange={(e) =>
                onUpdateLayer((l) => ({
                  ...l,
                  style: { ...l.style, borderRadius: Number(e.target.value) },
                }))
              }
              className="w-full"
            />
          </label>
        </div>
      </div>
    );
  }

  if (layer.kind === 'effect') {
    const activeVariant = st.fxVariant ?? 'flare-gold';
    const fxColor = st.fxColor ?? STUDIO_FX_VARIANT_META[activeVariant]?.defaultColor ?? '#fbbf24';
    const fxIntensity = st.fxIntensity ?? 0.9;
    const fxAll = Object.keys(STUDIO_FX_VARIANT_META) as StudioFxLayerVariant[];
    const fxShown =
      fxCat === 'all' ? fxAll : fxAll.filter((v) => STUDIO_FX_VARIANT_META[v].category === fxCat);

    return (
      <div className="space-y-4">
        <div className="space-y-2">
          <span className="text-xs font-semibold text-studio-muted">
            Flares, Fumaça &amp; Sombras ({fxAll.length})
          </span>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'flare', label: 'Flares' },
                { id: 'smoke', label: 'Fumaça' },
                { id: 'shadow', label: 'Sombras' },
                { id: 'particles', label: 'Partículas' },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setFxCat(c.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  fxCat === c.id
                    ? 'bg-amber-500 text-zinc-950'
                    : 'border border-studio-border bg-studio-bg text-studio-muted'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {fxShown.map((variant) => {
              const meta = STUDIO_FX_VARIANT_META[variant];
              const active = activeVariant === variant;
              return (
                <button
                  key={variant}
                  type="button"
                  onClick={() =>
                    onUpdateLayer(
                      (l) => ({
                        ...l,
                        name: meta.label,
                        style: {
                          ...l.style,
                          fxVariant: variant,
                          fxColor: meta.defaultColor,
                          blendMode: meta.defaultBlend,
                        },
                      }),
                      true
                    )
                  }
                  className={`flex min-h-[46px] flex-col items-start justify-center gap-1 rounded-xl border px-2.5 py-1.5 text-left ${
                    active
                      ? 'border-blue-500 bg-blue-600/15'
                      : 'border-studio-border bg-studio-bg'
                  }`}
                >
                  <div className="flex w-full items-center gap-1.5">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full border border-white/25"
                      style={{ backgroundColor: meta.defaultColor }}
                    />
                    <span className="truncate text-[11px] font-semibold text-studio-text">
                      {meta.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-studio-border bg-studio-bg p-3">
          <span className="text-[11px] font-semibold text-studio-muted">Cores rápidas</span>
          <div className="flex flex-wrap gap-1.5">
            {FX_QUICK_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() =>
                  onUpdateLayer((l) => ({ ...l, style: { ...l.style, fxColor: hex } }), true)
                }
                className={`h-7 w-7 rounded-full border ${
                  fxColor.toLowerCase() === hex ? 'border-white ring-2 ring-blue-500' : 'border-white/25'
                }`}
                style={{ backgroundColor: hex }}
                aria-label={`Cor ${hex}`}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-xl border border-studio-border bg-studio-bg p-3">
          <label className="space-y-1">
            <span className="text-[11px] text-studio-muted">Cor personalizada</span>
            <input
              type="color"
              value={fxColor}
              onChange={(e) =>
                onUpdateLayer((l) => ({ ...l, style: { ...l.style, fxColor: e.target.value } }))
              }
              className="h-10 w-full cursor-pointer rounded-xl border border-studio-border bg-studio-surface p-0.5"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-studio-muted tabular-nums">
              Intensidade ({Math.round(fxIntensity * 100)}%)
            </span>
            <input
              type="range"
              min={0.2}
              max={1.5}
              step={0.05}
              value={fxIntensity}
              onChange={(e) =>
                onUpdateLayer((l) => ({
                  ...l,
                  style: { ...l.style, fxIntensity: Number(e.target.value) },
                }))
              }
              className="mt-2 w-full"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-studio-muted tabular-nums">
              Opacidade ({Math.round(layer.opacity * 100)}%)
            </span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={layer.opacity}
              onChange={(e) =>
                onUpdateLayer((l) => ({ ...l, opacity: Number(e.target.value) }))
              }
              className="mt-2 w-full"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-studio-muted">Mesclagem</span>
            <select
              value={st.blendMode ?? 'screen'}
              onChange={(e) =>
                onUpdateLayer(
                  (l) => ({
                    ...l,
                    style: { ...l.style, blendMode: e.target.value as StudioBlendMode },
                  }),
                  true
                )
              }
              className="h-10 w-full rounded-xl border border-studio-border bg-studio-surface px-2 text-xs text-studio-text"
            >
              {(Object.keys(STUDIO_BLEND_MODE_LABELS) as StudioBlendMode[]).map((bm) => (
                <option key={bm} value={bm}>
                  {STUDIO_BLEND_MODE_LABELS[bm]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    );
  }

  // Shapes, Graphics & Others
  return (
    <div className="space-y-4">
      {layer.kind === 'shape' && (() => {
        const curV = st.shapeVariant ?? 'rect';
        const curIsOutline = Boolean(SHAPE_VARIANTS.find((s) => s.id === curV)?.outline);
        return (
          <div className="space-y-3">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-studio-muted">
                Formas sólidas e vazadas ({SHAPE_VARIANTS.length})
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {SHAPE_VARIANTS.map((sv) => (
                  <button
                    key={sv.id}
                    type="button"
                    onClick={() =>
                      onUpdateLayer(
                        (l) => ({
                          ...l,
                          style: {
                            ...l.style,
                            shapeVariant: sv.id,
                            ...(sv.outline
                              ? {
                                  bgColor: 'transparent',
                                  bgOpacity: 0,
                                  borderWidth: Math.max(2, l.style.borderWidth ?? 4),
                                  borderColor: l.style.borderColor ?? '#ffffff',
                                }
                              : {
                                  bgColor:
                                    l.style.bgColor === 'transparent'
                                      ? accentColor
                                      : l.style.bgColor,
                                  bgOpacity: l.style.bgOpacity === 0 ? 0.92 : l.style.bgOpacity,
                                }),
                          },
                        }),
                        true
                      )
                    }
                    className={`h-10 rounded-xl border text-[11px] font-semibold truncate px-1.5 ${
                      curV === sv.id
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-studio-border bg-studio-bg text-studio-text'
                    }`}
                  >
                    {sv.label}
                  </button>
                ))}
              </div>
            </div>
            {curIsOutline && (
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-studio-border bg-studio-bg p-3">
                <label className="space-y-1">
                  <span className="text-[11px] text-studio-muted">Cor da borda</span>
                  <input
                    type="color"
                    value={st.borderColor ?? '#ffffff'}
                    onChange={(e) =>
                      onUpdateLayer((l) => ({
                        ...l,
                        style: { ...l.style, borderColor: e.target.value },
                      }))
                    }
                    className="h-9 w-full cursor-pointer rounded-lg border border-studio-border bg-studio-surface p-0.5"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-studio-muted tabular-nums">
                    Borda ({st.borderWidth ?? 4}px)
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={20}
                    step={1}
                    value={st.borderWidth ?? 4}
                    onChange={(e) =>
                      onUpdateLayer((l) => ({
                        ...l,
                        style: { ...l.style, borderWidth: Number(e.target.value) },
                      }))
                    }
                    className="mt-2 w-full"
                  />
                </label>
              </div>
            )}
          </div>
        );
      })()}

      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1">
          <span className="text-[11px] text-studio-muted tabular-nums">
            Opacidade ({Math.round(layer.opacity * 100)}%)
          </span>
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            value={layer.opacity}
            onChange={(e) => onUpdateLayer((l) => ({ ...l, opacity: Number(e.target.value) }))}
            className="w-full"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-studio-muted tabular-nums">
            Borda ({st.borderWidth ?? 0}px)
          </span>
          <input
            type="range"
            min={0}
            max={14}
            step={1}
            value={st.borderWidth ?? 0}
            onChange={(e) =>
              onUpdateLayer((l) => ({
                ...l,
                style: {
                  ...l.style,
                  borderWidth: Number(e.target.value),
                  borderColor: l.style.borderColor ?? '#ffffff',
                },
              }))
            }
            className="w-full"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-studio-muted tabular-nums">
            Cantos ({st.borderRadius ?? 0}px)
          </span>
          <input
            type="range"
            min={0}
            max={64}
            step={2}
            value={st.borderRadius ?? 0}
            onChange={(e) =>
              onUpdateLayer((l) => ({
                ...l,
                style: { ...l.style, borderRadius: Number(e.target.value) },
              }))
            }
            className="w-full"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-studio-muted">Mesclagem</span>
          <select
            value={st.blendMode ?? 'normal'}
            onChange={(e) =>
              onUpdateLayer(
                (l) => ({
                  ...l,
                  style: { ...l.style, blendMode: e.target.value as StudioBlendMode },
                }),
                true
              )
            }
            className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-text"
          >
            {(Object.keys(STUDIO_BLEND_MODE_LABELS) as StudioBlendMode[]).map((bm) => (
              <option key={bm} value={bm}>
                {STUDIO_BLEND_MODE_LABELS[bm]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() =>
            onUpdateLayer(
              (l) => ({ ...l, style: { ...l.style, boxShadow: !l.style.boxShadow } }),
              true
            )
          }
          className={`h-11 rounded-xl border text-xs font-semibold ${
            st.boxShadow
              ? 'border-blue-500 bg-blue-600 text-white'
              : 'border-studio-border bg-studio-bg text-studio-text'
          }`}
        >
          {st.boxShadow ? 'Sombra ativa' : 'Ativar sombra'}
        </button>
        <button
          type="button"
          onClick={() =>
            onUpdateLayer(
              (l) => ({
                ...l,
                style: {
                  ...l.style,
                  borderStyle:
                    ((l.style.borderStyle ?? 'solid') === 'solid'
                      ? 'dashed'
                      : l.style.borderStyle === 'dashed'
                        ? 'double'
                        : 'solid') as StudioBorderStyle,
                },
              }),
              true
            )
          }
          className="h-11 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text"
        >
          Traço: {st.borderStyle ?? 'solid'}
        </button>
      </div>
    </div>
  );
}

// ─── Background, Textures, Patterns & Atmospheric Overlays ───────────────────

interface MobileBackgroundFxSheetProps {
  background: StudioBackground;
  onUpdateBg: (patch: Partial<StudioBackground>, immediate?: boolean) => void;
  onOpenPhotosTab: () => void;
}

export function MobileBackgroundFxSheet({
  background,
  onUpdateBg,
  onOpenPhotosTab,
}: MobileBackgroundFxSheetProps) {
  const [tab, setTab] = useState<'color' | 'fx' | 'pattern'>('color');
  const [bgCat, setBgCat] = useState<'all' | StudioBgCategory>('all');

  const filteredPresets = useMemo(
    () =>
      bgCat === 'all'
        ? STUDIO_GRADIENT_PRESETS.slice(0, 32)
        : STUDIO_GRADIENT_PRESETS.filter((p) => p.category === bgCat),
    [bgCat]
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={() => setTab('color')}
          className={`h-11 rounded-xl text-xs font-semibold ${
            tab === 'color'
              ? 'bg-blue-600 text-white'
              : 'border border-studio-border bg-studio-bg text-studio-muted'
          }`}
        >
          Cores
        </button>
        <button
          type="button"
          onClick={() => setTab('fx')}
          className={`h-11 rounded-xl text-xs font-semibold ${
            tab === 'fx'
              ? 'bg-blue-600 text-white'
              : 'border border-studio-border bg-studio-bg text-studio-muted'
          }`}
        >
          Luz/Textura
        </button>
        <button
          type="button"
          onClick={() => setTab('pattern')}
          className={`h-11 rounded-xl text-xs font-semibold ${
            tab === 'pattern'
              ? 'bg-blue-600 text-white'
              : 'border border-studio-border bg-studio-bg text-studio-muted'
          }`}
        >
          Padrões
        </button>
        <button
          type="button"
          onClick={onOpenPhotosTab}
          className="h-11 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text"
        >
          Fotos
        </button>
      </div>

      {tab === 'color' && (
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: 'solid', label: 'Sólido' },
                { id: 'gradient', label: 'Gradiente' },
                { id: 'mesh', label: 'Mesh 4D' },
                { id: 'theme', label: 'Tema' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateBg({ kind: opt.id }, true)}
                className={`h-11 rounded-xl border text-xs font-semibold ${
                  background.kind === opt.id
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-studio-border bg-studio-bg text-studio-text'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] text-studio-muted">Cor 1</span>
              <input
                type="color"
                value={
                  background.kind === 'solid'
                    ? background.solidColor
                    : background.gradientColors[0]
                }
                onChange={(e) => {
                  if (background.kind === 'solid') {
                    onUpdateBg({ solidColor: e.target.value });
                  } else {
                    onUpdateBg({
                      gradientColors: [
                        e.target.value,
                        background.gradientColors[1],
                        background.gradientColors[2],
                      ],
                    });
                  }
                }}
                className="h-11 w-full cursor-pointer rounded-xl border border-studio-border bg-studio-bg p-1"
              />
            </label>
            {background.kind !== 'solid' && (
              <label className="space-y-1">
                <span className="text-[11px] text-studio-muted">Cor 2</span>
                <input
                  type="color"
                  value={background.gradientColors[1]}
                  onChange={(e) =>
                    onUpdateBg({
                      gradientColors: [
                        background.gradientColors[0],
                        e.target.value,
                        background.gradientColors[2],
                      ],
                    })
                  }
                  className="h-11 w-full cursor-pointer rounded-xl border border-studio-border bg-studio-bg p-1"
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] text-studio-muted tabular-nums">
                Escurecer ({Math.round(background.scrimOpacity * 100)}%)
              </span>
              <input
                type="range"
                min={0}
                max={0.85}
                step={0.05}
                value={background.scrimOpacity}
                onChange={(e) => onUpdateBg({ scrimOpacity: Number(e.target.value) })}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-studio-muted tabular-nums">
                Desfoque ({background.blurPx}px)
              </span>
              <input
                type="range"
                min={0}
                max={24}
                step={1}
                value={background.blurPx}
                onChange={(e) => onUpdateBg({ blurPx: Number(e.target.value) })}
                className="w-full"
              />
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-studio-muted">Fundos Curados 1-Toque</span>
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setBgCat('all')}
                className={`h-10 shrink-0 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
                  bgCat === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'border border-studio-border bg-studio-bg text-studio-muted'
                }`}
              >
                Destaques
              </button>
              {(Object.keys(STUDIO_BG_CATEGORY_LABELS) as StudioBgCategory[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setBgCat(c)}
                  className={`h-10 shrink-0 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
                    bgCat === c
                      ? 'bg-blue-600 text-white'
                      : 'border border-studio-border bg-studio-bg text-studio-muted'
                  }`}
                >
                  {STUDIO_BG_CATEGORY_LABELS[c]}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {filteredPresets.map((p) => {
                const bgCss = `linear-gradient(${p.angle}deg, ${p.colors.filter(Boolean).join(', ')})`;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      onUpdateBg(
                        {
                          kind: p.kind,
                          gradientStyle: p.style,
                          gradientAngle: p.angle,
                          gradientColors: p.colors,
                          meshColors: p.meshColors,
                          gradientAnimated: Boolean(p.animated),
                        },
                        true
                      )
                    }
                    className="overflow-hidden rounded-xl border border-studio-border bg-studio-bg text-left"
                  >
                    <div className="h-12 w-full" style={{ background: bgCss }} />
                    <div className="truncate px-2 py-1.5 text-[10px] font-semibold text-studio-text">
                      {p.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'fx' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-studio-muted">
                Luz & Partículas de Atmosfera
              </span>
              {background.overlayEffect && background.overlayEffect !== 'none' && (
                <input
                  type="color"
                  value={background.overlayColor ?? '#fbbf24'}
                  onChange={(e) => onUpdateBg({ overlayColor: e.target.value })}
                  className="h-8 w-10 cursor-pointer rounded-lg border border-studio-border bg-studio-bg p-0.5"
                />
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {STUDIO_OVERLAY_EFFECTS.map((ef) => {
                const active = (background.overlayEffect ?? 'none') === ef.id;
                return (
                  <button
                    key={ef.id}
                    type="button"
                    onClick={() =>
                      onUpdateBg(
                        {
                          overlayEffect: ef.id,
                          overlayColor: ef.id === 'none' ? undefined : ef.defaultColor,
                          overlayIntensity:
                            ef.id === 'none' ? 0 : background.overlayIntensity ?? 0.65,
                        },
                        true
                      )
                    }
                    className={`min-h-[48px] rounded-xl border px-3 py-1.5 text-left ${
                      active
                        ? 'border-blue-500 bg-blue-600/15'
                        : 'border-studio-border bg-studio-bg'
                    }`}
                  >
                    <div className="truncate text-xs font-semibold text-studio-text">{ef.name}</div>
                    <div className="truncate text-[10px] text-studio-muted">{ef.description}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 border-t border-studio-border pt-3">
            <span className="text-xs font-semibold text-studio-muted">
              Fumaça &amp; Brilhos na Frente (Sobre Retratos)
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {STUDIO_FRONT_EFFECTS.map((ef) => {
                const active = (background.frontEffect ?? 'none') === ef.id;
                return (
                  <button
                    key={`front-${ef.id}`}
                    type="button"
                    onClick={() =>
                      onUpdateBg(
                        {
                          frontEffect: ef.id,
                          frontEffectColor: ef.id === 'none' ? undefined : ef.defaultColor,
                          frontEffectIntensity:
                            ef.id === 'none' ? 0 : Math.max(0.55, background.frontEffectIntensity ?? 0.65),
                        },
                        true
                      )
                    }
                    className={`min-h-[48px] rounded-xl border px-3 py-1.5 text-left ${
                      active
                        ? 'border-blue-500 bg-blue-600/15'
                        : 'border-studio-border bg-studio-bg'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/25"
                        style={{ backgroundColor: ef.defaultColor }}
                      />
                      <span className="truncate text-xs font-semibold text-studio-text">
                        {ef.name}
                      </span>
                    </div>
                    <div className="truncate text-[10px] text-studio-muted">{ef.description}</div>
                  </button>
                );
              })}
            </div>
            {background.frontEffect && background.frontEffect !== 'none' && (
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-studio-border bg-studio-bg p-3">
                <label className="space-y-1">
                  <span className="text-[11px] text-studio-muted">Cor frontal</span>
                  <input
                    type="color"
                    value={background.frontEffectColor ?? '#e2e8f0'}
                    onChange={(e) => onUpdateBg({ frontEffectColor: e.target.value })}
                    className="h-10 w-full cursor-pointer rounded-xl border border-studio-border bg-studio-surface p-0.5"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-studio-muted tabular-nums">
                    Força ({Math.round((background.frontEffectIntensity ?? 0.65) * 100)}%)
                  </span>
                  <input
                    type="range"
                    min={0.15}
                    max={1}
                    step={0.05}
                    value={background.frontEffectIntensity ?? 0.65}
                    onChange={(e) => onUpdateBg({ frontEffectIntensity: Number(e.target.value) })}
                    className="mt-2 w-full"
                  />
                </label>
              </div>
            )}
            <div className="rounded-xl border border-studio-border bg-studio-bg p-3">
              <label className="space-y-1">
                <span className="text-[11px] text-studio-muted tabular-nums">
                  Atmosfera · Fumaça &amp; Luz ({Math.round((background.atmosphereIntensity ?? 0.78) * 100)}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={background.atmosphereIntensity ?? 0.78}
                  onChange={(e) => onUpdateBg({ atmosphereIntensity: Number(e.target.value) })}
                  className="mt-1 w-full"
                />
              </label>
            </div>
          </div>

          <div className="space-y-2 border-t border-studio-border pt-3">
            <span className="text-xs font-semibold text-studio-muted">Texturas de Superfície</span>
            <div className="grid grid-cols-2 gap-1.5">
              {STUDIO_TEXTURES.map((tx) => {
                const active = (background.textureId ?? 'none') === tx.id;
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() =>
                      onUpdateBg(
                        {
                          textureId: tx.id,
                          textureOpacity: tx.id === 'none' ? 0 : background.textureOpacity ?? 0.25,
                        },
                        true
                      )
                    }
                    className={`h-11 rounded-xl border px-3 text-left text-xs font-semibold ${
                      active
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-studio-border bg-studio-bg text-studio-text'
                    }`}
                  >
                    {tx.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-studio-border bg-studio-bg p-3">
            <label className="space-y-1">
              <span className="text-[11px] text-studio-muted tabular-nums">
                Intensidade luz ({Math.round((background.overlayIntensity ?? 0.65) * 100)}%)
              </span>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={background.overlayIntensity ?? 0.65}
                onChange={(e) => onUpdateBg({ overlayIntensity: Number(e.target.value) })}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-studio-muted tabular-nums">
                Vinheta bordas ({Math.round((background.vignetteStrength ?? 0) * 100)}%)
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={background.vignetteStrength ?? 0}
                onChange={(e) => onUpdateBg({ vignetteStrength: Number(e.target.value) })}
                className="w-full"
              />
            </label>
          </div>
        </div>
      )}

      {tab === 'pattern' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] text-studio-muted tabular-nums">
                Opacidade padrão ({Math.round((background.patternOpacity ?? 0.16) * 100)}%)
              </span>
              <input
                type="range"
                min={0.04}
                max={0.6}
                step={0.02}
                value={background.patternOpacity ?? 0.16}
                onChange={(e) => onUpdateBg({ patternOpacity: Number(e.target.value) })}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-studio-muted">Cor do padrão</span>
              <input
                type="color"
                value={background.patternColor ?? '#ffffff'}
                onChange={(e) => onUpdateBg({ patternColor: e.target.value })}
                className="h-9 w-full cursor-pointer rounded-lg border border-studio-border bg-studio-bg p-0.5"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {STUDIO_PATTERNS.map((pat) => {
              const active = (background.patternId ?? 'none') === pat.id;
              const preview = buildPatternDataUri(pat.id, '#ffffff');
              return (
                <button
                  key={pat.id}
                  type="button"
                  onClick={() =>
                    onUpdateBg(
                      {
                        patternId: pat.id,
                        patternColor: background.patternColor ?? '#ffffff',
                        patternOpacity: pat.id === 'none' ? 0 : background.patternOpacity ?? 0.16,
                      },
                      true
                    )
                  }
                  className={`flex flex-col overflow-hidden rounded-xl border text-left ${
                    active
                      ? 'border-blue-500 bg-blue-600/15'
                      : 'border-studio-border bg-studio-bg'
                  }`}
                >
                  <div
                    className="h-12 w-full bg-slate-900"
                    style={
                      preview
                        ? {
                            backgroundImage: preview.uri,
                            backgroundSize: `${Math.max(16, Math.round(preview.tileSize * 0.7))}px`,
                          }
                        : undefined
                    }
                  />
                  <span className="truncate px-2 py-1.5 text-[10px] font-semibold text-studio-text">
                    {pat.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Elements & 128+ Sacred Vector Graphics Picker ───────────────────────────

interface MobileElementsSheetProps {
  onAddLayer: (kind: StudioLayerKind) => void;
  onAddGraphic: (graphic: StudioGraphicItem) => void;
  onAddEffect?: (variant: StudioFxLayerVariant) => void;
}

export function MobileElementsSheet({
  onAddLayer,
  onAddGraphic,
  onAddEffect,
}: MobileElementsSheetProps) {
  const [tab, setTab] = useState<'blocks' | 'fx' | 'graphics'>('blocks');
  const [fxCat, setFxCat] = useState<'all' | 'flare' | 'smoke' | 'shadow' | 'particles'>('all');
  const [cat, setCat] = useState<'all' | StudioGraphicCategory>('all');
  const [query, setQuery] = useState('');

  const filteredGraphics = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STUDIO_GRAPHICS.filter((g) => {
      if (cat !== 'all' && g.category !== cat) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q)) ||
        STUDIO_GRAPHIC_CATEGORY_LABELS[g.category].toLowerCase().includes(q)
      );
    });
  }, [cat, query]);

  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => setTab('blocks')}
          className={`flex h-11 items-center justify-center gap-1 rounded-xl px-2 text-xs font-semibold whitespace-nowrap ${
            tab === 'blocks'
              ? 'bg-blue-600 text-white'
              : 'border border-studio-border bg-studio-bg text-studio-muted'
          }`}
        >
          <Layers className="h-3.5 w-3.5 shrink-0" /> Blocos &amp; QR
        </button>
        <button
          type="button"
          onClick={() => setTab('fx')}
          className={`flex h-11 items-center justify-center gap-1 rounded-xl px-2 text-xs font-semibold whitespace-nowrap ${
            tab === 'fx'
              ? 'bg-blue-600 text-white'
              : 'border border-studio-border bg-studio-bg text-studio-muted'
          }`}
        >
          <Wand2 className="h-3.5 w-3.5 shrink-0" /> FX ({Object.keys(STUDIO_FX_VARIANT_META).length})
        </button>
        <button
          type="button"
          onClick={() => setTab('graphics')}
          className={`flex h-11 items-center justify-center gap-1 rounded-xl px-2 text-xs font-semibold whitespace-nowrap ${
            tab === 'graphics'
              ? 'bg-blue-600 text-white'
              : 'border border-studio-border bg-studio-bg text-studio-muted'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" /> Figurinhas
        </button>
      </div>

      {tab === 'blocks' ? (
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { kind: 'text', label: 'Texto', desc: 'Título, metal 3D ou anel 360°' },
              { kind: 'badge', label: 'Selo / Pílula', desc: 'Etiqueta destacada' },
              { kind: 'shape', label: 'Forma / Card', desc: 'Caixa, círculo, arco, linha' },
              { kind: 'image', label: 'Foto da Galeria', desc: 'Retrato sem fundo offline' },
              { kind: 'effect', label: 'Flare & Fumaça', desc: 'Camada óptica sobre retratos' },
              { kind: 'pix-qr', label: 'QR Code PIX', desc: 'Ofertas com chave da igreja' },
              { kind: 'instagram-qr', label: 'Instagram QR', desc: 'Convite com @ e código' },
              { kind: 'logo', label: 'Logo da Igreja', desc: 'Marca salva nas preferências' },
              { kind: 'agenda', label: 'Agenda / Horários', desc: 'Grade organizada de horários' },
              { kind: 'countdown', label: 'Contagem Regressiva', desc: 'Timer para início do culto' },
              { kind: 'ticker', label: 'Faixa Deslizante', desc: 'Rodapé com aviso contínuo' },
            ] as Array<{ kind: StudioLayerKind; label: string; desc: string }>
          ).map((item) => (
            <button
              key={item.kind}
              type="button"
              onClick={() => onAddLayer(item.kind)}
              className="flex min-h-[56px] items-center gap-2.5 rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-left active:scale-[0.98]"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600/12 text-blue-500">
                <Plus className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-studio-text">{item.label}</div>
                <div className="truncate text-[10px] text-studio-muted">{item.desc}</div>
              </div>
            </button>
          ))}
        </div>
      ) : tab === 'fx' ? (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'flare', label: 'Flares' },
                { id: 'smoke', label: 'Fumaça' },
                { id: 'shadow', label: 'Sombras' },
                { id: 'particles', label: 'Partículas' },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setFxCat(c.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  fxCat === c.id
                    ? 'bg-amber-500 text-zinc-950'
                    : 'border border-studio-border bg-studio-bg text-studio-muted'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(STUDIO_FX_VARIANT_META) as StudioFxLayerVariant[])
              .filter((v) => fxCat === 'all' || STUDIO_FX_VARIANT_META[v].category === fxCat)
              .map((variant) => {
                const meta = STUDIO_FX_VARIANT_META[variant];
                const isShadow = meta.category === 'shadow';
                const isSmoke = meta.category === 'smoke';
                const swatchBg = isShadow
                  ? `linear-gradient(to top, ${meta.defaultColor} 0%, ${meta.defaultColor}bb 50%, #64748b 100%)`
                  : isSmoke
                    ? variant === 'smoke-black'
                      ? 'radial-gradient(circle at 50% 70%, #050507 0%, #3f3f46 80%)'
                      : `radial-gradient(circle at 50% 70%, ${meta.defaultColor} 0%, transparent 80%), #0f172a`
                    : `radial-gradient(circle, #ffffff 0%, ${meta.defaultColor} 45%, transparent 100%)`;
                return (
                  <button
                    key={variant}
                    type="button"
                    onClick={() => {
                      if (onAddEffect) {
                        onAddEffect(variant);
                      } else {
                        onAddLayer('effect');
                      }
                    }}
                    className="flex min-h-[60px] items-center gap-2.5 rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-left active:scale-[0.98]"
                  >
                    <span
                      className="h-7 w-7 shrink-0 rounded-full border border-white/25"
                      style={{ background: swatchBg }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-studio-text">{meta.label}</div>
                      <div className="truncate text-[10px] text-studio-muted">
                        {meta.category === 'flare'
                          ? 'Clarão / Luz óptica'
                          : meta.category === 'smoke'
                            ? 'Fumaça de palco'
                            : meta.category === 'shadow'
                              ? 'Sombra / Vinheta'
                              : 'Brasas & Bokeh'}
                      </div>
                    </div>
                  </button>
                );
              })}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar cruz, coroa, moldura, coração..."
              className="h-11 w-full rounded-xl border border-studio-border bg-studio-bg pl-9 pr-3 text-sm text-studio-text outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setCat('all')}
              className={`h-11 shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
                cat === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'border border-studio-border bg-studio-bg text-studio-muted'
              }`}
            >
              Todos
            </button>
            {(Object.keys(STUDIO_GRAPHIC_CATEGORY_LABELS) as StudioGraphicCategory[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`h-11 shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
                  cat === c
                    ? 'bg-blue-600 text-white'
                    : 'border border-studio-border bg-studio-bg text-studio-muted'
                }`}
              >
                {STUDIO_GRAPHIC_CATEGORY_LABELS[c]}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-2">
            {filteredGraphics.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onAddGraphic(g)}
                className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg p-2 text-studio-text active:scale-95"
              >
                <svg
                  viewBox={g.viewBox}
                  className="h-8 w-8 text-blue-400"
                  // Safe internal static catalog SVG path definitions
                  dangerouslySetInnerHTML={{ __html: sanitizeInlineSvgMarkup(g.svg) }}
                />
                <span className="w-full truncate text-center text-[10px] font-medium text-studio-muted">
                  {g.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
