import { memo, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Instagram,
  Layers,
  LayoutGrid,
  ListPlus,
  Loader2,
  Minus,
  Pause,
  Play,
  Plus,
  Presentation,
  QrCode,
  Repeat,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Tv,
  Type,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  STUDIO_ASSET_CATEGORY_LABELS,
  STUDIO_BACKGROUND_ASSETS,
  studioAssetToPresentationItem,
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
import { EFFECT_SHORT_NAME, ThemePresetArtwork } from './BackgroundVisualPreview';
import { StudioArtCanvas } from '../studio/StudioArtCanvas';
import type { StudioArt, StudioLiveLoopState, StudioPlaylist } from '../../types/studio';
import {
  INSTAGRAM_QR_THEMES,
  PIX_QR_THEMES,
  getInstagramQrTheme,
  getPixQrTheme,
  type QrScreenThemeOption,
} from '../../data/qrThemes';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import { useFavorites } from '../../hooks/useFavorites';
import {
  buildInstagramUrl,
  formatInstagramDisplay,
  normalizeInstagramHandle,
} from '../../lib/instagramLink';
import {
  importImageSermonDeck,
  importPdfSermonDeck,
  type ImportProgress,
} from '../../lib/pdfDeckImporter';
import { buildPixBrCode } from '../../lib/pixBrCode';
import type {
  InstagramConfig,
  InstagramTextScales,
  InstagramThemeId,
  LiveOutputState,
  MediaFitMode,
  PixOfferConfig,
  PixTextScales,
  PixThemeId,
  PresentationMediaItem,
  SermonDeck,
} from '../../types/worship';

interface MediaPixWorkspaceProps {
  mediaItems: PresentationMediaItem[];
  sermonDecks: SermonDeck[];
  selectedDeckId: string | null;
  pixConfig: PixOfferConfig;
  instagramConfig: InstagramConfig;
  liveState: LiveOutputState;
  onSelectDeck: (deckId: string) => void;
  onSermonDeckImported: (deck: SermonDeck) => void;
  onUpdateSermonDeckFit: (deckId: string, fit: MediaFitMode) => void;
  onReorderSermonSlides?: (deckId: string, fromIndex: number, toIndex: number) => void;
  onDeleteSermonDeck: (deckId: string) => Promise<void>;
  onProjectSermonSlide: (deck: SermonDeck, slideIndex: number) => void;
  onAddSermonDeckToService: (deck: SermonDeck) => void;
  onUploadPresentationMedia: (files: FileList | File[]) => Promise<void>;
  onUpdatePresentationMedia: (
    id: string,
    patch: Partial<{ fit: MediaFitMode; includeInCarousel: boolean }>
  ) => void;
  onDeletePresentationMedia: (id: string) => Promise<void>;
  onProjectMedia: (item: PresentationMediaItem) => void;
  onUseMediaAsBackground: (item: PresentationMediaItem) => void;
  onSelectThemeBg?: (themeId: string) => void;
  onAddMediaToService: (item: PresentationMediaItem) => void;
  onUpdateLiveVideoControl: (
    patch: Partial<{ playing: boolean; muted: boolean; loop: boolean; restart: boolean }>
  ) => void;
  onUpdatePixConfig: (patch: Partial<PixOfferConfig>) => void;
  onProjectPix: () => void;
  onAddPixToService: () => void;
  onUpdateInstagramConfig: (patch: Partial<InstagramConfig>) => void;
  onProjectInstagram: () => void;
  studioModuleEnabled?: boolean;
  publishedStudioArts169?: StudioArt[];
  publishedStudioLoops169?: StudioPlaylist[];
  studioLoopState?: StudioLiveLoopState;
  canOpenStudio?: boolean;
  onProjectStudioArt?: (art: StudioArt) => void;
  onAddStudioArtToService?: (art: StudioArt) => void;
  onStartStudioLoop?: (playlist: StudioPlaylist) => void;
  onAddStudioLoopToService?: (playlist: StudioPlaylist) => void;
  onToggleStudioLoopPause?: () => void;
  onStepStudioLoop?: (delta: -1 | 1) => void;
  onEditInStudio?: (artId?: string) => void;
}

const SermonSlideThumb = memo(function SermonSlideThumb({
  mediaId,
  index,
  total,
  label,
  deckName,
  fit,
  isLive,
  onClick,
  onMoveLeft,
  onMoveRight,
  onOpenDeck,
  onDeleteSingleDeck,
}: {
  mediaId: string;
  index: number;
  total: number;
  label: string;
  deckName?: string;
  fit: MediaFitMode;
  isLive: boolean;
  onClick: () => void;
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
  onOpenDeck?: () => void;
  onDeleteSingleDeck?: () => void;
}) {
  const { url } = useCustomMediaUrl(mediaId);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className={`group relative cursor-pointer overflow-hidden rounded-lg border text-left transition-all ${
        isLive
          ? 'border-blue-500 ring-1 ring-blue-500/45 bg-blue-600/15'
          : 'border-studio-border bg-studio-panel hover:border-studio-muted/50'
      }`}
    >
      <div className="relative aspect-video w-full overflow-hidden bg-black">
        {url ? (
          <img
            src={url}
            alt={label}
            className={`h-full w-full ${fit === 'cover' ? 'object-cover' : 'object-contain'}`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-studio-subtle">
            <Presentation className="h-5 w-5" />
          </div>
        )}
        {((onMoveLeft || onMoveRight) && total > 1) || onOpenDeck || onDeleteSingleDeck ? (
          <div className="absolute right-1.5 top-1.5 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
            {index > 0 && onMoveLeft && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveLeft();
                }}
                title="Mover slide para a esquerda"
                className="flex h-6 w-6 items-center justify-center rounded bg-black/75 text-white/90 hover:bg-blue-600 hover:text-white"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
            )}
            {index < total - 1 && onMoveRight && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveRight();
                }}
                title="Mover slide para a direita"
                className="flex h-6 w-6 items-center justify-center rounded bg-black/75 text-white/90 hover:bg-blue-600 hover:text-white"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
            {onOpenDeck && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenDeck();
                }}
                title="Gerenciar apresentação"
                className="flex h-6 w-6 items-center justify-center rounded bg-black/75 text-white/90 hover:bg-blue-600 hover:text-white"
              >
                <Layers className="h-3.5 w-3.5" />
              </button>
            )}
            {onDeleteSingleDeck && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteSingleDeck();
                }}
                title="Excluir imagem"
                className="flex h-6 w-6 items-center justify-center rounded bg-black/75 text-white/90 hover:bg-rose-600 hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ) : null}
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-2.5 pb-1.5 pt-6 text-[11px]">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="shrink-0 font-mono font-semibold text-white tabular-nums">
              {String(index + 1).padStart(2, '0')}
            </span>
            {deckName && (
              <span className="truncate text-[10px] text-white/80">{deckName}</span>
            )}
          </div>
          {isLive && (
            <span className="shrink-0 font-bold uppercase tracking-wider text-blue-300">No Ar</span>
          )}
        </div>
      </div>
    </div>
  );
});

const SermonDeckThumbCard = memo(function SermonDeckThumbCard({
  deck,
  selected,
  isLive,
  isFavorite,
  onSelect,
  onProjectFirst,
  onToggleFavorite,
  onDelete,
}: {
  deck: SermonDeck;
  selected: boolean;
  isLive: boolean;
  isFavorite: boolean;
  onSelect: () => void;
  onProjectFirst: () => void;
  onToggleFavorite: () => void;
  onDelete: () => void;
}) {
  const { url } = useCustomMediaUrl(deck.slides[0]?.mediaId ?? null);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onDoubleClick={onProjectFirst}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`group relative cursor-pointer overflow-hidden rounded-lg border text-left transition-all ${
        selected
          ? 'border-blue-500 ring-2 ring-blue-500/40 bg-blue-600/10'
          : isLive
            ? 'border-blue-400 bg-blue-600/10'
            : 'border-studio-border bg-studio-panel hover:border-studio-muted/60'
      }`}
    >
      <div className="relative aspect-video w-full overflow-hidden bg-black">
        {url ? (
          <img
            src={url}
            alt={deck.name}
            className={`h-full w-full ${deck.fit === 'cover' ? 'object-cover' : 'object-contain'}`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-studio-subtle">
            <Presentation className="h-5 w-5" />
          </div>
        )}
        <div className="absolute right-1.5 top-1.5 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite();
            }}
            title={isFavorite ? 'Remover dos favoritos' : 'Favoritar apresentação'}
            className={`flex h-6 w-6 items-center justify-center rounded bg-black/75 transition-colors hover:bg-black ${
              isFavorite ? 'text-amber-400' : 'text-white/90'
            }`}
          >
            <Star className={`h-3 w-3 ${isFavorite ? 'fill-amber-400' : ''}`} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title="Excluir apresentação"
            className="flex h-6 w-6 items-center justify-center rounded bg-black/75 text-white/90 hover:bg-rose-600 hover:text-white"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/90 via-black/45 to-transparent px-2 pb-1.5 pt-5 text-[10px]">
          <span className="font-mono font-semibold text-white/95 tabular-nums">
            {deck.slides.length} {deck.slides.length === 1 ? 'slide' : 'slides'}
          </span>
          {isLive && (
            <span className="font-bold uppercase tracking-wider text-blue-300">No Ar</span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1.5 bg-studio-panel px-2.5 py-1.5">
        {isFavorite && <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />}
        <span className="truncate text-[11px] font-medium text-studio-text">{deck.name}</span>
      </div>
    </div>
  );
});

function InlineTextSizeControl({
  label,
  value,
  min = 0.5,
  max = 2.0,
  step = 0.05,
  accent = 'blue',
  onChange,
}: {
  label?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  accent?: 'blue' | 'pink';
  onChange: (next: number) => void;
}) {
  const clamp = (n: number) => Math.round(Math.max(min, Math.min(max, n)) * 100) / 100;
  const pct = Math.round(clamp(value) * 100);
  const accentClass = accent === 'pink' ? 'accent-pink-500' : 'accent-blue-500';
  return (
    <div className="flex items-center gap-1.5">
      {label && (
        <span className="mr-0.5 whitespace-nowrap text-[11px] text-studio-muted">{label}</span>
      )}
      <button
        type="button"
        onClick={() => onChange(clamp(value - step))}
        title="Diminuir tamanho"
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-studio-border bg-studio-bg text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
      >
        <Minus className="h-2.5 w-2.5" />
      </button>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={clamp(value)}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        aria-label={label ? `Tamanho de ${label}` : 'Tamanho do texto'}
        className={`h-1.5 w-20 cursor-pointer ${accentClass}`}
      />
      <button
        type="button"
        onClick={() => onChange(clamp(value + step))}
        title="Aumentar tamanho"
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-studio-border bg-studio-bg text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
      >
        <Plus className="h-2.5 w-2.5" />
      </button>
      <span className="w-9 text-right font-mono text-[10px] font-semibold text-studio-muted tabular-nums">
        {pct}%
      </span>
    </div>
  );
}

