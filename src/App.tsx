import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Globe,
  Image as ImageIcon,
  Megaphone,
  Music,
  Palette,
  Smartphone,
  X,
} from 'lucide-react';
import { BibleWorkspace } from './components/operator/BibleWorkspace';
import { DesktopOutputsControl } from './components/operator/DesktopOutputsControl';
import { LiveDirectorPanel } from './components/operator/LiveDirectorPanel';
import { MediaPixWorkspace } from './components/operator/MediaPixWorkspace';
import { NoticesWorkspace } from './components/operator/NoticesWorkspace';
import { OnlineLyricsModal } from './components/operator/OnlineLyricsModal';
import { OfflineIndicator, PWAInstallButton } from './components/operator/PWAInstallControl';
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
  exportChurchBackupJson,
  loadLiveState,
  loadNotices,
  loadPixConfig,
  loadServices,
  loadSongs,
  parseChurchBackupJson,
  saveNotices,
  savePixConfig,
  saveServices,
  saveSongs,
  type SyncMessage,
} from './lib/liveSync';
import {
  deleteCustomMediaFile,
  deletePresentationMediaFile,
  loadCustomMediaMeta,
  loadPresentationMediaMeta,
  saveCustomMediaFile,
  savePresentationMediaFile,
  updatePresentationMediaMeta,
} from './lib/mediaStorage';
import type {
  BibleTranslation,
  BibleVerse,
  CustomMediaBg,
  LiveOutputState,
  MediaFitMode,
  NoticeCategory,
  NoticeItem,
  PixOfferConfig,
  PreacherTimerState,
  PresentationMediaItem,
  ProjectionSettings,
  RemoteCommand,
  RemoteSnapshot,
  ServiceItem,
  SlideAlignment,
  Song,
  TypographyStyle,
  WorshipService,
} from './types/worship';

type OperatorTab = 'songs' | 'bible' | 'notices' | 'media' | 'themes';

interface ActiveBibleChapter {
  translation: BibleTranslation;
  bookId: number;
  bookName: string;
  chapter: number;
  verses: BibleVerse[];
  secondaryTranslation?: BibleTranslation;
  secondaryVerses?: BibleVerse[];
}

