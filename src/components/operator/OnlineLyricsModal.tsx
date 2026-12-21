import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, Music, Plus, Search, X } from 'lucide-react';
import {
  extractMusicMetadataFromRaw,
  hasChordsInRawText,
  parseKineticSlide,
  parseRawLyricsToSlides,
  stripChordsFromRawLyrics,
  stripTablaturesFromRawLyrics,
  type SongSlideDensity,
} from '../../lib/typographyEngine';
import type { Song } from '../../types/worship';

interface UnifiedSongSearchItem {
  id: string;
  title: string;
  artist: string;
  albumName?: string;
  source: 'cifraclub' | 'lrclib';
  cifraPath?: string;
  plainLyrics?: string;
  matchedBySnippet?: boolean;
}

interface LoadedSongPayload {
  rawText: string;
  chordSheet?: string;
  musicalKey?: string;
  bpm?: number;
  source: 'cifraclub' | 'lrclib';
}

interface OnlineLyricsModalProps {
  initialQuery?: string;
  onClose: () => void;
  onImportSong: (song: Song, addToService: boolean) => void;
}

const QUICK_SEARCHES = [
  'Fernandinho',
  'Galileu Fernandinho',
  'posso crer no amanhã',
  'Bondade de Deus Isaias Saad',
  'Lugar Secreto Gabriela Rocha',
];

