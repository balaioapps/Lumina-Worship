import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Command,
  Eraser,
  EyeOff,
  FileText,
  Keyboard,
  ListMusic,
  Loader2,
  Megaphone,
  Music,
  QrCode,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { parseBibleReference } from '../../data/bibleBooks';
import type {
  BibleTranslation,
  EmetOutline,
  LiveOutputState,
  NoticeItem,
  ServiceItem,
  Song,
} from '../../types/worship';

export type QuickCommandAction =
  | 'blackout'
  | 'clear'
  | 'logo'
  | 'pix'
  | 'lower_third_modal'
  | 'shortcuts';

interface QuickCommandModalProps {
  open: boolean;
  songs: Song[];
  serviceItems: ServiceItem[];
  notices: NoticeItem[];
  outlines: EmetOutline[];
  activeTranslation: BibleTranslation;
  liveState: LiveOutputState;
  onClose: () => void;
  onProjectSongSlide: (song: Song, slideIndex: number) => void;
  onProjectBibleRef: (
    bookId: number,
    chapter: number,
    startVerse: number,
    endVerse?: number
  ) => Promise<void>;
  onOpenServiceItem: (item: ServiceItem) => void;
  onProjectNotice: (notice: NoticeItem) => void;
  onProjectOutline: (outline: EmetOutline, blockIndex?: number) => void;
  onRunAction: (action: QuickCommandAction) => void;
}

interface PaletteResultItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  shortcut?: string;
  kind: 'bible' | 'song' | 'slide' | 'service' | 'notice' | 'outline' | 'action';
  execute: () => void | Promise<void>;
}

