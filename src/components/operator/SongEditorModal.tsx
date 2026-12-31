import { useEffect, useMemo, useState } from 'react';
import { FileText, Loader2, Music2, Save, Search, Sparkles, X } from 'lucide-react';
import {
  extractMusicMetadataFromRaw,
  hasChordsInRawText,
  inferSongSlideDensity,
  parseChordSheetToBlocks,
  parseKineticSlide,
  parseRawLyricsToSlides,
  serializeSlidesToCanonicalLyrics,
  stripChordsFromRawLyrics,
  stripTablaturesFromRawLyrics,
  transposeMusicalKey,
  type SongSlideDensity,
} from '../../lib/typographyEngine';
import type { Song } from '../../types/worship';

interface SongEditorModalProps {
  initialSong?: Song | null;
  onClose: () => void;
  onSave: (song: Song) => void;
}

type EditorTab = 'lyrics' | 'chords';

export function SongEditorModal({ initialSong, onClose, onSave }: SongEditorModalProps) {
  const initialCanonical = useMemo(
    () =>
      initialSong
        ? stripTablaturesFromRawLyrics(
            initialSong.sourceLyrics || serializeSlidesToCanonicalLyrics(initialSong.slides)
          )
        : '',
    [initialSong]
  );

  const [activeTab, setActiveTab] = useState<EditorTab>('lyrics');
  const [title, setTitle] = useState(initialSong?.title ?? '');
  const [artist, setArtist] = useState(initialSong?.artist ?? '');
  const [bpm, setBpm] = useState(initialSong?.bpm ? String(initialSong.bpm) : '');
  const [originalKey, setOriginalKey] = useState(
    initialSong?.originalKey ?? initialSong?.musicalKey ?? ''
  );

  // Tab 1: Strictly clean lyrics for Projector slides
  const [rawLyrics, setRawLyrics] = useState(() =>
    initialCanonical ? stripChordsFromRawLyrics(initialCanonical) : ''
  );

  // Tab 2: Full chord + lyric sheet for Musicians Stage Return
  const [chordSheet, setChordSheet] = useState(() => {
    if (initialSong?.chordSheet) return initialSong.chordSheet;
    if (initialCanonical && hasChordsInRawText(initialCanonical)) {
      return initialCanonical;
    }
    return '';
  });

  const [slideDensity, setSlideDensity] = useState<SongSlideDensity>(() => {
    if (initialSong?.slides?.length) {
      return inferSongSlideDensity(initialSong.slides, initialSong.slideDensity);
    }
    try {
      const saved = localStorage.getItem('lumina_song_slide_density');
      if (saved === 'grouped' || saved === 'full' || saved === 'short') return saved;
      return 'short';
    } catch {
      return 'short';
    }
  });
  const [splitLongLines, setSplitLongLines] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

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

  const parsedSlides = useMemo(
    () =>
      parseRawLyricsToSlides(rawLyrics, {
        stripChords: true,
        splitLongLines: slideDensity === 'short' ? splitLongLines : false,
        density: slideDensity,
      }),
    [rawLyrics, splitLongLines, slideDensity]
  );

  const parsedChordBlocks = useMemo(
    () => parseChordSheetToBlocks(chordSheet),
    [chordSheet]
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
    if (!bpm.trim() && detected.bpm) {
      setBpm(String(detected.bpm));
    }
  };

  const handleRawLyricsPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData?.getData('text/plain');
    if (!pasted) return;

    const withoutTabs = stripTablaturesFromRawLyrics(pasted);
    const cleanPasted = stripChordsFromRawLyrics(withoutTabs);
    const normalizedPasted = withoutTabs.replace(/\r\n/g, '\n').trim();
    const hasMusicalDataToClean =
      withoutTabs !== pasted ||
      cleanPasted !== normalizedPasted;

    if (!hasMusicalDataToClean) {
      return;
    }

    e.preventDefault();
    setFormError(null);

    const detected = extractMusicMetadataFromRaw(pasted);
    if (!bpm.trim() && detected.bpm) {
      setBpm(String(detected.bpm));
    }
    if (!originalKey.trim() && detected.musicalKey) {
      setOriginalKey(detected.musicalKey);
    }

    // Automatically store pasted Cifra in Tab 2 if the musicians sheet is still empty
    if (!chordSheet.trim() && hasChordsInRawText(withoutTabs)) {
      const preserved = withoutTabs.replace(/\r\n/g, '\n').replace(/^\s*\n+|\s+$/g, '');
      if (preserved) {
        setChordSheet(preserved);
        setSyncMessage('Cifra detectada na colagem e salva na aba dos músicos.');
      }
    }

    const target = e.currentTarget;
    const selStart = target.selectionStart ?? rawLyrics.length;
    const selEnd = target.selectionEnd ?? rawLyrics.length;
    const before = rawLyrics.slice(0, selStart);
    const after = rawLyrics.slice(selEnd);
    setRawLyrics(`${before}${cleanPasted}${after}`);
  };

  const handleChordSheetChange = (nextRaw: string) => {
    setChordSheet(nextRaw);
    setFormError(null);
    setSyncMessage(null);

    const detected = extractMusicMetadataFromRaw(nextRaw);
    if (!bpm.trim() && detected.bpm) {
      setBpm(String(detected.bpm));
    }
    if (!originalKey.trim() && detected.musicalKey) {
      setOriginalKey(detected.musicalKey);
    }
  };

  const [fetchingChords, setFetchingChords] = useState(false);

  const handleFetchChordsOnline = async () => {
    if (!title.trim()) {
      setFormError('Informe ao menos o título da música para buscar a cifra online.');
      return;
    }
    setFetchingChords(true);
    setFormError(null);
    setSyncMessage(null);
    try {
      const params = new URLSearchParams();
      params.set('title', title.trim());
      if (artist.trim()) params.set('artist', artist.trim());
      const resp = await fetch(`/api/songs/fetch?${params.toString()}`);
      const data = (await resp.json()) as {
        rawText?: string;
        musicalKey?: string;
        hasChords?: boolean;
        error?: string;
      };
      if (!resp.ok || !data.rawText) {
        setFormError(data.error || 'Não foi possível encontrar a cifra online para esta música.');
        return;
      }
      if (!data.hasChords && !hasChordsInRawText(data.rawText)) {
        setFormError('A música foi encontrada apenas com letra, sem cifras no catálogo.');
        return;
      }
      const withoutTabs = stripTablaturesFromRawLyrics(data.rawText);
      setChordSheet(withoutTabs.replace(/\r\n/g, '\n').replace(/^\s*\n+|\s+$/g, ''));
      if (data.musicalKey && !originalKey.trim()) {
        setOriginalKey(data.musicalKey);
      }
      setSyncMessage('Cifra completa carregada com sucesso do Cifra Club!');
    } catch {
      setFormError('Erro ao buscar cifra online. Verifique sua conexão.');
    } finally {
      setFetchingChords(false);
    }
  };

  const handleExtractCleanLyricsFromChords = () => {
    if (!chordSheet.trim()) return;
    const extracted = stripChordsFromRawLyrics(stripTablaturesFromRawLyrics(chordSheet));
    if (!extracted.trim()) {
      setFormError('Nenhuma linha de letra encontrada na cifra para extrair.');
      return;
    }
    setRawLyrics(extracted);
    setFormError(null);
    setSyncMessage('Letra limpa extraída para os slides do telão.');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Informe o título da música.');
      return;
    }

    // Allow saving when lyrics were entered only in Cifra tab by extracting clean projection lyrics automatically
    const effectiveRawLyrics = rawLyrics.trim()
      ? rawLyrics
      : stripChordsFromRawLyrics(stripTablaturesFromRawLyrics(chordSheet));

    const cleanLyricsOnly = stripChordsFromRawLyrics(effectiveRawLyrics);
    const finalSlides = parseRawLyricsToSlides(cleanLyricsOnly, {
      stripChords: true,
      splitLongLines: slideDensity === 'short' ? splitLongLines : false,
      density: slideDensity,
    }).map(({ chords: _c, chordLines: _cl, ...rest }) => rest);

    if (finalSlides.length === 0) {
      setFormError('Cole ou digite ao menos uma linha de letra.');
      return;
    }

    const cleanedChordSheet = stripTablaturesFromRawLyrics(chordSheet)
      .replace(/\r\n/g, '\n')
      .replace(/^\s*\n+|\s+$/g, '');

    const trimmedOrigKey = originalKey.trim() || undefined;
    const prevOrigKey = (initialSong?.originalKey ?? initialSong?.musicalKey ?? '').trim();
    const transposeSteps =
      trimmedOrigKey && prevOrigKey === trimmedOrigKey ? (initialSong?.transposeSemitones ?? 0) : 0;
    const preferFlats =
      trimmedOrigKey && prevOrigKey === trimmedOrigKey
        ? initialSong?.preferFlats
        : trimmedOrigKey
          ? trimmedOrigKey.includes('b') || trimmedOrigKey.includes('♭')
          : undefined;
    const resolvedMusicalKey = trimmedOrigKey
      ? transposeMusicalKey(trimmedOrigKey, transposeSteps, preferFlats)
      : undefined;

    const song: Song = {
      id:
        initialSong?.id ??
        `song-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      artist: artist.trim() || 'Acervo Local',
      bpm: bpm.trim() ? Number(bpm) || undefined : undefined,
      musicalKey: resolvedMusicalKey,
      originalKey: trimmedOrigKey,
      transposeSemitones: transposeSteps,
      preferFlats,
      themeId: initialSong?.themeId,
      customMediaId: initialSong?.customMediaId,
      typographyStyle: initialSong?.typographyStyle,
      dmxSceneId: initialSong?.dmxSceneId,
      dmxSectionScenes: initialSong?.dmxSectionScenes,
      dmxAiSummary: initialSong?.dmxAiSummary,
      slideDensity,
      sourceLyrics: cleanLyricsOnly.trim() || undefined,
      chordSheet: cleanedChordSheet || undefined,
      slides: finalSlides,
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
        className="flex h-[min(90vh,820px)] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-surface shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-studio-border px-6 py-4">
          <div>
            <h2 id="song-editor-title" className="text-base font-semibold text-studio-text">
              {initialSong ? 'Editar Música' : 'Nova Música / Colagem Inteligente'}
            </h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              Mantenha a letra limpa do telão separada da folha de cifra completa dos músicos.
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
        <div className="grid grid-cols-1 gap-3 border-b border-studio-border px-6 py-3.5 sm:grid-cols-12">
          <div className="sm:col-span-5">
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
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-studio-muted">Tom original</label>
            <input
              type="text"
              value={originalKey}
              onChange={(e) => setOriginalKey(e.target.value)}
              placeholder="Ex: G"
              maxLength={10}
              className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-2.5 font-mono text-sm text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
            />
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

        {/* Version Switcher Tabs: Letra do Telão | Cifra dos Músicos */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border bg-studio-panel px-6">
          <div className="flex items-center gap-6" role="tablist" aria-label="Versões da música">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'lyrics'}
              onClick={() => setActiveTab('lyrics')}
              className={`relative flex items-center gap-2 py-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'lyrics'
                  ? 'text-blue-400'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Letra do Telão</span>
              <span className="font-mono text-[11px] font-normal text-studio-subtle tabular-nums">
                ({parsedSlides.length} slides)
              </span>
              {activeTab === 'lyrics' && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-500" />
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chords'}
              onClick={() => setActiveTab('chords')}
              className={`relative flex items-center gap-2 py-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'chords'
                  ? 'text-amber-400'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Music2 className="h-3.5 w-3.5" />
              <span>Cifra dos Músicos</span>
              <span className="font-mono text-[11px] font-normal text-studio-subtle tabular-nums">
                {chordSheet.trim() ? `(${parsedChordBlocks.length} blocos)` : '(opcional)'}
              </span>
              {activeTab === 'chords' && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-amber-400" />
              )}
            </button>
          </div>

          {syncMessage && (
            <span className="text-[11px] font-medium text-emerald-400">{syncMessage}</span>
          )}
        </div>

        {/* Active Tab Split Area */}
        {activeTab === 'lyrics' ? (
          <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-12">
            <div className="flex min-h-0 flex-col border-b border-studio-border p-5 md:col-span-6 md:border-b-0 md:border-r">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-studio-body">Letra Limpa (Projeção)</span>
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
                onPaste={handleRawLyricsPaste}
                placeholder={`[Verso 1]\nEle *entrou* em casa\nEle está na *mesa*\n\n[Refrão]\nA casa é *Sua*`}
                className="min-h-0 flex-1 resize-none rounded-lg border border-studio-border bg-studio-bg p-3.5 font-mono text-sm leading-relaxed text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex min-h-0 flex-col bg-studio-panel p-5 md:col-span-6">
              <div className="mb-2.5 flex items-center justify-between text-xs">
                <span className="font-medium text-studio-body">
                  Prévia dos Slides ({parsedSlides.length})
                </span>
                <span className="text-studio-muted">Palavra destacada = itálico gigante</span>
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
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-12">
            <div className="flex min-h-0 flex-col border-b border-studio-border p-5 md:col-span-6 md:border-b-0 md:border-r">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-studio-body">
                  Folha Completa (Cifra + Letra)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={fetchingChords || !title.trim()}
                    onClick={handleFetchChordsOnline}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 text-[11px] font-medium text-amber-300 transition-colors hover:bg-amber-500/20 disabled:opacity-45"
                  >
                    {fetchingChords ? (
                      <Loader2 className="h-3 w-3 animate-spin text-amber-400" />
                    ) : (
                      <Search className="h-3 w-3 text-amber-400" />
                    )}
                    <span>Buscar Cifra Online</span>
                  </button>

                  <button
                    type="button"
                    disabled={!chordSheet.trim()}
                    onClick={handleExtractCleanLyricsFromChords}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md border border-studio-border bg-studio-bg px-2.5 text-[11px] font-medium text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text disabled:opacity-45"
                  >
                    <Sparkles className="h-3 w-3 text-blue-400" />
                    <span>Extrair letra limpa para o Telão</span>
                  </button>
                </div>
              </div>

              <textarea
                value={chordSheet}
                onChange={(e) => handleChordSheetChange(e.target.value)}
                wrap="off"
                spellCheck={false}
                placeholder={`[Intro] G  D/F#  Em  C\n\n[Verso 1]\n      G              D/F#\nEle entrou em minha casa\n       Em             C\nE preparou a sua mesa`}
                className="min-h-0 flex-1 resize-none overflow-x-auto rounded-lg border border-studio-border bg-studio-bg p-3.5 font-mono text-[13px] leading-[1.45] text-studio-text placeholder-studio-subtle focus:border-amber-500 focus:outline-none [font-variant-ligatures:none]"
              />
            </div>

            <div className="flex min-h-0 flex-col bg-studio-panel p-5 md:col-span-6">
              <div className="mb-2.5 flex items-center justify-between text-xs">
                <span className="font-medium text-studio-body">
                  Prévia da Folha ({parsedChordBlocks.length} blocos)
                </span>
                <span className="text-studio-muted">
                  Exibida inteira na Tela dos Músicos
                </span>
              </div>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1 [font-variant-ligatures:none]">
                {parsedChordBlocks.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center text-xs text-studio-subtle">
                    <p>Cole aqui a cifra completa com acordes acima da letra ou formato ChordPro.</p>
                    <p className="mt-1.5 text-studio-muted">
                      Esta folha não depende da troca de slides do telão e aparece inteira para a banda.
                    </p>
                  </div>
                ) : (
                  parsedChordBlocks.map((block) => (
                    <div
                      key={block.id}
                      className="rounded-lg border border-studio-border-subtle bg-studio-surface px-3.5 py-2.5"
                    >
                      {block.section && (
                        <div className="mb-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-blue-400">
                          {block.section}
                        </div>
                      )}
                      <div className="space-y-1 font-mono text-xs">
                        {block.lines.map((line, lineIdx) => {
                          if (line.kind === 'pair') {
                            return (
                              <div key={lineIdx} className="leading-[1.25]">
                                <pre className="whitespace-pre font-mono font-bold text-amber-400">
                                  {line.chords}
                                </pre>
                                <pre className="whitespace-pre font-mono text-studio-body">
                                  {line.lyric}
                                </pre>
                              </div>
                            );
                          }
                          if (line.kind === 'chords') {
                            return (
                              <pre
                                key={lineIdx}
                                className="whitespace-pre font-mono font-bold text-amber-400"
                              >
                                {line.chords}
                              </pre>
                            );
                          }
                          return (
                            <pre key={lineIdx} className="whitespace-pre font-mono text-studio-body">
                              {line.lyric}
                            </pre>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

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