export function OnlineLyricsModal({
  initialQuery = '',
  onClose,
  onImportSong,
}: OnlineLyricsModalProps) {
  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [fetchingId, setFetchingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [results, setResults] = useState<UnifiedSongSearchItem[]>([]);
  const [selected, setSelected] = useState<UnifiedSongSearchItem | null>(null);
  const [loadedById, setLoadedById] = useState<Record<string, LoadedSongPayload>>({});
  const [importedIds, setImportedIds] = useState<Set<string>>(new Set());
  const fetchTokenRef = useRef(0);

  const [slideDensity, setSlideDensity] = useState<SongSlideDensity>(() => {
    try {
      const saved = localStorage.getItem('lumina_song_slide_density');
      if (saved === 'grouped' || saved === 'full' || saved === 'short') return saved;
      return 'short';
    } catch {
      return 'short';
    }
  });

  const handleSelectDensity = (next: SongSlideDensity) => {
    setSlideDensity(next);
    try {
      localStorage.setItem('lumina_song_slide_density', next);
    } catch {
      // ignore storage quota errors
    }
  };

  const loadSongContent = async (item: UnifiedSongSearchItem) => {
    setSelected(item);
    setFetchError(null);

    if (loadedById[item.id]) {
      setFetchingId(null);
      return;
    }

    // LRCLIB results already carry plainLyrics inline
    if (item.source === 'lrclib' && item.plainLyrics) {
      const meta = extractMusicMetadataFromRaw(item.plainLyrics);
      setLoadedById((prev) => ({
        ...prev,
        [item.id]: {
          rawText: item.plainLyrics!,
          musicalKey: meta.musicalKey,
          bpm: meta.bpm,
          source: 'lrclib',
        },
      }));
      setFetchingId(null);
      return;
    }

    const token = ++fetchTokenRef.current;
    setFetchingId(item.id);
    try {
      const params = new URLSearchParams();
      if (item.cifraPath) params.set('path', item.cifraPath);
      params.set('title', item.title);
      params.set('artist', item.artist);

      const resp = await fetch(`/api/songs/fetch?${params.toString()}`);
      const data = (await resp.json()) as {
        rawText?: string;
        musicalKey?: string;
        hasChords?: boolean;
        source?: 'cifraclub' | 'lrclib';
        error?: string;
      };

      if (token !== fetchTokenRef.current) return;

      if (!resp.ok || !data.rawText) {
        setFetchError(data.error || 'Não foi possível carregar esta música agora.');
        return;
      }

      const withoutTabs = stripTablaturesFromRawLyrics(data.rawText);
      const cleanedRawText = stripChordsFromRawLyrics(withoutTabs);
      const detected = extractMusicMetadataFromRaw(data.rawText);
      const resolvedKey = (data.musicalKey || detected.musicalKey || '').trim() || undefined;
      const containsChords = Boolean(data.hasChords) || hasChordsInRawText(withoutTabs);
      const cleanedChordSheet = containsChords
        ? withoutTabs.replace(/\r\n/g, '\n').replace(/^\s*\n+|\s+$/g, '') || undefined
        : undefined;

      setLoadedById((prev) => ({
        ...prev,
        [item.id]: {
          rawText: cleanedRawText,
          chordSheet: cleanedChordSheet,
          musicalKey: resolvedKey,
          bpm: detected.bpm,
          source: data.source === 'cifraclub' ? 'cifraclub' : 'lrclib',
        },
      }));
    } catch {
      if (token === fetchTokenRef.current) {
        setFetchError('Erro de conexão ao carregar a música. Tente novamente.');
      }
    } finally {
      if (token === fetchTokenRef.current) {
        setFetchingId(null);
      }
    }
  };

  const runSearch = async (searchQuery: string) => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setError('Digite pelo menos 2 caracteres para buscar.');
      return;
    }
    setQuery(trimmed);
    setLoading(true);
    setError(null);
    setFetchError(null);
    setSelected(null);

    try {
      const resp = await fetch(`/api/songs/search?q=${encodeURIComponent(trimmed)}`);
      const data = (await resp.json()) as {
        results?: UnifiedSongSearchItem[];
        error?: string;
      };
      if (!resp.ok) {
        setError(data.error || 'Não foi possível consultar o catálogo online.');
        setResults([]);
        return;
      }
      const list = Array.isArray(data.results) ? data.results : [];
      setResults(list);
      if (list.length > 0) {
        void loadSongContent(list[0]);
      } else {
        setError(
          'Nenhuma música encontrada para essa busca. Tente o nome do louvor, só o cantor ou um trecho conhecido.'
        );
      }
    } catch {
      setError('Erro de conexão ao buscar músicas online.');
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery.trim().length >= 2) {
      void runSearch(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeLoaded = selected ? loadedById[selected.id] ?? null : null;

  const previewSlides = useMemo(() => {
    if (!activeLoaded?.rawText) return [];
    return parseRawLyricsToSlides(activeLoaded.rawText, {
      stripChords: true,
      density: slideDensity,
    });
  }, [activeLoaded?.rawText, slideDensity]);

  const handleConfirmImport = (projectNow: boolean) => {
    if (!selected || !activeLoaded?.rawText) return;
    const cleanSlides = parseRawLyricsToSlides(activeLoaded.rawText, {
      stripChords: true,
      density: slideDensity,
    }).map(({ chords: _c, chordLines: _cl, ...rest }) => rest);
    if (cleanSlides.length === 0) return;

    const newSong: Song = {
      id: `song-online-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title: selected.title,
      artist: selected.artist,
      musicalKey: activeLoaded.musicalKey,
      originalKey: activeLoaded.musicalKey,
      transposeSemitones: 0,
      preferFlats: activeLoaded.musicalKey
        ? activeLoaded.musicalKey.includes('b') || activeLoaded.musicalKey.includes('♭')
        : undefined,
      bpm: activeLoaded.bpm,
      slideDensity,
      sourceLyrics: activeLoaded.rawText.trim() || undefined,
      chordSheet: activeLoaded.chordSheet,
      slides: cleanSlides,
      updatedAt: Date.now(),
    };

    onImportSong(newSong, projectNow);
    setImportedIds((prev) => new Set(prev).add(selected.id));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="online-lyrics-title"
    >
      <div className="flex h-[min(86vh,760px)] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-surface shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-studio-border px-6 py-4">
          <div>
            <h2 id="online-lyrics-title" className="text-base font-semibold text-studio-text">
              Buscar Música Online
            </h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              Pesquise pelo nome, cantor ou trecho. Ao importar, o telão recebe apenas a letra limpa e a Tela dos Músicos recebe a letra com cifra completa.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca online"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search form */}
        <div className="border-b border-studio-border px-6 py-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch(query);
            }}
            className="flex items-center gap-3"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Digite o louvor, só o cantor ou um trecho da letra (ex: posso crer no amanhã)..."
                autoFocus
                className="h-10 w-full rounded-lg border border-studio-border bg-studio-bg pl-10 pr-4 text-sm text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-5 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Buscar
            </button>
          </form>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-studio-muted">
            <span>Exemplos:</span>
            {QUICK_SEARCHES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => void runSearch(item)}
                className="text-blue-400 underline-offset-4 transition-colors hover:text-blue-700 dark:text-blue-300 hover:underline"
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-12">
          {/* Results List */}
          <div className="min-h-0 overflow-y-auto border-b border-studio-border md:col-span-5 md:border-b-0 md:border-r">
            {loading && (
              <div className="space-y-3 p-5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div key={n} className="h-14 animate-pulse rounded-lg bg-studio-elevated" />
                ))}
              </div>
            )}

            {!loading && error && (
              <div className="p-6 text-sm text-amber-700 dark:text-amber-300">{error}</div>
            )}

            {!loading && !error && results.length === 0 && (
              <div className="flex h-full flex-col items-center justify-center p-8 text-center">
                <Music className="h-8 w-8 text-studio-subtle" />
                <p className="mt-3 text-sm font-medium text-studio-body">
                  Encontre louvores em segundos
                </p>
                <p className="mt-1 max-w-xs text-xs text-studio-muted">
                  Digite o nome da música, apenas o cantor ou qualquer trecho da letra. Depois de importada, a música fica salva no seu computador para uso offline.
                </p>
              </div>
            )}

            {!loading && results.length > 0 && (
              <div className="divide-y divide-studio-border-subtle">
                {results.map((item) => {
                  const isSel = selected?.id === item.id;
                  const isImported = importedIds.has(item.id);
                  const isItemFetching = fetchingId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void loadSongContent(item)}
                      className={`flex w-full items-start justify-between gap-3 px-5 py-3.5 text-left transition-colors ${
                        isSel
                          ? 'bg-blue-500/12 text-studio-text'
                          : 'text-studio-body hover:bg-studio-elevated'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">{item.title}</div>
                        <div className="mt-0.5 truncate text-xs text-studio-muted">
                          {item.artist}
                          {item.matchedBySnippet ? ' · Encontrado pelo trecho' : ''}
                        </div>
                      </div>
                      {isItemFetching ? (
                        <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-blue-400" />
                      ) : isImported ? (
                        <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-blue-400">
                          <Check className="h-3.5 w-3.5" />
                          Salva
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Slide Preview (Strictly Clean Lyrics — Zero Chords Shown to Operator) */}
          <div className="flex min-h-0 flex-col md:col-span-7">
            {selected ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border bg-studio-panel px-5 py-3.5">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-studio-text">
                      {selected.title}
                    </h3>
                    <p className="truncate text-xs text-studio-muted">
                      {selected.artist}
                      {previewSlides.length > 0
                        ? ` · ${previewSlides.length} slides`
                        : fetchingId === selected.id
                          ? ' · Carregando letra...'
                          : ''}
                      {activeLoaded?.chordSheet
                        ? ` · Cifra dos músicos pronta${activeLoaded.musicalKey ? ` (Tom ${activeLoaded.musicalKey})` : ''}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap shrink-0 items-center gap-2">
                    <div
                      className="flex items-center gap-0.5 rounded-lg border border-studio-border bg-studio-bg p-0.5"
                      role="group"
                      aria-label="Organização dos slides importados"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectDensity('short')}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          slideDensity === 'short'
                            ? 'bg-studio-elevated text-studio-text'
                            : 'text-studio-muted hover:text-studio-text'
                        }`}
                      >
                        1 linha
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectDensity('grouped')}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          slideDensity === 'grouped'
                            ? 'bg-studio-elevated text-studio-text'
                            : 'text-studio-muted hover:text-studio-text'
                        }`}
                      >
                        2–3 linhas
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectDensity('full')}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          slideDensity === 'full'
                            ? 'bg-studio-elevated text-studio-text'
                            : 'text-studio-muted hover:text-studio-text'
                        }`}
                      >
                        Bloco (4)
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={previewSlides.length === 0 || fetchingId === selected.id}
                      onClick={() => handleConfirmImport(false)}
                      className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-elevated px-3.5 text-xs font-medium text-studio-text transition-colors hover:bg-studio-hover disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Salvar no Acervo
                    </button>
                    <button
                      type="button"
                      disabled={previewSlides.length === 0 || fetchingId === selected.id}
                      onClick={() => handleConfirmImport(true)}
                      className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Importar e Projetar
                    </button>
                  </div>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto p-5">
                  {fetchingId === selected.id ? (
                    <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-studio-muted">
                      <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
                      <span>Preparando slides da música...</span>
                    </div>
                  ) : fetchError ? (
                    <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                      <p className="max-w-sm text-sm text-amber-700 dark:text-amber-300">
                        {fetchError}
                      </p>
                      <button
                        type="button"
                        onClick={() => void loadSongContent(selected)}
                        className="rounded-lg border border-studio-border bg-studio-elevated px-3.5 py-2 text-xs font-medium text-studio-text hover:bg-studio-hover"
                      >
                        Tentar novamente
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {previewSlides.map((slide, idx) => {
                        const layout = parseKineticSlide(slide, idx);
                        return (
                          <div
                            key={slide.id}
                            className="flex items-baseline gap-3 rounded-lg border border-studio-border-subtle bg-studio-panel px-4 py-2.5"
                          >
                            <span className="w-6 shrink-0 font-mono text-xs text-studio-subtle tabular-nums">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <div
                              className={`min-w-0 flex-1 text-sm text-studio-body ${
                                slide.text.includes('\n') ? 'whitespace-pre-line font-semibold leading-snug' : ''
                              }`}
                            >
                              {slide.text.includes('\n') ? (
                                slide.text.replace(/\*/g, '')
                              ) : (
                                <>
                                  {layout.prefix && (
                                    <span className="font-semibold uppercase tracking-wide text-studio-body">
                                      {layout.prefix}{' '}
                                    </span>
                                  )}
                                  {layout.emphasisWord && (
                                    <span className="font-editorial-serif text-base italic font-bold text-blue-700 dark:text-blue-300">
                                      {layout.emphasisWord}
                                    </span>
                                  )}
                                  {layout.suffix && (
                                    <span className="font-semibold uppercase tracking-wide text-studio-body">
                                      {' '}
                                      {layout.suffix}
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                            <span className="shrink-0 text-[11px] text-studio-subtle">
                              {layout.resolvedAlignment === 'center' ? 'Centro' : 'Esquerda'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex h-full items-center justify-center p-8 text-sm text-studio-subtle">
                Selecione um resultado à esquerda para visualizar os slides gerados.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
