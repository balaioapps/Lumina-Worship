import { useState, type ReactNode } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  FlipHorizontal2,
  FlipVertical2,
  Lock,
  Paintbrush,
  Plus,
  RotateCcw,
  Trash2,
  Unlock,
  Upload,
  UserRound,
} from 'lucide-react';
import { CanvaColorGrid } from './CanvaColorPopover';
import { StudioImageEnhancePanel } from './StudioImageEnhancePanel';
import { StudioPrecisionNudgePad } from './StudioPrecisionNudgePad';
import { StudioQuickFlyerForm } from './StudioQuickFlyerForm';
import { StudioTextAccentEditor } from './StudioTextAccentEditor';
import { StudioTypographyEnhancements } from './StudioTypographyEnhancements';
import { UserFontsManager } from './UserFontsManager';
import { useUserFonts } from '../../hooks/useUserFonts';
import {
  STUDIO_ASSET_CATEGORY_LABELS,
  STUDIO_BACKGROUND_ASSETS,
  getStudioAssetById,
} from '../../data/studioAssetPack';
import {
  STUDIO_FRONT_EFFECTS,
  STUDIO_OVERLAY_EFFECTS,
  STUDIO_PATTERNS,
  STUDIO_TEXTURES,
  type StudioFrontEffectId,
} from '../../data/studioBackgrounds';
import {
  STUDIO_FONTS,
  STUDIO_FONT_CATEGORY_LABELS,
  STUDIO_TEXT_STYLE_PRESETS,
  type StudioFontCategory,
} from '../../data/studioFonts';
import {
  STUDIO_GRAPHICS,
  STUDIO_GRAPHIC_CATEGORY_LABELS,
  type StudioGraphicCategory,
} from '../../data/studioGraphics';
import { THEME_PRESETS } from '../../data/themes';
import { IMAGE_MASK_OPTIONS } from '../../lib/studioFormats';
import {
  DUOTONE_PRESETS,
  resolveImageTint,
  suggestDuotonePalettesForArt,
} from '../../lib/studioPhotoEffects';
import {
  REALISTIC_ANGLE_PRESETS,
  REALISTIC_BADGE_MATERIALS,
  REALISTIC_COUNTDOWN_STYLES,
  REALISTIC_DURATION_PRESETS_SEC,
  REALISTIC_PALETTES,
  REALISTIC_SEPARATOR_PRESETS,
  REALISTIC_TICKER_MATERIALS,
  applyRealisticPaletteToArt,
} from '../../lib/studioRealisticMaterials';
import {
  STUDIO_BLEND_MODE_LABELS,
  STUDIO_CATEGORY_LABELS,
  STUDIO_COLOR_PALETTES,
  STUDIO_EASING_LABELS,
  STUDIO_ENTRANCE_LABELS,
  STUDIO_FX_VARIANT_META,
  STUDIO_LOOP_LABELS,
  STUDIO_METAL_LABELS,
  STUDIO_TEXT_EFFECT_LABELS,
  STUDIO_TEXT_SHADOW_LABELS,
  STUDIO_TRANSITION_LABELS,
  type StudioAgendaItem,
  type StudioAnimEasing,
  type StudioArt,
  type StudioArtCategory,
  type StudioBackground,
  type StudioBgKind,
  type StudioBlendMode,
  type StudioBorderStyle,
  type StudioColorPalette,
  type StudioCutoutMode,
  type StudioDuotonePresetId,
  type StudioEntranceAnim,
  type StudioFontFamily,
  type StudioFxLayerVariant,
  type StudioImageMask,
  type StudioLayer,
  type StudioLoopAnim,
  type StudioMetalPreset,
  type StudioBadgeMaterial,
  type StudioBadgeShape,
  type StudioCountdownDigitMotion,
  type StudioCountdownStyle,
  type StudioTickerEntrance,
  type StudioTickerMaterial,
  type StudioOverlayEffectId,
  type StudioShapeVariant,
  type StudioTextEffect,
  type StudioTextShadowStyle,
  type StudioTextureId,
  type StudioTransition,
} from '../../types/studio';
import type {
  CustomMediaBg,
  InstagramConfig,
  PixOfferConfig,
  PresentationMediaItem,
} from '../../types/worship';

interface StudioInspectorProps {
  art: StudioArt;
  editMode: 'guided' | 'free';
  selectedLayer: StudioLayer | null;
  pixConfig: PixOfferConfig;
  instagramConfig: InstagramConfig;
  availableImages: Array<{ id: string; name: string; kind: 'image' | 'video' }>;
  onUpdateArt: (updater: (prev: StudioArt) => StudioArt) => void;
  onUpdateLayer: (layerId: string, updater: (prev: StudioLayer) => StudioLayer) => void;
  onApplyPalette: (palette: StudioColorPalette) => void;
  onDuplicateLayer: (layerId: string) => void;
  onDeleteLayer: (layerId: string) => void;
  onMoveLayerZ: (layerId: string, dir: 'up' | 'down') => void;
  onUploadMedia?: (files: FileList) => Promise<void>;
  onOpenGallery?: (tab: 'backgrounds' | 'text' | 'elements') => void;
  onSelectLayer?: (layerId: string) => void;
  onOpenSpeakerSwap?: (layerId: string) => void;
  onOpenCutoutBrush?: (layerId: string) => void;
  churchName?: string;
  customMedia: CustomMediaBg[];
  presentationMedia: PresentationMediaItem[];
}

function Label({ children }: { children: string }) {
  return (
    <label className="mb-1 block text-[11px] font-medium text-studio-muted">
      {children}
    </label>
  );
}

function Section({
  title,
  defaultOpen = true,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-t border-studio-border pt-2.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between py-0.5 text-left text-[11px] font-semibold text-studio-text hover:text-blue-500"
      >
        <span>{title}</span>
        {open ? (
          <ChevronDown className="h-3.5 w-3.5 text-studio-muted" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 text-studio-muted" />
        )}
      </button>
      {open && <div className="mt-2.5 space-y-2.5">{children}</div>}
    </div>
  );
}

const inputCls =
  'w-full rounded-md border border-studio-border bg-studio-surface px-2.5 py-1.5 text-xs text-studio-text outline-none focus:border-blue-500';
const selectCls =
  'w-full rounded-md border border-studio-border bg-studio-surface px-2 py-1.5 text-xs text-studio-text outline-none focus:border-blue-500';

const SHAPE_VARIANT_LABELS: Record<StudioShapeVariant, string> = {
  // Sólidas
  rect: 'Retângulo / Cartão',
  square: 'Quadrado preenchido',
  circle: 'Círculo preenchido',
  'pill-frame': 'Moldura Pílula',
  diamond: 'Losango',
  triangle: 'Triângulo',
  pentagon: 'Pentágono',
  hexagon: 'Hexágono',
  octagon: 'Octógono',
  star: 'Estrela',
  cross: 'Cruz',
  arch: 'Arco / Portal',
  ribbon: 'Fita / Faixa',
  line: 'Linha divisória',
  // Vazadas (somente a borda)
  'rect-outline': 'Retângulo vazado (só borda)',
  'square-outline': 'Quadrado vazado (só borda)',
  'rounded-outline': 'Arredondado vazado (só borda)',
  ring: 'Círculo vazado / Aro',
  'pill-outline': 'Pílula vazada (só borda)',
  'arch-outline': 'Arco / Portal vazado',
  'triangle-outline': 'Triângulo vazado (só borda)',
  'diamond-outline': 'Losango vazado (só borda)',
  'hexagon-outline': 'Hexágono vazado (só borda)',
  'double-frame': 'Moldura dupla vazada',
  'corner-frame': 'Cantoneiras vazadas',
};

const FONT_GROUPS: StudioFontCategory[] = ['display', 'sans', 'serif', 'classic', 'script', 'mono'];
const GRAPHIC_GROUPS: StudioGraphicCategory[] = [
  'cristaos',
  'selos',
  'botanico',
  'redes',
  'abstratos',
  'molduras',
  'divisores',
  'formas',
];

