import { useEffect, useState } from 'react';
import { Check, Loader2, Music, Plus, Search, X } from 'lucide-react';
import {
  parseKineticSlide,
  parseRawLyricsToSlides,
  type SongSlideDensity,
} from '../../lib/typographyEngine';
import type { Song } from '../../types/worship';

interface OnlineLyricResult {
  id: string;
  trackName: string;
  artistName: string;
  albumName: string;
  duration: number;
  plainLyrics: string;
}

interface OnlineLyricsModalProps {
  initialQuery?: string;
  onClose: () => void;
  onImportSong: (song: Song, addToService: boolean) => void;
}

const QUICK_SEARCHES = [
  'A Casa é Sua Casa Worship',
  'Bondade de Deus Isaias Saad',
  'Lugar Secreto Gabriela Rocha',
  'É Tudo Sobre Você Morada',
  'Todavia Me Alegrarei',
];

export function OnlineLyricsModal({
  initialQuery = '',
  onClose,
  onImportSong,
}: OnlineLyricsModalProps) {
  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<OnlineLyricResult[]>([]);
  const [selected, setSelected] = useState<OnlineLyricResult | null>(null);
  const [importedIds, setImportedIds] = useState<Set<string>>(new Set());
  const [slideDensity, setSlideDensity] = useState<SongSlideDensity>(() => {
    try {
      return localStorage.getItem('lumina_song_slide_density') === 'grouped' ? 'grouped' : 'short';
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

  const runSearch = async (searchQuery: string) => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setError('Digite pelo menos 2 caracteres para buscar.');
      return;
    }
    setQuery(trimmed);
    setLoading(true);
    setError(null);
    setSelected(null);

    try {
      const resp = await fetch(`/api/lyrics/search?q=${encodeURIComponent(trimmed)}`);
      const data = (await resp.json()) as { results?: OnlineLyricResult[]; error?: string };
      if (!resp.ok) {
        setError(data.error || 'Não foi possível consultar o catálogo de letras.');
        setResults([]);
        return;
      }
      const list = data.results ?? [];
      setResults(list);
      if (list.length > 0) {
        setSelected(list[0]);
      } else {
        setError('Nenhuma letra encontrada para essa busca. Tente outro título ou nome do artista.');
      }
    } catch {
      setError('Erro de conexão ao buscar letras online.');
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

  const previewSlides = selected
    ? parseRawLyricsToSlides(selected.plainLyrics, {
        stripChords: true,
        density: slideDensity,
      })
    : [];

  const handleConfirmImport = (addToService: boolean) => {
    if (!selected) return;
    const slides = parseRawLyricsToSlides(selected.plainLyrics, {
      stripChords: true,
      density: slideDensity,
    });
    if (slides.length === 0) return;

    const newSong: Song = {
      id: `song-online-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title: selected.trackName,
      artist: selected.artistName,
      slides,
      updatedAt: Date.now(),
    };

    onImportSong(newSong, addToService);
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
              Buscar Letra Online
            </h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              Pesquise no catálogo público LRCLIB e importe já formatado em slides com destaque editorial.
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
                placeholder="Digite o nome do louvor ou ministério (ex: Bondade de Deus Isaias Saad)..."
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
            <span>Sugestões rápidas:</span>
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
                  Encontre letras em segundos
                </p>
                <p className="mt-1 max-w-xs text-xs text-studio-muted">
                  Busque por título ou artista acima. Depois de importada, a música fica salva localmente no seu computador para uso offline.
                </p>
              </div>
            )}

            {!loading && results.length > 0 && (
              <div className="divide-y divide-studio-border-subtle">
                {results.map((item) => {
                  const isSel = selected?.id === item.id;
                  const isImported = importedIds.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelected(item)}
                      className={`flex w-full items-start justify-between gap-3 px-5 py-3.5 text-left transition-colors ${
                        isSel
                          ? 'bg-blue-500/12 text-white'
                          : 'text-studio-body hover:bg-studio-elevated'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">{item.trackName}</div>
                        <div className="mt-0.5 truncate text-xs text-studio-muted">
                          {item.artistName}
                          {item.albumName ? ` · ${item.albumName}` : ''}
                        </div>
                      </div>
                      {isImported && (
                        <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-blue-400">
                          <Check className="h-3.5 w-3.5" />
                          Salva
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Slide Preview */}
          <div className="flex min-h-0 flex-col md:col-span-7">
            {selected ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border bg-studio-panel px-5 py-3.5">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-studio-text">
                      {selected.trackName}
                    </h3>
                    <p className="truncate text-xs text-studio-muted">
                      {selected.artistName} · {previewSlides.length} slides gerados automaticamente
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
                        Menos frases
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
                        Mais frases
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleConfirmImport(false)}
                      className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-elevated px-3.5 text-xs font-medium text-studio-text transition-colors hover:bg-studio-hover"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Salvar no Acervo
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmImport(true)}
                      className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-500"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Importar e Projetar
                    </button>
                  </div>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto p-5">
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
