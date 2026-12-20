import { useEffect, useMemo, useRef, useState } from 'react';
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
  ListPlus,
  Loader2,
  Pause,
  Play,
  Presentation,
  QrCode,
  Repeat,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Tv,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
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
  InstagramThemeId,
  LiveOutputState,
  MediaFitMode,
  PixOfferConfig,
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
  onAddMediaToService: (item: PresentationMediaItem) => void;
  onUpdateLiveVideoControl: (
    patch: Partial<{ playing: boolean; muted: boolean; loop: boolean; restart: boolean }>
  ) => void;
  onUpdatePixConfig: (patch: Partial<PixOfferConfig>) => void;
  onProjectPix: () => void;
  onAddPixToService: () => void;
  onUpdateInstagramConfig: (patch: Partial<InstagramConfig>) => void;
  onProjectInstagram: () => void;
}

function SermonSlideThumb({
  mediaId,
  index,
  total,
  label,
  fit,
  isLive,
  onClick,
  onMoveLeft,
  onMoveRight,
}: {
  mediaId: string;
  index: number;
  total: number;
  label: string;
  fit: MediaFitMode;
  isLive: boolean;
  onClick: () => void;
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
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
        {(onMoveLeft || onMoveRight) && total > 1 && (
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
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2.5 pb-1.5 pt-5 text-[11px]">
          <span className="font-mono font-semibold text-studio-text tabular-nums">
            {String(index + 1).padStart(2, '0')}
          </span>
          {isLive && (
            <span className="font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">No Ar</span>
          )}
        </div>
      </div>
    </div>
  );
}

function MediaThumbnailCard({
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
      className={`group overflow-hidden rounded-lg border transition-all ${
        highlighted
          ? 'border-blue-500 ring-1 ring-blue-500/45 bg-studio-panel'
          : 'border-studio-border bg-studio-panel hover:border-studio-muted/50'
      }`}
    >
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
        className="relative aspect-video w-full cursor-pointer overflow-hidden bg-black"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          title={isFavorite ? 'Remover mídia dos favoritos' : 'Favoritar mídia'}
          aria-label={isFavorite ? 'Remover mídia dos favoritos' : 'Favoritar mídia'}
          aria-pressed={isFavorite}
          className={`absolute left-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-md backdrop-blur-sm transition-all ${
            isFavorite
              ? 'bg-black/75 text-amber-400 opacity-100'
              : 'bg-black/55 text-white/80 opacity-0 hover:bg-black/80 hover:text-amber-300 group-hover:opacity-100 focus:opacity-100'
          }`}
        >
          <Star className={`h-3.5 w-3.5 ${isFavorite ? 'fill-amber-400' : ''}`} />
        </button>

        {highlighted && (
          <div className="absolute right-2 top-2 z-10 flex items-center gap-1 rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow">
            <Check className="h-2.5 w-2.5" />
            {isLive ? 'No Ar' : 'Fundo'}
          </div>
        )}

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
              className="h-full w-full object-cover"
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

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          title="Remover mídia"
          className="absolute bottom-2 right-2 z-10 flex h-7 w-7 items-center justify-center rounded-md bg-black/70 text-white/85 opacity-0 backdrop-blur-sm transition-opacity hover:bg-rose-600 hover:text-white group-hover:opacity-100 focus:opacity-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center bg-gradient-to-t from-black/80 via-black/30 to-transparent px-2.5 pb-1.5 pt-5 text-[10px] font-medium text-white/90">
          {item.kind === 'video' ? 'Vídeo' : 'Imagem'} · {item.fit === 'cover' ? 'Preencher' : 'Conter'}
        </div>
      </div>

      <div className="space-y-2 bg-studio-panel px-3 py-2.5">
        <div className="flex items-center gap-2">
          {item.kind === 'video' ? (
            <Film className="h-3.5 w-3.5 shrink-0 text-blue-400" />
          ) : (
            <ImageIcon className="h-3.5 w-3.5 shrink-0 text-sky-400" />
          )}
          <div className="min-w-0 truncate text-xs font-semibold text-studio-text" title={item.name}>
            {item.name}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={onProject}
            className={`flex h-7 items-center gap-1 whitespace-nowrap rounded-md px-2 text-[11px] font-semibold transition-colors ${
              isLive
                ? 'bg-blue-600 text-white'
                : 'bg-blue-600/20 text-blue-700 dark:text-blue-300 hover:bg-blue-600 hover:text-white'
            }`}
          >
            <Tv className="h-3 w-3" />
            Projetar
          </button>

          <button
            type="button"
            onClick={onUseAsBackground}
            title={isBackground ? 'Remover como fundo das letras' : 'Usar esta mídia como fundo das letras'}
            className={`h-7 whitespace-nowrap rounded-md border px-2 text-[11px] font-medium transition-colors ${
              isBackground
                ? 'border-blue-500/60 bg-blue-500/15 text-blue-700 dark:text-blue-300'
                : 'border-studio-border bg-studio-surface text-studio-body hover:text-studio-text'
            }`}
          >
            {isBackground ? 'Fundo Ativo' : 'Fundo'}
          </button>

          <button
            type="button"
            onClick={onToggleFit}
            title="Alternar entre Conter (sem cortes) e Preencher tela"
            className="h-7 whitespace-nowrap rounded-md border border-studio-border bg-studio-surface px-1.5 text-[10px] text-studio-muted hover:text-studio-text"
          >
            {item.fit === 'cover' ? 'Preench.' : 'Conter'}
          </button>

          {item.kind === 'image' && (
            <button
              type="button"
              onClick={onToggleCarousel}
              title="Incluir esta imagem no carrossel automático pré-culto"
              className={`h-7 whitespace-nowrap rounded-md border px-1.5 text-[10px] transition-colors ${
                item.includeInCarousel
                  ? 'border-blue-500/50 bg-blue-500/15 text-blue-700 dark:text-blue-300'
                  : 'border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
              }`}
            >
              {item.includeInCarousel ? 'Carrossel' : '+ Carros.'}
            </button>
          )}

          <button
            type="button"
            onClick={onAddToService}
            title="Adicionar ao roteiro do culto"
            className="ml-auto flex h-7 w-7 items-center justify-center rounded-md border border-studio-border bg-studio-surface text-studio-muted hover:bg-studio-elevated hover:text-blue-400"
          >
            <ListPlus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function QrBgMediaThumb({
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
  const [uploadingBg, setUploadingBg] = useState(false);

  const handleUploadBg = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingBg(true);
    try {
      await onUploadBgFiles(files);
    } finally {
      setUploadingBg(false);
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

        {mediaItems.length === 0 ? (
          <div className="rounded-lg border border-dashed border-studio-border bg-studio-bg px-4 py-5 text-center text-xs text-studio-subtle">
            Nenhuma mídia na biblioteca ainda. Clique em “Enviar Fundo” acima para adicionar.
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
        )}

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
  onAddMediaToService,
  onUpdateLiveVideoControl,
  onUpdatePixConfig,
  onProjectPix,
  onAddPixToService,
  onUpdateInstagramConfig,
  onProjectInstagram,
}: MediaPixWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const sermonImagesInputRef = useRef<HTMLInputElement | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'media' | 'pix' | 'instagram'>('media');
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [draggingDeck, setDraggingDeck] = useState(false);
  const [mediaSearch, setMediaSearch] = useState('');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'favorites' | 'image' | 'video' | 'carousel'>('all');
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string | null>(null);
  const [instagramQrPreviewUrl, setInstagramQrPreviewUrl] = useState<string | null>(null);
  const [deckImportProgress, setDeckImportProgress] = useState<ImportProgress | null>(null);
  const [deckError, setDeckError] = useState<string | null>(null);

  const { favorites, toggleMediaItemFavorite, toggleSermonDeckFavorite } = useFavorites();
  const favoriteMediaSet = useMemo(() => new Set(favorites.mediaItems), [favorites.mediaItems]);
  const favoriteDeckSet = useMemo(() => new Set(favorites.sermonDecks), [favorites.sermonDecks]);

  const sortedSermonDecks = useMemo(() => {
    return [...sermonDecks].sort((a, b) => {
      const aFav = favoriteDeckSet.has(a.id) ? 1 : 0;
      const bFav = favoriteDeckSet.has(b.id) ? 1 : 0;
      return bFav - aFav;
    });
  }, [sermonDecks, favoriteDeckSet]);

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

  const activeDeck =
    sortedSermonDecks.find((d) => d.id === selectedDeckId) ?? sortedSermonDecks[0] ?? null;

  const brCode = buildPixBrCode(pixConfig);

  useEffect(() => {
    if (!brCode) {
      setQrPreviewUrl(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(brCode, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#090C10', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrPreviewUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrPreviewUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [brCode]);

  const instagramUrl = buildInstagramUrl(instagramConfig.handle);
  const instagramDisplayHandle = formatInstagramDisplay(instagramConfig.handle);

  useEffect(() => {
    if (!instagramUrl) {
      setInstagramQrPreviewUrl(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(instagramUrl, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#090C10', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setInstagramQrPreviewUrl(url);
      })
      .catch(() => {
        if (!cancelled) setInstagramQrPreviewUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [instagramUrl]);

  const handleFiles = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      await onUploadPresentationMedia(files);
    } finally {
      setUploading(false);
    }
  };

  const handleImportPdf = async (file: File) => {
    setDeckError(null);
    setDeckImportProgress({ current: 0, total: 1, label: 'Abrindo PDF...' });
    try {
      const deck = await importPdfSermonDeck(file, setDeckImportProgress);
      onSermonDeckImported(deck);
    } catch (err) {
      setDeckError(err instanceof Error ? err.message : 'Não foi possível importar este PDF.');
    } finally {
      setDeckImportProgress(null);
    }
  };

  const handleImportSermonImages = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setDeckError(null);
    setDeckImportProgress({ current: 0, total: list.length, label: 'Preparando imagens...' });
    try {
      const deck = await importImageSermonDeck(list, undefined, setDeckImportProgress);
      onSermonDeckImported(deck);
    } catch (err) {
      setDeckError(err instanceof Error ? err.message : 'Não foi possível importar as imagens.');
    } finally {
      setDeckImportProgress(null);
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
        {/* Clean Sub-tab Switcher: Unified Media Library | PIX | Instagram */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-studio-border bg-studio-surface p-1">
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
              Mídias & Slides ({mediaItems.length})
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
              {isInstagramLive && <span className="h-2 w-2 rounded-full bg-emerald-300" />}
            </button>
          </div>
        </div>

        {activeSubTab === 'media' && (
          <>
        {/* Top Full-Width Section: Sermon Slides (PDF or Multi-Image Decks) */}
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
              {/* Saved Decks Strip */}
              <div className="flex flex-wrap items-center gap-2">
                {sortedSermonDecks.map((deck) => {
                  const selected = activeDeck?.id === deck.id;
                  const isDeckFav = favoriteDeckSet.has(deck.id);
                  const isDeckLive =
                    liveState.content.kind === 'sermon' &&
                    liveState.content.deckId === deck.id &&
                    !liveState.logoMode &&
                    !liveState.countdown.active;
                  return (
                    <button
                      key={deck.id}
                      type="button"
                      onClick={() => onSelectDeck(deck.id)}
                      className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-blue-500 bg-blue-600/20 text-white'
                          : 'border-studio-border bg-studio-panel text-studio-body hover:bg-studio-elevated'
                      }`}
                    >
                      {isDeckFav && (
                        <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                      )}
                      <span className="max-w-[200px] truncate">{deck.name}</span>
                      <span className="font-mono text-[11px] text-studio-muted tabular-nums">
                        {deck.slides.length}
                      </span>
                      {isDeckLive && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                          No Ar
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Active Deck Controls + Slide Thumbnail Grid */}
              {activeDeck && (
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
                            : 'border-studio-border bg-studio-surface text-studio-muted hover:text-amber-700 dark:text-amber-300'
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

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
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
            </div>
          )}
        </section>

        {/* Full-Width Unified Media Gallery (Images, Videos, Backgrounds & Phone Uploads) */}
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
                Todas as suas fotos e vídeos (do computador e enviados pelo celular) em um só lugar. Projete em tela cheia ou use como fundo das letras.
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

          {mediaItems.length === 0 ? (
            <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-studio-border bg-studio-bg px-6 py-12 text-center">
              <ImageIcon className="h-8 w-8 text-studio-subtle" />
              <p className="mt-3 text-sm font-medium text-studio-text">
                Arraste imagens ou vídeos de avisos para cá
              </p>
              <p className="mt-1 max-w-md text-xs text-studio-muted">
                Ideal para banners de conferência, retiros, avisos visuais do culto e vídeos de testemunho em MP4 ou WebM.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 flex h-9 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-4 text-xs font-medium text-studio-text hover:bg-studio-hover"
              >
                <Upload className="h-3.5 w-3.5" />
                Selecionar arquivos do computador
              </button>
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
                            ? 'text-amber-700 dark:text-amber-300/90 hover:text-amber-900 dark:text-amber-200'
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
                <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
          )}
        </section>
          </>
        )}

        {/* Dedicated PIX Offering Screen Configurator Tab */}
        {activeSubTab === 'pix' && (
        <section className="mx-auto max-w-3xl rounded-xl border border-studio-border bg-studio-surface p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-blue-400" />
                <h2 className="text-base font-semibold text-studio-text">Dízimos e Ofertas (PIX)</h2>
              </div>
              <p className="mt-0.5 text-xs text-studio-muted">
                Gera QR Code oficial do Banco Central (BR Code) 100% offline para qualquer aplicativo bancário.
              </p>
            </div>
          </div>

          {/* Live QR Preview Strip */}
          {(() => {
            const activePixTheme = getPixQrTheme(pixConfig.themeId);
            return (
              <div
                className="mt-4 flex flex-wrap items-center gap-5 rounded-xl border p-4 shadow-sm"
                style={{
                  background: activePixTheme.backgroundCss,
                  borderColor: activePixTheme.cardBorderCss,
                }}
              >
                <div
                  className="shrink-0 rounded-xl p-1 shadow"
                  style={{
                    background:
                      activePixTheme.qrFrameCss === 'transparent'
                        ? 'rgba(255,255,255,0.22)'
                        : activePixTheme.qrFrameCss,
                  }}
                >
                  <div className="h-32 w-32 overflow-hidden rounded-lg bg-white p-2">
                    {qrPreviewUrl ? (
                      <img src={qrPreviewUrl} alt="Prévia QR Code PIX" className="h-full w-full" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-center text-[10px] text-slate-500">
                        Informe a chave
                      </div>
                    )}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div
                    className="text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: activePixTheme.accentHex }}
                  >
                    QR Code Validado · {activePixTheme.name}
                  </div>
                  <div
                    className="mt-1 truncate font-mono text-sm font-semibold tabular-nums"
                    style={{ color: activePixTheme.headlineColor }}
                  >
                    {pixConfig.pixKey || 'Sem chave configurada'}
                  </div>
                  <div
                    className="mt-0.5 truncate text-xs"
                    style={{ color: activePixTheme.subtitleColor }}
                  >
                    {pixConfig.merchantName} · {pixConfig.merchantCity}
                  </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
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
                  className={`flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors ${
                    activePixTheme.isLight
                      ? 'border-slate-300 bg-white/90 text-slate-800 hover:bg-white'
                      : 'border-white/25 bg-black/35 text-white hover:bg-black/50'
                  }`}
                >
                  <ListPlus className="h-3.5 w-3.5" />
                  Roteiro
                </button>
              </div>
            </div>
          </div>
            );
          })()}

          {/* PIX Form Fields */}
          <div className="mt-5 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs text-studio-muted">
                Chave PIX (CNPJ, E-mail, Telefone +55 ou Chave Aleatória)
              </label>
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
                <label className="mb-1 block text-xs text-studio-muted">Nome do recebedor</label>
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
              <label className="mb-1 block text-xs text-studio-muted">Título na tela</label>
              <input
                type="text"
                value={pixConfig.headline}
                onChange={(e) => onUpdatePixConfig({ headline: e.target.value })}
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-studio-muted">Subtítulo</label>
              <input
                type="text"
                value={pixConfig.subtitle}
                onChange={(e) => onUpdatePixConfig({ subtitle: e.target.value })}
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-studio-muted">
                Dados bancários opcionais (Agência / Conta)
              </label>
              <input
                type="text"
                value={pixConfig.bankInfo}
                onChange={(e) => onUpdatePixConfig({ bankInfo: e.target.value })}
                placeholder="Banco · Agência · Conta Corrente"
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-studio-muted">Versículo de oferta</label>
              <textarea
                rows={2}
                value={pixConfig.verseText}
                onChange={(e) => onUpdatePixConfig({ verseText: e.target.value })}
                className="w-full resize-none rounded-lg border border-studio-border bg-studio-bg p-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
              />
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
        <section className="mx-auto max-w-3xl rounded-xl border border-studio-border bg-studio-surface p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Instagram className="h-4 w-4 text-pink-400" />
                <h2 className="text-base font-semibold text-studio-text">Instagram Oficial (QR Code)</h2>
              </div>
              <p className="mt-0.5 text-xs text-studio-muted">
                Digite apenas o @ da igreja e o QR Code é gerado automaticamente para levar direto ao perfil no Instagram.
              </p>
            </div>
          </div>

          {/* Live QR Preview Strip */}
          {(() => {
            const activeInstaTheme = getInstagramQrTheme(instagramConfig.themeId);
            return (
              <div
                className="mt-4 flex flex-wrap items-center gap-5 rounded-xl border p-4 shadow-sm"
                style={{
                  background: activeInstaTheme.backgroundCss,
                  borderColor: activeInstaTheme.cardBorderCss,
                }}
              >
                <div
                  className="shrink-0 rounded-xl p-1 shadow"
                  style={{
                    background:
                      activeInstaTheme.qrFrameCss === 'transparent'
                        ? 'rgba(255,255,255,0.22)'
                        : activeInstaTheme.qrFrameCss,
                  }}
                >
                  <div className="h-32 w-32 overflow-hidden rounded-lg bg-white p-2">
                    {instagramQrPreviewUrl ? (
                      <img
                        src={instagramQrPreviewUrl}
                        alt={`Prévia QR Code Instagram ${instagramDisplayHandle}`}
                        className="h-full w-full"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-center text-[10px] text-slate-500">
                        Informe o @
                      </div>
                    )}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div
                    className="text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: activeInstaTheme.accentHex }}
                  >
                    Link Direto · {activeInstaTheme.name}
                  </div>
                  <div
                    className="mt-1 truncate text-base font-bold"
                    style={{ color: activeInstaTheme.headlineColor }}
                  >
                    {instagramDisplayHandle || '@suaigreja'}
                  </div>
                  {instagramUrl && (
                    <a
                      href={instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 inline-flex max-w-full items-center gap-1 truncate text-xs underline-offset-2 hover:underline"
                      style={{ color: activeInstaTheme.subtitleColor }}
                    >
                      <span className="truncate">{instagramUrl}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!instagramUrl}
                      onClick={onProjectInstagram}
                      className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-pink-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-pink-500 disabled:opacity-45"
                    >
                      <Tv className="h-3.5 w-3.5" />
                      {isInstagramLive ? 'Tela Instagram No Ar' : 'Projetar Instagram'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Instagram Form Fields */}
          <div className="mt-5 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs text-studio-muted">
                @ da Igreja no Instagram (ou cole o link completo do perfil)
              </label>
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
              <label className="mb-1 block text-xs text-studio-muted">Título na tela</label>
              <input
                type="text"
                value={instagramConfig.headline}
                onChange={(e) => onUpdateInstagramConfig({ headline: e.target.value })}
                placeholder="Siga a nossa Igreja"
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-pink-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-studio-muted">Subtítulo</label>
              <input
                type="text"
                value={instagramConfig.subtitle}
                onChange={(e) => onUpdateInstagramConfig({ subtitle: e.target.value })}
                placeholder="Aponte a câmera do celular e acompanhe nosso perfil no Instagram"
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-pink-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-studio-muted">
                Texto abaixo do @ (opcional)
              </label>
              <input
                type="text"
                value={instagramConfig.ctaText}
                onChange={(e) => onUpdateInstagramConfig({ ctaText: e.target.value })}
                placeholder="Agenda da semana · Fotos · Avisos · Transmissões"
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-pink-500 focus:outline-none"
              />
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
      </div>
    </div>
  );
}