export function StudioInspector({
  art,
  editMode,
  selectedLayer,
  pixConfig,
  instagramConfig,
  availableImages,
  onUpdateArt,
  onUpdateLayer,
  onApplyPalette,
  onDuplicateLayer,
  onDeleteLayer,
  onMoveLayerZ,
  onUploadMedia,
  onOpenGallery,
  onSelectLayer,
  onOpenSpeakerSwap,
  onOpenCutoutBrush,
  churchName,
}: StudioInspectorProps) {
  const { userFonts } = useUserFonts();
  const updateBg = (patch: Partial<StudioBackground>) => {
    onUpdateArt((prev) => ({
      ...prev,
      background: { ...prev.background, ...patch },
    }));
  };

  const renderBackgroundControls = () => {
    const bg = art.background;
    const meshColors = bg.meshColors ?? [
      bg.gradientColors[0] ?? '#0b132b',
      bg.gradientColors[1] ?? '#1d4ed8',
      bg.gradientColors[2] ?? '#7c3aed',
      '#0f172a',
    ];

    return (
      <Section title="Fundo, Padrão & Atmosfera" defaultOpen>
        <div className="grid grid-cols-3 gap-1 rounded-md border border-studio-border bg-studio-bg p-0.5">
          {(
            [
              { id: 'theme', label: 'Tema' },
              { id: 'gradient', label: 'Degradê' },
              { id: 'mesh', label: 'Mesh' },
              { id: 'pattern', label: 'Padrão' },
              { id: 'solid', label: 'Cor' },
              { id: 'media', label: 'Mídia' },
            ] as Array<{ id: StudioBgKind; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => updateBg({ kind: opt.id })}
              className={`rounded px-1.5 py-1 text-[10px] font-medium whitespace-nowrap transition-colors ${
                bg.kind === opt.id
                  ? 'bg-blue-600 text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {onOpenGallery && (
          <button
            type="button"
            onClick={() => onOpenGallery('backgrounds')}
            className="w-full rounded-md border border-studio-border bg-studio-surface py-1.5 text-[11px] font-medium text-blue-500 hover:border-blue-500"
          >
            Abrir galeria visual de fundos (160+)
          </button>
        )}

        {bg.kind === 'theme' && (
          <div>
            <Label>Tema animado 60fps</Label>
            <select
              value={bg.themeId}
              onChange={(e) => updateBg({ themeId: e.target.value })}
              className={selectCls}
            >
              {THEME_PRESETS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {(bg.kind === 'solid' || bg.kind === 'pattern') && (
          <div>
            <Label>Cor base</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={bg.solidColor}
                onChange={(e) => updateBg({ solidColor: e.target.value })}
                className="h-8 w-10 cursor-pointer rounded border border-studio-border bg-transparent"
              />
              <input
                type="text"
                value={bg.solidColor}
                onChange={(e) => updateBg({ solidColor: e.target.value })}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>
        )}

        {bg.kind === 'gradient' && (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((idx) => (
                <div key={idx}>
                  <Label>{`Cor ${idx + 1}`}</Label>
                  <input
                    type="color"
                    value={bg.gradientColors[idx] ?? '#1d4ed8'}
                    onChange={(e) => {
                      const next: [string, string, string?] = [
                        bg.gradientColors[0],
                        bg.gradientColors[1],
                        bg.gradientColors[2] ?? bg.gradientColors[1],
                      ];
                      next[idx] = e.target.value;
                      updateBg({ gradientColors: next });
                    }}
                    className="h-8 w-full cursor-pointer rounded border border-studio-border bg-transparent"
                  />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Estilo</Label>
                <select
                  value={bg.gradientStyle}
                  onChange={(e) =>
                    updateBg({ gradientStyle: e.target.value as 'linear' | 'radial' | 'conic' })
                  }
                  className={selectCls}
                >
                  <option value="linear">Linear</option>
                  <option value="radial">Radial</option>
                  <option value="conic">Cônico</option>
                </select>
              </div>
              <div>
                <Label>{`Ângulo (${bg.gradientAngle}°)`}</Label>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={bg.gradientAngle}
                  onChange={(e) => updateBg({ gradientAngle: Number(e.target.value) })}
                  className="mt-2 w-full accent-blue-500"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-studio-body">
              <input
                type="checkbox"
                checked={bg.gradientAnimated}
                onChange={(e) => updateBg({ gradientAnimated: e.target.checked })}
                className="accent-blue-500"
              />
              Movimento contínuo suave
            </label>
          </div>
        )}

        {bg.kind === 'mesh' && (
          <div className="space-y-2">
            <div className="grid grid-cols-4 gap-1.5">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx}>
                  <Label>{`P${idx + 1}`}</Label>
                  <input
                    type="color"
                    value={meshColors[idx]}
                    onChange={(e) => {
                      const next: [string, string, string, string] = [...meshColors];
                      next[idx] = e.target.value;
                      updateBg({ meshColors: next });
                    }}
                    className="h-8 w-full cursor-pointer rounded border border-studio-border bg-transparent"
                  />
                </div>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs text-studio-body">
              <input
                type="checkbox"
                checked={bg.gradientAnimated}
                onChange={(e) => updateBg({ gradientAnimated: e.target.checked })}
                className="accent-blue-500"
              />
              Respirar orgânico (GPU)
            </label>
          </div>
        )}

        {bg.kind === 'media' && (
          <div className="space-y-2">
            <div>
              <Label>Imagem ou vídeo da biblioteca</Label>
              <select
                value={bg.mediaId ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  const asset = getStudioAssetById(val);
                  if (asset) {
                    updateBg({
                      mediaId: asset.mediaId,
                      mediaKind: 'image',
                      scrimOpacity: asset.recommendedScrim,
                    });
                    return;
                  }
                  const chosen = availableImages.find((m) => m.id === val);
                  updateBg({
                    mediaId: chosen?.id ?? null,
                    mediaKind: chosen?.kind ?? 'image',
                  });
                }}
                className={selectCls}
              >
                <option value="">— Selecione uma mídia —</option>
                {availableImages.length > 0 && (
                  <optgroup label="Mídia enviada do PC">
                    {availableImages.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.kind === 'video' ? '[Vídeo] ' : '[Img] '}
                        {m.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label={`Biblioteca Offline (${STUDIO_BACKGROUND_ASSETS.length})`}>
                  {STUDIO_BACKGROUND_ASSETS.map((a) => (
                    <option key={a.id} value={a.mediaId}>
                      [{STUDIO_ASSET_CATEGORY_LABELS[a.category]}] {a.name} ({a.ratio})
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            {onUploadMedia && (
              <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-studio-border px-2.5 py-2 text-xs font-medium text-studio-body hover:border-blue-500 hover:text-studio-text">
                <Upload className="h-3.5 w-3.5" />
                Enviar imagem ou vídeo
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
          </div>
        )}

        {/* Pattern overlay (works on any background!) */}
        <div className="space-y-2 border-t border-studio-border-subtle pt-2.5">
          <div>
            <Label>Padrão geométrico / sacro (36)</Label>
            <select
              value={bg.patternId ?? 'none'}
              onChange={(e) => {
                const pid = e.target.value;
                updateBg({
                  patternId: pid,
                  patternOpacity:
                    pid === 'none' ? 0 : Math.max(0.18, bg.patternOpacity ?? 0.2),
                });
              }}
              className={selectCls}
            >
              {STUDIO_PATTERNS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          {bg.patternId && bg.patternId !== 'none' && (
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label>Cor</Label>
                <input
                  type="color"
                  value={bg.patternColor ?? '#ffffff'}
                  onChange={(e) => updateBg({ patternColor: e.target.value })}
                  className="h-7 w-full cursor-pointer rounded border border-studio-border bg-transparent"
                />
              </div>
              <div>
                <Label>{`Força ${Math.round((bg.patternOpacity ?? 0.2) * 100)}%`}</Label>
                <input
                  type="range"
                  min={0.04}
                  max={0.85}
                  step={0.04}
                  value={bg.patternOpacity ?? 0.2}
                  onChange={(e) => updateBg({ patternOpacity: Number(e.target.value) })}
                  className="mt-1.5 w-full accent-blue-500"
                />
              </div>
              <div>
                <Label>{`Escala ${(bg.patternScale ?? 1).toFixed(1)}x`}</Label>
                <input
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.1}
                  value={bg.patternScale ?? 1}
                  onChange={(e) => updateBg({ patternScale: Number(e.target.value) })}
                  className="mt-1.5 w-full accent-blue-500"
                />
              </div>
            </div>
          )}
        </div>

        {/* Animated Atmosphere Overlay (16) */}
        <div className="space-y-2 border-t border-studio-border-subtle pt-2.5">
          <div>
            <Label>Atmosfera / Luzes animadas (16)</Label>
            <select
              value={bg.overlayEffect ?? 'none'}
              onChange={(e) => {
                const id = e.target.value as StudioOverlayEffectId;
                const meta = STUDIO_OVERLAY_EFFECTS.find((o) => o.id === id);
                updateBg({
                  overlayEffect: id,
                  overlayColor: meta?.defaultColor ?? bg.overlayColor ?? '#ffffff',
                  overlayIntensity:
                    id === 'none' ? 0 : Math.max(0.55, bg.overlayIntensity ?? 0.65),
                });
              }}
              className={selectCls}
            >
              {STUDIO_OVERLAY_EFFECTS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
          {bg.overlayEffect && bg.overlayEffect !== 'none' && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Cor da luz</Label>
                <input
                  type="color"
                  value={bg.overlayColor ?? '#fbbf24'}
                  onChange={(e) => updateBg({ overlayColor: e.target.value })}
                  className="h-7 w-full cursor-pointer rounded border border-studio-border bg-transparent"
                />
              </div>
              <div>
                <Label>{`Intensidade ${Math.round((bg.overlayIntensity ?? 0.65) * 100)}%`}</Label>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={bg.overlayIntensity ?? 0.65}
                  onChange={(e) => updateBg({ overlayIntensity: Number(e.target.value) })}
                  className="mt-1.5 w-full accent-blue-500"
                />
              </div>
            </div>
          )}
        </div>

        {/* Front Stage Atmosphere (renders IN FRONT of portrait cutouts!) */}
        <div className="space-y-2 border-t border-studio-border-subtle pt-2.5">
          <div>
            <Label>Fumaça &amp; Brilhos na Frente (Sobre Retratos)</Label>
            <select
              value={bg.frontEffect ?? 'none'}
              onChange={(e) => {
                const id = e.target.value as StudioFrontEffectId;
                const meta = STUDIO_FRONT_EFFECTS.find((o) => o.id === id);
                updateBg({
                  frontEffect: id,
                  frontEffectColor: meta?.defaultColor ?? bg.frontEffectColor ?? '#fbbf24',
                  frontEffectIntensity:
                    id === 'none' ? 0 : Math.max(0.55, bg.frontEffectIntensity ?? 0.65),
                });
              }}
              className={selectCls}
            >
              {STUDIO_FRONT_EFFECTS.map((o) => (
                <option key={`front-${o.id}`} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
          {bg.frontEffect && bg.frontEffect !== 'none' && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Cor frontal</Label>
                <input
                  type="color"
                  value={bg.frontEffectColor ?? '#fbbf24'}
                  onChange={(e) => updateBg({ frontEffectColor: e.target.value })}
                  className="h-7 w-full cursor-pointer rounded border border-studio-border bg-transparent"
                />
              </div>
              <div>
                <Label>{`Força ${Math.round((bg.frontEffectIntensity ?? 0.65) * 100)}%`}</Label>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={bg.frontEffectIntensity ?? 0.65}
                  onChange={(e) => updateBg({ frontEffectIntensity: Number(e.target.value) })}
                  className="mt-1.5 w-full accent-blue-500"
                />
              </div>
            </div>
          )}
          <div className="pt-1">
            <Label>{`Atmosfera (Fumaça & Luz) ${Math.round((bg.atmosphereIntensity ?? 0.78) * 100)}%`}</Label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={bg.atmosphereIntensity ?? 0.78}
              onChange={(e) => updateBg({ atmosphereIntensity: Number(e.target.value) })}
              className="mt-1 w-full accent-blue-500"
            />
          </div>
        </div>

        {/* Surface Texture (10) */}
        <div className="grid grid-cols-2 gap-2 border-t border-studio-border-subtle pt-2.5">
          <div>
            <Label>Textura (10)</Label>
            <select
              value={bg.textureId ?? 'none'}
              onChange={(e) => {
                const tid = e.target.value as StudioTextureId;
                updateBg({
                  textureId: tid,
                  textureOpacity:
                    tid === 'none' ? 0 : Math.max(0.28, bg.textureOpacity ?? 0.35),
                });
              }}
              className={selectCls}
            >
              {STUDIO_TEXTURES.map((tx) => (
                <option key={tx.id} value={tx.id}>
                  {tx.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>{`Vinheta (${Math.round((bg.vignetteStrength ?? 0) * 100)}%)`}</Label>
            <input
              type="range"
              min={0}
              max={0.9}
              step={0.05}
              value={bg.vignetteStrength ?? 0}
              onChange={(e) => updateBg({ vignetteStrength: Number(e.target.value) })}
              className="mt-2 w-full accent-blue-500"
            />
          </div>
        </div>

        {/* Scrim, Blur & Speed */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <Label>{`Escurecer (${Math.round(bg.scrimOpacity * 100)}%)`}</Label>
            <input
              type="range"
              min={0}
              max={0.85}
              step={0.05}
              value={bg.scrimOpacity}
              onChange={(e) => updateBg({ scrimOpacity: Number(e.target.value) })}
              className="w-full accent-blue-500"
            />
          </div>
          <div>
            <Label>{`Desfoque (${bg.blurPx}px)`}</Label>
            <input
              type="range"
              min={0}
              max={20}
              step={1}
              value={bg.blurPx}
              onChange={(e) => updateBg({ blurPx: Number(e.target.value) })}
              className="w-full accent-blue-500"
            />
          </div>
        </div>
        {bg.kind === 'theme' && (
          <div>
            <Label>{`Velocidade do tema (${bg.motionSpeed.toFixed(2)}x)`}</Label>
            <input
              type="range"
              min={0.25}
              max={2}
              step={0.05}
              value={bg.motionSpeed}
              onChange={(e) => updateBg({ motionSpeed: Number(e.target.value) })}
              className="w-full accent-blue-500"
            />
          </div>
        )}
      </Section>
    );
  };

  const renderArtMetaControls = () => (
    <div className="space-y-3">
      <div>
        <Label>Nome da arte</Label>
        <input
          type="text"
          value={art.name}
          onChange={(e) => onUpdateArt((prev) => ({ ...prev, name: e.target.value }))}
          className={inputCls}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label>Categoria</Label>
          <select
            value={art.category}
            onChange={(e) =>
              onUpdateArt((prev) => ({ ...prev, category: e.target.value as StudioArtCategory }))
            }
            className={selectCls}
          >
            {(Object.keys(STUDIO_CATEGORY_LABELS) as StudioArtCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {STUDIO_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label>Tempo no loop (s)</Label>
          <input
            type="number"
            min={3}
            max={600}
            value={art.defaultDurationSec}
            onChange={(e) =>
              onUpdateArt((prev) => ({
                ...prev,
                defaultDurationSec: Math.max(3, Math.min(600, Number(e.target.value) || 10)),
              }))
            }
            className={`${inputCls} font-mono tabular-nums`}
          />
        </div>
      </div>
      <div>
        <Label>Transição ao entrar no ar (14)</Label>
        <select
          value={art.transition}
          onChange={(e) =>
            onUpdateArt((prev) => ({ ...prev, transition: e.target.value as StudioTransition }))
          }
          className={selectCls}
        >
          {(Object.keys(STUDIO_TRANSITION_LABELS) as StudioTransition[]).map((tr) => (
            <option key={tr} value={tr}>
              {STUDIO_TRANSITION_LABELS[tr]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[11px] font-medium text-studio-muted">Paletas rápidas</span>
          {onOpenGallery && (
            <button
              type="button"
              onClick={() => onOpenGallery('backgrounds')}
              className="text-[10px] font-medium text-blue-500 hover:underline"
            >
              Ver todas (64)
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {STUDIO_COLOR_PALETTES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onApplyPalette(p)}
              className="flex items-center gap-1.5 rounded-md border border-studio-border bg-studio-surface px-2 py-1.5 text-[11px] text-studio-body hover:border-blue-500 hover:text-studio-text"
            >
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: p.accent }}
              />
              <span className="truncate">{p.name.split(' ')[0]}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const renderAgendaEditor = (layer: StudioLayer) => {
    const items = layer.agendaItems ?? [];
    const updateRow = (id: string, patch: Partial<StudioAgendaItem>) => {
      onUpdateLayer(layer.id, (prev) => ({
        ...prev,
        agendaItems: (prev.agendaItems ?? []).map((row) =>
          row.id === id ? { ...row, ...patch } : row
        ),
      }));
    };
    return (
      <div className="space-y-2">
        <div>
          <Label>Cabeçalho da agenda</Label>
          <input
            type="text"
            value={layer.agendaTitle ?? ''}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, agendaTitle: e.target.value }))
            }
            className={inputCls}
          />
        </div>
        <div className="space-y-1.5">
          {items.map((row) => (
            <div
              key={row.id}
              className="space-y-1 rounded-md border border-studio-border bg-studio-panel p-2"
            >
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={row.time}
                  placeholder="19H00"
                  onChange={(e) => updateRow(row.id, { time: e.target.value })}
                  className={`${inputCls} w-20 shrink-0 font-mono`}
                />
                <input
                  type="text"
                  value={row.label}
                  placeholder="Atividade"
                  onChange={(e) => updateRow(row.id, { label: e.target.value })}
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLayer(layer.id, (prev) => ({
                      ...prev,
                      agendaItems: (prev.agendaItems ?? []).filter((x) => x.id !== row.id),
                    }))
                  }
                  className="shrink-0 rounded p-1 text-studio-muted hover:text-red-500"
                  title="Remover item"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={row.detail ?? ''}
                placeholder="Detalhe opcional"
                onChange={(e) => updateRow(row.id, { detail: e.target.value })}
                className={inputCls}
              />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            onUpdateLayer(layer.id, (prev) => ({
              ...prev,
              agendaItems: [
                ...(prev.agendaItems ?? []),
                {
                  id: `ag-${Date.now().toString(36)}`,
                  time: '20H00',
                  label: 'Novo horário',
                  detail: '',
                },
              ],
            }))
          }
          className="flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-studio-border px-2 py-1.5 text-xs font-medium text-studio-body hover:border-blue-500 hover:text-studio-text"
        >
          <Plus className="h-3.5 w-3.5" />
          Adicionar item
        </button>
      </div>
    );
  };

  const renderPixControls = (layer: StudioLayer) => {
    const useGlobal = layer.pixUseGlobal !== false;
    return (
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-xs text-studio-body">
          <input
            type="checkbox"
            checked={useGlobal}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, pixUseGlobal: e.target.checked }))
            }
            className="accent-blue-500"
          />
          Usar chave PIX já configurada no Lumina
        </label>
        {useGlobal ? (
          <div className="rounded-md border border-studio-border bg-studio-panel px-2.5 py-2 text-[11px] text-studio-muted">
            {pixConfig.pixKey ? (
              <span>
                Chave ativa: <strong className="font-mono text-studio-text">{pixConfig.pixKey}</strong>
              </span>
            ) : (
              <span className="text-amber-500">
                Nenhuma chave PIX configurada em Mídia & Telas → PIX Oferta.
              </span>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <div>
              <Label>Chave PIX desta arte</Label>
              <input
                type="text"
                value={layer.pixKeyOverride ?? ''}
                onChange={(e) =>
                  onUpdateLayer(layer.id, (prev) => ({ ...prev, pixKeyOverride: e.target.value }))
                }
                placeholder="CPF, CNPJ, email ou celular"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Favorecido</Label>
                <input
                  type="text"
                  value={layer.pixMerchantOverride ?? ''}
                  onChange={(e) =>
                    onUpdateLayer(layer.id, (prev) => ({
                      ...prev,
                      pixMerchantOverride: e.target.value,
                    }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <Label>Cidade</Label>
                <input
                  type="text"
                  value={layer.pixCityOverride ?? ''}
                  onChange={(e) =>
                    onUpdateLayer(layer.id, (prev) => ({
                      ...prev,
                      pixCityOverride: e.target.value,
                    }))
                  }
                  className={inputCls}
                />
              </div>
            </div>
          </div>
        )}
        <div>
          <Label>Legenda abaixo do QR</Label>
          <input
            type="text"
            value={layer.pixCaption ?? ''}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, pixCaption: e.target.value }))
            }
            className={inputCls}
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-studio-body">
          <input
            type="checkbox"
            checked={Boolean(layer.pixShowKeyText)}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, pixShowKeyText: e.target.checked }))
            }
            className="accent-blue-500"
          />
          Mostrar texto da chave PIX
        </label>
      </div>
    );
  };

  const renderInstagramControls = (layer: StudioLayer) => {
    const useGlobal = layer.igUseGlobal !== false;
    return (
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-xs text-studio-body">
          <input
            type="checkbox"
            checked={useGlobal}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, igUseGlobal: e.target.checked }))
            }
            className="accent-blue-500"
          />
          Usar @ já configurado no Lumina
        </label>
        {useGlobal ? (
          <div className="rounded-md border border-studio-border bg-studio-panel px-2.5 py-2 text-[11px] text-studio-muted">
            {instagramConfig.handle ? (
              <span>
                Perfil ativo:{' '}
                <strong className="font-mono text-studio-text">
                  @{instagramConfig.handle.replace(/^@/, '')}
                </strong>
              </span>
            ) : (
              <span className="text-amber-500">
                Nenhum @ configurado em Mídia & Telas → Instagram.
              </span>
            )}
          </div>
        ) : (
          <div>
            <Label>@ do perfil nesta arte</Label>
            <input
              type="text"
              value={layer.igHandleOverride ?? ''}
              onChange={(e) =>
                onUpdateLayer(layer.id, (prev) => ({ ...prev, igHandleOverride: e.target.value }))
              }
              placeholder="@minhaigreja"
              className={`${inputCls} font-mono`}
            />
          </div>
        )}
        <div>
          <Label>Legenda abaixo do QR</Label>
          <input
            type="text"
            value={layer.igCaption ?? ''}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, igCaption: e.target.value }))
            }
            className={inputCls}
          />
        </div>
      </div>
    );
  };

  const renderRealisticPaletteBar = () => (
    <div className="space-y-1.5 rounded-lg border border-studio-border-subtle bg-studio-panel/60 p-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-studio-text">Paletas realistas</span>
        <span className="text-[10px] text-studio-muted">1 clique</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {REALISTIC_PALETTES.map((pal) => (
          <button
            key={pal.id}
            type="button"
            onClick={() => onUpdateArt((prev) => applyRealisticPaletteToArt(prev, pal.id))}
            className="flex items-center gap-2 rounded-md border border-studio-border bg-studio-bg px-2 py-1.5 text-left transition-colors hover:border-blue-500"
            title={pal.description}
          >
            <span className="flex shrink-0 -space-x-1">
              {pal.swatchColors.map((hex, i) => (
                <span
                  key={i}
                  className="h-3.5 w-3.5 rounded-full border border-black/30"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </span>
            <span className="truncate text-[10px] font-semibold text-studio-body">
              {pal.label.split(' ')[0]}
            </span>
          </button>
        ))}
      </div>
    </div>
  );

  const renderTickerControls = (layer: StudioLayer) => (
    <div className="space-y-2.5">
      <div>
        <Label>Material físico da faixa</Label>
        <select
          value={layer.tickerMaterial ?? 'satin'}
          onChange={(e) =>
            onUpdateLayer(layer.id, (prev) => ({
              ...prev,
              tickerMaterial: e.target.value as StudioTickerMaterial,
            }))
          }
          className={selectCls}
        >
          {REALISTIC_TICKER_MATERIALS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label} — {m.shortDesc}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label>{`Velocidade (${layer.tickerSpeedSec ?? 22}s)`}</Label>
          <input
            type="range"
            min={6}
            max={45}
            value={layer.tickerSpeedSec ?? 22}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({
                ...prev,
                tickerSpeedSec: Number(e.target.value),
              }))
            }
            className="w-full accent-blue-500"
          />
        </div>
        <div>
          <Label>Direção</Label>
          <select
            value={layer.tickerDirection ?? 'left'}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({
                ...prev,
                tickerDirection: e.target.value as 'left' | 'right',
              }))
            }
            className={selectCls}
          >
            <option value="left">Esquerda</option>
            <option value="right">Direita</option>
          </select>
        </div>
      </div>

      <div>
        <Label>Ângulo rápido</Label>
        <div className="flex flex-wrap gap-1">
          {REALISTIC_ANGLE_PRESETS.map((deg) => {
            const active = Math.round(layer.rotation ?? 0) === deg;
            return (
              <button
                key={deg}
                type="button"
                onClick={() => onUpdateLayer(layer.id, (prev) => ({ ...prev, rotation: deg }))}
                className={`rounded border px-2 py-0.5 text-[11px] font-mono tabular-nums transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                    : 'border-studio-border text-studio-body hover:border-blue-500/60'
                }`}
              >
                {deg > 0 ? `+${deg}°` : `${deg}°`}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <Label>Separador do texto</Label>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            maxLength={6}
            value={layer.tickerSeparator ?? '•'}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, tickerSeparator: e.target.value }))
            }
            className={`${inputCls} w-14 text-center font-mono`}
          />
          <div className="flex flex-wrap gap-1">
            {REALISTIC_SEPARATOR_PRESETS.map((sep) => (
              <button
                key={sep}
                type="button"
                onClick={() =>
                  onUpdateLayer(layer.id, (prev) => ({ ...prev, tickerSeparator: sep }))
                }
                className="rounded border border-studio-border px-1.5 py-0.5 text-[11px] text-studio-body hover:border-blue-500"
              >
                {sep}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <Label>Etiqueta fixa inicial (opcional, ex.: AVISO)</Label>
        <div className="grid grid-cols-[1fr_auto_auto] items-center gap-1.5">
          <input
            type="text"
            value={layer.tickerLeadLabel ?? ''}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, tickerLeadLabel: e.target.value }))
            }
            placeholder="Ex.: AVISO, AGORA"
            className={inputCls}
          />
          <input
            type="color"
            title="Cor de fundo da etiqueta"
            value={layer.tickerLeadBgColor ?? '#f8f5ee'}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, tickerLeadBgColor: e.target.value }))
            }
            className="h-7 w-7 cursor-pointer rounded border border-studio-border bg-transparent p-0"
          />
          <input
            type="color"
            title="Cor do texto da etiqueta"
            value={layer.tickerLeadTextColor ?? '#7f1d1d'}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, tickerLeadTextColor: e.target.value }))
            }
            className="h-7 w-7 cursor-pointer rounded border border-studio-border bg-transparent p-0"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label>{`Sombra projetada (${Math.round((layer.tickerCastShadow ?? 0.65) * 100)}%)`}</Label>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round((layer.tickerCastShadow ?? 0.65) * 100)}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({
                ...prev,
                tickerCastShadow: Number(e.target.value) / 100,
              }))
            }
            className="w-full accent-blue-500"
          />
        </div>
        <div>
          <Label>Entrada da faixa</Label>
          <select
            value={layer.tickerEntrance ?? 'none'}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({
                ...prev,
                tickerEntrance: e.target.value as StudioTickerEntrance,
              }))
            }
            className={selectCls}
          >
            <option value="none">Sem entrada</option>
            <option value="sweep-left">Varrer da esquerda</option>
            <option value="sweep-right">Varrer da direita</option>
            <option value="cross-over">Cruzar em diagonal</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 pt-0.5">
        <label className="flex items-center gap-1.5 text-[11px] text-studio-body">
          <input
            type="checkbox"
            checked={Boolean(layer.tickerSheen)}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, tickerSheen: e.target.checked }))
            }
            className="accent-blue-500"
          />
          Brilho deslizante
        </label>
        <label className="flex items-center gap-1.5 text-[11px] text-studio-body">
          <input
            type="checkbox"
            checked={Boolean(layer.tickerPaused)}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, tickerPaused: e.target.checked }))
            }
            className="accent-blue-500"
          />
          Pausar letreiro
        </label>
      </div>
    </div>
  );

  const renderBadgeSealControls = (layer: StudioLayer) => (
    <div className="space-y-2">
      <div>
        <Label>Formato do selo</Label>
        <select
          value={layer.badgeShape ?? 'pill'}
          onChange={(e) =>
            onUpdateLayer(layer.id, (prev) => ({
              ...prev,
              badgeShape: e.target.value as StudioBadgeShape,
            }))
          }
          className={selectCls}
        >
          <option value="pill">Pílula / Tag</option>
          <option value="orbital-seal">Selo Circular em Relevo</option>
        </select>
      </div>
      {layer.badgeShape === 'orbital-seal' && (
        <>
          <div>
            <Label>Material do selo</Label>
            <select
              value={layer.badgeMaterial ?? 'metal-seal'}
              onChange={(e) =>
                onUpdateLayer(layer.id, (prev) => ({
                  ...prev,
                  badgeMaterial: e.target.value as StudioBadgeMaterial,
                }))
              }
              className={selectCls}
            >
              {REALISTIC_BADGE_MATERIALS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Texto central</Label>
            <input
              type="text"
              value={layer.badgeCenterText ?? ''}
              onChange={(e) =>
                onUpdateLayer(layer.id, (prev) => ({ ...prev, badgeCenterText: e.target.value }))
              }
              placeholder="Ex.: DOM 19H"
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Rotação</Label>
              <select
                value={layer.badgeSpinDirection ?? 'cw'}
                onChange={(e) =>
                  onUpdateLayer(layer.id, (prev) => ({
                    ...prev,
                    badgeSpinDirection: e.target.value as 'cw' | 'ccw' | 'none',
                  }))
                }
                className={selectCls}
              >
                <option value="cw">Horário</option>
                <option value="ccw">Anti-horário</option>
                <option value="none">Parado</option>
              </select>
            </div>
            <div>
              <Label>{`Ciclo (${layer.badgeSpinSpeedSec ?? 22}s)`}</Label>
              <input
                type="range"
                min={6}
                max={60}
                value={layer.badgeSpinSpeedSec ?? 22}
                onChange={(e) =>
                  onUpdateLayer(layer.id, (prev) => ({
                    ...prev,
                    badgeSpinSpeedSec: Number(e.target.value),
                  }))
                }
                className="w-full accent-blue-500"
              />
            </div>
          </div>
        </>
      )}
    </div>
  );

  const renderCountdownControls = (layer: StudioLayer) => (
    <div className="space-y-2.5">
      <div>
        <Label>Modo de contagem</Label>
        <select
          value={layer.countdownMode ?? 'duration'}
          onChange={(e) =>
            onUpdateLayer(layer.id, (prev) => ({
              ...prev,
              countdownMode: e.target.value as 'duration' | 'target-time',
            }))
          }
          className={selectCls}
        >
          <option value="duration">Duração fixa (ex.: 5 min)</option>
          <option value="target-time">Horário alvo (ex.: 19:30)</option>
        </select>
      </div>
      {layer.countdownMode === 'target-time' ? (
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-1">
            {[
              { label: 'Virada (00:00)', time: '00:00' },
              { label: 'Culto (22:00)', time: '22:00' },
              { label: 'Início (19:30)', time: '19:30' },
            ].map((p) => (
              <button
                key={p.time}
                type="button"
                onClick={() =>
                  onUpdateLayer(layer.id, (prev) => ({ ...prev, countdownTargetTime: p.time }))
                }
                className={`rounded border px-2 py-0.5 text-[11px] font-medium tabular-nums transition-colors ${
                  (layer.countdownTargetTime ?? '19:30') === p.time
                    ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                    : 'border-studio-border text-studio-body hover:border-blue-500/60'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div>
            <Label>Horário de início</Label>
            <input
              type="time"
              value={layer.countdownTargetTime ?? '19:30'}
              onChange={(e) =>
                onUpdateLayer(layer.id, (prev) => ({ ...prev, countdownTargetTime: e.target.value }))
              }
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-1">
            {REALISTIC_DURATION_PRESETS_SEC.map((p) => (
              <button
                key={p.sec}
                type="button"
                onClick={() =>
                  onUpdateLayer(layer.id, (prev) => ({ ...prev, countdownDurationSec: p.sec }))
                }
                className={`rounded border px-2 py-0.5 text-[11px] font-medium tabular-nums transition-colors ${
                  (layer.countdownDurationSec ?? 300) === p.sec
                    ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                    : 'border-studio-border text-studio-body hover:border-blue-500/60'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div>
            <Label>Duração em segundos</Label>
            <input
              type="number"
              min={5}
              max={7200}
              value={layer.countdownDurationSec ?? 300}
              onChange={(e) =>
                onUpdateLayer(layer.id, (prev) => ({
                  ...prev,
                  countdownDurationSec: Math.max(5, Number(e.target.value) || 300),
                }))
              }
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label>Visual da contagem</Label>
          <select
            value={layer.countdownStyle ?? 'classic'}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({
                ...prev,
                countdownStyle: e.target.value as StudioCountdownStyle,
              }))
            }
            className={selectCls}
          >
            {REALISTIC_COUNTDOWN_STYLES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label>Movimento</Label>
          <select
            value={layer.countdownDigitMotion ?? 'none'}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({
                ...prev,
                countdownDigitMotion: e.target.value as StudioCountdownDigitMotion,
              }))
            }
            className={selectCls}
          >
            <option value="none">Nenhum</option>
            <option value="flip">Virada vertical</option>
            <option value="pulse">Pulso suave</option>
          </select>
        </div>
      </div>
      {layer.countdownStyle === 'newyear-clock' && (
        <div className="space-y-2 rounded-lg border border-studio-border/70 bg-studio-bg/50 p-2">
          <label className="flex items-center gap-1.5 text-[11px] text-studio-body">
            <input
              type="checkbox"
              checked={layer.countdownShowDigital !== false}
              onChange={(e) =>
                onUpdateLayer(layer.id, (prev) => ({
                  ...prev,
                  countdownShowDigital: e.target.checked,
                }))
              }
              className="accent-blue-500"
            />
            Mostrar horário digital no mostrador
          </label>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-studio-muted">Fundo do relógio</span>
              <input
                type="color"
                value={layer.style.bgColor ?? '#fbf6eb'}
                onChange={(e) =>
                  onUpdateLayer(layer.id, (prev) => ({
                    ...prev,
                    style: { ...prev.style, bgColor: e.target.value },
                  }))
                }
                className="h-6 w-8 cursor-pointer rounded border border-studio-border bg-transparent p-0"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-studio-muted">Ouro / Ponteiros</span>
              <input
                type="color"
                value={layer.style.accentColor ?? layer.style.color ?? '#d4a03a'}
                onChange={(e) =>
                  onUpdateLayer(layer.id, (prev) => ({
                    ...prev,
                    style: { ...prev.style, accentColor: e.target.value, color: e.target.value },
                  }))
                }
                className="h-6 w-8 cursor-pointer rounded border border-studio-border bg-transparent p-0"
              />
            </div>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-[11px] text-studio-body">
          <input
            type="checkbox"
            checked={Boolean(layer.countdownUrgentPulse)}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({
                ...prev,
                countdownUrgentPulse: e.target.checked,
              }))
            }
            className="accent-blue-500"
          />
          Pulso no minuto final
        </label>
        {layer.countdownUrgentPulse && (
          <input
            type="color"
            title="Cor de alerta no minuto final"
            value={layer.countdownUrgentColor ?? '#f87171'}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({
                ...prev,
                countdownUrgentColor: e.target.value,
              }))
            }
            className="h-6 w-8 cursor-pointer rounded border border-studio-border bg-transparent p-0"
          />
        )}
      </div>
      <div>
        <Label>Texto ao zerar</Label>
        <input
          type="text"
          value={layer.countdownFinishText ?? ''}
          onChange={(e) =>
            onUpdateLayer(layer.id, (prev) => ({ ...prev, countdownFinishText: e.target.value }))
          }
          placeholder="FELIZ ANO NOVO!"
          className={inputCls}
        />
      </div>
    </div>
  );

  // ========================== MODO GUIADO ==========================
  if (editMode === 'guided') {
    const specialLayers = art.layers
      .filter(
        (ly) =>
          ly.kind === 'pix-qr' ||
          ly.kind === 'instagram-qr' ||
          ly.kind === 'countdown' ||
          ly.kind === 'ticker' ||
          ly.kind === 'agenda'
      )
      .sort((a, b) => a.y - b.y);
    const hasRealisticLayer = art.layers.some(
      (ly) => ly.kind === 'ticker' || ly.kind === 'countdown' || ly.badgeShape === 'orbital-seal'
    );

    return (
      <div className="space-y-4 p-4">
        <div>
          <h2 className="text-xs font-semibold text-studio-text">Edição rápida de flyer</h2>
          <p className="mt-0.5 text-[11px] text-studio-muted">
            Edite textos, dados da igreja e foto do preletor sem mexer no alinhamento.
          </p>
        </div>
        {hasRealisticLayer && renderRealisticPaletteBar()}

        <StudioQuickFlyerForm
          art={art}
          churchName={churchName}
          onUpdateArt={onUpdateArt}
          onUpdateLayer={onUpdateLayer}
          onOpenSpeakerSwap={(layerId) => onOpenSpeakerSwap?.(layerId)}
          onSelectLayer={onSelectLayer}
          variant="desktop"
        />

        {specialLayers.length > 0 && (
          <Section title="Blocos interativos (QR / Contagem / Agenda)" defaultOpen>
            {specialLayers.map((ly) => (
              <div
                key={ly.id}
                className="space-y-1.5 border-b border-studio-border-subtle pb-3 last:border-b-0"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-studio-text">{ly.name}</span>
                  <label className="flex items-center gap-1 text-[11px] text-studio-muted">
                    <input
                      type="checkbox"
                      checked={ly.visible}
                      onChange={(e) =>
                        onUpdateLayer(ly.id, (prev) => ({ ...prev, visible: e.target.checked }))
                      }
                      className="accent-blue-500"
                    />
                    Mostrar
                  </label>
                </div>
                {ly.kind === 'pix-qr' && renderPixControls(ly)}
                {ly.kind === 'instagram-qr' && renderInstagramControls(ly)}
                {ly.kind === 'countdown' && renderCountdownControls(ly)}
                {ly.kind === 'ticker' && (
                  <div className="space-y-2">
                    <textarea
                      rows={2}
                      value={ly.text ?? ''}
                      onChange={(e) =>
                        onUpdateLayer(ly.id, (prev) => ({ ...prev, text: e.target.value }))
                      }
                      className={`${inputCls} resize-y`}
                    />
                    {renderTickerControls(ly)}
                  </div>
                )}
                {ly.kind === 'agenda' && renderAgendaEditor(ly)}
              </div>
            ))}
          </Section>
        )}

        <Section title="Detalhes da arte" defaultOpen={false}>
          {renderArtMetaControls()}
        </Section>

        {renderBackgroundControls()}
      </div>
    );
  }

  // ========================== MODO LIVRE (SEM CAMADA) ==========================
  if (!selectedLayer) {
    return (
      <div className="space-y-4 p-4">
        <div>
          <h2 className="text-xs font-semibold text-studio-text">Arte e Fundo</h2>
          <p className="mt-0.5 text-[11px] text-studio-muted">
            Clique em uma camada no palco para ajustar estilo, efeitos e animações.
          </p>
        </div>
        {renderArtMetaControls()}
        {renderBackgroundControls()}
      </div>
    );
  }

  // ========================== MODO LIVRE (CAMADA SELECIONADA) ==========================
  const ly = selectedLayer;
  const st = ly.style;
  const isTextLike =
    ly.kind === 'text' || ly.kind === 'badge' || ly.kind === 'ticker' || ly.kind === 'countdown';
  const hasTextGrad = Boolean(st.textGradient && st.textGradient.length >= 2);
  const hasCardGrad = Boolean(st.cardGradient && st.cardGradient.length >= 2);

  return (
    <div className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <input
            type="text"
            value={ly.name}
            onChange={(e) => onUpdateLayer(ly.id, (prev) => ({ ...prev, name: e.target.value }))}
            className="w-full bg-transparent text-xs font-semibold text-studio-text outline-none focus:underline"
          />
          <div className="mt-0.5 text-[11px] text-studio-muted">Camada · {ly.kind}</div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => onMoveLayerZ(ly.id, 'up')}
            className="rounded p-1 text-studio-muted hover:bg-studio-hover hover:text-studio-text"
            title="Trazer para frente"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onMoveLayerZ(ly.id, 'down')}
            className="rounded p-1 text-studio-muted hover:bg-studio-hover hover:text-studio-text"
            title="Enviar para trás"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onUpdateLayer(ly.id, (prev) => ({ ...prev, locked: !prev.locked }))}
            className="rounded p-1 text-studio-muted hover:bg-studio-hover hover:text-studio-text"
            title={ly.locked ? 'Desbloquear' : 'Bloquear'}
          >
            {ly.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => onDuplicateLayer(ly.id)}
            className="rounded p-1 text-studio-muted hover:bg-studio-hover hover:text-studio-text"
            title="Duplicar camada"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteLayer(ly.id)}
            className="rounded p-1 text-studio-muted hover:bg-studio-hover hover:text-red-500"
            title="Excluir camada"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Content */}
      <Section title="Conteúdo" defaultOpen>
        {(ly.kind === 'text' || ly.kind === 'badge' || ly.kind === 'ticker') && (
          <textarea
            rows={ly.kind === 'badge' ? 1 : 3}
            value={ly.text ?? ''}
            onChange={(e) => onUpdateLayer(ly.id, (prev) => ({ ...prev, text: e.target.value }))}
            className={`${inputCls} resize-y`}
          />
        )}
        {ly.kind === 'ticker' && (
          <div className="space-y-3">
            {renderTickerControls(ly)}
            {renderRealisticPaletteBar()}
          </div>
        )}
        {ly.kind === 'badge' && (
          <div className="space-y-3">
            {renderBadgeSealControls(ly)}
            {ly.badgeShape === 'orbital-seal' && renderRealisticPaletteBar()}
          </div>
        )}
        {ly.kind === 'countdown' && renderRealisticPaletteBar()}
        {(ly.kind === 'image' || ly.kind === 'video') && (
          <div className="space-y-2">
            <select
              value={ly.mediaId ?? ''}
              onChange={(e) => {
                const val = e.target.value;
                const asset = getStudioAssetById(val);
                if (asset) {
                  onUpdateLayer(ly.id, (prev) => ({
                    ...prev,
                    mediaId: asset.mediaId,
                    mediaKind: 'image',
                  }));
                  return;
                }
                const chosen = availableImages.find((m) => m.id === val);
                onUpdateLayer(ly.id, (prev) => ({
                  ...prev,
                  mediaId: chosen?.id ?? null,
                  mediaKind: chosen?.kind ?? (prev.kind === 'video' ? 'video' : 'image'),
                }));
              }}
              className={selectCls}
            >
              <option value="">— Selecione da biblioteca —</option>
              {availableImages.length > 0 && (
                <optgroup label="Mídia enviada do PC">
                  {availableImages.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.kind === 'video' ? '[Vídeo] ' : '[Img] '}
                      {m.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {ly.kind === 'image' && (
                <optgroup label={`Biblioteca Offline (${STUDIO_BACKGROUND_ASSETS.length})`}>
                  {STUDIO_BACKGROUND_ASSETS.map((a) => (
                    <option key={a.id} value={a.mediaId}>
                      [{STUDIO_ASSET_CATEGORY_LABELS[a.category]}] {a.name} ({a.ratio})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            {onUploadMedia && (
              <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-studio-border px-2.5 py-1.5 text-xs font-medium text-studio-body hover:border-blue-500">
                <Upload className="h-3.5 w-3.5" />
                Enviar mídia
                <input
                  type="file"
                  accept={ly.kind === 'video' ? 'video/*' : 'image/*'}
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) void onUploadMedia(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            )}

            {ly.kind === 'image' && !ly.psdTextData && onOpenSpeakerSwap && (
              <button
                type="button"
                onClick={() => onOpenSpeakerSwap(ly.id)}
                className="flex w-full items-center justify-center gap-1.5 rounded-md border border-blue-500/40 bg-blue-600/15 px-2.5 py-2 text-xs font-semibold text-blue-400 transition-colors hover:bg-blue-600/25"
              >
                <UserRound className="h-3.5 w-3.5" />
                Assistente Trocar Preletor (Remover fundo + Degradê)
              </button>
            )}

            {/* Molduras / Máscaras de imagem */}
            <div className="pt-1">
              <Label>Moldura / Corte</Label>
              <div className="grid grid-cols-3 gap-1">
                {IMAGE_MASK_OPTIONS.map((opt) => {
                  const active = (ly.imageMask ?? 'none') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateLayer(ly.id, (prev) => ({
                          ...prev,
                          imageMask: opt.id as StudioImageMask,
                          style: { ...prev.style, clipMask: undefined },
                        }))
                      }
                      className={`rounded-md border px-1.5 py-1 text-[10px] font-medium transition-colors ${
                        active
                          ? 'border-blue-500 bg-blue-600 text-white'
                          : 'border-studio-border bg-studio-surface text-studio-body hover:border-blue-500/60'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {(ly.style.clipMask || ly.imageMask) === 'fade-bottom' && (
                <div className="mt-2 grid grid-cols-2 gap-2 rounded-md border border-studio-border bg-studio-bg p-2">
                  <div>
                    <Label>{`Início degradê (${Math.round(ly.imageFadeStart ?? 38)}%)`}</Label>
                    <input
                      type="range"
                      min={10}
                      max={85}
                      step={1}
                      value={ly.imageFadeStart ?? 38}
                      onChange={(e) =>
                        onUpdateLayer(ly.id, (prev) => ({
                          ...prev,
                          imageFadeStart: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>
                  <div>
                    <Label>{`Suavidade (${Math.round(ly.imageFadeSoftness ?? 52)}%)`}</Label>
                    <input
                      type="range"
                      min={10}
                      max={75}
                      step={1}
                      value={ly.imageFadeSoftness ?? 52}
                      onChange={(e) =>
                        onUpdateLayer(ly.id, (prev) => ({
                          ...prev,
                          imageFadeSoftness: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5 pt-1">
              <div>
                <Label>{`Zoom interno (${Math.round((ly.imageScale ?? 1) * 100)}%)`}</Label>
                <input
                  type="range"
                  min={1}
                  max={2.5}
                  step={0.05}
                  value={ly.imageScale ?? 1}
                  onChange={(e) =>
                    onUpdateLayer(ly.id, (prev) => ({
                      ...prev,
                      imageScale: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>{`Foco X (${Math.round(ly.imagePosX ?? 50)}%)`}</Label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={ly.imagePosX ?? 50}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (prev) => ({
                        ...prev,
                        imagePosX: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-blue-500"
                  />
                </div>
                <div>
                  <Label>{`Foco Y (${Math.round(ly.imagePosY ?? 50)}%)`}</Label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={ly.imagePosY ?? 50}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (prev) => ({
                        ...prev,
                        imagePosY: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Recorte IA + Pincel Offline & Luz de Recorte (Rim Light) */}
            {ly.kind === 'image' && (
              <div className="space-y-2.5 border-t border-studio-border-subtle pt-2">
                <div className="flex flex-col gap-1.5">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenCutoutBrush?.(ly.id)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-blue-600 px-2.5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                    >
                      <Paintbrush className="h-3.5 w-3.5" />
                      <span>{ly.imageCutoutApplied ? 'Ajustar fundo removido' : 'Remover fundo (IA e Pincel)'}</span>
                    </button>
                    {ly.imageOriginalMediaId && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateLayer(ly.id, (prev) => ({
                            ...prev,
                            mediaId: prev.imageOriginalMediaId ?? prev.mediaId,
                            imageOriginalMediaId: undefined,
                            imageCutoutApplied: false,
                            imageAutoCutout: false,
                            imageUpscaleFactor: undefined,
                          }))
                        }
                        title="Restaurar foto original"
                        className="flex items-center justify-center gap-1 rounded-md border border-studio-border bg-studio-bg px-2 text-[11px] font-medium text-studio-muted hover:text-studio-text"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <details className="rounded-md border border-studio-border bg-studio-bg px-2 py-1.5">
                    <summary className="cursor-pointer select-none text-[11px] font-medium text-studio-muted hover:text-studio-text">
                      Modo rápido por cor / borda (logos)
                    </summary>
                    <div className="mt-2 space-y-2">
                      <label className="flex items-center gap-2 text-xs font-medium text-studio-text">
                        <input
                          type="checkbox"
                          checked={Boolean(ly.imageAutoCutout)}
                          onChange={(e) =>
                            onUpdateLayer(ly.id, (prev) => ({
                              ...prev,
                              imageAutoCutout: e.target.checked,
                              imageCutoutMode: prev.imageCutoutMode ?? 'auto-edge',
                              imageCutoutTolerance: prev.imageCutoutTolerance ?? 28,
                              imageCutoutSoftness: prev.imageCutoutSoftness ?? 2,
                              imageMask:
                                e.target.checked && (!prev.imageMask || prev.imageMask === 'none')
                                  ? 'fade-bottom'
                                  : prev.imageMask,
                            }))
                          }
                          className="accent-blue-500"
                        />
                        Remover fundo por cor/borda
                      </label>

                      {ly.imageAutoCutout && (
                        <div className="space-y-2 pt-1">
                          <div>
                            <Label>Modo de remoção</Label>
                            <select
                              value={ly.imageCutoutMode ?? 'auto-edge'}
                              onChange={(e) =>
                                onUpdateLayer(ly.id, (prev) => ({
                                  ...prev,
                                  imageCutoutMode: e.target.value as StudioCutoutMode,
                                }))
                              }
                              className={selectCls}
                            >
                              <option value="auto-edge">Automático (bordas e furos)</option>
                              <option value="light-studio">Fundo claro de estúdio</option>
                              <option value="dark-stage">Fundo escuro de palco</option>
                              <option value="chroma">Por cor específica (chroma)</option>
                            </select>
                          </div>
                          {ly.imageCutoutMode === 'chroma' && (
                            <div className="flex items-center gap-2">
                              <Label>Cor removida</Label>
                              <input
                                type="color"
                                value={ly.imageCutoutColor ?? '#FFFFFF'}
                                onChange={(e) =>
                                  onUpdateLayer(ly.id, (prev) => ({
                                    ...prev,
                                    imageCutoutColor: e.target.value,
                                  }))
                                }
                                className="h-6 w-8 cursor-pointer rounded border border-studio-border bg-transparent p-0"
                              />
                              {['#FFFFFF', '#000000', '#00B140'].map((hex) => (
                                <button
                                  key={hex}
                                  type="button"
                                  onClick={() =>
                                    onUpdateLayer(ly.id, (prev) => ({
                                      ...prev,
                                      imageCutoutColor: hex,
                                    }))
                                  }
                                  className="h-5 w-5 rounded-full border border-studio-border"
                                  style={{ backgroundColor: hex }}
                                  title={hex}
                                />
                              ))}
                            </div>
                          )}
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <Label>{`Tolerância (${ly.imageCutoutTolerance ?? 28})`}</Label>
                              <input
                                type="range"
                                min={6}
                                max={80}
                                step={1}
                                value={ly.imageCutoutTolerance ?? 28}
                                onChange={(e) =>
                                  onUpdateLayer(ly.id, (prev) => ({
                                    ...prev,
                                    imageCutoutTolerance: Number(e.target.value),
                                  }))
                                }
                                className="w-full accent-blue-500"
                              />
                            </div>
                            <div>
                              <Label>{`Suavidade (${ly.imageCutoutSoftness ?? 2}px)`}</Label>
                              <input
                                type="range"
                                min={0}
                                max={6}
                                step={1}
                                value={ly.imageCutoutSoftness ?? 2}
                                onChange={(e) =>
                                  onUpdateLayer(ly.id, (prev) => ({
                                    ...prev,
                                    imageCutoutSoftness: Number(e.target.value),
                                  }))
                                }
                                className="w-full accent-blue-500"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </details>
                </div>

                <Section title="Melhorar foto · Nitidez, Grain e 2x/4x" defaultOpen={false}>
                  <StudioImageEnhancePanel
                    compact
                    layer={ly}
                    onUpdateLayer={(updater) => onUpdateLayer(ly.id, updater)}
                  />
                </Section>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label>Luz de contorno (Rim)</Label>
                    <input
                      type="color"
                      value={ly.imageRimColor ?? art.accentColor ?? '#fbbf24'}
                      onChange={(e) =>
                        onUpdateLayer(ly.id, (prev) => ({
                          ...prev,
                          imageRimColor: e.target.value,
                          imageRimSize: Math.max(8, prev.imageRimSize ?? 14),
                        }))
                      }
                      className="h-7 w-full cursor-pointer rounded border border-studio-border bg-transparent"
                    />
                  </div>
                  <div>
                    <Label>{`Brilho Rim (${ly.imageRimSize ?? 0}px)`}</Label>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      step={2}
                      value={ly.imageRimSize ?? 0}
                      onChange={(e) =>
                        onUpdateLayer(ly.id, (prev) => ({
                          ...prev,
                          imageRimSize: Number(e.target.value),
                          imageRimColor: prev.imageRimColor ?? art.accentColor ?? '#fbbf24',
                        }))
                      }
                      className="mt-1.5 w-full accent-blue-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Duotone & Tintas */}
            <div className="space-y-2 border-t border-studio-border-subtle pt-2">
              <Label>Duotone / Estilo de cor</Label>
              <div className="grid grid-cols-4 gap-1">
                {DUOTONE_PRESETS.map((preset) => {
                  const active = (ly.imageDuotone ?? 'none') === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onUpdateLayer(ly.id, (prev) => ({
                          ...prev,
                          imageDuotone: preset.id as StudioDuotonePresetId,
                          imageDuotoneShadow: preset.id === 'none' ? undefined : preset.shadowColor,
                          imageDuotoneHighlight: preset.id === 'none' ? undefined : preset.highlightColor,
                          imageDuotoneIntensity:
                            preset.id === 'none'
                              ? 0
                              : Math.max(0.15, prev.imageDuotoneIntensity ?? 1),
                          imageTintOpacity: preset.id === 'none' ? 0 : undefined,
                          imageTintColor: preset.id === 'none' ? undefined : prev.imageTintColor,
                        }))
                      }
                      title={preset.label}
                      className={`group flex flex-col items-center gap-0.5 rounded-md border p-1 transition-colors ${
                        active
                          ? 'border-blue-500 bg-blue-500/12'
                          : 'border-studio-border bg-studio-surface hover:border-blue-500/50'
                      }`}
                    >
                      <span
                        className="h-4 w-full rounded-[3px]"
                        style={{ background: preset.swatch }}
                      />
                      <span className="max-w-full truncate text-[9px] font-medium text-studio-body">
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Sugestões baseadas no modelo atual */}
              {(() => {
                const resolvedDuo = resolveImageTint(ly);
                const suggestions = suggestDuotonePalettesForArt(art);
                return (
                  <div className="space-y-2 rounded-md border border-studio-border-subtle bg-studio-bg/60 p-2">
                    <div className="space-y-1">
                      <span className="text-[10px] font-medium text-studio-muted">
                        Sugestões do modelo atual
                      </span>
                      <div className="grid grid-cols-2 gap-1">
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
                                onUpdateLayer(ly.id, (prev) => ({
                                  ...prev,
                                  imageDuotone: 'custom',
                                  imageDuotoneShadow: sug.shadowColor,
                                  imageDuotoneHighlight: sug.highlightColor,
                                  imageDuotoneIntensity: Math.max(0.2, prev.imageDuotoneIntensity ?? 0.85),
                                }))
                              }
                              className={`flex items-center gap-1.5 rounded border px-1.5 py-1 text-[10px] font-medium transition-colors ${
                                active
                                  ? 'border-blue-500 bg-blue-500/15 text-studio-text'
                                  : 'border-studio-border bg-studio-surface text-studio-body hover:border-blue-500/50'
                              }`}
                            >
                              <span
                                className="h-3.5 w-6 shrink-0 rounded-[3px] border border-white/15"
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

                    {/* Montar cor duotone (Sombras / Luzes + Inverter) */}
                    <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-1.5">
                      <div>
                        <Label>Sombras</Label>
                        <input
                          type="color"
                          value={resolvedDuo.duotoneShadow}
                          onChange={(e) =>
                            onUpdateLayer(ly.id, (prev) => ({
                              ...prev,
                              imageDuotone: 'custom',
                              imageDuotoneShadow: e.target.value,
                              imageDuotoneHighlight:
                                prev.imageDuotoneHighlight ?? resolvedDuo.duotoneHighlight,
                              imageDuotoneIntensity:
                                prev.imageDuotoneIntensity && prev.imageDuotoneIntensity > 0
                                  ? prev.imageDuotoneIntensity
                                  : 0.85,
                            }))
                          }
                          className="h-7 w-full cursor-pointer rounded border border-studio-border bg-transparent"
                        />
                      </div>
                      <button
                        type="button"
                        title="Inverter sombras e luzes"
                        onClick={() =>
                          onUpdateLayer(ly.id, (prev) => ({
                            ...prev,
                            imageDuotone: 'custom',
                            imageDuotoneShadow: resolvedDuo.duotoneHighlight,
                            imageDuotoneHighlight: resolvedDuo.duotoneShadow,
                            imageDuotoneIntensity:
                              prev.imageDuotoneIntensity && prev.imageDuotoneIntensity > 0
                                ? prev.imageDuotoneIntensity
                                : 0.85,
                          }))
                        }
                        className="flex h-7 w-7 items-center justify-center rounded border border-studio-border bg-studio-surface text-studio-muted hover:border-blue-500/50 hover:text-studio-text"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                      </button>
                      <div>
                        <Label>Luzes</Label>
                        <input
                          type="color"
                          value={resolvedDuo.duotoneHighlight}
                          onChange={(e) =>
                            onUpdateLayer(ly.id, (prev) => ({
                              ...prev,
                              imageDuotone: 'custom',
                              imageDuotoneShadow:
                                prev.imageDuotoneShadow ?? resolvedDuo.duotoneShadow,
                              imageDuotoneHighlight: e.target.value,
                              imageDuotoneIntensity:
                                prev.imageDuotoneIntensity && prev.imageDuotoneIntensity > 0
                                  ? prev.imageDuotoneIntensity
                                  : 0.85,
                            }))
                          }
                          className="h-7 w-full cursor-pointer rounded border border-studio-border bg-transparent"
                        />
                      </div>
                    </div>

                    {/* Intensidade do Duotone */}
                    <div>
                      <div className="flex items-center justify-between">
                        <Label>Intensidade Duotone</Label>
                        <span className="text-[10px] font-medium tabular-nums text-studio-muted">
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
                          onUpdateLayer(ly.id, (prev) => ({
                            ...prev,
                            imageDuotone:
                              next <= 0
                                ? 'none'
                                : prev.imageDuotone && prev.imageDuotone !== 'none'
                                  ? prev.imageDuotone
                                  : 'custom',
                            imageDuotoneShadow:
                              prev.imageDuotoneShadow ?? resolvedDuo.duotoneShadow,
                            imageDuotoneHighlight:
                              prev.imageDuotoneHighlight ?? resolvedDuo.duotoneHighlight,
                            imageDuotoneIntensity: next,
                          }));
                        }}
                        className="mt-1 w-full accent-blue-500"
                      />
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-3 gap-1.5 pt-1">
                <div>
                  <Label>Tinta extra</Label>
                  <input
                    type="color"
                    value={ly.imageTintColor ?? '#1d4ed8'}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (prev) => ({
                        ...prev,
                        imageTintColor: e.target.value,
                        imageTintOpacity: Math.max(0.25, prev.imageTintOpacity ?? 0.35),
                      }))
                    }
                    className="h-7 w-full cursor-pointer rounded border border-studio-border bg-transparent"
                  />
                </div>
                <div>
                  <Label>{`Força ${Math.round((ly.imageTintOpacity ?? 0) * 100)}%`}</Label>
                  <input
                    type="range"
                    min={0}
                    max={0.9}
                    step={0.05}
                    value={ly.imageTintOpacity ?? 0}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (prev) => ({
                        ...prev,
                        imageTintOpacity: Number(e.target.value),
                        imageTintColor: prev.imageTintColor ?? '#1d4ed8',
                      }))
                    }
                    className="mt-1.5 w-full accent-blue-500"
                  />
                </div>
                <div>
                  <Label>Mescla</Label>
                  <select
                    value={ly.imageTintBlend ?? 'multiply'}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (prev) => ({
                        ...prev,
                        imageTintBlend: e.target.value as StudioBlendMode,
                      }))
                    }
                    className={`${selectCls} px-1 text-[10px]`}
                  >
                    <option value="multiply">Multipl.</option>
                    <option value="overlay">Overlay</option>
                    <option value="soft-light">Suave</option>
                    <option value="screen">Screen</option>
                    <option value="normal">Normal</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Estilo da borda e recuo interno */}
            <div className="space-y-2 border-t border-studio-border-subtle pt-2">
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'solid', label: 'Sólida' },
                    { id: 'dashed', label: 'Tracejada' },
                    { id: 'double', label: 'Dupla' },
                  ] as Array<{ id: StudioBorderStyle; label: string }>
                ).map((b) => {
                  const active = (st.borderStyle ?? 'solid') === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() =>
                        onUpdateLayer(ly.id, (p) => ({
                          ...p,
                          style: {
                            ...p.style,
                            borderStyle: b.id,
                            borderWidth: Math.max(b.id === 'double' ? 4 : 2, p.style.borderWidth ?? 0),
                            borderColor: p.style.borderColor ?? '#ffffff',
                          },
                        }))
                      }
                      className={`rounded border py-1 text-[10px] font-medium transition-colors ${
                        active
                          ? 'border-blue-500 bg-blue-600 text-white'
                          : 'border-studio-border bg-studio-surface text-studio-body hover:border-blue-500/60'
                      }`}
                    >
                      {b.label}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>{`Espessura (${st.borderWidth ?? 0}px)`}</Label>
                  <input
                    type="range"
                    min={0}
                    max={14}
                    step={1}
                    value={st.borderWidth ?? 0}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: { ...p.style, borderWidth: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-blue-500"
                  />
                </div>
                <div>
                  <Label>{`Recuo interno (${(st.imagePaddingCqw ?? 0).toFixed(1)})`}</Label>
                  <input
                    type="range"
                    min={0}
                    max={4}
                    step={0.2}
                    value={st.imagePaddingCqw ?? 0}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: { ...p.style, imagePaddingCqw: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-blue-500"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
        {ly.kind === 'shape' && (() => {
          const curVariant = st.shapeVariant ?? 'rect';
          const outlinePairs: Partial<Record<StudioShapeVariant, StudioShapeVariant>> = {
            rect: 'rect-outline',
            square: 'square-outline',
            circle: 'ring',
            'pill-frame': 'pill-outline',
            arch: 'arch-outline',
            triangle: 'triangle-outline',
            diamond: 'diamond-outline',
            hexagon: 'hexagon-outline',
            'rect-outline': 'rect',
            'square-outline': 'square',
            'rounded-outline': 'rect',
            ring: 'circle',
            'pill-outline': 'pill-frame',
            'arch-outline': 'arch',
            'triangle-outline': 'triangle',
            'diamond-outline': 'diamond',
            'hexagon-outline': 'hexagon',
          };
          const isCurOutline =
            curVariant === 'ring' ||
            curVariant === 'rect-outline' ||
            curVariant === 'square-outline' ||
            curVariant === 'rounded-outline' ||
            curVariant === 'pill-outline' ||
            curVariant === 'arch-outline' ||
            curVariant === 'triangle-outline' ||
            curVariant === 'diamond-outline' ||
            curVariant === 'hexagon-outline' ||
            curVariant === 'double-frame' ||
            curVariant === 'corner-frame';
          const toggledVariant = outlinePairs[curVariant];

          return (
            <div className="space-y-2.5">
              <div>
                <Label>{`Formato da forma (${Object.keys(SHAPE_VARIANT_LABELS).length})`}</Label>
                <select
                  value={curVariant}
                  onChange={(e) => {
                    const nextV = e.target.value as StudioShapeVariant;
                    const nextIsOutline =
                      nextV === 'ring' ||
                      nextV === 'rect-outline' ||
                      nextV === 'square-outline' ||
                      nextV === 'rounded-outline' ||
                      nextV === 'pill-outline' ||
                      nextV === 'arch-outline' ||
                      nextV === 'triangle-outline' ||
                      nextV === 'diamond-outline' ||
                      nextV === 'hexagon-outline' ||
                      nextV === 'double-frame' ||
                      nextV === 'corner-frame';
                    onUpdateLayer(ly.id, (prev) => ({
                      ...prev,
                      style: {
                        ...prev.style,
                        shapeVariant: nextV,
                        ...(nextIsOutline
                          ? {
                              bgColor: 'transparent',
                              bgOpacity: 0,
                              borderWidth: Math.max(2, prev.style.borderWidth ?? 4),
                              borderColor: prev.style.borderColor ?? '#ffffff',
                            }
                          : {
                              bgColor:
                                prev.style.bgColor === 'transparent'
                                  ? art.accentColor
                                  : prev.style.bgColor,
                              bgOpacity: prev.style.bgOpacity === 0 ? 0.92 : prev.style.bgOpacity,
                            }),
                      },
                    }));
                  }}
                  className={selectCls}
                >
                  {(Object.keys(SHAPE_VARIANT_LABELS) as StudioShapeVariant[]).map((sv) => (
                    <option key={sv} value={sv}>
                      {SHAPE_VARIANT_LABELS[sv]}
                    </option>
                  ))}
                </select>
              </div>
              {toggledVariant && (
                <button
                  type="button"
                  onClick={() => {
                    const nextIsOutline = !isCurOutline;
                    onUpdateLayer(ly.id, (prev) => ({
                      ...prev,
                      style: {
                        ...prev.style,
                        shapeVariant: toggledVariant,
                        ...(nextIsOutline
                          ? {
                              bgColor: 'transparent',
                              bgOpacity: 0,
                              borderWidth: Math.max(2, prev.style.borderWidth ?? 4),
                              borderColor: prev.style.borderColor ?? '#ffffff',
                            }
                          : {
                              bgColor:
                                prev.style.bgColor === 'transparent'
                                  ? (prev.style.borderColor ?? art.accentColor)
                                  : prev.style.bgColor,
                              bgOpacity: prev.style.bgOpacity === 0 ? 0.92 : prev.style.bgOpacity,
                            }),
                      },
                    }));
                  }}
                  className={`w-full rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                    isCurOutline
                      ? 'border-blue-500 bg-blue-600/20 text-blue-200'
                      : 'border-studio-border bg-studio-surface text-studio-body hover:border-blue-500'
                  }`}
                >
                  {isCurOutline ? 'Modo: Vazado (só borda) — voltar para preenchido' : 'Deixar vazado (somente a borda)'}
                </button>
              )}
              {isCurOutline && (
                <div className="space-y-2 rounded-md border border-studio-border bg-studio-surface/60 p-2">
                  <div>
                    <Label>{`Espessura da borda (${st.borderWidth ?? 4}px)`}</Label>
                    <input
                      type="range"
                      min={1}
                      max={20}
                      step={1}
                      value={st.borderWidth ?? 4}
                      onChange={(e) =>
                        onUpdateLayer(ly.id, (prev) => ({
                          ...prev,
                          style: { ...prev.style, borderWidth: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full accent-blue-500"
                    />
                  </div>
                  <div>
                    <Label>Cor da borda</Label>
                    <CanvaColorGrid
                      value={st.borderColor ?? '#ffffff'}
                      onChange={(hex) =>
                        onUpdateLayer(ly.id, (prev) => ({
                          ...prev,
                          style: { ...prev.style, borderColor: hex },
                        }))
                      }
                      documentColors={[art.accentColor, '#ffffff', '#fbbf24']}
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })()}
        {ly.kind === 'graphic' && (
          <div className="space-y-2">
            <div>
              <Label>Elemento vetorial (128+)</Label>
              <select
                value={ly.graphicId ?? STUDIO_GRAPHICS[0].id}
                onChange={(e) => {
                  const found = STUDIO_GRAPHICS.find((g) => g.id === e.target.value);
                  onUpdateLayer(ly.id, (prev) => ({
                    ...prev,
                    graphicId: e.target.value,
                    name: found?.name ?? prev.name,
                  }));
                }}
                className={selectCls}
              >
                {GRAPHIC_GROUPS.map((cat) => (
                  <optgroup key={cat} label={STUDIO_GRAPHIC_CATEGORY_LABELS[cat]}>
                    {STUDIO_GRAPHICS.filter((g) => g.category === cat).map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-md border border-studio-border bg-studio-bg p-0.5">
              {(
                [
                  { id: 'solid', label: 'Sólido' },
                  { id: 'gradient', label: 'Degradê' },
                  { id: 'outline', label: 'Contorno' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    onUpdateLayer(ly.id, (p) => ({
                      ...p,
                      style: {
                        ...p.style,
                        graphicFillMode: m.id,
                        graphicGradient:
                          m.id === 'gradient'
                            ? p.style.graphicGradient ?? [p.style.color ?? '#fbbf24', '#f43f5e']
                            : p.style.graphicGradient,
                      },
                    }))
                  }
                  className={`rounded py-1 text-[10px] font-medium ${
                    (st.graphicFillMode ?? 'solid') === m.id
                      ? 'bg-blue-600 text-white'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="space-y-2.5">
              <div>
                <Label>Cor principal</Label>
                <CanvaColorGrid
                  value={st.color ?? '#fbbf24'}
                  onChange={(hex) =>
                    onUpdateLayer(ly.id, (p) => ({
                      ...p,
                      style: {
                        ...p.style,
                        color: hex,
                        graphicGradient: p.style.graphicGradient
                          ? [hex, p.style.graphicGradient[1]]
                          : undefined,
                      },
                    }))
                  }
                  documentColors={[art.accentColor]}
                />
              </div>
              {(st.graphicFillMode ?? 'solid') === 'gradient' ? (
                <div>
                  <Label>Cor 2 (degradê)</Label>
                  <CanvaColorGrid
                    value={st.graphicGradient?.[1] ?? '#f43f5e'}
                    onChange={(hex) =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: {
                          ...p.style,
                          graphicGradient: [p.style.color ?? '#fbbf24', hex],
                        },
                      }))
                    }
                    documentColors={[art.accentColor]}
                  />
                </div>
              ) : (
                <div>
                  <Label>{`Brilho (${st.textGlowSize ?? 0}px)`}</Label>
                  <input
                    type="range"
                    min={0}
                    max={32}
                    value={st.textGlowSize ?? 0}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: {
                          ...p.style,
                          textGlowSize: Number(e.target.value),
                          textGlowColor: p.style.textGlowColor ?? p.style.color ?? '#fbbf24',
                        },
                      }))
                    }
                    className="mt-1 w-full accent-blue-500"
                  />
                </div>
              )}
            </div>
          </div>
        )}
        {ly.kind === 'effect' && (
          <div className="space-y-2.5">
            <div>
              <Label>{`Efeito óptico / Fumaça / Sombra (${Object.keys(STUDIO_FX_VARIANT_META).length})`}</Label>
              <select
                value={st.fxVariant ?? 'flare-gold'}
                onChange={(e) => {
                  const v = e.target.value as StudioFxLayerVariant;
                  const meta = STUDIO_FX_VARIANT_META[v];
                  onUpdateLayer(ly.id, (prev) => ({
                    ...prev,
                    name: meta?.label ?? prev.name,
                    style: {
                      ...prev.style,
                      fxVariant: v,
                      fxColor: meta?.defaultColor ?? prev.style.fxColor,
                      blendMode: meta?.defaultBlend ?? prev.style.blendMode,
                    },
                  }));
                }}
                className={selectCls}
              >
                {(Object.keys(STUDIO_FX_VARIANT_META) as StudioFxLayerVariant[]).map((v) => (
                  <option key={v} value={v}>
                    {STUDIO_FX_VARIANT_META[v].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Cor do efeito (fumaça, sombra ou flare)</Label>
              <CanvaColorGrid
                value={st.fxColor ?? STUDIO_FX_VARIANT_META[st.fxVariant ?? 'flare-gold']?.defaultColor ?? '#fbbf24'}
                onChange={(hex) =>
                  onUpdateLayer(ly.id, (prev) => ({
                    ...prev,
                    style: { ...prev.style, fxColor: hex },
                  }))
                }
                documentColors={[
                  art.accentColor,
                  '#050404',
                  '#e2e8f0',
                  '#fbbf24',
                  '#dc2626',
                  '#38bdf8',
                  '#9333ea',
                  '#10b981',
                  '#ec4899',
                ]}
              />
            </div>
            <div>
              <Label>{`Intensidade (${Math.round((st.fxIntensity ?? 0.9) * 100)}%)`}</Label>
              <input
                type="range"
                min={0.2}
                max={1.5}
                step={0.05}
                value={st.fxIntensity ?? 0.9}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (prev) => ({
                    ...prev,
                    style: { ...prev.style, fxIntensity: Number(e.target.value) },
                  }))
                }
                className="mt-1.5 w-full accent-blue-500"
              />
            </div>
            <div>
              <Label>Mesclagem</Label>
              <select
                value={st.blendMode ?? 'screen'}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (prev) => ({
                    ...prev,
                    style: { ...prev.style, blendMode: e.target.value as StudioBlendMode },
                  }))
                }
                className={selectCls}
              >
                {(Object.keys(STUDIO_BLEND_MODE_LABELS) as StudioBlendMode[]).map((bm) => (
                  <option key={bm} value={bm}>
                    {STUDIO_BLEND_MODE_LABELS[bm]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
        {ly.kind === 'pix-qr' && renderPixControls(ly)}
        {ly.kind === 'instagram-qr' && renderInstagramControls(ly)}
        {ly.kind === 'countdown' && renderCountdownControls(ly)}
        {ly.kind === 'agenda' && renderAgendaEditor(ly)}
      </Section>

      {/* Typography & Rich Text Effects */}
      {isTextLike && (
        <Section title="Tipografia & Efeitos Pro" defaultOpen>
          {onOpenGallery && (
            <button
              type="button"
              onClick={() => onOpenGallery('text')}
              className="w-full rounded-md border border-studio-border bg-studio-surface py-1.5 text-[11px] font-medium text-blue-500 hover:border-blue-500"
            >
              Abrir galeria de efeitos ({STUDIO_TEXT_STYLE_PRESETS.length}) & fontes ({STUDIO_FONTS.length})
            </button>
          )}
          <div>
            <Label>{`Fonte (${STUDIO_FONTS.length} offline)`}</Label>
            <select
              value={st.fontFamily ?? 'sans'}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, fontFamily: e.target.value as StudioFontFamily },
                }))
              }
              className={selectCls}
            >
              {userFonts.length > 0 && (
                <optgroup label="Minhas fontes (offline)">
                  {userFonts.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </optgroup>
              )}
              {FONT_GROUPS.map((cat) => (
                <optgroup key={cat} label={STUDIO_FONT_CATEGORY_LABELS[cat]}>
                  {STUDIO_FONTS.filter((f) => f.category === cat).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <UserFontsManager
            compact
            activeFontId={st.fontFamily}
            onSelectFont={(fontId) =>
              onUpdateLayer(ly.id, (p) => ({
                ...p,
                style: { ...p.style, fontFamily: fontId },
              }))
            }
          />
          <StudioTextAccentEditor
            layer={ly}
            compact
            onUpdateLayer={(updater) => onUpdateLayer(ly.id, updater)}
          />
          <div className="grid grid-cols-3 gap-1.5">
            <div>
              <Label>{`Tam. ${(st.fontSizeCqw ?? 3).toFixed(1)}`}</Label>
              <input
                type="number"
                step={0.2}
                min={0.8}
                max={24}
                value={st.fontSizeCqw ?? 3}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: { ...p.style, fontSizeCqw: Math.max(0.8, Number(e.target.value) || 3) },
                  }))
                }
                className={`${inputCls} px-1.5 font-mono tabular-nums`}
              />
            </div>
            <div>
              <Label>Peso</Label>
              <select
                value={st.fontWeight ?? 700}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: {
                      ...p.style,
                      fontWeight: Number(e.target.value) as 400 | 500 | 600 | 700 | 800,
                    },
                  }))
                }
                className={selectCls}
              >
                <option value={400}>Normal</option>
                <option value={500}>Médio</option>
                <option value={600}>Semi</option>
                <option value={700}>Negrito</option>
                <option value={800}>Extra</option>
              </select>
            </div>
            <div>
              <Label>Entrelinha</Label>
              <input
                type="number"
                step={0.05}
                min={0.85}
                max={2.2}
                value={st.lineHeight ?? 1.15}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: { ...p.style, lineHeight: Math.max(0.85, Number(e.target.value) || 1.15) },
                  }))
                }
                className={`${inputCls} px-1.5 font-mono tabular-nums`}
              />
            </div>
          </div>

          <div>
            <Label>Alinhamento</Label>
            <div className="flex gap-1">
              {(
                [
                  { id: 'left', icon: AlignLeft },
                  { id: 'center', icon: AlignCenter },
                  { id: 'right', icon: AlignRight },
                ] as const
              ).map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    onUpdateLayer(ly.id, (p) => ({
                      ...p,
                      style: { ...p.style, textAlign: id },
                    }))
                  }
                  className={`flex flex-1 items-center justify-center rounded border py-1.5 ${
                    (st.textAlign ?? 'center') === id
                      ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                      : 'border-studio-border text-studio-muted hover:text-studio-text'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label>{`Espaçamento letras (${(st.letterSpacingEm ?? 0).toFixed(2)}em)`}</Label>
            <input
              type="range"
              min={-0.06}
              max={0.35}
              step={0.01}
              value={st.letterSpacingEm ?? 0}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, letterSpacingEm: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>

          <StudioTypographyEnhancements
            compact
            layer={ly}
            artFormat={art.format}
            onUpdateLayer={(updater) => onUpdateLayer(ly.id, updater)}
          />

          <div>
            <Label>Cor do texto</Label>
            <CanvaColorGrid
              value={st.color ?? '#ffffff'}
              onChange={(hex) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, color: hex, textGradient: null },
                }))
              }
              documentColors={[art.accentColor]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-studio-body">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={Boolean(st.italic)}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: { ...p.style, italic: e.target.checked },
                  }))
                }
                className="accent-blue-500"
              />
              Itálico
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={Boolean(st.underline)}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: { ...p.style, underline: e.target.checked },
                  }))
                }
                className="accent-blue-500"
              />
              <span className="underline">Sublinhado</span>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={Boolean(st.strikethrough)}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: { ...p.style, strikethrough: e.target.checked },
                  }))
                }
                className="accent-blue-500"
              />
              <span className="line-through">Tachado</span>
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={Boolean(st.uppercase)}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: { ...p.style, uppercase: e.target.checked },
                  }))
                }
                className="accent-blue-500"
              />
              Maiúsculas
            </label>
          </div>

          {/* Text Gradient */}
          <div className="space-y-2 border-t border-studio-border-subtle pt-2">
            <label className="flex items-center gap-2 text-xs font-medium text-studio-text">
              <input
                type="checkbox"
                checked={hasTextGrad}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: {
                      ...p.style,
                      textGradient: e.target.checked
                        ? ['#fef3c7', '#f59e0b', '#b45309']
                        : null,
                      textGradientAngle: p.style.textGradientAngle ?? 180,
                    },
                  }))
                }
                className="accent-blue-500"
              />
              Degradê no texto
            </label>
            {hasTextGrad && st.textGradient && (
              <div className="space-y-1.5">
                <div className="grid grid-cols-3 gap-1.5">
                  {[0, 1, 2].map((idx) => (
                    <input
                      key={idx}
                      type="color"
                      value={st.textGradient?.[idx] ?? '#f59e0b'}
                      onChange={(e) => {
                        const cur = st.textGradient!;
                        const next: [string, string, string?] = [
                          cur[0],
                          cur[1],
                          cur[2] ?? cur[1],
                        ];
                        next[idx] = e.target.value;
                        onUpdateLayer(ly.id, (p) => ({
                          ...p,
                          style: { ...p.style, textGradient: next },
                        }));
                      }}
                      className="h-7 w-full cursor-pointer rounded border border-studio-border bg-transparent"
                    />
                  ))}
                </div>
                <div>
                  <Label>{`Ângulo degradê (${st.textGradientAngle ?? 180}°)`}</Label>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={st.textGradientAngle ?? 180}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: { ...p.style, textGradientAngle: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-blue-500"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Canva Signature Effects (Vazado, Emenda, Eco, Glitch) */}
          <div className="space-y-2 border-t border-studio-border-subtle pt-2">
            <div className="flex items-center justify-between">
              <Label>Efeitos especiais (Canva)</Label>
              {st.textEffect && st.textEffect !== 'none' && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLayer(ly.id, (p) => ({
                      ...p,
                      style: { ...p.style, textEffect: 'none' },
                    }))
                  }
                  className="text-[10px] font-medium text-blue-500 hover:underline"
                >
                  Limpar
                </button>
              )}
            </div>
            <div className="grid grid-cols-5 gap-1">
              {(['none', 'hollow', 'splice', 'echo', 'glitch'] as StudioTextEffect[]).map((eff) => {
                const active = (st.textEffect ?? 'none') === eff;
                return (
                  <button
                    key={eff}
                    type="button"
                    onClick={() =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: {
                          ...p.style,
                          textEffect: eff,
                          textEffectThickness: p.style.textEffectThickness ?? 3,
                          textEffectOffset: p.style.textEffectOffset ?? 6,
                          textEffectColor:
                            eff === 'glitch'
                              ? '#ff006e'
                              : eff === 'splice'
                                ? p.style.textEffectColor ?? art.accentColor ?? '#38bdf8'
                                : p.style.textEffectColor ?? p.style.color ?? '#fbbf24',
                        },
                      }))
                    }
                    className={`flex flex-col items-center justify-center rounded-md border py-1.5 transition-colors ${
                      active
                        ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                        : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    <span
                      className="text-sm font-black leading-none"
                      style={
                        eff === 'hollow'
                          ? { color: 'transparent', WebkitTextStroke: '1.2px currentColor' }
                          : eff === 'splice'
                            ? {
                                color: 'transparent',
                                WebkitTextStroke: '1.1px currentColor',
                                textShadow: '2px 2px 0 #38bdf8',
                              }
                            : eff === 'echo'
                              ? {
                                  textShadow: '2px 2px 0 rgba(59,130,246,0.55), 4px 4px 0 rgba(59,130,246,0.28)',
                                }
                              : eff === 'glitch'
                                ? { textShadow: '-1.5px 0 0 #00f5ff, 1.5px 0 0 #ff006e' }
                                : undefined
                      }
                    >
                      Ag
                    </span>
                    <span className="mt-1 text-[9px] font-medium leading-none">
                      {STUDIO_TEXT_EFFECT_LABELS[eff]}
                    </span>
                  </button>
                );
              })}
            </div>
            {st.textEffect && st.textEffect !== 'none' && (
              <div className="space-y-2 pt-1">
                {(st.textEffect === 'hollow' || st.textEffect === 'splice') && (
                  <div>
                    <Label>{`Espessura do traço (${st.textEffectThickness ?? 3})`}</Label>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      step={0.5}
                      value={st.textEffectThickness ?? 3}
                      onChange={(e) =>
                        onUpdateLayer(ly.id, (p) => ({
                          ...p,
                          style: { ...p.style, textEffectThickness: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>
                )}
                {st.textEffect !== 'hollow' && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label>{`Deslocamento (${st.textEffectOffset ?? 6})`}</Label>
                      <input
                        type="range"
                        min={1}
                        max={15}
                        step={1}
                        value={st.textEffectOffset ?? 6}
                        onChange={(e) =>
                          onUpdateLayer(ly.id, (p) => ({
                            ...p,
                            style: { ...p.style, textEffectOffset: Number(e.target.value) },
                          }))
                        }
                        className="mt-1.5 w-full accent-blue-500"
                      />
                    </div>
                    <div>
                      <Label>Cor do efeito</Label>
                      <input
                        type="color"
                        value={
                          st.textEffectColor ??
                          (st.textEffect === 'glitch' ? '#ff006e' : art.accentColor ?? '#38bdf8')
                        }
                        onChange={(e) =>
                          onUpdateLayer(ly.id, (p) => ({
                            ...p,
                            style: { ...p.style, textEffectColor: e.target.value },
                          }))
                        }
                        className="h-7 w-full cursor-pointer rounded border border-studio-border bg-transparent"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Outline / Stroke */}
          <div className="grid grid-cols-2 gap-2 border-t border-studio-border-subtle pt-2">
            <div>
              <Label>{`Contorno (${(st.textStrokeWidth ?? 0).toFixed(1)})`}</Label>
              <input
                type="range"
                min={0}
                max={5}
                step={0.5}
                value={st.textStrokeWidth ?? 0}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: {
                      ...p.style,
                      textStrokeWidth: Number(e.target.value),
                      textStrokeColor: p.style.textStrokeColor ?? '#000000',
                    },
                  }))
                }
                className="mt-1.5 w-full accent-blue-500"
              />
            </div>
            <div>
              <Label>Cor do contorno</Label>
              <input
                type="color"
                value={st.textStrokeColor ?? '#000000'}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: { ...p.style, textStrokeColor: e.target.value },
                  }))
                }
                className="h-7 w-full cursor-pointer rounded border border-studio-border bg-transparent"
              />
            </div>
          </div>

          {/* Shadow & Neon Glow */}
          <div className="space-y-2 border-t border-studio-border-subtle pt-2">
            <div>
              <Label>Estilo de sombra (9)</Label>
              <select
                value={st.textShadowStyle ?? (st.textShadow ? 'deep' : 'none')}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: {
                      ...p.style,
                      textShadowStyle: e.target.value as StudioTextShadowStyle,
                      textShadow: e.target.value !== 'none',
                    },
                  }))
                }
                className={selectCls}
              >
                {(Object.keys(STUDIO_TEXT_SHADOW_LABELS) as StudioTextShadowStyle[]).map((s) => (
                  <option key={s} value={s}>
                    {STUDIO_TEXT_SHADOW_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>{`Brilho Neon (${st.textGlowSize ?? 0})`}</Label>
                <input
                  type="range"
                  min={0}
                  max={40}
                  step={2}
                  value={st.textGlowSize ?? 0}
                  onChange={(e) =>
                    onUpdateLayer(ly.id, (p) => ({
                      ...p,
                      style: {
                        ...p.style,
                        textGlowSize: Number(e.target.value),
                        textGlowColor: p.style.textGlowColor ?? p.style.color ?? '#60a5fa',
                      },
                    }))
                  }
                  className="mt-1.5 w-full accent-blue-500"
                />
              </div>
              <div>
                <Label>Cor do brilho</Label>
                <input
                  type="color"
                  value={st.textGlowColor ?? '#60a5fa'}
                  onChange={(e) =>
                    onUpdateLayer(ly.id, (p) => ({
                      ...p,
                      style: { ...p.style, textGlowColor: e.target.value },
                    }))
                  }
                  className="h-7 w-full cursor-pointer rounded border border-studio-border bg-transparent"
                />
              </div>
            </div>

            {/* Sombra personalizada */}
            <div className="space-y-1.5 border-t border-studio-border-subtle pt-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-studio-muted">
                  Sombra personalizada
                </span>
                {(typeof st.textShadowOffsetX === 'number' ||
                  typeof st.textShadowOffsetY === 'number' ||
                  typeof st.textShadowBlur === 'number' ||
                  typeof st.textShadowColor === 'string' ||
                  typeof st.textShadowOpacity === 'number') && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: {
                          ...p.style,
                          textShadowOffsetX: undefined,
                          textShadowOffsetY: undefined,
                          textShadowBlur: undefined,
                          textShadowColor: undefined,
                          textShadowOpacity: undefined,
                        },
                      }))
                    }
                    className="text-[10px] font-medium text-blue-500 hover:underline"
                  >
                    Limpar sombra
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div>
                  <Label>{`X (${st.textShadowOffsetX ?? 0}px)`}</Label>
                  <input
                    type="range"
                    min={-30}
                    max={30}
                    value={st.textShadowOffsetX ?? 0}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: { ...p.style, textShadowOffsetX: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-blue-500"
                  />
                </div>
                <div>
                  <Label>{`Y (${st.textShadowOffsetY ?? 4}px)`}</Label>
                  <input
                    type="range"
                    min={-30}
                    max={30}
                    value={st.textShadowOffsetY ?? 4}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: { ...p.style, textShadowOffsetY: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-blue-500"
                  />
                </div>
                <div>
                  <Label>{`Desf. (${st.textShadowBlur ?? 16})`}</Label>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    value={st.textShadowBlur ?? 16}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: { ...p.style, textShadowBlur: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-blue-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Cor da sombra</Label>
                  <input
                    type="color"
                    value={st.textShadowColor ?? '#000000'}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: { ...p.style, textShadowColor: e.target.value },
                      }))
                    }
                    className="h-7 w-full cursor-pointer rounded border border-studio-border bg-transparent"
                  />
                </div>
                <div>
                  <Label>{`Opac. (${Math.round((st.textShadowOpacity ?? 0.65) * 100)}%)`}</Label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={st.textShadowOpacity ?? 0.65}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: { ...p.style, textShadowOpacity: Number(e.target.value) },
                      }))
                    }
                    className="mt-1.5 w-full accent-blue-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Metal 3D Flyer Pro (apenas camada text) */}
          {ly.kind === 'text' && (
            <div className="space-y-2 border-t border-studio-border-subtle pt-2">
              <div className="flex items-center justify-between">
                <Label>Metal 3D (Flyer Pro)</Label>
                {st.textMetalStyle && st.textMetalStyle !== 'none' && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: { ...p.style, textMetalStyle: 'none' },
                      }))
                    }
                    className="text-[10px] font-medium text-blue-500 hover:underline"
                  >
                    Remover
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(Object.keys(STUDIO_METAL_LABELS) as StudioMetalPreset[]).map((preset) => {
                  const active = (st.textMetalStyle ?? 'none') === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        onUpdateLayer(ly.id, (p) => ({
                          ...p,
                          style: { ...p.style, textMetalStyle: preset },
                        }))
                      }
                      className={`rounded-md border py-1 text-[10px] font-semibold transition-colors ${
                        active
                          ? 'border-blue-500 bg-blue-600 text-white'
                          : 'border-studio-border bg-studio-bg text-studio-body hover:border-blue-500/60'
                      }`}
                    >
                      {STUDIO_METAL_LABELS[preset]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Curvatura & Anel 360° (apenas camada text) */}
          {ly.kind === 'text' && (
            <div className="space-y-2 border-t border-studio-border-subtle pt-2">
              <div className="flex items-center justify-between">
                <Label>Curvatura / Anel 360°</Label>
                {(st.textCurve ?? 0) !== 0 || st.textCurveMode === 'circle' ? (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: { ...p.style, textCurve: 0, textCurveMode: 'arc' },
                      }))
                    }
                    className="text-[10px] font-medium text-blue-500 hover:underline"
                  >
                    Deixar reto
                  </button>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLayer(ly.id, (p) => ({
                      ...p,
                      style: {
                        ...p.style,
                        textCurveMode: 'arc',
                        textCurve:
                          p.style.textCurve && Math.abs(p.style.textCurve) >= 2
                            ? p.style.textCurve
                            : 36,
                      },
                    }))
                  }
                  className={`rounded border py-1 text-[10px] font-semibold ${
                    (st.textCurveMode ?? 'arc') === 'arc'
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-studio-border bg-studio-bg text-studio-muted'
                  }`}
                >
                  Arco
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLayer(ly.id, (p) => ({
                      ...p,
                      style: {
                        ...p.style,
                        textCurveMode: 'circle',
                        textCurveRadius: Math.max(
                          16,
                          Math.min(48, Math.round(p.style.textCurveRadius ?? 42))
                        ),
                      },
                    }))
                  }
                  className={`rounded border py-1 text-[10px] font-semibold ${
                    st.textCurveMode === 'circle'
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-studio-border bg-studio-bg text-studio-muted'
                  }`}
                >
                  Anel 360°
                </button>
              </div>
              {st.textCurveMode === 'circle' ? (
                <div className="space-y-2">
                  <div>
                    <Label>{`Raio do anel (${Math.max(16, Math.min(48, Math.round(st.textCurveRadius ?? 42)))}%)`}</Label>
                    <input
                      type="range"
                      min={16}
                      max={48}
                      step={1}
                      value={Math.max(16, Math.min(48, Math.round(st.textCurveRadius ?? 42)))}
                      onChange={(e) =>
                        onUpdateLayer(ly.id, (p) => ({
                          ...p,
                          style: { ...p.style, textCurveRadius: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>
                  <div>
                    <Label>{`Posição no anel (${Math.round(((st.textCurve ?? 0) / 100) * 180)}°)`}</Label>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      step={2}
                      value={st.textCurve ?? 0}
                      onChange={(e) =>
                        onUpdateLayer(ly.id, (p) => ({
                          ...p,
                          style: { ...p.style, textCurve: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <Label>{`Arco (${st.textCurve ?? 0}%)`}</Label>
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    step={2}
                    value={st.textCurve ?? 0}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: { ...p.style, textCurve: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-blue-500"
                  />
                </div>
              )}
            </div>
          )}

          {/* Highlight / Grifo / Tarja */}
          <div className="space-y-2 border-t border-studio-border-subtle pt-2">
            <div className="flex items-center justify-between">
              <Label>{`Grifo / Tarja (${Math.round((st.textHighlightOpacity ?? 0) * 100)}%)`}</Label>
              {(st.textHighlightOpacity ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLayer(ly.id, (p) => ({
                      ...p,
                      style: { ...p.style, textHighlightOpacity: 0 },
                    }))
                  }
                  className="text-[10px] font-medium text-rose-500 hover:underline"
                >
                  Remover
                </button>
              )}
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={st.textHighlightOpacity ?? 0}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: {
                    ...p.style,
                    textHighlightOpacity: Number(e.target.value),
                    textHighlightColor: p.style.textHighlightColor ?? '#facc15',
                  },
                }))
              }
              className="w-full accent-blue-500"
            />
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { label: 'Reto', rad: 0, pad: 0.28 },
                  { label: 'Suave', rad: 0.16, pad: 0.34 },
                  { label: 'Pílula', rad: 0.85, pad: 0.5 },
                ] as const
              ).map((opt) => {
                const active = Math.abs((st.textHighlightRadius ?? 0.16) - opt.rad) < 0.08;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() =>
                      onUpdateLayer(ly.id, (p) => ({
                        ...p,
                        style: {
                          ...p.style,
                          textHighlightRadius: opt.rad,
                          textHighlightPad: opt.pad,
                          textHighlightOpacity: Math.max(0.85, p.style.textHighlightOpacity ?? 0.9),
                          textHighlightColor: p.style.textHighlightColor ?? '#facc15',
                        },
                      }))
                    }
                    className={`rounded border py-1 text-[10px] font-medium ${
                      active
                        ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                        : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <CanvaColorGrid
              value={st.textHighlightColor ?? '#facc15'}
              onChange={(hex) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: {
                    ...p.style,
                    textHighlightColor: hex,
                    textHighlightOpacity: Math.max(0.85, p.style.textHighlightOpacity ?? 0.9),
                  },
                }))
              }
              documentColors={[art.accentColor]}
            />
          </div>
        </Section>
      )}

      {/* Geometry & Quick Align */}
      <Section title="Posição e tamanho (%)" defaultOpen={false}>
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { k: 'x', label: 'X' },
            { k: 'y', label: 'Y' },
            { k: 'width', label: 'L' },
            { k: 'height', label: 'A' },
          ].map(({ k, label }) => (
            <div key={k}>
              <Label>{label}</Label>
              <input
                type="number"
                step={0.5}
                value={Number(ly[k as 'x' | 'y' | 'width' | 'height'].toFixed(1))}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (prev) => ({
                    ...prev,
                    [k]: Number(e.target.value) || 0,
                  }))
                }
                className={`${inputCls} px-1.5 text-center font-mono tabular-nums`}
              />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => onUpdateLayer(ly.id, (p) => ({ ...p, x: (100 - p.width) / 2 }))}
            className="rounded border border-studio-border py-1 text-[11px] text-studio-body hover:border-blue-500"
          >
            Centralizar H
          </button>
          <button
            type="button"
            onClick={() => onUpdateLayer(ly.id, (p) => ({ ...p, y: (100 - p.height) / 2 }))}
            className="rounded border border-studio-border py-1 text-[11px] text-studio-body hover:border-blue-500"
          >
            Centralizar V
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateLayer(ly.id, (p) => ({
                ...p,
                x: (100 - p.width) / 2,
                y: (100 - p.height) / 2,
              }))
            }
            className="rounded border border-studio-border py-1 text-[11px] text-studio-body hover:border-blue-500"
          >
            Centro total
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>{`Rotação (${ly.rotation}°)`}</Label>
            <input
              type="range"
              min={-180}
              max={180}
              value={ly.rotation}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({ ...p, rotation: Number(e.target.value) }))
              }
              className="w-full accent-blue-500"
            />
          </div>
          <div>
            <Label>{`Opacidade (${Math.round(ly.opacity * 100)}%)`}</Label>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={ly.opacity}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({ ...p, opacity: Number(e.target.value) }))
              }
              className="w-full accent-blue-500"
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => onUpdateLayer(ly.id, (p) => ({ ...p, flipX: !p.flipX }))}
            className={`flex items-center justify-center gap-1 rounded border py-1 text-[11px] transition-colors ${
              ly.flipX
                ? 'border-blue-500 bg-blue-500/15 text-blue-500'
                : 'border-studio-border text-studio-body hover:border-blue-500'
            }`}
            title="Espelhar horizontalmente"
          >
            <FlipHorizontal2 className="h-3 w-3" />
            Esp. H
          </button>
          <button
            type="button"
            onClick={() => onUpdateLayer(ly.id, (p) => ({ ...p, flipY: !p.flipY }))}
            className={`flex items-center justify-center gap-1 rounded border py-1 text-[11px] transition-colors ${
              ly.flipY
                ? 'border-blue-500 bg-blue-500/15 text-blue-500'
                : 'border-studio-border text-studio-body hover:border-blue-500'
            }`}
            title="Espelhar verticalmente"
          >
            <FlipVertical2 className="h-3 w-3" />
            Esp. V
          </button>
          <button
            type="button"
            disabled={!ly.rotation}
            onClick={() => onUpdateLayer(ly.id, (p) => ({ ...p, rotation: 0 }))}
            className="flex items-center justify-center gap-1 rounded border border-studio-border py-1 text-[11px] text-studio-body hover:border-blue-500 disabled:opacity-40"
            title="Zerar rotação"
          >
            <RotateCcw className="h-3 w-3" />
            0°
          </button>
        </div>
      </Section>

      {/* Surface / Card */}
      <Section title="Fundo, borda e canto" defaultOpen={ly.kind === 'shape'}>
        <div className="space-y-2">
          <div>
            <Label>Cor de fundo / forma</Label>
            <CanvaColorGrid
              value={st.bgColor && st.bgColor.startsWith('#') ? st.bgColor : '#0f172a'}
              onChange={(hex) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, bgColor: hex, bgOpacity: Math.max(0.85, p.style.bgOpacity ?? 1) },
                }))
              }
              documentColors={[art.accentColor]}
            />
          </div>
          <div>
            <Label>{`Opacidade fundo (${Math.round((st.bgOpacity ?? 0) * 100)}%)`}</Label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={st.bgOpacity ?? 0}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, bgOpacity: Number(e.target.value) },
                }))
              }
              className="mt-2 w-full accent-blue-500"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-studio-body">
          <input
            type="checkbox"
            checked={hasCardGrad}
            onChange={(e) =>
              onUpdateLayer(ly.id, (p) => ({
                ...p,
                style: {
                  ...p.style,
                  cardGradient: e.target.checked
                    ? [p.style.bgColor ?? '#1d4ed8', '#7c3aed']
                    : null,
                  bgOpacity: e.target.checked ? Math.max(0.85, p.style.bgOpacity ?? 0.9) : p.style.bgOpacity,
                },
              }))
            }
            className="accent-blue-500"
          />
          Degradê no preenchimento
        </label>
        {hasCardGrad && st.cardGradient && (
          <div className="grid grid-cols-3 gap-1.5">
            <input
              type="color"
              value={st.cardGradient[0]}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, cardGradient: [e.target.value, st.cardGradient![1]] },
                }))
              }
              className="h-7 w-full cursor-pointer rounded border border-studio-border bg-transparent"
            />
            <input
              type="color"
              value={st.cardGradient[1]}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, cardGradient: [st.cardGradient![0], e.target.value] },
                }))
              }
              className="h-7 w-full cursor-pointer rounded border border-studio-border bg-transparent"
            />
            <input
              type="range"
              min={0}
              max={360}
              value={st.cardGradientAngle ?? 135}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, cardGradientAngle: Number(e.target.value) },
                }))
              }
              className="mt-2 w-full accent-blue-500"
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>{`Borda (${st.borderWidth ?? 0}px)`}</Label>
            <input
              type="range"
              min={0}
              max={8}
              step={1}
              value={st.borderWidth ?? 0}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, borderWidth: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>
          <div>
            <Label>{`Arredondar (${st.borderRadius ?? 0})`}</Label>
            <input
              type="range"
              min={0}
              max={120}
              step={2}
              value={st.borderRadius ?? 0}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, borderRadius: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>
        </div>
        <div className="space-y-2">
          <div>
            <Label>Cor da borda</Label>
            <CanvaColorGrid
              value={st.borderColor && st.borderColor.startsWith('#') ? st.borderColor : '#60a5fa'}
              onChange={(hex) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, borderColor: hex, borderWidth: Math.max(2, p.style.borderWidth ?? 2) },
                }))
              }
              documentColors={[art.accentColor]}
              allowTransparent
              clearLabel="Sem borda"
              onClear={() =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, borderWidth: 0 },
                }))
              }
            />
          </div>
          <div>
            <Label>{`Vidro / Blur (${st.backdropBlurPx ?? 0}px)`}</Label>
            <input
              type="range"
              min={0}
              max={24}
              step={2}
              value={st.backdropBlurPx ?? 0}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, backdropBlurPx: Number(e.target.value) },
                }))
              }
              className="mt-2 w-full accent-blue-500"
            />
          </div>
        </div>
      </Section>

      {/* Precision Nudge & Alignment Pad */}
      <Section title="Ajuste Fino (Posição & Rotação)" defaultOpen={false}>
        <StudioPrecisionNudgePad
          layer={ly}
          variant="desktop"
          onNudge={(dx, dy) =>
            onUpdateLayer(ly.id, (p) => ({
              ...p,
              x: Math.round((p.x + dx) * 10) / 10,
              y: Math.round((p.y + dy) * 10) / 10,
            }))
          }
          onScaleDelta={(deltaPct) =>
            onUpdateLayer(ly.id, (p) => {
              const factor = Math.max(0.5, 1 + deltaPct / 100);
              const nextW = Math.max(4, Math.min(220, Math.round(p.width * factor * 10) / 10));
              const nextH = Math.max(4, Math.min(220, Math.round(p.height * factor * 10) / 10));
              const cx = p.x + p.width / 2;
              const cy = p.y + p.height / 2;
              return {
                ...p,
                x: Math.round((cx - nextW / 2) * 10) / 10,
                y: Math.round((cy - nextH / 2) * 10) / 10,
                width: nextW,
                height: nextH,
                style:
                  typeof p.style.fontSizeCqw === 'number'
                    ? {
                        ...p.style,
                        fontSizeCqw: Math.max(
                          1.2,
                          Math.min(28, Math.round(p.style.fontSizeCqw * factor * 10) / 10)
                        ),
                      }
                    : p.style,
              };
            })
          }
          onRotateDelta={(deltaDeg) =>
            onUpdateLayer(ly.id, (p) => ({
              ...p,
              rotation: Math.round(((p.rotation || 0) + deltaDeg) * 10) / 10,
            }))
          }
          onResetRotation={() =>
            onUpdateLayer(ly.id, (p) => ({ ...p, rotation: 0 }))
          }
          onCenterH={() =>
            onUpdateLayer(ly.id, (p) => ({
              ...p,
              x: Math.round(((100 - p.width) / 2) * 10) / 10,
            }))
          }
          onCenterV={() =>
            onUpdateLayer(ly.id, (p) => ({
              ...p,
              y: Math.round(((100 - p.height) / 2) * 10) / 10,
            }))
          }
          onCenterBoth={() =>
            onUpdateLayer(ly.id, (p) => ({
              ...p,
              x: Math.round(((100 - p.width) / 2) * 10) / 10,
              y: Math.round(((100 - p.height) / 2) * 10) / 10,
            }))
          }
        />
      </Section>

      {/* Blend Mode & Filters */}
      <Section title="Filtros & Mesclagem" defaultOpen={false}>
        <div>
          <Label>Modo de mesclagem</Label>
          <select
            value={st.blendMode ?? 'normal'}
            onChange={(e) =>
              onUpdateLayer(ly.id, (p) => ({
                ...p,
                style: { ...p.style, blendMode: e.target.value as StudioBlendMode },
              }))
            }
            className={selectCls}
          >
            {(Object.keys(STUDIO_BLEND_MODE_LABELS) as StudioBlendMode[]).map((bm) => (
              <option key={bm} value={bm}>
                {STUDIO_BLEND_MODE_LABELS[bm]}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>{`Brilho (${Math.round((st.filterBrightness ?? 1) * 100)}%)`}</Label>
            <input
              type="range"
              min={0.4}
              max={1.8}
              step={0.05}
              value={st.filterBrightness ?? 1}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, filterBrightness: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>
          <div>
            <Label>{`Contraste (${Math.round((st.filterContrast ?? 1) * 100)}%)`}</Label>
            <input
              type="range"
              min={0.4}
              max={1.8}
              step={0.05}
              value={st.filterContrast ?? 1}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, filterContrast: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>
          <div>
            <Label>{`Saturação (${Math.round((st.filterSaturate ?? 1) * 100)}%)`}</Label>
            <input
              type="range"
              min={0}
              max={2.2}
              step={0.05}
              value={st.filterSaturate ?? 1}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, filterSaturate: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>
          <div>
            <Label>{`Matiz (${st.filterHue ?? 0}°)`}</Label>
            <input
              type="range"
              min={-180}
              max={180}
              step={5}
              value={st.filterHue ?? 0}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, filterHue: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1">
            <Label>{`Desfoque camada (${st.filterBlur ?? 0}px)`}</Label>
            <input
              type="range"
              min={0}
              max={14}
              step={1}
              value={st.filterBlur ?? 0}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, filterBlur: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateLayer(ly.id, (p) => ({
                ...p,
                style: {
                  ...p.style,
                  blendMode: 'normal',
                  filterBrightness: 1,
                  filterContrast: 1,
                  filterSaturate: 1,
                  filterHue: 0,
                  filterBlur: 0,
                },
              }))
            }
            className="mt-4 flex items-center gap-1 rounded border border-studio-border px-2 py-1 text-[10px] text-studio-muted hover:text-studio-text"
            title="Zerar filtros"
          >
            <RotateCcw className="h-3 w-3" />
            Zerar
          </button>
        </div>
      </Section>

      {/* Animations (28 entrances + 4 easings + 24 loops) */}
      <Section title="Animações (28 entradas · 24 loops)" defaultOpen>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>Entrada</Label>
            <select
              value={ly.anim.entrance}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  anim: { ...p.anim, entrance: e.target.value as StudioEntranceAnim },
                }))
              }
              className={selectCls}
            >
              {(Object.keys(STUDIO_ENTRANCE_LABELS) as StudioEntranceAnim[]).map((k) => (
                <option key={k} value={k}>
                  {STUDIO_ENTRANCE_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Loop contínuo</Label>
            <select
              value={ly.anim.loop}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  anim: { ...p.anim, loop: e.target.value as StudioLoopAnim },
                }))
              }
              className={selectCls}
            >
              {(Object.keys(STUDIO_LOOP_LABELS) as StudioLoopAnim[]).map((k) => (
                <option key={k} value={k}>
                  {STUDIO_LOOP_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>Curva de entrada</Label>
            <select
              value={ly.anim.entranceEasing ?? 'smooth'}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  anim: { ...p.anim, entranceEasing: e.target.value as StudioAnimEasing },
                }))
              }
              className={selectCls}
            >
              {(Object.keys(STUDIO_EASING_LABELS) as StudioAnimEasing[]).map((ez) => (
                <option key={ez} value={ez}>
                  {STUDIO_EASING_LABELS[ez]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>{`Duração (${ly.anim.entranceDurationMs}ms)`}</Label>
            <input
              type="range"
              min={200}
              max={2000}
              step={50}
              value={ly.anim.entranceDurationMs}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  anim: { ...p.anim, entranceDurationMs: Number(e.target.value) },
                }))
              }
              className="mt-2 w-full accent-blue-500"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>{`Atraso (${ly.anim.entranceDelayMs}ms)`}</Label>
            <input
              type="range"
              min={0}
              max={2000}
              step={50}
              value={ly.anim.entranceDelayMs}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  anim: { ...p.anim, entranceDelayMs: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>
          <div>
            <Label>{`Ciclo loop (${ly.anim.loopDurationSec.toFixed(1)}s)`}</Label>
            <input
              type="range"
              min={1.5}
              max={12}
              step={0.5}
              value={ly.anim.loopDurationSec}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  anim: { ...p.anim, loopDurationSec: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>
        </div>
      </Section>
    </div>
  );
}
