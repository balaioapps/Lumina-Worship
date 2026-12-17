import { useMemo, useState } from 'react';
import { Save, X } from 'lucide-react';
import { parseKineticSlide, parseRawLyricsToSlides } from '../../lib/typographyEngine';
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
  const [splitLongLines, setSplitLongLines] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const parsedSlides = useMemo(
    () => parseRawLyricsToSlides(rawLyrics, { stripChords, splitLongLines }),
    [rawLyrics, stripChords, splitLongLines]
  );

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
      slides: parsedSlides,
      updatedAt: Date.now(),
    };

    onSave(song);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="song-editor-title"
    >
      <form
        onSubmit={handleSubmit}
        className="flex h-[min(88vh,780px)] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#222B36] bg-[#11161D] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#222B36] px-6 py-4">
          <div>
            <h2 id="song-editor-title" className="text-base font-semibold text-[#F3F6FA]">
              {initialSong ? 'Editar Música' : 'Nova Música / Colagem Inteligente'}
            </h2>
            <p className="mt-0.5 text-xs text-[#8A96A6]">
              Cole a letra inteira (mesmo com cifras). Use [Verso 1] ou [Refrão] para seções e *palavra* para forçar o itálico.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar editor"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8A96A6] transition-colors hover:bg-[#171E27] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Metadata fields */}
        <div className="grid grid-cols-1 gap-3 border-b border-[#222B36] px-6 py-4 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label className="mb-1 block text-xs font-medium text-[#8A96A6]">Título</label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setFormError(null);
              }}
              placeholder="Ex: Ele Entrou em Casa"
              className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-sm text-white placeholder-[#64748B] focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="mb-1 block text-xs font-medium text-[#8A96A6]">Artista / Ministério</label>
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="Ex: Casa Worship"
              className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-sm text-white placeholder-[#64748B] focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-[#8A96A6]">Tom</label>
            <input
              type="text"
              value={musicalKey}
              onChange={(e) => setMusicalKey(e.target.value)}
              placeholder="E, G, Bm"
              className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-sm text-white placeholder-[#64748B] focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-1">
            <label className="mb-1 block text-xs font-medium text-[#8A96A6]">BPM</label>
            <input
              type="number"
              value={bpm}
              onChange={(e) => setBpm(e.target.value)}
              placeholder="72"
              className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-2.5 font-mono text-sm text-white placeholder-[#64748B] focus:border-emerald-500 focus:outline-none tabular-nums"
            />
          </div>
        </div>

        {/* Split editor + live preview */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-12">
          <div className="flex min-h-0 flex-col border-b border-[#222B36] p-5 md:col-span-6 md:border-b-0 md:border-r">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#CBD5E1]">Letra Bruta</span>
              <div className="flex items-center gap-4 text-[#8A96A6]">
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={stripChords}
                    onChange={(e) => setStripChords(e.target.checked)}
                    className="rounded border-[#334155] accent-emerald-500"
                  />
                  Remover cifras
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={splitLongLines}
                    onChange={(e) => setSplitLongLines(e.target.checked)}
                    className="rounded border-[#334155] accent-emerald-500"
                  />
                  Quebrar frases longas
                </label>
              </div>
            </div>
            <textarea
              value={rawLyrics}
              onChange={(e) => {
                setRawLyrics(e.target.value);
                setFormError(null);
              }}
              placeholder={`[Verso 1]\nEle *entrou* em casa\nEle está na *mesa*\nEle nos observa\n\n[Refrão]\nE reconhecemos quem Tu és...`}
              className="min-h-0 flex-1 resize-none rounded-lg border border-[#222B36] bg-[#090C10] p-3.5 font-mono text-sm leading-relaxed text-[#F3F6FA] placeholder-[#475569] focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex min-h-0 flex-col bg-[#0D1117] p-5 md:col-span-6">
            <div className="mb-2.5 flex items-center justify-between text-xs">
              <span className="font-medium text-[#CBD5E1]">
                Prévia dos Slides ({parsedSlides.length})
              </span>
              <span className="text-[#8A96A6]">Palavra em verde = itálico gigante</span>
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
              {parsedSlides.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-[#64748B]">
                  Os slides formatados aparecerão aqui em tempo real.
                </div>
              ) : (
                parsedSlides.map((slide, idx) => {
                  const layout = parseKineticSlide(slide, idx);
                  return (
                    <div
                      key={slide.id}
                      className="rounded-lg border border-[#1E2733] bg-[#11161D] px-3.5 py-2.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                        <span className="font-mono tabular-nums">
                          Slide {String(idx + 1).padStart(2, '0')}
                          {slide.section ? ` · ${slide.section}` : ''}
                        </span>
                        <span>{layout.resolvedAlignment === 'center' ? 'Centro' : 'Esquerda'}</span>
                      </div>
                      <div className="mt-1 text-sm text-[#E2E8F0]">
                        {layout.prefix && (
                          <span className="font-semibold uppercase tracking-wide text-[#CBD5E1]">
                            {layout.prefix}{' '}
                          </span>
                        )}
                        {layout.emphasisWord && (
                          <span className="font-editorial-serif text-base italic font-bold text-emerald-300">
                            {layout.emphasisWord}
                          </span>
                        )}
                        {layout.suffix && (
                          <span className="font-semibold uppercase tracking-wide text-[#CBD5E1]">
                            {' '}
                            {layout.suffix}
                          </span>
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
        <div className="flex items-center justify-between border-t border-[#222B36] px-6 py-3.5">
          <div className="text-xs text-rose-400">{formError || ''}</div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-[#222B36] px-4 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-[#171E27]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex h-9 items-center gap-2 rounded-lg bg-emerald-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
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
