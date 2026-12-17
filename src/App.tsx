import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Globe,
  Megaphone,
  Music,
  Palette,
  Smartphone,
  X,
} from 'lucide-react';
import { BibleWorkspace } from './components/operator/BibleWorkspace';
import { DesktopOutputsControl } from './components/operator/DesktopOutputsControl';
import { LiveDirectorPanel } from './components/operator/LiveDirectorPanel';
import { NoticesWorkspace } from './components/operator/NoticesWorkspace';
import { OnlineLyricsModal } from './components/operator/OnlineLyricsModal';
import { RemoteControlModal } from './components/operator/RemoteControlModal';
import { SongEditorModal } from './components/operator/SongEditorModal';
import { SongsWorkspace } from './components/operator/SongsWorkspace';
import { ThemesWorkspace } from './components/operator/ThemesWorkspace';
import { ProjectionCanvas } from './components/projector/ProjectionCanvas';
import { ProjectorScreen } from './components/projector/ProjectorScreen';
import { MobileRemoteScreen } from './components/remote/MobileRemoteScreen';
import { StageReturnScreen } from './components/stage/StageReturnScreen';
import { getBibleBookById } from './data/bibleBooks';
import { fetchBibleChapter } from './data/offlineBible';
import { useCustomMediaUrl } from './hooks/useCustomMediaUrl';
import {
  SYNC_CHANNEL_NAME,
  broadcastLiveState,
  loadLiveState,
  loadNotices,
  loadServiceOrder,
  loadSongs,
  saveNotices,
  saveServiceOrder,
  saveSongs,
  type SyncMessage,
} from './lib/liveSync';
import {
  deleteCustomMediaFile,
  loadCustomMediaMeta,
  saveCustomMediaFile,
} from './lib/mediaStorage';
import type {
  BibleTranslation,
  BibleVerse,
  CustomMediaBg,
  LiveOutputState,
  NoticeCategory,
  NoticeItem,
  ProjectionSettings,
  RemoteCommand,
  RemoteSnapshot,
  ServiceItem,
  SlideAlignment,
  Song,
  TypographyStyle,
} from './types/worship';

type OperatorTab = 'songs' | 'bible' | 'notices' | 'themes';

interface ActiveBibleChapter {
  translation: BibleTranslation;
  bookId: number;
  bookName: string;
  chapter: number;
  verses: BibleVerse[];
}

function buildRemoteSnapshot(
  state: LiveOutputState,
  songsList: Song[],
  bibleChapter: ActiveBibleChapter | null,
  canPrev: boolean,
  canNext: boolean
): RemoteSnapshot {
  if (state.content.kind === 'song') {
    const { songId } = state.content;
    const song = songsList.find((s) => s.id === songId);
    const cues = song
      ? song.slides.map((sl, idx) => ({
          index: idx,
          label: String(idx + 1).padStart(2, '0'),
          text: sl.text,
          section: sl.section,
        }))
      : [];
    return {
      updatedAt: Date.now(),
      modeLabel: 'Louvor Ao Vivo',
      title: state.content.songTitle,
      subtitle: `${state.content.artist} · Slide ${state.content.slideIndex + 1}/${state.content.totalSlides}`,
      activeIndex: state.content.slideIndex,
      currentText: state.content.slide.text,
      nextText: state.content.nextSlide?.text ?? '',
      cues,
      blackout: state.blackout,
      clearText: state.clearText,
      logoMode: state.logoMode,
      canPrev,
      canNext,
    };
  }

  if (state.content.kind === 'bible') {
    const { startVerse, endVerse, bookId, chapter, bookName, translation, text, nextPreview } =
      state.content;
    const refRange = startVerse === endVerse ? `${startVerse}` : `${startVerse}-${endVerse}`;
    const hasChapter =
      bibleChapter && bibleChapter.bookId === bookId && bibleChapter.chapter === chapter;
    const cues = hasChapter
      ? bibleChapter.verses.map((v, idx) => ({
          index: idx,
          label: `v.${v.verse}`,
          text: v.text,
        }))
      : [];
    const activeIndex = hasChapter
      ? bibleChapter.verses.findIndex((v) => v.verse === startVerse)
      : -1;
    return {
      updatedAt: Date.now(),
      modeLabel: 'Bíblia Sagrada',
      title: `${bookName} ${chapter}:${refRange}`,
      subtitle: translation,
      activeIndex,
      currentText: text,
      nextText: nextPreview ?? '',
      cues,
      blackout: state.blackout,
      clearText: state.clearText,
      logoMode: state.logoMode,
      canPrev,
      canNext,
    };
  }

  if (state.content.kind === 'notice') {
    return {
      updatedAt: Date.now(),
      modeLabel: 'Aviso em Tela',
      title: state.content.title,
      subtitle: 'Aviso em tela cheia',
      activeIndex: 0,
      currentText: state.content.body,
      nextText: '',
      cues: [],
      blackout: state.blackout,
      clearText: state.clearText,
      logoMode: state.logoMode,
      canPrev: false,
      canNext: false,
    };
  }

  return {
    updatedAt: Date.now(),
    modeLabel: 'Em Espera',
    title: state.settings.churchName,
    subtitle: state.settings.churchSubtitle,
    activeIndex: -1,
    currentText: '',
    nextText: '',
    cues: [],
    blackout: state.blackout,
    clearText: state.clearText,
    logoMode: state.logoMode,
    canPrev: false,
    canNext: false,
  };
}

