import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  FileText,
  Film,
  Image as ImageIcon,
  ListPlus,
  Loader2,
  Pause,
  Play,
  Presentation,
  QrCode,
  Repeat,
  RotateCcw,
  Trash2,
  Tv,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import {
  importImageSermonDeck,
  importPdfSermonDeck,
  type ImportProgress,
} from '../../lib/pdfDeckImporter';
import { buildPixBrCode } from '../../lib/pixBrCode';
import type {
  LiveOutputState,
  MediaFitMode,
  PixOfferConfig,
  PresentationMediaItem,
  SermonDeck,
} from '../../types/worship';

interface MediaPixWorkspaceProps {
  mediaItems: PresentationMediaItem[];
  sermonDecks: SermonDeck[];
  selectedDeckId: string | null;
  pixConfig: PixOfferConfig;
  liveState: LiveOutputState;
  onSelectDeck: (deckId: string) => void;
  onSermonDeckImported: (deck: SermonDeck) => void;
  onUpdateSermonDeckFit: (deckId: string, fit: MediaFitMode) => void;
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
  onAddMediaToService: (item: PresentationMediaItem) => void;
  onUpdateLiveVideoControl: (
    patch: Partial<{ playing: boolean; muted: boolean; loop: boolean; restart: boolean }>
  ) => void;
  onUpdatePixConfig: (patch: Partial<PixOfferConfig>) => void;
  onProjectPix: () => void;
  onAddPixToService: () => void;
}

function SermonSlideThumb({
  mediaId,
  index,
  label,
  fit,
  isLive,
  onClick,
}: {
  mediaId: string;
  index: number;
  label: string;
  fit: MediaFitMode;
  isLive: boolean;
  onClick: () => void;
}) {
  const { url } = useCustomMediaUrl(mediaId);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group overflow-hidden rounded-lg border text-left transition-all ${
        isLive
          ? 'border-blue-500 ring-1 ring-blue-500/45 bg-blue-600/15'
          : 'border-[#222B36] bg-[#0D1117] hover:border-[#364457]'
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
          <div className="flex h-full w-full items-center justify-center text-[#64748B]">
            <Presentation className="h-5 w-5" />
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2.5 pb-1.5 pt-5 text-[11px]">
          <span className="font-mono font-semibold text-white tabular-nums">
            {String(index + 1).padStart(2, '0')}
          </span>
          {isLive && (
            <span className="font-bold uppercase tracking-wider text-blue-300">No Ar</span>
          )}
        </div>
      </div>
    </button>
  );
}

