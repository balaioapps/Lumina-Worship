import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  CalendarDays,
  Check,
  FileText,
  Languages,
  Layers,
  Moon,
  Search,
  Sparkles,
  StickyNote,
  Sun,
} from 'lucide-react';
import { useUiPreferences } from '../../hooks/useUiPreferences';
import { getBibleBookById, parseBibleReference } from '../../data/bibleBooks';
import {
  EMET_PC_PREFS_SYNC_EVENT,
  loadEmetPrefs,
  saveEmetPrefs,
  type EmetDevotionalPeriod,
  type EmetReaderPrefs,
  type EmetSpurgeonDevotional,
  type EmetTranslationId,
} from '../../lib/emetDataLoader';
import {
  buildCampaignBlocksFromPreset,
  type CampaignPreset,
} from '../../lib/emetCampaignPresets';
import {
  convertSermonToLuminaOutline,
  createEmetId,
  createSermonFromTemplate,
  duplicateEmetSermon,
  EMET_PC_STUDIO_SYNC_EVENT,
  importLuminaOutlineToSermon,
  loadEmetStudioState,
  makeVerseKey,
  mergeEmetStudioStates,
  saveEmetStudioState,
  type EmetBackupPayload,
  type EmetHighlightColor,
  type EmetPcScheduleEvent,
  type EmetPcSeries,
  type EmetPcSermon,
  type EmetPcStudioState,
  type SermonTemplateId,
} from '../../lib/emetStudioStore';
import type { EmetOutline } from '../../types/worship';
import { EmetBibleReader, type EmetJumpTarget } from './EmetBibleReader';
import { EmetBibleSearchView } from './EmetBibleSearchView';
import { EmetNotebookView, type EmetSelectiveResetSelection } from './EmetNotebookView';
import { EmetPulpitMode } from './EmetPulpitMode';
import { EmetQuickSearchModal, type EmetQuickAction } from './EmetQuickSearchModal';
import { EmetScheduleView } from './EmetScheduleView';
import { EmetSeriesView } from './EmetSeriesView';
import { EmetSermonEditorView } from './EmetSermonEditorView';
import { EmetSpurgeonView } from './EmetSpurgeonView';
import { EmetStrongLexiconView } from './EmetStrongLexiconView';

type EmetSection =
  | 'reader'
  | 'sermons'
  | 'series'
  | 'schedule'
  | 'notebook'
  | 'spurgeon'
  | 'strong'
  | 'search';

interface EmetPcAppProps {
  luminaOutlines?: EmetOutline[];
  isLuminaConnected?: boolean;
  onBackToLumina: () => void;
  onProjectVerse: (
    bookId: number,
    chapter: number,
    verse: number,
    text: string,
    translation: EmetTranslationId
  ) => void;
  onSendOutlineToLumina: (
    outline: EmetOutline,
    options: { addToService: boolean; openInLumina: boolean }
  ) => void;
  onProjectOutlineBlock: (outline: EmetOutline, blockIndex: number) => void;
}

