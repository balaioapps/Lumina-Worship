import { useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Globe,
  LayoutGrid,
  List,
  ListPlus,
  Palette,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { THEME_PRESETS, getThemeById } from '../../data/themes';
import { exportLibraryToJson, importSongFiles } from '../../lib/songImporter';
import { parseKineticSlide } from '../../lib/typographyEngine';
import type {
  CustomMediaBg,
  LiveOutputState,
  ServiceItem,
  SlideAlignment,
  Song,
  SongSlide,
  TypographyStyle,
} from '../../types/worship';

interface SongsWorkspaceProps {
  songs: Song[];
  serviceOrder: ServiceItem[];
  selectedSongId: string;
  liveState: LiveOutputState;
  customMedia: CustomMediaBg[];
  onSelectSong: (songId: string) => void;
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
    }
  ) => void;
  onOpenOnlineSearch: (initialQuery?: string) => void;
  onOpenNewSong: () => void;
  onEditSong: (song: Song) => void;
  onDeleteSong: (songId: string) => void;
  onImportBatchSongs: (newSongs: Song[]) => void;
  onAddToService: (song: Song) => void;
  onRemoveFromService: (serviceItemId: string) => void;
  onMoveServiceItem: (serviceItemId: string, direction: -1 | 1) => void;
  onOpenServiceItem: (item: ServiceItem) => void;
}

const TYPOGRAPHY_LABELS: { id: TypographyStyle; label: string }[] = [
  { id: 'editorial', label: 'Editorial (Sans + Serifa)' },
  { id: 'minimal', label: 'Minimalista' },
  { id: 'cinema', label: 'Cinematográfico' },
  { id: 'bold', label: 'Impacto LED' },
];