function OperatorStudio() {
  const [activeTab, setActiveTab] = useState<OperatorTab>('songs');
  const [songs, setSongs] = useState<Song[]>(() => loadSongs());
  const [notices, setNotices] = useState<NoticeItem[]>(() => loadNotices());
  const [serviceOrder, setServiceOrder] = useState<ServiceItem[]>(() =>
    loadServiceOrder(loadSongs())
  );
  const [selectedSongId, setSelectedSongId] = useState<string>(() => loadSongs()[0]?.id ?? '');
  const [liveState, setLiveState] = useState<LiveOutputState>(() => loadLiveState(loadSongs()));
  const [customMedia, setCustomMedia] = useState<CustomMediaBg[]>(() => loadCustomMediaMeta());

  const [showOnlineModal, setShowOnlineModal] = useState(false);
  const [onlineSearchQuery, setOnlineSearchQuery] = useState('');
  const [showRemoteModal, setShowRemoteModal] = useState(false);
  const [connectedRemotes, setConnectedRemotes] = useState(0);
  const [editingSong, setEditingSong] = useState<Song | null | undefined>(undefined);
  const [inlineFullscreen, setInlineFullscreen] = useState(false);
  const [activeBibleChapter, setActiveBibleChapter] = useState<ActiveBibleChapter | null>(null);
  const [bibleJump, setBibleJump] = useState<{
    bookId: number;
    chapter: number;
    verse?: number;
    translation?: BibleTranslation;
  } | null>(null);

  const channelRef = useRef<BroadcastChannel | null>(null);
  const liveStateRef = useRef<LiveOutputState>(liveState);
  liveStateRef.current = liveState;
  const activeBibleChapterRef = useRef<ActiveBibleChapter | null>(activeBibleChapter);
  activeBibleChapterRef.current = activeBibleChapter;

  const customMediaResolved = useCustomMediaUrl(liveState.settings.customMediaId);

  // Initialize BroadcastChannel for instant multi-window sync
  useEffect(() => {
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    channelRef.current = channel;

    channel.onmessage = (event: MessageEvent<SyncMessage>) => {
      if (event.data?.type === 'REQUEST_STATE') {
        broadcastLiveState(liveStateRef.current, channel);
      }
    };

    // Broadcast initial state on boot
    broadcastLiveState(liveStateRef.current, channel);

    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, []);

  const commitLiveState = useCallback(
    (updater: (prev: LiveOutputState) => LiveOutputState) => {
      setLiveState((prev) => {
        const next = { ...updater(prev), revision: prev.revision + 1 };
        broadcastLiveState(next, channelRef.current);
        return next;
      });
    },
    []
  );

  // Persist local collections
  useEffect(() => saveSongs(songs), [songs]);
  useEffect(() => saveNotices(notices), [notices]);
  useEffect(() => saveServiceOrder(serviceOrder), [serviceOrder]);

  // Keep activeBibleChapter hydrated whenever a Bible verse is live (even after reload or keyword search)
  useEffect(() => {
    if (liveState.content.kind !== 'bible') return;
    const { translation, bookId, chapter, bookName } = liveState.content;
    if (
      activeBibleChapter &&
      activeBibleChapter.translation === translation &&
      activeBibleChapter.bookId === bookId &&
      activeBibleChapter.chapter === chapter
    ) {
      return;
    }

    let cancelled = false;
    void fetchBibleChapter(translation, bookId, chapter)
      .then((res) => {
        if (!cancelled) {
          setActiveBibleChapter({
            translation,
            bookId,
            bookName,
            chapter,
            verses: res.verses,
          });
        }
      })
      .catch(() => {
        // Ignore if offline without cache
      });

    return () => {
      cancelled = true;
    };
  }, [liveState.content, activeBibleChapter]);

  // Bible projection handler
  const handleProjectBible = useCallback(
    (payload: {
      translation: BibleTranslation;
      bookId: number;
      bookName: string;
      chapter: number;
      startVerse: number;
      endVerse: number;
      text: string;
      nextPreview?: string | null;
    }) => {
      commitLiveState((prev) => ({
        ...prev,
        blackout: false,
        clearText: false,
        logoMode: false,
        countdown: { ...prev.countdown, active: false },
        content: {
          kind: 'bible',
          ...payload,
        },
      }));
    },
    [commitLiveState]
  );

  const handleProjectSlide = useCallback(
    (song: Song, slideIndex: number) => {
      const clamped = Math.max(0, Math.min(song.slides.length - 1, slideIndex));
      const slide = song.slides[clamped];
      if (!slide) return;
      const nextSlide = song.slides[clamped + 1] ?? null;

      setSelectedSongId(song.id);
      commitLiveState((prev) => {
        const nextSettings: ProjectionSettings = { ...prev.settings };
        if (song.customMediaId) {
          nextSettings.customMediaId = song.customMediaId;
          if (song.themeId) nextSettings.themeId = song.themeId;
        } else if (song.themeId) {
          nextSettings.themeId = song.themeId;
          nextSettings.customMediaId = null;
        }
        if (song.typographyStyle) {
          nextSettings.typographyStyle = song.typographyStyle;
        }

        return {
          ...prev,
          blackout: false,
          clearText: false,
          logoMode: false,
          countdown: { ...prev.countdown, active: false },
          settings: nextSettings,
          content: {
            kind: 'song',
            songId: song.id,
            songTitle: song.title,
            artist: song.artist,
            slideIndex: clamped,
            totalSlides: song.slides.length,
            slide,
            nextSlide,
          },
        };
      });
    },
    [commitLiveState]
  );

  const handleStepSlide = useCallback(
    (delta: -1 | 1) => {
      const current = liveStateRef.current.content;
      if (current.kind === 'song') {
        const song = songs.find((s) => s.id === current.songId);
        if (!song) return;
        const target = current.slideIndex + delta;
        if (target >= 0 && target < song.slides.length) {
          handleProjectSlide(song, target);
        }
        return;
      }

      if (current.kind === 'bible') {
        const chapterData = activeBibleChapterRef.current;
        if (
          !chapterData ||
          chapterData.bookId !== current.bookId ||
          chapterData.chapter !== current.chapter ||
          chapterData.verses.length === 0
        ) {
          return;
        }

        const anchorVerse = delta > 0 ? current.endVerse : current.startVerse;
        const anchorIdx = chapterData.verses.findIndex((v) => v.verse === anchorVerse);
        if (anchorIdx < 0) return;

        const targetIdx = anchorIdx + delta;
        if (targetIdx < 0 || targetIdx >= chapterData.verses.length) return;

        const targetVerse = chapterData.verses[targetIdx];
        const nextVerse = chapterData.verses[targetIdx + 1];
        const book = getBibleBookById(current.bookId);

        handleProjectBible({
          translation: current.translation,
          bookId: current.bookId,
          bookName: book.name,
          chapter: current.chapter,
          startVerse: targetVerse.verse,
          endVerse: targetVerse.verse,
          text: targetVerse.text,
          nextPreview: nextVerse
            ? `${book.abbrev} ${current.chapter}:${nextVerse.verse} — ${nextVerse.text}`
            : null,
        });
      }
    },
    [songs, handleProjectSlide, handleProjectBible]
  );

  const handleJumpCue = useCallback(
    (index: number) => {
      const current = liveStateRef.current.content;
      if (current.kind === 'song') {
        const song = songs.find((s) => s.id === current.songId);
        if (!song) return;
        if (index >= 0 && index < song.slides.length) {
          handleProjectSlide(song, index);
        }
        return;
      }

      if (current.kind === 'bible') {
        const chapterData = activeBibleChapterRef.current;
        if (
          !chapterData ||
          chapterData.bookId !== current.bookId ||
          chapterData.chapter !== current.chapter
        ) {
          return;
        }
        const targetVerse = chapterData.verses[index];
        if (!targetVerse) return;
        const nextVerse = chapterData.verses[index + 1];
        const book = getBibleBookById(current.bookId);
        handleProjectBible({
          translation: current.translation,
          bookId: current.bookId,
          bookName: book.name,
          chapter: current.chapter,
          startVerse: targetVerse.verse,
          endVerse: targetVerse.verse,
          text: targetVerse.text,
          nextPreview: nextVerse
            ? `${book.abbrev} ${current.chapter}:${nextVerse.verse} — ${nextVerse.text}`
            : null,
        });
      }
    },
    [songs, handleProjectSlide, handleProjectBible]
  );

  const canPrevSlide = useMemo(() => {
    const content = liveState.content;
    if (content.kind === 'song') {
      return content.slideIndex > 0;
    }
    if (
      content.kind === 'bible' &&
      activeBibleChapter &&
      activeBibleChapter.bookId === content.bookId &&
      activeBibleChapter.chapter === content.chapter
    ) {
      const targetStart = content.startVerse;
      const idx = activeBibleChapter.verses.findIndex((v) => v.verse === targetStart);
      return idx > 0;
    }
    return false;
  }, [liveState.content, activeBibleChapter]);

  const canNextSlide = useMemo(() => {
    const content = liveState.content;
    if (content.kind === 'song') {
      return content.slideIndex < content.totalSlides - 1;
    }
    if (
      content.kind === 'bible' &&
      activeBibleChapter &&
      activeBibleChapter.bookId === content.bookId &&
      activeBibleChapter.chapter === content.chapter
    ) {
      const targetEnd = content.endVerse;
      const idx = activeBibleChapter.verses.findIndex((v) => v.verse === targetEnd);
      return idx >= 0 && idx < activeBibleChapter.verses.length - 1;
    }
    return false;
  }, [liveState.content, activeBibleChapter]);

  // Publish live snapshot to the Wi-Fi Remote SSE hub whenever state changes
  const remoteSnapshot = useMemo(
    () => buildRemoteSnapshot(liveState, songs, activeBibleChapter, canPrevSlide, canNextSlide),
    [liveState, songs, activeBibleChapter, canPrevSlide, canNextSlide]
  );
  const remoteSnapshotRef = useRef<RemoteSnapshot>(remoteSnapshot);
  remoteSnapshotRef.current = remoteSnapshot;

  const publishRemoteSnapshot = useCallback((snapshot: RemoteSnapshot) => {
    void fetch('/api/remote/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(snapshot),
    }).catch(() => {
      // ignore transient network errors
    });
  }, []);

  useEffect(() => {
    publishRemoteSnapshot(remoteSnapshot);
  }, [remoteSnapshot, publishRemoteSnapshot]);

  // Keep latest remote command executor in a ref so the SSE connection stays persistent
  const remoteCommandHandlerRef = useRef<(cmd: RemoteCommand) => void>(() => {});
  remoteCommandHandlerRef.current = (cmd: RemoteCommand) => {
    switch (cmd.action) {
      case 'NEXT':
        handleStepSlide(1);
        break;
      case 'PREV':
        handleStepSlide(-1);
        break;
      case 'JUMP':
        handleJumpCue(cmd.index);
        break;
      case 'TOGGLE_BLACKOUT':
        commitLiveState((prev) => ({ ...prev, blackout: !prev.blackout }));
        break;
      case 'TOGGLE_CLEAR':
        commitLiveState((prev) => ({ ...prev, clearText: !prev.clearText }));
        break;
      case 'TOGGLE_LOGO':
        commitLiveState((prev) => ({
          ...prev,
          logoMode: !prev.logoMode,
          blackout: false,
          clearText: false,
          countdown: { ...prev.countdown, active: false },
        }));
        break;
    }
  };

  // Subscribe as operator to receive Wi-Fi Mobile Remote commands and presence updates
  useEffect(() => {
    const es = new EventSource('/api/remote/events?role=operator');

    es.onopen = () => {
      publishRemoteSnapshot(remoteSnapshotRef.current);
    };

    es.addEventListener('presence', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          connectedRemotes?: number;
        };
        if (typeof data.connectedRemotes === 'number') {
          setConnectedRemotes(data.connectedRemotes);
          if (data.connectedRemotes > 0) {
            publishRemoteSnapshot(remoteSnapshotRef.current);
          }
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('command', (event) => {
      try {
        const cmd = JSON.parse((event as MessageEvent).data) as RemoteCommand;
        remoteCommandHandlerRef.current(cmd);
      } catch {
        // ignore
      }
    });

    return () => {
      es.close();
    };
  }, [publishRemoteSnapshot]);

  // Global keyboard shortcuts for fast live worship operation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape' && inlineFullscreen) {
        setInlineFullscreen(false);
        return;
      }

      if (isTyping || showOnlineModal || showRemoteModal || editingSong !== undefined) return;

      if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        handleStepSlide(1);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        handleStepSlide(-1);
      } else if (e.key.toLowerCase() === 'b') {
        e.preventDefault();
        commitLiveState((prev) => ({ ...prev, blackout: !prev.blackout }));
      } else if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        commitLiveState((prev) => ({ ...prev, clearText: !prev.clearText }));
      } else if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        commitLiveState((prev) => ({
          ...prev,
          logoMode: !prev.logoMode,
          blackout: false,
          clearText: false,
          countdown: { ...prev.countdown, active: false },
        }));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleStepSlide,
    commitLiveState,
    showOnlineModal,
    showRemoteModal,
    editingSong,
    inlineFullscreen,
  ]);

  // Song management handlers
  const handleSaveSong = (saved: Song) => {
    setSongs((prev) => {
      const exists = prev.some((s) => s.id === saved.id);
      return exists ? prev.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...prev];
    });
    setSelectedSongId(saved.id);
    setEditingSong(undefined);

    // If edited song is currently live, sync its slide text immediately
    if (liveState.content.kind === 'song' && liveState.content.songId === saved.id) {
      const idx = Math.min(liveState.content.slideIndex, saved.slides.length - 1);
      handleProjectSlide(saved, Math.max(0, idx));
    }
  };

  const handleImportOnlineSong = (song: Song, projectNow: boolean) => {
    setSongs((prev) => [song, ...prev]);
    setSelectedSongId(song.id);
    setServiceOrder((prev) => [
      ...prev,
      {
        id: `svc-${song.id}-${Date.now().toString(36)}`,
        type: 'song',
        refId: song.id,
        label: song.title,
        subtitle: song.artist,
      },
    ]);
    if (projectNow) {
      handleProjectSlide(song, 0);
      setShowOnlineModal(false);
    }
  };

  const handleImportBatchSongs = (newSongs: Song[]) => {
    setSongs((prev) => {
      const existingKeys = new Set(
        prev.map((s) => `${s.title.toLowerCase()}::${s.artist.toLowerCase()}`)
      );
      const unique = newSongs.filter(
        (s) => !existingKeys.has(`${s.title.toLowerCase()}::${s.artist.toLowerCase()}`)
      );
      return [...unique, ...prev];
    });
    if (newSongs[0]) {
      setSelectedSongId(newSongs[0].id);
    }
  };

  const handleDeleteSong = (songId: string) => {
    setSongs((prev) => {
      const next = prev.filter((s) => s.id !== songId);
      if (selectedSongId === songId) {
        setSelectedSongId(next[0]?.id ?? '');
      }
      return next;
    });
    setServiceOrder((prev) =>
      prev.filter((item) => !(item.type === 'song' && item.refId === songId))
    );
  };

  const handleUpdateSlideStyle = (
    songId: string,
    slideId: string,
    patch: { emphasisIndex?: number; alignment?: SlideAlignment }
  ) => {
    let updatedSong: Song | null = null;
    setSongs((prev) =>
      prev.map((song) => {
        if (song.id !== songId) return song;
        const nextSong: Song = {
          ...song,
          slides: song.slides.map((sl) => {
            if (sl.id !== slideId) return sl;
            return {
              ...sl,
              ...('emphasisIndex' in patch ? { emphasisIndex: patch.emphasisIndex } : {}),
              ...('alignment' in patch ? { alignment: patch.alignment } : {}),
            };
          }),
        };
        updatedSong = nextSong;
        return nextSong;
      })
    );

    if (
      updatedSong &&
      liveState.content.kind === 'song' &&
      liveState.content.songId === songId &&
      liveState.content.slide.id === slideId
    ) {
      const currentIdx = liveState.content.slideIndex;
      const targetSong = updatedSong as Song;
      const updatedSlide = targetSong.slides[currentIdx];
      if (updatedSlide) {
        commitLiveState((prev) => ({
          ...prev,
          content:
            prev.content.kind === 'song'
              ? {
                  ...prev.content,
                  slide: updatedSlide,
                  nextSlide: targetSong.slides[currentIdx + 1] ?? null,
                }
              : prev.content,
        }));
      }
    }
  };

  // Inline quick typo fix on any slide (updates live projector immediately!)
  const handleUpdateSlideText = (songId: string, slideId: string, newText: string) => {
    let updatedSong: Song | null = null;
    setSongs((prev) =>
      prev.map((song) => {
        if (song.id !== songId) return song;
        const nextSong: Song = {
          ...song,
          updatedAt: Date.now(),
          slides: song.slides.map((sl) => (sl.id === slideId ? { ...sl, text: newText } : sl)),
        };
        updatedSong = nextSong;
        return nextSong;
      })
    );

    if (
      updatedSong &&
      liveState.content.kind === 'song' &&
      liveState.content.songId === songId
    ) {
      const targetSong = updatedSong as Song;
      const currentIdx = liveState.content.slideIndex;
      const updatedSlide = targetSong.slides[currentIdx];
      if (updatedSlide) {
        commitLiveState((prev) => ({
          ...prev,
          content:
            prev.content.kind === 'song'
              ? {
                  ...prev.content,
                  slide: updatedSlide,
                  nextSlide: targetSong.slides[currentIdx + 1] ?? null,
                }
              : prev.content,
        }));
      }
    }
  };

  // Link automatic background theme / custom media / typography style to a song
  const handleUpdateSongVisuals = (
    songId: string,
    patch: {
      themeId?: string;
      customMediaId?: string | null;
      typographyStyle?: TypographyStyle;
    }
  ) => {
    setSongs((prev) =>
      prev.map((song) => {
        if (song.id !== songId) return song;
        return {
          ...song,
          updatedAt: Date.now(),
          ...('themeId' in patch ? { themeId: patch.themeId } : {}),
          ...('customMediaId' in patch ? { customMediaId: patch.customMediaId } : {}),
          ...('typographyStyle' in patch ? { typographyStyle: patch.typographyStyle } : {}),
        };
      })
    );

    // If this song is currently on air, transition smoothly right away
    if (liveState.content.kind === 'song' && liveState.content.songId === songId) {
      commitLiveState((prev) => {
        const nextSettings: ProjectionSettings = { ...prev.settings };
        if ('customMediaId' in patch) {
          if (patch.customMediaId) {
            nextSettings.customMediaId = patch.customMediaId;
          } else if (patch.customMediaId === null) {
            nextSettings.customMediaId = null;
          }
        }
        if ('themeId' in patch && patch.themeId) {
          nextSettings.themeId = patch.themeId;
        }
        if ('typographyStyle' in patch && patch.typographyStyle) {
          nextSettings.typographyStyle = patch.typographyStyle;
        }
        return { ...prev, settings: nextSettings };
      });
    }
  };

  const handleAddToService = (song: Song) => {
    setServiceOrder((prev) => [
      ...prev,
      {
        id: `svc-${song.id}-${Date.now().toString(36)}`,
        type: 'song',
        refId: song.id,
        label: song.title,
        subtitle: song.artist,
      },
    ]);
  };

  const handleAddBibleToService = (payload: {
    bookId: number;
    bookName: string;
    chapter: number;
    verse: number;
    translation: BibleTranslation;
  }) => {
    setServiceOrder((prev) => [
      ...prev,
      {
        id: `svc-bible-${Date.now().toString(36)}`,
        type: 'bible',
        refId: `${payload.bookId}:${payload.chapter}:${payload.verse}`,
        label: `${payload.bookName} ${payload.chapter}:${payload.verse}`,
        subtitle: payload.translation,
        bibleMeta: payload,
      },
    ]);
  };

  const handleOpenServiceItem = (item: ServiceItem) => {
    if (item.type === 'song') {
      const song = songs.find((s) => s.id === item.refId);
      if (song) {
        setSelectedSongId(song.id);
        setActiveTab('songs');
      }
    } else if (item.type === 'bible' && item.bibleMeta) {
      setBibleJump({
        bookId: item.bibleMeta.bookId,
        chapter: item.bibleMeta.chapter,
        verse: item.bibleMeta.verse,
        translation: item.bibleMeta.translation,
      });
      setActiveTab('bible');
    }
  };

  const handleMoveServiceItem = (id: string, direction: -1 | 1) => {
    setServiceOrder((prev) => {
      const idx = prev.findIndex((i) => i.id === id);
      const nextIdx = idx + direction;
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  // Notices, Countdown & Stage Alert handlers
  const handleToggleLowerThird = (
    notice: { title: string; body: string; category: NoticeCategory } | null
  ) => {
    commitLiveState((prev) => ({
      ...prev,
      lowerThird: notice
        ? { active: true, ...notice }
        : { ...prev.lowerThird, active: false },
    }));
  };

  const handleProjectFullNotice = (notice: NoticeItem) => {
    commitLiveState((prev) => ({
      ...prev,
      blackout: false,
      clearText: false,
      logoMode: false,
      countdown: { ...prev.countdown, active: false },
      content: {
        kind: 'notice',
        noticeId: notice.id,
        title: notice.title,
        body: notice.body,
        category: notice.category,
      },
    }));
  };

  const handleUpdateSettings = (patch: Partial<ProjectionSettings>) => {
    commitLiveState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleUploadMedia = async (file: File) => {
    const saved = await saveCustomMediaFile(file);
    setCustomMedia((prev) => [saved, ...prev]);
    handleUpdateSettings({ customMediaId: saved.id });
  };

  const handleDeleteMedia = async (id: string) => {
    const updated = await deleteCustomMediaFile(id);
    setCustomMedia(updated);
    if (liveState.settings.customMediaId === id) {
      handleUpdateSettings({ customMediaId: null });
    }
    setSongs((prev) =>
      prev.map((song) =>
        song.customMediaId === id ? { ...song, customMediaId: null } : song
      )
    );
  };

  const projectorUrl = `${window.location.origin}${window.location.pathname}?mode=projector`;
  const stageUrl = `${window.location.origin}${window.location.pathname}?mode=stage`;

  const navItems: { id: OperatorTab; label: string; icon: typeof Music }[] = [
    { id: 'songs', label: 'Músicas & Culto', icon: Music },
    { id: 'bible', label: 'Bíblia Sagrada', icon: BookOpen },
    { id: 'notices', label: 'Avisos & Relógio', icon: Megaphone },
    { id: 'themes', label: 'Temas & Fundos', icon: Palette },
  ];

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#090C10] text-[#F3F6FA]">
      {/* Left Navigation Rail */}
      <nav className="flex w-[228px] shrink-0 flex-col justify-between border-r border-[#222B36] bg-[#0B0F14]">
        <div>
          {/* Single-element Brand Wordmark */}
          <div className="flex h-14 items-center border-b border-[#222B36] px-5">
            <span className="font-display-sans text-base font-bold tracking-tight text-white whitespace-nowrap">
              Lumina{' '}
              <span className="font-editorial-serif italic font-semibold text-emerald-400">
                Worship
              </span>
            </span>
          </div>

          {/* Primary Workspaces */}
          <div className="space-y-1 p-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#171E27] text-white'
                      : 'text-[#8A96A6] hover:bg-[#121821] hover:text-[#E2E8F0]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${active ? 'text-emerald-400' : 'text-[#64748B]'}`}
                  />
                  {item.label}
                </button>
              );
            })}

            <div className="space-y-1.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setOnlineSearchQuery('');
                  setShowOnlineModal(true);
                }}
                className="flex h-10 w-full items-center gap-3 rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-3 text-sm font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20 whitespace-nowrap"
              >
                <Globe className="h-4 w-4 shrink-0 text-emerald-400" />
                Buscar Letras Online
              </button>

              <button
                type="button"
                onClick={() => setShowRemoteModal(true)}
                className="flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-[#222B36] bg-[#11161D] px-3 text-sm font-medium text-[#CBD5E1] transition-colors hover:bg-[#171E27] hover:text-white whitespace-nowrap"
              >
                <span className="flex items-center gap-3">
                  <Smartphone className="h-4 w-4 shrink-0 text-emerald-400" />
                  Controle Remoto
                </span>
                {connectedRemotes > 0 && (
                  <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums">
                    {connectedRemotes}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Dedicated Second Monitor / Stage Output Launchers (Native Electron or Web) */}
        <DesktopOutputsControl projectorUrl={projectorUrl} stageUrl={stageUrl} />
      </nav>

      {/* Center Active Workspace */}
      <main className="flex min-w-0 flex-1 overflow-hidden">
        {activeTab === 'songs' && (
          <SongsWorkspace
            songs={songs}
            serviceOrder={serviceOrder}
            selectedSongId={selectedSongId}
            liveState={liveState}
            customMedia={customMedia}
            onSelectSong={setSelectedSongId}
            onProjectSlide={handleProjectSlide}
            onUpdateSlideStyle={handleUpdateSlideStyle}
            onUpdateSlideText={handleUpdateSlideText}
            onUpdateSongVisuals={handleUpdateSongVisuals}
            onOpenOnlineSearch={(q) => {
              setOnlineSearchQuery(q ?? '');
              setShowOnlineModal(true);
            }}
            onOpenNewSong={() => setEditingSong(null)}
            onEditSong={(song) => setEditingSong(song)}
            onDeleteSong={handleDeleteSong}
            onImportBatchSongs={handleImportBatchSongs}
            onAddToService={handleAddToService}
            onRemoveFromService={(id) =>
              setServiceOrder((prev) => prev.filter((item) => item.id !== id))
            }
            onMoveServiceItem={handleMoveServiceItem}
            onOpenServiceItem={handleOpenServiceItem}
          />
        )}

        {activeTab === 'bible' && (
          <BibleWorkspace
            liveState={liveState}
            onProjectBible={handleProjectBible}
            onAddBibleToService={handleAddBibleToService}
            initialSelection={bibleJump}
            onChapterLoaded={setActiveBibleChapter}
          />
        )}

        {activeTab === 'notices' && (
          <NoticesWorkspace
            notices={notices}
            liveState={liveState}
            onSaveNotice={(n) => setNotices((prev) => [n, ...prev])}
            onDeleteNotice={(id) => setNotices((prev) => prev.filter((n) => n.id !== id))}
            onToggleLowerThird={handleToggleLowerThird}
            onProjectFullNotice={handleProjectFullNotice}
            onUpdateCountdown={(patch) =>
              commitLiveState((prev) => ({
                ...prev,
                blackout: false,
                clearText: false,
                logoMode: false,
                countdown: { ...prev.countdown, ...patch },
              }))
            }
            onSendStageAlert={(message) =>
              commitLiveState((prev) => ({
                ...prev,
                stageAlert: message
                  ? { id: `alt-${Date.now()}`, message, active: true, sentAt: Date.now() }
                  : null,
              }))
            }
          />
        )}

        {activeTab === 'themes' && (
          <ThemesWorkspace
            settings={liveState.settings}
            customMedia={customMedia}
            onUpdateSettings={handleUpdateSettings}
            onUploadMedia={handleUploadMedia}
            onDeleteMedia={handleDeleteMedia}
          />
        )}
      </main>

      {/* Right Live Output & Director Column */}
      <LiveDirectorPanel
        liveState={liveState}
        customMediaUrl={customMediaResolved.url}
        customMediaKind={customMediaResolved.kind}
        canPrev={canPrevSlide}
        canNext={canNextSlide}
        onPrevSlide={() => handleStepSlide(-1)}
        onNextSlide={() => handleStepSlide(1)}
        onToggleBlackout={() => commitLiveState((prev) => ({ ...prev, blackout: !prev.blackout }))}
        onToggleClearText={() =>
          commitLiveState((prev) => ({ ...prev, clearText: !prev.clearText }))
        }
        onToggleLogoMode={() =>
          commitLiveState((prev) => ({
            ...prev,
            logoMode: !prev.logoMode,
            blackout: false,
            clearText: false,
            countdown: { ...prev.countdown, active: false },
          }))
        }
        onToggleLowerThird={() =>
          commitLiveState((prev) => ({
            ...prev,
            lowerThird: { ...prev.lowerThird, active: !prev.lowerThird.active },
          }))
        }
        onToggleCountdown={() =>
          commitLiveState((prev) => ({
            ...prev,
            blackout: false,
            clearText: false,
            logoMode: false,
            countdown: { ...prev.countdown, active: !prev.countdown.active },
          }))
        }
        onClearStageAlert={() => commitLiveState((prev) => ({ ...prev, stageAlert: null }))}
        onOpenInlineFullscreen={() => setInlineFullscreen(true)}
      />

      {/* Online Lyrics Search Modal */}
      {showOnlineModal && (
        <OnlineLyricsModal
          initialQuery={onlineSearchQuery}
          onClose={() => setShowOnlineModal(false)}
          onImportSong={handleImportOnlineSong}
        />
      )}

      {/* Wi-Fi Mobile Remote Control Pairing Modal */}
      {showRemoteModal && (
        <RemoteControlModal
          connectedRemotes={connectedRemotes}
          onClose={() => setShowRemoteModal(false)}
        />
      )}

      {/* Manual / Smart Paste Song Editor Modal */}
      {editingSong !== undefined && (
        <SongEditorModal
          initialSong={editingSong}
          onClose={() => setEditingSong(undefined)}
          onSave={handleSaveSong}
        />
      )}

      {/* Inline Fullscreen Preview Overlay (for single-monitor testing) */}
      {inlineFullscreen && (
        <div className="fixed inset-0 z-50 bg-black">
          <ProjectionCanvas
            state={liveState}
            customMediaUrl={customMediaResolved.url}
            customMediaKind={customMediaResolved.kind}
          />
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleStepSlide(-1)}
              disabled={!canPrevSlide}
              className="rounded-lg border border-white/15 bg-black/75 px-3 py-2 text-xs font-medium text-white backdrop-blur-md hover:bg-black/90 disabled:opacity-40"
            >
              Anterior (↑)
            </button>
            <button
              type="button"
              onClick={() => handleStepSlide(1)}
              disabled={!canNextSlide}
              className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
            >
              Próximo (↓)
            </button>
            <button
              type="button"
              onClick={() => setInlineFullscreen(false)}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/80 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-md hover:bg-black"
            >
              <X className="h-3.5 w-3.5" />
              Fechar (Esc)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const mode = new URLSearchParams(window.location.search).get('mode');

  if (mode === 'projector') {
    return <ProjectorScreen />;
  }

  if (mode === 'stage') {
    return <StageReturnScreen />;
  }

  if (mode === 'remote') {
    return <MobileRemoteScreen />;
  }

  return <OperatorStudio />;
}