const QrScreenLivePreview = memo(function QrScreenLivePreview({
  mode,
  pixConfig,
  instagramConfig,
  qrDataUrl,
}: {
  mode: 'pix' | 'instagram';
  pixConfig?: PixOfferConfig;
  instagramConfig?: InstagramConfig;
  qrDataUrl: string | null;
}) {
  const customBgId =
    mode === 'pix'
      ? (pixConfig?.customBgMediaId ?? null)
      : (instagramConfig?.customBgMediaId ?? null);
  const bg = useCustomMediaUrl(customBgId);
  const hasCustomBg = Boolean(bg.url);
  const clampText = (v?: number) => Math.max(0.5, Math.min(2.2, v ?? 1));
  const clampQr = (v?: number) => Math.max(0.6, Math.min(1.4, v ?? 1));

  if (mode === 'pix' && pixConfig) {
    const qrTheme = getPixQrTheme(pixConfig.themeId);
    const useLightText = hasCustomBg ? true : !qrTheme.isLight;
    const overlayAlpha = Math.max(0.15, Math.min(0.88, pixConfig.bgOverlayOpacity ?? 0.55));
    const ts = pixConfig.textScales ?? {};
    const qrDim = `${(25.5 * clampQr(ts.qrSize)).toFixed(2)}cqw`;
    return (
      <div
        className="relative aspect-video w-full overflow-hidden rounded-xl border border-studio-border bg-[#070B12] shadow-md"
        style={{ containerType: 'inline-size' }}
      >
        {!hasCustomBg && (
          <div className="absolute inset-0" style={{ background: qrTheme.backgroundCss }} />
        )}
        {hasCustomBg &&
          (bg.kind === 'video' ? (
            <video
              src={bg.url ?? undefined}
              autoPlay
              loop
              muted
              playsInline
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <img
              src={bg.url ?? undefined}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
          ))}
        {hasCustomBg && (
          <div
            className="absolute inset-0"
            style={{ backgroundColor: `rgba(5, 8, 14, ${overlayAlpha})` }}
          />
        )}

        <div className="relative z-10 flex h-full w-full items-center justify-between gap-[4.5cqw] px-[7cqw] py-[5cqw]">
          <div className="flex min-w-0 flex-1 flex-col items-start text-left">
            <span
              className="font-display-sans font-extrabold uppercase tracking-[0.24em]"
              style={{
                fontSize: `${(1.55 * clampText(ts.badge)).toFixed(2)}cqw`,
                color: hasCustomBg ? '#6ee7b7' : qrTheme.accentHex,
              }}
            >
              CONTRIBUIÇÃO VIA PIX
            </span>
            <h3
              className="font-editorial-serif font-bold italic drop-shadow-[0_6px_28px_rgba(0,0,0,0.42)]"
              style={{
                fontSize: `${(6.1 * clampText(ts.headline)).toFixed(2)}cqw`,
                lineHeight: 1.05,
                marginTop: '1cqw',
                color: useLightText ? '#FFFFFF' : qrTheme.headlineColor,
              }}
            >
              {pixConfig.headline || 'Dízimos e Ofertas'}
            </h3>
            {pixConfig.subtitle && (
              <p
                className="font-display-sans font-medium"
                style={{
                  fontSize: `${(2.15 * clampText(ts.subtitle)).toFixed(2)}cqw`,
                  lineHeight: 1.35,
                  marginTop: '1.4cqw',
                  maxWidth: '52cqw',
                  color: useLightText ? 'rgba(255,255,255,0.88)' : qrTheme.subtitleColor,
                }}
              >
                {pixConfig.subtitle}
              </p>
            )}
            <div
              className="mt-[2.6cqw] rounded-[1.2cqw] border px-[2.4cqw] py-[1.6cqw] backdrop-blur-md"
              style={{
                maxWidth: '54cqw',
                backgroundColor: hasCustomBg ? 'rgba(0,0,0,0.52)' : qrTheme.cardBgCss,
                borderColor: hasCustomBg ? 'rgba(255,255,255,0.22)' : qrTheme.cardBorderCss,
              }}
            >
              <div
                className="font-display-sans font-bold uppercase tracking-[0.18em]"
                style={{
                  fontSize: `${(1.25 * clampText(ts.keyLabel)).toFixed(2)}cqw`,
                  color: hasCustomBg ? '#6ee7b7' : qrTheme.accentHex,
                }}
              >
                CHAVE PIX
              </div>
              <div
                className="mt-[0.4cqw] break-all font-mono font-bold tabular-nums"
                style={{
                  fontSize: `${(2.85 * clampText(ts.pixKey)).toFixed(2)}cqw`,
                  lineHeight: 1.15,
                  color: useLightText ? '#FFFFFF' : '#0f172a',
                }}
              >
                {pixConfig.pixKey || 'Chave não configurada'}
              </div>
              {pixConfig.merchantName && (
                <div
                  className="mt-[0.5cqw] font-display-sans font-medium"
                  style={{
                    fontSize: `${(1.55 * clampText(ts.merchantName)).toFixed(2)}cqw`,
                    color: useLightText ? 'rgba(255,255,255,0.82)' : 'rgba(30,41,59,0.85)',
                  }}
                >
                  {pixConfig.merchantName}
                </div>
              )}
              {pixConfig.bankInfo && (
                <div
                  className="mt-[0.3cqw] font-display-sans"
                  style={{
                    fontSize: `${(1.35 * clampText(ts.bankInfo)).toFixed(2)}cqw`,
                    color: useLightText ? 'rgba(255,255,255,0.68)' : 'rgba(51,65,85,0.75)',
                  }}
                >
                  {pixConfig.bankInfo}
                </div>
              )}
            </div>
            {pixConfig.verseText && (
              <p
                className="mt-[2.2cqw] font-editorial-serif italic"
                style={{
                  fontSize: `${(1.95 * clampText(ts.verseText)).toFixed(2)}cqw`,
                  lineHeight: 1.35,
                  maxWidth: '52cqw',
                  color: useLightText ? 'rgba(255,255,255,0.82)' : 'rgba(51,65,85,0.85)',
                }}
              >
                {pixConfig.verseText}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-center">
            <div
              className="rounded-[2.4cqw] p-[0.45cqw] shadow-[0_20px_60px_rgba(0,0,0,0.45)]"
              style={{ background: qrTheme.qrFrameCss }}
            >
              <div className="rounded-[2cqw] bg-white p-[1.9cqw]">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Prévia QR Code PIX"
                    className="block"
                    style={{ width: qrDim, height: qrDim }}
                  />
                ) : (
                  <div
                    className="flex items-center justify-center bg-slate-100 text-center font-medium text-slate-600"
                    style={{ width: qrDim, height: qrDim, fontSize: '1.5cqw' }}
                  >
                    Informe uma chave PIX
                  </div>
                )}
              </div>
            </div>
            <span
              className="mt-[1.4cqw] font-display-sans font-bold uppercase tracking-[0.2em]"
              style={{
                fontSize: `${(1.3 * clampText(ts.qrCaption)).toFixed(2)}cqw`,
                color: useLightText ? 'rgba(255,255,255,0.8)' : 'rgba(30,41,59,0.75)',
              }}
            >
              ESCANEIE COM O APP DO BANCO
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'instagram' && instagramConfig) {
    const qrTheme = getInstagramQrTheme(instagramConfig.themeId);
    const useLightText = hasCustomBg ? true : !qrTheme.isLight;
    const overlayAlpha = Math.max(0.15, Math.min(0.88, instagramConfig.bgOverlayOpacity ?? 0.52));
    const ts = instagramConfig.textScales ?? {};
    const qrDim = `${(25.5 * clampQr(ts.qrSize)).toFixed(2)}cqw`;
    const displayHandle = formatInstagramDisplay(instagramConfig.handle);
    return (
      <div
        className="relative aspect-video w-full overflow-hidden rounded-xl border border-studio-border bg-[#0C0714] shadow-md"
        style={{ containerType: 'inline-size' }}
      >
        {!hasCustomBg && (
          <div className="absolute inset-0" style={{ background: qrTheme.backgroundCss }} />
        )}
        {hasCustomBg &&
          (bg.kind === 'video' ? (
            <video
              src={bg.url ?? undefined}
              autoPlay
              loop
              muted
              playsInline
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <img
              src={bg.url ?? undefined}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
          ))}
        {hasCustomBg && (
          <div
            className="absolute inset-0"
            style={{ backgroundColor: `rgba(8, 6, 14, ${overlayAlpha})` }}
          />
        )}

        <div className="relative z-10 flex h-full w-full items-center justify-between gap-[4.5cqw] px-[7cqw] py-[5cqw]">
          <div className="flex min-w-0 flex-1 flex-col items-start text-left">
            <span
              className="font-display-sans font-extrabold uppercase tracking-[0.24em]"
              style={{
                fontSize: `${(1.55 * clampText(ts.badge)).toFixed(2)}cqw`,
                color: hasCustomBg ? '#f9a8d4' : qrTheme.accentHex,
              }}
            >
              INSTAGRAM OFICIAL
            </span>
            <h3
              className="font-editorial-serif font-bold italic drop-shadow-[0_6px_28px_rgba(0,0,0,0.42)]"
              style={{
                fontSize: `${(6.1 * clampText(ts.headline)).toFixed(2)}cqw`,
                lineHeight: 1.05,
                marginTop: '1cqw',
                color: useLightText ? '#FFFFFF' : qrTheme.headlineColor,
              }}
            >
              {instagramConfig.headline || 'Siga a nossa Igreja'}
            </h3>
            {instagramConfig.subtitle && (
              <p
                className="font-display-sans font-medium"
                style={{
                  fontSize: `${(2.15 * clampText(ts.subtitle)).toFixed(2)}cqw`,
                  lineHeight: 1.35,
                  marginTop: '1.4cqw',
                  maxWidth: '52cqw',
                  color: useLightText ? 'rgba(255,255,255,0.88)' : qrTheme.subtitleColor,
                }}
              >
                {instagramConfig.subtitle}
              </p>
            )}
            <div
              className="mt-[2.6cqw] rounded-[1.2cqw] border px-[2.6cqw] py-[1.7cqw] backdrop-blur-md"
              style={{
                maxWidth: '54cqw',
                backgroundColor: hasCustomBg ? 'rgba(0,0,0,0.52)' : qrTheme.cardBgCss,
                borderColor: hasCustomBg ? 'rgba(244,114,182,0.4)' : qrTheme.cardBorderCss,
              }}
            >
              <div
                className="font-display-sans font-bold uppercase tracking-[0.18em]"
                style={{
                  fontSize: `${(1.25 * clampText(ts.profileLabel)).toFixed(2)}cqw`,
                  color: hasCustomBg ? '#f9a8d4' : qrTheme.accentHex,
                }}
              >
                NOSSO PERFIL
              </div>
              <div
                className="mt-[0.4cqw] break-all font-display-sans font-extrabold"
                style={{
                  fontSize: `${(3.6 * clampText(ts.handle)).toFixed(2)}cqw`,
                  lineHeight: 1.1,
                  color: useLightText ? '#FFFFFF' : '#0f172a',
                }}
              >
                {displayHandle || '@suaigreja'}
              </div>
              {instagramConfig.ctaText && (
                <div
                  className="mt-[0.7cqw] font-display-sans"
                  style={{
                    fontSize: `${(1.45 * clampText(ts.ctaText)).toFixed(2)}cqw`,
                    color: useLightText ? 'rgba(255,255,255,0.78)' : 'rgba(51,65,85,0.78)',
                  }}
                >
                  {instagramConfig.ctaText}
                </div>
              )}
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-center">
            <div
              className="rounded-[2.4cqw] p-[0.55cqw] shadow-[0_20px_60px_rgba(0,0,0,0.45)]"
              style={{ background: qrTheme.qrFrameCss }}
            >
              <div className="rounded-[2cqw] bg-white p-[1.9cqw]">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`Prévia QR Code Instagram ${displayHandle}`}
                    className="block"
                    style={{ width: qrDim, height: qrDim }}
                  />
                ) : (
                  <div
                    className="flex items-center justify-center bg-slate-100 text-center font-medium text-slate-600"
                    style={{ width: qrDim, height: qrDim, fontSize: '1.5cqw' }}
                  >
                    Informe o @ da igreja
                  </div>
                )}
              </div>
            </div>
            <span
              className="mt-[1.4cqw] font-display-sans font-bold uppercase tracking-[0.2em]"
              style={{
                fontSize: `${(1.3 * clampText(ts.qrCaption)).toFixed(2)}cqw`,
                color: useLightText ? 'rgba(255,255,255,0.82)' : 'rgba(30,41,59,0.75)',
              }}
            >
              APONTE A CÂMERA DO CELULAR
            </span>
          </div>
        </div>
      </div>
    );
  }

  return null;
});