export function EmetPcApp({
  luminaOutlines = [],
  isLuminaConnected = true,
  onBackToLumina,
  onProjectVerse,
  onSendOutlineToLumina,
  onProjectOutlineBlock,
}: EmetPcAppProps) {
  const { prefs: uiPrefs, toggleTheme } = useUiPreferences();
  const [section, setSection] = useState<EmetSection>('reader');
  const [readerPrefs, setReaderPrefs] = useState<EmetReaderPrefs>(() => loadEmetPrefs());
  const [studio, setStudio] = useState<EmetPcStudioState>(() => loadEmetStudioState());
  const [strongTarget, setStrongTarget] = useState<string | null>(null);
  const [jumpTarget, setJumpTarget] = useState<EmetJumpTarget | null>(null);
  const [spurgeonJump, setSpurgeonJump] = useState<{
    dk: string;
    period?: EmetDevotionalPeriod;
    seq: number;
  } | null>(null);
  const [showQuickSearch, setShowQuickSearch] = useState(false);
  const [pulpitSermonId, setPulpitSermonId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    saveEmetPrefs(readerPrefs);
  }, [readerPrefs]);

  useEffect(() => {
    saveEmetStudioState(studio);
  }, [studio]);

  useEffect(() => {
    const onExternalSync = () => {
      setStudio(loadEmetStudioState());
    };
    const onPrefsSync = () => {
      setReaderPrefs(loadEmetPrefs());
    };
    window.addEventListener(EMET_PC_STUDIO_SYNC_EVENT, onExternalSync);
    window.addEventListener(EMET_PC_PREFS_SYNC_EVENT, onPrefsSync);
    return () => {
      window.removeEventListener(EMET_PC_STUDIO_SYNC_EVENT, onExternalSync);
      window.removeEventListener(EMET_PC_PREFS_SYNC_EVENT, onPrefsSync);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (pulpitSermonId) return;
        e.preventDefault();
        setShowQuickSearch((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pulpitSermonId]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2800);
  }, []);

  const handleUpdatePrefs = useCallback((patch: Partial<EmetReaderPrefs>) => {
    setReaderPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleTogglePinSermon = useCallback((sermonId: string) => {
    setReaderPrefs((prev) => {
      const exists = prev.pinnedOutlineIds.includes(sermonId);
      return {
        ...prev,
        pinnedOutlineIds: exists
          ? prev.pinnedOutlineIds.filter((id) => id !== sermonId)
          : [sermonId, ...prev.pinnedOutlineIds],
      };
    });
  }, []);

  const handleRecordSearchQuery = useCallback((query: string) => {
    const clean = query.trim();
    if (clean.length < 2) return;
    setReaderPrefs((prev) => {
      if (prev.recentSearchQueries[0]?.toLowerCase() === clean.toLowerCase()) {
        return prev;
      }
      const existing = prev.recentSearchQueries.filter(
        (item) => item.toLowerCase() !== clean.toLowerCase()
      );
      return {
        ...prev,
        recentSearchQueries: [clean, ...existing].slice(0, 10),
      };
    });
  }, []);

  const handleClearRecentQueries = useCallback(() => {
    setReaderPrefs((prev) => ({ ...prev, recentSearchQueries: [] }));
  }, []);

  const handleSelectiveReset = useCallback(
    (selection: EmetSelectiveResetSelection) => {
      setStudio((prev) => ({
        ...prev,
        notes: selection.notes ? [] : prev.notes,
        highlights: selection.highlights ? [] : prev.highlights,
        bookmarks: selection.bookmarks ? [] : prev.bookmarks,
        readDevotionals: selection.readDevotionals ? [] : prev.readDevotionals,
        sermons: selection.sermons ? [] : prev.sermons,
        activeSermonId: selection.sermons ? null : prev.activeSermonId,
        series: selection.series ? [] : prev.series,
        schedule: selection.schedule ? [] : prev.schedule,
      }));
      if (selection.recentSearches || selection.sermons) {
        setReaderPrefs((prev) => ({
          ...prev,
          recentSearchQueries: selection.recentSearches ? [] : prev.recentSearchQueries,
          pinnedOutlineIds: selection.sermons ? [] : prev.pinnedOutlineIds,
        }));
      }
      showToast('Dados selecionados foram limpos.');
    },
    [showToast]
  );

  const handleOpenStrongInLexicon = useCallback((code: string) => {
    setStrongTarget(code);
    setSection('strong');
  }, []);

  const handleOpenPassage = useCallback((bookId: number, chapter: number, verse: number) => {
    setJumpTarget((prev) => ({ bookId, chapter, verse, seq: (prev?.seq ?? 0) + 1 }));
    setSection('reader');
  }, []);

  const handleOpenBaseScripture = useCallback(
    (refText: string) => {
      const parsed = parseBibleReference(refText);
      if (parsed) {
        handleOpenPassage(parsed.book.id, parsed.chapter, parsed.startVerse ?? 1);
      } else {
        showToast('Referência não reconhecida para abrir no leitor.');
      }
    },
    [handleOpenPassage, showToast]
  );

  const handleProjectWithFeedback = useCallback(
    (
      bookId: number,
      chapter: number,
      verse: number,
      text: string,
      translation: EmetTranslationId
    ) => {
      if (!isLuminaConnected) {
        showToast('O Lumina Worship está fechado. Abra o Lumina para projetar no telão.');
        return;
      }
      onProjectVerse(bookId, chapter, verse, text, translation);
      const book = getBibleBookById(bookId);
      showToast(`${book.abbrev} ${chapter}:${verse} (${translation}) enviado ao telão do Lumina`);
    },
    [isLuminaConnected, onProjectVerse, showToast]
  );

  // Highlights, Personal Notes & Bookmarks CRUD
  const handleSetHighlight = useCallback(
    (
      bookId: number,
      chapter: number,
      verse: number,
      color: EmetHighlightColor | null,
      textSnippet: string,
      translation: EmetTranslationId
    ) => {
      const key = makeVerseKey(bookId, chapter, verse);
      setStudio((prev) => {
        const rest = prev.highlights.filter((h) => h.key !== key);
        if (!color) return { ...prev, highlights: rest };
        return {
          ...prev,
          highlights: [
            { key, bookId, chapter, verse, color, textSnippet, translation, updatedAt: Date.now() },
            ...rest,
          ],
        };
      });
    },
    []
  );

  const handleRemoveHighlight = useCallback((key: string) => {
    setStudio((prev) => ({
      ...prev,
      highlights: prev.highlights.filter((h) => h.key !== key),
    }));
  }, []);

  const handleSavePersonalNote = useCallback(
    (
      bookId: number,
      chapter: number,
      verse: number,
      content: string,
      textSnippet: string,
      translation: EmetTranslationId
    ) => {
      const key = makeVerseKey(bookId, chapter, verse);
      const trimmed = content.trim();
      setStudio((prev) => {
        const rest = prev.notes.filter((n) => n.key !== key);
        if (!trimmed) return { ...prev, notes: rest };
        return {
          ...prev,
          notes: [
            {
              key,
              bookId,
              chapter,
              verse,
              content: trimmed,
              textSnippet,
              translation,
              updatedAt: Date.now(),
            },
            ...rest,
          ],
        };
      });
    },
    []
  );

  const handleDeleteNote = useCallback((key: string) => {
    setStudio((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.key !== key) }));
  }, []);

  const handleToggleBookmark = useCallback(
    (
      bookId: number,
      chapter: number,
      verse: number,
      textSnippet: string,
      translation: EmetTranslationId
    ) => {
      const key = makeVerseKey(bookId, chapter, verse);
      setStudio((prev) => {
        if (prev.bookmarks.some((b) => b.key === key)) {
          return { ...prev, bookmarks: prev.bookmarks.filter((b) => b.key !== key) };
        }
        return {
          ...prev,
          bookmarks: [
            { key, bookId, chapter, verse, textSnippet, translation, createdAt: Date.now() },
            ...prev.bookmarks,
          ],
        };
      });
    },
    []
  );

  const handleRemoveBookmark = useCallback((key: string) => {
    setStudio((prev) => ({
      ...prev,
      bookmarks: prev.bookmarks.filter((b) => b.key !== key),
    }));
  }, []);

  const handleToggleSpurgeonRead = useCallback((dk: string) => {
    setStudio((prev) => {
      const exists = prev.readDevotionals.includes(dk);
      return {
        ...prev,
        readDevotionals: exists
          ? prev.readDevotionals.filter((k) => k !== dk)
          : [...prev.readDevotionals, dk],
      };
    });
  }, []);

  const handleRestoreBackup = useCallback(
    (payload: EmetBackupPayload, mode: 'merge' | 'replace') => {
      setStudio((prev) =>
        mode === 'merge' ? mergeEmetStudioStates(prev, payload.state) : payload.state
      );
      showToast(
        mode === 'merge'
          ? 'Backup do Emet PC mesclado com sucesso'
          : 'Backup do Emet PC restaurado com sucesso'
      );
    },
    [showToast]
  );

  // Sermon CRUD
  const handleCreateSermon = useCallback(
    (templateId: SermonTemplateId, seriesId?: string | null) => {
      const next = createSermonFromTemplate(templateId, {
        translation: readerPrefs.translation,
        seriesId: seriesId ?? null,
      });
      setStudio((prev) => ({
        ...prev,
        sermons: [next, ...prev.sermons],
        activeSermonId: next.id,
      }));
      setSection('sermons');
    },
    [readerPrefs.translation]
  );

  const handleCreateCampaign = useCallback(
    (preset: CampaignPreset) => {
      const todayIso = new Date().toISOString().slice(0, 10);
      const now = Date.now();
      const blocks = buildCampaignBlocksFromPreset(preset, todayIso, createEmetId);
      const next: EmetPcSermon = {
        id: createEmetId('sermon'),
        title: preset.suggestedTitle,
        preacher: '',
        baseScripture: preset.suggestedBaseScripture,
        theme: preset.shortLabel,
        tags: ['campanha'],
        translation: readerPrefs.translation,
        status: 'draft',
        seriesId: null,
        dateIso: todayIso,
        durationMin: 40,
        blocks,
        isCampaignRosterMode: true,
        createdAt: now,
        updatedAt: now,
      };
      setStudio((prev) => ({
        ...prev,
        sermons: [next, ...prev.sermons],
        activeSermonId: next.id,
      }));
      setSection('sermons');
      showToast(`Campanha "${preset.shortLabel}" criada com ${preset.defaultDays} dias`);
    },
    [readerPrefs.translation, showToast]
  );

  const handleDuplicateSermon = useCallback(
    (source: EmetPcSermon) => {
      const copy = duplicateEmetSermon(source);
      setStudio((prev) => ({
        ...prev,
        sermons: [copy, ...prev.sermons],
        activeSermonId: copy.id,
      }));
      showToast(`Esboço duplicado: "${copy.title}"`);
    },
    [showToast]
  );

  const handleUpdateSermon = useCallback((updated: EmetPcSermon) => {
    setStudio((prev) => ({
      ...prev,
      sermons: prev.sermons.map((s) => (s.id === updated.id ? updated : s)),
    }));
  }, []);

  const handleDeleteSermon = useCallback((id: string) => {
    setStudio((prev) => {
      const remaining = prev.sermons.filter((s) => s.id !== id);
      return {
        ...prev,
        sermons: remaining,
        schedule: prev.schedule.map((ev) => (ev.sermonId === id ? { ...ev, sermonId: null } : ev)),
        activeSermonId: prev.activeSermonId === id ? (remaining[0]?.id ?? null) : prev.activeSermonId,
      };
    });
  }, []);

  const handleAddVerseToSermon = useCallback(
    (
      bookId: number,
      chapter: number,
      verse: number,
      text: string,
      translation: EmetTranslationId
    ) => {
      const book = getBibleBookById(bookId);
      const refLabel = `${book.name} ${chapter}:${verse}`;
      const newBlock = {
        id: createEmetId('blk'),
        kind: 'scripture' as const,
        label: translation,
        headline: refLabel,
        body: text,
        bibleRefLabel: refLabel,
      };

      setStudio((prev) => {
        const targetId = prev.activeSermonId ?? prev.sermons[0]?.id;
        if (targetId && prev.sermons.some((s) => s.id === targetId)) {
          return {
            ...prev,
            activeSermonId: targetId,
            sermons: prev.sermons.map((s) =>
              s.id === targetId
                ? { ...s, blocks: [...s.blocks, newBlock], updatedAt: Date.now() }
                : s
            ),
          };
        }
        const created = createSermonFromTemplate('blank', {
          translation,
          title: `Estudo em ${refLabel}`,
          baseScripture: refLabel,
        });
        created.blocks.push(newBlock);
        return {
          ...prev,
          sermons: [created, ...prev.sermons],
          activeSermonId: created.id,
        };
      });

      showToast(`${book.abbrev} ${chapter}:${verse} adicionado ao esboço`);
    },
    [showToast]
  );

  const handleAddDevotionalToSermon = useCallback(
    (entry: EmetSpurgeonDevotional) => {
      const periodLabel = entry.pr === 'E' ? 'Vigília da Noite' : 'Manhã';
      const quoteBlock = {
        id: createEmetId('blk'),
        kind: 'quote' as const,
        label: `Spurgeon · ${periodLabel}`,
        headline: entry.t,
        body: `“${entry.q}” (${entry.r})\n\n${entry.p[0] ?? ''}\n— C. H. Spurgeon, ${entry.dl} (${periodLabel})`,
        bibleRefLabel: entry.r,
      };

      setStudio((prev) => {
        const targetId = prev.activeSermonId ?? prev.sermons[0]?.id;
        if (targetId && prev.sermons.some((s) => s.id === targetId)) {
          return {
            ...prev,
            activeSermonId: targetId,
            sermons: prev.sermons.map((s) =>
              s.id === targetId
                ? { ...s, blocks: [...s.blocks, quoteBlock], updatedAt: Date.now() }
                : s
            ),
          };
        }
        const created = createSermonFromTemplate('blank', {
          translation: readerPrefs.translation,
          title: entry.t,
          baseScripture: entry.r,
        });
        created.blocks.push(quoteBlock);
        return {
          ...prev,
          sermons: [created, ...prev.sermons],
          activeSermonId: created.id,
        };
      });

      showToast(`Devocional de ${entry.dl} adicionado ao esboço`);
    },
    [readerPrefs.translation, showToast]
  );

  // Series CRUD
  const handleSaveSeries = useCallback((series: EmetPcSeries) => {
    setStudio((prev) => {
      const exists = prev.series.some((sr) => sr.id === series.id);
      return {
        ...prev,
        series: exists
          ? prev.series.map((sr) => (sr.id === series.id ? series : sr))
          : [series, ...prev.series],
      };
    });
  }, []);

  const handleDeleteSeries = useCallback((id: string) => {
    setStudio((prev) => ({
      ...prev,
      series: prev.series.filter((sr) => sr.id !== id),
      sermons: prev.sermons.map((s) => (s.seriesId === id ? { ...s, seriesId: null } : s)),
      schedule: prev.schedule.map((ev) => (ev.seriesId === id ? { ...ev, seriesId: null } : ev)),
    }));
  }, []);

  // Schedule CRUD
  const handleSaveEvent = useCallback((ev: EmetPcScheduleEvent) => {
    setStudio((prev) => {
      const exists = prev.schedule.some((item) => item.id === ev.id);
      return {
        ...prev,
        schedule: exists
          ? prev.schedule.map((item) => (item.id === ev.id ? ev : item))
          : [...prev.schedule, ev],
      };
    });
  }, []);

  const handleDeleteEvent = useCallback((id: string) => {
    setStudio((prev) => ({
      ...prev,
      schedule: prev.schedule.filter((ev) => ev.id !== id),
    }));
  }, []);

  // Direct send Emet PC Sermon -> Lumina's existing "Esboço Emet" tab
  const handleSendToLumina = useCallback(
    (sermon: EmetPcSermon, options: { addToService: boolean; openInLumina: boolean }) => {
      const outline = convertSermonToLuminaOutline(sermon);
      onSendOutlineToLumina(outline, options);
      const sentAt = Date.now();
      setStudio((prev) => ({
        ...prev,
        sermons: prev.sermons.map((s) =>
          s.id === sermon.id ? { ...s, sentToLuminaAt: sentAt, updatedAt: sentAt } : s
        ),
      }));
      if (!isLuminaConnected) {
        showToast(`"${outline.title}" salvo para o Lumina. O Lumina Worship está fechado no momento.`);
      } else if (!options.openInLumina) {
        showToast(
          options.addToService
            ? `"${outline.title}" enviado ao Esboço Emet e adicionado ao culto`
            : `"${outline.title}" enviado à aba Esboço Emet do Lumina`
        );
      }
    },
    [isLuminaConnected, onSendOutlineToLumina, showToast]
  );

  const handleImportLuminaOutline = useCallback(
    (outline: EmetOutline) => {
      const converted = importLuminaOutlineToSermon(outline);
      setStudio((prev) => ({
        ...prev,
        sermons: [converted, ...prev.sermons],
        activeSermonId: converted.id,
      }));
      setSection('sermons');
      showToast(`"${converted.title}" importado do Lumina para o Emet PC`);
    },
    [showToast]
  );

  const handleQuickAction = useCallback(
    (action: EmetQuickAction) => {
      setShowQuickSearch(false);
      switch (action.kind) {
        case 'passage':
          handleOpenPassage(action.bookId, action.chapter, action.verse);
          break;
        case 'strong':
          handleOpenStrongInLexicon(action.code);
          break;
        case 'sermon':
          setStudio((prev) => ({ ...prev, activeSermonId: action.id }));
          setSection('sermons');
          break;
        case 'series':
          setSection('series');
          break;
        case 'schedule':
          setSection('schedule');
          break;
        case 'notebook':
          setSection('notebook');
          break;
        case 'spurgeon':
          if (action.dk) {
            const dk = action.dk;
            const period = action.period;
            setSpurgeonJump((prev) => ({ dk, period, seq: (prev?.seq ?? 0) + 1 }));
          }
          setSection('spurgeon');
          break;
      }
    },
    [handleOpenPassage, handleOpenStrongInLexicon]
  );

  const handleProjectBlockFromPulpit = useCallback(
    (sermon: EmetPcSermon, blockIndex: number) => {
      const outline = convertSermonToLuminaOutline(sermon);
      onProjectOutlineBlock(outline, blockIndex);
      if (!isLuminaConnected) {
        showToast('Esboço salvo. O Lumina Worship está fechado — abra o Lumina para projetar no telão.');
        return;
      }
      showToast(`Bloco ${blockIndex + 1} projetado no telão do Lumina`);
    },
    [isLuminaConnected, onProjectOutlineBlock, showToast]
  );

  const pulpitSermon = pulpitSermonId
    ? studio.sermons.find((s) => s.id === pulpitSermonId) ?? null
    : null;

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#FAF8F4] text-stone-900 dark:bg-[#111214] dark:text-stone-100">
      {/* Independent Scholarly Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-stone-200 bg-[#F4F0E8] px-3 sm:px-4 dark:border-stone-800 dark:bg-[#151618]">
        {/* Brand */}
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-700/12 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
            <BookMarked className="h-4 w-4" />
          </div>
          <div className="hidden min-w-0 xl:block">
            <div className="truncate font-serif text-base font-semibold leading-none tracking-tight text-stone-900 dark:text-stone-50">
              Emet <span className="font-sans text-[11px] font-medium text-amber-800 dark:text-amber-400">PC</span>
            </div>
            <div className="mt-0.5 truncate text-[10px] text-stone-500 dark:text-stone-400">
              Estudo · Esboços · Púlpito
            </div>
          </div>
        </div>

        {/* Center Navigation Tabs */}
        <nav
          aria-label="Seções do Emet PC"
          className="flex min-w-0 items-center overflow-x-auto rounded-lg bg-stone-200/80 p-0.5 text-xs font-medium dark:bg-stone-800/80"
        >
          {(
            [
              { id: 'reader', label: 'Estudo', icon: BookOpen },
              { id: 'sermons', label: 'Esboços', icon: FileText },
              { id: 'series', label: 'Séries', icon: Layers },
              { id: 'schedule', label: 'Agenda', icon: CalendarDays },
              { id: 'notebook', label: 'Caderno', icon: StickyNote },
              { id: 'spurgeon', label: 'Spurgeon', icon: Sparkles },
              { id: 'strong', label: 'Strong', icon: Languages },
              { id: 'search', label: 'Busca', icon: Search },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                title={tab.label}
                onClick={() => setSection(tab.id)}
                className={`flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 transition-colors whitespace-nowrap lg:px-2.5 ${
                  active
                    ? 'bg-white font-semibold text-stone-900 shadow-sm dark:bg-[#25272B] dark:text-stone-100'
                    : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${
                    active ? 'text-amber-700 dark:text-amber-400' : 'text-stone-500 dark:text-stone-400'
                  }`}
                />
                <span className="hidden md:inline">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Actions: Quick Search + Theme + Return to Lumina */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setShowQuickSearch(true)}
            title="Busca rápida (Ctrl+K)"
            aria-label="Busca rápida"
            className="flex h-8 items-center gap-1.5 rounded-lg border border-stone-300 bg-white/80 px-2 text-xs text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden font-mono text-[10px] tracking-tight lg:inline">Ctrl+K</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            title={uiPrefs.theme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
            aria-label={uiPrefs.theme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 bg-white/80 text-stone-700 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-300 dark:hover:bg-stone-800"
          >
            {uiPrefs.theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!isLuminaConnected) {
                showToast('O Lumina Worship está fechado. Abra pelo atalho do Lumina quando quiser projetar.');
                return;
              }
              onBackToLumina();
            }}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-semibold text-stone-800 transition-colors hover:border-blue-500/40 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap sm:px-3 dark:border-stone-700 dark:bg-[#1B1D20] dark:text-stone-200 dark:hover:border-blue-400/40 dark:hover:bg-blue-500/10 dark:hover:text-blue-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Voltar ao Lumina</span>
          </button>
        </div>
      </header>

      {/* Main Content Area (keep reader mounted when switching sections so scroll & chapter stay intact) */}
      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className={section === 'reader' ? 'flex min-h-0 flex-1' : 'hidden'}>
          <EmetBibleReader
            prefs={readerPrefs}
            onUpdatePrefs={handleUpdatePrefs}
            jumpTarget={jumpTarget}
            onOpenStrongInLexicon={handleOpenStrongInLexicon}
            onProjectVerse={handleProjectWithFeedback}
            onAddVerseToSermon={handleAddVerseToSermon}
            highlights={studio.highlights}
            personalNotes={studio.notes}
            bookmarks={studio.bookmarks}
            onSetHighlight={handleSetHighlight}
            onSavePersonalNote={handleSavePersonalNote}
            onToggleBookmark={handleToggleBookmark}
          />
        </div>

        {section === 'sermons' && (
          <div className="flex min-h-0 flex-1">
            <EmetSermonEditorView
              sermons={studio.sermons}
              seriesList={studio.series}
              activeSermonId={studio.activeSermonId}
              defaultTranslation={readerPrefs.translation}
              onSelectSermon={(id) => setStudio((prev) => ({ ...prev, activeSermonId: id }))}
              onCreateSermon={(tpl) => handleCreateSermon(tpl, null)}
              onCreateCampaign={handleCreateCampaign}
              onDuplicateSermon={handleDuplicateSermon}
              onUpdateSermon={handleUpdateSermon}
              onDeleteSermon={handleDeleteSermon}
              onOpenPulpit={(sermon) => setPulpitSermonId(sermon.id)}
              onOpenBaseScripture={handleOpenBaseScripture}
              onSendToLumina={handleSendToLumina}
              luminaOutlines={luminaOutlines}
              onImportLuminaOutline={handleImportLuminaOutline}
              pinnedOutlineIds={readerPrefs.pinnedOutlineIds}
              onTogglePinSermon={handleTogglePinSermon}
              lastPdfStyle={readerPrefs.lastPdfStyle}
              onChangePdfStyle={(style) => handleUpdatePrefs({ lastPdfStyle: style })}
            />
          </div>
        )}

        {section === 'series' && (
          <div className="flex min-h-0 flex-1">
            <EmetSeriesView
              seriesList={studio.series}
              sermons={studio.sermons}
              onSaveSeries={handleSaveSeries}
              onDeleteSeries={handleDeleteSeries}
              onCreateSermonInSeries={(seriesId) => handleCreateSermon('expository', seriesId)}
              onOpenSermon={(id) => {
                setStudio((prev) => ({ ...prev, activeSermonId: id }));
                setSection('sermons');
              }}
              onOpenPulpit={(sermon) => setPulpitSermonId(sermon.id)}
            />
          </div>
        )}

        {section === 'schedule' && (
          <div className="flex min-h-0 flex-1">
            <EmetScheduleView
              events={studio.schedule}
              sermons={studio.sermons}
              seriesList={studio.series}
              onSaveEvent={handleSaveEvent}
              onDeleteEvent={handleDeleteEvent}
              onOpenSermon={(id) => {
                setStudio((prev) => ({ ...prev, activeSermonId: id }));
                setSection('sermons');
              }}
              onOpenPulpit={(sermon) => setPulpitSermonId(sermon.id)}
            />
          </div>
        )}

        {section === 'notebook' && (
          <div className="flex min-h-0 flex-1">
            <EmetNotebookView
              studio={studio}
              recentSearchesCount={readerPrefs.recentSearchQueries.length}
              onOpenPassage={handleOpenPassage}
              onRemoveHighlight={handleRemoveHighlight}
              onSaveNote={handleSavePersonalNote}
              onDeleteNote={handleDeleteNote}
              onRemoveBookmark={handleRemoveBookmark}
              onProjectVerse={handleProjectWithFeedback}
              onAddVerseToSermon={handleAddVerseToSermon}
              onRestoreBackup={handleRestoreBackup}
              onSelectiveReset={handleSelectiveReset}
            />
          </div>
        )}

        {section === 'spurgeon' && (
          <div className="flex min-h-0 flex-1">
            <EmetSpurgeonView
              readKeys={studio.readDevotionals}
              translation={readerPrefs.translation}
              fontSize={readerPrefs.devotionalFontSize}
              fontStyle={readerPrefs.devotionalFontStyle}
              onChangeTypography={handleUpdatePrefs}
              jumpTarget={spurgeonJump}
              onToggleRead={handleToggleSpurgeonRead}
              onOpenPassage={handleOpenPassage}
              onAddDevotionalToSermon={handleAddDevotionalToSermon}
              onProjectVerse={handleProjectWithFeedback}
            />
          </div>
        )}

        {section === 'strong' && (
          <div className="flex min-h-0 flex-1">
            <EmetStrongLexiconView initialCode={strongTarget} />
          </div>
        )}

        {section === 'search' && (
          <div className="flex min-h-0 flex-1">
            <EmetBibleSearchView
              translation={readerPrefs.translation}
              recentQueries={readerPrefs.recentSearchQueries}
              onRecordSearchQuery={handleRecordSearchQuery}
              onClearRecentQueries={handleClearRecentQueries}
              onChangeTranslation={(id) => handleUpdatePrefs({ translation: id })}
              onOpenPassage={handleOpenPassage}
              onProjectVerse={handleProjectWithFeedback}
            />
          </div>
        )}

        {/* Quiet Inline Confirmation Toast */}
        {toastMsg && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-600/30 bg-stone-900 px-3.5 py-2 text-xs font-medium text-stone-100 shadow-lg dark:border-amber-400/30 dark:bg-stone-100 dark:text-stone-900">
            <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" />
            <span>{toastMsg}</span>
          </div>
        )}
      </main>

      {/* Unified Ctrl+K Quick Search Modal */}
      {showQuickSearch && (
        <EmetQuickSearchModal
          studio={studio}
          onClose={() => setShowQuickSearch(false)}
          onSelect={handleQuickAction}
        />
      )}

      {/* Full-Screen Distraction-Free Pulpit Mode */}
      {pulpitSermon && (
        <EmetPulpitMode
          sermon={pulpitSermon}
          initialDark={uiPrefs.theme === 'dark'}
          onClose={() => setPulpitSermonId(null)}
          onProjectBlock={handleProjectBlockFromPulpit}
          onProjectVerse={handleProjectWithFeedback}
        />
      )}
    </div>
  );
}