export function SongsWorkspace({
  songs,
  serviceOrder,
  selectedSongId,
  liveState,
  customMedia,
  onSelectSong,
  onProjectSlide,
  onUpdateSlideStyle,
  onUpdateSlideText,
  onUpdateSongVisuals,
  onOpenOnlineSearch,
  onOpenNewSong,
  onEditSong,
  onDeleteSong,
  onImportBatchSongs,
  onAddToService,
  onRemoveFromService,
  onMoveServiceItem,
  onOpenServiceItem,
}: SongsWorkspaceProps) {
  const [listMode, setListMode] = useState<'songs' | 'service'>('songs');
  const [deckView, setDeckView] = useState<'list' | 'grid'>('list');
  const [search, setSearch] = useState('');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [draftSlideText, setDraftSlideText] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedSong = useMemo(
    () => songs.find((s) => s.id === selectedSongId) ?? songs[0] ?? null,
    [songs, selectedSongId]
  );

  const filteredSongs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return songs;
    return songs.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q) ||
        s.slides.some((sl) => sl.text.toLowerCase().includes(q))
    );
  }, [songs, search]);

  const liveSlideId =
    liveState.content.kind === 'song' && liveState.content.songId === selectedSong?.id
      ? liveState.content.slide.id
      : null;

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

  const currentBgValue = useMemo(() => {
    if (!selectedSong) return '__global__';
    if (selectedSong.customMediaId) return `media:${selectedSong.customMediaId}`;
    if (selectedSong.themeId) return `theme:${selectedSong.themeId}`;
    return '__global__';
  }, [selectedSong]);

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
    selectedSong && (selectedSong.themeId || selectedSong.customMediaId || selectedSong.typographyStyle)
  );

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden">
      {/* Left Library / Service Order Pane */}
      <div
        className={`flex w-[300px] shrink-0 flex-col border-r border-[#222B36] bg-[#0D1117] transition-colors ${
          isDragging ? 'bg-emerald-950/30' : ''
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
        <div className="border-b border-[#222B36] p-3">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#090C10] p-1">
            <button
              type="button"
              onClick={() => setListMode('songs')}
              className={`h-8 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                listMode === 'songs'
                  ? 'bg-[#171E27] text-white'
                  : 'text-[#8A96A6] hover:text-white'
              }`}
            >
              Acervo ({songs.length})
            </button>
            <button
              type="button"
              onClick={() => setListMode('service')}
              className={`h-8 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                listMode === 'service'
                  ? 'bg-[#171E27] text-white'
                  : 'text-[#8A96A6] hover:text-white'
              }`}
            >
              Roteiro ({serviceOrder.length})
            </button>
          </div>

          {listMode === 'songs' && (
            <>
              {/* Search */}
              <div className="relative mt-2.5">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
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
                  placeholder="Filtrar ou buscar música online..."
                  className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] pl-8 pr-3 text-xs text-[#F3F6FA] placeholder-[#64748B] focus:border-emerald-500 focus:outline-none"
                />
              </div>

              {/* Primary Acquisition Bar */}
              <div className="mt-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenOnlineSearch(search.trim() || undefined)}
                  className="flex h-8 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
                >
                  <Globe className="h-3.5 w-3.5" />
                  Buscar Letras Online
                </button>
                <button
                  type="button"
                  onClick={onOpenNewSong}
                  title="Nova música manual ou colar letra"
                  className="flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-[#222B36] bg-[#171E27] px-2.5 text-xs font-medium text-[#E2E8F0] transition-colors hover:bg-[#1F2937]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nova
                </button>
              </div>

              {/* Batch Import / Backup Row */}
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#8A96A6]">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1 transition-colors hover:text-emerald-400"
                >
                  <Upload className="h-3 w-3" />
                  Importar .txt / .json / .xml
                </button>
                <button
                  type="button"
                  onClick={() => exportLibraryToJson(songs)}
                  className="flex items-center gap-1 transition-colors hover:text-white"
                >
                  <Download className="h-3 w-3" />
                  Backup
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
            </>
          )}

          {importFeedback && (
            <div className="mt-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-300">
              {importFeedback}
            </div>
          )}
        </div>

        {/* Song List or Service Order */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {listMode === 'songs' ? (
            filteredSongs.length === 0 ? (
              <div className="p-5 text-center">
                <p className="text-xs text-[#8A96A6]">
                  Nenhuma música local encontrada para “{search}”.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenOnlineSearch(search.trim() || undefined)}
                  className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
                >
                  <Globe className="h-3.5 w-3.5" />
                  Buscar “{search.trim() || 'letras'}” online
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#1A212C]">
                {filteredSongs.map((song) => {
                  const isSelected = song.id === selectedSong?.id;
                  const isLive =
                    liveState.content.kind === 'song' && liveState.content.songId === song.id;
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
                          ? 'bg-[#171E27] text-white'
                          : 'text-[#CBD5E1] hover:bg-[#131922]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">{song.title}</span>
                          {isLive && (
                            <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                              No Ar
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-[#8A96A6]">
                          {song.artist}
                          {song.musicalKey ? ` · Tom ${song.musicalKey}` : ''}
                          {' · '}
                          <span className="tabular-nums">{song.slides.length} slides</span>
                          {linkedTheme ? ` · ${linkedTheme.name}` : song.customMediaId ? ' · Mídia' : ''}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddToService(song);
                          }}
                          title="Adicionar ao roteiro do culto"
                          className="flex h-7 w-7 items-center justify-center rounded text-[#8A96A6] hover:bg-[#222B36] hover:text-emerald-400"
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
                          className="flex h-7 w-7 items-center justify-center rounded text-[#8A96A6] hover:bg-[#222B36] hover:text-white"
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
                          className="flex h-7 w-7 items-center justify-center rounded text-[#8A96A6] hover:bg-[#222B36] hover:text-rose-400"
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
            <div className="p-6 text-center text-xs text-[#64748B]">
              Roteiro vazio. Clique no ícone de lista ao lado de uma música no Acervo para montar a ordem do culto.
            </div>
          ) : (
            <div className="divide-y divide-[#1A212C]">
              {serviceOrder.map((item, idx) => (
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
                  className="group flex cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-[#CBD5E1] transition-colors hover:bg-[#131922]"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="w-5 shrink-0 font-mono text-xs text-[#64748B] tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-white">{item.label}</div>
                      <div className="truncate text-xs text-[#8A96A6]">
                        {item.type === 'song'
                          ? 'Louvor'
                          : item.type === 'bible'
                            ? 'Bíblia'
                            : 'Aviso'}
                        {item.subtitle ? ` · ${item.subtitle}` : ''}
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
                      className="flex h-6 w-6 items-center justify-center rounded text-[#8A96A6] hover:bg-[#222B36] hover:text-white disabled:opacity-30"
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
                      className="flex h-6 w-6 items-center justify-center rounded text-[#8A96A6] hover:bg-[#222B36] hover:text-white disabled:opacity-30"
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
                      className="flex h-6 w-6 items-center justify-center rounded text-[#8A96A6] hover:bg-[#222B36] hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Slide Cue Deck */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#090C10]">
        {selectedSong ? (
          <>
            {/* Song Title Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222B36] bg-[#0D1117] px-6 py-3.5">
              <div className="min-w-0">
                <h1 className="truncate text-lg font-semibold tracking-tight text-white">
                  {selectedSong.title}
                </h1>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#8A96A6]">
                  <span>{selectedSong.artist}</span>
                  {selectedSong.musicalKey && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Tom {selectedSong.musicalKey}</span>
                    </>
                  )}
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

              <div className="flex shrink-0 items-center gap-2">
                {/* List / Grid View Switcher */}
                <div
                  className="flex items-center gap-0.5 rounded-lg border border-[#222B36] bg-[#090C10] p-0.5"
                  role="group"
                  aria-label="Modo de exibição dos slides"
                >
                  <button
                    type="button"
                    onClick={() => setDeckView('list')}
                    className={`flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      deckView === 'list'
                        ? 'bg-[#171E27] text-white'
                        : 'text-[#8A96A6] hover:text-white'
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
                        ? 'bg-[#171E27] text-white'
                        : 'text-[#8A96A6] hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    Grade
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onEditSong(selectedSong)}
                  className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#222B36] bg-[#11161D] px-3 text-xs font-medium text-[#E2E8F0] transition-colors hover:bg-[#171E27]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Editar Letra
                </button>
                <button
                  type="button"
                  onClick={() => onProjectSlide(selectedSong, 0)}
                  className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
                >
                  Projetar Início
                </button>
              </div>
            </div>

            {/* Per-Song Automatic Theme & Typography Link Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1A222E] bg-[#0B0F15] px-6 py-2">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-[#8A96A6]">
                  <Palette className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="whitespace-nowrap">Fundo da música</span>
                  <select
                    value={currentBgValue}
                    onChange={(e) => handleSongBgChange(e.target.value)}
                    className="h-7 rounded-md border border-[#222B36] bg-[#11161D] px-2 text-xs text-[#E2E8F0] focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="__global__">Usar fundo global</option>
                    <optgroup label="Temas Atmosféricos">
                      {THEME_PRESETS.map((t) => (
                        <option key={t.id} value={`theme:${t.id}`}>
                          {t.name}
                        </option>
                      ))}
                    </optgroup>
                    {customMedia.length > 0 && (
                      <optgroup label="Mídia Enviada">
                        {customMedia.map((m) => (
                          <option key={m.id} value={`media:${m.id}`}>
                            {m.kind === 'video' ? 'Vídeo: ' : 'Foto: '}
                            {m.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </label>

                <label className="flex items-center gap-2 text-xs text-[#8A96A6]">
                  <Type className="h-3.5 w-3.5 text-[#8A96A6]" />
                  <span className="whitespace-nowrap">Tipografia</span>
                  <select
                    value={selectedSong.typographyStyle ?? '__global__'}
                    onChange={(e) => handleSongTypographyChange(e.target.value)}
                    className="h-7 rounded-md border border-[#222B36] bg-[#11161D] px-2 text-xs text-[#E2E8F0] focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="__global__">Estilo global</option>
                    {TYPOGRAPHY_LABELS.map((style) => (
                      <option key={style.id} value={style.id}>
                        {style.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-3 text-[11px] text-[#64748B]">
                {hasLinkedVisuals && (
                  <span className="font-medium text-emerald-400">
                    Visual automático ao projetar
                  </span>
                )}
                <span>Duplo clique em um slide para corrigir texto</span>
              </div>
            </div>

            {/* Inline Kinetic Emphasis & Alignment Quick-Bar */}
            {inspectedSlide && inspectedLayout && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2733] bg-[#0F141B] px-6 py-2.5">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs text-[#8A96A6]">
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
                            ? 'bg-emerald-600 font-editorial-serif italic font-bold text-white'
                            : 'bg-[#171E27] text-[#CBD5E1] hover:bg-[#222B36] hover:text-white'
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
                    className="ml-1 flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-[#8A96A6] transition-colors hover:bg-[#171E27] hover:text-emerald-400"
                  >
                    <Sparkles className="h-3 w-3" />
                    Auto
                  </button>
                </div>

                {/* Alignment segmented control */}
                <div className="flex shrink-0 items-center gap-1 rounded-lg bg-[#090C10] p-1">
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
                            ? 'bg-[#171E27] text-white'
                            : 'text-[#8A96A6] hover:text-white'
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
                        {showSectionHeader && (
                          <div className="mb-1.5 mt-4 first:mt-0 px-2 text-xs font-semibold text-[#8A96A6]">
                            {slide.section}
                          </div>
                        )}
                        <div
                          role="button"
                          tabIndex={0}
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
                          className={`group flex w-full cursor-pointer items-center justify-between gap-4 rounded-lg border px-4 py-3 text-left transition-all ${
                            isLive
                              ? 'border-emerald-500/70 bg-emerald-600/22 text-white shadow-[0_0_0_1px_rgba(16,185,129,0.2)]'
                              : 'border-[#1B222D] bg-[#11161D] text-[#D8E1EC] hover:border-[#2C3747] hover:bg-[#151C26]'
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-baseline gap-3.5">
                            <span
                              className={`w-6 shrink-0 font-mono text-xs tabular-nums ${
                                isLive ? 'font-semibold text-emerald-300' : 'text-[#64748B]'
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
                                  className="h-8 min-w-0 flex-1 rounded-md border border-emerald-500 bg-[#090C10] px-2.5 text-sm text-white focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={commitInlineEdit}
                                  title="Salvar alteração (Enter)"
                                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald-600 text-white hover:bg-emerald-500"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={cancelInlineEdit}
                                  title="Cancelar (Esc)"
                                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#222B36] bg-[#11161D] text-[#8A96A6] hover:text-white"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="min-w-0 flex-1 truncate text-[15px]">
                                {layout.prefix && (
                                  <span className="font-semibold uppercase tracking-[0.03em]">
                                    {layout.prefix}{' '}
                                  </span>
                                )}
                                {layout.emphasisWord && (
                                  <span
                                    className={`font-editorial-serif text-[18px] italic font-bold ${
                                      isLive ? 'text-emerald-200' : 'text-emerald-400/95'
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
                              </div>
                            )}
                          </div>

                          {!isEditing && (
                            <div className="flex shrink-0 items-center gap-2.5 text-[11px]">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  startInlineEdit(slide);
                                }}
                                title="Corrigir texto deste slide"
                                className="flex h-7 w-7 items-center justify-center rounded text-[#8A96A6] opacity-0 transition-opacity hover:bg-[#222B36] hover:text-white group-hover:opacity-100 focus:opacity-100"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <span className={isLive ? 'text-emerald-200/80' : 'text-[#64748B]'}>
                                {layout.resolvedAlignment === 'center' ? 'Centro' : 'Esq.'}
                              </span>
                              {isLive && (
                                <span className="font-semibold uppercase tracking-wider text-emerald-300">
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
                /* 16:9 Visual Thumbnail Grid (ProPresenter Style) */
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
                        role="button"
                        tabIndex={0}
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
                        className={`group relative flex aspect-video cursor-pointer flex-col justify-between overflow-hidden rounded-lg border p-3.5 transition-all ${
                          isLive
                            ? 'border-emerald-400 ring-2 ring-emerald-500/40'
                            : 'border-[#222B36] hover:border-[#3A485C]'
                        }`}
                        style={{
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
                                isLive ? 'text-emerald-300' : 'text-white/75'
                              }`}
                            >
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            {slide.section && (
                              <span className="truncate text-white/60">· {slide.section}</span>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {isLive && (
                              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                                Ao Vivo
                              </span>
                            )}
                            {!isEditing && (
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
                                className="w-full resize-none rounded-md border border-emerald-400 bg-black/80 p-2 text-xs text-white focus:outline-none"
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
                                  className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                                >
                                  Salvar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p
                              className={`line-clamp-3 leading-snug text-white drop-shadow ${
                                resolvedTypographyStyle === 'cinema'
                                  ? 'font-editorial-serif text-[15px] italic font-medium'
                                  : resolvedTypographyStyle === 'minimal'
                                    ? 'text-[14px] font-light tracking-tight'
                                    : resolvedTypographyStyle === 'bold'
                                      ? 'text-[14px] font-extrabold uppercase tracking-[0.04em]'
                                      : 'text-[13px] font-bold uppercase tracking-[0.04em]'
                              }`}
                            >
                              {resolvedTypographyStyle === 'editorial' ? (
                                <>
                                  {layout.prefix && <span>{layout.prefix} </span>}
                                  {layout.emphasisWord && (
                                    <span className="font-editorial-serif text-[16px] italic font-bold normal-case tracking-normal">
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
                        <div className="relative z-10 flex items-center justify-between text-[10px] text-white/55">
                          <span>{layout.resolvedAlignment === 'center' ? 'Centro' : 'Esquerda'}</span>
                          <span className="truncate">{resolvedSongTheme.name}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-10 text-center">
            <p className="text-base font-medium text-[#CBD5E1]">Nenhuma música selecionada</p>
            <p className="mt-1 text-sm text-[#8A96A6]">
              Busque online ou adicione uma música para iniciar a projeção.
            </p>
            <button
              type="button"
              onClick={() => onOpenOnlineSearch()}
              className="mt-4 flex h-10 items-center gap-2 rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              <Globe className="h-4 w-4" />
              Buscar Letra Online
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

