import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Edit3,
  Globe,
  GripVertical,
  LayoutGrid,
  Lightbulb,
  List,
  ListPlus,
  Minus,
  Palette,
  Pencil,
  Plus,
  Search,
  Share2,
  Sparkles,
  Star,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { getThemeById } from '../../data/themes';
import { useFavorites } from '../../hooks/useFavorites';
import { importSongFiles } from '../../lib/songImporter';
import {
  getFreeEditorialSlot,
  inferSongSlideDensity,
  parseKineticSlide,
  type SongSlideDensity,
} from '../../lib/typographyEngine';
import { resolveSongSectionSceneId } from '../../lib/dmxSongCue';
import { matchSongByQuery } from '../../lib/songSearch';
import {
  BackgroundPickerModal,
  CustomMediaThumbnail,
  ThemePresetArtwork,
} from './BackgroundVisualPreview';
import type {
  CustomMediaBg,
  LiveOutputState,
  ServiceItem,
  SlideAlignment,
  Song,
  SongSlide,
  TypographyStyle,
  WorshipService,
} from '../../types/worship';

interface SongsWorkspaceProps {
  songs: Song[];
  services: WorshipService[];
  activeServiceId: string;
  selectedSongId: string;
  liveState: LiveOutputState;
  customMedia: CustomMediaBg[];
  onSelectSong: (songId: string) => void;
  onSelectService: (serviceId: string) => void;
  onCreateService: (name: string, date: string) => void;
  onDuplicateService: (serviceId: string) => void;
  onUpdateServiceMeta: (serviceId: string, patch: { name?: string; date?: string; notes?: string }) => void;
  onDeleteService: (serviceId: string) => void;
  onOpenShareService: (serviceId: string) => void;
  onExportFullBackup: () => void;
  onImportFullBackup: (rawJson: string) => string;
  onProjectSlide: (song: Song, slideIndex: number) => void;
  onUpdateSlideStyle: (
    songId: string,
    slideId: string,
    patch: { emphasisIndex?: number; alignment?: SlideAlignment }
  ) => void;
  onUpdateSlideText: (songId: string, slideId: string, newText: string) => void;
  onUpdateSongVisuals: (
    songId: string,
    patch: {
      themeId?: string;
      customMediaId?: string | null;
      typographyStyle?: TypographyStyle;
      dmxSceneId?: string | undefined;
    }
  ) => void;
  dmxScenes?: Array<{ id: string; name: string; accentHex: string }>;
  onOpenAiDmxForSong?: (songId: string) => void;
  onOpenOnlineSearch: (initialQuery?: string) => void;
  onOpenNewSong: () => void;
  onEditSong: (song: Song) => void;
  onDeleteSong: (songId: string) => void;
  onImportBatchSongs: (newSongs: Song[]) => void;
  onAddToService: (song: Song) => void;
  onRemoveFromService: (serviceItemId: string) => void;
  onMoveServiceItem: (serviceItemId: string, direction: -1 | 1) => void;
  onOpenServiceItem: (item: ServiceItem) => void;
  onUpdateServiceItemScene?: (serviceItemId: string, dmxSceneId: string | undefined) => void;
  onTransposeSong?: (songId: string, semitones: number) => void;
  onReorderSlides?: (songId: string, fromIndex: number, toIndex: number) => void;
  onDuplicateSlide?: (songId: string, slideId: string) => void;
  onDeleteSlide?: (songId: string, slideId: string) => void;
  onAddSlide?: (songId: string, section?: string) => string;
  onRegroupSong?: (songId: string, density: SongSlideDensity) => void;
  isBasicMode?: boolean;
  showImportAndBackup?: boolean;
  showServiceDuplicateShare?: boolean;
  showSongVisualBar?: boolean;
  showSlideEditing?: boolean;
  showChords?: boolean;
  showSlideInspector?: boolean;
}

const TYPOGRAPHY_LABELS: { id: TypographyStyle; label: string }[] = [
  { id: 'editorial', label: 'Editorial (Sans + Serifa)' },
  { id: 'editorial-pulse', label: 'Editorial Pulsante (Sans + Serifa)' },
  { id: 'editorial-pulse-free', label: 'Editorial Pulsante Livre (Tela Toda)' },
  { id: 'minimal', label: 'Minimalista' },
  { id: 'cinema', label: 'Cinematográfico' },
  { id: 'bold', label: 'Impacto LED' },
  { id: 'script', label: 'Manuscrito Adoração' },
  { id: 'outline', label: 'Contorno Moderno (Outline)' },
  { id: 'classic', label: 'Clássico Solene' },
  { id: 'highlight', label: 'Faixa Luminosa' },
];

function formatBrDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function SongsWorkspace({
  songs,
  services,
  activeServiceId,
  selectedSongId,
  liveState,
  customMedia,
  onSelectSong,
  onSelectService,
  onCreateService,
  onDuplicateService,
  onUpdateServiceMeta,
  onDeleteService,
  onOpenShareService,
  onExportFullBackup,
  onImportFullBackup,
  onProjectSlide,
  onUpdateSlideStyle,
  onUpdateSlideText,
  onUpdateSongVisuals,
  dmxScenes = [],
  onOpenAiDmxForSong,
  onOpenOnlineSearch,
  onOpenNewSong,
  onEditSong,
  onDeleteSong,
  onImportBatchSongs,
  onAddToService,
  onRemoveFromService,
  onMoveServiceItem,
  onOpenServiceItem,
  onUpdateServiceItemScene,
  onTransposeSong,
  onReorderSlides,
  onDuplicateSlide,
  onDeleteSlide,
  onAddSlide,
  onRegroupSong,
  isBasicMode = false,
  showImportAndBackup,
  showServiceDuplicateShare,
  showSongVisualBar,
  showSlideEditing,
  showChords,
  showSlideInspector,
}: SongsWorkspaceProps) {
  const canImportAndBackup = showImportAndBackup ?? !isBasicMode;
  const canDuplicateShare = showServiceDuplicateShare ?? !isBasicMode;
  const canShowVisualBar = showSongVisualBar ?? !isBasicMode;
  const canEditSlides = showSlideEditing ?? !isBasicMode;
  const canShowChords = false;
  void showChords;
  void onTransposeSong;
  const canShowInspector = showSlideInspector ?? !isBasicMode;
  const [listMode, setListMode] = useState<'songs' | 'service'>('songs');
  const [deckView, setDeckView] = useState<'list' | 'grid'>(() => {
    try {
      return localStorage.getItem('lumina_song_deck_view') === 'grid' ? 'grid' : 'list';
    } catch {
      return 'list';
    }
  });
  const [blockSize, setBlockSize] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('lumina_song_block_size'));
      return saved >= 1 && saved <= 5 ? Math.round(saved) : 3;
    } catch {
      return 3;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('lumina_song_deck_view', deckView);
    } catch {
      // ignore storage quota errors
    }
  }, [deckView]);
  useEffect(() => {
    try {
      localStorage.setItem('lumina_song_block_size', String(blockSize));
    } catch {
      // ignore storage quota errors
    }
  }, [blockSize]);
  const [search, setSearch] = useState('');
  const [onlyFavoriteSongs, setOnlyFavoriteSongs] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragSlideIndex, setDragSlideIndex] = useState<number | null>(null);
  const [dragOverSlideIndex, setDragOverSlideIndex] = useState<number | null>(null);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [draftSlideText, setDraftSlideText] = useState('');
  const [creatingService, setCreatingService] = useState(false);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceDate, setNewServiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [editingServiceMeta, setEditingServiceMeta] = useState(false);
  const [editServiceName, setEditServiceName] = useState('');
  const [editServiceDate, setEditServiceDate] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const slideElementRefs = useRef<Map<string, HTMLElement>>(new Map());

  const { favorites, toggleSongFavorite } = useFavorites();
  const favoriteSongSet = useMemo(() => new Set(favorites.songs), [favorites.songs]);

  const activeService = useMemo(
    () => services.find((s) => s.id === activeServiceId) ?? services[0],
    [services, activeServiceId]
  );
  const serviceOrder = activeService?.items ?? [];

  const selectedSong = useMemo(
    () => songs.find((s) => s.id === selectedSongId) ?? songs[0] ?? null,
    [songs, selectedSongId]
  );

  const currentSongDensity: SongSlideDensity = useMemo(
    () =>
      selectedSong
        ? inferSongSlideDensity(selectedSong.slides, selectedSong.slideDensity)
        : 'short',
    [selectedSong]
  );

  const blockScaleMeta = useMemo(() => {
    switch (blockSize) {
      case 1:
        return {
          label: 'Mini',
          minWidthPx: 120,
          gapPx: 8,
          cardPadPx: 8,
          cardFontPx: 10,
          cardClamp: 2,
          listPadY: 6,
          listPadX: 12,
          listFontPx: 12,
          listEmphasisPx: 14,
          showFooter: false,
          showActions: false,
        };
      case 2:
        return {
          label: 'Pequeno',
          minWidthPx: 162,
          gapPx: 10,
          cardPadPx: 10,
          cardFontPx: 11.5,
          cardClamp: 3,
          listPadY: 8,
          listPadX: 14,
          listFontPx: 13.5,
          listEmphasisPx: 16,
          showFooter: false,
          showActions: true,
        };
      case 4:
        return {
          label: 'Grande',
          minWidthPx: 290,
          gapPx: 14,
          cardPadPx: 16,
          cardFontPx: 15,
          cardClamp: 4,
          listPadY: 16,
          listPadX: 20,
          listFontPx: 17,
          listEmphasisPx: 21,
          showFooter: true,
          showActions: true,
        };
      case 5:
        return {
          label: 'Amplo',
          minWidthPx: 375,
          gapPx: 16,
          cardPadPx: 20,
          cardFontPx: 18,
          cardClamp: 5,
          listPadY: 20,
          listPadX: 24,
          listFontPx: 20,
          listEmphasisPx: 24,
          showFooter: true,
          showActions: true,
        };
      default:
        return {
          label: 'Médio',
          minWidthPx: 218,
          gapPx: 12,
          cardPadPx: 13,
          cardFontPx: 13,
          cardClamp: 4,
          listPadY: 12,
          listPadX: 16,
          listFontPx: 15,
          listEmphasisPx: 18,
          showFooter: true,
          showActions: true,
        };
    }
  }, [blockSize]);

  const favoriteSongCount = useMemo(
    () => songs.filter((s) => favoriteSongSet.has(s.id)).length,
    [songs, favoriteSongSet]
  );

  const filteredSongMatches = useMemo(() => {
    const hasQuery = Boolean(search.trim());
    const matches: Array<{
      song: Song;
      score: number;
      matchedBy: 'title' | 'artist' | 'lyrics';
      matchedSnippet?: string;
    }> = [];
    for (const s of songs) {
      if (onlyFavoriteSongs && !favoriteSongSet.has(s.id)) continue;
      if (!hasQuery) {
        matches.push({ song: s, score: 1, matchedBy: 'title' });
        continue;
      }
      const res = matchSongByQuery(s, search);
      if (res.matched) {
        matches.push({
          song: s,
          score: res.score,
          matchedBy: res.matchedBy,
          matchedSnippet: res.matchedSnippet,
        });
      }
    }
    return matches.sort((a, b) => {
      const aFav = favoriteSongSet.has(a.song.id) ? 1 : 0;
      const bFav = favoriteSongSet.has(b.song.id) ? 1 : 0;
      if (bFav !== aFav) return bFav - aFav;
      return b.score - a.score;
    });
  }, [songs, search, onlyFavoriteSongs, favoriteSongSet]);

  const filteredSongs = useMemo(
    () => filteredSongMatches.map((entry) => entry.song),
    [filteredSongMatches]
  );

  const liveSlideId =
    liveState.content.kind === 'song' && liveState.content.songId === selectedSong?.id
      ? liveState.content.slide.id
      : null;

  const songSections = useMemo(() => {
    if (!selectedSong) return [];
    const result: Array<{ label: string; firstIndex: number; slideIds: Set<string> }> = [];
    const byKey = new Map<string, { label: string; firstIndex: number; slideIds: Set<string> }>();
    selectedSong.slides.forEach((sl, idx) => {
      const label = sl.section?.trim() || `Slide ${idx + 1}`;
      const key = label.toLowerCase();
      const existing = byKey.get(key);
      if (existing) {
        existing.slideIds.add(sl.id);
      } else {
        const entry = { label, firstIndex: idx, slideIds: new Set([sl.id]) };
        byKey.set(key, entry);
        result.push(entry);
      }
    });
    return result;
  }, [selectedSong]);

  useEffect(() => {
    if (!liveSlideId) return;
    const node = slideElementRefs.current.get(liveSlideId);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [liveSlideId, deckView]);

  const activeInspectIndex = useMemo(() => {
    if (!selectedSong) return 0;
    if (liveState.content.kind === 'song' && liveState.content.songId === selectedSong.id) {
      return liveState.content.slideIndex;
    }
    return 0;
  }, [selectedSong, liveState.content]);

  const inspectedSlide = selectedSong?.slides[activeInspectIndex] ?? null;
  const inspectedLayout = inspectedSlide
    ? parseKineticSlide(inspectedSlide, activeInspectIndex)
    : null;

  const resolvedSongTheme = useMemo(() => {
    const targetThemeId = selectedSong?.themeId || liveState.settings.themeId;
    return getThemeById(targetThemeId);
  }, [selectedSong?.themeId, liveState.settings.themeId]);

  const resolvedTypographyStyle: TypographyStyle =
    selectedSong?.typographyStyle ?? liveState.settings.typographyStyle ?? 'editorial';

  const [showBgPicker, setShowBgPicker] = useState(false);

  const currentBgValue = useMemo(() => {
    if (!selectedSong) return '__global__';
    if (selectedSong.customMediaId) return `media:${selectedSong.customMediaId}`;
    if (selectedSong.themeId) return `theme:${selectedSong.themeId}`;
    return '__global__';
  }, [selectedSong]);

  const currentBgMeta = useMemo(() => {
    if (!selectedSong || currentBgValue === '__global__') {
      const globalMedia = liveState.settings.customMediaId
        ? customMedia.find((m) => m.id === liveState.settings.customMediaId) ?? null
        : null;
      return {
        label: 'Usar fundo global',
        theme: getThemeById(liveState.settings.themeId),
        mediaItem: globalMedia,
      };
    }
    if (selectedSong.customMediaId) {
      const mediaItem = customMedia.find((m) => m.id === selectedSong.customMediaId) ?? null;
      return {
        label: mediaItem ? mediaItem.name : 'Mídia local',
        theme: resolvedSongTheme,
        mediaItem,
      };
    }
    return {
      label: resolvedSongTheme.name,
      theme: resolvedSongTheme,
      mediaItem: null,
    };
  }, [
    selectedSong,
    currentBgValue,
    liveState.settings.customMediaId,
    liveState.settings.themeId,
    customMedia,
    resolvedSongTheme,
  ]);

  const handleSongBgChange = (value: string) => {
    if (!selectedSong) return;
    if (value === '__global__') {
      onUpdateSongVisuals(selectedSong.id, {
        themeId: undefined,
        customMediaId: undefined,
      });
    } else if (value.startsWith('media:')) {
      const mediaId = value.slice('media:'.length);
      onUpdateSongVisuals(selectedSong.id, {
        customMediaId: mediaId,
        themeId: undefined,
      });
    } else if (value.startsWith('theme:')) {
      const themeId = value.slice('theme:'.length);
      onUpdateSongVisuals(selectedSong.id, {
        themeId,
        customMediaId: null,
      });
    }
  };

  const handleSongTypographyChange = (value: string) => {
    if (!selectedSong) return;
    onUpdateSongVisuals(selectedSong.id, {
      typographyStyle: value === '__global__' ? undefined : (value as TypographyStyle),
    });
  };

  const handleSongDmxSceneChange = (value: string) => {
    if (!selectedSong) return;
    onUpdateSongVisuals(selectedSong.id, {
      dmxSceneId: value === '__none__' ? undefined : value,
    });
  };

  const startInlineEdit = (slide: SongSlide) => {
    setEditingSlideId(slide.id);
    setDraftSlideText(slide.text);
  };

  const cancelInlineEdit = () => {
    setEditingSlideId(null);
    setDraftSlideText('');
  };

  const commitInlineEdit = () => {
    if (!selectedSong || !editingSlideId) return;
    const cleaned = draftSlideText.replace(/\s+/g, ' ').trim();
    if (cleaned) {
      onUpdateSlideText(selectedSong.id, editingSlideId, cleaned);
    }
    setEditingSlideId(null);
    setDraftSlideText('');
  };

  const handleFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    // Support restoring a full Lumina Worship v3 church backup JSON directly
    if (fileArray.length === 1 && fileArray[0].name.toLowerCase().endsWith('.json')) {
      try {
        const raw = await fileArray[0].text();
        if (raw.includes('"lumina-worship-backup"')) {
          const msg = onImportFullBackup(raw);
          setImportFeedback(msg);
          window.setTimeout(() => setImportFeedback(null), 5000);
          return;
        }
      } catch {
        // fall back to standard song importer
      }
    }

    const result = await importSongFiles(files);
    if (result.songs.length > 0) {
      onImportBatchSongs(result.songs);
      setImportFeedback(
        `${result.songs.length} ${result.songs.length === 1 ? 'música importada' : 'músicas importadas'} com sucesso.`
      );
    } else if (result.errors.length > 0) {
      setImportFeedback(result.errors[0]);
    } else {
      setImportFeedback('Nenhuma letra válida encontrada nos arquivos selecionados.');
    }
    window.setTimeout(() => setImportFeedback(null), 5000);
  };

  const hasLinkedVisuals = Boolean(
    selectedSong &&
      (selectedSong.themeId ||
        selectedSong.customMediaId ||
        selectedSong.typographyStyle ||
        selectedSong.dmxSceneId)
  );

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden">
      {/* Left Library / Service Order Pane */}
      <div
        className={`flex w-[252px] xl:w-[296px] shrink-0 flex-col border-r border-studio-border bg-studio-panel transition-colors ${
          isDragging ? 'bg-blue-950/30' : ''
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files.length > 0) {
            void handleFiles(e.dataTransfer.files);
          }
        }}
      >
        {/* Mode Switcher */}
        <div className="border-b border-studio-border p-3">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-studio-bg p-1">
            <button
              type="button"
              onClick={() => setListMode('songs')}
              className={`h-8 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                listMode === 'songs'
                  ? 'bg-studio-elevated text-studio-text'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              Acervo ({songs.length})
            </button>
            <button
              type="button"
              onClick={() => setListMode('service')}
              className={`h-8 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                listMode === 'service'
                  ? 'bg-studio-elevated text-studio-text'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              Cultos ({services.length})
            </button>
          </div>

          {listMode === 'songs' ? (
            <>
              {/* Search + Favorites Filter */}
              <div className="mt-2.5 flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-studio-subtle" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && search.trim().length >= 2 && filteredSongs.length === 0) {
                        e.preventDefault();
                        onOpenOnlineSearch(search.trim());
                      }
                    }}
                    placeholder="Buscar música, cantor ou trecho..."
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg pl-8 pr-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setOnlyFavoriteSongs((v) => !v)}
                  title={onlyFavoriteSongs ? 'Mostrar todas as músicas' : 'Filtrar só músicas favoritas'}
                  aria-pressed={onlyFavoriteSongs}
                  className={`flex h-9 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                    onlyFavoriteSongs
                      ? 'border-amber-500/60 bg-amber-500/20 text-amber-900 dark:text-amber-200'
                      : 'border-studio-border bg-studio-bg text-studio-muted hover:text-amber-700 dark:text-amber-300'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      onlyFavoriteSongs || favoriteSongCount > 0
                        ? 'fill-amber-400 text-amber-400'
                        : ''
                    }`}
                  />
                  {favoriteSongCount > 0 && (
                    <span className="font-mono text-[11px] tabular-nums">{favoriteSongCount}</span>
                  )}
                </button>
              </div>

              {/* Primary Acquisition Bar */}
              <div className="mt-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenOnlineSearch(search.trim() || undefined)}
                  className="flex h-8 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
                >
                  <Globe className="h-3.5 w-3.5" />
                  Buscar Letras Online
                </button>
                <button
                  type="button"
                  onClick={onOpenNewSong}
                  title="Nova música manual ou colar letra"
                  className="flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-studio-border bg-studio-elevated px-2.5 text-xs font-medium text-studio-body transition-colors hover:bg-studio-hover"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nova
                </button>
              </div>

              {/* Batch Import / Full Church Backup Row (Advanced Mode) */}
              {canImportAndBackup && (
                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-studio-muted">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Importar letras (.txt, .xml, .sng) ou restaurar backup completo (.json)"
                    className="flex items-center gap-1 transition-colors hover:text-blue-400"
                  >
                    <Upload className="h-3 w-3" />
                    Importar / Restaurar
                  </button>
                  <button
                    type="button"
                    onClick={onExportFullBackup}
                    title="Abrir Configurações → Backup completo com mídias e transferência Wi-Fi"
                    className="flex items-center gap-1 transition-colors hover:text-studio-text"
                  >
                    <Download className="h-3 w-3" />
                    Backup Igreja
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".txt,.json,.xml,.sng,.cho,.pro"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        void handleFiles(e.target.files);
                        e.target.value = '';
                      }
                    }}
                  />
                </div>
              )}
            </>
          ) : (
            /* Multiple Dated Services Selector & Controls */
            <div className="mt-2.5 space-y-2">
              <div className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-blue-400" />
                <select
                  value={activeService?.id ?? ''}
                  onChange={(e) => {
                    setEditingServiceMeta(false);
                    onSelectService(e.target.value);
                  }}
                  aria-label="Selecionar roteiro de culto"
                  className="h-8 min-w-0 flex-1 rounded-lg border border-studio-border bg-studio-bg px-2 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                >
                  {services.map((svc) => (
                    <option key={svc.id} value={svc.id}>
                      {formatBrDate(svc.date)} · {svc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditingServiceMeta(false);
                    setCreatingService((v) => !v);
                    setNewServiceName('');
                  }}
                  className="flex h-7 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-md bg-blue-600 px-2 text-[11px] font-semibold text-white hover:bg-blue-500"
                >
                  <Plus className="h-3 w-3" />
                  Novo Culto
                </button>
                {activeService && (
                  <>
                    {canDuplicateShare && (
                      <button
                        type="button"
                        onClick={() => onDuplicateService(activeService.id)}
                        title="Duplicar este roteiro"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-studio-border bg-studio-elevated text-studio-body hover:text-studio-text"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCreatingService(false);
                        setEditServiceName(activeService.name);
                        setEditServiceDate(activeService.date);
                        setEditingServiceMeta((v) => !v);
                      }}
                      title="Renomear culto ou alterar data"
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-studio-border bg-studio-elevated text-studio-body hover:text-studio-text"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    {services.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteService(activeService.id)}
                        title="Excluir roteiro"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-studio-border bg-studio-elevated text-studio-muted hover:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </>
                )}
              </div>

              {canDuplicateShare && activeService && (
                <button
                  type="button"
                  onClick={() => onOpenShareService(activeService.id)}
                  title="Copiar roteiro para WhatsApp ou imprimir folha A4/PDF"
                  className="flex h-8 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-500/35 bg-blue-500/10 px-2.5 text-xs font-medium text-blue-700 dark:text-blue-300 transition-colors hover:bg-blue-500/20 hover:text-blue-800 dark:text-blue-200"
                >
                  <Share2 className="h-3.5 w-3.5 shrink-0" />
                  WhatsApp / Imprimir Roteiro
                </button>
              )}

              {creatingService && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const cleaned = newServiceName.trim() || 'Culto Especial';
                    onCreateService(cleaned, newServiceDate);
                    setCreatingService(false);
                    setNewServiceName('');
                  }}
                  className="space-y-2 rounded-lg border border-blue-500/35 bg-studio-bg p-2.5"
                >
                  <input
                    type="text"
                    value={newServiceName}
                    onChange={(e) => setNewServiceName(e.target.value)}
                    placeholder="Nome (ex: Culto de Domingo Noite)"
                    autoFocus
                    className="h-8 w-full rounded-md border border-studio-border bg-studio-surface px-2.5 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      type="date"
                      value={newServiceDate}
                      onChange={(e) => setNewServiceDate(e.target.value)}
                      className="h-8 flex-1 rounded-md border border-studio-border bg-studio-surface px-2 font-mono text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="h-8 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500"
                    >
                      Criar
                    </button>
                  </div>
                </form>
              )}

              {editingServiceMeta && activeService && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onUpdateServiceMeta(activeService.id, {
                      name: editServiceName.trim() || activeService.name,
                      date: editServiceDate || activeService.date,
                    });
                    setEditingServiceMeta(false);
                  }}
                  className="space-y-2 rounded-lg border border-studio-border bg-studio-bg p-2.5"
                >
                  <input
                    type="text"
                    value={editServiceName}
                    onChange={(e) => setEditServiceName(e.target.value)}
                    className="h-8 w-full rounded-md border border-studio-border bg-studio-surface px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      type="date"
                      value={editServiceDate}
                      onChange={(e) => setEditServiceDate(e.target.value)}
                      className="h-8 flex-1 rounded-md border border-studio-border bg-studio-surface px-2 font-mono text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="h-8 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500"
                    >
                      Salvar
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {importFeedback && (
            <div className="mt-2 rounded-md border border-blue-500/30 bg-blue-500/10 px-2.5 py-1.5 text-[11px] text-blue-700 dark:text-blue-300">
              {importFeedback}
            </div>
          )}
        </div>

        {/* Song List or Service Order */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {listMode === 'songs' ? (
            filteredSongs.length === 0 ? (
              <div className="p-5 text-center">
                {onlyFavoriteSongs && !search.trim() ? (
                  <>
                    <Star className="mx-auto h-6 w-6 text-amber-400/70" />
                    <p className="mt-2 text-xs text-studio-muted">
                      Nenhuma música favoritada ainda. Clique na estrela (★) ao lado de uma música.
                    </p>
                    <button
                      type="button"
                      onClick={() => setOnlyFavoriteSongs(false)}
                      className="mt-3 rounded-lg border border-studio-border bg-studio-elevated px-3 py-1.5 text-xs font-medium text-studio-text hover:bg-studio-hover"
                    >
                      Ver todo o acervo
                    </button>
                  </>
                ) : songs.length === 0 && !search.trim() ? (
                  <>
                    <p className="text-xs font-medium text-studio-body">
                      Nenhuma música cadastrada ainda.
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-studio-muted">
                      Baixe músicas online ou crie sua primeira música para começar.
                    </p>
                    <div className="mt-3 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenOnlineSearch()}
                        className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
                      >
                        <Globe className="h-3.5 w-3.5" />
                        Buscar e baixar online
                      </button>
                      <button
                        type="button"
                        onClick={onOpenNewSong}
                        className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-studio-border bg-studio-elevated px-3.5 text-xs font-medium text-studio-text transition-colors hover:bg-studio-hover"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Criar música manualmente
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-studio-muted">
                      Nenhuma música local encontrada para “{search}”.
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenOnlineSearch(search.trim() || undefined)}
                      className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
                    >
                      <Globe className="h-3.5 w-3.5" />
                      Buscar “{search.trim() || 'letras'}” online
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="divide-y divide-studio-border-subtle">
                {filteredSongMatches.map(({ song, matchedBy, matchedSnippet }) => {
                  const isSelected = song.id === selectedSong?.id;
                  const isLive =
                    liveState.content.kind === 'song' && liveState.content.songId === song.id;
                  const isFav = favoriteSongSet.has(song.id);
                  const linkedTheme = song.themeId ? getThemeById(song.themeId) : null;
                  return (
                    <div
                      key={song.id}
                      onClick={() => {
                        cancelInlineEdit();
                        onSelectSong(song.id);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          cancelInlineEdit();
                          onSelectSong(song.id);
                        }
                      }}
                      className={`group flex cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 transition-colors ${
                        isSelected
                          ? 'bg-studio-elevated text-studio-text'
                          : 'text-studio-body hover:bg-studio-elevated'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSongFavorite(song.id);
                        }}
                        title={isFav ? 'Remover dos favoritos' : 'Favoritar música'}
                        aria-label={isFav ? 'Remover dos favoritos' : 'Favoritar música'}
                        aria-pressed={isFav}
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded transition-all ${
                          isFav
                            ? 'text-amber-400 opacity-100'
                            : 'text-studio-subtle opacity-40 hover:text-amber-700 dark:text-amber-300 group-hover:opacity-100'
                        }`}
                      >
                        <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">{song.title}</span>
                          {isLive && (
                            <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-blue-400">
                              No Ar
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-studio-muted">
                          {song.artist}
                          {' · '}
                          <span className="tabular-nums">{song.slides.length} slides</span>
                          {linkedTheme ? ` · ${linkedTheme.name}` : song.customMediaId ? ' · Mídia' : ''}
                        </div>
                        {matchedBy === 'lyrics' && matchedSnippet && search.trim() && (
                          <div className="mt-0.5 truncate text-[11px] italic text-blue-600 dark:text-blue-400">
                            “{matchedSnippet}”
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddToService(song);
                          }}
                          title="Adicionar ao roteiro do culto ativo"
                          className="flex h-7 w-7 items-center justify-center rounded text-studio-muted hover:bg-studio-elevated hover:text-blue-400"
                        >
                          <ListPlus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditSong(song);
                          }}
                          title="Editar música"
                          className="flex h-7 w-7 items-center justify-center rounded text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSong(song.id);
                          }}
                          title="Excluir música"
                          className="flex h-7 w-7 items-center justify-center rounded text-studio-muted hover:bg-studio-elevated hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : serviceOrder.length === 0 ? (
            <div className="p-6 text-center text-xs text-studio-subtle">
              Este roteiro está vazio. Adicione músicas, passagens bíblicas, mídias ou a tela PIX clicando no ícone de lista.
            </div>
          ) : (
            <div className="divide-y divide-studio-border-subtle">
              {serviceOrder.map((item, idx) => {
                const linkedScene = item.dmxSceneId
                  ? dmxScenes.find((sc) => sc.id === item.dmxSceneId)
                  : undefined;
                const itemTypeLabel =
                  item.type === 'song'
                    ? 'Louvor'
                    : item.type === 'bible'
                      ? 'Bíblia'
                      : item.type === 'outline'
                        ? 'Esboço'
                        : item.type === 'sermon'
                          ? 'Pregação'
                          : item.type === 'media'
                            ? 'Mídia'
                            : item.type === 'pix'
                              ? 'Oferta PIX'
                              : 'Aviso';
                return (
                  <div
                    key={item.id}
                    onClick={() => onOpenServiceItem(item)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenServiceItem(item);
                      }
                    }}
                    className="group flex flex-col gap-1.5 px-3.5 py-2.5 text-studio-body transition-colors hover:bg-studio-elevated cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span className="w-5 shrink-0 font-mono text-xs text-studio-subtle tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-studio-text">{item.label}</div>
                          <div className="flex items-center gap-1.5 truncate text-xs text-studio-muted">
                            <span className="truncate">
                              {itemTypeLabel}
                              {item.subtitle ? ` · ${item.subtitle}` : ''}
                            </span>
                            {linkedScene && (
                              <span
                                className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium bg-studio-elevated border border-studio-border text-studio-body"
                                title={`Cena DMX vinculada: ${linkedScene.name}`}
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: linkedScene.accentHex }}
                                />
                                <span className="max-w-[78px] truncate">{linkedScene.name}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveServiceItem(item.id, -1);
                          }}
                          disabled={idx === 0}
                          title="Subir"
                          className="flex h-6 w-6 items-center justify-center rounded text-studio-muted hover:bg-studio-elevated hover:text-studio-text disabled:opacity-30"
                        >
                          <ChevronUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveServiceItem(item.id, 1);
                          }}
                          disabled={idx === serviceOrder.length - 1}
                          title="Descer"
                          className="flex h-6 w-6 items-center justify-center rounded text-studio-muted hover:bg-studio-elevated hover:text-studio-text disabled:opacity-30"
                        >
                          <ChevronDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveFromService(item.id);
                          }}
                          title="Remover do roteiro"
                          className="flex h-6 w-6 items-center justify-center rounded text-studio-muted hover:bg-studio-elevated hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {dmxScenes.length > 0 && onUpdateServiceItemScene && (
                      <div
                        className={`flex items-center gap-1.5 pl-7 ${
                          linkedScene ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                        } transition-opacity`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Lightbulb
                          className="h-3 w-3 shrink-0"
                          style={{ color: linkedScene ? linkedScene.accentHex : 'var(--studio-subtle)' }}
                        />
                        <select
                          value={item.dmxSceneId ?? ''}
                          onChange={(e) =>
                            onUpdateServiceItemScene(item.id, e.target.value || undefined)
                          }
                          aria-label={`Cena DMX para ${item.label}`}
                          className="h-6 max-w-[185px] flex-1 truncate rounded border border-studio-border bg-studio-bg px-1.5 text-[11px] text-studio-body outline-none focus:border-blue-500"
                        >
                          <option value="">Luz: Regra automática</option>
                          {dmxScenes.map((sc) => (
                            <option key={sc.id} value={sc.id}>
                              Luz: {sc.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Main Slide Cue Deck */}
      <div className="flex min-w-0 flex-1 flex-col bg-studio-bg">
        {selectedSong ? (
          <>
            {/* Song Title Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border bg-studio-panel px-6 py-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-lg font-semibold tracking-tight text-studio-text">
                    {selectedSong.title}
                  </h1>
                  <button
                    type="button"
                    onClick={() => toggleSongFavorite(selectedSong.id)}
                    title={
                      favoriteSongSet.has(selectedSong.id)
                        ? 'Remover música dos favoritos'
                        : 'Favoritar esta música'
                    }
                    aria-pressed={favoriteSongSet.has(selectedSong.id)}
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors ${
                      favoriteSongSet.has(selectedSong.id)
                        ? 'border-amber-500/50 bg-amber-500/15 text-amber-400'
                        : 'border-studio-border bg-studio-surface text-studio-subtle hover:text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        favoriteSongSet.has(selectedSong.id) ? 'fill-amber-400' : ''
                      }`}
                    />
                  </button>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-studio-muted">
                  <span>{selectedSong.artist}</span>
                  {selectedSong.bpm && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{selectedSong.bpm} BPM</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{selectedSong.slides.length} slides</span>
                </div>
              </div>

              <div className="flex flex-wrap shrink-0 items-center gap-2">
                {/* 3-Mode Song Slide Density Switcher */}
                {onRegroupSong && (
                  <div
                    className="flex items-center gap-0.5 rounded-lg border border-studio-border bg-studio-bg p-0.5"
                    role="group"
                    aria-label="Organização de frases por slide"
                  >
                    <button
                      type="button"
                      onClick={() => onRegroupSong(selectedSong.id, 'short')}
                      title="Organizar com 1 frase curta por slide (divide frases longas)"
                      className={`flex h-7 items-center rounded-md px-2 text-xs font-medium transition-colors whitespace-nowrap ${
                        currentSongDensity === 'short'
                          ? 'bg-blue-600 text-white'
                          : 'text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      1 linha
                    </button>
                    <button
                      type="button"
                      onClick={() => onRegroupSong(selectedSong.id, 'grouped')}
                      title="Agrupar 2 a 3 frases no mesmo slide respeitando as seções"
                      className={`flex h-7 items-center rounded-md px-2 text-xs font-medium transition-colors whitespace-nowrap ${
                        currentSongDensity === 'grouped'
                          ? 'bg-blue-600 text-white'
                          : 'text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      2–3 linhas
                    </button>
                    <button
                      type="button"
                      onClick={() => onRegroupSong(selectedSong.id, 'full')}
                      title="Agrupar até 4 frases / estrofe inteira para reduzir ao máximo os slides"
                      className={`flex h-7 items-center rounded-md px-2 text-xs font-medium transition-colors whitespace-nowrap ${
                        currentSongDensity === 'full'
                          ? 'bg-blue-600 text-white'
                          : 'text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      Bloco (4)
                    </button>
                  </div>
                )}

                {/* List / Grid View Switcher */}
                <div
                  className="flex items-center gap-0.5 rounded-lg border border-studio-border bg-studio-bg p-0.5"
                  role="group"
                  aria-label="Modo de exibição dos slides"
                >
                  <button
                    type="button"
                    onClick={() => setDeckView('list')}
                    className={`flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      deckView === 'list'
                        ? 'bg-studio-elevated text-studio-text'
                        : 'text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                    Lista
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeckView('grid')}
                    className={`flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      deckView === 'grid'
                        ? 'bg-studio-elevated text-studio-text'
                        : 'text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    Grade
                  </button>
                </div>

                {/* Adjustable Block / Row Size Control (works in BOTH List and Grid views) */}
                <div
                  className="flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-2 text-xs text-studio-muted"
                  aria-label="Tamanho dos blocos e letras"
                  title={
                    deckView === 'grid'
                      ? 'Ajustar o tamanho dos blocos na grade'
                      : 'Ajustar o tamanho das linhas e letras na lista'
                  }
                >
                  <button
                    type="button"
                    onClick={() => setBlockSize((v) => Math.max(1, v - 1))}
                    disabled={blockSize <= 1}
                    title="Diminuir tamanho (caber mais slides)"
                    aria-label="Diminuir tamanho"
                    className="flex h-6 w-6 items-center justify-center rounded text-studio-body transition-colors hover:bg-studio-elevated disabled:opacity-35"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={blockSize}
                    onChange={(e) => setBlockSize(Number(e.target.value))}
                    aria-label="Escala dos blocos"
                    className="h-1.5 w-20 cursor-pointer accent-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => setBlockSize((v) => Math.min(5, v + 1))}
                    disabled={blockSize >= 5}
                    title="Aumentar tamanho"
                    aria-label="Aumentar tamanho"
                    className="flex h-6 w-6 items-center justify-center rounded text-studio-body transition-colors hover:bg-studio-elevated disabled:opacity-35"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                  <span className="min-w-[3.4rem] text-center text-[11px] font-medium text-studio-body">
                    {blockScaleMeta.label}
                  </span>
                </div>

                {onAddSlide && (
                  <button
                    type="button"
                    onClick={() => {
                      const lastSection =
                        selectedSong.slides[selectedSong.slides.length - 1]?.section || 'Estrofe';
                      const createdId = onAddSlide(selectedSong.id, lastSection);
                      setEditingSlideId(createdId);
                      setDraftSlideText('');
                    }}
                    title="Adicionar um novo slide no final desta música"
                    className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-medium text-studio-body transition-colors hover:border-blue-500/50 hover:bg-studio-elevated"
                  >
                    <Plus className="h-3.5 w-3.5 text-blue-400" />
                    Novo Slide
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onEditSong(selectedSong)}
                  className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-medium text-studio-body transition-colors hover:bg-studio-elevated"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Editar Letra
                </button>
                <button
                  type="button"
                  onClick={() => onProjectSlide(selectedSong, 0)}
                  className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
                >
                  Projetar Início
                </button>
              </div>
            </div>

            {/* Instant Song Section Jump Bar (Verso, Refrão, Ponte · Alt+1..9) */}
            {songSections.length >= 2 && (
              <div className="flex items-center gap-2 overflow-x-auto border-b border-studio-border-subtle bg-studio-rail px-6 py-2">
                <span className="shrink-0 text-[11px] font-medium text-studio-subtle">Seções:</span>
                <div className="flex items-center gap-1.5">
                  {songSections.map((sec, secIdx) => {
                    const isSecLive = Boolean(liveSlideId && sec.slideIds.has(liveSlideId));
                    return (
                      <button
                        key={`${sec.label}-${sec.firstIndex}`}
                        type="button"
                        onClick={() => onProjectSlide(selectedSong, sec.firstIndex)}
                        title={
                          secIdx < 9
                            ? `Pular para ${sec.label} (Atalho: Alt+${secIdx + 1})`
                            : `Pular para ${sec.label}`
                        }
                        className={`flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          isSecLive
                            ? 'border-blue-500/70 bg-blue-600/22 text-white'
                            : 'border-studio-border bg-studio-surface text-studio-body hover:border-studio-border hover:bg-studio-elevated hover:text-studio-text'
                        }`}
                      >
                        <span>{sec.label}</span>
                        {secIdx < 9 && (
                          <span className="font-mono text-[10px] text-studio-subtle tabular-nums">
                            Alt+{secIdx + 1}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Per-Song Automatic Theme & Typography Link Bar (Advanced Mode) */}
            {canShowVisualBar && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border-subtle bg-studio-rail px-6 py-2">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 text-xs text-studio-muted">
                    <Palette className="h-3.5 w-3.5 text-blue-400" />
                    <span className="whitespace-nowrap">Fundo da música</span>
                    <button
                      type="button"
                      onClick={() => setShowBgPicker(true)}
                      title="Abrir galeria com pré-visualização dos fundos"
                      className="flex h-8 items-center gap-2 rounded-lg border border-studio-border bg-studio-surface pl-1.5 pr-2.5 text-xs font-medium text-studio-body transition-colors hover:border-blue-500/60 hover:bg-studio-elevated"
                    >
                      <span
                        className="relative h-5 w-9 shrink-0 overflow-hidden rounded border border-white/15"
                        style={
                          currentBgMeta.mediaItem
                            ? undefined
                            : {
                                background: `radial-gradient(circle at 32% 35%, ${currentBgMeta.theme.glowColor}99 0%, ${currentBgMeta.theme.midColor}cc 55%, ${currentBgMeta.theme.baseColor} 100%)`,
                              }
                        }
                      >
                        {currentBgMeta.mediaItem ? (
                          <CustomMediaThumbnail
                            item={currentBgMeta.mediaItem}
                            className="h-full w-full"
                          />
                        ) : (
                          <ThemePresetArtwork preset={currentBgMeta.theme} idSuffix="song-btn" />
                        )}
                      </span>
                      <span className="max-w-[155px] truncate">{currentBgMeta.label}</span>
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-studio-muted" />
                    </button>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-studio-muted">
                    <Type className="h-3.5 w-3.5 text-studio-muted" />
                    <span className="whitespace-nowrap">Tipografia</span>
                    <select
                      value={selectedSong.typographyStyle ?? '__global__'}
                      onChange={(e) => handleSongTypographyChange(e.target.value)}
                      className="h-7 rounded-md border border-studio-border bg-studio-surface px-2 text-xs text-studio-body focus:border-blue-500 focus:outline-none"
                    >
                      <option value="__global__">Estilo global</option>
                      {TYPOGRAPHY_LABELS.map((style) => (
                        <option key={style.id} value={style.id}>
                          {style.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  {dmxScenes.length > 0 && (
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-2 text-xs text-studio-muted">
                        <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                        <span className="whitespace-nowrap">Cena DMX</span>
                        <select
                          value={selectedSong.dmxSceneId ?? '__none__'}
                          onChange={(e) => handleSongDmxSceneChange(e.target.value)}
                          className="h-7 rounded-md border border-studio-border bg-studio-surface px-2 text-xs text-studio-body focus:border-blue-500 focus:outline-none"
                        >
                          <option value="__none__">Não trocar luzes</option>
                          {dmxScenes.map((sc) => (
                            <option key={sc.id} value={sc.id}>
                              {sc.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      {onOpenAiDmxForSong && (
                        <button
                          type="button"
                          onClick={() => onOpenAiDmxForSong(selectedSong.id)}
                          title="Analisar a letra, clima e seções desta música e criar cenas DMX profissionais automaticamente"
                          className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition ${
                            selectedSong.dmxSectionScenes &&
                            Object.keys(selectedSong.dmxSectionScenes).length > 0
                              ? 'border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                              : 'border-studio-border bg-studio-surface text-amber-300 hover:border-amber-500/50 hover:bg-amber-500/10'
                          }`}
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>
                            {selectedSong.dmxSectionScenes &&
                            Object.keys(selectedSong.dmxSectionScenes).length > 0
                              ? `Cenas IA (${Object.keys(selectedSong.dmxSectionScenes).length})`
                              : 'Criar cenas IA'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                </div>

                <div className="flex items-center gap-3 text-[11px] text-studio-subtle">
                  {hasLinkedVisuals && (
                    <span className="font-medium text-blue-400">
                      Visual automático ao projetar
                    </span>
                  )}
                  <span>Duplo clique em um slide para corrigir texto</span>
                </div>
              </div>
            )}

            {/* Inline Kinetic Emphasis & Alignment Quick-Bar (Advanced Mode) */}
            {canShowInspector && inspectedSlide && inspectedLayout && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border-subtle bg-studio-panel px-6 py-2.5">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs text-studio-muted">
                    Destaque itálico (Slide{' '}
                    <span className="font-mono tabular-nums">
                      {String(activeInspectIndex + 1).padStart(2, '0')}
                    </span>
                    ):
                  </span>
                  {inspectedLayout.tokens.map((tok, idx) => {
                    const isEmph = inspectedLayout.emphasisIndex === idx;
                    return (
                      <button
                        key={`${inspectedSlide.id}-tok-${idx}`}
                        type="button"
                        onClick={() =>
                          onUpdateSlideStyle(selectedSong.id, inspectedSlide.id, {
                            emphasisIndex: isEmph ? -1 : idx,
                          })
                        }
                        className={`rounded-md px-2 py-1 text-xs transition-colors ${
                          isEmph
                            ? 'bg-blue-600 font-editorial-serif italic font-bold text-white'
                            : 'bg-studio-elevated text-studio-body hover:bg-studio-elevated hover:text-studio-text'
                        }`}
                      >
                        {tok}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSlideStyle(selectedSong.id, inspectedSlide.id, {
                        emphasisIndex: undefined,
                      })
                    }
                    title="Voltar ao destaque automático"
                    className="ml-1 flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-studio-muted transition-colors hover:bg-studio-elevated hover:text-blue-400"
                  >
                    <Sparkles className="h-3 w-3" />
                    Auto
                  </button>
                </div>

                {/* Alignment segmented control */}
                <div className="flex shrink-0 items-center gap-1 rounded-lg bg-studio-bg p-1">
                  {(['auto', 'center', 'left'] as SlideAlignment[]).map((mode) => {
                    const current = inspectedSlide.alignment ?? 'auto';
                    const active = current === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() =>
                          onUpdateSlideStyle(selectedSong.id, inspectedSlide.id, {
                            alignment: mode,
                          })
                        }
                        className={`flex h-7 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-studio-elevated text-studio-text'
                            : 'text-studio-muted hover:text-studio-text'
                        }`}
                      >
                        {mode === 'center' && <AlignCenter className="h-3 w-3" />}
                        {mode === 'left' && <AlignLeft className="h-3 w-3" />}
                        {mode === 'auto' ? 'Auto' : mode === 'center' ? 'Centro' : 'Esquerda'}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Slide Cue Deck: List Mode OR 16:9 Visual Thumbnail Grid */}
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              {deckView === 'list' ? (
                <div className="mx-auto max-w-3xl space-y-1.5">
                  {selectedSong.slides.map((slide, idx) => {
                    const isLive =
                      liveSlideId === slide.id &&
                      !liveState.logoMode &&
                      !liveState.countdown.active;
                    const isEditing = editingSlideId === slide.id;
                    const layout = parseKineticSlide(slide, idx);
                    const prevSection = idx > 0 ? selectedSong.slides[idx - 1].section : undefined;
                    const showSectionHeader = slide.section && slide.section !== prevSection;

                    return (
                      <div key={slide.id}>
                        {showSectionHeader && (() => {
                          const sectionCueId =
                            selectedSong.dmxSectionScenes &&
                            Object.keys(selectedSong.dmxSectionScenes).length > 0
                              ? resolveSongSectionSceneId(selectedSong, slide.section)
                              : undefined;
                          const sectionScene = sectionCueId
                            ? dmxScenes.find((sc) => sc.id === sectionCueId)
                            : undefined;
                          return (
                            <div className="mb-1.5 mt-4 flex items-center gap-2 first:mt-0 px-2 text-xs font-semibold text-studio-muted">
                              <span>{slide.section}</span>
                              {sectionScene && (
                                <span
                                  title={`Luz automática ao projetar: ${sectionScene.name}`}
                                  className="inline-flex items-center gap-1 text-[10px] font-medium text-studio-subtle"
                                >
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: sectionScene.accentHex }}
                                  />
                                  {sectionScene.name}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                        <div
                          ref={(el) => {
                            if (el) slideElementRefs.current.set(slide.id, el);
                            else slideElementRefs.current.delete(slide.id);
                          }}
                          role="button"
                          tabIndex={0}
                          draggable={canEditSlides && Boolean(onReorderSlides) && !isEditing}
                          onDragStart={() => setDragSlideIndex(idx)}
                          onDragOver={(e) => {
                            if (!canEditSlides || dragSlideIndex === null) return;
                            e.preventDefault();
                            if (dragOverSlideIndex !== idx) setDragOverSlideIndex(idx);
                          }}
                          onDragLeave={() => {
                            if (dragOverSlideIndex === idx) setDragOverSlideIndex(null);
                          }}
                          onDrop={(e) => {
                            if (!canEditSlides || dragSlideIndex === null || !onReorderSlides) return;
                            e.preventDefault();
                            if (dragSlideIndex !== idx) {
                              onReorderSlides(selectedSong.id, dragSlideIndex, idx);
                            }
                            setDragSlideIndex(null);
                            setDragOverSlideIndex(null);
                          }}
                          onDragEnd={() => {
                            setDragSlideIndex(null);
                            setDragOverSlideIndex(null);
                          }}
                          onClick={() => {
                            if (!isEditing) onProjectSlide(selectedSong, idx);
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            startInlineEdit(slide);
                          }}
                          onKeyDown={(e) => {
                            if (isEditing) return;
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onProjectSlide(selectedSong, idx);
                            }
                          }}
                          style={{
                            padding: `${blockScaleMeta.listPadY}px ${blockScaleMeta.listPadX}px`,
                          }}
                          className={`group flex w-full cursor-pointer items-center justify-between gap-4 rounded-lg border text-left transition-all ${
                            dragOverSlideIndex === idx && dragSlideIndex !== idx
                              ? 'border-blue-400 bg-blue-600/15 ring-1 ring-blue-400/50'
                              : isLive
                                ? 'border-blue-500/70 bg-blue-600/22 text-white shadow-[0_0_0_1px_rgba(37,99,235,0.2)]'
                                : 'border-studio-border-subtle bg-studio-surface text-studio-body hover:border-studio-border hover:bg-studio-hover'
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-baseline gap-3">
                            {canEditSlides && onReorderSlides && (
                              <GripVertical
                                className="h-3.5 w-3.5 shrink-0 self-center cursor-grab text-studio-subtle opacity-60 group-hover:opacity-100"
                                aria-hidden="true"
                              />
                            )}
                            <span
                              className={`w-6 shrink-0 font-mono text-xs tabular-nums ${
                                isLive ? 'font-semibold text-blue-700 dark:text-blue-300' : 'text-studio-subtle'
                              }`}
                            >
                              {String(idx + 1).padStart(2, '0')}
                            </span>

                            {isEditing ? (
                              <div
                                className="flex min-w-0 flex-1 items-center gap-2"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="text"
                                  value={draftSlideText}
                                  onChange={(e) => setDraftSlideText(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      commitInlineEdit();
                                    } else if (e.key === 'Escape') {
                                      e.preventDefault();
                                      cancelInlineEdit();
                                    }
                                  }}
                                  autoFocus
                                  aria-label="Editar texto do slide"
                                  className="h-8 min-w-0 flex-1 rounded-md border border-blue-500 bg-studio-bg px-2.5 text-sm text-studio-text focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={commitInlineEdit}
                                  title="Salvar alteração (Enter)"
                                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-600 text-white hover:bg-blue-500"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={cancelInlineEdit}
                                  title="Cancelar (Esc)"
                                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="min-w-0 flex-1">
                                {canShowChords && null}
                                <div
                                  style={{ fontSize: `${blockScaleMeta.listFontPx}px` }}
                                  className={
                                    slide.text.includes('\n')
                                      ? 'whitespace-pre-line font-semibold leading-snug text-studio-text'
                                      : 'truncate'
                                  }
                                >
                                  {slide.text.includes('\n') ? (
                                    slide.text.replace(/\*/g, '')
                                  ) : (
                                    <>
                                      {layout.prefix && (
                                        <span className="font-semibold uppercase tracking-[0.03em]">
                                          {layout.prefix}{' '}
                                        </span>
                                      )}
                                      {layout.emphasisWord && (
                                        <span
                                          style={{ fontSize: `${blockScaleMeta.listEmphasisPx}px` }}
                                          className={`font-editorial-serif italic font-bold ${
                                            isLive ? 'text-blue-800 dark:text-blue-200' : 'text-blue-400/95'
                                          }`}
                                        >
                                          {layout.emphasisWord}
                                        </span>
                                      )}
                                      {layout.suffix && (
                                        <span className="font-semibold uppercase tracking-[0.03em]">
                                          {' '}
                                          {layout.suffix}
                                        </span>
                                      )}
                                    </>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          {!isEditing && (
                            <div className="flex shrink-0 items-center gap-1.5 text-[11px]">
                              {canEditSlides && onDuplicateSlide && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDuplicateSlide(selectedSong.id, slide.id);
                                  }}
                                  title="Duplicar este slide"
                                  className="flex h-7 w-7 items-center justify-center rounded text-studio-muted opacity-0 transition-opacity hover:bg-studio-elevated hover:text-blue-700 dark:text-blue-300 group-hover:opacity-100 focus:opacity-100"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {canEditSlides && onDeleteSlide && selectedSong.slides.length > 1 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteSlide(selectedSong.id, slide.id);
                                  }}
                                  title="Remover este slide"
                                  className="flex h-7 w-7 items-center justify-center rounded text-studio-muted opacity-0 transition-opacity hover:bg-studio-elevated hover:text-rose-400 group-hover:opacity-100 focus:opacity-100"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  startInlineEdit(slide);
                                }}
                                title="Corrigir texto deste slide"
                                className="flex h-7 w-7 items-center justify-center rounded text-studio-muted opacity-0 transition-opacity hover:bg-studio-elevated hover:text-studio-text group-hover:opacity-100 focus:opacity-100"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <span className={`ml-1 ${isLive ? 'text-blue-800 dark:text-blue-200/80' : 'text-studio-subtle'}`}>
                                {layout.resolvedAlignment === 'center' ? 'Centro' : 'Esq.'}
                              </span>
                              {isLive && (
                                <span className="font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                                  Ao Vivo
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* 16:9 Visual Thumbnail Grid (ProPresenter Style) — Container-Responsive Adjustable Block Size */
                <div
                  className="grid"
                  style={{
                    gridTemplateColumns: `repeat(auto-fill, minmax(${blockScaleMeta.minWidthPx}px, 1fr))`,
                    gap: `${blockScaleMeta.gapPx}px`,
                  }}
                >
                  {selectedSong.slides.map((slide, idx) => {
                    const isLive =
                      liveSlideId === slide.id &&
                      !liveState.logoMode &&
                      !liveState.countdown.active;
                    const isEditing = editingSlideId === slide.id;
                    const layout = parseKineticSlide(slide, idx);
                    const alignClass =
                      layout.resolvedAlignment === 'left'
                        ? 'items-start text-left'
                        : 'items-center text-center';

                    return (
                      <div
                        key={slide.id}
                        ref={(el) => {
                          if (el) slideElementRefs.current.set(slide.id, el);
                          else slideElementRefs.current.delete(slide.id);
                        }}
                        role="button"
                        tabIndex={0}
                        draggable={canEditSlides && Boolean(onReorderSlides) && !isEditing}
                        onDragStart={() => setDragSlideIndex(idx)}
                        onDragOver={(e) => {
                          if (!canEditSlides || dragSlideIndex === null) return;
                          e.preventDefault();
                          if (dragOverSlideIndex !== idx) setDragOverSlideIndex(idx);
                        }}
                        onDragLeave={() => {
                          if (dragOverSlideIndex === idx) setDragOverSlideIndex(null);
                        }}
                        onDrop={(e) => {
                          if (!canEditSlides || dragSlideIndex === null || !onReorderSlides) return;
                          e.preventDefault();
                          if (dragSlideIndex !== idx) {
                            onReorderSlides(selectedSong.id, dragSlideIndex, idx);
                          }
                          setDragSlideIndex(null);
                          setDragOverSlideIndex(null);
                        }}
                        onDragEnd={() => {
                          setDragSlideIndex(null);
                          setDragOverSlideIndex(null);
                        }}
                        onClick={() => {
                          if (!isEditing) onProjectSlide(selectedSong, idx);
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          startInlineEdit(slide);
                        }}
                        onKeyDown={(e) => {
                          if (isEditing) return;
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onProjectSlide(selectedSong, idx);
                          }
                        }}
                        className={`group relative flex aspect-video cursor-pointer flex-col justify-between overflow-hidden rounded-lg border transition-all ${
                          dragOverSlideIndex === idx && dragSlideIndex !== idx
                            ? 'border-blue-400 ring-2 ring-blue-400/70'
                            : isLive
                              ? 'border-blue-400 ring-2 ring-blue-500/40'
                              : 'border-studio-border hover:border-studio-muted/60'
                        }`}
                        style={{
                          padding: `${blockScaleMeta.cardPadPx}px`,
                          background: `radial-gradient(ellipse at 25% 20%, ${resolvedSongTheme.glowColor}88 0%, ${resolvedSongTheme.midColor} 48%, ${resolvedSongTheme.baseColor} 100%)`,
                        }}
                      >
                        {/* Dark scrim for legible preview */}
                        <div className="pointer-events-none absolute inset-0 bg-black/35" />

                        {/* Card Top Bar */}
                        <div className="relative z-10 flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span
                              className={`font-mono font-semibold tabular-nums ${
                                isLive ? 'text-blue-300' : 'text-white/75'
                              }`}
                            >
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            {slide.section && (
                              <span className="truncate text-white/60">· {slide.section}</span>
                            )}
                            {selectedSong.dmxSectionScenes &&
                              Object.keys(selectedSong.dmxSectionScenes).length > 0 &&
                              (() => {
                                const cueId = resolveSongSectionSceneId(selectedSong, slide.section);
                                const sc = cueId ? dmxScenes.find((s) => s.id === cueId) : undefined;
                                if (!sc) return null;
                                return (
                                  <span
                                    title={`Cena DMX automática: ${sc.name}`}
                                    className="h-2 w-2 shrink-0 rounded-full border border-white/40"
                                    style={{ backgroundColor: sc.accentHex }}
                                  />
                                );
                              })()}
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {isLive && (
                              <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-blue-300">
                                Ao Vivo
                              </span>
                            )}
                            {blockScaleMeta.showActions && !isEditing && canEditSlides && onDuplicateSlide && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDuplicateSlide(selectedSong.id, slide.id);
                                }}
                                title="Duplicar slide"
                                className="flex h-6 w-6 items-center justify-center rounded bg-black/40 text-white/80 opacity-0 transition-opacity hover:bg-black/75 hover:text-blue-300 group-hover:opacity-100 focus:opacity-100"
                              >
                                <Copy className="h-3 w-3" />
                              </button>
                            )}
                            {blockScaleMeta.showActions && !isEditing && canEditSlides && onDeleteSlide && selectedSong.slides.length > 1 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteSlide(selectedSong.id, slide.id);
                                }}
                                title="Remover slide"
                                className="flex h-6 w-6 items-center justify-center rounded bg-black/40 text-white/80 opacity-0 transition-opacity hover:bg-black/75 hover:text-rose-400 group-hover:opacity-100 focus:opacity-100"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                            {blockScaleMeta.showActions && !isEditing && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  startInlineEdit(slide);
                                }}
                                title="Corrigir texto deste slide"
                                className="flex h-6 w-6 items-center justify-center rounded bg-black/40 text-white/80 opacity-0 transition-opacity hover:bg-black/75 hover:text-white group-hover:opacity-100 focus:opacity-100"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Card Center Typography Preview / Inline Editor */}
                        <div className={`relative z-10 flex flex-1 flex-col justify-center py-2 ${alignClass}`}>
                          {isEditing ? (
                            <div
                              className="flex w-full flex-col gap-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <textarea
                                value={draftSlideText}
                                onChange={(e) => setDraftSlideText(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    commitInlineEdit();
                                  } else if (e.key === 'Escape') {
                                    e.preventDefault();
                                    cancelInlineEdit();
                                  }
                                }}
                                rows={2}
                                autoFocus
                                className="w-full resize-none rounded-md border border-blue-400 bg-black/80 p-2 text-xs text-white focus:outline-none"
                              />
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={cancelInlineEdit}
                                  className="rounded bg-black/60 px-2 py-1 text-[11px] text-white/80 hover:text-white"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="button"
                                  onClick={commitInlineEdit}
                                  className="rounded bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-500"
                                >
                                  Salvar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p
                              style={{
                                fontSize: `${
                                  slide.text.includes('\n')
                                    ? Math.max(9.5, blockScaleMeta.cardFontPx * 0.86)
                                    : blockScaleMeta.cardFontPx
                                }px`,
                                lineHeight: 1.25,
                                display: '-webkit-box',
                                WebkitLineClamp: blockScaleMeta.cardClamp,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                              }}
                              className={`${
                                slide.text.includes('\n') ? 'whitespace-pre-line font-semibold' : ''
                              } text-white drop-shadow ${
                                slide.text.includes('\n')
                                  ? resolvedTypographyStyle === 'cinema'
                                    ? 'font-editorial-serif italic font-medium'
                                    : resolvedTypographyStyle === 'minimal'
                                      ? 'font-light tracking-tight'
                                      : 'uppercase tracking-[0.03em]'
                                  : resolvedTypographyStyle === 'cinema'
                                    ? 'font-editorial-serif italic font-medium'
                                    : resolvedTypographyStyle === 'minimal'
                                      ? 'font-light tracking-tight'
                                      : resolvedTypographyStyle === 'bold'
                                        ? 'font-extrabold uppercase tracking-[0.04em]'
                                        : 'font-bold uppercase tracking-[0.04em]'
                              }`}
                            >
                              {slide.text.includes('\n') ? (
                                slide.text.replace(/\*/g, '')
                              ) : resolvedTypographyStyle === 'editorial' ||
                                resolvedTypographyStyle === 'editorial-pulse' ||
                                resolvedTypographyStyle === 'editorial-pulse-free' ? (
                                <>
                                  {layout.prefix && <span>{layout.prefix} </span>}
                                  {layout.emphasisWord && (
                                    <span
                                      className={`font-editorial-serif italic font-bold normal-case tracking-normal ${
                                        resolvedTypographyStyle === 'editorial-pulse' ||
                                        resolvedTypographyStyle === 'editorial-pulse-free'
                                          ? 'anim-emphasis-pulse'
                                          : ''
                                      }`}
                                    >
                                      {layout.emphasisWord}
                                    </span>
                                  )}
                                  {layout.suffix && <span> {layout.suffix}</span>}
                                </>
                              ) : (
                                slide.text
                              )}
                            </p>
                          )}
                        </div>

                        {/* Card Footer */}
                        {blockScaleMeta.showFooter && (
                          <div className="relative z-10 flex items-center justify-between text-[10px] text-white/55">
                            <span>
                              {resolvedTypographyStyle === 'editorial-pulse-free'
                                ? getFreeEditorialSlot(idx, selectedSong.id).label
                                : layout.resolvedAlignment === 'center'
                                  ? 'Centro'
                                  : 'Esquerda'}
                            </span>
                            <span className="truncate">{resolvedSongTheme.name}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-10 text-center">
            <p className="text-base font-medium text-studio-body">
              {songs.length === 0 ? 'Seu repertório está vazio' : 'Nenhuma música selecionada'}
            </p>
            <p className="mt-1 text-sm text-studio-muted">
              Baixe letras online ou crie suas próprias músicas para iniciar a projeção.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenOnlineSearch()}
                className="flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-500"
              >
                <Globe className="h-4 w-4" />
                Buscar Letra Online
              </button>
              <button
                type="button"
                onClick={onOpenNewSong}
                className="flex h-10 items-center gap-2 rounded-lg border border-studio-border bg-studio-elevated px-5 text-sm font-semibold text-studio-text hover:bg-studio-hover"
              >
                <Plus className="h-4 w-4" />
                Nova Música
              </button>
            </div>
          </div>
        )}
      </div>

      {selectedSong && (
        <BackgroundPickerModal
          open={showBgPicker}
          songTitle={selectedSong.title}
          sampleLine={selectedSong.slides[0]?.text}
          currentBgValue={currentBgValue}
          globalThemeId={liveState.settings.themeId}
          globalCustomMediaId={liveState.settings.customMediaId}
          customMedia={customMedia}
          onSelect={handleSongBgChange}
          onClose={() => setShowBgPicker(false)}
        />
      )}
    </div>
  );
}