function normalizeQuery(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function QuickCommandModal({
  open,
  songs,
  serviceItems,
  notices,
  outlines,
  activeTranslation,
  liveState,
  onClose,
  onProjectSongSlide,
  onProjectBibleRef,
  onOpenServiceItem,
  onProjectNotice,
  onProjectOutline,
  onRunAction,
}: QuickCommandModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setBusyId(null);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo<PaletteResultItem[]>(() => {
    const items: PaletteResultItem[] = [];
    const trimmed = query.trim();
    const norm = normalizeQuery(trimmed);

    // 1. Instant Bible reference parsing (e.g., "Jo 3 16", "Sl 23:1-4")
    if (trimmed.length >= 3) {
      const parsedRef = parseBibleReference(trimmed);
      if (parsedRef) {
        const verseStart = parsedRef.startVerse ?? 1;
        const verseEnd = parsedRef.endVerse ?? verseStart;
        const refLabel = parsedRef.startVerse
          ? parsedRef.endVerse && parsedRef.endVerse > parsedRef.startVerse
            ? `${parsedRef.book.name} ${parsedRef.chapter}:${parsedRef.startVerse}-${parsedRef.endVerse}`
            : `${parsedRef.book.name} ${parsedRef.chapter}:${parsedRef.startVerse}`
          : `${parsedRef.book.name} ${parsedRef.chapter}:1`;

        items.push({
          id: `bible-ref-${parsedRef.book.id}-${parsedRef.chapter}-${verseStart}`,
          group: 'Bíblia Sagrada',
          title: `Projetar ${refLabel}`,
          subtitle: `Tradução ativa: ${activeTranslation} · Salto direto para o telão`,
          kind: 'bible',
          shortcut: 'Enter',
          execute: () =>
            onProjectBibleRef(parsedRef.book.id, parsedRef.chapter, verseStart, verseEnd),
        });
      }
    }

    // 2. Active Worship Service Items
    for (const svcItem of serviceItems) {
      if (norm && !normalizeQuery(`${svcItem.label} ${svcItem.subtitle ?? ''}`).includes(norm)) {
        continue;
      }
      items.push({
        id: `svc-${svcItem.id}`,
        group: 'Ordem do Culto',
        title: svcItem.label,
        subtitle: svcItem.subtitle || 'Item do roteiro ativo',
        kind: 'service',
        execute: () => onOpenServiceItem(svcItem),
      });
    }

    // 3. Songs (by title / artist)
    const matchedSongs = songs.filter((s) =>
      norm ? normalizeQuery(`${s.title} ${s.artist}`).includes(norm) : true
    );
    for (const song of matchedSongs.slice(0, norm ? 8 : 5)) {
      items.push({
        id: `song-${song.id}`,
        group: 'Músicas',
        title: song.title,
        subtitle: `${song.artist}${song.musicalKey ? ` · Tom ${song.musicalKey}` : ''} · ${song.slides.length} slides`,
        kind: 'song',
        execute: () => onProjectSongSlide(song, 0),
      });
    }

    // 4. Specific Lyric Lines inside Songs (when searching 3+ chars)
    if (norm.length >= 3) {
      let lyricHits = 0;
      outer: for (const song of songs) {
        for (let idx = 0; idx < song.slides.length; idx++) {
          const sl = song.slides[idx];
          if (normalizeQuery(sl.text).includes(norm)) {
            items.push({
              id: `slide-${song.id}-${sl.id}`,
              group: 'Trechos de Letra',
              title: sl.text,
              subtitle: `${song.title} · Slide ${String(idx + 1).padStart(2, '0')}${sl.section ? ` · ${sl.section}` : ''}`,
              kind: 'slide',
              execute: () => onProjectSongSlide(song, idx),
            });
            lyricHits++;
            if (lyricHits >= 6) break outer;
          }
        }
      }
    }

    // 5. Emet Outlines
    for (const outline of outlines) {
      if (norm && !normalizeQuery(`${outline.title} ${outline.preacher ?? ''}`).includes(norm)) {
        continue;
      }
      items.push({
        id: `outline-${outline.id}`,
        group: 'Esboços Emet',
        title: outline.title,
        subtitle: `${outline.blocks.length} blocos · ${outline.translation}`,
        kind: 'outline',
        execute: () => onProjectOutline(outline, 0),
      });
    }

    // 6. Notices
    for (const notice of notices) {
      if (norm && !normalizeQuery(`${notice.title} ${notice.body}`).includes(norm)) {
        continue;
      }
      items.push({
        id: `notice-${notice.id}`,
        group: 'Avisos',
        title: notice.title,
        subtitle: notice.body || 'Projetar aviso em tela cheia',
        kind: 'notice',
        execute: () => onProjectNotice(notice),
      });
    }

    // 7. Quick Broadcast Commands
    const commands: Array<{
      id: string;
      title: string;
      subtitle: string;
      shortcut?: string;
      action: QuickCommandAction;
    }> = [
      {
        id: 'cmd-lower-third',
        title: 'Chamado Rápido no Rodapé (Berçário / Placa)',
        subtitle: 'Exibir aviso discreto no rodapé com auto-ocultar sem sair da letra',
        action: 'lower_third_modal',
      },
      {
        id: 'cmd-blackout',
        title: liveState.blackout ? 'Sair da Tela Preta (Blackout)' : 'Ativar Tela Preta (Blackout)',
        subtitle: 'Escurece imediatamente o projetor da congregação',
        shortcut: 'B',
        action: 'blackout',
      },
      {
        id: 'cmd-clear',
        title: liveState.clearText ? 'Restaurar Texto no Telão' : 'Limpar Texto (Somente Fundo)',
        subtitle: 'Mantém o tema de fundo ativo sem letras ou versículos',
        shortcut: 'C',
        action: 'clear',
      },
      {
        id: 'cmd-logo',
        title: liveState.logoMode ? 'Sair da Tela de Espera' : 'Ativar Tela de Espera / Logo',
        subtitle: 'Exibe a identidade da igreja antes ou após o culto',
        shortcut: 'L',
        action: 'logo',
      },
      {
        id: 'cmd-pix',
        title: 'Projetar Dízimos e Ofertas (PIX)',
        subtitle: 'Abre o QR Code PIX configurado no telão',
        action: 'pix',
      },
      {
        id: 'cmd-shortcuts',
        title: 'Ver Guia de Atalhos do Teclado',
        subtitle: 'Lista completa de teclas rápidas de operação',
        shortcut: '?',
        action: 'shortcuts',
      },
    ];

    for (const cmd of commands) {
      if (norm && !normalizeQuery(`${cmd.title} ${cmd.subtitle}`).includes(norm)) continue;
      items.push({
        id: cmd.id,
        group: 'Ações Rápidas',
        title: cmd.title,
        subtitle: cmd.subtitle,
        shortcut: cmd.shortcut,
        kind: 'action',
        execute: () => onRunAction(cmd.action),
      });
    }

    return items.slice(0, 24);
  }, [
    query,
    activeTranslation,
    serviceItems,
    songs,
    outlines,
    notices,
    liveState.blackout,
    liveState.clearText,
    liveState.logoMode,
    onProjectBibleRef,
    onOpenServiceItem,
    onProjectSongSlide,
    onProjectOutline,
    onProjectNotice,
    onRunAction,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector(`[data-idx="${activeIndex}"]`);
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  if (!open) return null;

  const triggerItem = async (item: PaletteResultItem) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await item.execute();
      onClose();
    } finally {
      setBusyId(null);
    }
  };

  const renderIcon = (item: PaletteResultItem) => {
    if (busyId === item.id) {
      return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-400" />;
    }
    switch (item.kind) {
      case 'bible':
        return <BookOpen className="h-4 w-4 shrink-0 text-sky-400" />;
      case 'song':
      case 'slide':
        return <Music className="h-4 w-4 shrink-0 text-blue-400" />;
      case 'service':
        return <ListMusic className="h-4 w-4 shrink-0 text-blue-700 dark:text-blue-300" />;
      case 'outline':
        return <FileText className="h-4 w-4 shrink-0 text-slate-300" />;
      case 'notice':
        return <Megaphone className="h-4 w-4 shrink-0 text-amber-400" />;
      default:
        if (item.id === 'cmd-blackout') return <EyeOff className="h-4 w-4 shrink-0 text-rose-400" />;
        if (item.id === 'cmd-clear') return <Eraser className="h-4 w-4 shrink-0 text-amber-400" />;
        if (item.id === 'cmd-logo') return <Sparkles className="h-4 w-4 shrink-0 text-blue-400" />;
        if (item.id === 'cmd-pix') return <QrCode className="h-4 w-4 shrink-0 text-emerald-400" />;
        if (item.id === 'cmd-shortcuts')
          return <Keyboard className="h-4 w-4 shrink-0 text-slate-300" />;
        return <Megaphone className="h-4 w-4 shrink-0 text-amber-400" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-[10vh] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Busca rápida global"
      onClick={onClose}
    >
      <div
        className="flex max-h-[74vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-panel shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-studio-border px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-blue-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => (results.length > 0 ? (i + 1) % results.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) =>
                  results.length > 0 ? (i - 1 + results.length) % results.length : 0
                );
              } else if (e.key === 'Enter' && results[activeIndex]) {
                e.preventDefault();
                void triggerItem(results[activeIndex]);
              }
            }}
            placeholder="Ir para música, trecho, referência (ex: Jo 3 16), culto ou ação..."
            className="min-w-0 flex-1 bg-transparent text-sm text-studio-text placeholder-studio-subtle focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca rápida"
            className="flex h-7 w-7 items-center justify-center rounded-md text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results */}
        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-studio-subtle">
              Nenhum resultado para “{query}”. Tente digitar uma música, trecho ou referência como Jo 3 16.
            </div>
          ) : (
            <div className="space-y-0.5">
              {results.map((item, idx) => {
                const prevGroup = idx > 0 ? results[idx - 1].group : null;
                const showGroupHeader = item.group !== prevGroup;
                const selected = idx === activeIndex;

                return (
                  <div key={item.id} data-idx={idx}>
                    {showGroupHeader && (
                      <div className="px-3 pb-1 pt-2.5 text-[11px] font-semibold text-studio-subtle first:pt-1">
                        {item.group}
                      </div>
                    )}
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => void triggerItem(item)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                        selected
                          ? 'bg-blue-600/20 text-white'
                          : 'text-studio-body hover:bg-studio-hover'
                      }`}
                    >
                      {renderIcon(item)}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{item.title}</div>
                        <div className="truncate text-xs text-studio-muted">{item.subtitle}</div>
                      </div>
                      {item.shortcut && (
                        <kbd className="shrink-0 rounded border border-studio-border bg-studio-bg px-2 py-0.5 font-mono text-[11px] text-studio-muted tabular-nums">
                          {item.shortcut}
                        </kbd>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Hint */}
        <div className="flex items-center justify-between border-t border-studio-border bg-studio-bg px-4 py-2.5 text-[11px] text-studio-subtle">
          <span className="flex items-center gap-1.5">
            <Command className="h-3.5 w-3.5 text-studio-muted" />
            Setas ↑/↓ selecionam · Enter projeta imediatamente · Esc fecha
          </span>
          <span className="font-mono tabular-nums">{results.length} itens</span>
        </div>
      </div>
    </div>
  );
}
