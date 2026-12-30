import { useRef } from 'react';
import {
  ImagePlus,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import {
  detectSpeakerSlots,
  harmonizeSpeakerLayerWithArt,
  resetSpeakerLayerEffects,
} from '../../lib/studioFlyerQuickEdit';
import type {
  StudioArt,
  StudioCutoutMode,
  StudioLayer,
} from '../../types/studio';

interface StudioSpeakerSwapPanelProps {
  art: StudioArt;
  selectedLayerId: string | null;
  onSelectLayer: (layerId: string) => void;
  onUpdateLayer: (
    layerId: string,
    updater: (prev: StudioLayer) => StudioLayer,
    commitHistory?: boolean
  ) => void;
  onUploadSpeakerPhoto: (layerId: string, file: File) => Promise<void>;
  availableImages?: Array<{ id: string; name: string; kind: 'image' | 'video' }>;
  variant?: 'desktop' | 'mobile';
}

const CUTOUT_MODES: Array<{ id: StudioCutoutMode; label: string }> = [
  { id: 'auto-edge', label: 'Automático' },
  { id: 'dark-stage', label: 'Fundo Escuro' },
  { id: 'light-studio', label: 'Fundo Claro' },
  { id: 'chroma', label: 'Por Cor' },
];

function SpeakerThumb({
  mediaId,
  label,
}: {
  mediaId?: string | null;
  label: string;
}) {
  const media = useCustomMediaUrl(mediaId ?? null);
  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-studio-border bg-studio-bg">
      {media.url ? (
        <img
          src={media.url}
          alt={label}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <UserRound className="h-5 w-5 text-studio-muted" />
      )}
    </div>
  );
}

