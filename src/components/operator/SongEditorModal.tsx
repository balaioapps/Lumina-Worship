import { useMemo, useState } from 'react';
import { Minus, Plus, Save, X } from 'lucide-react';
import {
  extractMusicMetadataFromRaw,
  inferSongSlideDensity,
  parseKineticSlide,
  parseRawLyricsToSlides,
  transposeMusicalKey,
  transposeRawLyricsChords,
  type SongSlideDensity,
} from '../../lib/typographyEngine';
import type { Song } from '../../types/worship';

interface SongEditorModalProps {
  initialSong?: Song | null;
  onClose: () => void;
  onSave: (song: Song) => void;
}

function serializeSongToText(song: Song): string {
  const lines: string[] = [];
  let lastSection: string | undefined;

  for (const slide of song.slides) {
    if (slide.section && slide.section !== lastSection) {
      if (lines.length > 0) lines.push('');
      lines.push(`[${slide.section}]`);
      lastSection = slide.section;
    }
    if (slide.chords) {
      lines.push(slide.chords);
    }
    lines.push(slide.text);
  }
  return lines.join('\n');
}

export function SongEditorModal({ initialSong, onClose, onSave }: SongEditorModalProps) {
  const [title, setTitle] = useState(initialSong?.title ?? '');
  const [artist, setArtist] = useState(initialSong?.artist ?? '');
  const [musicalKey, setMusicalKey] = useState(initialSong?.musicalKey ?? '');
  const [bpm, setBpm] = useState(initialSong?.bpm ? String(initialSong.bpm) : '');
  const [rawLyrics, setRawLyrics] = useState(initialSong ? serializeSongToText(initialSong) : '');
  const [stripChords, setStripChords] = useState(true);
  const [slideDensity, setSlideDensity] = useState<SongSlideDensity>(() => {
    if (initialSong?.slides?.length) {
      return inferSongSlideDensity(initialSong.slides);
    }
    try {
      return localStorage.getItem('lumina_song_slide_density') === 'grouped' ? 'grouped' : 'short';
    } catch {
      return 'short';
    }
  });
  const [splitLongLines, setSplitLongLines] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const parsedSlides = useMemo(
    () =>
      parseRawLyricsToSlides(rawLyrics, {
        stripChords,
        splitLongLines: slideDensity === 'short' ? splitLongLines : false,
        density: slideDensity,
      }),
    [rawLyrics, stripChords, splitLongLines, slideDensity]
  );

  const handleSelectDensity = (next: SongSlideDensity) => {
    setSlideDensity(next);
    try {
      localStorage.setItem('lumina_song_slide_density', next);
    } catch {
      // ignore storage quota errors
    }
  };

  const handleRawLyricsChange = (nextRaw: string) => {
    setRawLyrics(nextRaw);
    setFormError(null);

    const detected = extractMusicMetadataFromRaw(nextRaw);
    if (!musicalKey.trim() && detected.musicalKey) {
      setMusicalKey(detected.musicalKey);
    }
    if (!bpm.trim() && detected.bpm) {
      setBpm(String(detected.bpm));
    }
  };

  const handleTransposeInModal = (semitones: number) => {
    if (musicalKey.trim()) {
      setMusicalKey((prev) => transposeMusicalKey(prev, semitones));
    }
    setRawLyrics((prev) => transposeRawLyricsChords(prev, semitones));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Informe o título da música.');
      return;
    }
    if (parsedSlides.length === 0) {
      setFormError('Cole ou digite ao menos uma linha de letra.');
      return;
    }

    const song: Song = {
      id:
        initialSong?.id ??
        `song-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      artist: artist.trim() || 'Acervo Local',
      musicalKey: musicalKey.trim() || undefined,
      bpm: bpm.trim() ? Number(bpm) || undefined : undefined,
      themeId: initialSong?.themeId,
      customMediaId: initialSong?.customMediaId,
      typographyStyle: initialSong?.typographyStyle,
      slides: parsedSlides,
      updatedAt: Date.now(),
    };

    onSave(song);
  };

  const detectedChordsCount = parsedSlides.filter((s) => Boolean(s.chords)).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="song-editor-title"
    >
      <form
        onSubmit={handleSubmit}
        className="flex h-[min(88vh,780px)] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-surface shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-studio-border px-6 py-4">
          <div>
            <h2 id="song-editor-title" className="text-base font-semibold text-studio-text">
              {initialSong ? 'Editar Música' : 'Nova Música / Colagem Inteligente'}
            </h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              Cole a letra inteira (mesmo com cifras). As cifras ficam ocultas no telão e vão direto para o Retorno de Palco.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar editor"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Metadata fields */}
        <div className="grid grid-cols-1 gap-3 border-b border-studio-border px-6 py-4 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label className="mb-1 block text-xs font-medium text-studio-muted">Título</label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setFormError(null);
              }}
              placeholder="Ex: Ele Entrou em Casa"
              className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-sm text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="mb-1 block text-xs font-medium text-studio-muted">Artista / Ministério</label>
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="Ex: Casa Worship"
              className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-sm text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-medium text-studio-muted">Tom / Transpor</label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleTransposeInModal(-1)}
                title="Descer ½ tom"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-body transition-colors hover:border-blue-500/50 hover:text-studio-text"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <input
                type="text"
                value={musicalKey}
                onChange={(e) => setMusicalKey(e.target.value)}
                placeholder="E, G, Bm"
                className="h-9 min-w-0 flex-1 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-center text-sm font-semibold text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleTransposeInModal(1)}
                title="Subir ½ tom"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-body transition-colors hover:border-blue-500/50 hover:text-studio-text"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="sm:col-span-1">
            <label className="mb-1 block text-xs font-medium text-studio-muted">BPM</label>
            <input
              type="number"
              value={bpm}
              onChange={(e) => setBpm(e.target.value)}
              placeholder="72"
              className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-2 font-mono text-sm text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none tabular-nums"
            />
          </div>
        </div>

        {/* Split editor + live preview */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-12">
          <div className="flex min-h-0 flex-col border-b border-studio-border p-5 md:col-span-6 md:border-b-0 md:border-r">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-studio-body">Letra Bruta / Cifra</span>
              <div className="flex flex-wrap items-center gap-3 text-studio-muted">
                <div
                  className="flex items-center gap-0.5 rounded-lg border border-studio-border bg-studio-bg p-0.5"
                  role="group"
                  aria-label="Organização dos slides"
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
                <label className="flex cursor-pointer items-center gap-1.5" title="Oculta cifras no telão e envia para o Retorno de Palco">
                  <input
                    type="checkbox"
                    checked={stripChords}
                    onChange={(e) => setStripChords(e.target.checked)}
                    className="rounded border-studio-border accent-blue-500"
                  />
                  Cifras no palco
                </label>
                {slideDensity === 'short' && (
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={splitLongLines}
                      onChange={(e) => setSplitLongLines(e.target.checked)}
                      className="rounded border-studio-border accent-blue-500"
                    />
                    Quebrar longas
                  </label>
                )}
              </div>
            </div>
            <textarea
              value={rawLyrics}
              onChange={(e) => handleRawLyricsChange(e.target.value)}
              placeholder={`Tom: G\nBPM: 72\n\n[Verso 1]\nG          D/F#\nEle *entrou* em casa\nEm7        C9\nEle está na *mesa*`}
              className="min-h-0 flex-1 resize-none rounded-lg border border-studio-border bg-studio-bg p-3.5 font-mono text-sm leading-relaxed text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex min-h-0 flex-col bg-studio-panel p-5 md:col-span-6">
            <div className="mb-2.5 flex items-center justify-between text-xs">
              <span className="font-medium text-studio-body">
                Prévia dos Slides ({parsedSlides.length})
              </span>
              <span className="text-studio-muted">
                {detectedChordsCount > 0
                  ? `${detectedChordsCount} slides com cifra para o palco`
                  : 'Palavra destacada = itálico gigante'}
              </span>
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
              {parsedSlides.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-studio-subtle">
                  Os slides formatados aparecerão aqui em tempo real.
                </div>
              ) : (
                parsedSlides.map((slide, idx) => {
                  const layout = parseKineticSlide(slide, idx);
                  return (
                    <div
                      key={slide.id}
                      className="rounded-lg border border-studio-border-subtle bg-studio-surface px-3.5 py-2.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-studio-subtle">
                        <span className="font-mono tabular-nums">
                          Slide {String(idx + 1).padStart(2, '0')}
                          {slide.section ? ` · ${slide.section}` : ''}
                        </span>
                        <span>{layout.resolvedAlignment === 'center' ? 'Centro' : 'Esquerda'}</span>
                      </div>
                      {slide.chords && (
                        <div className="mt-1 font-mono text-xs font-semibold tracking-wide text-amber-700 dark:text-amber-300">
                          {slide.chords}
                        </div>
                      )}
                      <div
                        className={`mt-1 text-sm text-studio-body ${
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
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-studio-border px-6 py-3.5">
          <div className="text-xs text-rose-400">{formError || ''}</div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-studio-border px-4 text-xs font-medium text-studio-body transition-colors hover:bg-studio-elevated"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
            >
              <Save className="h-3.5 w-3.5" />
              Salvar Música
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