function MediaThumbnailCard({
  item,
  isLive,
  onProject,
  onToggleFit,
  onToggleCarousel,
  onAddToService,
  onDelete,
}: {
  item: PresentationMediaItem;
  isLive: boolean;
  onProject: () => void;
  onToggleFit: () => void;
  onToggleCarousel: () => void;
  onAddToService: () => void;
  onDelete: () => void;
}) {
  const { url } = useCustomMediaUrl(item.id);

  return (
    <div
      className={`overflow-hidden rounded-xl border transition-all ${
        isLive
          ? 'border-blue-500/80 bg-blue-600/12 ring-1 ring-blue-500/30'
          : 'border-[#222B36] bg-[#0D1117] hover:border-[#334155]'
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
        {url ? (
          item.kind === 'video' ? (
            <video
              src={url}
              muted
              playsInline
              preload="metadata"
              className={`h-full w-full ${item.fit === 'cover' ? 'object-cover' : 'object-contain'}`}
            />
          ) : (
            <img
              src={url}
              alt={item.name}
              className={`h-full w-full ${item.fit === 'cover' ? 'object-cover' : 'object-contain'}`}
            />
          )
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[#64748B]">
            {item.kind === 'video' ? (
              <Film className="h-6 w-6" />
            ) : (
              <ImageIcon className="h-6 w-6" />
            )}
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 pb-2 pt-6 text-[11px]">
          <span className="font-medium text-white/90">
            {item.kind === 'video' ? 'Vídeo' : 'Imagem'} ·{' '}
            {item.fit === 'cover' ? 'Preencher' : 'Conter'}
          </span>
          {isLive && (
            <span className="font-bold uppercase tracking-wider text-blue-300">No Ar</span>
          )}
        </div>
      </div>

      <div className="p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="truncate text-xs font-semibold text-white" title={item.name}>
            {item.name}
          </div>
          <button
            type="button"
            onClick={onDelete}
            title="Remover mídia"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#64748B] hover:bg-[#171E27] hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onProject}
            className={`flex h-7 items-center gap-1 whitespace-nowrap rounded-md px-2.5 text-[11px] font-semibold transition-colors ${
              isLive
                ? 'bg-blue-600 text-white'
                : 'bg-blue-600/20 text-blue-300 hover:bg-blue-600 hover:text-white'
            }`}
          >
            <Tv className="h-3 w-3" />
            {isLive ? 'No Projetor' : 'Projetar'}
          </button>

          <button
            type="button"
            onClick={onToggleFit}
            title="Alternar entre Conter (sem cortes) e Preencher tela"
            className="h-7 whitespace-nowrap rounded-md border border-[#222B36] bg-[#11161D] px-2 text-[11px] text-[#CBD5E1] hover:bg-[#171E27] hover:text-white"
          >
            {item.fit === 'cover' ? 'Preencher' : 'Conter'}
          </button>

          {item.kind === 'image' && (
            <button
              type="button"
              onClick={onToggleCarousel}
              title="Incluir esta imagem no carrossel automático pré-culto"
              className={`h-7 whitespace-nowrap rounded-md border px-2 text-[11px] transition-colors ${
                item.includeInCarousel
                  ? 'border-blue-500/50 bg-blue-500/15 text-blue-300'
                  : 'border-[#222B36] bg-[#11161D] text-[#8A96A6] hover:text-white'
              }`}
            >
              {item.includeInCarousel ? 'No Carrossel' : '+ Carrossel'}
            </button>
          )}

          <button
            type="button"
            onClick={onAddToService}
            title="Adicionar ao roteiro do culto"
            className="ml-auto flex h-7 w-7 items-center justify-center rounded-md border border-[#222B36] bg-[#11161D] text-[#8A96A6] hover:bg-[#171E27] hover:text-blue-400"
          >
            <ListPlus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function MediaPixWorkspace({
  mediaItems,
  sermonDecks,
  selectedDeckId,
  pixConfig,
  liveState,
  onSelectDeck,
  onSermonDeckImported,
  onUpdateSermonDeckFit,
  onDeleteSermonDeck,
  onProjectSermonSlide,
  onAddSermonDeckToService,
  onUploadPresentationMedia,
  onUpdatePresentationMedia,
  onDeletePresentationMedia,
  onProjectMedia,
  onAddMediaToService,
  onUpdateLiveVideoControl,
  onUpdatePixConfig,
  onProjectPix,
  onAddPixToService,
}: MediaPixWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const sermonImagesInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string | null>(null);
  const [deckImportProgress, setDeckImportProgress] = useState<ImportProgress | null>(null);
  const [deckError, setDeckError] = useState<string | null>(null);

  const activeDeck =
    sermonDecks.find((d) => d.id === selectedDeckId) ?? sermonDecks[0] ?? null;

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

  return (
    <div className="h-full min-h-0 flex-1 overflow-y-auto bg-[#090C10] p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Top Full-Width Section: Sermon Slides (PDF or Multi-Image Decks) */}
        <section className="rounded-xl border border-[#222B36] bg-[#11161D] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Presentation className="h-4 w-4 text-blue-400" />
                <h2 className="text-base font-semibold text-white">
                  Slides de Pregação (PDF ou Imagens)
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-[#8A96A6]">
                Importe a pregação em PDF ou selecione várias imagens. Navegue pelas setas ↑/↓ ou pelo Controle Remoto Wi-Fi.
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
                className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#222B36] bg-[#171E27] px-3.5 text-xs font-medium text-[#E2E8F0] transition-colors hover:bg-[#1F2937] hover:text-white disabled:opacity-60"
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
              <div className="flex items-center justify-between text-xs text-blue-200">
                <span>{deckImportProgress.label}</span>
                <span className="font-mono tabular-nums">
                  {Math.round(
                    (deckImportProgress.current / Math.max(1, deckImportProgress.total)) * 100
                  )}
                  %
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#090C10]">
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
            <div className="mt-4 rounded-lg border border-dashed border-[#2C3747] bg-[#090C10] px-5 py-6 text-center text-xs text-[#8A96A6]">
              Nenhuma apresentação importada ainda. Clique em <strong className="text-white">Importar PDF</strong> ou <strong className="text-white">Importar Imagens</strong> para preparar os slides da mensagem.
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {/* Saved Decks Strip */}
              <div className="flex flex-wrap items-center gap-2">
                {sermonDecks.map((deck) => {
                  const selected = activeDeck?.id === deck.id;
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
                          : 'border-[#222B36] bg-[#0D1117] text-[#CBD5E1] hover:bg-[#171E27]'
                      }`}
                    >
                      <span className="max-w-[200px] truncate">{deck.name}</span>
                      <span className="font-mono text-[11px] text-[#8A96A6] tabular-nums">
                        {deck.slides.length}
                      </span>
                      {isDeckLive && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                          No Ar
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Active Deck Controls + Slide Thumbnail Grid */}
              {activeDeck && (
                <div className="rounded-xl border border-[#222B36] bg-[#090C10] p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-white">
                        {activeDeck.name}
                      </div>
                      <div className="text-[11px] text-[#8A96A6] tabular-nums">
                        {activeDeck.source === 'pdf' ? 'PDF convertido offline' : 'Sequência de imagens'} ·{' '}
                        {activeDeck.slides.length}{' '}
                        {activeDeck.slides.length === 1 ? 'slide' : 'slides'}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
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
                        className="h-8 whitespace-nowrap rounded-lg border border-[#222B36] bg-[#11161D] px-2.5 text-xs text-[#CBD5E1] hover:text-white"
                      >
                        {activeDeck.fit === 'cover' ? 'Preencher' : 'Conter'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddSermonDeckToService(activeDeck)}
                        title="Adicionar apresentação ao roteiro do culto"
                        className="flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-[#222B36] bg-[#11161D] px-2.5 text-xs text-[#CBD5E1] hover:text-white"
                      >
                        <ListPlus className="h-3.5 w-3.5" />
                        Roteiro
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteSermonDeck(activeDeck.id)}
                        title="Excluir apresentação"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#222B36] bg-[#11161D] text-[#8A96A6] hover:text-rose-400"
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
                          label={sl.label}
                          fit={activeDeck.fit}
                          isLive={isLive}
                          onClick={() => onProjectSermonSlide(activeDeck, idx)}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Full-Screen Media Gallery (Images & Announcement Videos) */}
        <section
          className={`rounded-xl border bg-[#11161D] p-5 transition-colors xl:col-span-7 ${
            dragging ? 'border-blue-500 bg-blue-950/20' : 'border-[#222B36]'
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
              <h2 className="text-base font-semibold text-white">
                Galeria de Imagens & Vídeos (Tela Cheia)
              </h2>
              <p className="mt-0.5 text-xs text-[#8A96A6]">
                Projete artes de avisos, banners de eventos ou vídeos com som no telão. Tudo fica salvo offline no computador.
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
                <span className="font-semibold text-blue-300">Vídeo no Projetor</span>
                <span className="mx-1.5 text-[#64748B]">·</span>
                <span className="truncate text-white">{activeLiveVideo.name}</span>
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
                  className="flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-[#222B36] bg-[#0D1117] px-2.5 text-xs text-white hover:bg-[#171E27]"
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
                      ? 'border-blue-500/50 bg-blue-600/20 text-blue-200'
                      : 'border-[#222B36] bg-[#0D1117] text-[#8A96A6] hover:text-white'
                  }`}
                >
                  <Repeat className="h-3 w-3" />
                  Loop
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateLiveVideoControl({ restart: true, playing: true })}
                  title="Voltar ao início"
                  className="flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-[#222B36] bg-[#0D1117] px-2.5 text-xs text-[#CBD5E1] hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reiniciar
                </button>
              </div>
            </div>
          )}

          {mediaItems.length === 0 ? (
            <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#2C3747] bg-[#090C10] px-6 py-12 text-center">
              <ImageIcon className="h-8 w-8 text-[#64748B]" />
              <p className="mt-3 text-sm font-medium text-white">
                Arraste imagens ou vídeos de avisos para cá
              </p>
              <p className="mt-1 max-w-md text-xs text-[#8A96A6]">
                Ideal para banners de conferência, retiros, avisos visuais do culto e vídeos de testemunho em MP4 ou WebM.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 flex h-9 items-center gap-1.5 rounded-lg border border-[#222B36] bg-[#171E27] px-4 text-xs font-medium text-white hover:bg-[#1F2937]"
              >
                <Upload className="h-3.5 w-3.5" />
                Selecionar arquivos do computador
              </button>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {mediaItems.map((item) => {
                const isLive =
                  liveState.content.kind === 'media' &&
                  liveState.content.mediaId === item.id &&
                  !liveState.logoMode &&
                  !liveState.countdown.active;
                return (
                  <MediaThumbnailCard
                    key={item.id}
                    item={item}
                    isLive={isLive}
                    onProject={() => onProjectMedia(item)}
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
        </section>

        {/* Right: Official PIX Offering Screen Configurator */}
        <section className="rounded-xl border border-[#222B36] bg-[#11161D] p-5 xl:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-blue-400" />
                <h2 className="text-base font-semibold text-white">Dízimos e Ofertas (PIX)</h2>
              </div>
              <p className="mt-0.5 text-xs text-[#8A96A6]">
                Gera QR Code oficial do Banco Central (BR Code) 100% offline para qualquer aplicativo bancário.
              </p>
            </div>
          </div>

          {/* Live QR Preview Strip */}
          <div className="mt-4 flex items-center gap-4 rounded-xl border border-[#222B36] bg-[#090C10] p-3.5">
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-white p-1.5">
              {qrPreviewUrl ? (
                <img src={qrPreviewUrl} alt="Prévia QR Code PIX" className="h-full w-full" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-center text-[10px] text-slate-500">
                  Informe a chave
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-400">
                QR Code Validado · CRC16
              </div>
              <div className="mt-1 truncate font-mono text-xs font-semibold text-white tabular-nums">
                {pixConfig.pixKey || 'Sem chave configurada'}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-[#8A96A6]">
                {pixConfig.merchantName} · {pixConfig.merchantCity}
              </div>
              <div className="mt-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onProjectPix}
                  className={`flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                    isPixLive
                      ? 'bg-blue-600 text-white'
                      : 'bg-blue-600 text-white hover:bg-blue-500'
                  }`}
                >
                  <Tv className="h-3.5 w-3.5" />
                  {isPixLive ? 'Tela PIX No Ar' : 'Projetar Tela PIX'}
                </button>
                <button
                  type="button"
                  onClick={onAddPixToService}
                  title="Adicionar tela PIX ao roteiro do culto"
                  className="flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-[#222B36] bg-[#171E27] px-2.5 text-xs text-[#CBD5E1] hover:text-white"
                >
                  <ListPlus className="h-3.5 w-3.5" />
                  Roteiro
                </button>
              </div>
            </div>
          </div>

          {/* PIX Form Fields */}
          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs text-[#8A96A6]">
                Chave PIX (CNPJ, E-mail, Telefone +55 ou Chave Aleatória)
              </label>
              <input
                type="text"
                value={pixConfig.pixKey}
                onChange={(e) => onUpdatePixConfig({ pixKey: e.target.value })}
                placeholder="Ex: 12.345.678/0001-90 ou pix@suaigreja.org"
                className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-3 font-mono text-xs text-white placeholder-[#64748B] focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-[#8A96A6]">Nome do recebedor</label>
                <input
                  type="text"
                  maxLength={25}
                  value={pixConfig.merchantName}
                  onChange={(e) => onUpdatePixConfig({ merchantName: e.target.value })}
                  placeholder="IGREJA BATISTA CENTRAL"
                  className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-xs text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#8A96A6]">Cidade</label>
                <input
                  type="text"
                  maxLength={15}
                  value={pixConfig.merchantCity}
                  onChange={(e) => onUpdatePixConfig({ merchantCity: e.target.value })}
                  placeholder="SAO PAULO"
                  className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-xs text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#8A96A6]">Título na tela</label>
              <input
                type="text"
                value={pixConfig.headline}
                onChange={(e) => onUpdatePixConfig({ headline: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-xs text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#8A96A6]">Subtítulo</label>
              <input
                type="text"
                value={pixConfig.subtitle}
                onChange={(e) => onUpdatePixConfig({ subtitle: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-xs text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#8A96A6]">
                Dados bancários opcionais (Agência / Conta)
              </label>
              <input
                type="text"
                value={pixConfig.bankInfo}
                onChange={(e) => onUpdatePixConfig({ bankInfo: e.target.value })}
                placeholder="Banco · Agência · Conta Corrente"
                className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-xs text-white placeholder-[#64748B] focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#8A96A6]">Versículo de oferta</label>
              <textarea
                rows={2}
                value={pixConfig.verseText}
                onChange={(e) => onUpdatePixConfig({ verseText: e.target.value })}
                className="w-full resize-none rounded-lg border border-[#222B36] bg-[#090C10] p-2.5 text-xs text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
        </section>
        </div>
      </div>
    </div>
  );
}