export function StudioSpeakerSwapPanel({
  art,
  selectedLayerId,
  onSelectLayer,
  onUpdateLayer,
  onUploadSpeakerPhoto,
  availableImages = [],
  variant = 'desktop',
}: StudioSpeakerSwapPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isMobile = variant === 'mobile';
  const speakers = detectSpeakerSlots(art);

  // Use selected image layer if it's an image (non-PSD-text), otherwise first detected speaker slot
  const selectedLayer = art.layers.find((l) => l.id === selectedLayerId) ?? null;
  const activeLayer: StudioLayer | null =
    selectedLayer && selectedLayer.kind === 'image' && !selectedLayer.psdTextData
      ? selectedLayer
      : speakers[0]?.layer ?? null;

  const activeMedia = useCustomMediaUrl(activeLayer?.mediaId ?? null);
  const imageOptions = availableImages.filter((m) => m.kind === 'image').slice(0, 12);

  if (!activeLayer) {
    return (
      <div className="rounded-xl border border-studio-border bg-studio-surface p-4 text-center">
        <UserRound className="mx-auto h-7 w-7 text-studio-muted" />
        <p className="mt-2 text-xs font-semibold text-studio-text">
          Nenhuma foto de preletor nesta arte
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-studio-muted">
          Adicione uma imagem ao palco ou selecione uma camada de foto para remover o fundo e aplicar degradê na base.
        </p>
      </div>
    );
  }

  const mask = activeLayer.style.clipMask || activeLayer.imageMask || 'none';
  const fadeBottomActive = mask === 'fade-bottom';
  const fadeStart = Math.round(activeLayer.imageFadeStart ?? 38);
  const fadeSoftness = Math.round(activeLayer.imageFadeSoftness ?? 52);
  const scale = Number((activeLayer.imageScale ?? 1).toFixed(2));
  const posX = Math.round(activeLayer.imagePosX ?? 50);
  const posY = Math.round(activeLayer.imagePosY ?? 50);
  const rimSize = Math.round(activeLayer.imageRimSize ?? 0);

  const btnMin = isMobile ? 'min-h-[44px]' : 'min-h-[34px]';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    await onUploadSpeakerPhoto(activeLayer.id, file);
  };

  return (
    <div className="space-y-3.5">
      {/* Multi-speaker switcher when flyer has 2+ portrait slots */}
      {speakers.length > 1 && (
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-studio-muted">
            <span className="font-medium text-studio-text">Retratos na arte</span>
            <span className="font-mono tabular-nums">{speakers.length} slots</span>
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {speakers.map((slot, idx) => {
              const active = slot.layerId === activeLayer.id;
              return (
                <button
                  key={slot.layerId}
                  type="button"
                  onClick={() => onSelectLayer(slot.layerId)}
                  className={`flex shrink-0 items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-colors ${btnMin} ${
                    active
                      ? 'border-blue-500 bg-blue-600/15 text-studio-text'
                      : 'border-studio-border bg-studio-bg text-studio-muted hover:border-blue-500/60 hover:text-studio-text'
                  }`}
                >
                  <span className="font-mono text-[10px] tabular-nums opacity-70">
                    {idx + 1}
                  </span>
                  <span className="max-w-[116px] truncate text-xs font-medium">
                    {slot.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Active portrait header & swap CTA */}
      <div className="flex items-center gap-3 rounded-xl border border-studio-border bg-studio-bg p-3">
        <SpeakerThumb mediaId={activeLayer.mediaId} label={activeLayer.name} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold text-studio-text">
            {activeLayer.name || 'Foto do Preletor'}
          </div>
          <div className="mt-0.5 text-[11px] text-studio-muted">
            {activeMedia.url ? 'Posição e profundidade preservadas' : 'Pronto para receber foto'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={`flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-500 active:scale-[0.98] whitespace-nowrap ${btnMin}`}
        >
          <ImagePlus className="h-4 w-4" />
          Trocar foto
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {/* Quick library strip when user already uploaded images */}
      {imageOptions.length > 0 && (
        <div>
          <div className="mb-1 text-[11px] font-medium text-studio-muted">
            Ou escolher da biblioteca local
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {imageOptions.map((img) => {
              const isCurrent = activeLayer.mediaId === img.id;
              return (
                <button
                  key={img.id}
                  type="button"
                  onClick={() =>
                    onUpdateLayer(
                      activeLayer.id,
                      (prev) => ({
                        ...prev,
                        mediaId: img.id,
                        mediaKind: 'image',
                        imageOriginalMediaId: undefined,
                        imageCutoutApplied: false,
                        imageMask:
                          !prev.imageMask || prev.imageMask === 'none'
                            ? 'fade-bottom'
                            : prev.imageMask,
                        imageFadeStart: prev.imageFadeStart ?? 44,
                        imageFadeSoftness: prev.imageFadeSoftness ?? 46,
                      }),
                      true
                    )
                  }
                  className={`shrink-0 rounded-lg border px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    isMobile ? 'min-h-[40px]' : 'h-7'
                  } ${
                    isCurrent
                      ? 'border-blue-500 bg-blue-600/15 text-blue-400'
                      : 'border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                  }`}
                >
                  <span className="max-w-[110px] truncate block">{img.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 2: Offline Cutout */}
      <div className="space-y-2.5 border-t border-studio-border pt-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scissors className="h-3.5 w-3.5 text-blue-500" />
            <span className="text-xs font-semibold text-studio-text">
              Remover fundo offline
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(activeLayer.imageAutoCutout)}
            onClick={() =>
              onUpdateLayer(
                activeLayer.id,
                (prev) => {
                  const next = !prev.imageAutoCutout;
                  return {
                    ...prev,
                    imageAutoCutout: next,
                    imageCutoutMode: prev.imageCutoutMode ?? 'auto-edge',
                    imageCutoutTolerance: prev.imageCutoutTolerance ?? 28,
                    imageCutoutSoftness: prev.imageCutoutSoftness ?? 2,
                    imageMask:
                      next && (!prev.imageMask || prev.imageMask === 'none')
                        ? 'fade-bottom'
                        : prev.imageMask,
                  };
                },
                true
              )
            }
            className={`rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              isMobile ? 'min-h-[40px]' : 'h-7'
            } ${
              activeLayer.imageAutoCutout
                ? 'bg-blue-600 text-white'
                : 'border border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
            }`}
          >
            {activeLayer.imageAutoCutout ? 'Ativo' : 'Remover fundo'}
          </button>
        </div>

        {activeLayer.imageAutoCutout && (
          <div className="space-y-2.5 pt-1">
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {CUTOUT_MODES.map((m) => {
                const active = (activeLayer.imageCutoutMode ?? 'auto-edge') === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      onUpdateLayer(
                        activeLayer.id,
                        (prev) => ({ ...prev, imageCutoutMode: m.id }),
                        true
                      )
                    }
                    className={`rounded-lg border px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      isMobile ? 'min-h-[40px]' : 'h-8'
                    } ${
                      active
                        ? 'border-blue-500 bg-blue-600/15 text-blue-400'
                        : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {activeLayer.imageCutoutMode === 'chroma' && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-studio-muted">Cor do fundo</span>
                <div className="flex items-center gap-1.5">
                  {['#FFFFFF', '#000000', '#00B140', '#1D4ED8'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Cor ${hex}`}
                      onClick={() =>
                        onUpdateLayer(
                          activeLayer.id,
                          (prev) => ({ ...prev, imageCutoutColor: hex }),
                          true
                        )
                      }
                      className={`h-7 w-7 rounded-md border ${
                        (activeLayer.imageCutoutColor ?? '#FFFFFF').toUpperCase() === hex
                          ? 'border-blue-500 ring-2 ring-blue-500/40'
                          : 'border-studio-border'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={activeLayer.imageCutoutColor ?? '#FFFFFF'}
                    onChange={(e) =>
                      onUpdateLayer(
                        activeLayer.id,
                        (prev) => ({ ...prev, imageCutoutColor: e.target.value }),
                        true
                      )
                    }
                    className="h-7 w-9 cursor-pointer rounded border border-studio-border bg-transparent p-0.5"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="text-studio-muted">Tolerância</span>
                  <span className="font-mono tabular-nums text-studio-text">
                    {activeLayer.imageCutoutTolerance ?? 28}
                  </span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={82}
                  step={1}
                  value={activeLayer.imageCutoutTolerance ?? 28}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      (prev) => ({
                        ...prev,
                        imageCutoutTolerance: Number(e.target.value),
                      }),
                      true
                    )
                  }
                  className="w-full accent-blue-500"
                />
              </label>

              <label className="block">
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="text-studio-muted">Suavidade borda</span>
                  <span className="font-mono tabular-nums text-studio-text">
                    {activeLayer.imageCutoutSoftness ?? 2}px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={6}
                  step={1}
                  value={activeLayer.imageCutoutSoftness ?? 2}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      (prev) => ({
                        ...prev,
                        imageCutoutSoftness: Number(e.target.value),
                      }),
                      true
                    )
                  }
                  className="w-full accent-blue-500"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Step 3: Adjustable Bottom Fade */}
      <div className="space-y-2.5 border-t border-studio-border pt-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-blue-500" />
            <span className="text-xs font-semibold text-studio-text">
              Degradê na base (Fusão)
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={fadeBottomActive}
            onClick={() =>
              onUpdateLayer(
                activeLayer.id,
                (prev) => ({
                  ...prev,
                  imageMask: fadeBottomActive ? 'none' : 'fade-bottom',
                  imageFadeStart: prev.imageFadeStart ?? 42,
                  imageFadeSoftness: prev.imageFadeSoftness ?? 48,
                  style: { ...prev.style, clipMask: undefined },
                }),
                true
              )
            }
            className={`rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              isMobile ? 'min-h-[40px]' : 'h-7'
            } ${
              fadeBottomActive
                ? 'bg-blue-600 text-white'
                : 'border border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
            }`}
          >
            {fadeBottomActive ? 'Ativo' : 'Aplicar degradê'}
          </button>
        </div>

        {fadeBottomActive && (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="block">
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="text-studio-muted">Altura do corte</span>
                <span className="font-mono tabular-nums text-studio-text">{fadeStart}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={85}
                step={1}
                value={fadeStart}
                onChange={(e) =>
                  onUpdateLayer(
                    activeLayer.id,
                    (prev) => ({ ...prev, imageFadeStart: Number(e.target.value) }),
                    true
                  )
                }
                className="w-full accent-blue-500"
              />
            </label>

            <label className="block">
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="text-studio-muted">Suavidade</span>
                <span className="font-mono tabular-nums text-studio-text">{fadeSoftness}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={75}
                step={1}
                value={fadeSoftness}
                onChange={(e) =>
                  onUpdateLayer(
                    activeLayer.id,
                    (prev) => ({ ...prev, imageFadeSoftness: Number(e.target.value) }),
                    true
                  )
                }
                className="w-full accent-blue-500"
              />
            </label>
          </div>
        )}
      </div>

      {/* Step 4: Framing & Harmonization */}
      <div className="space-y-2.5 border-t border-studio-border pt-3">
        <div className="text-xs font-semibold text-studio-text">
          Enquadramento e harmonização
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          <label className="block">
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="text-studio-muted">Zoom</span>
              <span className="font-mono tabular-nums text-studio-text">
                {Math.round(scale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={2.4}
              step={0.05}
              value={scale}
              onChange={(e) =>
                onUpdateLayer(
                  activeLayer.id,
                  (prev) => ({ ...prev, imageScale: Number(e.target.value) }),
                  true
                )
              }
              className="w-full accent-blue-500"
            />
          </label>
          <label className="block">
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="text-studio-muted">Foco X</span>
              <span className="font-mono tabular-nums text-studio-text">{posX}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={posX}
              onChange={(e) =>
                onUpdateLayer(
                  activeLayer.id,
                  (prev) => ({ ...prev, imagePosX: Number(e.target.value) }),
                  true
                )
              }
              className="w-full accent-blue-500"
            />
          </label>
          <label className="block">
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="text-studio-muted">Foco Y</span>
              <span className="font-mono tabular-nums text-studio-text">{posY}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={posY}
              onChange={(e) =>
                onUpdateLayer(
                  activeLayer.id,
                  (prev) => ({ ...prev, imagePosY: Number(e.target.value) }),
                  true
                )
              }
              className="w-full accent-blue-500"
            />
          </label>
        </div>

        {/* Rim light quick control */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[11px] text-studio-muted">
            Luz de contorno ({rimSize}px)
          </span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={activeLayer.imageRimColor ?? art.accentColor ?? '#fbbf24'}
              onChange={(e) =>
                onUpdateLayer(
                  activeLayer.id,
                  (prev) => ({
                    ...prev,
                    imageRimColor: e.target.value,
                    imageRimSize: prev.imageRimSize ? prev.imageRimSize : 14,
                  }),
                  true
                )
              }
              className="h-7 w-8 cursor-pointer rounded border border-studio-border bg-transparent p-0.5"
            />
            <input
              type="range"
              min={0}
              max={36}
              step={1}
              value={rimSize}
              onChange={(e) =>
                onUpdateLayer(
                  activeLayer.id,
                  (prev) => ({ ...prev, imageRimSize: Number(e.target.value) }),
                  true
                )
              }
              className="w-24 accent-blue-500"
            />
          </div>
        </div>

        {/* 1-Tap Harmonize & Reset */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() =>
              onUpdateLayer(
                activeLayer.id,
                (prev) => harmonizeSpeakerLayerWithArt(prev, art),
                true
              )
            }
            className={`flex items-center justify-center gap-1.5 rounded-lg bg-blue-600/15 border border-blue-500/40 px-3 text-xs font-semibold text-blue-400 transition-colors hover:bg-blue-600/25 active:scale-[0.98] whitespace-nowrap ${btnMin}`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Harmonizar foto
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateLayer(
                activeLayer.id,
                (prev) => resetSpeakerLayerEffects(prev),
                true
              )
            }
            className={`flex items-center justify-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-muted transition-colors hover:text-studio-text active:scale-[0.98] whitespace-nowrap ${btnMin}`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restaurar
          </button>
        </div>
      </div>
    </div>
  );
}