type CarouselSlide =
  | { kind: 'notice'; notice: NoticeItem }
  | { kind: 'media'; media: PresentationMediaItem };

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
    const {
      startVerse,
      endVerse,
      bookId,
      chapter,
      bookName,
      translation,
      secondaryTranslation,
      text,
      nextPreview,
    } = state.content;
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
      subtitle: secondaryTranslation ? `${translation} / ${secondaryTranslation}` : translation,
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

  if (state.content.kind === 'media') {
    return {
      updatedAt: Date.now(),
      modeLabel: state.content.mediaKind === 'video' ? 'Vídeo no Telão' : 'Imagem no Telão',
      title: state.content.name,
      subtitle: state.content.mediaKind === 'video'
        ? state.content.playing
          ? 'Reproduzindo'
          : 'Pausado'
        : 'Tela cheia',
      activeIndex: 0,
      currentText: state.content.name,
      nextText: '',
      cues: [],
      blackout: state.blackout,
      clearText: state.clearText,
      logoMode: state.logoMode,
      canPrev: false,
      canNext: false,
    };
  }

  if (state.content.kind === 'pix') {
    return {
      updatedAt: Date.now(),
      modeLabel: 'Dízimos e Ofertas',
      title: state.content.config.headline,
      subtitle: 'QR Code PIX',
      activeIndex: 0,
      currentText: state.content.config.pixKey,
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
  const [services, setServices] = useState<WorshipService[]>(() => loadServices(loadSongs()));
  const [activeServiceId, setActiveServiceId] = useState<string>(
    () => loadServices(loadSongs())[0]?.id ?? ''
  );
  const [selectedSongId, setSelectedSongId] = useState<string>(() => loadSongs()[0]?.id ?? '');
  const [liveState, setLiveState] = useState<LiveOutputState>(() => loadLiveState(loadSongs()));
  const [customMedia, setCustomMedia] = useState<CustomMediaBg[]>(() => loadCustomMediaMeta());
  const [presentationMedia, setPresentationMedia] = useState<PresentationMediaItem[]>(() =>
    loadPresentationMediaMeta()
  );
  const [pixConfig, setPixConfig] = useState<PixOfferConfig>(() => loadPixConfig());

  // Pre-Service Automatic Carousel state
  const [carouselActive, setCarouselActive] = useState(false);
  const [carouselIntervalSec, setCarouselIntervalSec] = useState(8);
  const [carouselSlideIndex, setCarouselSlideIndex] = useState(0);
  const [carouselNoticeIds, setCarouselNoticeIds] = useState<string[]>(() =>
    loadNotices().map((n) => n.id)
  );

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
  useEffect(() => saveServices(services), [services]);
  useEffect(() => savePixConfig(pixConfig), [pixConfig]);

  // Keep activeServiceId valid if services list changes
  useEffect(() => {
    if (services.length > 0 && !services.some((s) => s.id === activeServiceId)) {
      setActiveServiceId(services[0].id);
    }
  }, [services, activeServiceId]);

  const mutateActiveServiceItems = useCallback(
    (updater: (items: ServiceItem[]) => ServiceItem[]) => {
      setServices((prev) =>
        prev.map((svc) =>
          svc.id === activeServiceId
            ? { ...svc, items: updater(svc.items), updatedAt: Date.now() }
            : svc
        )
      );
    },
    [activeServiceId]
  );

  // Build ordered carousel slides from selected notices + carousel-flagged images
  const carouselSlides = useMemo<CarouselSlide[]>(() => {
    const selectedNotices: CarouselSlide[] = notices
      .filter((n) => carouselNoticeIds.includes(n.id))
      .map((notice) => ({ kind: 'notice', notice }));
    const selectedImages: CarouselSlide[] = presentationMedia
      .filter((m) => m.kind === 'image' && m.includeInCarousel)
      .map((media) => ({ kind: 'media', media }));
    return [...selectedImages, ...selectedNotices];
  }, [notices, carouselNoticeIds, presentationMedia]);

  const projectCarouselSlide = useCallback(
    (slide: CarouselSlide) => {
      if (slide.kind === 'notice') {
        commitLiveState((prev) => ({
          ...prev,
          blackout: false,
          clearText: false,
          logoMode: false,
          countdown: { ...prev.countdown, active: false },
          content: {
            kind: 'notice',
            noticeId: slide.notice.id,
            title: slide.notice.title,
            body: slide.notice.body,
            category: slide.notice.category,
          },
        }));
      } else {
        commitLiveState((prev) => ({
          ...prev,
          blackout: false,
          clearText: false,
          logoMode: false,
          countdown: { ...prev.countdown, active: false },
          content: {
            kind: 'media',
            mediaId: slide.media.id,
            name: slide.media.name,
            mediaKind: 'image',
            fit: slide.media.fit,
            playing: false,
            muted: true,
            loop: false,
          },
        }));
      }
    },
    [commitLiveState]
  );

  // Automatic pre-service carousel timer
  useEffect(() => {
    if (!carouselActive) return;
    if (carouselSlides.length === 0) {
      setCarouselActive(false);
      return;
    }

    const safeIdx = carouselSlideIndex % carouselSlides.length;
    projectCarouselSlide(carouselSlides[safeIdx]);

    if (carouselSlides.length === 1) return;

    const timer = window.setInterval(() => {
      setCarouselSlideIndex((prev) => (prev + 1) % carouselSlides.length);
    }, Math.max(3, carouselIntervalSec) * 1000);

    return () => window.clearInterval(timer);
  }, [carouselActive, carouselSlideIndex, carouselIntervalSec, carouselSlides, projectCarouselSlide]);

  // Keep activeBibleChapter hydrated whenever a Bible verse is live (supports dual translation)
  useEffect(() => {
    if (liveState.content.kind !== 'bible') return;
    const { translation, secondaryTranslation, bookId, chapter, bookName } = liveState.content;
    if (
      activeBibleChapter &&
      activeBibleChapter.translation === translation &&
      activeBibleChapter.secondaryTranslation === secondaryTranslation &&
      activeBibleChapter.bookId === bookId &&
      activeBibleChapter.chapter === chapter
    ) {
      return;
    }

    let cancelled = false;
    void Promise.all([
      fetchBibleChapter(translation, bookId, chapter),
      secondaryTranslation
        ? fetchBibleChapter(secondaryTranslation, bookId, chapter).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([primaryRes, secondaryRes]) => {
        if (!cancelled) {
          setActiveBibleChapter({
            translation,
            bookId,
            bookName,
            chapter,
            verses: primaryRes.verses,
            secondaryTranslation: secondaryRes ? secondaryTranslation : undefined,
            secondaryVerses: secondaryRes?.verses,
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

  // Bible projection handler (auto-pauses pre-service carousel)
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
      secondaryTranslation?: BibleTranslation;
      secondaryText?: string;
    }) => {
      setCarouselActive(false);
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

  // Song slide projection handler (auto-pauses pre-service carousel)
  const handleProjectSlide = useCallback(
    (song: Song, slideIndex: number) => {
      const clamped = Math.max(0, Math.min(song.slides.length - 1, slideIndex));
      const slide = song.slides[clamped];
      if (!slide) return;
      const nextSlide = song.slides[clamped + 1] ?? null;

      setCarouselActive(false);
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

        const secVerse =
          current.secondaryTranslation && chapterData.secondaryVerses
            ? chapterData.secondaryVerses.find((v) => v.verse === targetVerse.verse)
            : undefined;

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
          secondaryTranslation: secVerse ? current.secondaryTranslation : undefined,
          secondaryText: secVerse?.text,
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
        const secVerse =
          current.secondaryTranslation && chapterData.secondaryVerses
            ? chapterData.secondaryVerses.find((v) => v.verse === targetVerse.verse)
            : undefined;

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
          secondaryTranslation: secVerse ? current.secondaryTranslation : undefined,
          secondaryText: secVerse?.text,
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
        setCarouselActive(false);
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
        setCarouselActive(false);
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

    if (liveState.content.kind === 'song' && liveState.content.songId === saved.id) {
      const idx = Math.min(liveState.content.slideIndex, saved.slides.length - 1);
      handleProjectSlide(saved, Math.max(0, idx));
    }
  };

  const handleImportOnlineSong = (song: Song, projectNow: boolean) => {
    setSongs((prev) => [song, ...prev]);
    setSelectedSongId(song.id);
    mutateActiveServiceItems((prev) => [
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
    setServices((prev) =>
      prev.map((svc) => ({
        ...svc,
        items: svc.items.filter((item) => !(item.type === 'song' && item.refId === songId)),
      }))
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

  // Multiple Worship Services management
  const handleCreateService = (name: string, date: string) => {
    const created: WorshipService = {
      id: `service-${Date.now().toString(36)}`,
      name,
      date,
      items: [],
      updatedAt: Date.now(),
    };
    setServices((prev) => [created, ...prev]);
    setActiveServiceId(created.id);
  };

  const handleDuplicateService = (serviceId: string) => {
    const source = services.find((s) => s.id === serviceId);
    if (!source) return;
    const copy: WorshipService = {
      ...source,
      id: `service-${Date.now().toString(36)}`,
      name: `${source.name} (Cópia)`,
      date: new Date().toISOString().slice(0, 10),
      items: source.items.map((it, idx) => ({
        ...it,
        id: `svc-copy-${Date.now().toString(36)}-${idx}`,
      })),
      updatedAt: Date.now(),
    };
    setServices((prev) => [copy, ...prev]);
    setActiveServiceId(copy.id);
  };

  const handleUpdateServiceMeta = (serviceId: string, patch: { name?: string; date?: string }) => {
    setServices((prev) =>
      prev.map((svc) =>
        svc.id === serviceId ? { ...svc, ...patch, updatedAt: Date.now() } : svc
      )
    );
  };

  const handleDeleteService = (serviceId: string) => {
    if (services.length <= 1) return;
    setServices((prev) => {
      const remaining = prev.filter((s) => s.id !== serviceId);
      if (activeServiceId === serviceId && remaining[0]) {
        setActiveServiceId(remaining[0].id);
      }
      return remaining;
    });
  };

  // Full church backup export / import
  const handleExportFullBackup = () => {
    exportChurchBackupJson({ songs, services, notices, pixConfig });
  };

  const handleImportFullBackup = (rawJson: string): string => {
    const parsed = parseChurchBackupJson(rawJson);
    if (!parsed) {
      return 'Arquivo de backup inválido.';
    }
    if (parsed.songs.length > 0) {
      setSongs(parsed.songs);
      setSelectedSongId(parsed.songs[0].id);
    }
    if (parsed.services.length > 0) {
      setServices(parsed.services);
      setActiveServiceId(parsed.services[0].id);
    }
    if (parsed.notices.length > 0) {
      setNotices(parsed.notices);
      setCarouselNoticeIds(parsed.notices.map((n) => n.id));
    }
    setPixConfig(parsed.pixConfig);
    return `Backup restaurado: ${parsed.songs.length} músicas, ${parsed.services.length} cultos e ${parsed.notices.length} avisos.`;
  };

  // Full-screen Media & PIX handlers
  const handleProjectMedia = useCallback(
    (item: PresentationMediaItem) => {
      setCarouselActive(false);
      commitLiveState((prev) => ({
        ...prev,
        blackout: false,
        clearText: false,
        logoMode: false,
        countdown: { ...prev.countdown, active: false },
        content: {
          kind: 'media',
          mediaId: item.id,
          name: item.name,
          mediaKind: item.kind,
          fit: item.fit,
          playing: item.kind === 'video',
          muted: false,
          loop: false,
          restartNonce: Date.now(),
        },
      }));
    },
    [commitLiveState]
  );

  const handleUpdateLiveVideoControl = useCallback(
    (patch: Partial<{ playing: boolean; muted: boolean; loop: boolean; restart: boolean }>) => {
      commitLiveState((prev) => {
        if (prev.content.kind !== 'media') return prev;
        return {
          ...prev,
          content: {
            ...prev.content,
            ...('playing' in patch && patch.playing !== undefined ? { playing: patch.playing } : {}),
            ...('muted' in patch && patch.muted !== undefined ? { muted: patch.muted } : {}),
            ...('loop' in patch && patch.loop !== undefined ? { loop: patch.loop } : {}),
            ...(patch.restart ? { restartNonce: Date.now() } : {}),
          },
        };
      });
    },
    [commitLiveState]
  );

  const handleProjectPix = useCallback(
    (overrideConfig?: PixOfferConfig) => {
      setCarouselActive(false);
      const activeConfig = overrideConfig ?? pixConfig;
      commitLiveState((prev) => ({
        ...prev,
        blackout: false,
        clearText: false,
        logoMode: false,
        countdown: { ...prev.countdown, active: false },
        content: {
          kind: 'pix',
          config: activeConfig,
        },
      }));
    },
    [commitLiveState, pixConfig]
  );

  const handleUpdatePixConfig = (patch: Partial<PixOfferConfig>) => {
    const next = { ...pixConfig, ...patch };
    setPixConfig(next);
    if (liveState.content.kind === 'pix') {
      commitLiveState((prev) => ({
        ...prev,
        content: { kind: 'pix', config: next },
      }));
    }
  };

  const handleUploadPresentationMedia = async (files: FileList | File[]) => {
    const added: PresentationMediaItem[] = [];
    for (const file of Array.from(files)) {
      const saved = await savePresentationMediaFile(file);
      added.push(saved);
    }
    if (added.length > 0) {
      setPresentationMedia((prev) => [...added, ...prev]);
    }
  };

  const handleUpdatePresentationMedia = (
    id: string,
    patch: Partial<{ fit: MediaFitMode; includeInCarousel: boolean }>
  ) => {
    const updated = updatePresentationMediaMeta(id, patch);
    setPresentationMedia(updated);
    if (
      patch.fit &&
      liveState.content.kind === 'media' &&
      liveState.content.mediaId === id
    ) {
      commitLiveState((prev) =>
        prev.content.kind === 'media'
          ? { ...prev, content: { ...prev.content, fit: patch.fit! } }
          : prev
      );
    }
  };

  const handleDeletePresentationMedia = async (id: string) => {
    const updated = await deletePresentationMediaFile(id);
    setPresentationMedia(updated);
    setServices((prev) =>
      prev.map((svc) => ({
        ...svc,
        items: svc.items.filter((item) => !(item.type === 'media' && item.mediaId === id)),
      }))
    );
  };

  // Service Order item handlers
  const handleAddToService = (song: Song) => {
    mutateActiveServiceItems((prev) => [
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
    mutateActiveServiceItems((prev) => [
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

  const handleAddMediaToService = (item: PresentationMediaItem) => {
    mutateActiveServiceItems((prev) => [
      ...prev,
      {
        id: `svc-media-${Date.now().toString(36)}`,
        type: 'media',
        refId: item.id,
        mediaId: item.id,
        label: item.name,
        subtitle: item.kind === 'video' ? 'Vídeo' : 'Imagem',
      },
    ]);
  };

  const handleAddPixToService = () => {
    mutateActiveServiceItems((prev) => [
      ...prev,
      {
        id: `svc-pix-${Date.now().toString(36)}`,
        type: 'pix',
        refId: 'pix',
        label: pixConfig.headline || 'Dízimos e Ofertas',
        subtitle: pixConfig.pixKey,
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
    } else if (item.type === 'media') {
      const target = presentationMedia.find((m) => m.id === (item.mediaId ?? item.refId));
      if (target) {
        handleProjectMedia(target);
      }
      setActiveTab('media');
    } else if (item.type === 'pix') {
      handleProjectPix();
      setActiveTab('media');
    }
  };

  const handleMoveServiceItem = (id: string, direction: -1 | 1) => {
    mutateActiveServiceItems((prev) => {
      const idx = prev.findIndex((i) => i.id === id);
      const nextIdx = idx + direction;
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  // Notices, Countdown, Preacher Timer & Stage Alert handlers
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
    setCarouselActive(false);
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

  const handleUpdatePreacherTimer = (patch: Partial<PreacherTimerState>) => {
    commitLiveState((prev) => ({
      ...prev,
      preacherTimer: { ...prev.preacherTimer, ...patch },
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
    { id: 'notices', label: 'Avisos & Palco', icon: Megaphone },
    { id: 'media', label: 'Mídia & PIX', icon: ImageIcon },
    { id: 'themes', label: 'Temas & Fundos', icon: Palette },
  ];

  const carouselImageCount = presentationMedia.filter(
    (m) => m.kind === 'image' && m.includeInCarousel
  ).length;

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

              {/* In-app PWA Offline Install Button (visible on supported browsers when not installed) */}
              <PWAInstallButton />
            </div>
          </div>
        </div>

        {/* Dedicated Second Monitor / Stage Output Launchers + Desktop Updater */}
        <DesktopOutputsControl projectorUrl={projectorUrl} stageUrl={stageUrl} />
      </nav>

      {/* Center Active Workspace */}
      <main className="flex min-w-0 flex-1 overflow-hidden">
        {activeTab === 'songs' && (
          <SongsWorkspace
            songs={songs}
            services={services}
            activeServiceId={activeServiceId}
            selectedSongId={selectedSongId}
            liveState={liveState}
            customMedia={customMedia}
            onSelectSong={setSelectedSongId}
            onSelectService={setActiveServiceId}
            onCreateService={handleCreateService}
            onDuplicateService={handleDuplicateService}
            onUpdateServiceMeta={handleUpdateServiceMeta}
            onDeleteService={handleDeleteService}
            onExportFullBackup={handleExportFullBackup}
            onImportFullBackup={handleImportFullBackup}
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
              mutateActiveServiceItems((prev) => prev.filter((item) => item.id !== id))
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
            carouselActive={carouselActive}
            carouselIntervalSec={carouselIntervalSec}
            carouselSlideIndex={carouselSlideIndex}
            carouselTotalSlides={carouselSlides.length}
            carouselImageCount={carouselImageCount}
            carouselNoticeIds={carouselNoticeIds}
            onToggleCarouselNotice={(id) =>
              setCarouselNoticeIds((prev) =>
                prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
              )
            }
            onSetCarouselInterval={setCarouselIntervalSec}
            onToggleCarousel={() => {
              if (!carouselActive) {
                setCarouselSlideIndex(0);
              }
              setCarouselActive((v) => !v);
            }}
            onSaveNotice={(n) => {
              setNotices((prev) => [n, ...prev]);
              setCarouselNoticeIds((prev) => [...prev, n.id]);
            }}
            onDeleteNotice={(id) => {
              setNotices((prev) => prev.filter((n) => n.id !== id));
              setCarouselNoticeIds((prev) => prev.filter((x) => x !== id));
            }}
            onToggleLowerThird={handleToggleLowerThird}
            onProjectFullNotice={handleProjectFullNotice}
            onUpdateCountdown={(patch) => {
              if (patch.active) setCarouselActive(false);
              commitLiveState((prev) => ({
                ...prev,
                blackout: false,
                clearText: false,
                logoMode: false,
                countdown: { ...prev.countdown, ...patch },
              }));
            }}
            onUpdatePreacherTimer={handleUpdatePreacherTimer}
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

        {activeTab === 'media' && (
          <MediaPixWorkspace
            mediaItems={presentationMedia}
            pixConfig={pixConfig}
            liveState={liveState}
            onUploadPresentationMedia={handleUploadPresentationMedia}
            onUpdatePresentationMedia={handleUpdatePresentationMedia}
            onDeletePresentationMedia={handleDeletePresentationMedia}
            onProjectMedia={handleProjectMedia}
            onAddMediaToService={handleAddMediaToService}
            onUpdateLiveVideoControl={handleUpdateLiveVideoControl}
            onUpdatePixConfig={handleUpdatePixConfig}
            onProjectPix={() => handleProjectPix()}
            onAddPixToService={handleAddPixToService}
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
        carouselActive={carouselActive}
        onStopCarousel={() => setCarouselActive(false)}
        onPrevSlide={() => handleStepSlide(-1)}
        onNextSlide={() => handleStepSlide(1)}
        onToggleMediaPlay={() => {
          if (liveState.content.kind === 'media') {
            handleUpdateLiveVideoControl({ playing: !liveState.content.playing });
          }
        }}
        onToggleMediaMute={() => {
          if (liveState.content.kind === 'media') {
            handleUpdateLiveVideoControl({ muted: !liveState.content.muted });
          }
        }}
        onToggleBlackout={() => commitLiveState((prev) => ({ ...prev, blackout: !prev.blackout }))}
        onToggleClearText={() =>
          commitLiveState((prev) => ({ ...prev, clearText: !prev.clearText }))
        }
        onToggleLogoMode={() => {
          setCarouselActive(false);
          commitLiveState((prev) => ({
            ...prev,
            logoMode: !prev.logoMode,
            blackout: false,
            clearText: false,
            countdown: { ...prev.countdown, active: false },
          }));
        }}
        onToggleLowerThird={() =>
          commitLiveState((prev) => ({
            ...prev,
            lowerThird: { ...prev.lowerThird, active: !prev.lowerThird.active },
          }))
        }
        onToggleCountdown={() => {
          setCarouselActive(false);
          commitLiveState((prev) => ({
            ...prev,
            blackout: false,
            clearText: false,
            logoMode: false,
            countdown: { ...prev.countdown, active: !prev.countdown.active },
          }));
        }}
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

      {/* Discreet Offline Indicator (only appears when internet drops) */}
      <OfflineIndicator />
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