const MediaThumbnailCard = memo(function MediaThumbnailCard({
  item,
  isLive,
  isBackground,
  isFavorite,
  onToggleFavorite,
  onProject,
  onUseAsBackground,
  onToggleFit,
  onToggleCarousel,
  onAddToService,
  onDelete,
}: {
  item: PresentationMediaItem;
  isLive: boolean;
  isBackground: boolean;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onProject: () => void;
  onUseAsBackground: () => void;
  onToggleFit: () => void;
  onToggleCarousel: () => void;
  onAddToService: () => void;
  onDelete: () => void;
}) {
  const { url } = useCustomMediaUrl(item.id);
  const highlighted = isLive || isBackground;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onProject}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onProject();
        }
      }}
      title={`Clique para projetar: ${item.name}`}
      className={`group cursor-pointer overflow-hidden rounded-lg border bg-studio-panel transition-all ${
        highlighted
          ? 'border-blue-500 ring-1 ring-blue-500/45'
          : 'border-studio-border hover:border-blue-500/60'
      }`}
    >
      <div className="relative aspect-video w-full overflow-hidden bg-black">
        {url ? (
          item.kind === 'video' ? (
            <video
              src={url}
              muted
              playsInline
              preload="metadata"
              className="h-full w-full object-cover"
            />
          ) : (
            <img
              src={url}
              alt={item.name}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
            />
          )
        ) : (
          <div className="flex h-full w-full items-center justify-center text-studio-subtle">
            {item.kind === 'video' ? (
              <Film className="h-6 w-6" />
            ) : (
              <ImageIcon className="h-6 w-6" />
            )}
          </div>
        )}

        {/* Top-left Favorite Star */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          title={isFavorite ? 'Remover dos favoritos' : 'Favoritar'}
          aria-label={isFavorite ? 'Remover dos favoritos' : 'Favoritar'}
          aria-pressed={isFavorite}
          className={`absolute left-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-md backdrop-blur-sm transition-all ${
            isFavorite
              ? 'bg-black/75 text-amber-400 opacity-100'
              : 'bg-black/55 text-white/85 opacity-0 hover:bg-black/80 hover:text-amber-300 group-hover:opacity-100 focus-within:opacity-100 focus:opacity-100'
          }`}
        >
          <Star className={`h-3 w-3 ${isFavorite ? 'fill-amber-400' : ''}`} />
        </button>

        {/* Top-right Active Status Badge */}
        {highlighted && (
          <div className="absolute right-1.5 top-1.5 z-10 flex items-center gap-0.5 rounded bg-blue-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white shadow">
            <Check className="h-2.5 w-2.5" />
            {isLive ? 'No Ar' : 'Fundo'}
          </div>
        )}

        {/* Compact Hover/Focus Action Overlay */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-1 bg-gradient-to-t from-black/90 via-black/65 to-transparent px-1.5 pb-1.5 pt-5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onUseAsBackground}
              title={isBackground ? 'Remover como fundo das letras' : 'Usar como fundo das letras'}
              className={`flex h-6 items-center rounded px-1.5 text-[10px] font-semibold backdrop-blur-sm transition-colors ${
                isBackground
                  ? 'bg-blue-600 text-white'
                  : 'bg-white/20 text-white hover:bg-blue-600'
              }`}
            >
              Fundo
            </button>
            <button
              type="button"
              onClick={onToggleFit}
              title="Alternar Conter / Preencher"
              className="flex h-6 items-center rounded bg-white/15 px-1.5 text-[10px] font-medium text-white backdrop-blur-sm hover:bg-white/30"
            >
              {item.fit === 'cover' ? 'Preench.' : 'Conter'}
            </button>
            {item.kind === 'image' && (
              <button
                type="button"
                onClick={onToggleCarousel}
                title={item.includeInCarousel ? 'Remover do carrossel' : 'Incluir no carrossel'}
                className={`flex h-6 items-center rounded px-1.5 text-[10px] font-medium backdrop-blur-sm transition-colors ${
                  item.includeInCarousel
                    ? 'bg-sky-500/90 text-white'
                    : 'bg-white/15 text-white hover:bg-white/30'
                }`}
              >
                {item.includeInCarousel ? 'Carros.' : '+Car.'}
              </button>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onAddToService}
              title="Adicionar ao roteiro"
              aria-label="Adicionar ao roteiro"
              className="flex h-6 w-6 items-center justify-center rounded bg-white/15 text-white backdrop-blur-sm hover:bg-blue-600"
            >
              <ListPlus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              title="Remover mídia"
              aria-label="Remover mídia"
              className="flex h-6 w-6 items-center justify-center rounded bg-white/15 text-white backdrop-blur-sm hover:bg-rose-600"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Single-Line Compact Caption matching ThemesWorkspace */}
      <div className="flex items-center gap-1.5 bg-studio-panel px-2.5 py-1.5">
        {item.kind === 'video' ? (
          <Film className="h-3 w-3 shrink-0 text-blue-500" />
        ) : (
          <ImageIcon className="h-3 w-3 shrink-0 text-sky-500" />
        )}
        <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-studio-text">
          {item.name}
        </span>
      </div>
    </div>
  );
});

const QrBgMediaThumb = memo(function QrBgMediaThumb({
  item,
  selected,
  onSelect,
}: {
  item: PresentationMediaItem;
  selected: boolean;
  onSelect: () => void;
}) {
  const { url } = useCustomMediaUrl(item.id);
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group relative overflow-hidden rounded-lg border text-left transition-all ${
        selected
          ? 'border-blue-500 ring-2 ring-blue-500/40'
          : 'border-studio-border bg-studio-bg hover:border-studio-muted/60'
      }`}
    >
      <div className="relative aspect-video w-full overflow-hidden bg-black">
        {url ? (
          item.kind === 'video' ? (
            <video
              src={url}
              muted
              playsInline
              preload="metadata"
              className="h-full w-full object-cover"
            />
          ) : (
            <img src={url} alt={item.name} className="h-full w-full object-cover" />
          )
        ) : (
          <div className="flex h-full w-full items-center justify-center text-studio-subtle">
            {item.kind === 'video' ? (
              <Film className="h-4 w-4" />
            ) : (
              <ImageIcon className="h-4 w-4" />
            )}
          </div>
        )}
        {selected && (
          <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white shadow">
            <Check className="h-3 w-3" />
          </span>
        )}
      </div>
      <div className="truncate bg-studio-panel px-2 py-1.5 text-[10px] font-medium text-studio-text">
        {item.name}
      </div>
    </button>
  );
});

function QrBgSourcePicker({
  mediaItems,
  customBgMediaId,
  onSelectBgMedia,
}: {
  mediaItems: PresentationMediaItem[];
  customBgMediaId: string | null;
  onSelectBgMedia: (mediaId: string | null) => void;
}) {
  const [sourceTab, setSourceTab] = useState<'builtin' | 'mine'>(
    customBgMediaId?.startsWith('asset:') || mediaItems.length === 0 ? 'builtin' : 'mine'
  );
  const builtInPhotos = useMemo(
    () => STUDIO_BACKGROUND_ASSETS.filter((a) => a.kind === 'photo'),
    []
  );
  return (
    <div className="space-y-2.5">
      <div className="inline-flex items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-0.5">
        <button
          type="button"
          onClick={() => setSourceTab('mine')}
          className={`h-7 rounded-md px-2.5 text-[11px] font-medium whitespace-nowrap ${
            sourceTab === 'mine'
              ? 'bg-studio-elevated text-studio-text'
              : 'text-studio-muted hover:text-studio-text'
          }`}
        >
          Meus Envios ({mediaItems.length})
        </button>
        <button
          type="button"
          onClick={() => setSourceTab('builtin')}
          className={`h-7 rounded-md px-2.5 text-[11px] font-medium whitespace-nowrap ${
            sourceTab === 'builtin'
              ? 'bg-blue-600 text-white'
              : 'text-studio-muted hover:text-studio-text'
          }`}
        >
          Fotos Prontas ({builtInPhotos.length})
        </button>
      </div>

      {sourceTab === 'mine' ? (
        mediaItems.length === 0 ? (
          <div className="rounded-lg border border-dashed border-studio-border bg-studio-bg px-4 py-5 text-center text-xs text-studio-subtle">
            Nenhuma mídia na biblioteca ainda. Clique em “Enviar Fundo” acima ou use “Fotos Prontas”.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {mediaItems.slice(0, 16).map((item) => (
              <QrBgMediaThumb
                key={item.id}
                item={item}
                selected={customBgMediaId === item.id}
                onSelect={() => onSelectBgMedia(customBgMediaId === item.id ? null : item.id)}
              />
            ))}
          </div>
        )
      ) : (
        <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
          {builtInPhotos.map((asset) => {
            const selected = customBgMediaId === asset.mediaId;
            return (
              <button
                key={asset.id}
                type="button"
                onClick={() => onSelectBgMedia(selected ? null : asset.mediaId)}
                className={`group relative overflow-hidden rounded-lg border text-left transition-all ${
                  selected
                    ? 'border-blue-500 ring-2 ring-blue-500/40'
                    : 'border-studio-border bg-studio-bg hover:border-studio-muted/60'
                }`}
              >
                <div className="relative aspect-video w-full overflow-hidden bg-black">
                  <img
                    src={asset.url}
                    alt={asset.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  {selected && (
                    <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white shadow">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>
                <div className="truncate bg-studio-panel px-2 py-1.5 text-[10px] font-medium text-studio-text">
                  {asset.name}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function QrThemeAndBackgroundSection<TId extends string>({
  themes,
  selectedThemeId,
  customBgMediaId,
  bgOverlayOpacity,
  mediaItems,
  onSelectTheme,
  onSelectBgMedia,
  onChangeOverlayOpacity,
  onUploadBgFiles,
  previewLabel,
}: {
  themes: QrScreenThemeOption<TId>[];
  selectedThemeId: TId;
  customBgMediaId: string | null;
  bgOverlayOpacity: number;
  mediaItems: PresentationMediaItem[];
  onSelectTheme: (themeId: TId) => void;
  onSelectBgMedia: (mediaId: string | null) => void;
  onChangeOverlayOpacity: (opacity: number) => void;
  onUploadBgFiles: (files: FileList | File[]) => Promise<void>;
  previewLabel: string;
}) {
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);
  const [uploadingBg, setUploadingBg] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleUploadBg = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingBg(true);
    try {
      await onUploadBgFiles(files);
    } finally {
      if (mountedRef.current) setUploadingBg(false);
    }
  };

  return (
    <div className="mt-6 space-y-5 border-t border-studio-border pt-5">
      {/* Dedicated Theme Selector Grid */}
      <div>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-studio-text">Temas Exclusivos</h3>
            <p className="text-[11px] text-studio-muted">
              Escolha um visual pronto ou selecione uma imagem de fundo abaixo
            </p>
          </div>
          {customBgMediaId && (
            <button
              type="button"
              onClick={() => onSelectBgMedia(null)}
              className="h-7 rounded-md border border-studio-border bg-studio-bg px-2.5 text-[11px] font-medium text-studio-body hover:text-studio-text"
            >
              Usar tema
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {themes.map((t) => {
            const active = !customBgMediaId && selectedThemeId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  onSelectTheme(t.id);
                  if (customBgMediaId) onSelectBgMedia(null);
                }}
                className={`group overflow-hidden rounded-lg border text-left transition-all ${
                  active
                    ? 'border-blue-500 ring-2 ring-blue-500/40'
                    : 'border-studio-border bg-studio-bg hover:border-studio-muted/60'
                }`}
              >
                <div
                  className="relative flex aspect-video w-full items-center justify-between overflow-hidden px-3 py-2"
                  style={{ background: t.backgroundCss }}
                >
                  <div className="min-w-0">
                    <div
                      className="text-[8px] font-extrabold uppercase tracking-[0.16em]"
                      style={{ color: t.accentHex }}
                    >
                      {previewLabel}
                    </div>
                    <div
                      className="mt-0.5 truncate font-editorial-serif text-sm italic font-bold leading-tight"
                      style={{ color: t.headlineColor }}
                    >
                      {t.name.split(' ')[0]}
                    </div>
                  </div>
                  <div
                    className="shrink-0 rounded-md p-[2px] shadow"
                    style={{ background: t.qrFrameCss }}
                  >
                    <div className="grid h-7 w-7 grid-cols-3 gap-[1px] rounded-[4px] bg-white p-[3px]">
                      <span className="rounded-[1px] bg-slate-900" />
                      <span className="rounded-[1px] bg-transparent" />
                      <span className="rounded-[1px] bg-slate-900" />
                      <span className="rounded-[1px] bg-transparent" />
                      <span className="rounded-[1px] bg-slate-900" />
                      <span className="rounded-[1px] bg-slate-900" />
                      <span className="rounded-[1px] bg-slate-900" />
                      <span className="rounded-[1px] bg-slate-900" />
                      <span className="rounded-[1px] bg-transparent" />
                    </div>
                  </div>
                  {active && (
                    <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white shadow">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>
                <div className="bg-studio-panel px-2.5 py-2">
                  <div className="truncate text-xs font-semibold text-studio-text">{t.name}</div>
                  <div className="truncate text-[10px] text-studio-muted">{t.description}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Background Image / Video Picker */}
      <div>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-studio-text">Imagem ou Vídeo de Fundo</h3>
            <p className="text-[11px] text-studio-muted">
              Opcional: escolha uma mídia da sua biblioteca ou envie uma nova foto/vídeo
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {customBgMediaId && (
              <button
                type="button"
                onClick={() => onSelectBgMedia(null)}
                className="h-8 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-[11px] font-medium text-studio-body hover:text-studio-text"
              >
                Sem imagem
              </button>
            )}
            <button
              type="button"
              disabled={uploadingBg}
              onClick={() => bgInputRef.current?.click()}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-3 text-[11px] font-semibold text-studio-text hover:bg-studio-hover disabled:opacity-60"
            >
              <Upload className="h-3.5 w-3.5" />
              {uploadingBg ? 'Enviando...' : 'Enviar Fundo'}
            </button>
            <input
              ref={bgInputRef}
              type="file"
              accept="image/*,video/mp4,video/webm,video/quicktime"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  void handleUploadBg(e.target.files);
                  e.target.value = '';
                }
              }}
            />
          </div>
        </div>

        <QrBgSourcePicker
          mediaItems={mediaItems}
          customBgMediaId={customBgMediaId}
          onSelectBgMedia={onSelectBgMedia}
        />

        {customBgMediaId && (
          <div className="mt-3 rounded-lg border border-studio-border bg-studio-bg px-3.5 py-2.5">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-studio-body">Escurecimento do fundo (leitura do QR)</span>
              <span className="font-mono text-studio-muted tabular-nums">
                {Math.round(bgOverlayOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.15}
              max={0.88}
              step={0.02}
              value={bgOverlayOpacity}
              onChange={(e) => onChangeOverlayOpacity(Number(e.target.value))}
              className="w-full accent-blue-500"
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function MediaPixWorkspace({
  mediaItems,
  sermonDecks,
  selectedDeckId,
  pixConfig,
  instagramConfig,
  liveState,
  onSelectDeck,
  onSermonDeckImported,
  onUpdateSermonDeckFit,
  onReorderSermonSlides,
  onDeleteSermonDeck,
  onProjectSermonSlide,
  onAddSermonDeckToService,
  onUploadPresentationMedia,
  onUpdatePresentationMedia,
  onDeletePresentationMedia,
  onProjectMedia,
  onUseMediaAsBackground,
  onSelectThemeBg,
  onAddMediaToService,
  onUpdateLiveVideoControl,
  onUpdatePixConfig,
  onProjectPix,
  onAddPixToService,
  onUpdateInstagramConfig,
  onProjectInstagram,
  studioModuleEnabled = true,
  publishedStudioArts169 = [],
  publishedStudioLoops169 = [],
  studioLoopState,
  canOpenStudio = false,
  onProjectStudioArt,
  onAddStudioArtToService,
  onStartStudioLoop,
  onAddStudioLoopToService,
  onToggleStudioLoopPause,
  onStepStudioLoop,
  onEditInStudio,
}: MediaPixWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const sermonImagesInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);
  const hasPixQrRef = useRef(false);
  const hasInstaQrRef = useRef(false);
  const [activeSubTab, setActiveSubTab] = useState<'media' | 'pix' | 'instagram' | 'studio'>('media');

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!studioModuleEnabled && activeSubTab === 'studio') {
      setActiveSubTab('media');
    }
  }, [studioModuleEnabled, activeSubTab]);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [draggingDeck, setDraggingDeck] = useState(false);
  const [mediaSearch, setMediaSearch] = useState('');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'favorites' | 'image' | 'video' | 'carousel'>('all');
  const [mediaLibrarySource, setMediaLibrarySource] = useState<'mine' | 'builtin'>('mine');
  const [builtinTab, setBuiltinTab] = useState<'photos' | 'loops'>('photos');
  const [builtinSearch, setBuiltinSearch] = useState('');
  const [builtinCat, setBuiltinCat] = useState<'all' | StudioAssetCategory>('all');
  const [builtinRatio, setBuiltinRatio] = useState<'all' | StudioAssetRatio>('all');
  const [builtinThemeTopic, setBuiltinThemeTopic] = useState<ThemeTopicFilterKey>('all');
  const [builtinOnlyFavs, setBuiltinOnlyFavs] = useState(false);
  const [builtinVisibleCount, setBuiltinVisibleCount] = useState(24);
  const [builtinLoopVisibleCount, setBuiltinLoopVisibleCount] = useState(24);
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string | null>(null);
  const [instagramQrPreviewUrl, setInstagramQrPreviewUrl] = useState<string | null>(null);
  const [deckImportProgress, setDeckImportProgress] = useState<ImportProgress | null>(null);
  const [deckError, setDeckError] = useState<string | null>(null);
  const [deckViewMode, setDeckViewMode] = useState<'all-thumbs' | 'by-deck'>('all-thumbs');

  const { favorites, toggleMediaItemFavorite, toggleSermonDeckFavorite, toggleThemeFavorite } = useFavorites();
  const favoriteMediaSet = useMemo(() => new Set(favorites.mediaItems), [favorites.mediaItems]);
  const favoriteDeckSet = useMemo(() => new Set(favorites.sermonDecks), [favorites.sermonDecks]);
  const favoriteThemeSet = useMemo(() => new Set(favorites.themes), [favorites.themes]);

  const sortedSermonDecks = useMemo(() => {
    return [...sermonDecks].sort((a, b) => {
      const aFav = favoriteDeckSet.has(a.id) ? 1 : 0;
      const bFav = favoriteDeckSet.has(b.id) ? 1 : 0;
      return bFav - aFav;
    });
  }, [sermonDecks, favoriteDeckSet]);

  const allFlattenedSlides = useMemo(() => {
    const items: Array<{ deck: SermonDeck; slide: SermonDeck['slides'][number]; slideIndex: number }> = [];
    for (const deck of sortedSermonDecks) {
      deck.slides.forEach((slide, slideIndex) => {
        items.push({ deck, slide, slideIndex });
      });
    }
    return items;
  }, [sortedSermonDecks]);

  const setPixTextScale = (key: keyof PixTextScales, value: number) => {
    onUpdatePixConfig({
      textScales: {
        ...(pixConfig.textScales ?? {}),
        [key]: value,
      },
    });
  };

  const setInstagramTextScale = (key: keyof InstagramTextScales, value: number) => {
    onUpdateInstagramConfig({
      textScales: {
        ...(instagramConfig.textScales ?? {}),
        [key]: value,
      },
    });
  };

  const favoriteMediaCount = useMemo(
    () => mediaItems.filter((item) => favoriteMediaSet.has(item.id)).length,
    [mediaItems, favoriteMediaSet]
  );

  const filteredMediaItems = useMemo(() => {
    const q = mediaSearch.trim().toLowerCase();
    const list = mediaItems.filter((item) => {
      if (mediaFilter === 'favorites' && !favoriteMediaSet.has(item.id)) return false;
      if (mediaFilter === 'image' && item.kind !== 'image') return false;
      if (mediaFilter === 'video' && item.kind !== 'video') return false;
      if (mediaFilter === 'carousel' && !(item.kind === 'image' && item.includeInCarousel)) {
        return false;
      }
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      const aFav = favoriteMediaSet.has(a.id) ? 1 : 0;
      const bFav = favoriteMediaSet.has(b.id) ? 1 : 0;
      return bFav - aFav;
    });
  }, [mediaItems, mediaSearch, mediaFilter, favoriteMediaSet]);

  const filteredBuiltInMedia = useMemo(() => {
    const q = builtinSearch
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return STUDIO_BACKGROUND_ASSETS.filter((asset) => {
      if (builtinCat !== 'all' && asset.category !== builtinCat) return false;
      if (builtinRatio !== 'all' && asset.ratio !== builtinRatio) return false;
      if (builtinOnlyFavs && !favoriteMediaSet.has(asset.mediaId)) return false;
      if (q) {
        const hay = `${asset.name} ${asset.tags.join(' ')} ${STUDIO_ASSET_CATEGORY_LABELS[asset.category]} ${asset.ratio}`
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [builtinCat, builtinOnlyFavs, builtinRatio, builtinSearch, favoriteMediaSet]);

  const filteredBuiltInLoops = useMemo(() => {
    return THEME_PRESETS.filter((preset) => {
      if (builtinOnlyFavs && !favoriteThemeSet.has(preset.id)) return false;
      return matchesThemeFilterAndSearch(preset, {
        topic: builtinThemeTopic,
        query: builtinSearch,
      });
    });
  }, [builtinOnlyFavs, builtinSearch, builtinThemeTopic, favoriteThemeSet]);

  const activeDeck =
    sortedSermonDecks.find((d) => d.id === selectedDeckId) ?? sortedSermonDecks[0] ?? null;

  const brCode = useMemo(() => buildPixBrCode(pixConfig), [pixConfig]);

  useEffect(() => {
    if (activeSubTab !== 'pix') return;
    if (!brCode) {
      hasPixQrRef.current = false;
      setQrPreviewUrl(null);
      return;
    }
    let cancelled = false;
    const generate = () => {
      void QRCode.toDataURL(brCode, {
        width: 240,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#090C10', light: '#FFFFFF' },
      })
        .then((url) => {
          if (!cancelled) {
            hasPixQrRef.current = true;
            setQrPreviewUrl(url);
          }
        })
        .catch(() => {
          if (!cancelled) {
            hasPixQrRef.current = false;
            setQrPreviewUrl(null);
          }
        });
    };

    if (!hasPixQrRef.current) {
      generate();
      return () => {
        cancelled = true;
      };
    }

    const timer = window.setTimeout(generate, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [brCode, activeSubTab]);

  const instagramUrl = useMemo(
    () => buildInstagramUrl(instagramConfig.handle),
    [instagramConfig.handle]
  );
  const instagramDisplayHandle = useMemo(
    () => formatInstagramDisplay(instagramConfig.handle),
    [instagramConfig.handle]
  );

  useEffect(() => {
    if (activeSubTab !== 'instagram') return;
    if (!instagramUrl) {
      hasInstaQrRef.current = false;
      setInstagramQrPreviewUrl(null);
      return;
    }
    let cancelled = false;
    const generate = () => {
      void QRCode.toDataURL(instagramUrl, {
        width: 240,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#090C10', light: '#FFFFFF' },
      })
        .then((url) => {
          if (!cancelled) {
            hasInstaQrRef.current = true;
            setInstagramQrPreviewUrl(url);
          }
        })
        .catch(() => {
          if (!cancelled) {
            hasInstaQrRef.current = false;
            setInstagramQrPreviewUrl(null);
          }
        });
    };

    if (!hasInstaQrRef.current) {
      generate();
      return () => {
        cancelled = true;
      };
    }

    const timer = window.setTimeout(generate, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [instagramUrl, activeSubTab]);

  const handleFiles = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      await onUploadPresentationMedia(files);
    } finally {
      if (mountedRef.current) setUploading(false);
    }
  };

  const handleImportPdf = async (file: File) => {
    setDeckError(null);
    setDeckImportProgress({ current: 0, total: 1, label: 'Abrindo PDF...' });
    try {
      const deck = await importPdfSermonDeck(file, (progress) => {
        if (mountedRef.current) setDeckImportProgress(progress);
      });
      onSermonDeckImported(deck);
    } catch (err) {
      if (mountedRef.current) {
        setDeckError(err instanceof Error ? err.message : 'Não foi possível importar este PDF.');
      }
    } finally {
      if (mountedRef.current) setDeckImportProgress(null);
    }
  };

  const handleImportSermonImages = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setDeckError(null);
    setDeckImportProgress({ current: 0, total: list.length, label: 'Preparando imagens...' });
    try {
      const deck = await importImageSermonDeck(list, undefined, (progress) => {
        if (mountedRef.current) setDeckImportProgress(progress);
      });
      onSermonDeckImported(deck);
    } catch (err) {
      if (mountedRef.current) {
        setDeckError(err instanceof Error ? err.message : 'Não foi possível importar as imagens.');
      }
    } finally {
      if (mountedRef.current) setDeckImportProgress(null);
    }
  };

  const activeLiveVideo =
    liveState.content.kind === 'media' &&
    liveState.content.mediaKind === 'video' &&
    !liveState.logoMode &&
    !liveState.countdown.active
      ? liveState.content
      : null;

  const isPixLive =
    liveState.content.kind === 'pix' && !liveState.logoMode && !liveState.countdown.active;
  const isInstagramLive =
    liveState.content.kind === 'instagram' && !liveState.logoMode && !liveState.countdown.active;

  return (
    <div className="h-full min-h-0 flex-1 overflow-y-auto bg-studio-bg p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Clean Sub-tab Switcher: Imagens & Vídeos | PIX | Instagram */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-xl border border-studio-border bg-studio-surface p-1">
            <button
              type="button"
              onClick={() => setActiveSubTab('media')}
              className={`flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeSubTab === 'media'
                  ? 'bg-blue-600 text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Imagens & Vídeos ({mediaItems.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('pix')}
              className={`flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeSubTab === 'pix'
                  ? 'bg-blue-600 text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <QrCode className="h-3.5 w-3.5" />
              PIX (Ofertas)
              {isPixLive && <span className="h-2 w-2 rounded-full bg-emerald-300" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('instagram')}
              className={`flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeSubTab === 'instagram'
                  ? 'bg-pink-600 text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Instagram className="h-3.5 w-3.5" />
              Instagram
              {instagramDisplayHandle && activeSubTab !== 'instagram' && (
                <span className="font-mono text-[11px] font-medium text-pink-600 dark:text-pink-300">
                  {instagramDisplayHandle}
                </span>
              )}
              {isInstagramLive && <span className="h-2 w-2 rounded-full bg-emerald-300" />}
            </button>
            {studioModuleEnabled && (
              <button
                type="button"
                onClick={() => setActiveSubTab('studio')}
                className={`flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeSubTab === 'studio'
                    ? 'bg-blue-600 text-white'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Estúdio ({publishedStudioArts169.length + publishedStudioLoops169.length})
                {liveState.content.kind === 'studio-art' && !liveState.logoMode && !liveState.countdown.active && (
                  <span className="h-2 w-2 rounded-full bg-emerald-300" />
                )}
              </button>
            )}
          </div>
        </div>

        {activeSubTab === 'media' && (
          <>
        {/* Top Priority: Unified Compact 16:9 Media Gallery (Images, Videos, Backgrounds & Phone Uploads) */}
        <section
          className={`rounded-xl border bg-studio-surface p-5 transition-colors ${
            dragging ? 'border-blue-500 bg-blue-950/20' : 'border-studio-border'
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files.length > 0) {
              void handleFiles(e.dataTransfer.files);
            }
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-studio-text">
                Biblioteca de Imagens & Vídeos
              </h2>
              <p className="mt-0.5 text-xs text-studio-muted">
                Todas as suas fotos e vídeos (computador e celular) agrupados em miniaturas. Clique para projetar ou passe o mouse para definir como fundo das letras.
              </p>
            </div>
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
            >
              <Upload className="h-3.5 w-3.5" />
              {uploading ? 'Importando...' : 'Adicionar Mídia'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,video/mp4,video/webm,video/quicktime"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  void handleFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
          </div>

          {/* Live Video Transport Controls */}
          {activeLiveVideo && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-500/40 bg-blue-500/10 px-3.5 py-2.5">
              <div className="min-w-0 text-xs">
                <span className="font-semibold text-blue-700 dark:text-blue-300">Vídeo no Projetor</span>
                <span className="mx-1.5 text-studio-subtle">·</span>
                <span className="truncate text-studio-text">{activeLiveVideo.name}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateLiveVideoControl({ playing: !activeLiveVideo.playing })}
                  className="flex h-7 items-center gap-1 whitespace-nowrap rounded-md bg-blue-600 px-2.5 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  {activeLiveVideo.playing ? (
                    <>
                      <Pause className="h-3 w-3" /> Pausar
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3" /> Play
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateLiveVideoControl({ muted: !activeLiveVideo.muted })}
                  className="flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-studio-border bg-studio-panel px-2.5 text-xs text-studio-text hover:bg-studio-elevated"
                >
                  {activeLiveVideo.muted ? (
                    <>
                      <VolumeX className="h-3 w-3 text-rose-400" /> Mudo
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3 w-3 text-blue-400" /> Som
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateLiveVideoControl({ loop: !activeLiveVideo.loop })}
                  className={`flex h-7 items-center gap-1 whitespace-nowrap rounded-md border px-2.5 text-xs ${
                    activeLiveVideo.loop
                      ? 'border-blue-500/50 bg-blue-600/20 text-blue-800 dark:text-blue-200'
                      : 'border-studio-border bg-studio-panel text-studio-muted hover:text-studio-text'
                  }`}
                >
                  <Repeat className="h-3 w-3" />
                  Loop
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateLiveVideoControl({ restart: true, playing: true })}
                  title="Voltar ao início"
                  className="flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-studio-border bg-studio-panel px-2.5 text-xs text-studio-body hover:text-studio-text"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reiniciar
                </button>
              </div>
            </div>
          )}

          {/* Source Switcher: Meus Arquivos vs Biblioteca Pronta Offline */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-studio-border pb-3">
            <div className="inline-flex items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-0.5">
              <button
                type="button"
                onClick={() => setMediaLibrarySource('mine')}
                className={`h-8 rounded-md px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                  mediaLibrarySource === 'mine'
                    ? 'bg-blue-600 text-white'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                Meus Arquivos ({mediaItems.length})
              </button>
              <button
                type="button"
                onClick={() => setMediaLibrarySource('builtin')}
                className={`h-8 rounded-md px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                  mediaLibrarySource === 'builtin'
                    ? 'bg-blue-600 text-white'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                Biblioteca Pronta Offline ({STUDIO_BACKGROUND_ASSETS.length + THEME_PRESETS.length})
              </button>
            </div>
            <span className="text-[11px] text-studio-muted">
              {mediaLibrarySource === 'builtin'
                ? 'Fotos HD realistas e vídeos em loop 60fps prontos para projetar com 1 clique'
                : 'Arraste imagens ou vídeos de avisos para adicionar'}
            </span>
          </div>

          {mediaLibrarySource === 'mine' ? (
            mediaItems.length === 0 ? (
            <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-studio-border bg-studio-bg px-6 py-12 text-center">
              <ImageIcon className="h-8 w-8 text-studio-subtle" />
              <p className="mt-3 text-sm font-medium text-studio-text">
                Arraste imagens ou vídeos de avisos para cá
              </p>
              <p className="mt-1 max-w-md text-xs text-studio-muted">
                Ideal para banners de conferência, retiros, avisos visuais do culto e vídeos de testemunho em MP4 ou WebM.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-4 text-xs font-medium text-studio-text hover:bg-studio-hover"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Selecionar arquivos do computador
                </button>
                <button
                  type="button"
                  onClick={() => setMediaLibrarySource('builtin')}
                  className="flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  Explorar Biblioteca Pronta Offline
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Quick Search & Media Type Filters */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
                <div className="relative min-w-[180px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-studio-subtle" />
                  <input
                    type="text"
                    value={mediaSearch}
                    onChange={(e) => setMediaSearch(e.target.value)}
                    placeholder="Filtrar mídias pelo nome..."
                    className="h-8 w-full rounded-lg border border-studio-border bg-studio-bg pl-8 pr-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-0.5">
                  {(
                    [
                      { id: 'all', label: 'Todos' },
                      {
                        id: 'favorites',
                        label: `Favoritos${favoriteMediaCount > 0 ? ` (${favoriteMediaCount})` : ''}`,
                      },
                      { id: 'image', label: 'Imagens' },
                      { id: 'video', label: 'Vídeos' },
                      { id: 'carousel', label: 'Carrossel' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setMediaFilter(f.id)}
                      className={`flex h-7 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        mediaFilter === f.id
                          ? f.id === 'favorites'
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'bg-studio-elevated text-studio-text'
                          : f.id === 'favorites'
                            ? 'text-amber-700 hover:text-amber-900 dark:text-amber-300/90 dark:hover:text-amber-200'
                            : 'text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {f.id === 'favorites' && (
                        <Star
                          className={`h-3 w-3 ${
                            mediaFilter === 'favorites'
                              ? 'fill-slate-950 text-slate-950'
                              : favoriteMediaCount > 0
                                ? 'fill-amber-400 text-amber-400'
                                : ''
                          }`}
                        />
                      )}
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredMediaItems.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-studio-border bg-studio-bg px-4 py-8 text-center text-xs text-studio-muted">
                  {mediaFilter === 'favorites'
                    ? 'Nenhuma mídia favoritada ainda. Clique na estrela (★) no canto de qualquer imagem ou vídeo.'
                    : 'Nenhuma mídia encontrada para este filtro.'}
                </div>
              ) : (
                <div className="mt-4 grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(176px,1fr))]">
                  {filteredMediaItems.map((item) => {
                    const isLive =
                      liveState.content.kind === 'media' &&
                      liveState.content.mediaId === item.id &&
                      !liveState.logoMode &&
                      !liveState.countdown.active;
                    const isBackground = liveState.settings.customMediaId === item.id;
                    return (
                      <MediaThumbnailCard
                        key={item.id}
                        item={item}
                        isLive={isLive}
                        isBackground={isBackground}
                        isFavorite={favoriteMediaSet.has(item.id)}
                        onToggleFavorite={() => toggleMediaItemFavorite(item.id)}
                        onProject={() => onProjectMedia(item)}
                        onUseAsBackground={() => onUseMediaAsBackground(item)}
                        onToggleFit={() =>
                          onUpdatePresentationMedia(item.id, {
                            fit: item.fit === 'cover' ? 'contain' : 'cover',
                          })
                        }
                        onToggleCarousel={() =>
                          onUpdatePresentationMedia(item.id, {
                            includeInCarousel: !item.includeInCarousel,
                          })
                        }
                        onAddToService={() => onAddMediaToService(item)}
                        onDelete={() => void onDeletePresentationMedia(item.id)}
                      />
                    );
                  })}
                </div>
              )}
            </>
          )
          ) : (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-studio-subtle" />
                  <input
                    type="text"
                    value={builtinSearch}
                    onChange={(e) => {
                      setBuiltinSearch(e.target.value);
                      setBuiltinVisibleCount(24);
                      setBuiltinLoopVisibleCount(24);
                    }}
                    placeholder={
                      builtinTab === 'loops'
                        ? 'Buscar vídeos/loops 60fps (violão, ceia, cachoeira, bíblia...)'
                        : 'Buscar fotos prontas (palco, violão, cachoeira, bíblia...)'
                    }
                    className="h-8 w-full rounded-lg border border-studio-border bg-studio-bg pl-8 pr-8 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                  />
                  {builtinSearch && (
                    <button
                      type="button"
                      onClick={() => setBuiltinSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-studio-muted hover:text-studio-text"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-0.5">
                  {(
                    [
                      { id: 'photos', label: `Fotos HD (${STUDIO_BACKGROUND_ASSETS.length})` },
                      { id: 'loops', label: `Vídeos & Loops 60fps (${THEME_PRESETS.length})` },
                    ] as const
                  ).map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => {
                        setBuiltinTab(k.id);
                        setBuiltinVisibleCount(24);
                        setBuiltinLoopVisibleCount(24);
                      }}
                      className={`h-7 rounded-md px-2.5 text-[11px] font-medium tabular-nums whitespace-nowrap ${
                        builtinTab === k.id
                          ? 'bg-blue-600 text-white'
                          : 'text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {k.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setBuiltinOnlyFavs((v) => !v)}
                  className={`flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap ${
                    builtinOnlyFavs
                      ? 'border-amber-500/60 bg-amber-500/20 text-amber-900 dark:text-amber-200'
                      : 'border-studio-border bg-studio-bg text-studio-body hover:text-studio-text'
                  }`}
                >
                  <Star
                    className={`h-3 w-3 ${
                      builtinOnlyFavs ? 'fill-amber-400 text-amber-400' : ''
                    }`}
                  />
                  Favoritos
                </button>
              </div>

              {builtinTab === 'photos' ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1">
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
                            setBuiltinCat(cat.id);
                            setBuiltinVisibleCount(24);
                          }}
                          className={`h-7 rounded-md px-2 text-[11px] font-medium whitespace-nowrap ${
                            builtinCat === cat.id
                              ? 'bg-blue-600 text-white'
                              : 'border border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-0.5">
                      {(['all', '16:9', '4:5', '9:16', '1:1'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            setBuiltinRatio(r);
                            setBuiltinVisibleCount(24);
                          }}
                          className={`h-6 rounded px-2 text-[10px] font-medium tabular-nums whitespace-nowrap ${
                            builtinRatio === r
                              ? 'bg-studio-elevated text-studio-text'
                              : 'text-studio-muted hover:text-studio-text'
                          }`}
                        >
                          {r === 'all' ? 'Todos' : r}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredBuiltInMedia.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-studio-border bg-studio-bg px-4 py-8 text-center text-xs text-studio-muted">
                      Nenhuma foto encontrada para este filtro.
                    </div>
                  ) : (
                    <>
                      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(176px,1fr))]">
                        {filteredBuiltInMedia.slice(0, builtinVisibleCount).map((asset) => {
                          const item = studioAssetToPresentationItem(asset);
                          const isLive =
                            liveState.content.kind === 'media' &&
                            liveState.content.mediaId === asset.mediaId &&
                            !liveState.logoMode &&
                            !liveState.countdown.active;
                          const isBackground = liveState.settings.customMediaId === asset.mediaId;
                          const isFav = favoriteMediaSet.has(asset.mediaId);
                          return (
                            <div
                              key={asset.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => onProjectMedia(item)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  onProjectMedia(item);
                                }
                              }}
                              className={`group cursor-pointer overflow-hidden rounded-lg border bg-studio-panel transition-all ${
                                isLive || isBackground
                                  ? 'border-blue-500 ring-1 ring-blue-500/45'
                                  : 'border-studio-border hover:border-blue-500/60'
                              }`}
                            >
                              <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
                                <img
                                  src={asset.url}
                                  alt={asset.name}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                                  style={{
                                    filter: asset.photoFilter,
                                    objectPosition: asset.objectPosition,
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleMediaItemFavorite(asset.mediaId);
                                  }}
                                  title={isFav ? 'Remover dos favoritos' : 'Favoritar'}
                                  className={`absolute left-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-md backdrop-blur-sm transition-all ${
                                    isFav
                                      ? 'bg-black/75 text-amber-400 opacity-100'
                                      : 'bg-black/55 text-white/85 opacity-0 hover:text-amber-300 group-hover:opacity-100 focus:opacity-100'
                                  }`}
                                >
                                  <Star className={`h-3 w-3 ${isFav ? 'fill-amber-400' : ''}`} />
                                </button>
                                {(isLive || isBackground) && (
                                  <div className="absolute right-1.5 top-1.5 z-10 flex items-center gap-0.5 rounded bg-blue-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white shadow">
                                    <Check className="h-2.5 w-2.5" />
                                    {isLive ? 'No Ar' : 'Fundo'}
                                  </div>
                                )}
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-1 bg-gradient-to-t from-black/90 via-black/65 to-transparent px-1.5 pb-1.5 pt-5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
                                >
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => onProjectMedia(item)}
                                      className="flex h-6 items-center rounded bg-blue-600 px-2 text-[10px] font-semibold text-white hover:bg-blue-500"
                                    >
                                      Projetar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onUseMediaAsBackground(item)}
                                      className={`flex h-6 items-center rounded px-1.5 text-[10px] font-semibold backdrop-blur-sm ${
                                        isBackground
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-white/20 text-white hover:bg-blue-600'
                                      }`}
                                    >
                                      {isBackground ? 'Tirar' : 'Fundo'}
                                    </button>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => onAddMediaToService(item)}
                                    title="Adicionar ao roteiro"
                                    className="flex h-6 w-6 items-center justify-center rounded bg-white/15 text-white backdrop-blur-sm hover:bg-blue-600"
                                  >
                                    <ListPlus className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                              <div className="flex items-center justify-between gap-1.5 bg-studio-panel px-2.5 py-1.5">
                                <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-studio-text">
                                  {asset.name}
                                </span>
                                <span className="shrink-0 text-[10px] text-studio-muted tabular-nums">
                                  {asset.ratio}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {filteredBuiltInMedia.length > builtinVisibleCount && (
                        <button
                          type="button"
                          onClick={() => setBuiltinVisibleCount((c) => c + 24)}
                          className="flex h-9 w-full items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-xs font-medium text-studio-text tabular-nums hover:border-blue-500 hover:text-blue-500"
                        >
                          Carregar mais (+
                          {Math.min(24, filteredBuiltInMedia.length - builtinVisibleCount)} de{' '}
                          {filteredBuiltInMedia.length - builtinVisibleCount})
                        </button>
                      )}
                    </>
                  )}
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-1">
                    {THEME_TOPIC_LABELS.map((topic) => (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() => {
                          setBuiltinThemeTopic(topic.id);
                          setBuiltinLoopVisibleCount(24);
                        }}
                        className={`h-7 rounded-md px-2 text-[11px] font-medium whitespace-nowrap ${
                          builtinThemeTopic === topic.id
                            ? 'bg-blue-600 text-white'
                            : 'border border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                        }`}
                      >
                        {topic.label}
                      </button>
                    ))}
                  </div>

                  {filteredBuiltInLoops.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-studio-border bg-studio-bg px-4 py-8 text-center text-xs text-studio-muted">
                      Nenhum vídeo ou loop encontrado para este filtro.
                    </div>
                  ) : (
                    <>
                      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(176px,1fr))]">
                        {filteredBuiltInLoops.slice(0, builtinLoopVisibleCount).map((preset) => {
                          const isActive =
                            liveState.settings.themeId === preset.id &&
                            !liveState.settings.customMediaId;
                          const isFav = favoriteThemeSet.has(preset.id);
                          const topicLabel =
                            THEME_TOPIC_LABELS.find((x) => x.id === getThemeTopic(preset))?.label ??
                            EFFECT_SHORT_NAME[preset.effect];
                          return (
                            <div
                              key={preset.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => onSelectThemeBg?.(preset.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  onSelectThemeBg?.(preset.id);
                                }
                              }}
                              className={`group cursor-pointer overflow-hidden rounded-lg border bg-studio-panel transition-all ${
                                isActive
                                  ? 'border-blue-500 ring-1 ring-blue-500/45'
                                  : 'border-studio-border hover:border-blue-500/60'
                              }`}
                            >
                              <div
                                className="relative aspect-video w-full overflow-hidden bg-slate-950"
                                style={{
                                  background: `radial-gradient(circle at 32% 35%, ${preset.glowColor}88 0%, ${preset.midColor}cc 48%, ${preset.baseColor} 100%)`,
                                }}
                              >
                                <ThemePresetArtwork preset={preset} idSuffix="mediapix" />
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleThemeFavorite(preset.id);
                                  }}
                                  title={isFav ? 'Remover dos favoritos' : 'Favoritar loop'}
                                  className={`absolute left-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-md backdrop-blur-sm transition-all ${
                                    isFav
                                      ? 'bg-black/75 text-amber-400 opacity-100'
                                      : 'bg-black/55 text-white/85 opacity-0 hover:text-amber-300 group-hover:opacity-100 focus:opacity-100'
                                  }`}
                                >
                                  <Star className={`h-3 w-3 ${isFav ? 'fill-amber-400' : ''}`} />
                                </button>
                                <span className="absolute bottom-1.5 left-1.5 z-10 rounded bg-black/65 px-1.5 py-0.5 text-[9px] font-bold text-white backdrop-blur-sm">
                                  60fps · {EFFECT_SHORT_NAME[preset.effect]}
                                </span>
                                {isActive && (
                                  <div className="absolute right-1.5 top-1.5 z-10 flex items-center gap-0.5 rounded bg-blue-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white shadow">
                                    <Check className="h-2.5 w-2.5" />
                                    No Ar
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center justify-between gap-1.5 bg-studio-panel px-2.5 py-1.5">
                                <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-studio-text">
                                  {preset.name}
                                </span>
                                <span className="shrink-0 text-[10px] text-studio-muted">
                                  {topicLabel}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {filteredBuiltInLoops.length > builtinLoopVisibleCount && (
                        <button
                          type="button"
                          onClick={() => setBuiltinLoopVisibleCount((c) => c + 24)}
                          className="flex h-9 w-full items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-xs font-medium text-studio-text tabular-nums hover:border-blue-500 hover:text-blue-500"
                        >
                          Carregar mais (+
                          {Math.min(24, filteredBuiltInLoops.length - builtinLoopVisibleCount)} de{' '}
                          {filteredBuiltInLoops.length - builtinLoopVisibleCount})
                        </button>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </section>

        {/* Secondary Section Below Gallery: Sermon Slides (PDF or Multi-Image Decks) */}
        <section
          className={`rounded-xl border p-5 transition-colors ${
            draggingDeck ? 'border-blue-500 bg-blue-950/20' : 'border-studio-border bg-studio-surface'
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setDraggingDeck(true);
          }}
          onDragLeave={() => setDraggingDeck(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDraggingDeck(false);
            const dropped = Array.from(e.dataTransfer.files);
            if (dropped.length === 0) return;
            const pdfFile = dropped.find(
              (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
            );
            if (pdfFile) {
              void handleImportPdf(pdfFile);
              return;
            }
            const imgFiles = dropped.filter((f) => f.type.startsWith('image/'));
            if (imgFiles.length > 0) {
              void handleImportSermonImages(imgFiles);
            }
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Presentation className="h-4 w-4 text-blue-400" />
                <h2 className="text-base font-semibold text-studio-text">
                  Slides de Pregação (PDF ou Imagens)
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-studio-muted">
                Arraste um PDF ou sequência de imagens para cá. Navegue pelas setas ↑/↓ ou pelo Controle Remoto Wi-Fi.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={deckImportProgress !== null}
                onClick={() => pdfInputRef.current?.click()}
                className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
              >
                {deckImportProgress ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                Importar PDF
              </button>
              <button
                type="button"
                disabled={deckImportProgress !== null}
                onClick={() => sermonImagesInputRef.current?.click()}
                className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-elevated px-3.5 text-xs font-medium text-studio-body transition-colors hover:bg-studio-hover hover:text-studio-text disabled:opacity-60"
              >
                <ImageIcon className="h-3.5 w-3.5 text-blue-400" />
                Importar Imagens
              </button>

              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    void handleImportPdf(f);
                    e.target.value = '';
                  }
                }}
              />
              <input
                ref={sermonImagesInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    void handleImportSermonImages(e.target.files);
                    e.target.value = '';
                  }
                }}
              />
            </div>
          </div>

          {deckImportProgress && (
            <div className="mt-4 rounded-lg border border-blue-500/40 bg-blue-500/10 p-3">
              <div className="flex items-center justify-between text-xs text-blue-800 dark:text-blue-200">
                <span>{deckImportProgress.label}</span>
                <span className="font-mono tabular-nums">
                  {Math.round(
                    (deckImportProgress.current / Math.max(1, deckImportProgress.total)) * 100
                  )}
                  %
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-studio-bg">
                <div
                  className="h-full bg-blue-500 transition-all duration-150"
                  style={{
                    width: `${Math.round(
                      (deckImportProgress.current / Math.max(1, deckImportProgress.total)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          {deckError && <p className="mt-3 text-xs text-rose-400">{deckError}</p>}

          {sermonDecks.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-studio-border bg-studio-bg px-5 py-6 text-center text-xs text-studio-muted">
              Nenhuma apresentação importada ainda. Clique em <strong className="text-studio-text">Importar PDF</strong> ou <strong className="text-studio-text">Importar Imagens</strong> para preparar os slides da mensagem.
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {/* View mode toggle: All thumbnails together vs Grouped by presentation */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-1">
                  <button
                    type="button"
                    onClick={() => setDeckViewMode('all-thumbs')}
                    className={`flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                      deckViewMode === 'all-thumbs'
                        ? 'bg-blue-600 text-white'
                        : 'text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    Todas as miniaturas ({allFlattenedSlides.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeckViewMode('by-deck')}
                    className={`flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                      deckViewMode === 'by-deck'
                        ? 'bg-blue-600 text-white'
                        : 'text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Por apresentação ({sortedSermonDecks.length})
                  </button>
                </div>
                <span className="text-[11px] text-studio-muted">
                  Clique em qualquer miniatura para projetar imediatamente
                </span>
              </div>

              {deckViewMode === 'all-thumbs' ? (
                <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(176px,1fr))]">
                  {allFlattenedSlides.map(({ deck, slide, slideIndex }) => {
                    const isLive =
                      liveState.content.kind === 'sermon' &&
                      liveState.content.deckId === deck.id &&
                      liveState.content.slideIndex === slideIndex &&
                      !liveState.logoMode &&
                      !liveState.countdown.active;
                    return (
                      <SermonSlideThumb
                        key={`${deck.id}-${slide.id}`}
                        mediaId={slide.mediaId}
                        index={slideIndex}
                        total={deck.slides.length}
                        label={slide.label}
                        deckName={deck.name}
                        fit={deck.fit}
                        isLive={isLive}
                        onClick={() => onProjectSermonSlide(deck, slideIndex)}
                        onOpenDeck={() => {
                          onSelectDeck(deck.id);
                          setDeckViewMode('by-deck');
                        }}
                        onDeleteSingleDeck={
                          deck.slides.length === 1
                            ? () => void onDeleteSermonDeck(deck.id)
                            : undefined
                        }
                      />
                    );
                  })}
                </div>
              ) : (
                <>
                  {/* Saved Decks Thumbnail Grid */}
                  <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(176px,1fr))]">
                    {sortedSermonDecks.map((deck) => {
                      const selected = activeDeck?.id === deck.id;
                      const isDeckFav = favoriteDeckSet.has(deck.id);
                      const isDeckLive =
                        liveState.content.kind === 'sermon' &&
                        liveState.content.deckId === deck.id &&
                        !liveState.logoMode &&
                        !liveState.countdown.active;
                      return (
                        <SermonDeckThumbCard
                          key={deck.id}
                          deck={deck}
                          selected={selected}
                          isLive={isDeckLive}
                          isFavorite={isDeckFav}
                          onSelect={() => onSelectDeck(deck.id)}
                          onProjectFirst={() => onProjectSermonSlide(deck, 0)}
                          onToggleFavorite={() => toggleSermonDeckFavorite(deck.id)}
                          onDelete={() => void onDeleteSermonDeck(deck.id)}
                        />
                      );
                    })}
                  </div>

              {/* Active Deck Controls + Slide Thumbnail Grid */}
              {deckViewMode === 'by-deck' && activeDeck && (
                <div className="rounded-xl border border-studio-border bg-studio-bg p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-studio-text">
                        {activeDeck.name}
                      </div>
                      <div className="text-[11px] text-studio-muted tabular-nums">
                        {activeDeck.source === 'pdf' ? 'PDF convertido offline' : 'Sequência de imagens'} ·{' '}
                        {activeDeck.slides.length}{' '}
                        {activeDeck.slides.length === 1 ? 'slide' : 'slides'}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleSermonDeckFavorite(activeDeck.id)}
                        title={
                          favoriteDeckSet.has(activeDeck.id)
                            ? 'Remover apresentação dos favoritos'
                            : 'Favoritar esta apresentação'
                        }
                        aria-pressed={favoriteDeckSet.has(activeDeck.id)}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                          favoriteDeckSet.has(activeDeck.id)
                            ? 'border-amber-500/50 bg-amber-500/15 text-amber-400'
                            : 'border-studio-border bg-studio-surface text-studio-muted hover:text-amber-500'
                        }`}
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            favoriteDeckSet.has(activeDeck.id) ? 'fill-amber-400' : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onProjectSermonSlide(activeDeck, 0)}
                        className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500"
                      >
                        <Tv className="h-3.5 w-3.5" />
                        Iniciar Slide 01
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSermonDeckFit(
                            activeDeck.id,
                            activeDeck.fit === 'cover' ? 'contain' : 'cover'
                          )
                        }
                        className="h-8 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-2.5 text-xs text-studio-body hover:text-studio-text"
                      >
                        {activeDeck.fit === 'cover' ? 'Preencher' : 'Conter'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddSermonDeckToService(activeDeck)}
                        title="Adicionar apresentação ao roteiro do culto"
                        className="flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-2.5 text-xs text-studio-body hover:text-studio-text"
                      >
                        <ListPlus className="h-3.5 w-3.5" />
                        Roteiro
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteSermonDeck(activeDeck.id)}
                        title="Excluir apresentação"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-surface text-studio-muted hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(176px,1fr))]">
                    {activeDeck.slides.map((sl, idx) => {
                      const isLive =
                        liveState.content.kind === 'sermon' &&
                        liveState.content.deckId === activeDeck.id &&
                        liveState.content.slideIndex === idx &&
                        !liveState.logoMode &&
                        !liveState.countdown.active;
                      return (
                        <SermonSlideThumb
                          key={sl.id}
                          mediaId={sl.mediaId}
                          index={idx}
                          total={activeDeck.slides.length}
                          label={sl.label}
                          fit={activeDeck.fit}
                          isLive={isLive}
                          onClick={() => onProjectSermonSlide(activeDeck, idx)}
                          onMoveLeft={
                            onReorderSermonSlides
                              ? () => onReorderSermonSlides(activeDeck.id, idx, idx - 1)
                              : undefined
                          }
                          onMoveRight={
                            onReorderSermonSlides
                              ? () => onReorderSermonSlides(activeDeck.id, idx, idx + 1)
                              : undefined
                          }
                        />
                      );
                    })}
                  </div>
                </div>
              )}
                </>
              )}
            </div>
          )}
        </section>
          </>
        )}

        {/* Dedicated PIX Offering Screen Configurator Tab */}
        {activeSubTab === 'pix' && (
        <section className="mx-auto max-w-4xl rounded-xl border border-studio-border bg-studio-surface p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-blue-400" />
                <h2 className="text-base font-semibold text-studio-text">Dízimos e Ofertas (PIX)</h2>
              </div>
              <p className="mt-0.5 text-xs text-studio-muted">
                Gera QR Code oficial do Banco Central (BR Code) 100% offline. Ajuste o tamanho de cada texto e do QR Code com prévia real 16:9.
              </p>
            </div>
            <div className="text-[11px] font-medium text-studio-muted">
              Tema: <span className="text-studio-text">{getPixQrTheme(pixConfig.themeId).name}</span>
            </div>
          </div>

          {/* Live 16:9 Preview */}
          <div className="mt-4">
            <QrScreenLivePreview
              mode="pix"
              pixConfig={pixConfig}
              qrDataUrl={qrPreviewUrl}
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onProjectPix}
                  className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
                >
                  <Tv className="h-3.5 w-3.5" />
                  {isPixLive ? 'Tela PIX No Ar' : 'Projetar Tela PIX'}
                </button>
                <button
                  type="button"
                  onClick={onAddPixToService}
                  title="Adicionar tela PIX ao roteiro do culto"
                  className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text"
                >
                  <ListPlus className="h-3.5 w-3.5" />
                  Roteiro
                </button>
              </div>
              <button
                type="button"
                onClick={() => onUpdatePixConfig({ textScales: {} })}
                className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-bg px-2.5 text-[11px] font-medium text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
              >
                <RotateCcw className="h-3 w-3" />
                Restaurar tamanhos (100%)
              </button>
            </div>
          </div>

          {/* PIX Form Fields with individual text-size controls */}
          <div className="mt-5 space-y-3.5">
            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs text-studio-muted">
                  Chave PIX (CNPJ, E-mail, Telefone +55 ou Chave Aleatória)
                </label>
                <InlineTextSizeControl
                  value={pixConfig.textScales?.pixKey ?? 1}
                  onChange={(v) => setPixTextScale('pixKey', v)}
                />
              </div>
              <input
                type="text"
                value={pixConfig.pixKey}
                onChange={(e) => onUpdatePixConfig({ pixKey: e.target.value })}
                placeholder="Ex: 12.345.678/0001-90 ou pix@suaigreja.org"
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs text-studio-muted">Nome do recebedor</label>
                  <InlineTextSizeControl
                    value={pixConfig.textScales?.merchantName ?? 1}
                    onChange={(v) => setPixTextScale('merchantName', v)}
                  />
                </div>
                <input
                  type="text"
                  maxLength={25}
                  value={pixConfig.merchantName}
                  onChange={(e) => onUpdatePixConfig({ merchantName: e.target.value })}
                  placeholder="IGREJA BATISTA CENTRAL"
                  className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-studio-muted">Cidade</label>
                <input
                  type="text"
                  maxLength={15}
                  value={pixConfig.merchantCity}
                  onChange={(e) => onUpdatePixConfig({ merchantCity: e.target.value })}
                  placeholder="SAO PAULO"
                  className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs text-studio-muted">Título na tela</label>
                <InlineTextSizeControl
                  value={pixConfig.textScales?.headline ?? 1}
                  onChange={(v) => setPixTextScale('headline', v)}
                />
              </div>
              <input
                type="text"
                value={pixConfig.headline}
                onChange={(e) => onUpdatePixConfig({ headline: e.target.value })}
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs text-studio-muted">Subtítulo</label>
                <InlineTextSizeControl
                  value={pixConfig.textScales?.subtitle ?? 1}
                  onChange={(v) => setPixTextScale('subtitle', v)}
                />
              </div>
              <input
                type="text"
                value={pixConfig.subtitle}
                onChange={(e) => onUpdatePixConfig({ subtitle: e.target.value })}
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs text-studio-muted">
                  Dados bancários opcionais (Agência / Conta)
                </label>
                <InlineTextSizeControl
                  value={pixConfig.textScales?.bankInfo ?? 1}
                  onChange={(v) => setPixTextScale('bankInfo', v)}
                />
              </div>
              <input
                type="text"
                value={pixConfig.bankInfo}
                onChange={(e) => onUpdatePixConfig({ bankInfo: e.target.value })}
                placeholder="Banco · Agência · Conta Corrente"
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs text-studio-muted">Versículo de oferta</label>
                <InlineTextSizeControl
                  value={pixConfig.textScales?.verseText ?? 1}
                  onChange={(v) => setPixTextScale('verseText', v)}
                />
              </div>
              <textarea
                rows={2}
                value={pixConfig.verseText}
                onChange={(e) => onUpdatePixConfig({ verseText: e.target.value })}
                className="w-full resize-none rounded-lg border border-studio-border bg-studio-bg p-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
              />
            </div>

            {/* Fixed labels & QR Code size panel */}
            <div className="rounded-xl border border-studio-border bg-studio-bg p-4">
              <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-studio-text">
                <Type className="h-3.5 w-3.5 text-blue-400" />
                Rótulos fixos e QR Code
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] text-studio-muted">Selo (“Contribuição via PIX”)</span>
                  <InlineTextSizeControl
                    value={pixConfig.textScales?.badge ?? 1}
                    onChange={(v) => setPixTextScale('badge', v)}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] text-studio-muted">Rótulo (“Chave PIX”)</span>
                  <InlineTextSizeControl
                    value={pixConfig.textScales?.keyLabel ?? 1}
                    onChange={(v) => setPixTextScale('keyLabel', v)}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] text-studio-muted">Legenda abaixo do QR</span>
                  <InlineTextSizeControl
                    value={pixConfig.textScales?.qrCaption ?? 1}
                    onChange={(v) => setPixTextScale('qrCaption', v)}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] text-studio-muted">Tamanho do QR Code</span>
                  <InlineTextSizeControl
                    value={pixConfig.textScales?.qrSize ?? 1}
                    min={0.6}
                    max={1.4}
                    onChange={(v) => setPixTextScale('qrSize', v)}
                  />
                </div>
              </div>
            </div>
          </div>

          <QrThemeAndBackgroundSection<PixThemeId>
            themes={PIX_QR_THEMES}
            selectedThemeId={pixConfig.themeId ?? 'esmeralda-dourado'}
            customBgMediaId={pixConfig.customBgMediaId ?? null}
            bgOverlayOpacity={pixConfig.bgOverlayOpacity ?? 0.55}
            mediaItems={mediaItems}
            onSelectTheme={(themeId) => onUpdatePixConfig({ themeId })}
            onSelectBgMedia={(customBgMediaId) => onUpdatePixConfig({ customBgMediaId })}
            onChangeOverlayOpacity={(bgOverlayOpacity) => onUpdatePixConfig({ bgOverlayOpacity })}
            onUploadBgFiles={handleFiles}
            previewLabel="PIX"
          />
        </section>
        )}

        {/* Dedicated Instagram QR Code Configurator Tab */}
        {activeSubTab === 'instagram' && (
        <section className="mx-auto max-w-4xl rounded-xl border border-studio-border bg-studio-surface p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Instagram className="h-4 w-4 text-pink-400" />
                <h2 className="text-base font-semibold text-studio-text">Instagram Oficial (QR Code)</h2>
              </div>
              <p className="mt-0.5 text-xs text-studio-muted">
                Digite apenas o @ da igreja e ajuste o tamanho de cada texto e do QR Code com prévia real 16:9.
              </p>
            </div>
            <div className="text-[11px] font-medium text-studio-muted">
              Tema: <span className="text-studio-text">{getInstagramQrTheme(instagramConfig.themeId).name}</span>
            </div>
          </div>

          {/* Live 16:9 Preview */}
          <div className="mt-4">
            <QrScreenLivePreview
              mode="instagram"
              instagramConfig={instagramConfig}
              qrDataUrl={instagramQrPreviewUrl}
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!instagramUrl}
                  onClick={onProjectInstagram}
                  className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-pink-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-pink-500 disabled:opacity-45"
                >
                  <Tv className="h-3.5 w-3.5" />
                  {isInstagramLive ? 'Tela Instagram No Ar' : 'Projetar Instagram'}
                </button>
                {instagramUrl && (
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 max-w-[260px] items-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
                  >
                    <span className="truncate">{instagramDisplayHandle || instagramUrl}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => onUpdateInstagramConfig({ textScales: {} })}
                className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-bg px-2.5 text-[11px] font-medium text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
              >
                <RotateCcw className="h-3 w-3" />
                Restaurar tamanhos (100%)
              </button>
            </div>
          </div>

          {/* Instagram Form Fields with individual text-size controls */}
          <div className="mt-5 space-y-3.5">
            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs text-studio-muted">
                  @ da Igreja no Instagram (ou cole o link completo do perfil)
                </label>
                <InlineTextSizeControl
                  accent="pink"
                  value={instagramConfig.textScales?.handle ?? 1}
                  onChange={(v) => setInstagramTextScale('handle', v)}
                />
              </div>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-pink-400">
                  @
                </span>
                <input
                  type="text"
                  value={instagramConfig.handle.replace(/^@+/, '')}
                  onChange={(e) => {
                    const normalized = normalizeInstagramHandle(e.target.value);
                    onUpdateInstagramConfig({ handle: normalized });
                  }}
                  placeholder="minhaigrejaoficial"
                  className="h-10 w-full rounded-lg border border-studio-border bg-studio-bg pl-8 pr-3 text-sm font-semibold text-studio-text placeholder-studio-subtle focus:border-pink-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs text-studio-muted">Título na tela</label>
                <InlineTextSizeControl
                  accent="pink"
                  value={instagramConfig.textScales?.headline ?? 1}
                  onChange={(v) => setInstagramTextScale('headline', v)}
                />
              </div>
              <input
                type="text"
                value={instagramConfig.headline}
                onChange={(e) => onUpdateInstagramConfig({ headline: e.target.value })}
                placeholder="Siga a nossa Igreja"
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-pink-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs text-studio-muted">Subtítulo</label>
                <InlineTextSizeControl
                  accent="pink"
                  value={instagramConfig.textScales?.subtitle ?? 1}
                  onChange={(v) => setInstagramTextScale('subtitle', v)}
                />
              </div>
              <input
                type="text"
                value={instagramConfig.subtitle}
                onChange={(e) => onUpdateInstagramConfig({ subtitle: e.target.value })}
                placeholder="Aponte a câmera do celular e acompanhe nosso perfil no Instagram"
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-pink-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs text-studio-muted">
                  Texto abaixo do @ (opcional)
                </label>
                <InlineTextSizeControl
                  accent="pink"
                  value={instagramConfig.textScales?.ctaText ?? 1}
                  onChange={(v) => setInstagramTextScale('ctaText', v)}
                />
              </div>
              <input
                type="text"
                value={instagramConfig.ctaText}
                onChange={(e) => onUpdateInstagramConfig({ ctaText: e.target.value })}
                placeholder="Agenda da semana · Fotos · Avisos · Transmissões"
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-pink-500 focus:outline-none"
              />
            </div>

            {/* Fixed labels & QR Code size panel */}
            <div className="rounded-xl border border-studio-border bg-studio-bg p-4">
              <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-studio-text">
                <Type className="h-3.5 w-3.5 text-pink-400" />
                Rótulos fixos e QR Code
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] text-studio-muted">Selo (“Instagram Oficial”)</span>
                  <InlineTextSizeControl
                    accent="pink"
                    value={instagramConfig.textScales?.badge ?? 1}
                    onChange={(v) => setInstagramTextScale('badge', v)}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] text-studio-muted">Rótulo (“Nosso Perfil”)</span>
                  <InlineTextSizeControl
                    accent="pink"
                    value={instagramConfig.textScales?.profileLabel ?? 1}
                    onChange={(v) => setInstagramTextScale('profileLabel', v)}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] text-studio-muted">Legenda abaixo do QR</span>
                  <InlineTextSizeControl
                    accent="pink"
                    value={instagramConfig.textScales?.qrCaption ?? 1}
                    onChange={(v) => setInstagramTextScale('qrCaption', v)}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] text-studio-muted">Tamanho do QR Code</span>
                  <InlineTextSizeControl
                    accent="pink"
                    value={instagramConfig.textScales?.qrSize ?? 1}
                    min={0.6}
                    max={1.4}
                    onChange={(v) => setInstagramTextScale('qrSize', v)}
                  />
                </div>
              </div>
            </div>
          </div>

          <QrThemeAndBackgroundSection<InstagramThemeId>
            themes={INSTAGRAM_QR_THEMES}
            selectedThemeId={instagramConfig.themeId ?? 'insta-vibrante'}
            customBgMediaId={instagramConfig.customBgMediaId ?? null}
            bgOverlayOpacity={instagramConfig.bgOverlayOpacity ?? 0.52}
            mediaItems={mediaItems}
            onSelectTheme={(themeId) => onUpdateInstagramConfig({ themeId })}
            onSelectBgMedia={(customBgMediaId) => onUpdateInstagramConfig({ customBgMediaId })}
            onChangeOverlayOpacity={(bgOverlayOpacity) =>
              onUpdateInstagramConfig({ bgOverlayOpacity })
            }
            onUploadBgFiles={handleFiles}
            previewLabel="INSTAGRAM"
          />
        </section>
        )}

        {activeSubTab === 'studio' && (
          <section className="space-y-6 rounded-xl border border-studio-border bg-studio-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-studio-text">
                  Artes & Loops do Estúdio (16:9)
                </h2>
                <p className="mt-0.5 text-xs text-studio-muted">
                  Apenas telas disponibilizadas no Estúdio aparecem aqui, prontas para projetar ao vivo (sem controles de edição).
                </p>
              </div>
              {canOpenStudio && onEditInStudio && (
                <button
                  type="button"
                  onClick={() => onEditInStudio()}
                  className="rounded-lg border border-studio-border px-3 py-1.5 text-xs font-semibold text-studio-body hover:border-blue-500 hover:text-studio-text"
                >
                  Abrir Estúdio
                </button>
              )}
            </div>

            {studioLoopState?.active && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-500/40 bg-blue-600/10 px-4 py-3">
                <div className="text-xs">
                  <span className="font-semibold text-studio-text">
                    Loop no ar: {studioLoopState.playlistName}
                  </span>
                  <span className="ml-2 font-mono text-studio-muted tabular-nums">
                    {studioLoopState.currentIndex + 1}/{studioLoopState.totalItems} ·{' '}
                    {studioLoopState.paused ? 'Pausado' : 'Automático'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onStepStudioLoop?.(-1)}
                    className="rounded-md border border-studio-border bg-studio-surface p-1.5 text-studio-body hover:text-studio-text"
                    title="Anterior"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleStudioLoopPause?.()}
                    className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {studioLoopState.paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                    {studioLoopState.paused ? 'Retomar' : 'Pausar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onStepStudioLoop?.(1)}
                    className="rounded-md border border-studio-border bg-studio-surface p-1.5 text-studio-body hover:text-studio-text"
                    title="Próxima"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {publishedStudioLoops169.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-studio-text">
                  Sequências automáticas (Loops)
                </h3>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {publishedStudioLoops169.map((pl) => {
                    const isActive =
                      studioLoopState?.active && studioLoopState.playlistId === pl.id;
                    return (
                      <div
                        key={pl.id}
                        className={`flex items-center justify-between gap-3 rounded-lg border p-3.5 ${
                          isActive
                            ? 'border-blue-500 bg-blue-600/10'
                            : 'border-studio-border bg-studio-bg'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-studio-text">
                            {pl.name}
                          </div>
                          <div className="mt-0.5 text-xs text-studio-muted tabular-nums">
                            {pl.items.length} artes · {pl.repeat ? 'Loop contínuo' : 'Uma passada'}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onAddStudioLoopToService?.(pl)}
                            className="rounded-md border border-studio-border p-2 text-studio-muted hover:text-studio-text"
                            title="Adicionar loop à Programação do Culto"
                          >
                            <ListPlus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartStudioLoop?.(pl)}
                            className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                          >
                            <Play className="h-3.5 w-3.5" />
                            {isActive ? 'Reiniciar Loop' : 'Iniciar Loop'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-studio-text">
                Artes individuais disponibilizadas
              </h3>
              {publishedStudioArts169.length === 0 ? (
                <div className="rounded-xl border border-dashed border-studio-border p-8 text-center">
                  <Sparkles className="mx-auto h-6 w-6 text-studio-muted" />
                  <p className="mt-2 text-xs text-studio-muted">
                    Nenhuma arte 16:9 foi disponibilizada ainda.
                  </p>
                  {canOpenStudio && onEditInStudio && (
                    <button
                      type="button"
                      onClick={() => onEditInStudio()}
                      className="mt-3 rounded-md bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      Criar no Estúdio
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {publishedStudioArts169.map((art) => {
                    const isLive =
                      liveState.content.kind === 'studio-art' &&
                      liveState.content.artId === art.id &&
                      !liveState.content.playlistId &&
                      !liveState.logoMode &&
                      !liveState.countdown.active;
                    return (
                      <div
                        key={art.id}
                        className={`overflow-hidden rounded-lg border bg-studio-bg transition-colors ${
                          isLive ? 'border-blue-500 ring-1 ring-blue-500/40' : 'border-studio-border'
                        }`}
                      >
                        <div className="relative aspect-video w-full overflow-hidden bg-black">
                          <StudioArtCanvas
                            art={art}
                            pixConfig={pixConfig}
                            instagramConfig={instagramConfig}
                            churchLogoId={liveState.settings.churchLogoId}
                            churchName={liveState.settings.churchName}
                            isPreview
                            disableAnimations
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 p-3">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-studio-text">
                              {art.name}
                            </div>
                            <div className="text-[11px] text-studio-muted tabular-nums">
                              16:9 · {art.defaultDurationSec}s
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {canOpenStudio && onEditInStudio && (
                              <button
                                type="button"
                                onClick={() => onEditInStudio(art.id)}
                                className="rounded-md border border-studio-border px-2 py-1 text-[10px] font-medium text-studio-muted hover:text-studio-text"
                              >
                                Editar
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onAddStudioArtToService?.(art)}
                              className="rounded-md border border-studio-border p-1.5 text-studio-muted hover:text-studio-text"
                              title="Adicionar à Programação do Culto"
                            >
                              <ListPlus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onProjectStudioArt?.(art)}
                              className="flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-500"
                            >
                              <Tv className="h-3 w-3" />
                              {isLive ? 'No ar' : 'Projetar'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
