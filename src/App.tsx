import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { lazyWithRetry } from './lib/lazyWithRetry';
import {
  BookMarked,
  BookOpen,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  Instagram,
  Lightbulb,
  Megaphone,
  Minus,
  Music,
  Palette,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Wifi,
  X,
  Monitor,
  MonitorOff,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  Sun,
} from 'lucide-react';
import type {
  DesktopModuleId,
  DesktopOpenModulesStatus,
  DesktopUpdateState,
} from './types/desktop';
import { BibleWorkspace } from './components/operator/BibleWorkspace';
import { DesktopOutputsControl } from './components/operator/DesktopOutputsControl';
const DmxWorkspace = lazyWithRetry(() =>
  import('./components/operator/DmxWorkspace').then((m) => ({ default: m.DmxWorkspace }))
);
import { EmetPcApp } from './components/emet/EmetPcApp';
import { EmetPulpitReturnScreen } from './components/emet/EmetPulpitReturnScreen';
import { EmetImportModal } from './components/operator/EmetImportModal';
import { EmetOutlineWorkspace } from './components/operator/EmetOutlineWorkspace';
import { EscalasWorkspace, MEDIA_TEAM_ROLES } from './components/operator/EscalasWorkspace';
const InstagramLiveWorkspace = lazyWithRetry(() =>
  import('./components/operator/InstagramLiveWorkspace').then((m) => ({
    default: m.InstagramLiveWorkspace,
  }))
);
import type { CameraFeedStatus } from './components/operator/LiveCameraModal';
import { LiveDirectorPanel } from './components/operator/LiveDirectorPanel';
import { MediaPixWorkspace } from './components/operator/MediaPixWorkspace';
import { NoticesWorkspace } from './components/operator/NoticesWorkspace';
import { OnlineLyricsModal } from './components/operator/OnlineLyricsModal';
import { OfflineIndicator, PWAInstallButton } from './components/operator/PWAInstallControl';
import { QuickCommandModal, type QuickCommandAction } from './components/operator/QuickCommandModal';
import { QuickLowerThirdModal } from './components/operator/QuickLowerThirdModal';
import { RemoteControlModal } from './components/operator/RemoteControlModal';
import { ServiceShareModal } from './components/operator/ServiceShareModal';
import { ChurchOnboardingModal } from './components/operator/ChurchOnboardingModal';
import {
  SettingsWorkspace,
  type IncomingBackupSseEvent,
  type SettingsSection,
} from './components/operator/SettingsWorkspace';
import { ShortcutsHelpModal } from './components/operator/ShortcutsHelpModal';
import { SongEditorModal } from './components/operator/SongEditorModal';
import { SongsWorkspace } from './components/operator/SongsWorkspace';
import { AiSongDmxModal } from './components/operator/AiSongDmxModal';
import { normalizeDmxSectionKey, resolveSongSectionSceneId } from './lib/dmxSongCue';
import { NotificationDetailModal } from './components/operator/NotificationDetailModal';
import { NotificationsAdminModal } from './components/operator/NotificationsAdminModal';
import { StableUpdateBanner } from './components/operator/StableUpdateBanner';
import { StageQrModal } from './components/operator/StageQrModal';
import { TopNotificationTicker } from './components/operator/TopNotificationTicker';
import { WhatsNewModal } from './components/operator/WhatsNewModal';
import {
  loadCachedNotifications,
  loadReadNotificationIds,
  saveReadNotificationIds,
  subscribeActiveNotifications,
  type CloudNotification,
} from './lib/cloudNotifications';
import {
  APP_VERSION,
  markOnboardingCompleted,
  markVersionSeen,
  shouldShowOnboardingOnLaunch,
  shouldShowWhatsNewOnLaunch,
} from './lib/releaseInfo';
const StudioWorkspace = lazyWithRetry(() =>
  import('./components/studio/StudioWorkspace').then((m) => ({ default: m.StudioWorkspace }))
);
import { ThemesWorkspace } from './components/operator/ThemesWorkspace';
import { loadBrandKit, saveBrandKit } from './lib/studioBrandKit';
import {
  loadStudioCatalog,
  publishArtRecord,
  saveStudioCatalog,
  unpublishArtRecord,
} from './lib/studioStore';
import type {
  StudioArt,
  StudioBrandKit,
  StudioCatalogState,
  StudioLiveLoopState,
  StudioPlaylist,
} from './types/studio';
import { ProjectionCanvas } from './components/projector/ProjectionCanvas';
import { ProjectorScreen } from './components/projector/ProjectorScreen';
import { MobileRemoteScreen } from './components/remote/MobileRemoteScreen';
import { StageReturnScreen } from './components/stage/StageReturnScreen';
import {
  DmxModuleWindow,
  EmetPcModuleWindow,
  InstagramLiveModuleWindow,
  StudioModuleWindow,
} from './components/windows/StandaloneModuleWindows';
const StandaloneMobileStudioWindow = lazyWithRetry(() =>
  import('./components/windows/StandaloneMobileStudioWindow').then((m) => ({
    default: m.StandaloneMobileStudioWindow,
  }))
);
import { postModuleSync, subscribeModuleSync } from './lib/moduleWindowSync';
import { getBibleBookById, parseBibleReference } from './data/bibleBooks';
import { normalizeBibleTranslation } from './data/bibleTranslations';
import { fetchBibleChapter } from './data/offlineBible';
import { getStudioAssetById, studioAssetToPresentationItem } from './data/studioAssetPack';
import { DEFAULT_DMX_FLASH_BUTTONS } from './data/defaultDmx';
import { DEFAULT_BIBLE_THEME_ID, resolveActiveProjectionCustomMediaId } from './data/themes';
import { useAutoListen } from './hooks/useAutoListen';
import { useCustomMediaUrl } from './hooks/useCustomMediaUrl';
import { useFavorites } from './hooks/useFavorites';
import { useInstagramLiveEngine } from './hooks/useInstagramLiveEngine';
import { useViradaShowController } from './hooks/useViradaShowController';
import {
  applyThemeToDocument,
  getDefaultUiPreferences,
  useUiPreferences,
} from './hooks/useUiPreferences';
import {
  loadEmetChapter,
  mapEmetToLuminaTranslation,
  type EmetTranslationId,
} from './lib/emetDataLoader';
import { startCameraBroadcaster } from './lib/liveCameraRtc';
import type {
  LiveWorkspaceBackupSnapshot,
  RestoredBackupResult,
} from './lib/backupArchive';
import {
  BASIC_MODE_STORAGE_KEY,
  BASIC_MODE_SYNC_EVENT,
  loadBasicModeConfig,
  resolveOperatorFeatures,
  sanitizeBasicModeConfig,
  saveBasicModeConfig,
  type BasicModeConfig,
} from './lib/basicModeConfig';
import { splitBibleTextIntoParts } from './lib/biblePagination';
import {
  loadOptionalModulesPrefs,
  resolveInitialModulesEnabled,
  saveOptionalModulesPrefs,
  type ModuleStartupMode,
  type OptionalModuleId,
  type OptionalModulesEnabled,
  type OptionalModulesPrefs,
} from './lib/modulePrefs';
import { dmxUsbEngine, type DmxDriverRuntimeState } from './lib/dmxUsbDriver';
import { resolveDmxScopeZones } from './lib/dmxScopes';
import {
  createInitialMidiRuntimeState,
  midiEngine,
  type MidiEngineRuntimeState,
} from './lib/midiEngine';
import { extractBibleReferencesFromText, formatBibleRefLabel } from './lib/emetPdfParser';
import {
  SYNC_CHANNEL_NAME,
  broadcastLiveState,
  broadcastStagePayload,
  loadDmxConfig,
  loadEmetOutlines,
  loadInstagramConfig,
  loadLiveState,
  loadNotices,
  loadPixConfig,
  loadRecentHistory,
  loadServices,
  loadSongs,
  parseChurchBackupJson,
  saveDmxConfig,
  saveEmetOutlines,
  saveInstagramConfig,
  saveNotices,
  savePixConfig,
  saveRecentHistory,
  saveServices,
  saveSongs,
  type SyncMessage,
} from './lib/liveSync';
import {
  DEFAULT_AUTO_CYCLE,
  DEFAULT_CHASE_TRANSITION_SECONDS,
  clampBrightnessRange,
  clampCycleSeconds,
  clampHoldSeconds,
  clampTransitionSeconds,
  normalizeAutoCycle,
  normalizeChaseDirection,
  secondsToBpm,
} from './lib/dmxTiming';
import {
  addSermonDeck,
  deleteChurchLogoFile,
  deleteCustomMediaFile,
  deletePresentationMediaFile,
  deleteSermonDeck,
  loadCustomMediaMeta,
  loadMediaBlob,
  loadPresentationMediaMeta,
  loadSermonDecks,
  reorderSermonDeckSlides,
  saveChurchLogoFile,
  saveCustomMediaMeta,
  savePresentationMediaFile,
  savePresentationMediaMeta,
  saveSermonDecks,
  updatePresentationMediaMeta,
  updateSermonDeckMeta,
} from './lib/mediaStorage';
import { generateMediaThumbnailDataUrl } from './lib/mediaThumbnails';
import {
  hasChordsInRawText,
  parseRawLyricsToSlides,
  regroupSongSlides,
  sanitizeProjectionSlideText,
  serializeSlidesToCanonicalLyrics,
  stripTablaturesFromRawLyrics,
  transposeMusicalKey,
  transposeSongChords,
  type SongSlideDensity,
} from './lib/typographyEngine';
import { buildSongLyricsSearchIndex } from './lib/songSearch';
import type {
  AutoListenState,
  BibleTranslation,
  BibleVerse,
  CustomMediaBg,
  DmxChase,
  DmxDriverMode,
  DmxLightingConfig,
  DmxRgbwValues,
  DmxScene,
  EmetAuthorizedDevice,
  EmetBibleRef,
  EmetOutline,
  EmetOutlineBlock,
  EmetOutlineBlockKind,
  EmetPairRequest,
  InstagramConfig,
  LiveOutputState,
  MediaFitMode,
  NoticeCategory,
  NoticeItem,
  PixOfferConfig,
  PreacherTimerState,
  PresentationMediaItem,
  ProjectionSettings,
  RecentHistoryItem,
  RemoteCommand,
  RemoteInstagramLiveSummary,
  RemoteSnapshot,
  RemoteWorkspaceSlice,
  SermonDeck,
  ServiceItem,
  SlideAlignment,
  Song,
  StageAlertTarget,
  StageBroadcastPayload,
  StageDisplaySettings,
  ThemePreset,
  TypographyStyle,
  WorshipService,
  TeamMember,
  ScheduleRoster,
} from './types/worship';
import type { DesktopDisplay, DesktopOutputStatus } from './types/desktop';

type OperatorTab =
  | 'songs'
  | 'bible'
  | 'emet'
  | 'studio'
  | 'notices'
  | 'media'
  | 'instagram-live'
  | 'themes'
  | 'escalas'
  | 'dmx'
  | 'settings';
type OperatorMode = 'basic' | 'advanced';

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
  sermonDecks: SermonDeck[],
  emetOutlines: EmetOutline[],
  servicesList: WorshipService[],
  activeServiceId: string,
  mediaList: PresentationMediaItem[],
  noticesList: NoticeItem[],
  pixCfg: PixOfferConfig,
  instagramCfg: InstagramConfig,
  carouselActive: boolean,
  canPrev: boolean,
  canNext: boolean,
  dmxCfg?: DmxLightingConfig | null,
  escalasData?: { members: TeamMember[]; rosters: ScheduleRoster[] } | null,
  thumbReadyIds?: Set<string>,
  igLiveSummary?: RemoteInstagramLiveSummary | null,
  dmxActiveFlashId?: string | null,
  autoListenState?: AutoListenState
): RemoteSnapshot {
  const activeService =
    servicesList.find((s) => s.id === activeServiceId) ?? servicesList[0] ?? null;

  const currentContent = state.content;
  const activeIds: RemoteSnapshot['activeIds'] =
    currentContent.kind === 'song'
      ? { songId: currentContent.songId }
      : currentContent.kind === 'outline'
        ? { outlineId: currentContent.outlineId }
        : currentContent.kind === 'sermon'
          ? { deckId: currentContent.deckId }
          : currentContent.kind === 'media'
            ? { mediaId: currentContent.mediaId }
            : currentContent.kind === 'notice'
              ? { noticeId: currentContent.noticeId }
              : currentContent.kind === 'bible' && currentContent.emetContext
                ? { outlineId: currentContent.emetContext.outlineId }
                : undefined;

  const sharedBase = {
    updatedAt: Date.now(),
    contentKind: currentContent.kind,
    blackout: state.blackout,
    clearText: state.clearText,
    logoMode: state.logoMode,
    ...(igLiveSummary ? { instagramLive: igLiveSummary } : {}),
    canPrev,
    canNext,
    carouselActive,
    activeIds,
    mediaControl:
      currentContent.kind === 'media' && currentContent.mediaKind === 'video'
        ? {
            playing: currentContent.playing,
            muted: currentContent.muted,
            loop: currentContent.loop,
          }
        : null,
    lowerThird: {
      active: state.lowerThird.active,
      title: state.lowerThird.title,
      body: state.lowerThird.body,
    },
    countdown: {
      active: state.countdown.active,
      running: state.countdown.running,
      headline: state.countdown.headline,
      durationSeconds: state.countdown.durationSeconds,
      remainingSeconds: state.countdown.remainingSeconds,
      targetTimestamp: state.countdown.targetTimestamp,
    },
    preacherTimer: {
      active: state.preacherTimer.active,
      running: state.preacherTimer.running,
      durationSeconds: state.preacherTimer.durationSeconds,
      remainingSeconds: state.preacherTimer.remainingSeconds,
      targetTimestamp: state.preacherTimer.targetTimestamp,
    },
    stageAlert: state.stageAlert?.active ? state.stageAlert.message : null,
    bible: {
      translation:
        currentContent.kind === 'bible'
          ? currentContent.translation
          : bibleChapter?.translation ?? 'NVI',
      bookId:
        currentContent.kind === 'bible' ? currentContent.bookId : bibleChapter?.bookId ?? 43,
      bookName:
        currentContent.kind === 'bible'
          ? currentContent.bookName
          : bibleChapter?.bookName ?? 'João',
      chapter:
        currentContent.kind === 'bible' ? currentContent.chapter : bibleChapter?.chapter ?? 3,
      startVerse: currentContent.kind === 'bible' ? currentContent.startVerse : undefined,
      autoSplit: state.settings.autoSplitLongVerses,
    },
    activeServiceId: activeService?.id ?? '',
    services: servicesList.map((s) => ({
      id: s.id,
      name: s.name,
      date: s.date,
      itemCount: s.items.length,
    })),
    activeServiceItems: activeService?.items ?? [],
    songs: songsList.map((s) => ({
      id: s.id,
      title: s.title,
      artist: s.artist,
      slideCount: s.slides.length,
      lyricsText: buildSongLyricsSearchIndex(s),
    })),
    outlines: emetOutlines.map((o) => ({
      id: o.id,
      title: o.title,
      preacher: o.preacher,
      blockCount: o.blocks.length,
      translation: o.translation,
    })),
    sermonDecks: sermonDecks.map((d) => {
      const coverMediaId = d.slides[0]?.mediaId ?? null;
      return {
        id: d.id,
        name: d.name,
        slideCount: d.slides.length,
        coverMediaId,
        hasThumb: Boolean(coverMediaId && thumbReadyIds?.has(coverMediaId)),
      };
    }),
    mediaItems: mediaList.map((m) => ({
      id: m.id,
      name: m.name,
      kind: m.kind,
      fit: m.fit,
      hasThumb: Boolean(thumbReadyIds?.has(m.id)),
    })),
    notices: noticesList.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      category: n.category,
    })),
    pix: {
      configured: Boolean(pixCfg.pixKey.trim()),
      headline: pixCfg.headline || 'Dízimos e Ofertas',
    },
    instagram: {
      configured: Boolean(instagramCfg.handle.trim()),
      handle: instagramCfg.handle.trim(),
      headline: instagramCfg.headline || 'Siga a nossa Igreja',
    },
    ...(autoListenState ? { autoListen: autoListenState } : {}),
    settings: {
      themeId: state.settings.themeId,
      bibleThemeId: state.settings.bibleThemeId ?? DEFAULT_BIBLE_THEME_ID,
      fontScale: state.settings.fontScale,
      verticalPosition: state.settings.verticalPosition,
      typographyStyle: state.settings.typographyStyle,
      scrimOpacity: state.settings.scrimOpacity,
      logoWatermark: state.settings.logoWatermark,
      customMediaId: state.settings.customMediaId ?? null,
      bibleCustomMediaId: state.settings.bibleCustomMediaId ?? null,
    },
    ...(dmxCfg
      ? {
          dmx: {
            blackout: dmxCfg.blackout,
            masterDimmer: dmxCfg.masterDimmer,
            fadeSeconds: dmxCfg.fadeSeconds,
            chaseTransitionSeconds:
              dmxCfg.chaseTransitionSeconds ?? DEFAULT_CHASE_TRANSITION_SECONDS,
            chasePaused: Boolean(dmxCfg.chasePaused),
            autoCycle: normalizeAutoCycle(dmxCfg.autoCycle ?? DEFAULT_AUTO_CYCLE),
            activeSceneId: dmxCfg.activeSceneId,
            activeChaseId: dmxCfg.activeChaseId,
            syncWithBlackout: dmxCfg.syncWithBlackout,
            logoSceneId: dmxCfg.logoSceneId,
            bibleSceneId: dmxCfg.bibleSceneId ?? null,
            sermonSceneId: dmxCfg.sermonSceneId ?? null,
            noticeSceneId: dmxCfg.noticeSceneId ?? null,
            zones: dmxCfg.zones,
            liveValues: dmxCfg.liveValues,
            scenes: dmxCfg.scenes.map((sc) => ({
              id: sc.id,
              name: sc.name,
              description: sc.description,
              accentHex: sc.accentHex,
              fadeSeconds: sc.fadeSeconds,
              masterDimmer: sc.masterDimmer,
              builtin: sc.builtin,
            })),
            chases: dmxCfg.chases,
            customColorPads: dmxCfg.customColorPads,
            flashButtons:
              dmxCfg.flashButtons && dmxCfg.flashButtons.length > 0
                ? dmxCfg.flashButtons
                : DEFAULT_DMX_FLASH_BUTTONS,
            activeFlashId: dmxActiveFlashId ?? null,
            rgbCalibration: dmxCfg.rgbCalibration,
            groupCalibrations: dmxCfg.groupCalibrations,
          },
        }
      : {}),
    ...(escalasData
      ? {
          escalas: {
            members: escalasData.members,
            rosters: escalasData.rosters,
          },
        }
      : {}),
  };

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
      ...sharedBase,
      modeLabel: 'Louvor Ao Vivo',
      title: state.content.songTitle,
      subtitle: `${state.content.artist} · Slide ${state.content.slideIndex + 1}/${state.content.totalSlides}`,
      activeIndex: state.content.slideIndex,
      currentText: state.content.slide.text,
      nextText: state.content.nextSlide?.text ?? '',
      cues,
    };
  }

  if (state.content.kind === 'outline') {
    const { outlineId, outlineTitle, blockIndex, totalBlocks, label, headline, nextPreview } =
      state.content;
    const outline = emetOutlines.find((o) => o.id === outlineId);
    const cues = outline
      ? outline.blocks.map((b, idx) => ({
          index: idx,
          label: String(idx + 1).padStart(2, '0'),
          text: b.headline,
          section: b.label,
        }))
      : [];
    return {
      ...sharedBase,
      modeLabel: 'Esboço Emet',
      title: outlineTitle,
      subtitle: `${label} · ${blockIndex + 1}/${totalBlocks}`,
      activeIndex: blockIndex,
      currentText: headline,
      nextText: nextPreview ?? '',
      cues,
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
      partIndex,
      totalParts,
      nextPreview,
      emetContext,
    } = state.content;
    const refRange = startVerse === endVerse ? `${startVerse}` : `${startVerse}-${endVerse}`;
    const baseSub = secondaryTranslation ? `${translation} / ${secondaryTranslation}` : translation;
    const partSuffix =
      totalParts && totalParts > 1 ? ` · Parte ${(partIndex ?? 0) + 1}/${totalParts}` : '';

    if (emetContext) {
      const outline = emetOutlines.find((o) => o.id === emetContext.outlineId);
      const cues = outline
        ? outline.blocks.map((b, idx) => ({
            index: idx,
            label: String(idx + 1).padStart(2, '0'),
            text: b.headline,
            section: b.label,
          }))
        : [];
      return {
        ...sharedBase,
        modeLabel: 'Esboço Emet · Bíblia',
        title: `${bookName} ${chapter}:${refRange}`,
        subtitle: `${emetContext.outlineTitle} · ${emetContext.blockIndex + 1}/${emetContext.totalBlocks} · ${baseSub}${partSuffix}`,
        activeIndex: emetContext.blockIndex,
        currentText: text,
        nextText: nextPreview ?? '',
        cues,
      };
    }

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
      ...sharedBase,
      modeLabel: 'Bíblia Sagrada',
      title: `${bookName} ${chapter}:${refRange}`,
      subtitle: `${baseSub}${partSuffix}`,
      activeIndex,
      currentText: text,
      nextText: nextPreview ?? '',
      cues,
    };
  }

  if (state.content.kind === 'sermon') {
    const { deckId, deckName, slideIndex, totalSlides } = state.content;
    const deck = sermonDecks.find((d) => d.id === deckId);
    const cues = deck
      ? deck.slides.map((sl, idx) => ({
          index: idx,
          label: String(idx + 1).padStart(2, '0'),
          text: sl.label || `Slide ${idx + 1}`,
        }))
      : Array.from({ length: totalSlides }, (_, idx) => ({
          index: idx,
          label: String(idx + 1).padStart(2, '0'),
          text: `Slide ${idx + 1}`,
        }));
    return {
      ...sharedBase,
      modeLabel: 'Slides de Pregação',
      title: deckName,
      subtitle: `Slide ${slideIndex + 1}/${totalSlides}`,
      activeIndex: slideIndex,
      currentText: `Slide ${slideIndex + 1} de ${totalSlides}`,
      nextText: slideIndex + 1 < totalSlides ? `Slide ${slideIndex + 2} de ${totalSlides}` : '',
      cues,
    };
  }

  if (state.content.kind === 'notice') {
    return {
      ...sharedBase,
      modeLabel: 'Aviso em Tela',
      title: state.content.title,
      subtitle: 'Aviso em tela cheia',
      activeIndex: 0,
      currentText: state.content.body,
      nextText: '',
      cues: [],
    };
  }

  if (state.content.kind === 'media') {
    return {
      ...sharedBase,
      modeLabel: state.content.mediaKind === 'video' ? 'Vídeo no Telão' : 'Imagem no Telão',
      title: state.content.name,
      subtitle:
        state.content.mediaKind === 'video'
          ? state.content.playing
            ? 'Reproduzindo'
            : 'Pausado'
          : 'Tela cheia',
      activeIndex: 0,
      currentText: state.content.name,
      nextText: '',
      cues: [],
    };
  }

  if (state.content.kind === 'pix') {
    return {
      ...sharedBase,
      modeLabel: 'Dízimos e Ofertas',
      title: state.content.config.headline,
      subtitle: 'QR Code PIX',
      activeIndex: 0,
      currentText: state.content.config.pixKey,
      nextText: '',
      cues: [],
    };
  }

  if (state.content.kind === 'instagram') {
    return {
      ...sharedBase,
      modeLabel: 'Instagram Oficial',
      title: state.content.config.headline,
      subtitle: 'QR Code Instagram',
      activeIndex: 0,
      currentText: state.content.config.handle,
      nextText: '',
      cues: [],
    };
  }

  return {
    ...sharedBase,
    modeLabel: 'Em Espera',
    title: state.settings.churchName,
    subtitle: state.settings.churchSubtitle,
    activeIndex: -1,
    currentText: '',
    nextText: '',
    cues: [],
  };
}

function OperatorStudio() {
  const [activeApp, setActiveApp] = useState<'lumina' | 'emet-pc' | 'studio'>('lumina');
  const [frozenLiveState, setFrozenLiveState] = useState<LiveOutputState | null>(null);
  const frozenLiveStateRef = useRef<LiveOutputState | null>(null);
  frozenLiveStateRef.current = frozenLiveState;
  const [operatorMode, setOperatorMode] = useState<OperatorMode>(() => {
    try {
      const saved = window.localStorage.getItem('lumina_operator_mode_v1');
      return saved === 'basic' || saved === 'advanced' ? saved : 'advanced';
    } catch {
      return 'advanced';
    }
  });
  const [activeTab, setActiveTab] = useState<OperatorTab>('songs');
  const isBasicMode = operatorMode === 'basic';
  const [basicModeConfig, setBasicModeConfig] = useState<BasicModeConfig>(() =>
    loadBasicModeConfig()
  );
  const [modulesPrefs, setModulesPrefs] = useState<OptionalModulesPrefs>(() =>
    loadOptionalModulesPrefs()
  );
  const [modulesEnabled, setModulesEnabled] = useState<OptionalModulesEnabled>(() =>
    resolveInitialModulesEnabled(loadOptionalModulesPrefs())
  );
  const dmxEnabled = modulesEnabled.dmx;
  const igLiveEnabled = modulesEnabled.instagramLive;
  const studioEnabled = modulesEnabled.studio;

  const handleToggleModuleEnabled = useCallback((id: OptionalModuleId, nextEnabled: boolean) => {
    setModulesEnabled((prev) => ({ ...prev, [id]: nextEnabled }));
    setModulesPrefs((prev) => {
      const updated: OptionalModulesPrefs = {
        ...prev,
        [id]: { ...prev[id], lastEnabled: nextEnabled },
      };
      saveOptionalModulesPrefs(updated);
      return updated;
    });
  }, []);

  const handleChangeModuleStartupMode = useCallback(
    (id: OptionalModuleId, startupMode: ModuleStartupMode) => {
      setModulesPrefs((prev) => {
        const updated: OptionalModulesPrefs = {
          ...prev,
          [id]: { ...prev[id], startupMode },
        };
        saveOptionalModulesPrefs(updated);
        return updated;
      });
    },
    []
  );

  const features = useMemo(() => {
    const base = resolveOperatorFeatures(isBasicMode, basicModeConfig);
    if (dmxEnabled && igLiveEnabled && studioEnabled) return base;
    return {
      ...base,
      tabs: {
        ...base.tabs,
        dmx: dmxEnabled ? base.tabs.dmx : false,
        instagramLive: igLiveEnabled ? base.tabs.instagramLive : false,
        studio: studioEnabled ? base.tabs.studio : false,
      },
      chrome: {
        ...base.chrome,
        camera: igLiveEnabled ? base.chrome.camera : false,
      },
      director: {
        ...base.director,
        dmxControls: dmxEnabled ? base.director.dmxControls : false,
        dmxAutomation: dmxEnabled ? base.director.dmxAutomation : false,
      },
    };
  }, [isBasicMode, basicModeConfig, dmxEnabled, igLiveEnabled, studioEnabled]);

  const handleUpdateBasicModeConfig = useCallback((next: BasicModeConfig) => {
    const clean = sanitizeBasicModeConfig(next);
    setBasicModeConfig(clean);
    saveBasicModeConfig(clean);
  }, []);

  useEffect(() => {
    const onSync = (ev: Event) => {
      const detail = (ev as CustomEvent<BasicModeConfig>).detail;
      if (detail) {
        setBasicModeConfig(sanitizeBasicModeConfig(detail));
      } else {
        setBasicModeConfig(loadBasicModeConfig());
      }
    };
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === BASIC_MODE_STORAGE_KEY) {
        setBasicModeConfig(loadBasicModeConfig());
      }
    };
    window.addEventListener(BASIC_MODE_SYNC_EVENT, onSync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(BASIC_MODE_SYNC_EVENT, onSync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const { prefs: uiPrefs, updatePrefs: updateUiPrefs, resetLayout: resetUiLayout } =
    useUiPreferences({ applyZoom: true });
  const sidebarCollapsed = uiPrefs.leftCollapsed;
  const toggleSidebarCollapsed = () => {
    updateUiPrefs({ leftCollapsed: !uiPrefs.leftCollapsed });
  };
  const [draggingEdge, setDraggingEdge] = useState<'left' | 'right' | null>(null);
  const resizeCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      resizeCleanupRef.current?.();
      resizeCleanupRef.current = null;
    };
  }, []);

  const startResizeColumn = useCallback(
    (side: 'left' | 'right', e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      resizeCleanupRef.current?.();
      const startX = e.clientX;
      const startWidth = side === 'left' ? uiPrefs.leftSidebarWidth : uiPrefs.rightPanelWidth;
      setDraggingEdge(side);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';

      const onMove = (ev: PointerEvent) => {
        const delta = ev.clientX - startX;
        if (side === 'left') {
          updateUiPrefs({ leftSidebarWidth: startWidth + delta, leftCollapsed: false });
        } else {
          updateUiPrefs({ rightPanelWidth: startWidth - delta, rightCollapsed: false });
        }
      };

      const cleanup = () => {
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        if (resizeCleanupRef.current === cleanup) {
          resizeCleanupRef.current = null;
        }
      };

      const onUp = () => {
        setDraggingEdge(null);
        cleanup();
      };

      resizeCleanupRef.current = cleanup;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [uiPrefs.leftSidebarWidth, uiPrefs.rightPanelWidth, updateUiPrefs]
  );

  const [desktopDisplays, setDesktopDisplays] = useState<DesktopDisplay[]>([]);
  const [desktopOutputs, setDesktopOutputs] = useState<DesktopOutputStatus>({
    projectorOpen: false,
    stageOpen: false,
    projectorDisplayId: null,
    stageDisplayId: null,
  });

  useEffect(() => {
    const desktop = typeof window !== 'undefined' ? window.luminaDesktop : undefined;
    if (!desktop?.isDesktop) return;
    void desktop.getDisplays().then(setDesktopDisplays);
    void desktop.getOutputs().then(setDesktopOutputs);
    const unsubD = desktop.onDisplaysChanged(setDesktopDisplays);
    const unsubO = desktop.onOutputsChanged(setDesktopOutputs);
    return () => {
      unsubD();
      unsubO();
    };
  }, []);

  const isDesktopApp = Boolean(
    typeof window !== 'undefined' && window.luminaDesktop?.isDesktop
  );
  const preferredExternalDisplay = useMemo(
    () => desktopDisplays.find((d) => !d.isPrimary) ?? desktopDisplays[0] ?? null,
    [desktopDisplays]
  );

  const handleToggleQuickProjector = useCallback(() => {
    const desktop = typeof window !== 'undefined' ? window.luminaDesktop : undefined;
    if (desktop?.isDesktop) {
      void (desktopOutputs.projectorOpen
        ? desktop.closeOutput('projector')
        : desktop.openOutput('projector', preferredExternalDisplay?.id)
      ).then(setDesktopOutputs);
      return;
    }
    setInlineFullscreen((prev) => !prev);
  }, [desktopOutputs.projectorOpen, preferredExternalDisplay]);

  const [isFullscreen, setIsFullscreen] = useState<boolean>(Boolean(document.fullscreenElement));
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  const handleSetOperatorMode = (nextMode: OperatorMode) => {
    setOperatorMode(nextMode);
    try {
      window.localStorage.setItem('lumina_operator_mode_v1', nextMode);
    } catch {
      // ignore storage errors
    }
    if (nextMode === 'basic' && activeTab !== 'settings') {
      const key = activeTab === 'instagram-live' ? 'instagramLive' : activeTab;
      if (!basicModeConfig.tabs[key]) {
        const order: Exclude<OperatorTab, 'settings'>[] = [
          'songs',
          'bible',
          'emet',
          'studio',
          'notices',
          'media',
          'instagram-live',
          'themes',
          'escalas',
          'dmx',
        ];
        const fallback = order.find((tab) => {
          const key = tab === 'instagram-live' ? 'instagramLive' : tab;
          return basicModeConfig.tabs[key];
        }) ?? 'settings';
        setActiveTab(fallback);
      }
    }
  };

  useEffect(() => {
    if (
      (activeTab === 'dmx' && !dmxEnabled) ||
      (activeTab === 'instagram-live' && !igLiveEnabled) ||
      (activeTab === 'studio' && !studioEnabled)
    ) {
      setActiveTab('songs');
      return;
    }
    if (!isBasicMode || activeTab === 'settings') return;
    const key = activeTab === 'instagram-live' ? 'instagramLive' : activeTab;
    if (!features.tabs[key]) {
      const order: Exclude<OperatorTab, 'settings'>[] = [
        'songs',
        'bible',
        'emet',
        'studio',
        'notices',
        'media',
        'instagram-live',
        'themes',
        'escalas',
        'dmx',
      ];
      const fallback = order.find((tab) => {
        const k = tab === 'instagram-live' ? 'instagramLive' : tab;
        return features.tabs[k];
      }) ?? 'settings';
      setActiveTab(fallback);
    }
  }, [isBasicMode, activeTab, features.tabs, dmxEnabled, igLiveEnabled, studioEnabled]);
  const [songs, setSongs] = useState<Song[]>(() => loadSongs());
  const [notices, setNotices] = useState<NoticeItem[]>(() => loadNotices());
  const [services, setServices] = useState<WorshipService[]>(() => loadServices(loadSongs()));
  const [activeServiceId, setActiveServiceId] = useState<string>(
    () => loadServices(loadSongs())[0]?.id ?? ''
  );
  const [selectedSongId, setSelectedSongId] = useState<string>(() => loadSongs()[0]?.id ?? '');
  const [liveState, setLiveState] = useState<LiveOutputState>(() => ({
    ...loadLiveState(loadSongs()),
    liveCamera: undefined,
  }));
  const [customMedia, setCustomMedia] = useState<CustomMediaBg[]>(() => loadCustomMediaMeta());
  const [presentationMedia, setPresentationMedia] = useState<PresentationMediaItem[]>(() =>
    loadPresentationMediaMeta()
  );
  const [sermonDecks, setSermonDecks] = useState<SermonDeck[]>(() => loadSermonDecks());
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(
    () => loadSermonDecks()[0]?.id ?? null
  );
  const [emetOutlines, setEmetOutlines] = useState<EmetOutline[]>(() => loadEmetOutlines());
  const [selectedOutlineId, setSelectedOutlineId] = useState<string | null>(
    () => loadEmetOutlines()[0]?.id ?? null
  );
  const [pendingEmetDraft, setPendingEmetDraft] = useState<EmetOutline | null>(null);
  const [recentHistory, setRecentHistory] = useState<RecentHistoryItem[]>(() =>
    loadRecentHistory()
  );
  const [pixConfig, setPixConfig] = useState<PixOfferConfig>(() => loadPixConfig());
  const [instagramConfig, setInstagramConfig] = useState<InstagramConfig>(() =>
    loadInstagramConfig()
  );
  const [operatorRemotePin, setOperatorRemotePin] = useState<string>('');
  const operatorRemotePinRef = useRef<string>('');
  const syncedThumbIdsRef = useRef<Set<string>>(new Set());
  const [thumbReadyIds, setThumbReadyIds] = useState<Set<string>>(() => new Set());
  const [operatorToast, setOperatorToast] = useState<{
    kind: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);
  const operatorToastTimerRef = useRef<number | null>(null);

  const showOperatorToast = useCallback(
    (kind: 'info' | 'success' | 'error', text: string) => {
      setOperatorToast({ kind, text });
      if (operatorToastTimerRef.current) {
        window.clearTimeout(operatorToastTimerRef.current);
      }
      operatorToastTimerRef.current = window.setTimeout(() => {
        setOperatorToast(null);
      }, 4500);
    },
    []
  );

  // Unified single-source media list combining presentationMedia + any legacy customMedia uploads
  const unifiedMediaItems = useMemo<PresentationMediaItem[]>(() => {
    const seen = new Set(presentationMedia.map((m) => m.id));
    const extras: PresentationMediaItem[] = [];
    for (const bg of customMedia) {
      if (!seen.has(bg.id)) {
        seen.add(bg.id);
        extras.push({
          id: bg.id,
          name: bg.name,
          kind: bg.kind,
          mimeType: bg.mimeType,
          fit: 'cover',
          includeInCarousel: false,
          createdAt: bg.createdAt,
        });
      }
    }
    return [...presentationMedia, ...extras];
  }, [presentationMedia, customMedia]);

  const { favorites } = useFavorites();
  const [lastBackupEvent, setLastBackupEvent] = useState<IncomingBackupSseEvent | null>(null);
  const backupEventSeqRef = useRef(0);

  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(() => {
    try {
      const saved = localStorage.getItem('lumina_team_members');
      if (!saved) return [];
      const parsed = JSON.parse(saved) as TeamMember[];
      const validSet = new Set<string>(MEDIA_TEAM_ROLES);
      return parsed
        .map((m) => ({
          ...m,
          roles: (m.roles || [])
            .map((r) => ((r as string) === 'Câmera' ? 'Câmera 1' : r))
            .filter((r): r is TeamMember['roles'][number] => validSet.has(r)),
        }))
        .filter((m) => m.roles.length > 0);
    } catch {
      return [];
    }
  });

  const [scheduleRosters, setScheduleRosters] = useState<ScheduleRoster[]>(() => {
    try {
      const saved = localStorage.getItem('lumina_schedule_rosters');
      if (saved) {
        const parsed = JSON.parse(saved) as ScheduleRoster[];
        const validSet = new Set<string>(MEDIA_TEAM_ROLES);
        return parsed.map((roster) => ({
          ...roster,
          days: (roster.days || []).map((day) => {
            const cleanAssignments: Record<string, string[]> = {};
            for (const [role, ids] of Object.entries(day.assignments || {})) {
              const mappedRole = role === 'Câmera' ? 'Câmera 1' : role;
              if (validSet.has(mappedRole) && Array.isArray(ids) && ids.length > 0) {
                cleanAssignments[mappedRole] = ids;
              }
            }
            return { ...day, assignments: cleanAssignments };
          }),
        }));
      }
      return [
        {
          id: 'roster-default',
          title: 'Escala da Equipe de Mídia',
          days: [
            {
              id: 'day-1',
              date: new Date().toISOString().slice(0, 10),
              serviceName: 'Culto de Domingo (Noite)',
              assignments: {},
            },
          ],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
      ];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('lumina_team_members', JSON.stringify(teamMembers));
    } catch {}
  }, [teamMembers]);

  useEffect(() => {
    try {
      localStorage.setItem('lumina_schedule_rosters', JSON.stringify(scheduleRosters));
    } catch {}
  }, [scheduleRosters]);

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
  const [remoteModalDefaultHttps, setRemoteModalDefaultHttps] = useState(false);
  const [cameraFeedStatus, setCameraFeedStatus] = useState<CameraFeedStatus>({
    active: false,
    source: 'remote',
    label: '',
    updatedAt: 0,
    frameSeq: 0,
    hasAudio: false,
  });
  const [localCameraStream, setLocalCameraStream] = useState<MediaStream | null>(null);
  const [localCameraActive, setLocalCameraActive] = useState(false);
  const [localCameraStarting, setLocalCameraStarting] = useState(false);
  const [localCameraError, setLocalCameraError] = useState<string | null>(null);
  const startLocalCameraRef = useRef<(deviceId?: string) => Promise<boolean>>(async () => false);
  const handleStartLocalCameraForLive = useCallback(
    (deviceId?: string) => startLocalCameraRef.current(deviceId),
    []
  );
  const [studioCatalog, setStudioCatalog] = useState<StudioCatalogState>(() =>
    loadStudioCatalog()
  );
  const [studioBrandKit, setStudioBrandKit] = useState<StudioBrandKit>(() => loadBrandKit());
  const [customThemes, setCustomThemes] = useState<ThemePreset[]>(() => {
    try {
      const raw = window.localStorage.getItem('lumina_custom_themes_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as ThemePreset[]) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem('lumina_custom_themes_v1', JSON.stringify(customThemes));
    } catch {
      // ignore storage errors
    }
  }, [customThemes]);
  const [studioInitialArtId, setStudioInitialArtId] = useState<string | null>(null);
  const [activeStudioArt916Id, setActiveStudioArt916Id] = useState<string | null>(null);
  const [activeStudioArt916AsOverlay, setActiveStudioArt916AsOverlay] = useState(false);
  const [activeStudioArt916StartedAt, setActiveStudioArt916StartedAt] = useState<number>(
    () => Date.now()
  );
  const [studioLoopState, setStudioLoopState] = useState<StudioLiveLoopState>({
    active: false,
    paused: false,
    playlistId: null,
    playlistName: '',
    format: '16:9',
    currentIndex: 0,
    totalItems: 0,
    slideStartedAt: 0,
    durationSec: 10,
  });

  useEffect(() => {
    saveStudioCatalog(studioCatalog);
  }, [studioCatalog]);

  const publishedStudioArts169 = useMemo(
    () =>
      studioCatalog.arts
        .filter((r) => r.published && r.published.format === '16:9')
        .map((r) => r.published as StudioArt),
    [studioCatalog.arts]
  );
  const publishedStudioArts916 = useMemo(
    () =>
      studioCatalog.arts
        .filter((r) => r.published && r.published.format === '9:16')
        .map((r) => r.published as StudioArt),
    [studioCatalog.arts]
  );
  const publishedStudioLoops169 = useMemo(
    () =>
      studioCatalog.playlists
        .filter((p) => p.published && p.published.format === '16:9')
        .map((p) => p.published as StudioPlaylist),
    [studioCatalog.playlists]
  );

  const activeStudioArt916 = useMemo(
    () => publishedStudioArts916.find((a) => a.id === activeStudioArt916Id) ?? null,
    [publishedStudioArts916, activeStudioArt916Id]
  );

  const [openDesktopModules, setOpenDesktopModules] = useState<DesktopOpenModulesStatus>({
    studio: false,
    'emet-pc': false,
    dmx: false,
    'instagram-live': false,
  });
  const [fallbackModuleWindows, setFallbackModuleWindows] = useState<
    Record<DesktopModuleId, 'closed' | 'open' | 'minimized'>
  >({
    studio: 'closed',
    'emet-pc': 'closed',
    dmx: 'closed',
    'instagram-live': 'closed',
  });
  const [focusedFallbackModule, setFocusedFallbackModule] = useState<DesktopModuleId | null>(null);

  useEffect(() => {
    const desktop = typeof window !== 'undefined' ? window.luminaDesktop : undefined;
    if (!desktop?.isDesktop) return;
    void desktop.getOpenModules?.().then((status) => {
      if (status) setOpenDesktopModules(status);
    });
    const unsub = desktop.onModulesChanged?.((status) => {
      if (status) setOpenDesktopModules(status);
    });
    return () => {
      unsub?.();
    };
  }, []);

  useEffect(() => {
    if (!studioEnabled) {
      setStudioLoopState((prev) =>
        prev.active ? { ...prev, active: false, paused: false, playlistId: null } : prev
      );
      setActiveStudioArt916Id(null);
      setActiveApp((curr) => (curr === 'studio' ? 'lumina' : curr));
      void window.luminaDesktop?.closeModule?.('studio');
      setFallbackModuleWindows((prev) =>
        prev.studio === 'closed' ? prev : { ...prev, studio: 'closed' }
      );
    }
  }, [studioEnabled]);

  useEffect(() => {
    if (!dmxEnabled) {
      void window.luminaDesktop?.closeModule?.('dmx');
      setFallbackModuleWindows((prev) =>
        prev.dmx === 'closed' ? prev : { ...prev, dmx: 'closed' }
      );
    }
  }, [dmxEnabled]);

  useEffect(() => {
    if (!igLiveEnabled) {
      void window.luminaDesktop?.closeModule?.('instagram-live');
      setFallbackModuleWindows((prev) =>
        prev['instagram-live'] === 'closed' ? prev : { ...prev, 'instagram-live': 'closed' }
      );
    }
  }, [igLiveEnabled]);

  const igLive = useInstagramLiveEngine({
    enabled: igLiveEnabled && !openDesktopModules['instagram-live'],
    liveState,
    feedStatus: cameraFeedStatus,
    localCameraStream,
    localCameraActive,
    onStartLocalCamera: handleStartLocalCameraForLive,
    studioArt: studioEnabled ? activeStudioArt916 : null,
    studioArtStartedAtMs: activeStudioArt916StartedAt,
    studioArtAsOverlay: activeStudioArt916AsOverlay,
    pixConfig,
    instagramConfig,
  });
  const [showQuickCommand, setShowQuickCommand] = useState(false);
  const [showQuickLowerThird, setShowQuickLowerThird] = useState(false);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const [shareServiceId, setShareServiceId] = useState<string | null>(null);
  const [connectedRemotes, setConnectedRemotes] = useState(0);
  const [showStageQrModal, setShowStageQrModal] = useState(false);
  const [connectedStageScreens, setConnectedStageScreens] = useState(0);
  const [emetOperatorKey, setEmetOperatorKey] = useState<string>('');
  const [emetPendingRequests, setEmetPendingRequests] = useState<EmetPairRequest[]>([]);
  const [emetAuthorizedClients, setEmetAuthorizedClients] = useState<EmetAuthorizedDevice[]>([]);
  const [emetAuthBusyId, setEmetAuthBusyId] = useState<string | null>(null);
  const [desktopUpdateState, setDesktopUpdateState] = useState<DesktopUpdateState | null>(null);
  const [dismissedUpdateVersion, setDismissedUpdateVersion] = useState<string | null>(null);
  const [settingsInitialSection, setSettingsInitialSection] = useState<SettingsSection>('backup');
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() =>
    shouldShowOnboardingOnLaunch(liveState.settings.churchName, liveState.settings.churchLogoId)
  );
  const [whatsNewState, setWhatsNewState] = useState<{
    open: boolean;
    version: string;
    customNotes?: string;
  }>(() => ({
    open: !showOnboarding && shouldShowWhatsNewOnLaunch(APP_VERSION),
    version: APP_VERSION,
  }));
  const [cloudNotifications, setCloudNotifications] = useState<CloudNotification[]>(() =>
    loadCachedNotifications()
  );
  const [readNotificationIds, setReadNotificationIds] = useState<Set<string>>(() =>
    loadReadNotificationIds()
  );
  const [notificationModalState, setNotificationModalState] = useState<{
    open: boolean;
    selectedId: string | null;
  }>({ open: false, selectedId: null });
  const [showNotificationsAdmin, setShowNotificationsAdmin] = useState(false);
  const [editingSong, setEditingSong] = useState<Song | null | undefined>(undefined);
  const [inlineFullscreen, setInlineFullscreen] = useState(false);

  const markNotificationRead = useCallback((id: string) => {
    if (!id || id === 'fallback-verse-daily') return;
    setReadNotificationIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      saveReadNotificationIds(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeActiveNotifications((items) => {
      setCloudNotifications(items);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const desktop = typeof window !== 'undefined' ? window.luminaDesktop : undefined;
    if (!desktop?.isDesktop) return;
    void desktop.getUpdateState?.().then((s) => {
      if (s) setDesktopUpdateState(s);
    });
    const unsub = desktop.onUpdateStateChanged?.(setDesktopUpdateState);
    return () => {
      unsub?.();
    };
  }, []);
  const [activeBibleChapter, setActiveBibleChapter] = useState<ActiveBibleChapter | null>(null);
  const [bibleJump, setBibleJump] = useState<{
    bookId: number;
    chapter: number;
    verse?: number;
    translation?: BibleTranslation;
  } | null>(null);
  const [dmxConfig, setDmxConfig] = useState<DmxLightingConfig>(() => loadDmxConfig());
  const [dmxRuntime, setDmxRuntime] = useState<DmxDriverRuntimeState>(() =>
    dmxUsbEngine.getRuntimeState()
  );
  const [selectedDmxScope, setSelectedDmxScope] = useState<string>('all');

  const channelRef = useRef<BroadcastChannel | null>(null);
  const liveStateRef = useRef<LiveOutputState>(liveState);
  liveStateRef.current = liveState;
  const stagePayloadRef = useRef<StageBroadcastPayload | null>(null);
  const activeBibleChapterRef = useRef<ActiveBibleChapter | null>(activeBibleChapter);
  activeBibleChapterRef.current = activeBibleChapter;

  const displayedPreviewState = frozenLiveState ?? liveState;
  const customMediaResolved = useCustomMediaUrl(
    resolveActiveProjectionCustomMediaId(
      displayedPreviewState.settings,
      displayedPreviewState.content.kind,
      {
        logoMode: displayedPreviewState.logoMode,
        countdownActive: displayedPreviewState.countdown.active,
      }
    )
  );

  const stageTransposeHandlerRef = useRef<
    (songId: string, semitones: number, preferFlats?: boolean) => void
  >(() => {});
  const stageAutoListenHandlerRef = useRef<
    (payload: { enabled?: boolean; toggle?: boolean }) => void
  >(() => {});
  const stageVerseActionHandlerRef = useRef<
    (payload: {
      action: 'preview' | 'project' | 'dismiss';
      verse?: {
        id?: string;
        bookId: number;
        chapter: number;
        startVerse: number;
        endVerse?: number;
        translation: string;
        sourceTranslation?: string;
        text?: string;
      };
    }) => void
  >(() => {});
  const autoListenManualHoldRef = useRef<() => void>(() => {});

  // Initialize BroadcastChannel for instant multi-window sync
  useEffect(() => {
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    channelRef.current = channel;

    channel.onmessage = (event: MessageEvent<SyncMessage>) => {
      if (event.data?.type === 'REQUEST_STATE') {
        const current = liveStateRef.current;
        const frozen = frozenLiveStateRef.current;
        const outgoing = frozen
          ? frozen.blackout === current.blackout
            ? frozen
            : { ...frozen, blackout: current.blackout, revision: current.revision }
          : current;
        broadcastLiveState(outgoing, channel);
        if (stagePayloadRef.current) {
          broadcastStagePayload(stagePayloadRef.current, channel);
        }
      } else if (event.data?.type === 'STAGE_TRANSPOSE') {
        const { songId, semitones, preferFlats } = event.data.payload ?? {};
        if (typeof songId === 'string' && Number.isInteger(semitones)) {
          stageTransposeHandlerRef.current(songId, semitones, preferFlats);
        }
      } else if (event.data?.type === 'STAGE_AUTO_LISTEN') {
        const payload = event.data.payload ?? {};
        stageAutoListenHandlerRef.current(payload);
      } else if (event.data?.type === 'STAGE_VERSE_ACTION') {
        const payload = event.data.payload;
        if (payload && payload.action) {
          stageVerseActionHandlerRef.current(payload);
        }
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
        const frozen = frozenLiveStateRef.current;
        const outgoing = frozen
          ? frozen.blackout === next.blackout
            ? frozen
            : { ...frozen, blackout: next.blackout, revision: next.revision }
          : next;
        broadcastLiveState(outgoing, channelRef.current);
        return next;
      });
    },
    []
  );

  const viradaController = useViradaShowController(liveState, dmxEnabled, dmxConfig.blackout, {
    onShowCelebrationImage: (img) => {
      setCarouselActive(false);
      commitLiveState((prev) => ({
        ...prev,
        blackout: false,
        clearText: false,
        logoMode: false,
        countdown: {
          ...prev.countdown,
          active: false,
          running: false,
          remainingSeconds: 0,
          targetTimestamp: null,
        },
        content: {
          kind: 'media',
          mediaId: img.mediaId,
          name: img.name,
          mediaKind: 'image',
          fit: img.fit,
          playing: false,
          muted: false,
          loop: false,
          restartNonce: Date.now(),
        },
      }));
    },
    onSyncTestCountdown: (patch) => {
      if (patch.active) {
        setCarouselActive(false);
      }
      commitLiveState((prev) => ({
        ...prev,
        blackout: patch.active ? false : prev.blackout,
        clearText: patch.active ? false : prev.clearText,
        logoMode: patch.active ? false : prev.logoMode,
        countdown: {
          ...prev.countdown,
          ...patch,
          mode: patch.active ? 'duration' : prev.countdown.mode,
          headline:
            patch.active && prev.countdown.headline === 'O CULTO COMEÇA EM BREVE'
              ? 'CONTAGEM PARA A VIRADA'
              : prev.countdown.headline,
          finishMessage:
            patch.active && !prev.countdown.finishMessage?.trim()
              ? 'FELIZ ANO NOVO!'
              : prev.countdown.finishMessage,
        },
      }));
    },
    onAutoStartCountdown: ({ targetTime, targetTimestamp, durationSeconds, remainingSeconds }) => {
      setCarouselActive(false);
      commitLiveState((prev) => ({
        ...prev,
        blackout: false,
        clearText: false,
        logoMode: false,
        countdown: {
          ...prev.countdown,
          active: true,
          running: true,
          mode: 'target-time',
          targetTime,
          targetTimestamp,
          durationSeconds,
          remainingSeconds,
          headline:
            prev.countdown.headline === 'O CULTO COMEÇA EM BREVE'
              ? 'CONTAGEM PARA A VIRADA'
              : prev.countdown.headline,
          finishMessage: prev.countdown.finishMessage?.trim() || 'FELIZ ANO NOVO!',
        },
      }));
    },
  });

  const handleToggleFreeze = useCallback(() => {
    setFrozenLiveState((prev) => {
      if (prev) {
        // Release freeze: push the latest prepared state immediately to external outputs
        frozenLiveStateRef.current = null;
        broadcastLiveState(liveStateRef.current, channelRef.current);
        return null;
      }
      // Freeze: capture current live frame (keeping current blackout status)
      const snapshot = { ...liveStateRef.current };
      frozenLiveStateRef.current = snapshot;
      broadcastLiveState(snapshot, channelRef.current);
      return snapshot;
    });
  }, []);

  const [midiRuntime, setMidiRuntime] = useState<MidiEngineRuntimeState>(() =>
    createInitialMidiRuntimeState()
  );

  // Persist local collections
  useEffect(() => saveSongs(songs), [songs]);
  useEffect(() => saveNotices(notices), [notices]);
  useEffect(() => saveServices(services), [services]);
  useEffect(() => savePixConfig(pixConfig), [pixConfig]);
  useEffect(() => saveInstagramConfig(instagramConfig), [instagramConfig]);
  useEffect(() => saveRecentHistory(recentHistory), [recentHistory]);
  useEffect(() => saveEmetOutlines(emetOutlines), [emetOutlines]);
  const dmxConfigRef = useRef<DmxLightingConfig>(dmxConfig);
  dmxConfigRef.current = dmxConfig;
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveDmxConfig(dmxConfigRef.current);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [dmxConfig]);
  useEffect(() => {
    const flush = () => saveDmxConfig(dmxConfigRef.current);
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
    };
  }, []);

  useEffect(() => {
    if (!dmxEnabled) {
      dmxUsbEngine.stopEngine();
      midiEngine.suspend();
      return;
    }
    dmxUsbEngine.syncConfig(dmxConfig);
    midiEngine.syncConfig(dmxConfig);
  }, [dmxEnabled, dmxConfig]);

  useEffect(() => {
    if (!dmxEnabled) return;
    return dmxUsbEngine.subscribe(setDmxRuntime);
  }, [dmxEnabled]);

  useEffect(() => {
    if (!dmxEnabled) return;
    return midiEngine.subscribeState(setMidiRuntime);
  }, [dmxEnabled]);

  const handleTriggerDmxScene = useCallback((sceneId: string) => {
    setDmxConfig((prev) => {
      const scene = prev.scenes.find((s) => s.id === sceneId);
      if (!scene) return prev;
      const nextLive = { ...prev.liveValues };
      for (const zone of prev.zones) {
        if (scene.zones[zone.id]) {
          nextLive[zone.id] = { ...scene.zones[zone.id] };
        }
      }
      return {
        ...prev,
        blackout: false,
        activeSceneId: scene.id,
        activeChaseId: null,
        chasePaused: false,
        chases: prev.chases.map((c) => (c.active ? { ...c, active: false } : c)),
        fadeSeconds: scene.fadeSeconds,
        masterDimmer: scene.masterDimmer,
        liveValues: nextLive,
      };
    });
  }, []);

  const handleStepDmxAutoCycle = useCallback((direction: 'prev' | 'next') => {
    setDmxConfig((prev) => {
      const cycle = normalizeAutoCycle(prev.autoCycle ?? DEFAULT_AUTO_CYCLE);
      const pool =
        cycle.mode === 'scenes'
          ? prev.scenes.filter((s) => cycle.itemIds.includes(s.id))
          : prev.chases.filter((c) => cycle.itemIds.includes(c.id));
      if (pool.length === 0) return prev;

      const currentId = cycle.mode === 'scenes' ? prev.activeSceneId : prev.activeChaseId;
      const currentIdx = pool.findIndex((item) => item.id === currentId);
      const nextIdx =
        currentIdx < 0
          ? 0
          : (currentIdx + (direction === 'next' ? 1 : -1) + pool.length) % pool.length;
      const targetId = pool[nextIdx].id;
      const nextSwitchAt =
        cycle.enabled && !cycle.paused && pool.length >= 2
          ? Date.now() + cycle.intervalSeconds * 1000
          : null;

      if (cycle.mode === 'scenes') {
        const scene = prev.scenes.find((s) => s.id === targetId);
        if (!scene) return prev;
        const nextLive = { ...prev.liveValues };
        for (const zone of prev.zones) {
          if (scene.zones[zone.id]) {
            nextLive[zone.id] = { ...scene.zones[zone.id] };
          }
        }
        return {
          ...prev,
          blackout: false,
          activeSceneId: scene.id,
          activeChaseId: null,
          chasePaused: false,
          chases: prev.chases.map((c) => (c.active ? { ...c, active: false } : c)),
          fadeSeconds: prev.fadeSeconds,
          masterDimmer: scene.masterDimmer,
          liveValues: nextLive,
          autoCycle: {
            ...cycle,
            nextSwitchAt,
          },
        };
      }

      return {
        ...prev,
        blackout: false,
        activeChaseId: targetId,
        chasePaused: false,
        chases: prev.chases.map((c) => ({ ...c, active: c.id === targetId })),
        autoCycle: {
          ...cycle,
          nextSwitchAt,
        },
      };
    });
  }, []);

  // Authoritative single auto-rotation timer (prevents competing timers across windows/phones)
  useEffect(() => {
    if (!dmxEnabled || dmxConfig.blackout) return;
    const cycle = normalizeAutoCycle(dmxConfig.autoCycle ?? DEFAULT_AUTO_CYCLE);
    if (!cycle.enabled || cycle.paused) return;

    const pool =
      cycle.mode === 'scenes'
        ? dmxConfig.scenes.filter((s) => cycle.itemIds.includes(s.id))
        : dmxConfig.chases.filter((c) => cycle.itemIds.includes(c.id));
    if (pool.length < 2) return;

    const now = Date.now();
    const targetAt =
      cycle.nextSwitchAt && cycle.nextSwitchAt > now + 200
        ? cycle.nextSwitchAt
        : now + cycle.intervalSeconds * 1000;

    if (!cycle.nextSwitchAt) {
      setDmxConfig((prev) => ({
        ...prev,
        autoCycle: {
          ...normalizeAutoCycle(prev.autoCycle ?? DEFAULT_AUTO_CYCLE),
          nextSwitchAt: targetAt,
        },
      }));
    }

    const delay = Math.max(250, targetAt - Date.now());
    const timer = window.setTimeout(() => {
      handleStepDmxAutoCycle('next');
    }, delay);
    return () => window.clearTimeout(timer);
  }, [
    dmxEnabled,
    dmxConfig.blackout,
    dmxConfig.autoCycle,
    dmxConfig.scenes,
    dmxConfig.chases,
    handleStepDmxAutoCycle,
  ]);

  const handleToggleDmxBlackout = useCallback(() => {
    setDmxConfig((prev) => ({ ...prev, blackout: !prev.blackout }));
  }, []);

  const handleDmxMidiAction = useCallback(
    (actionId: string, value: number) => {
      if (actionId === 'action-blackout') {
        handleToggleDmxBlackout();
      } else if (actionId === 'action-white-test') {
        setDmxConfig((prev) => {
          const nextLive = { ...prev.liveValues };
          for (const zone of prev.zones) {
            nextLive[zone.id] = { dimmer: 255, r: 255, g: 255, b: 255, w: 255, strobe: 0 };
          }
          return {
            ...prev,
            blackout: false,
            masterDimmer: 255,
            activeSceneId: null,
            activeChaseId: null,
            chases: prev.chases.map((c) => (c.active ? { ...c, active: false } : c)),
            rgbCalibration: { r: 255, g: 255, b: 255, w: 255 },
            liveValues: nextLive,
          };
        });
      } else if (actionId === 'action-master-dimmer') {
        setDmxConfig((prev) => ({
          ...prev,
          masterDimmer: Math.max(0, Math.min(255, Math.round((value / 127) * 255))),
        }));
      } else if (actionId.startsWith('scene-')) {
        const sceneId = actionId.slice(6);
        handleTriggerDmxScene(sceneId);
      } else if (actionId.startsWith('chase-')) {
        const chaseId = actionId.slice(6);
        setDmxConfig((prev) => ({
          ...prev,
          activeChaseId: prev.activeChaseId === chaseId ? null : chaseId,
          chases: prev.chases.map((c) => ({
            ...c,
            active: c.id === chaseId ? prev.activeChaseId !== chaseId : false,
          })),
        }));
      }
    },
    [handleTriggerDmxScene, handleToggleDmxBlackout]
  );

  useEffect(() => {
    if (!dmxEnabled) return;
    return midiEngine.subscribeActions(handleDmxMidiAction);
  }, [dmxEnabled, handleDmxMidiAction]);

  // Auto-sync DMX Blackout with Projector Blackout (Advanced Mode only)
  const prevProjBlackoutRef = useRef(liveState.blackout);
  useEffect(() => {
    if (prevProjBlackoutRef.current === liveState.blackout) return;
    prevProjBlackoutRef.current = liveState.blackout;
    if (features.director.dmxAutomation && dmxConfig.syncWithBlackout) {
      setDmxConfig((prev) => ({ ...prev, blackout: liveState.blackout }));
    }
  }, [liveState.blackout, features.director.dmxAutomation, dmxConfig.syncWithBlackout]);

  // Auto-sync DMX Scene when entering Wait / Logo Mode
  const prevProjLogoModeRef = useRef(liveState.logoMode);
  useEffect(() => {
    const enteredLogo = !prevProjLogoModeRef.current && liveState.logoMode;
    prevProjLogoModeRef.current = liveState.logoMode;
    if (enteredLogo && features.director.dmxAutomation && dmxConfig.logoSceneId) {
      handleTriggerDmxScene(dmxConfig.logoSceneId);
    }
  }, [liveState.logoMode, features.director.dmxAutomation, dmxConfig.logoSceneId, handleTriggerDmxScene]);

  // Auto-hide lower third when timer expires
  useEffect(() => {
    if (!liveState.lowerThird.active || !liveState.lowerThird.expiresAt) return;
    const msLeft = liveState.lowerThird.expiresAt - Date.now();
    if (msLeft <= 0) {
      commitLiveState((prev) => ({
        ...prev,
        lowerThird: { ...prev.lowerThird, active: false, expiresAt: null },
      }));
      return;
    }
    const timer = window.setTimeout(() => {
      commitLiveState((prev) => ({
        ...prev,
        lowerThird: { ...prev.lowerThird, active: false, expiresAt: null },
      }));
    }, msLeft + 50);
    return () => window.clearTimeout(timer);
  }, [liveState.lowerThird.active, liveState.lowerThird.expiresAt, commitLiveState]);

  const recordRecentItem = useCallback((entry: RecentHistoryItem) => {
    setRecentHistory((prev) => {
      const deduped = prev.filter((item) => {
        if (entry.kind === 'song' && item.kind === 'song') {
          return item.songId !== entry.songId;
        }
        if (entry.kind === 'bible' && item.kind === 'bible') {
          return !(
            item.translation === entry.translation &&
            item.bookId === entry.bookId &&
            item.chapter === entry.chapter &&
            item.startVerse === entry.startVerse &&
            item.endVerse === entry.endVerse
          );
        }
        return true;
      });
      return [entry, ...deduped].slice(0, 12);
    });
  }, []);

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

  // Bible projection handler (supports auto-split pagination + recent history + auto-pauses carousel)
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
      partIndex?: number;
      skipHistory?: boolean;
      overrideAutoSplit?: boolean;
      emetContext?: {
        outlineId: string;
        outlineTitle: string;
        blockIndex: number;
        totalBlocks: number;
        label: string;
      };
    }) => {
      setCarouselActive(false);

      const shouldSplit =
        payload.overrideAutoSplit ?? liveStateRef.current.settings.autoSplitLongVerses;
      const primaryParts = shouldSplit
        ? splitBibleTextIntoParts(payload.text)
        : [payload.text];
      const secondaryParts = payload.secondaryText
        ? shouldSplit
          ? splitBibleTextIntoParts(payload.secondaryText)
          : [payload.secondaryText]
        : [];
      const totalParts = Math.max(primaryParts.length, secondaryParts.length, 1);
      const resolvedPart = Math.max(0, Math.min(totalParts - 1, payload.partIndex ?? 0));
      const visibleText =
        primaryParts[resolvedPart] ?? primaryParts[primaryParts.length - 1] ?? payload.text;
      const visibleSecondaryText = payload.secondaryText
        ? secondaryParts[resolvedPart] ??
          secondaryParts[secondaryParts.length - 1] ??
          payload.secondaryText
        : undefined;

      const resolvedNextPreview =
        resolvedPart + 1 < totalParts
          ? `Parte ${resolvedPart + 2}/${totalParts} — ${
              primaryParts[resolvedPart + 1] ?? visibleText
            }`
          : payload.nextPreview ?? null;

      commitLiveState((prev) => ({
        ...prev,
        blackout: false,
        clearText: false,
        logoMode: false,
        countdown: { ...prev.countdown, active: false },
        content: {
          kind: 'bible',
          translation: payload.translation,
          bookId: payload.bookId,
          bookName: payload.bookName,
          chapter: payload.chapter,
          startVerse: payload.startVerse,
          endVerse: payload.endVerse,
          text: visibleText,
          fullText: payload.text,
          partIndex: resolvedPart,
          totalParts,
          nextPreview: resolvedNextPreview,
          secondaryTranslation: payload.secondaryTranslation,
          secondaryText: visibleSecondaryText,
          secondaryFullText: payload.secondaryText,
          emetContext: payload.emetContext,
        },
      }));

      if (!payload.skipHistory) {
        const refRange =
          payload.startVerse === payload.endVerse
            ? `${payload.startVerse}`
            : `${payload.startVerse}-${payload.endVerse}`;
        recordRecentItem({
          id: `rec-bible-${payload.translation}-${payload.bookId}-${payload.chapter}-${payload.startVerse}-${payload.endVerse}`,
          kind: 'bible',
          translation: payload.translation,
          bookId: payload.bookId,
          bookName: payload.bookName,
          chapter: payload.chapter,
          startVerse: payload.startVerse,
          endVerse: payload.endVerse,
          label: `${payload.bookName} ${payload.chapter}:${refRange}`,
          subtitle: payload.secondaryTranslation
            ? `${payload.translation} / ${payload.secondaryTranslation}`
            : payload.translation,
          projectedAt: Date.now(),
        });
      }
    },
    [commitLiveState, recordRecentItem]
  );

  // Forward verse projection directly from Emet PC study reader
  const handleProjectFromEmetPc = useCallback(
    (
      bookId: number,
      chapter: number,
      verse: number,
      text: string,
      translation: EmetTranslationId
    ) => {
      const book = getBibleBookById(bookId);
      handleProjectBible({
        translation: mapEmetToLuminaTranslation(translation),
        bookId: book.id,
        bookName: book.name,
        chapter,
        startVerse: verse,
        endVerse: verse,
        text,
      });
    },
    [handleProjectBible]
  );

  // Song slide projection handler (auto-pauses pre-service carousel + records recent history)
  const handleProjectSlide = useCallback(
    (song: Song, slideIndex: number, opts?: { fromAutoListen?: boolean }) => {
      const clamped = Math.max(0, Math.min(song.slides.length - 1, slideIndex));
      const slide = song.slides[clamped];
      if (!slide) return;
      const prevSlide = clamped > 0 ? (song.slides[clamped - 1] ?? null) : null;
      const nextSlide = song.slides[clamped + 1] ?? null;

      if (!opts?.fromAutoListen) {
        autoListenManualHoldRef.current();
      }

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
            musicalKey: song.musicalKey,
            originalKey: song.originalKey ?? song.musicalKey,
            transposeSemitones: song.transposeSemitones ?? 0,
            preferFlats: song.preferFlats ?? Boolean((song.originalKey ?? song.musicalKey)?.includes('b')),
            bpm: song.bpm,
            slideIndex: clamped,
            totalSlides: song.slides.length,
            slide,
            prevSlide,
            nextSlide,
            allSlides: song.slides,
            chordSheet:
              song.chordSheet ||
              (song.sourceLyrics && hasChordsInRawText(song.sourceLyrics) ? song.sourceLyrics : undefined),
          },
        };
      });

      recordRecentItem({
        id: `rec-song-${song.id}`,
        kind: 'song',
        songId: song.id,
        label: song.title,
        subtitle: song.artist || 'Louvor',
        projectedAt: Date.now(),
      });
    },
    [commitLiveState, recordRecentItem]
  );

  const handleAutoListenJump = useCallback(
    (song: Song, slideIndex: number) => {
      handleProjectSlide(song, slideIndex, { fromAutoListen: true });
    },
    [handleProjectSlide]
  );

  const autoListen = useAutoListen({
    liveState,
    songs,
    activeBibleTranslation: activeBibleChapter?.translation ?? 'NVI',
    onAutoJumpSlide: handleAutoListenJump,
  });

  const handlePreviewSuggestedVerse = useCallback(
    (v: {
      bookId: number;
      chapter: number;
      startVerse: number;
      endVerse?: number;
      projectionTranslation?: BibleTranslation;
      translation?: BibleTranslation;
    }) => {
      const tr = normalizeBibleTranslation(
        v.projectionTranslation ?? v.translation ?? activeBibleChapterRef.current?.translation ?? 'NVI'
      );
      setBibleJump({
        bookId: v.bookId,
        chapter: v.chapter,
        verse: v.startVerse,
        translation: tr,
      });
      setActiveTab('bible');
    },
    []
  );

  const handleProjectSuggestedVerse = useCallback(
    async (v: {
      bookId: number;
      chapter: number;
      startVerse: number;
      endVerse?: number;
      projectionTranslation?: BibleTranslation;
      translation?: BibleTranslation;
      sourceTranslation?: string;
      text?: string;
    }) => {
      const startV = v.startVerse;
      const endV = v.endVerse && v.endVerse >= startV ? v.endVerse : startV;
      const book = getBibleBookById(v.bookId);
      const emetCandidates: EmetTranslationId[] = [
        'KJF', 'NVI', 'NVT', 'ARA', 'ARC', 'ACF', 'KJA', 'NAA', 'NTLH', 'AA',
      ];
      const srcEmet =
        v.sourceTranslation && emetCandidates.includes(v.sourceTranslation as EmetTranslationId)
          ? (v.sourceTranslation as EmetTranslationId)
          : undefined;
      const luminaTr = normalizeBibleTranslation(
        v.projectionTranslation ??
          v.translation ??
          (srcEmet ? mapEmetToLuminaTranslation(srcEmet) : activeBibleChapterRef.current?.translation ?? 'NVI')
      );

      // Prefer exact offline Emet wording when available (preserves KJF/AA exact text too)
      if (srcEmet) {
        try {
          const rows = await loadEmetChapter(srcEmet, v.bookId, v.chapter);
          const rangeRows = rows.filter((r) => r.verse >= startV && r.verse <= endV);
          if (rangeRows.length > 0) {
            const endIdx = rows.findIndex((r) => r.verse === endV);
            const nextV = endIdx >= 0 ? rows[endIdx + 1] : undefined;
            const combined =
              rangeRows.length === 1
                ? rangeRows[0].text
                : rangeRows.map((r) => `${r.verse}. ${r.text}`).join(' ');
            handleProjectBible({
              translation: luminaTr,
              bookId: v.bookId,
              bookName: book.name,
              chapter: v.chapter,
              startVerse: startV,
              endVerse: endV,
              text: combined,
              nextPreview: nextV
                ? `${book.abbrev} ${v.chapter}:${nextV.verse} — ${nextV.text}`
                : null,
            });
            return;
          }
        } catch {
          // fallback to chapter fetch below
        }
      }

      if (v.text) {
        handleProjectBible({
          translation: luminaTr,
          bookId: v.bookId,
          bookName: book.name,
          chapter: v.chapter,
          startVerse: startV,
          endVerse: endV,
          text: v.text,
          nextPreview: null,
        });
        return;
      }

      try {
        const res = await fetchBibleChapter(luminaTr, v.bookId, v.chapter);
        const rangeRows = res.verses.filter((r) => r.verse >= startV && r.verse <= endV);
        if (rangeRows.length === 0) return;
        const endIdx = res.verses.findIndex((r) => r.verse === endV);
        const nextV = endIdx >= 0 ? res.verses[endIdx + 1] : undefined;
        const combined =
          rangeRows.length === 1
            ? rangeRows[0].text
            : rangeRows.map((r) => `${r.verse}. ${r.text}`).join(' ');
        handleProjectBible({
          translation: luminaTr,
          bookId: v.bookId,
          bookName: book.name,
          chapter: v.chapter,
          startVerse: startV,
          endVerse: endV,
          text: combined,
          nextPreview: nextV
            ? `${book.abbrev} ${v.chapter}:${nextV.verse} — ${nextV.text}`
            : null,
        });
      } catch {
        // ignore fetch error
      }
    },
    [handleProjectBible]
  );

  autoListenManualHoldRef.current = autoListen.notifyManualNavigation;
  stageAutoListenHandlerRef.current = (payload: { enabled?: boolean; toggle?: boolean }) => {
    if (typeof payload.enabled === 'boolean') {
      void autoListen.toggle(payload.enabled);
    } else {
      void autoListen.toggle();
    }
  };
  stageVerseActionHandlerRef.current = (payload) => {
    if (payload.action === 'dismiss') {
      autoListen.dismissSuggestedVerse(payload.verse?.id);
      return;
    }
    if (!payload.verse) return;
    if (payload.action === 'preview') {
      handlePreviewSuggestedVerse({
        bookId: payload.verse.bookId,
        chapter: payload.verse.chapter,
        startVerse: payload.verse.startVerse,
        endVerse: payload.verse.endVerse,
        translation: normalizeBibleTranslation(payload.verse.translation),
      });
      return;
    }
    if (payload.action === 'project') {
      void handleProjectSuggestedVerse({
        bookId: payload.verse.bookId,
        chapter: payload.verse.chapter,
        startVerse: payload.verse.startVerse,
        endVerse: payload.verse.endVerse,
        translation: normalizeBibleTranslation(payload.verse.translation),
        sourceTranslation: payload.verse.sourceTranslation,
        text: payload.verse.text,
      });
      autoListen.dismissSuggestedVerse(payload.verse.id);
    }
  };

  // Throttled summary for LAN/Stage sync (omits high-frequency VU audioLevel ticks)
  const syncedAutoListen = useMemo<AutoListenState>(
    () => ({
      enabled: autoListen.state.enabled,
      status: autoListen.state.status,
      modelProfile: autoListen.state.modelProfile,
      modelReady: autoListen.state.modelReady,
      audioLevel: 0,
      lastHeardText: autoListen.state.lastHeardText,
      lastMatchConfidence: autoListen.state.lastMatchConfidence,
      lastMatchSlideIndex: autoListen.state.lastMatchSlideIndex,
      lastJumpAt: autoListen.state.lastJumpAt,
      manualHoldUntil: autoListen.state.manualHoldUntil,
      deviceId: autoListen.state.deviceId,
      deviceLabel: autoListen.state.deviceLabel,
      downloadProgress: autoListen.state.downloadProgress,
      downloadLabel: autoListen.state.downloadLabel,
      errorMessage: autoListen.state.errorMessage,
      listenFocus: autoListen.state.listenFocus,
      suggestedVerse: autoListen.state.suggestedVerse ?? null,
      recentSuggestedVerses: autoListen.state.recentSuggestedVerses ?? [],
      bibleIndexStatus: autoListen.state.bibleIndexStatus,
      bibleIndexedCount: autoListen.state.bibleIndexedCount,
      bibleIndexTotal: autoListen.state.bibleIndexTotal,
    }),
    [
      autoListen.state.enabled,
      autoListen.state.status,
      autoListen.state.modelProfile,
      autoListen.state.modelReady,
      autoListen.state.lastHeardText,
      autoListen.state.lastMatchConfidence,
      autoListen.state.lastMatchSlideIndex,
      autoListen.state.lastJumpAt,
      autoListen.state.manualHoldUntil,
      autoListen.state.deviceId,
      autoListen.state.deviceLabel,
      autoListen.state.downloadProgress,
      autoListen.state.downloadLabel,
      autoListen.state.errorMessage,
      autoListen.state.listenFocus,
      autoListen.state.suggestedVerse,
      autoListen.state.recentSuggestedVerses,
      autoListen.state.bibleIndexStatus,
      autoListen.state.bibleIndexedCount,
      autoListen.state.bibleIndexTotal,
    ]
  );

  // Sermon slide deck projection handler
  const handleProjectSermonSlide = useCallback(
    (deck: SermonDeck, slideIndex: number) => {
      if (deck.slides.length === 0) return;
      const clamped = Math.max(0, Math.min(deck.slides.length - 1, slideIndex));
      const slide = deck.slides[clamped];
      if (!slide) return;

      setCarouselActive(false);
      setSelectedDeckId(deck.id);
      commitLiveState((prev) => ({
        ...prev,
        blackout: false,
        clearText: false,
        logoMode: false,
        countdown: { ...prev.countdown, active: false },
        content: {
          kind: 'sermon',
          deckId: deck.id,
          deckName: deck.name,
          slideIndex: clamped,
          totalSlides: deck.slides.length,
          mediaId: slide.mediaId,
          nextMediaId: deck.slides[clamped + 1]?.mediaId ?? null,
          fit: deck.fit,
        },
      }));
    },
    [commitLiveState]
  );

  // Emet Outline block projection (handles cover, points, quotes AND inline Bible scripture blocks seamlessly)
  const handleProjectOutlineBlock = useCallback(
    (outline: EmetOutline, blockIndex: number) => {
      if (outline.blocks.length === 0) return;
      const clamped = Math.max(0, Math.min(outline.blocks.length - 1, blockIndex));
      const block = outline.blocks[clamped];
      if (!block) return;

      const nextBlock = outline.blocks[clamped + 1] ?? null;
      const nextPreview = nextBlock ? `${nextBlock.label}: ${nextBlock.headline}` : null;

      setCarouselActive(false);
      setSelectedOutlineId(outline.id);

      if (block.kind === 'scripture' && block.bibleRef) {
        const ref = block.bibleRef;
        const emetContext = {
          outlineId: outline.id,
          outlineTitle: outline.title,
          blockIndex: clamped,
          totalBlocks: outline.blocks.length,
          label: block.label,
        };

        void fetchBibleChapter(outline.translation, ref.bookId, ref.chapter)
          .then((res) => {
            const rangeVerses = res.verses.filter(
              (v) => v.verse >= ref.startVerse && v.verse <= ref.endVerse
            );
            const selectedVerses =
              rangeVerses.length > 0 ? rangeVerses : res.verses.slice(0, 1);
            if (selectedVerses.length === 0) throw new Error('Versículo não encontrado');

            const combinedText =
              selectedVerses.length === 1
                ? selectedVerses[0].text
                : selectedVerses.map((v) => `${v.verse}. ${v.text}`).join(' ');

            handleProjectBible({
              translation: outline.translation,
              bookId: ref.bookId,
              bookName: ref.bookName,
              chapter: ref.chapter,
              startVerse: selectedVerses[0].verse,
              endVerse: selectedVerses[selectedVerses.length - 1].verse,
              text: combinedText,
              nextPreview,
              emetContext,
            });
          })
          .catch(() => {
            // Graceful offline fallback: show scripture reference in outline layout
            commitLiveState((prev) => ({
              ...prev,
              blackout: false,
              clearText: false,
              logoMode: false,
              countdown: { ...prev.countdown, active: false },
              content: {
                kind: 'outline',
                outlineId: outline.id,
                outlineTitle: outline.title,
                preacher: outline.preacher,
                blockIndex: clamped,
                totalBlocks: outline.blocks.length,
                blockKind: 'point',
                label: `${block.label} · ${outline.translation}`,
                headline: ref.label,
                body: 'Capítulo indisponível offline — abra na Bíblia Sagrada para carregar.',
                nextPreview,
              },
            }));
          });
        return;
      }

      commitLiveState((prev) => ({
        ...prev,
        blackout: false,
        clearText: false,
        logoMode: false,
        countdown: { ...prev.countdown, active: false },
        content: {
          kind: 'outline',
          outlineId: outline.id,
          outlineTitle: outline.title,
          preacher: outline.preacher,
          blockIndex: clamped,
          totalBlocks: outline.blocks.length,
          blockKind: block.kind === 'scripture' ? 'point' : block.kind,
          label: block.label,
          headline: block.headline,
          body: block.body || undefined,
          stageNotes: block.stageNotes,
          nextPreview,
        },
      }));
    },
    [commitLiveState, handleProjectBible]
  );

  const handleProjectEmetBibleRef = useCallback(
    (ref: EmetBibleRef, translation: BibleTranslation) => {
      void fetchBibleChapter(translation, ref.bookId, ref.chapter)
        .then((res) => {
          const rangeVerses = res.verses.filter(
            (v) => v.verse >= ref.startVerse && v.verse <= ref.endVerse
          );
          const selected = rangeVerses.length > 0 ? rangeVerses : res.verses.slice(0, 1);
          if (selected.length === 0) return;
          const endIdx = res.verses.findIndex(
            (v) => v.verse === selected[selected.length - 1].verse
          );
          const nextVerse = endIdx >= 0 ? res.verses[endIdx + 1] : undefined;
          const book = getBibleBookById(ref.bookId);
          const combinedText =
            selected.length === 1
              ? selected[0].text
              : selected.map((v) => `${v.verse}. ${v.text}`).join(' ');

          handleProjectBible({
            translation,
            bookId: ref.bookId,
            bookName: ref.bookName,
            chapter: ref.chapter,
            startVerse: selected[0].verse,
            endVerse: selected[selected.length - 1].verse,
            text: combinedText,
            nextPreview: nextVerse
              ? `${book.abbrev} ${ref.chapter}:${nextVerse.verse} — ${nextVerse.text}`
              : null,
          });
        })
        .catch(() => {
          // Jump to Bible tab if chapter needs manual retry
          setBibleJump({
            bookId: ref.bookId,
            chapter: ref.chapter,
            verse: ref.startVerse,
            translation,
          });
          setActiveTab('bible');
        });
    },
    [handleProjectBible]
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

      if (current.kind === 'outline') {
        const outline = emetOutlines.find((o) => o.id === current.outlineId);
        if (!outline) return;
        const target = current.blockIndex + delta;
        if (target >= 0 && target < outline.blocks.length) {
          handleProjectOutlineBlock(outline, target);
        }
        return;
      }

      if (current.kind === 'sermon') {
        const deck = sermonDecks.find((d) => d.id === current.deckId);
        if (!deck) return;
        const target = current.slideIndex + delta;
        if (target >= 0 && target < deck.slides.length) {
          handleProjectSermonSlide(deck, target);
        }
        return;
      }

      if (current.kind === 'bible') {
        const chapterData = activeBibleChapterRef.current;
        const hasMatchingChapter = Boolean(
          chapterData &&
            chapterData.bookId === current.bookId &&
            chapterData.chapter === current.chapter &&
            chapterData.verses.length > 0
        );

        // First step between split parts of the same verse
        const currentTotalParts = current.totalParts ?? 1;
        const currentPartIndex = current.partIndex ?? 0;
        if (currentTotalParts > 1) {
          const nextPart = currentPartIndex + delta;
          if (nextPart >= 0 && nextPart < currentTotalParts) {
            let followingPreview: string | null = null;
            if (current.emetContext) {
              const outline = emetOutlines.find((o) => o.id === current.emetContext?.outlineId);
              const nextBlock = outline?.blocks[current.emetContext.blockIndex + 1];
              followingPreview = nextBlock ? `${nextBlock.label}: ${nextBlock.headline}` : null;
            } else if (hasMatchingChapter && chapterData) {
              const endIdx = chapterData.verses.findIndex((v) => v.verse === current.endVerse);
              const nextVerse = endIdx >= 0 ? chapterData.verses[endIdx + 1] : undefined;
              if (nextVerse) {
                const book = getBibleBookById(current.bookId);
                followingPreview = `${book.abbrev} ${current.chapter}:${nextVerse.verse} — ${nextVerse.text}`;
              }
            }
            handleProjectBible({
              translation: current.translation,
              bookId: current.bookId,
              bookName: current.bookName,
              chapter: current.chapter,
              startVerse: current.startVerse,
              endVerse: current.endVerse,
              text: current.fullText ?? current.text,
              nextPreview: followingPreview,
              secondaryTranslation: current.secondaryTranslation,
              secondaryText: current.secondaryFullText ?? current.secondaryText,
              partIndex: nextPart,
              skipHistory: true,
              emetContext: current.emetContext,
            });
            return;
          }
        }

        // If this Bible verse belongs to an active Emet Outline, step to the next/prev block in the outline!
        if (current.emetContext) {
          const outline = emetOutlines.find((o) => o.id === current.emetContext?.outlineId);
          if (outline) {
            const targetBlock = current.emetContext.blockIndex + delta;
            if (targetBlock >= 0 && targetBlock < outline.blocks.length) {
              handleProjectOutlineBlock(outline, targetBlock);
            }
          }
          return;
        }

        if (!hasMatchingChapter || !chapterData) {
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

        let targetPartIndex = 0;
        if (delta < 0 && liveStateRef.current.settings.autoSplitLongVerses) {
          const primaryCount = splitBibleTextIntoParts(targetVerse.text).length;
          const secondaryCount = secVerse ? splitBibleTextIntoParts(secVerse.text).length : 0;
          targetPartIndex = Math.max(primaryCount, secondaryCount, 1) - 1;
        }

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
          partIndex: targetPartIndex,
        });
      }
    },
    [
      songs,
      sermonDecks,
      emetOutlines,
      handleProjectSlide,
      handleProjectSermonSlide,
      handleProjectOutlineBlock,
      handleProjectBible,
    ]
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

      if (current.kind === 'outline') {
        const outline = emetOutlines.find((o) => o.id === current.outlineId);
        if (!outline) return;
        if (index >= 0 && index < outline.blocks.length) {
          handleProjectOutlineBlock(outline, index);
        }
        return;
      }

      if (current.kind === 'sermon') {
        const deck = sermonDecks.find((d) => d.id === current.deckId);
        if (!deck) return;
        if (index >= 0 && index < deck.slides.length) {
          handleProjectSermonSlide(deck, index);
        }
        return;
      }

      if (current.kind === 'bible') {
        if (current.emetContext) {
          const outline = emetOutlines.find((o) => o.id === current.emetContext?.outlineId);
          if (outline && index >= 0 && index < outline.blocks.length) {
            handleProjectOutlineBlock(outline, index);
          }
          return;
        }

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
    [
      songs,
      sermonDecks,
      emetOutlines,
      handleProjectSlide,
      handleProjectSermonSlide,
      handleProjectOutlineBlock,
      handleProjectBible,
    ]
  );

  const canPrevSlide = useMemo(() => {
    const content = liveState.content;
    if (content.kind === 'song') {
      return content.slideIndex > 0;
    }
    if (content.kind === 'outline') {
      return content.blockIndex > 0;
    }
    if (content.kind === 'sermon') {
      return content.slideIndex > 0;
    }
    if (content.kind === 'bible') {
      if ((content.partIndex ?? 0) > 0) return true;
      if (content.emetContext) {
        return content.emetContext.blockIndex > 0;
      }
      if (
        activeBibleChapter &&
        activeBibleChapter.bookId === content.bookId &&
        activeBibleChapter.chapter === content.chapter
      ) {
        const targetStart = content.startVerse;
        const idx = activeBibleChapter.verses.findIndex((v) => v.verse === targetStart);
        return idx > 0;
      }
    }
    return false;
  }, [liveState.content, activeBibleChapter]);

  const canNextSlide = useMemo(() => {
    const content = liveState.content;
    if (content.kind === 'song') {
      return content.slideIndex < content.totalSlides - 1;
    }
    if (content.kind === 'outline') {
      return content.blockIndex < content.totalBlocks - 1;
    }
    if (content.kind === 'sermon') {
      return content.slideIndex < content.totalSlides - 1;
    }
    if (content.kind === 'bible') {
      if ((content.partIndex ?? 0) + 1 < (content.totalParts ?? 1)) return true;
      if (content.emetContext) {
        return content.emetContext.blockIndex < content.emetContext.totalBlocks - 1;
      }
      if (
        activeBibleChapter &&
        activeBibleChapter.bookId === content.bookId &&
        activeBibleChapter.chapter === content.chapter
      ) {
        const targetEnd = content.endVerse;
        const idx = activeBibleChapter.verses.findIndex((v) => v.verse === targetEnd);
        return idx >= 0 && idx < activeBibleChapter.verses.length - 1;
      }
    }
    return false;
  }, [liveState.content, activeBibleChapter]);

  const igLiveSummary = useMemo<RemoteInstagramLiveSummary>(() => {
    const trimmedKey = igLive.config.streamKey.trim();
    return {
      config: {
        videoSource: igLive.config.videoSource,
        audioSource: igLive.config.audioSource,
        audioMuted: igLive.config.audioMuted,
        audioGain: igLive.config.audioGain,
        audioDelayMs: igLive.config.audioDelayMs,
        mirror: igLive.config.mirror,
        fit: igLive.config.fit,
        autoFailover: igLive.config.autoFailover,
        rtmpUrl: igLive.config.rtmpUrl,
        hasStreamKey: Boolean(trimmedKey),
        streamKeyLast4: trimmedKey ? trimmedKey.slice(-4) : '',
        overlays: igLive.config.overlays,
        overlayLayout: igLive.config.overlayLayout,
      },
      status: igLive.status,
      phoneReady: igLive.phoneReady,
      phoneHasAudio: igLive.phoneHasAudio,
      phoneTransport: igLive.phoneTransport,
      phone1Ready: igLive.phone1Ready,
      phone2Ready: igLive.phone2Ready,
      phone1HasAudio: igLive.phone1HasAudio,
      phone2HasAudio: igLive.phone2HasAudio,
      phone1Transport: igLive.phone1Transport,
      phone2Transport: igLive.phone2Transport,
      phone1LastFrameAgeMs: Number.isFinite(igLive.phone1LastFrameAgeMs)
        ? igLive.phone1LastFrameAgeMs
        : undefined,
      phone2LastFrameAgeMs: Number.isFinite(igLive.phone2LastFrameAgeMs)
        ? igLive.phone2LastFrameAgeMs
        : undefined,
      failoverNotice: igLive.failoverNotice,
      audioSilenceWarning: igLive.audioSilenceWarning,
      hasAudioSignal: igLive.hasAudioSignal,
      localAudioLevel: 0,
    };
  }, [
    igLive.config,
    igLive.status,
    igLive.phoneReady,
    igLive.phoneHasAudio,
    igLive.phoneTransport,
    igLive.phone1Ready,
    igLive.phone2Ready,
    igLive.phone1HasAudio,
    igLive.phone2HasAudio,
    igLive.phone1Transport,
    igLive.phone2Transport,
    igLive.phone1LastFrameAgeMs,
    igLive.phone2LastFrameAgeMs,
    igLive.failoverNotice,
    igLive.audioSilenceWarning,
    igLive.hasAudioSignal,
  ]);

  // Publish live snapshot to the Wi-Fi Remote SSE hub whenever state changes
  const remoteSnapshot = useMemo(
    () =>
      buildRemoteSnapshot(
        liveState,
        songs,
        activeBibleChapter,
        sermonDecks,
        emetOutlines,
        services,
        activeServiceId,
        unifiedMediaItems,
        notices,
        pixConfig,
        instagramConfig,
        carouselActive,
        canPrevSlide,
        canNextSlide,
        features.director.dmxControls || features.tabs.dmx ? dmxConfig : null,
        { members: teamMembers, rosters: scheduleRosters },
        thumbReadyIds,
        igLiveEnabled ? igLiveSummary : null,
        dmxRuntime.activeFlashId,
        syncedAutoListen
      ),
    [
      liveState,
      songs,
      activeBibleChapter,
      sermonDecks,
      emetOutlines,
      services,
      activeServiceId,
      unifiedMediaItems,
      notices,
      pixConfig,
      instagramConfig,
      carouselActive,
      canPrevSlide,
      canNextSlide,
      features.director.dmxControls,
      features.tabs.dmx,
      dmxConfig,
      dmxRuntime.activeFlashId,
      teamMembers,
      scheduleRosters,
      thumbReadyIds,
      igLiveEnabled,
      igLiveSummary,
      syncedAutoListen,
    ]
  );
  const remoteSnapshotRef = useRef<RemoteSnapshot>(remoteSnapshot);
  remoteSnapshotRef.current = remoteSnapshot;

  const snapshotInFlightRef = useRef<boolean>(false);
  const snapshotTimerRef = useRef<number | null>(null);
  const pendingSnapshotRef = useRef<RemoteSnapshot | null>(null);

  const flushRemoteSnapshot = useCallback(() => {
    if (snapshotInFlightRef.current || snapshotTimerRef.current !== null) return;
    const next = pendingSnapshotRef.current;
    if (!next) return;
    pendingSnapshotRef.current = null;
    snapshotInFlightRef.current = true;
    fetch('/api/remote/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    })
      .catch(() => {
        // ignore transient network errors
      })
      .finally(() => {
        snapshotInFlightRef.current = false;
        if (pendingSnapshotRef.current !== null) {
          snapshotTimerRef.current = window.setTimeout(() => {
            snapshotTimerRef.current = null;
            flushRemoteSnapshot();
          }, 120);
        }
      });
  }, []);

  const publishRemoteSnapshot = useCallback(
    (snapshot: RemoteSnapshot) => {
      pendingSnapshotRef.current = snapshot;
      flushRemoteSnapshot();
    },
    [flushRemoteSnapshot]
  );

  useEffect(() => {
    return () => {
      if (snapshotTimerRef.current !== null) {
        window.clearTimeout(snapshotTimerRef.current);
        snapshotTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    publishRemoteSnapshot(remoteSnapshot);
  }, [remoteSnapshot, publishRemoteSnapshot]);

  // Publish full workspace slices to LAN hub for Modo Avançado on mobile
  const workspaceVersionsRef = useRef<Record<RemoteWorkspaceSlice, number>>({
    library: 0,
    media: 0,
    studio: 0,
    operations: 0,
    settings: 0,
  });
  const latestWorkspacePayloadsRef = useRef<Record<RemoteWorkspaceSlice, unknown>>({
    library: null,
    media: null,
    studio: null,
    operations: null,
    settings: null,
  });
  const publishWorkspaceSlice = useCallback((slice: RemoteWorkspaceSlice, data: unknown) => {
    if (!data) return;
    latestWorkspacePayloadsRef.current[slice] = data;
    const nextVersion = workspaceVersionsRef.current[slice] + 1;
    workspaceVersionsRef.current[slice] = nextVersion;
    void fetch('/api/remote/workspace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slice, version: nextVersion, updatedAt: Date.now(), data }),
    }).catch(() => {
      // ignore transient network errors
    });
  }, []);

  const librarySliceData = useMemo(
    () => ({ songs, services, activeServiceId, sermonDecks, emetOutlines }),
    [songs, services, activeServiceId, sermonDecks, emetOutlines]
  );
  const mediaSliceData = useMemo(
    () => ({ customMedia, presentationMedia, pixConfig, instagramConfig, customThemes }),
    [customMedia, presentationMedia, pixConfig, instagramConfig, customThemes]
  );
  const studioSliceData = useMemo(
    () => ({
      catalog: studioCatalog,
      brandKit: studioBrandKit,
      activeArt916Id: activeStudioArt916Id,
      activeArt916AsOverlay: activeStudioArt916AsOverlay,
      loopState: studioLoopState,
    }),
    [
      studioCatalog,
      studioBrandKit,
      activeStudioArt916Id,
      activeStudioArt916AsOverlay,
      studioLoopState,
    ]
  );
  const operationsSliceData = useMemo(
    () => ({ notices, teamMembers, scheduleRosters, dmxConfig }),
    [notices, teamMembers, scheduleRosters, dmxConfig]
  );
  const settingsSliceData = useMemo(
    () => ({
      projectionSettings: liveState.settings,
      isBasicMode,
      dmxEnabled,
      igLiveEnabled,
      studioEnabled,
      instagramLiveConfig: {
        rtmpUrl: igLive.config.rtmpUrl,
        hasStreamKey: Boolean((igLive.config.streamKey || '').trim()),
        streamKeyLast4: (igLive.config.streamKey || '').trim().slice(-4),
        fps: igLive.status.fps,
        bitrateKbps: igLive.status.bitrateKbps,
      },
    }),
    [
      liveState.settings,
      isBasicMode,
      dmxEnabled,
      igLiveEnabled,
      studioEnabled,
      igLive.config.rtmpUrl,
      igLive.config.streamKey,
      igLive.status.fps,
      igLive.status.bitrateKbps,
    ]
  );

  latestWorkspacePayloadsRef.current.library = librarySliceData;
  latestWorkspacePayloadsRef.current.media = mediaSliceData;
  latestWorkspacePayloadsRef.current.studio = studioSliceData;
  latestWorkspacePayloadsRef.current.operations = operationsSliceData;
  latestWorkspacePayloadsRef.current.settings = settingsSliceData;

  const publishAllWorkspaceSlicesRef = useRef<() => void>(() => {});
  publishAllWorkspaceSlicesRef.current = () => {
    (Object.keys(latestWorkspacePayloadsRef.current) as RemoteWorkspaceSlice[]).forEach((slice) => {
      publishWorkspaceSlice(slice, latestWorkspacePayloadsRef.current[slice]);
    });
  };

  useEffect(() => {
    const t = window.setTimeout(() => publishWorkspaceSlice('library', librarySliceData), 280);
    return () => window.clearTimeout(t);
  }, [librarySliceData, publishWorkspaceSlice]);

  useEffect(() => {
    const t = window.setTimeout(() => publishWorkspaceSlice('media', mediaSliceData), 280);
    return () => window.clearTimeout(t);
  }, [mediaSliceData, publishWorkspaceSlice]);

  useEffect(() => {
    const t = window.setTimeout(() => publishWorkspaceSlice('studio', studioSliceData), 180);
    return () => window.clearTimeout(t);
  }, [studioSliceData, publishWorkspaceSlice]);

  useEffect(() => {
    const t = window.setTimeout(() => publishWorkspaceSlice('operations', operationsSliceData), 180);
    return () => window.clearTimeout(t);
  }, [operationsSliceData, publishWorkspaceSlice]);

  useEffect(() => {
    const t = window.setTimeout(() => publishWorkspaceSlice('settings', settingsSliceData), 280);
    return () => window.clearTimeout(t);
  }, [settingsSliceData, publishWorkspaceSlice]);

  // Rich Stage Return Payload (Musicians: allSlides + prev/next; Pulpit: Emet outline + service order)
  const effectiveOutgoingLiveState = useMemo<LiveOutputState>(() => {
    if (!frozenLiveState) return liveState;
    return frozenLiveState.blackout === liveState.blackout
      ? frozenLiveState
      : { ...frozenLiveState, blackout: liveState.blackout, revision: liveState.revision };
  }, [frozenLiveState, liveState]);

  const stageBroadcastPayload = useMemo<StageBroadcastPayload>(() => {
    const content = effectiveOutgoingLiveState.content;
    let currentSong: Song | undefined;
    if (content.kind === 'song') {
      const targetSongId = content.songId;
      currentSong = songs.find((s) => s.id === targetSongId);
    }

    const currentSvc = services.find((s) => s.id === activeServiceId) ?? services[0] ?? null;
    let matchedServiceItemId: string | null = null;
    if (currentSvc) {
      const matched = currentSvc.items.find((item) => {
        if (content.kind === 'song' && item.type === 'song') return item.refId === content.songId;
        if (content.kind === 'outline' && item.type === 'outline')
          return item.refId === content.outlineId;
        if (content.kind === 'sermon' && item.type === 'sermon') return item.refId === content.deckId;
        if (content.kind === 'notice' && item.type === 'notice')
          return item.refId === content.noticeId;
        if (content.kind === 'media' && item.type === 'media') return item.refId === content.mediaId;
        if (content.kind === 'pix' && item.type === 'pix') return true;
        if (content.kind === 'bible' && item.type === 'bible' && item.bibleMeta) {
          return (
            item.bibleMeta.bookId === content.bookId &&
            item.bibleMeta.chapter === content.chapter &&
            item.bibleMeta.verse === content.startVerse
          );
        }
        return false;
      });
      matchedServiceItemId = matched?.id ?? null;
    }

    let outlineRecord: EmetOutline | undefined;
    let activeOutlineBlockIdx = -1;
    if (content.kind === 'outline') {
      const targetOutlineId = content.outlineId;
      outlineRecord = emetOutlines.find((o) => o.id === targetOutlineId);
      activeOutlineBlockIdx = content.blockIndex;
    } else if (content.kind === 'bible' && content.emetContext) {
      const targetOutlineId = content.emetContext.outlineId;
      outlineRecord = emetOutlines.find((o) => o.id === targetOutlineId);
      activeOutlineBlockIdx = content.emetContext.blockIndex;
    } else if (selectedOutlineId) {
      outlineRecord = emetOutlines.find((o) => o.id === selectedOutlineId);
    }

    return {
      updatedAt: Date.now(),
      liveState: effectiveOutgoingLiveState,
      autoListen: syncedAutoListen,
      songSlides:
        currentSong?.slides ??
        (effectiveOutgoingLiveState.content.kind === 'song'
          ? effectiveOutgoingLiveState.content.allSlides
          : undefined),
      songChordSheet:
        currentSong?.chordSheet ||
        (currentSong?.sourceLyrics && hasChordsInRawText(currentSong.sourceLyrics)
          ? currentSong.sourceLyrics
          : undefined) ||
        (effectiveOutgoingLiveState.content.kind === 'song'
          ? effectiveOutgoingLiveState.content.chordSheet
          : undefined),
      songOriginalKey:
        currentSong?.originalKey ??
        currentSong?.musicalKey ??
        (effectiveOutgoingLiveState.content.kind === 'song'
          ? effectiveOutgoingLiveState.content.originalKey ?? effectiveOutgoingLiveState.content.musicalKey
          : undefined),
      serviceOrder: currentSvc
        ? {
            serviceName: currentSvc.name,
            activeItemId: matchedServiceItemId,
            items: currentSvc.items.map((item) => ({
              id: item.id,
              type: item.type,
              label: item.label,
              subtitle: item.subtitle,
            })),
          }
        : undefined,
      activeOutline: outlineRecord
        ? {
            id: outlineRecord.id,
            title: outlineRecord.title,
            preacher: outlineRecord.preacher,
            baseScripture: outlineRecord.baseScripture,
            activeBlockIndex: activeOutlineBlockIdx,
            blocks: outlineRecord.blocks.map((b) => ({
              id: b.id,
              kind: b.kind,
              label: b.label,
              headline: b.headline,
              body: b.body,
              stageNotes: b.stageNotes,
            })),
          }
        : null,
    };
  }, [effectiveOutgoingLiveState, syncedAutoListen, songs, services, activeServiceId, emetOutlines, selectedOutlineId]);

  stagePayloadRef.current = stageBroadcastPayload;

  const publishStagePayload = useCallback((payload: StageBroadcastPayload) => {
    broadcastStagePayload(payload, channelRef.current);
    void fetch('/api/stage/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {
      // ignore transient network errors
    });
  }, []);

  useEffect(() => {
    publishStagePayload(stageBroadcastPayload);
  }, [stageBroadcastPayload, publishStagePayload]);

  // Keep latest remote command executor in a ref so the SSE connection stays persistent
  const seenRemoteMsgIdsRef = useRef<Set<string>>(new Set());
  const remoteCommandHandlerRef = useRef<(cmd: RemoteCommand) => void>(() => {});
  remoteCommandHandlerRef.current = (cmd: RemoteCommand) => {
    if (cmd.clientMsgId) {
      const seen = seenRemoteMsgIdsRef.current;
      if (seen.has(cmd.clientMsgId)) return;
      seen.add(cmd.clientMsgId);
      if (seen.size > 200) {
        const oldest = seen.values().next().value;
        if (oldest) seen.delete(oldest);
      }
    }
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
      case 'NEXT_SERVICE_ITEM':
        handleAdvanceNextServiceItem();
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
      case 'CLEAR_LIVE':
        setCarouselActive(false);
        commitLiveState((prev) => ({
          ...prev,
          blackout: false,
          clearText: false,
          logoMode: false,
          countdown: { ...prev.countdown, active: false },
          content: { kind: 'idle' },
        }));
        break;
      case 'SET_AUTO_LISTEN':
        void autoListen.toggle(Boolean(cmd.enabled));
        break;
      case 'TOGGLE_AUTO_LISTEN':
        void autoListen.toggle();
        break;
      case 'OPEN_SUGGESTED_VERSE':
        handlePreviewSuggestedVerse({
          bookId: cmd.verse.bookId,
          chapter: cmd.verse.chapter,
          startVerse: cmd.verse.startVerse,
          endVerse: cmd.verse.endVerse,
          translation: cmd.verse.translation,
        });
        break;
      case 'PROJECT_SUGGESTED_VERSE':
        void handleProjectSuggestedVerse({
          bookId: cmd.verse.bookId,
          chapter: cmd.verse.chapter,
          startVerse: cmd.verse.startVerse,
          endVerse: cmd.verse.endVerse,
          translation: cmd.verse.translation,
          sourceTranslation: cmd.verse.sourceTranslation,
          text: cmd.verse.text,
        });
        autoListen.dismissSuggestedVerse();
        break;
      case 'DISMISS_SUGGESTED_VERSE':
        autoListen.dismissSuggestedVerse(cmd.id);
        break;
      case 'SELECT_SERVICE': {
        if (services.some((s) => s.id === cmd.serviceId)) {
          setActiveServiceId(cmd.serviceId);
        }
        break;
      }
      case 'ACTIVATE_SERVICE_ITEM': {
        const svc = services.find((s) => s.id === activeServiceId) ?? services[0];
        const item = svc?.items.find((i) => i.id === cmd.itemId);
        if (!item) break;
        if (item.type === 'song') {
          const song = songs.find((s) => s.id === item.refId);
          if (song) handleProjectSlide(song, 0);
        } else if (item.type === 'bible' && item.bibleMeta) {
          const m = item.bibleMeta;
          void fetchBibleChapter(m.translation, m.bookId, m.chapter)
            .then((res) => {
              const target = res.verses.find((v) => v.verse === m.verse) ?? res.verses[0];
              if (!target) return;
              const book = getBibleBookById(m.bookId);
              const idx = res.verses.findIndex((v) => v.verse === target.verse);
              const nextV = idx >= 0 ? res.verses[idx + 1] : undefined;
              handleProjectBible({
                translation: m.translation,
                bookId: m.bookId,
                bookName: book.name,
                chapter: m.chapter,
                startVerse: target.verse,
                endVerse: target.verse,
                text: target.text,
                nextPreview: nextV ? `${book.abbrev} ${m.chapter}:${nextV.verse} — ${nextV.text}` : null,
              });
            })
            .catch(() => {});
        } else if (item.type === 'outline') {
          const outline = emetOutlines.find((o) => o.id === item.refId);
          if (outline) handleProjectOutlineBlock(outline, 0);
        } else if (item.type === 'sermon') {
          const deck = sermonDecks.find((d) => d.id === item.refId);
          if (deck) handleProjectSermonSlide(deck, 0);
        } else if (item.type === 'media') {
          const target = presentationMedia.find((m) => m.id === (item.mediaId ?? item.refId));
          if (target) handleProjectMedia(target);
        } else if (item.type === 'pix') {
          handleProjectPix();
        }
        break;
      }
      case 'PROJECT_SONG': {
        const song = songs.find((s) => s.id === cmd.songId);
        if (song) {
          handleProjectSlide(song, cmd.slideIndex ?? 0);
        }
        break;
      }
      case 'IMPORT_AND_PROJECT_SONG': {
        const cleanedRaw = stripTablaturesFromRawLyrics(cmd.lyrics).trim();
        const slides = parseRawLyricsToSlides(cleanedRaw, {
          stripChords: true,
          splitLongLines: true,
        });
        if (slides.length === 0) break;
        const newSong: Song = {
          id: `song-remote-${Date.now().toString(36)}`,
          title: cmd.title.trim() || 'Música Sem Título',
          artist: cmd.artist.trim() || 'Adicionada pelo Remoto',
          musicalKey: cmd.musicalKey?.trim() || undefined,
          originalKey: cmd.musicalKey?.trim() || undefined,
          transposeSemitones: 0,
          sourceLyrics: cleanedRaw || undefined,
          chordSheet: cmd.chordSheet?.trim() || undefined,
          slides,
          updatedAt: Date.now(),
        };
        setSongs((prev) => [newSong, ...prev]);
        setSelectedSongId(newSong.id);
        mutateActiveServiceItems((prev) => [
          ...prev,
          {
            id: `svc-${newSong.id}`,
            type: 'song',
            refId: newSong.id,
            label: newSong.title,
            subtitle: newSong.artist,
          },
        ]);
        handleProjectSlide(newSong, 0);
        break;
      }
      case 'PROJECT_BIBLE': {
        const book = getBibleBookById(cmd.bookId);
        const startVerse = Math.max(1, cmd.startVerse);
        const endVerse = Math.max(startVerse, cmd.endVerse ?? startVerse);
        void fetchBibleChapter(cmd.translation, cmd.bookId, cmd.chapter)
          .then((res) => {
            const selected = res.verses.filter(
              (v) => v.verse >= startVerse && v.verse <= endVerse
            );
            const fallback = selected.length > 0 ? selected : res.verses.slice(0, 1);
            if (fallback.length === 0) return;
            const endIdx = res.verses.findIndex(
              (v) => v.verse === fallback[fallback.length - 1].verse
            );
            const nextV = endIdx >= 0 ? res.verses[endIdx + 1] : undefined;
            const combined =
              fallback.length === 1
                ? fallback[0].text
                : fallback.map((v) => `${v.verse}. ${v.text}`).join(' ');
            setActiveBibleChapter({
              translation: cmd.translation,
              bookId: cmd.bookId,
              bookName: book.name,
              chapter: cmd.chapter,
              verses: res.verses,
            });
            handleProjectBible({
              translation: cmd.translation,
              bookId: cmd.bookId,
              bookName: book.name,
              chapter: cmd.chapter,
              startVerse: fallback[0].verse,
              endVerse: fallback[fallback.length - 1].verse,
              text: combined,
              nextPreview: nextV ? `${book.abbrev} ${cmd.chapter}:${nextV.verse} — ${nextV.text}` : null,
            });
          })
          .catch(() => {});
        break;
      }
      case 'TOGGLE_AUTO_SPLIT':
        handleToggleAutoSplit();
        break;
      case 'PROJECT_OUTLINE': {
        const outline = emetOutlines.find((o) => o.id === cmd.outlineId);
        if (outline) handleProjectOutlineBlock(outline, cmd.blockIndex ?? 0);
        break;
      }
      case 'PROJECT_SERMON_SLIDE': {
        const deck = sermonDecks.find((d) => d.id === cmd.deckId);
        if (deck) handleProjectSermonSlide(deck, cmd.slideIndex ?? 0);
        break;
      }
      case 'PROJECT_MEDIA': {
        const item =
          unifiedMediaItems.find((m) => m.id === cmd.mediaId) ??
          (() => {
            const builtIn = getStudioAssetById(cmd.mediaId);
            return builtIn ? studioAssetToPresentationItem(builtIn) : undefined;
          })();
        if (item) handleProjectMedia(item);
        break;
      }
      case 'MEDIA_CONTROL':
        handleUpdateLiveVideoControl(cmd.patch);
        break;
      case 'PROJECT_PIX':
        handleProjectPix();
        break;
      case 'PROJECT_INSTAGRAM':
        handleProjectInstagram();
        break;
      case 'PROJECT_NOTICE': {
        const notice = notices.find((n) => n.id === cmd.noticeId);
        if (notice) handleProjectFullNotice(notice);
        break;
      }
      case 'SET_LOWER_THIRD':
        handleToggleLowerThird(
          cmd.notice
            ? {
                title: cmd.notice.title,
                body: cmd.notice.body,
                category: cmd.notice.category ?? 'geral',
              }
            : null
        );
        break;
      case 'TOGGLE_CAROUSEL':
        if (!carouselActive) setCarouselSlideIndex(0);
        setCarouselActive((v) => !v);
        break;
      case 'SET_COUNTDOWN': {
        if (!cmd.active) {
          commitLiveState((prev) => ({
            ...prev,
            countdown: { ...prev.countdown, active: false, running: false, targetTimestamp: null },
          }));
        } else {
          viradaController.unlockAudio();
          setCarouselActive(false);
          const secs = Math.max(60, Math.round((cmd.minutes ?? 10) * 60));
          commitLiveState((prev) => ({
            ...prev,
            blackout: false,
            clearText: false,
            logoMode: false,
            countdown: {
              ...prev.countdown,
              active: true,
              running: true,
              headline: cmd.label?.trim() || prev.countdown.headline || 'O culto começará em breve',
              durationSeconds: secs,
              remainingSeconds: secs,
              targetTimestamp: Date.now() + secs * 1000,
            },
          }));
        }
        break;
      }
      case 'PREACHER_TIMER': {
        const pt = liveStateRef.current.preacherTimer;
        if (cmd.op === 'start') {
          const base = pt.remainingSeconds;
          handleUpdatePreacherTimer({
            active: true,
            running: true,
            remainingSeconds: base,
            targetTimestamp: Date.now() + base * 1000,
          });
        } else if (cmd.op === 'pause') {
          const rem =
            pt.running && pt.targetTimestamp
              ? Math.ceil((pt.targetTimestamp - Date.now()) / 1000)
              : pt.remainingSeconds;
          handleUpdatePreacherTimer({
            running: false,
            remainingSeconds: rem,
            targetTimestamp: null,
          });
        } else if (cmd.op === 'reset') {
          handleUpdatePreacherTimer({
            running: false,
            remainingSeconds: pt.durationSeconds,
            targetTimestamp: null,
          });
        } else if (cmd.op === 'set_minutes') {
          const mins = Math.max(1, Math.min(180, cmd.minutes ?? 40));
          const secs = mins * 60;
          handleUpdatePreacherTimer({
            durationSeconds: secs,
            remainingSeconds: secs,
            running: false,
            targetTimestamp: null,
          });
        } else if (cmd.op === 'toggle_visible') {
          handleUpdatePreacherTimer({ active: !pt.active });
        }
        break;
      }
      case 'SEND_STAGE_ALERT':
        commitLiveState((prev) => ({
          ...prev,
          stageAlert: cmd.message?.trim()
            ? {
                id: `alt-${Date.now()}`,
                message: cmd.message.trim(),
                active: true,
                sentAt: Date.now(),
                target: cmd.target ?? 'all',
              }
            : null,
        }));
        break;
      case 'SET_LIVE_CAMERA':
        // Câmera foi removida do telão 16:9 e agora é exclusiva da Live Instagram (9:16).
        break;
      case 'IG_LIVE_UPDATE_CONFIG':
        if (igLiveEnabled) igLive.updateConfig(cmd.patch);
        break;
      case 'IG_LIVE_START':
        if (igLiveEnabled) void igLive.startLive();
        break;
      case 'IG_LIVE_STOP':
        if (igLiveEnabled) void igLive.stopLive();
        break;
      case 'UPDATE_SETTINGS':
        handleUpdateSettings(cmd.patch);
        break;
      case 'DMX_TRIGGER_SCENE':
        if (features.director.dmxControls || features.tabs.dmx) handleTriggerDmxScene(cmd.sceneId);
        break;
      case 'DMX_TOGGLE_BLACKOUT':
        if (features.director.dmxControls || features.tabs.dmx) handleToggleDmxBlackout();
        break;
      case 'DMX_SET_MASTER':
        if (features.director.dmxControls || features.tabs.dmx) {
          const clamped = Math.max(0, Math.min(255, Math.round(Number(cmd.value) || 0)));
          setDmxConfig((prev) => ({ ...prev, masterDimmer: clamped }));
        }
        break;
      case 'DMX_SET_FADE':
        if (features.director.dmxControls || features.tabs.dmx) {
          const clamped = Math.max(0, Math.min(10, Number(cmd.seconds) || 0));
          setDmxConfig((prev) => ({ ...prev, fadeSeconds: clamped }));
        }
        break;
      case 'DMX_SET_CHASE_TRANSITION':
        if (features.director.dmxControls || features.tabs.dmx) {
          const clamped = clampTransitionSeconds(Number(cmd.seconds));
          setDmxConfig((prev) => ({ ...prev, chaseTransitionSeconds: clamped }));
        }
        break;
      case 'DMX_TOGGLE_CHASE_PAUSE':
        if (features.director.dmxControls || features.tabs.dmx) {
          setDmxConfig((prev) => {
            if (!prev.activeChaseId) return prev;
            return { ...prev, chasePaused: !prev.chasePaused };
          });
        }
        break;
      case 'DMX_SET_AUTO_CYCLE':
        if (features.director.dmxControls || features.tabs.dmx) {
          setDmxConfig((prev) => {
            const current = normalizeAutoCycle(prev.autoCycle ?? DEFAULT_AUTO_CYCLE);
            const nextMode = cmd.patch.mode ?? current.mode;
            const availableIds =
              nextMode === 'scenes'
                ? prev.scenes.map((s) => s.id)
                : prev.chases.map((c) => c.id);
            let nextItemIds =
              cmd.patch.itemIds !== undefined
                ? cmd.patch.itemIds.filter((id) => availableIds.includes(id))
                : current.itemIds.filter((id) => availableIds.includes(id));
            if (cmd.patch.mode && cmd.patch.mode !== current.mode && cmd.patch.itemIds === undefined) {
              nextItemIds = availableIds;
            } else if (cmd.patch.enabled && nextItemIds.length === 0 && availableIds.length > 0) {
              nextItemIds = availableIds;
            }
            const nextInterval =
              cmd.patch.intervalSeconds !== undefined
                ? Math.max(2, Math.min(300, Math.round(cmd.patch.intervalSeconds)))
                : current.intervalSeconds;
            const nextEnabled = cmd.patch.enabled ?? current.enabled;
            const nextPaused = cmd.patch.paused ?? current.paused;
            const shouldSchedule = nextEnabled && !nextPaused && nextItemIds.length >= 2;
            const nextSwitchAt = shouldSchedule
              ? cmd.patch.nextSwitchAt !== undefined
                ? cmd.patch.nextSwitchAt
                : Date.now() + nextInterval * 1000
              : null;
            return {
              ...prev,
              autoCycle: {
                enabled: nextEnabled,
                mode: nextMode,
                intervalSeconds: nextInterval,
                itemIds: nextItemIds,
                paused: nextPaused,
                nextSwitchAt,
              },
            };
          });
        }
        break;
      case 'DMX_AUTO_CYCLE_STEP':
        if (features.director.dmxControls || features.tabs.dmx) {
          handleStepDmxAutoCycle(cmd.direction);
        }
        break;
      case 'DMX_SET_SCOPE_COLOR':
        if (features.director.dmxControls || features.tabs.dmx) {
          const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
          setDmxConfig((prev) => {
            const targetZones = resolveDmxScopeZones(prev.zones, cmd.scope, true);
            if (targetZones.length === 0) return prev;
            // Include sibling fixtures sharing the exact same DMX startAddress so monitor & HTP never diverge
            const sharedAddresses = new Set(targetZones.map((z) => Math.round(z.startAddress)));
            const allAffected = prev.zones.filter(
              (z) => z.enabled && sharedAddresses.has(Math.round(z.startAddress))
            );
            const nextLive: Record<string, DmxRgbwValues> = { ...prev.liveValues };
            for (const z of allAffected) {
              const cur = nextLive[z.id] ?? { dimmer: 255, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
              nextLive[z.id] = {
                ...cur,
                ...(typeof cmd.values.dimmer === 'number'
                  ? { dimmer: clampByte(cmd.values.dimmer) }
                  : {}),
                ...(typeof cmd.values.r === 'number' ? { r: clampByte(cmd.values.r) } : {}),
                ...(typeof cmd.values.g === 'number' ? { g: clampByte(cmd.values.g) } : {}),
                ...(typeof cmd.values.b === 'number' ? { b: clampByte(cmd.values.b) } : {}),
                ...(typeof cmd.values.w === 'number' ? { w: clampByte(cmd.values.w) } : {}),
                ...(typeof cmd.values.strobe === 'number'
                  ? { strobe: clampByte(cmd.values.strobe) }
                  : {}),
              };
            }
            const activeChase = prev.activeChaseId
              ? prev.chases.find((c) => c.id === prev.activeChaseId && c.active)
              : null;
            const chaseZones = activeChase
              ? resolveDmxScopeZones(prev.zones, activeChase.targetScope || 'all', true)
              : [];
            const affectedIds = new Set(allAffected.map((z) => z.id));
            const chaseOverlaps = chaseZones.some((z) => affectedIds.has(z.id));
            return {
              ...prev,
              activeSceneId: null,
              ...(chaseOverlaps
                ? {
                    activeChaseId: null,
                    chasePaused: false,
                    chases: prev.chases.map((c) => (c.active ? { ...c, active: false } : c)),
                  }
                : {}),
              liveValues: nextLive,
            };
          });
        }
        break;
      case 'DMX_SAVE_SCENE':
        if (features.director.dmxControls || features.tabs.dmx) {
          const trimmed = cmd.name.trim();
          if (!trimmed) break;
          setDmxConfig((prev) => {
            const sceneZones: Record<string, DmxRgbwValues> = {};
            for (const z of prev.zones) {
              const cur = prev.liveValues[z.id] ?? { dimmer: 255, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
              sceneZones[z.id] = { ...cur };
            }
            const id = `scene-${Date.now().toString(36)}`;
            return {
              ...prev,
              activeSceneId: id,
              scenes: [
                ...prev.scenes,
                {
                  id,
                  name: trimmed,
                  ...(cmd.description?.trim() ? { description: cmd.description.trim() } : {}),
                  accentHex: cmd.accentHex || '#3b82f6',
                  fadeSeconds:
                    typeof cmd.fadeSeconds === 'number' && Number.isFinite(cmd.fadeSeconds)
                      ? Math.max(0, cmd.fadeSeconds)
                      : prev.fadeSeconds,
                  masterDimmer: prev.masterDimmer,
                  zones: sceneZones,
                },
              ],
            };
          });
        }
        break;
      case 'DMX_UPDATE_SCENE':
        if (features.director.dmxControls || features.tabs.dmx) {
          setDmxConfig((prev) => {
            const sceneZones: Record<string, DmxRgbwValues> = {};
            for (const z of prev.zones) {
              const cur = prev.liveValues[z.id] ?? { dimmer: 255, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
              sceneZones[z.id] = { ...cur };
            }
            return {
              ...prev,
              scenes: prev.scenes.map((sc) =>
                sc.id === cmd.sceneId
                  ? {
                      ...sc,
                      fadeSeconds: prev.fadeSeconds,
                      masterDimmer: prev.masterDimmer,
                      zones: sceneZones,
                    }
                  : sc
              ),
            };
          });
        }
        break;
      case 'DMX_DUPLICATE_SCENE':
        if (features.director.dmxControls || features.tabs.dmx) {
          setDmxConfig((prev) => {
            const idx = prev.scenes.findIndex((s) => s.id === cmd.sceneId);
            if (idx < 0) return prev;
            const orig = prev.scenes[idx];
            const copyId = `scene-${Date.now().toString(36)}`;
            const clonedZones: Record<string, DmxRgbwValues> = {};
            for (const [zId, vals] of Object.entries(orig.zones)) {
              clonedZones[zId] = { ...vals };
            }
            const copy = {
              ...orig,
              id: copyId,
              name: `${orig.name} (Cópia)`,
              builtin: false,
              zones: clonedZones,
            };
            const nextScenes = [...prev.scenes];
            nextScenes.splice(idx + 1, 0, copy);
            return {
              ...prev,
              scenes: nextScenes,
            };
          });
        }
        break;
      case 'DMX_REORDER_SCENE':
        if (features.director.dmxControls || features.tabs.dmx) {
          setDmxConfig((prev) => {
            const idx = prev.scenes.findIndex((s) => s.id === cmd.sceneId);
            if (idx < 0) return prev;
            const targetIdx = cmd.direction === 'up' ? idx - 1 : idx + 1;
            if (targetIdx < 0 || targetIdx >= prev.scenes.length) return prev;
            const nextScenes = [...prev.scenes];
            const [moved] = nextScenes.splice(idx, 1);
            nextScenes.splice(targetIdx, 0, moved);
            return {
              ...prev,
              scenes: nextScenes,
            };
          });
        }
        break;
      case 'DMX_FLASH_HOLD':
        if (features.director.dmxControls || features.tabs.dmx) {
          dmxUsbEngine.holdFlash(cmd.buttonId, 2400);
        }
        break;
      case 'DMX_FLASH_RELEASE':
        if (features.director.dmxControls || features.tabs.dmx) {
          dmxUsbEngine.releaseFlash(cmd.buttonId);
        }
        break;
      case 'DMX_SAVE_FLASH_BUTTONS':
        if (features.director.dmxControls || features.tabs.dmx) {
          setDmxConfig((prev) => ({
            ...prev,
            flashButtons:
              Array.isArray(cmd.buttons) && cmd.buttons.length > 0
                ? cmd.buttons.slice(0, 8)
                : DEFAULT_DMX_FLASH_BUTTONS,
          }));
        }
        break;
      case 'DMX_DELETE_SCENE':
        if (features.director.dmxControls || features.tabs.dmx) {
          setDmxConfig((prev) => {
            const target = prev.scenes.find((s) => s.id === cmd.sceneId);
            if (!target || target.builtin) return prev;
            return {
              ...prev,
              activeSceneId: prev.activeSceneId === cmd.sceneId ? null : prev.activeSceneId,
              logoSceneId: prev.logoSceneId === cmd.sceneId ? null : prev.logoSceneId,
              bibleSceneId: prev.bibleSceneId === cmd.sceneId ? null : prev.bibleSceneId,
              sermonSceneId: prev.sermonSceneId === cmd.sceneId ? null : prev.sermonSceneId,
              noticeSceneId: prev.noticeSceneId === cmd.sceneId ? null : prev.noticeSceneId,
              scenes: prev.scenes.filter((s) => s.id !== cmd.sceneId),
            };
          });
        }
        break;
      case 'DMX_TOGGLE_CHASE':
        if (features.director.dmxControls || features.tabs.dmx) {
          setDmxConfig((prev) => {
            const nextId = prev.activeChaseId === cmd.chaseId ? null : cmd.chaseId;
            return {
              ...prev,
              activeChaseId: nextId,
              chasePaused: false,
              chases: prev.chases.map((c) => ({ ...c, active: c.id === nextId })),
            };
          });
        }
        break;
      case 'DMX_SAVE_CHASE':
        if (features.director.dmxControls || features.tabs.dmx) {
          const trimmed = cmd.chase.name.trim();
          if (!trimmed) break;
          setDmxConfig((prev) => {
            const id = cmd.chase.id || `chase-${Date.now().toString(36)}`;
            const existing = prev.chases.find((c) => c.id === id);
            const cycleSeconds = clampCycleSeconds(
              typeof cmd.chase.cycleSeconds === 'number'
                ? cmd.chase.cycleSeconds
                : cmd.chase.speedBpm > 0
                  ? 60 / cmd.chase.speedBpm
                  : 4
            );
            const holdSeconds = clampHoldSeconds(cmd.chase.holdSeconds ?? 0);
            const { minBrightness, maxBrightness } = clampBrightnessRange(
              cmd.chase.minBrightness,
              cmd.chase.maxBrightness
            );
            const direction = normalizeChaseDirection(cmd.chase.direction);
            const speedBpm = secondsToBpm(cycleSeconds);
            const keepActive = cmd.chase.activate
              ? true
              : existing
                ? existing.active && prev.activeChaseId === id
                : false;
            const saved: DmxChase = {
              id,
              name: trimmed,
              effect: cmd.chase.effect,
              speedBpm,
              cycleSeconds,
              holdSeconds,
              minBrightness,
              maxBrightness,
              direction,
              active: keepActive,
              ...(cmd.chase.primaryColor ? { primaryColor: cmd.chase.primaryColor } : {}),
              ...(cmd.chase.secondaryColor ? { secondaryColor: cmd.chase.secondaryColor } : {}),
              ...(cmd.chase.targetScope ? { targetScope: cmd.chase.targetScope } : {}),
            };
            const nextList = existing
              ? prev.chases.map((c) => (c.id === id ? saved : c))
              : [...prev.chases, saved];
            const nextActiveId = cmd.chase.activate ? id : prev.activeChaseId;
            return {
              ...prev,
              activeChaseId: nextActiveId,
              chasePaused: cmd.chase.activate ? false : prev.chasePaused,
              chases: nextList.map((c) => ({ ...c, active: c.id === nextActiveId })),
            };
          });
        }
        break;
      case 'DMX_DELETE_CHASE':
        if (features.director.dmxControls || features.tabs.dmx) {
          setDmxConfig((prev) => {
            const deletingActive = prev.activeChaseId === cmd.chaseId;
            return {
              ...prev,
              activeChaseId: deletingActive ? null : prev.activeChaseId,
              chasePaused: deletingActive ? false : prev.chasePaused,
              chases: prev.chases.filter((c) => c.id !== cmd.chaseId),
            };
          });
        }
        break;
      case 'DMX_SET_AUTOMATION':
        if (features.director.dmxControls || features.tabs.dmx) {
          setDmxConfig((prev) => ({
            ...prev,
            ...cmd.patch,
          }));
        }
        break;
      case 'ESCALAS_TOGGLE_ASSIGNMENT':
        setScheduleRosters((prev) =>
          prev.map((roster) => {
            if (roster.id !== cmd.rosterId) return roster;
            return {
              ...roster,
              updatedAt: Date.now(),
              days: roster.days.map((day) => {
                if (day.id !== cmd.dayId) return day;
                const current = day.assignments[cmd.role] ?? [];
                const exists = current.includes(cmd.memberId);
                const nextIds = exists
                  ? current.filter((id) => id !== cmd.memberId)
                  : [...current, cmd.memberId];
                const nextAssignments = { ...day.assignments };
                if (nextIds.length > 0) {
                  nextAssignments[cmd.role] = nextIds;
                } else {
                  delete nextAssignments[cmd.role];
                }
                return { ...day, assignments: nextAssignments };
              }),
            };
          })
        );
        break;
      case 'DMX_UPDATE_CONFIG':
        if (cmd.patch && typeof cmd.patch === 'object') {
          setDmxConfig((prev) => {
            const merged = { ...prev, ...cmd.patch };
            const nextLive = { ...merged.liveValues };
            for (const z of merged.zones) {
              if (!nextLive[z.id]) {
                nextLive[z.id] = { dimmer: 220, r: 255, g: 200, b: 120, w: 150, strobe: 0 };
              }
            }
            return { ...merged, liveValues: nextLive };
          });
        }
        break;
      case 'UPDATE_FULL_SETTINGS':
        if (cmd.patch && typeof cmd.patch === 'object') {
          handleUpdateSettings(cmd.patch);
        }
        break;
      case 'TOGGLE_BASIC_MODE': {
        const nextMode: OperatorMode =
          typeof cmd.isBasicMode === 'boolean'
            ? cmd.isBasicMode
              ? 'basic'
              : 'advanced'
            : isBasicMode
              ? 'advanced'
              : 'basic';
        handleSetOperatorMode(nextMode);
        break;
      }
      case 'UPSERT_SONG':
        if (cmd.song && typeof cmd.song.id === 'string' && cmd.song.id.trim()) {
          handleSaveSong(cmd.song);
        }
        break;
      case 'DELETE_SONG':
        if (typeof cmd.songId === 'string' && cmd.songId) {
          handleDeleteSong(cmd.songId);
        }
        break;
      case 'UPSERT_SERVICE':
        if (cmd.service && typeof cmd.service.id === 'string' && cmd.service.id.trim()) {
          setServices((prev) => {
            const exists = prev.some((s) => s.id === cmd.service.id);
            const updated = exists
              ? prev.map((s) => (s.id === cmd.service.id ? cmd.service : s))
              : [cmd.service, ...prev];
            return updated;
          });
        }
        break;
      case 'DELETE_SERVICE':
        handleDeleteService(cmd.serviceId);
        break;
      case 'ADD_SERVICE_ITEM':
        setServices((prev) =>
          prev.map((s) =>
            s.id === cmd.serviceId
              ? { ...s, updatedAt: Date.now(), items: [...s.items, cmd.item] }
              : s
          )
        );
        break;
      case 'REMOVE_SERVICE_ITEM':
        setServices((prev) =>
          prev.map((s) =>
            s.id === cmd.serviceId
              ? { ...s, updatedAt: Date.now(), items: s.items.filter((i) => i.id !== cmd.itemId) }
              : s
          )
        );
        break;
      case 'MOVE_SERVICE_ITEM':
        setServices((prev) =>
          prev.map((s) => {
            if (s.id !== cmd.serviceId) return s;
            const idx = s.items.findIndex((i) => i.id === cmd.itemId);
            if (idx < 0) return s;
            const targetIdx = cmd.direction === 'up' ? idx - 1 : idx + 1;
            if (targetIdx < 0 || targetIdx >= s.items.length) return s;
            const next = [...s.items];
            const [moved] = next.splice(idx, 1);
            next.splice(targetIdx, 0, moved);
            return { ...s, updatedAt: Date.now(), items: next };
          })
        );
        break;
      case 'UPSERT_OUTLINE':
        setEmetOutlines((prev) => {
          const exists = prev.some((o) => o.id === cmd.outline.id);
          return exists
            ? prev.map((o) => (o.id === cmd.outline.id ? cmd.outline : o))
            : [cmd.outline, ...prev];
        });
        break;
      case 'DELETE_OUTLINE':
        setEmetOutlines((prev) => prev.filter((o) => o.id !== cmd.outlineId));
        break;
      case 'UPSERT_NOTICE':
        setNotices((prev) => {
          const exists = prev.some((n) => n.id === cmd.notice.id);
          return exists
            ? prev.map((n) => (n.id === cmd.notice.id ? cmd.notice : n))
            : [cmd.notice, ...prev];
        });
        break;
      case 'DELETE_NOTICE':
        setNotices((prev) => prev.filter((n) => n.id !== cmd.noticeId));
        break;
      case 'DELETE_MEDIA':
        void handleDeletePresentationMedia(cmd.mediaId);
        break;
      case 'UPDATE_PIX_CONFIG':
        setPixConfig((prev) => ({ ...prev, ...cmd.config }));
        break;
      case 'UPDATE_INSTAGRAM_CONFIG':
        setInstagramConfig((prev) => ({ ...prev, ...cmd.config }));
        break;
      case 'UPSERT_CUSTOM_THEME':
        setCustomThemes((prev) => {
          const exists = prev.some((t) => t.id === cmd.theme.id);
          return exists
            ? prev.map((t) => (t.id === cmd.theme.id ? cmd.theme : t))
            : [cmd.theme, ...prev];
        });
        break;
      case 'DELETE_CUSTOM_THEME':
        setCustomThemes((prev) => prev.filter((t) => t.id !== cmd.themeId));
        break;
      case 'UPSERT_TEAM_MEMBER':
        setTeamMembers((prev) => {
          const exists = prev.some((m) => m.id === cmd.member.id);
          return exists
            ? prev.map((m) => (m.id === cmd.member.id ? cmd.member : m))
            : [...prev, cmd.member];
        });
        break;
      case 'DELETE_TEAM_MEMBER':
        setTeamMembers((prev) => prev.filter((m) => m.id !== cmd.memberId));
        break;
      case 'UPSERT_SCHEDULE_ROSTER':
        setScheduleRosters((prev) => {
          const exists = prev.some((r) => r.id === cmd.roster.id);
          return exists
            ? prev.map((r) => (r.id === cmd.roster.id ? cmd.roster : r))
            : [cmd.roster, ...prev];
        });
        break;
      case 'DELETE_SCHEDULE_ROSTER':
        setScheduleRosters((prev) => prev.filter((r) => r.id !== cmd.rosterId));
        break;
      case 'STUDIO_UPSERT_ART':
        setStudioCatalog((prev) => {
          const exists = prev.arts.some((a) => a.id === cmd.record.id);
          return {
            ...prev,
            arts: exists
              ? prev.arts.map((a) => (a.id === cmd.record.id ? cmd.record : a))
              : [cmd.record, ...prev.arts],
          };
        });
        break;
      case 'STUDIO_DELETE_ART':
        setStudioCatalog((prev) => ({
          ...prev,
          arts: prev.arts.filter((a) => a.id !== cmd.artId),
          playlists: prev.playlists.map((pl) => ({
            ...pl,
            draft: {
              ...pl.draft,
              items: pl.draft.items.filter((i) => i.artId !== cmd.artId),
            },
            published: pl.published
              ? {
                  ...pl.published,
                  items: pl.published.items.filter((i) => i.artId !== cmd.artId),
                }
              : null,
          })),
        }));
        break;
      case 'STUDIO_PUBLISH_ART':
        setStudioCatalog((prev) => ({
          ...prev,
          arts: prev.arts.map((a) => (a.id === cmd.artId ? publishArtRecord(a) : a)),
        }));
        break;
      case 'STUDIO_UNPUBLISH_ART':
        setStudioCatalog((prev) => ({
          ...prev,
          arts: prev.arts.map((a) => (a.id === cmd.artId ? unpublishArtRecord(a) : a)),
        }));
        break;
      case 'STUDIO_UPSERT_PLAYLIST':
        setStudioCatalog((prev) => {
          const exists = prev.playlists.some((p) => p.id === cmd.record.id);
          return {
            ...prev,
            playlists: exists
              ? prev.playlists.map((p) => (p.id === cmd.record.id ? cmd.record : p))
              : [cmd.record, ...prev.playlists],
          };
        });
        break;
      case 'STUDIO_DELETE_PLAYLIST':
        setStudioCatalog((prev) => ({
          ...prev,
          playlists: prev.playlists.filter((p) => p.id !== cmd.playlistId),
        }));
        break;
      case 'STUDIO_PROJECT_ART': {
        const rec = studioCatalog.arts.find((a) => a.id === cmd.artId);
        const artToProject = rec ? (cmd.useDraft ? rec.draft : rec.published ?? rec.draft) : null;
        if (artToProject) {
          handleProjectStudioArt(artToProject);
        }
        break;
      }
      case 'STUDIO_SET_ART_916':
        setActiveStudioArt916Id(cmd.artId);
        if (typeof cmd.asOverlay === 'boolean') {
          setActiveStudioArt916AsOverlay(cmd.asOverlay);
        }
        setActiveStudioArt916StartedAt(Date.now());
        break;
      case 'STUDIO_TOGGLE_LOOP':
        if (cmd.op === 'stop') {
          setStudioLoopState((prev) => ({ ...prev, active: false, paused: false, playlistId: null }));
        } else if (cmd.op === 'pause') {
          handleToggleStudioLoopPause();
        } else if (cmd.op === 'prev') {
          handleStepStudioLoop(-1);
        } else if (cmd.op === 'next') {
          handleStepStudioLoop(1);
        } else if (cmd.op === 'start' && cmd.playlistId) {
          const rec = studioCatalog.playlists.find((p) => p.id === cmd.playlistId);
          const pl = rec ? (rec.published ?? rec.draft) : null;
          if (pl) handleStartStudioLoop(pl);
        }
        break;
      case 'STUDIO_UPDATE_BRAND_KIT':
        setStudioBrandKit(cmd.brandKit);
        saveBrandKit(cmd.brandKit);
        break;
    }
  };

  // Keep latest Emet LAN Bridge handlers in a ref so the SSE connection stays persistent
  const emetBridgeHandlerRef = useRef<{
    onOutline: (payload: Record<string, unknown>) => void;
    onVerse: (payload: Record<string, unknown>) => void;
    onSlide: (payload: Record<string, unknown>) => void;
  }>({
    onOutline: () => {},
    onVerse: () => {},
    onSlide: () => {},
  });

  const ensureOperatorRemotePin = useCallback(async (): Promise<string> => {
    if (operatorRemotePinRef.current) return operatorRemotePinRef.current;
    try {
      const resp = await fetch('/api/remote/info');
      if (!resp.ok) return '';
      const data = (await resp.json()) as { pin?: string };
      if (data.pin) {
        operatorRemotePinRef.current = data.pin;
        setOperatorRemotePin(data.pin);
        return data.pin;
      }
    } catch {
      // ignore transient errors
    }
    return '';
  }, []);

  const inFlightRemoteMediaIdsRef = useRef<Set<string>>(new Set());
  const remoteMediaImportRef = useRef<
    (payload: {
      id: string;
      name: string;
      mimeType: string;
      kind: 'image' | 'video';
      target: 'presentation' | 'background';
      autoProject: boolean;
    }) => Promise<void>
  >(async () => {});

  remoteMediaImportRef.current = async (payload) => {
    if (!payload?.id || inFlightRemoteMediaIdsRef.current.has(payload.id)) return;
    inFlightRemoteMediaIdsRef.current.add(payload.id);
    try {
      const pin = await ensureOperatorRemotePin();
      const qs = pin ? `?pin=${encodeURIComponent(pin)}` : '';
      const resp = await fetch(`/api/remote/media/${encodeURIComponent(payload.id)}${qs}`);
      if (!resp.ok) {
        inFlightRemoteMediaIdsRef.current.delete(payload.id);
        showOperatorToast('error', 'Não foi possível baixar a mídia enviada pelo celular.');
        return;
      }
      const blob = await resp.blob();
      const mimeType =
        payload.mimeType || blob.type || (payload.kind === 'video' ? 'video/mp4' : 'image/jpeg');
      const file = new File([blob], payload.name || 'midia', { type: mimeType });

      // Always store in the unified media library so it appears everywhere
      const saved = await savePresentationMediaFile(file);
      setPresentationMedia((prev) => [saved, ...prev]);

      if (payload.target === 'background') {
        if (payload.autoProject) {
          handleUpdateSettings({ customMediaId: saved.id });
        }
        showOperatorToast('success', `Mídia "${saved.name}" recebida do celular.`);
      } else {
        if (payload.autoProject) {
          handleProjectMedia(saved);
        }
        showOperatorToast('success', `Mídia "${saved.name}" recebida do celular.`);
      }

      await fetch(`/api/remote/media/${encodeURIComponent(payload.id)}${qs}`, {
        method: 'DELETE',
      }).catch(() => {});
    } catch {
      inFlightRemoteMediaIdsRef.current.delete(payload.id);
      showOperatorToast('error', 'Erro de conexão ao importar mídia do celular.');
    }
  };

  // Sync compact JPEG thumbnails to the remote server so phones see real PC media & sermon slide previews
  useEffect(() => {
    if (!operatorRemotePin || (unifiedMediaItems.length === 0 && sermonDecks.length === 0)) return;
    let cancelled = false;

    const candidates: Array<{ id: string; kind: 'image' | 'video' }> = [
      ...unifiedMediaItems.map((item) => ({ id: item.id, kind: item.kind })),
      ...sermonDecks
        .map((deck) => deck.slides[0]?.mediaId ?? null)
        .filter((id): id is string => Boolean(id))
        .map((id) => ({ id, kind: 'image' as const })),
    ];

    const syncMissingThumbs = async () => {
      for (const item of candidates) {
        if (cancelled) break;
        if (syncedThumbIdsRef.current.has(item.id)) continue;
        syncedThumbIdsRef.current.add(item.id);
        try {
          const dataUrl = await generateMediaThumbnailDataUrl(item.id, item.kind);
          if (!dataUrl || cancelled) {
            syncedThumbIdsRef.current.delete(item.id);
            continue;
          }
          const resp = await fetch(
            `/api/remote/media-thumb/${encodeURIComponent(item.id)}?pin=${encodeURIComponent(operatorRemotePin)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ dataUrl }),
            }
          );
          if (!resp.ok) {
            syncedThumbIdsRef.current.delete(item.id);
            continue;
          }
          if (!cancelled) {
            setThumbReadyIds((prev) => {
              if (prev.has(item.id)) return prev;
              const next = new Set(prev);
              next.add(item.id);
              return next;
            });
          }
        } catch {
          syncedThumbIdsRef.current.delete(item.id);
        }
      }
    };

    void syncMissingThumbs();
    return () => {
      cancelled = true;
    };
  }, [operatorRemotePin, unifiedMediaItems, sermonDecks]);

  // Subscribe as operator to receive Wi-Fi Mobile Remote commands, presence updates, camera status, and Emet LAN Bridge events
  useEffect(() => {
    void fetch('/api/camera/status')
      .then((resp) => (resp.ok ? resp.json() : null))
      .then((status: CameraFeedStatus | null) => {
        if (status && typeof status.active === 'boolean') {
          setCameraFeedStatus(status);
        }
      })
      .catch(() => {});

    const drainPendingRemoteMedia = async () => {
      const pin = await ensureOperatorRemotePin();
      const qs = pin ? `?pin=${encodeURIComponent(pin)}` : '';
      void fetch(`/api/remote/media/pending${qs}`)
        .then((resp) => (resp.ok ? resp.json() : null))
        .then(
          (
            data: {
              items?: Array<{
                id: string;
                name: string;
                mimeType: string;
                kind: 'image' | 'video';
                target: 'presentation' | 'background';
                autoProject: boolean;
              }>;
            } | null
          ) => {
            for (const item of data?.items ?? []) {
              void remoteMediaImportRef.current(item);
            }
          }
        )
        .catch(() => {});
    };

    void ensureOperatorRemotePin().then(() => {
      void drainPendingRemoteMedia();
    });

    const es = new EventSource('/api/remote/events?role=operator');
    const inFlightAssetUploads = new Set<string>();
    let lastFullWorkspacePushAt = 0;
    const pushAllWorkspaceSlicesCoalesced = () => {
      const now = Date.now();
      if (now - lastFullWorkspacePushAt < 1200) return;
      lastFullWorkspacePushAt = now;
      publishAllWorkspaceSlicesRef.current();
    };

    es.onopen = () => {
      publishRemoteSnapshot(remoteSnapshotRef.current);
      pushAllWorkspaceSlicesCoalesced();
      if (stagePayloadRef.current) {
        publishStagePayload(stagePayloadRef.current);
      }
      void drainPendingRemoteMedia();
    };

    es.addEventListener('operator_pin', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as { pin?: string };
        if (data.pin) {
          operatorRemotePinRef.current = data.pin;
          setOperatorRemotePin(data.pin);
          void drainPendingRemoteMedia();
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('presence', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          connectedRemotes?: number;
        };
        if (typeof data.connectedRemotes === 'number') {
          setConnectedRemotes(data.connectedRemotes);
          if (data.connectedRemotes > 0) {
            publishRemoteSnapshot(remoteSnapshotRef.current);
            pushAllWorkspaceSlicesCoalesced();
          }
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('asset_requested', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as { id?: string };
        const assetId = typeof data?.id === 'string' ? data.id.trim() : '';
        if (!assetId || inFlightAssetUploads.has(assetId)) return;
        inFlightAssetUploads.add(assetId);
        void (async () => {
          try {
            const blob = await loadMediaBlob(assetId);
            if (!blob) return;
            await fetch(`/api/remote/media-asset/${encodeURIComponent(assetId)}`, {
              method: 'POST',
              headers: {
                'Content-Type': blob.type || 'application/octet-stream',
              },
              body: blob,
            });
          } finally {
            inFlightAssetUploads.delete(assetId);
          }
        })().catch(() => {
          // ignore transient upload errors
        });
      } catch {
        // ignore
      }
    });

    es.addEventListener('stage_presence', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          connectedStageScreens?: number;
        };
        if (typeof data.connectedStageScreens === 'number') {
          setConnectedStageScreens(data.connectedStageScreens);
          if (data.connectedStageScreens > 0 && stagePayloadRef.current) {
            publishStagePayload(stagePayloadRef.current);
          }
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('camera_status', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as CameraFeedStatus;
        if (data && typeof data.active === 'boolean') {
          setCameraFeedStatus(data);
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

    es.addEventListener('stage_transpose', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as {
          songId?: string;
          semitones?: number;
          preferFlats?: boolean;
        };
        if (typeof payload.songId === 'string' && Number.isInteger(payload.semitones)) {
          stageTransposeHandlerRef.current(payload.songId, payload.semitones, payload.preferFlats);
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('stage_auto_listen', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as {
          enabled?: boolean;
          toggle?: boolean;
        };
        stageAutoListenHandlerRef.current(payload);
      } catch {
        // ignore
      }
    });

    es.addEventListener('stage_verse_action', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as {
          action: 'preview' | 'project' | 'dismiss';
          verse?: {
            id?: string;
            bookId: number;
            chapter: number;
            startVerse: number;
            endVerse?: number;
            translation: string;
            sourceTranslation?: string;
            text?: string;
          };
        };
        if (payload && payload.action) {
          stageVerseActionHandlerRef.current(payload);
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('emet_outline', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as Record<string, unknown>;
        emetBridgeHandlerRef.current.onOutline(payload);
      } catch {
        // ignore
      }
    });

    es.addEventListener('emet_verse', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as Record<string, unknown>;
        emetBridgeHandlerRef.current.onVerse(payload);
      } catch {
        // ignore
      }
    });

    es.addEventListener('emet_slide', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as Record<string, unknown>;
        emetBridgeHandlerRef.current.onSlide(payload);
      } catch {
        // ignore
      }
    });

    es.addEventListener('emet_auth_state', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as {
          operatorKey?: string;
          pending?: EmetPairRequest[];
          authorized?: EmetAuthorizedDevice[];
        };
        if (typeof payload.operatorKey === 'string' && payload.operatorKey) {
          setEmetOperatorKey(payload.operatorKey);
        }
        if (Array.isArray(payload.pending)) {
          setEmetPendingRequests(payload.pending);
        }
        if (Array.isArray(payload.authorized)) {
          setEmetAuthorizedClients(payload.authorized);
        }
      } catch {
        // ignore
      }
    });

    const handleBackupSse = (event: Event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as Omit<
          IncomingBackupSseEvent,
          'eventSeq'
        >;
        if (data && typeof data.sessionId === 'string' && typeof data.status === 'string') {
          backupEventSeqRef.current += 1;
          setLastBackupEvent({ ...data, eventSeq: backupEventSeqRef.current });
        }
      } catch {
        // ignore
      }
    };
    es.addEventListener('backup_status', handleBackupSse);
    es.addEventListener('backup_received', handleBackupSse);

    es.addEventListener('media_uploaded', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          id: string;
          name: string;
          mimeType: string;
          kind: 'image' | 'video';
          target: 'presentation' | 'background';
          autoProject: boolean;
        };
        if (data && typeof data.id === 'string') {
          void remoteMediaImportRef.current(data);
        }
      } catch {
        // ignore
      }
    });

    return () => {
      es.close();
    };
  }, [publishRemoteSnapshot, publishStagePayload]);

  // Global keyboard shortcuts for fast live worship operation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Never intercept typing/navigation when a separate fullscreen module (Emet PC / Estúdio) is focused
      if (activeApp !== 'lumina') return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape' && features.shortcuts.escapeClose) {
        if (inlineFullscreen) {
          e.preventDefault();
          setInlineFullscreen(false);
          return;
        }
        if (showQuickCommand) {
          e.preventDefault();
          setShowQuickCommand(false);
          return;
        }
        if (showQuickLowerThird) {
          e.preventDefault();
          setShowQuickLowerThird(false);
          return;
        }
        if (showShortcutsHelp) {
          e.preventDefault();
          setShowShortcutsHelp(false);
          return;
        }
        if (showOnlineModal) {
          e.preventDefault();
          setShowOnlineModal(false);
          return;
        }
        if (showRemoteModal) {
          e.preventDefault();
          setShowRemoteModal(false);
          return;
        }
        if (showStageQrModal) {
          e.preventDefault();
          setShowStageQrModal(false);
          return;
        }
        if (shareServiceId !== null) {
          e.preventDefault();
          setShareServiceId(null);
          return;
        }
        if (pendingEmetDraft !== null) {
          e.preventDefault();
          setPendingEmetDraft(null);
          return;
        }
        if (editingSong !== undefined) {
          e.preventDefault();
          setEditingSong(undefined);
          return;
        }
        if (showNotificationsAdmin) {
          e.preventDefault();
          setShowNotificationsAdmin(false);
          return;
        }
        if (notificationModalState.open) {
          e.preventDefault();
          setNotificationModalState((prev) => ({ ...prev, open: false }));
          return;
        }
        if (document.fullscreenElement) {
          e.preventDefault();
          void document.exitFullscreen().catch(() => {});
          return;
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setShowNotificationsAdmin((v) => !v);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (features.shortcuts.quickCommand) {
          e.preventDefault();
          setShowQuickCommand((v) => !v);
        }
        return;
      }

      if (features.shortcuts.tabSwitching && e.altKey && e.key === '1' && features.tabs.songs) {
        e.preventDefault();
        setActiveTab('songs');
        return;
      }

      if (features.shortcuts.tabSwitching && e.altKey && e.key === '2' && features.tabs.bible) {
        e.preventDefault();
        setActiveTab('bible');
        return;
      }

      if (
        isTyping ||
        showOnlineModal ||
        showRemoteModal ||
        showStageQrModal ||
        showQuickCommand ||
        showQuickLowerThird ||
        showShortcutsHelp ||
        showOnboarding ||
        whatsNewState.open ||
        notificationModalState.open ||
        showNotificationsAdmin ||
        shareServiceId !== null ||
        pendingEmetDraft !== null ||
        editingSong !== undefined
      ) {
        return;
      }

      if (e.key === 'F5' && features.shortcuts.projectorToggle) {
        e.preventDefault();
        handleToggleQuickProjector();
        return;
      }

      if (features.shortcuts.shortcutsHelp && e.key === '?') {
        e.preventDefault();
        setShowShortcutsHelp((v) => !v);
        return;
      }

      if (features.shortcuts.jumpSection && e.altKey && /^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey) {
        const current = liveStateRef.current.content;
        if (current.kind === 'song') {
          const song = songs.find((s) => s.id === current.songId);
          if (song) {
            const sectionFirstIndices: number[] = [];
            const seenSections = new Set<string>();
            song.slides.forEach((sl, idx) => {
              const key = (sl.section?.trim() || `Slide ${idx + 1}`).toLowerCase();
              if (!seenSections.has(key)) {
                seenSections.add(key);
                sectionFirstIndices.push(idx);
              }
            });
            const targetSlideIdx = sectionFirstIndices[Number(e.key) - 1];
            if (targetSlideIdx !== undefined) {
              e.preventDefault();
              handleProjectSlide(song, targetSlideIdx);
              return;
            }
          }
        }
      }

      if (features.shortcuts.jumpSlide && /^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleJumpCue(Number(e.key) - 1);
        return;
      }

      if (
        features.shortcuts.pixOverlay &&
        e.key.toLowerCase() === 'p' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        pixConfig.pixKey.trim()
      ) {
        e.preventDefault();
        remoteCommandHandlerRef.current({ action: 'PROJECT_PIX' });
        return;
      }

      if (features.shortcuts.slideNavigation && (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
        e.preventDefault();
        handleStepSlide(1);
      } else if (features.shortcuts.slideNavigation && (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp')) {
        e.preventDefault();
        handleStepSlide(-1);
      } else if (features.shortcuts.blackout && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        commitLiveState((prev) => ({ ...prev, blackout: !prev.blackout }));
      } else if (features.shortcuts.clearText && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        commitLiveState((prev) => ({ ...prev, clearText: !prev.clearText }));
      } else if (features.shortcuts.logoMode && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setCarouselActive(false);
        commitLiveState((prev) => ({
          ...prev,
          logoMode: !prev.logoMode,
          blackout: false,
          clearText: false,
          countdown: { ...prev.countdown, active: false },
        }));
      } else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleToggleFreeze();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleStepSlide,
    handleJumpCue,
    handleProjectSlide,
    handleToggleQuickProjector,
    handleToggleFreeze,
    songs,
    pixConfig.pixKey,
    commitLiveState,
    features.tabs.songs,
    features.tabs.bible,
    features.shortcuts,
    showOnlineModal,
    showRemoteModal,
    showStageQrModal,
    showQuickCommand,
    showQuickLowerThird,
    showShortcutsHelp,
    showOnboarding,
    whatsNewState.open,
    notificationModalState.open,
    showNotificationsAdmin,
    shareServiceId,
    pendingEmetDraft,
    editingSong,
    inlineFullscreen,
    activeApp,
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
    const cleanSlideText = sanitizeProjectionSlideText(newText) || newText.trim();
    let updatedSong: Song | null = null;
    setSongs((prev) =>
      prev.map((song) => {
        if (song.id !== songId) return song;
        const nextSlides = song.slides.map((sl) => {
          if (sl.id !== slideId) return sl;
          const nextLines = cleanSlideText.replace(/\r\n/g, '\n').split('\n');
          const nextChordLines =
            sl.chordLines && sl.chordLines.length === nextLines.length
              ? sl.chordLines.map((pair, idx) => ({ ...pair, lyric: nextLines[idx] ?? pair.lyric }))
              : sl.chordLines;
          return { ...sl, text: cleanSlideText, chordLines: nextChordLines };
        });
        const nextSong: Song = {
          ...song,
          updatedAt: Date.now(),
          sourceLyrics: serializeSlidesToCanonicalLyrics(nextSlides),
          slides: nextSlides,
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
                  allSlides: targetSong.slides,
                }
              : prev.content,
        }));
      }
    }
  };

  // Global musician-driven transposition (invoked exclusively by Musicians Stage Return via SSE / BroadcastChannel)
  const handleGlobalStageTranspose = useCallback(
    (songId: string, semitones: number, preferFlats?: boolean) => {
      const clamped = Math.max(-11, Math.min(11, Math.round(semitones)));

      setSongs((prev) =>
        prev.map((song) =>
          song.id === songId ? transposeSongChords(song, clamped, preferFlats) : song
        )
      );

      commitLiveState((prev) => {
        if (prev.content.kind !== 'song' || prev.content.songId !== songId) return prev;
        const baseKey = prev.content.originalKey ?? prev.content.musicalKey;
        const nextFlats =
          preferFlats !== undefined
            ? preferFlats
            : prev.content.preferFlats ?? Boolean(baseKey?.includes('b'));
        const nextKey = baseKey
          ? transposeMusicalKey(baseKey, clamped, nextFlats)
          : prev.content.musicalKey;

        return {
          ...prev,
          content: {
            ...prev.content,
            musicalKey: nextKey,
            originalKey: baseKey,
            transposeSemitones: clamped,
            preferFlats: nextFlats,
          },
        };
      });
    },
    [commitLiveState]
  );

  stageTransposeHandlerRef.current = handleGlobalStageTranspose;

  const handleUpdateSongVisuals = (
    songId: string,
    patch: {
      themeId?: string;
      customMediaId?: string | null;
      typographyStyle?: TypographyStyle;
      dmxSceneId?: string | undefined;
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
          ...('dmxSceneId' in patch ? { dmxSceneId: patch.dmxSceneId } : {}),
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
      if (
        dmxEnabled &&
        'dmxSceneId' in patch &&
        patch.dmxSceneId &&
        !liveState.blackout &&
        !liveState.logoMode
      ) {
        handleTriggerDmxScene(patch.dmxSceneId);
      }
    }
  };

  const handleReorderSlides = (songId: string, fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    let updatedSong: Song | null = null;
    setSongs((prev) =>
      prev.map((song) => {
        if (song.id !== songId) return song;
        const copy = [...song.slides];
        if (fromIndex < 0 || fromIndex >= copy.length || toIndex < 0 || toIndex >= copy.length) {
          return song;
        }
        const [moved] = copy.splice(fromIndex, 1);
        copy.splice(toIndex, 0, moved);
        updatedSong = {
          ...song,
          slides: copy,
          sourceLyrics: serializeSlidesToCanonicalLyrics(copy),
          updatedAt: Date.now(),
        };
        return updatedSong;
      })
    );
    if (updatedSong && liveState.content.kind === 'song' && liveState.content.songId === songId) {
      const target = updatedSong as Song;
      const liveId = liveState.content.slide.id;
      const newIdx = Math.max(0, target.slides.findIndex((s) => s.id === liveId));
      handleProjectSlide(target, newIdx);
    }
  };

  const handleDuplicateSlide = (songId: string, slideId: string) => {
    setSongs((prev) =>
      prev.map((song) => {
        if (song.id !== songId) return song;
        const idx = song.slides.findIndex((s) => s.id === slideId);
        if (idx < 0) return song;
        const src = song.slides[idx];
        const copy = [...song.slides];
        copy.splice(idx + 1, 0, {
          ...src,
          id: `${src.id}-dup-${Date.now().toString(36)}`,
        });
        return {
          ...song,
          slides: copy,
          sourceLyrics: serializeSlidesToCanonicalLyrics(copy),
          updatedAt: Date.now(),
        };
      })
    );
  };

  const handleDeleteSlide = (songId: string, slideId: string) => {
    setSongs((prev) =>
      prev.map((song) => {
        if (song.id !== songId || song.slides.length <= 1) return song;
        const nextSlides = song.slides.filter((s) => s.id !== slideId);
        return {
          ...song,
          slides: nextSlides,
          sourceLyrics: serializeSlidesToCanonicalLyrics(nextSlides),
          updatedAt: Date.now(),
        };
      })
    );
  };

  const handleAddSlide = (songId: string, section = 'Estrofe') => {
    const newId = `sl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    setSongs((prev) =>
      prev.map((song) => {
        if (song.id !== songId) return song;
        const nextSlides = [
          ...song.slides,
          {
            id: newId,
            section: section.trim() || `Slide ${song.slides.length + 1}`,
            text: 'Digite a letra deste slide...',
          },
        ];
        return {
          ...song,
          updatedAt: Date.now(),
          sourceLyrics: serializeSlidesToCanonicalLyrics(nextSlides),
          slides: nextSlides,
        };
      })
    );
    return newId;
  };

  const handleRegroupSong = (songId: string, density: SongSlideDensity) => {
    const target = songs.find((s) => s.id === songId);
    if (!target) return;
    const prevCount = target.slides.length;
    const canonicalSource = target.sourceLyrics?.trim()
      ? target.sourceLyrics
      : serializeSlidesToCanonicalLyrics(target.slides);
    const nextSlides = regroupSongSlides(target.slides, density, canonicalSource);
    if (nextSlides.length === 0) return;

    const updatedSong: Song = {
      ...target,
      slideDensity: density,
      sourceLyrics: canonicalSource,
      slides: nextSlides,
      updatedAt: Date.now(),
    };
    setSongs((prev) => prev.map((song) => (song.id === songId ? updatedSong : song)));

    const modeLabel =
      density === 'short' ? '1 linha' : density === 'full' ? 'Bloco (4)' : '2–3 linhas';
    if (nextSlides.length !== prevCount || target.slideDensity !== density) {
      showOperatorToast(
        'success',
        `Slides reorganizados (${modeLabel}): ${prevCount} → ${nextSlides.length} slides.`
      );
    } else {
      showOperatorToast(
        'info',
        `Esta música já está organizada em "${modeLabel}" (${nextSlides.length} slides).`
      );
    }

    if (liveState.content.kind === 'song' && liveState.content.songId === songId) {
      const liveFirstLine = liveState.content.slide.text.split('\n')[0]?.trim().toLowerCase() ?? '';
      const matchIdx = nextSlides.findIndex((sl) =>
        liveFirstLine ? sl.text.toLowerCase().includes(liveFirstLine) : false
      );
      handleProjectSlide(updatedSong, matchIdx >= 0 ? matchIdx : 0);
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

  const handleUpdateServiceMeta = (
    serviceId: string,
    patch: { name?: string; date?: string; notes?: string }
  ) => {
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
  const backupSnapshot = useMemo<LiveWorkspaceBackupSnapshot>(
    () => ({
      songs,
      services,
      notices,
      pixConfig,
      emetOutlines,
      teamMembers,
      scheduleRosters,
      dmxConfig,
      favorites,
      customMedia,
      presentationMedia,
      sermonDecks,
      churchSettings: {
        themeId: liveState.settings.themeId,
        customMediaId: liveState.settings.customMediaId,
        bibleThemeId: liveState.settings.bibleThemeId ?? DEFAULT_BIBLE_THEME_ID,
        bibleCustomMediaId: liveState.settings.bibleCustomMediaId ?? null,
        motionSpeed: liveState.settings.motionSpeed,
        scrimOpacity: liveState.settings.scrimOpacity,
        fontScale: liveState.settings.fontScale,
        verticalPosition: liveState.settings.verticalPosition,
        textShadowStrength: liveState.settings.textShadowStrength,
        autoSplitLongVerses: liveState.settings.autoSplitLongVerses,
        typographyStyle: liveState.settings.typographyStyle,
        churchName: liveState.settings.churchName,
        churchSubtitle: liveState.settings.churchSubtitle,
        churchLogoId: liveState.settings.churchLogoId,
        showChurchNameWithLogo: liveState.settings.showChurchNameWithLogo,
        logoWatermark: liveState.settings.logoWatermark,
      },
      basicModeConfig,
    }),
    [
      songs,
      services,
      notices,
      pixConfig,
      emetOutlines,
      teamMembers,
      scheduleRosters,
      dmxConfig,
      favorites,
      customMedia,
      presentationMedia,
      sermonDecks,
      liveState.settings,
      basicModeConfig,
    ]
  );

  const handleApplyRestoredBackup = useCallback(
    (result: RestoredBackupResult) => {
      setSongs(result.songs);
      setSelectedSongId((prev) =>
        result.songs.some((s) => s.id === prev) ? prev : (result.songs[0]?.id ?? '')
      );
      setServices(result.services);
      setActiveServiceId((prev) =>
        result.services.some((s) => s.id === prev) ? prev : (result.services[0]?.id ?? '')
      );
      setNotices(result.notices);
      setCarouselNoticeIds(result.notices.map((n) => n.id));
      setPixConfig(result.pixConfig);
      setEmetOutlines(result.emetOutlines);
      setStudioCatalog(loadStudioCatalog());
      setSelectedOutlineId((prev) =>
        result.emetOutlines.some((o) => o.id === prev)
          ? prev
          : (result.emetOutlines[0]?.id ?? null)
      );
      setTeamMembers(result.teamMembers);
      setScheduleRosters(result.scheduleRosters);
      setDmxConfig(result.dmxConfig);

      setCustomMedia(result.customMedia);
      saveCustomMediaMeta(result.customMedia);
      setPresentationMedia(result.presentationMedia);
      savePresentationMediaMeta(result.presentationMedia);
      setSermonDecks(result.sermonDecks);
      saveSermonDecks(result.sermonDecks);
      setSelectedDeckId((prev) =>
        result.sermonDecks.some((d) => d.id === prev)
          ? prev
          : (result.sermonDecks[0]?.id ?? null)
      );

      try {
        localStorage.setItem('lumina-worship-favorites-v1', JSON.stringify(result.favorites));
        window.dispatchEvent(
          new CustomEvent('lumina:favorites-updated', { detail: result.favorites })
        );
      } catch {
        // ignore storage quota errors
      }

      if (result.basicModeConfig) {
        const clean = sanitizeBasicModeConfig(result.basicModeConfig);
        setBasicModeConfig(clean);
        saveBasicModeConfig(clean);
      }

      commitLiveState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...result.churchSettings },
      }));
    },
    [commitLiveState]
  );

  const handleExportFullBackup = () => {
    setActiveTab('settings');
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

  const handleProjectInstagram = useCallback(
    (overrideConfig?: InstagramConfig) => {
      setCarouselActive(false);
      const activeConfig = overrideConfig ?? instagramConfig;
      commitLiveState((prev) => ({
        ...prev,
        blackout: false,
        clearText: false,
        logoMode: false,
        countdown: { ...prev.countdown, active: false },
        content: {
          kind: 'instagram',
          config: activeConfig,
        },
      }));
    },
    [commitLiveState, instagramConfig]
  );

  const handleUpdateInstagramConfig = (patch: Partial<InstagramConfig>) => {
    const next = { ...instagramConfig, ...patch };
    setInstagramConfig(next);
    if (liveState.content.kind === 'instagram') {
      commitLiveState((prev) => ({
        ...prev,
        content: { kind: 'instagram', config: next },
      }));
    }
  };

  const handleUseMediaAsBackground = (item: PresentationMediaItem) => {
    const isActive = liveState.settings.customMediaId === item.id;
    handleUpdateSettings({ customMediaId: isActive ? null : item.id });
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
    const inPres = presentationMedia.some((m) => m.id === id);
    const inCustom = customMedia.some((m) => m.id === id);
    if (inPres) {
      const updated = await deletePresentationMediaFile(id);
      setPresentationMedia(updated);
    }
    if (inCustom) {
      const updated = await deleteCustomMediaFile(id);
      setCustomMedia(updated);
    }
    syncedThumbIdsRef.current.delete(id);
    setThumbReadyIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    const pin = operatorRemotePinRef.current;
    if (pin) {
      void fetch(
        `/api/remote/media-thumb/${encodeURIComponent(id)}?pin=${encodeURIComponent(pin)}`,
        { method: 'DELETE' }
      ).catch(() => {});
    }
    if (
      liveState.settings.customMediaId === id ||
      liveState.settings.bibleCustomMediaId === id
    ) {
      handleUpdateSettings({
        ...(liveState.settings.customMediaId === id ? { customMediaId: null } : {}),
        ...(liveState.settings.bibleCustomMediaId === id ? { bibleCustomMediaId: null } : {}),
      });
    }
    if (pixConfig.customBgMediaId === id) {
      handleUpdatePixConfig({ customBgMediaId: null });
    }
    if (instagramConfig.customBgMediaId === id) {
      handleUpdateInstagramConfig({ customBgMediaId: null });
    }
    setSongs((prev) =>
      prev.map((song) =>
        song.customMediaId === id ? { ...song, customMediaId: null } : song
      )
    );
    setServices((prev) =>
      prev.map((svc) => ({
        ...svc,
        items: svc.items.filter((item) => !(item.type === 'media' && item.mediaId === id)),
      }))
    );
  };

  // Sermon Deck handlers
  const handleSermonDeckImported = (deck: SermonDeck) => {
    const updated = addSermonDeck(deck);
    setSermonDecks(updated);
    setSelectedDeckId(deck.id);
  };

  const handleUpdateSermonDeckFit = (deckId: string, fit: MediaFitMode) => {
    const updated = updateSermonDeckMeta(deckId, { fit });
    setSermonDecks(updated);
    if (liveState.content.kind === 'sermon' && liveState.content.deckId === deckId) {
      commitLiveState((prev) =>
        prev.content.kind === 'sermon'
          ? { ...prev, content: { ...prev.content, fit } }
          : prev
      );
    }
  };

  const handleReorderSermonSlides = (deckId: string, fromIndex: number, toIndex: number) => {
    const updated = reorderSermonDeckSlides(deckId, fromIndex, toIndex);
    setSermonDecks(updated);
    const deck = updated.find((d) => d.id === deckId);
    if (deck && liveState.content.kind === 'sermon' && liveState.content.deckId === deckId) {
      const liveMediaId = liveState.content.mediaId;
      const newIdx = Math.max(0, deck.slides.findIndex((s) => s.mediaId === liveMediaId));
      handleProjectSermonSlide(deck, newIdx);
    }
  };

  const handleDeleteSermonDeck = async (deckId: string) => {
    const updated = await deleteSermonDeck(deckId);
    setSermonDecks(updated);
    if (selectedDeckId === deckId) {
      setSelectedDeckId(updated[0]?.id ?? null);
    }
    setServices((prev) =>
      prev.map((svc) => ({
        ...svc,
        items: svc.items.filter((item) => !(item.type === 'sermon' && item.refId === deckId)),
      }))
    );
    if (liveState.content.kind === 'sermon' && liveState.content.deckId === deckId) {
      commitLiveState((prev) => ({ ...prev, content: { kind: 'idle' } }));
    }
  };

  const handleAddSermonDeckToService = (deck: SermonDeck) => {
    mutateActiveServiceItems((prev) => [
      ...prev,
      {
        id: `svc-sermon-${Date.now().toString(36)}`,
        type: 'sermon',
        refId: deck.id,
        label: deck.name,
        subtitle: `${deck.slides.length} slides`,
      },
    ]);
  };

  // Emet Outline handlers
  const handleAddOutlineToService = (outline: EmetOutline) => {
    mutateActiveServiceItems((prev) => [
      ...prev,
      {
        id: `svc-outline-${Date.now().toString(36)}`,
        type: 'outline',
        refId: outline.id,
        label: outline.title,
        subtitle:
          outline.baseScripture ||
          `${outline.blocks.length} blocos · ${outline.translation}`,
      },
    ]);
  };

  const handleConfirmEmetImport = (
    outline: EmetOutline,
    options: { addToService: boolean; projectCoverNow: boolean }
  ) => {
    setEmetOutlines((prev) => [outline, ...prev.filter((o) => o.id !== outline.id)]);
    setSelectedOutlineId(outline.id);
    setPendingEmetDraft(null);
    if (options.addToService) {
      handleAddOutlineToService(outline);
    }
    if (options.projectCoverNow) {
      handleProjectOutlineBlock(outline, 0);
    }
  };

  // Receive outline directly from integrated Emet PC studio into Esboço Emet tab
  const handleSendOutlineFromEmetPc = (
    outline: EmetOutline,
    options: { addToService: boolean; openInLumina: boolean }
  ) => {
    setEmetOutlines((prev) => [outline, ...prev.filter((o) => o.id !== outline.id)]);
    setSelectedOutlineId(outline.id);
    if (options.addToService) {
      handleAddOutlineToService(outline);
    }
    if (options.openInLumina) {
      setActiveTab('emet');
      setActiveApp('lumina');
    }
  };

  // Emet LAN Bridge incoming handlers (over same Wi-Fi via /api/emet/*)
  emetBridgeHandlerRef.current = {
    onOutline: (raw) => {
      const title = String(raw.title ?? '').trim();
      if (!title) return;

      const translation: BibleTranslation = normalizeBibleTranslation(raw.translation, 'NVI');

      const preacher =
        typeof raw.preacher === 'string' && raw.preacher.trim() ? raw.preacher.trim() : undefined;
      const dateLabel =
        typeof raw.dateLabel === 'string' && raw.dateLabel.trim()
          ? raw.dateLabel.trim()
          : undefined;
      const baseScripture =
        typeof raw.baseScripture === 'string' && raw.baseScripture.trim()
          ? raw.baseScripture.trim()
          : undefined;

      const outlineId = `emet-lan-${Date.now().toString(36)}`;
      const rawBlocks = Array.isArray(raw.blocks) ? raw.blocks : [];
      const validKinds = new Set<EmetOutlineBlockKind>(['cover', 'point', 'quote', 'scripture']);
      const normalizedBlocks: EmetOutlineBlock[] = [];

      const resolveRef = (input: unknown): EmetBibleRef | undefined => {
        if (typeof input === 'string' && input.trim()) {
          const fromText = extractBibleReferencesFromText(input, true)[0];
          if (fromText) return fromText;
          const parsed = parseBibleReference(input);
          if (parsed) {
            const book = parsed.book;
            const startVerse = parsed.startVerse ?? 1;
            const endVerse = parsed.endVerse ?? startVerse;
            return {
              id: `ref-${book.id}-${parsed.chapter}-${startVerse}-${endVerse}`,
              label: formatBibleRefLabel(book.name, parsed.chapter, startVerse, endVerse),
              bookId: book.id,
              bookName: book.name,
              abbrev: book.abbrev,
              chapter: parsed.chapter,
              startVerse,
              endVerse,
            };
          }
        }
        if (input && typeof input === 'object') {
          const obj = input as Record<string, unknown>;
          const bookId = Number(obj.bookId);
          const chapter = Number(obj.chapter);
          if (
            Number.isInteger(bookId) &&
            bookId >= 1 &&
            bookId <= 66 &&
            Number.isInteger(chapter) &&
            chapter >= 1
          ) {
            const book = getBibleBookById(bookId);
            const startVerse = Math.max(1, Number(obj.startVerse ?? obj.verse ?? 1) || 1);
            const endVerse = Math.max(startVerse, Number(obj.endVerse ?? startVerse) || startVerse);
            return {
              id: `ref-${bookId}-${chapter}-${startVerse}-${endVerse}`,
              label:
                typeof obj.label === 'string' && obj.label.trim()
                  ? obj.label.trim()
                  : formatBibleRefLabel(book.name, chapter, startVerse, endVerse),
              bookId,
              bookName: book.name,
              abbrev: book.abbrev,
              chapter,
              startVerse,
              endVerse,
            };
          }
        }
        return undefined;
      };

      let pointCounter = 0;
      for (let i = 0; i < rawBlocks.length; i++) {
        const item = rawBlocks[i];
        if (!item || typeof item !== 'object') continue;
        const obj = item as Record<string, unknown>;
        const rawKind = String(obj.kind ?? 'point') as EmetOutlineBlockKind;
        const kind: EmetOutlineBlockKind = validKinds.has(rawKind) ? rawKind : 'point';
        const bibleRef =
          resolveRef(obj.bibleRef ?? obj.reference) ??
          (kind === 'scripture' ? resolveRef(obj.headline) : undefined);

        if (kind === 'point') pointCounter += 1;

        const defaultLabel =
          kind === 'cover'
            ? 'Capa'
            : kind === 'quote'
              ? 'Destaque'
              : kind === 'scripture'
                ? 'Leitura Bíblica'
                : `Ponto ${String(pointCounter).padStart(2, '0')}`;

        const headline = String(obj.headline ?? bibleRef?.label ?? '').trim();
        const body = String(obj.body ?? '').trim();
        if (!headline && !body) continue;

        normalizedBlocks.push({
          id: `${outlineId}-blk-${i}`,
          kind,
          label:
            typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : defaultLabel,
          headline: headline || defaultLabel,
          body,
          stageNotes:
            typeof obj.stageNotes === 'string' && obj.stageNotes.trim()
              ? obj.stageNotes.trim()
              : undefined,
          bibleRef,
        });
      }

      if (!normalizedBlocks.some((b) => b.kind === 'cover')) {
        normalizedBlocks.unshift({
          id: `${outlineId}-cover`,
          kind: 'cover',
          label: 'Capa da Pregação',
          headline: title,
          body: [baseScripture, preacher, dateLabel].filter(Boolean).join(' · '),
        });
      }

      // Collect all cited Bible references (explicit + auto-detected from text)
      const refMap = new Map<string, EmetBibleRef>();
      const pushRef = (r: EmetBibleRef | undefined) => {
        if (!r) return;
        const key = `${r.bookId}:${r.chapter}:${r.startVerse}-${r.endVerse}`;
        if (!refMap.has(key)) refMap.set(key, r);
      };

      if (Array.isArray(raw.references)) {
        for (const r of raw.references) pushRef(resolveRef(r));
      }
      if (baseScripture) {
        for (const r of extractBibleReferencesFromText(baseScripture, true)) pushRef(r);
      }
      for (const b of normalizedBlocks) {
        pushRef(b.bibleRef);
        for (const r of extractBibleReferencesFromText(`${b.headline} ${b.body}`, true)) {
          pushRef(r);
        }
      }

      const newOutline: EmetOutline = {
        id: outlineId,
        title,
        preacher,
        dateLabel,
        baseScripture,
        fileName: 'Emet via Wi-Fi',
        translation,
        blocks: normalizedBlocks,
        references: Array.from(refMap.values()),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      setEmetOutlines((prev) => [newOutline, ...prev]);
      setSelectedOutlineId(newOutline.id);
      setActiveTab('emet');

      if (raw.addToService !== false) {
        handleAddOutlineToService(newOutline);
      }
      if (raw.projectNow === true) {
        handleProjectOutlineBlock(newOutline, 0);
      }
    },

    onVerse: (raw) => {
      const translation: BibleTranslation = normalizeBibleTranslation(raw.translation, 'NVI');
      const rawCustomTranslation = String(raw.translation ?? '').trim().toUpperCase();

      let ref: EmetBibleRef | undefined;
      const bookIdNum = Number(raw.bookId);
      const chapterNum = Number(raw.chapter);

      if (
        Number.isInteger(bookIdNum) &&
        bookIdNum >= 1 &&
        bookIdNum <= 66 &&
        Number.isInteger(chapterNum) &&
        chapterNum >= 1
      ) {
        const book = getBibleBookById(bookIdNum);
        const startVerse = Math.max(1, Number(raw.startVerse ?? raw.verse ?? 1) || 1);
        const endVerse = Math.max(startVerse, Number(raw.endVerse ?? startVerse) || startVerse);
        ref = {
          id: `lan-ref-${bookIdNum}-${chapterNum}-${startVerse}-${endVerse}`,
          label: formatBibleRefLabel(book.name, chapterNum, startVerse, endVerse),
          bookId: bookIdNum,
          bookName: book.name,
          abbrev: book.abbrev,
          chapter: chapterNum,
          startVerse,
          endVerse,
        };
      } else if (typeof raw.reference === 'string' && raw.reference.trim()) {
        const extracted = extractBibleReferencesFromText(raw.reference, true)[0];
        if (extracted) {
          ref = extracted;
        } else {
          const parsed = parseBibleReference(raw.reference);
          if (parsed) {
            const book = parsed.book;
            const startVerse = parsed.startVerse ?? 1;
            const endVerse = parsed.endVerse ?? startVerse;
            ref = {
              id: `lan-ref-${book.id}-${parsed.chapter}-${startVerse}-${endVerse}`,
              label: formatBibleRefLabel(book.name, parsed.chapter, startVerse, endVerse),
              bookId: book.id,
              bookName: book.name,
              abbrev: book.abbrev,
              chapter: parsed.chapter,
              startVerse,
              endVerse,
            };
          }
        }
      }

      const suppliedText = typeof raw.text === 'string' ? raw.text.trim() : '';
      if (ref && suppliedText) {
        handleProjectBible({
          translation: (rawCustomTranslation || translation) as BibleTranslation,
          bookId: ref.bookId,
          bookName: ref.bookName,
          chapter: ref.chapter,
          startVerse: ref.startVerse,
          endVerse: ref.endVerse,
          text: suppliedText,
          nextPreview: typeof raw.nextPreview === 'string' ? raw.nextPreview : null,
        });
        return;
      }

      if (ref) {
        handleProjectEmetBibleRef(ref, translation);
      }
    },

    onSlide: (raw) => {
      const headline = String(raw.headline ?? '').trim();
      if (!headline) return;
      const rawKind = String(raw.blockKind ?? 'point');
      const blockKind: 'cover' | 'point' | 'quote' =
        rawKind === 'cover' || rawKind === 'quote' ? rawKind : 'point';

      setCarouselActive(false);
      commitLiveState((prev) => ({
        ...prev,
        blackout: false,
        clearText: false,
        logoMode: false,
        countdown: { ...prev.countdown, active: false },
        content: {
          kind: 'outline',
          outlineId: 'emet-live',
          outlineTitle:
            typeof raw.outlineTitle === 'string' && raw.outlineTitle.trim()
              ? raw.outlineTitle.trim()
              : 'Emet Ao Vivo',
          preacher:
            typeof raw.preacher === 'string' && raw.preacher.trim()
              ? raw.preacher.trim()
              : undefined,
          blockIndex: 0,
          totalBlocks: 1,
          blockKind,
          label:
            typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim() : 'Esboço Emet',
          headline,
          body: typeof raw.body === 'string' && raw.body.trim() ? raw.body.trim() : undefined,
          stageNotes:
            typeof raw.stageNotes === 'string' && raw.stageNotes.trim()
              ? raw.stageNotes.trim()
              : undefined,
          nextPreview: typeof raw.nextPreview === 'string' ? raw.nextPreview : null,
        },
      }));
    },
  };

  const handleUpdateEmetOutline = (
    outlineId: string,
    updater: (prev: EmetOutline) => EmetOutline
  ) => {
    let nextOutline: EmetOutline | null = null;
    setEmetOutlines((prev) =>
      prev.map((o) => {
        if (o.id !== outlineId) return o;
        const updated = updater(o);
        nextOutline = updated;
        return updated;
      })
    );

    if (
      nextOutline &&
      liveState.content.kind === 'outline' &&
      liveState.content.outlineId === outlineId
    ) {
      const targetOutline = nextOutline as EmetOutline;
      const idx = Math.min(liveState.content.blockIndex, targetOutline.blocks.length - 1);
      if (idx >= 0) {
        handleProjectOutlineBlock(targetOutline, idx);
      }
    }
  };

  const handleDeleteEmetOutline = (outlineId: string) => {
    setEmetOutlines((prev) => {
      const remaining = prev.filter((o) => o.id !== outlineId);
      if (selectedOutlineId === outlineId) {
        setSelectedOutlineId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
    setServices((prev) =>
      prev.map((svc) => ({
        ...svc,
        items: svc.items.filter((item) => !(item.type === 'outline' && item.refId === outlineId)),
      }))
    );
    if (
      (liveState.content.kind === 'outline' && liveState.content.outlineId === outlineId) ||
      (liveState.content.kind === 'bible' && liveState.content.emetContext?.outlineId === outlineId)
    ) {
      commitLiveState((prev) => ({ ...prev, content: { kind: 'idle' } }));
    }
  };

  const handleAuthorizeEmet = async (requestId: string, approved: boolean) => {
    if (!emetOperatorKey || emetAuthBusyId) return;
    setEmetAuthBusyId(requestId);
    try {
      const resp = await fetch('/api/emet/authorize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Operator-Key': emetOperatorKey,
        },
        body: JSON.stringify({ requestId, approved }),
      });
      if (resp.ok) {
        setEmetPendingRequests((prev) => prev.filter((r) => r.requestId !== requestId));
      }
    } finally {
      setEmetAuthBusyId(null);
    }
  };

  const handleRevokeEmet = async (clientId: string) => {
    if (!emetOperatorKey || emetAuthBusyId) return;
    setEmetAuthBusyId(clientId);
    try {
      await fetch('/api/emet/revoke', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Operator-Key': emetOperatorKey,
        },
        body: JSON.stringify({ clientId }),
      });
    } finally {
      setEmetAuthBusyId(null);
    }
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
    } else if (item.type === 'outline') {
      const outline = emetOutlines.find((o) => o.id === item.refId);
      if (outline) {
        setSelectedOutlineId(outline.id);
        handleProjectOutlineBlock(outline, 0);
      }
      setActiveTab('emet');
    } else if (item.type === 'sermon') {
      const deck = sermonDecks.find((d) => d.id === item.refId);
      if (deck) {
        setSelectedDeckId(deck.id);
        handleProjectSermonSlide(deck, 0);
      }
      setActiveTab('media');
    } else if (item.type === 'media') {
      const targetId = item.mediaId ?? item.refId;
      const target =
        presentationMedia.find((m) => m.id === targetId) ??
        (() => {
          const builtIn = getStudioAssetById(targetId);
          return builtIn ? studioAssetToPresentationItem(builtIn) : undefined;
        })();
      if (target) {
        handleProjectMedia(target);
      }
      setActiveTab('media');
    } else if (item.type === 'pix') {
      handleProjectPix();
      setActiveTab('media');
    } else if (item.type === 'studio-art') {
      const art = publishedStudioArts169.find((a) => a.id === item.refId);
      if (art) {
        handleProjectStudioArt(art);
      }
      setActiveTab('media');
    } else if (item.type === 'studio-loop') {
      const pl = publishedStudioLoops169.find((p) => p.id === item.refId);
      if (pl) {
        handleStartStudioLoop(pl);
      }
      setActiveTab('media');
    }
  };

  const handleProjectStudioArt = useCallback(
    (art: StudioArt, loopMeta?: { playlistId: string; playlistName: string; slideIndex: number; totalSlides: number; transition?: StudioArt['transition'] }) => {
      const now = Date.now();
      if (!loopMeta) {
        setStudioLoopState((prev) => (prev.active ? { ...prev, active: false, paused: false, playlistId: null } : prev));
      }
      setLiveState((prev) => ({
        ...prev,
        revision: prev.revision + 1,
        blackout: false,
        clearText: false,
        logoMode: false,
        countdown: { ...prev.countdown, active: false },
        content: {
          kind: 'studio-art',
          artId: art.id,
          art,
          pixConfig,
          instagramConfig,
          playlistId: loopMeta?.playlistId,
          playlistName: loopMeta?.playlistName,
          slideIndex: loopMeta?.slideIndex,
          totalSlides: loopMeta?.totalSlides,
          transition: loopMeta?.transition ?? art.transition,
          startedAt: now,
          nonce: now,
        },
      }));
    },
    [pixConfig, instagramConfig]
  );

  const showStudioLoopIndex = useCallback(
    (playlist: StudioPlaylist, index: number) => {
      const validItems = playlist.items
        .map((it) => ({
          item: it,
          art: publishedStudioArts169.find((a) => a.id === it.artId) ?? null,
        }))
        .filter((x): x is { item: StudioPlaylist['items'][number]; art: StudioArt } => Boolean(x.art));
      if (validItems.length === 0) return false;
      const safeIdx = ((index % validItems.length) + validItems.length) % validItems.length;
      const chosen = validItems[safeIdx];
      handleProjectStudioArt(chosen.art, {
        playlistId: playlist.id,
        playlistName: playlist.name,
        slideIndex: safeIdx,
        totalSlides: validItems.length,
        transition: chosen.item.transition ?? playlist.defaultTransition,
      });
      setStudioLoopState({
        active: true,
        paused: false,
        playlistId: playlist.id,
        playlistName: playlist.name,
        format: playlist.format,
        currentIndex: safeIdx,
        totalItems: validItems.length,
        slideStartedAt: Date.now(),
        durationSec: Math.max(3, chosen.item.durationSec || chosen.art.defaultDurationSec),
      });
      return true;
    },
    [publishedStudioArts169, handleProjectStudioArt]
  );

  const handleStartStudioLoop = useCallback(
    (playlist: StudioPlaylist) => {
      showStudioLoopIndex(playlist, 0);
    },
    [showStudioLoopIndex]
  );

  const handleStepStudioLoop = useCallback(
    (delta: -1 | 1) => {
      if (!studioLoopState.active || !studioLoopState.playlistId) return;
      const pl = publishedStudioLoops169.find((p) => p.id === studioLoopState.playlistId);
      if (!pl) return;
      showStudioLoopIndex(pl, studioLoopState.currentIndex + delta);
    },
    [studioLoopState, publishedStudioLoops169, showStudioLoopIndex]
  );

  const handleToggleStudioLoopPause = useCallback(() => {
    setStudioLoopState((prev) => ({
      ...prev,
      paused: !prev.paused,
      slideStartedAt: prev.paused ? Date.now() : prev.slideStartedAt,
    }));
  }, []);

  // Automatically turn off loop state if operator switches projection away from this loop
  useEffect(() => {
    if (!studioLoopState.active) return;
    if (
      liveState.content.kind !== 'studio-art' ||
      liveState.content.playlistId !== studioLoopState.playlistId
    ) {
      setStudioLoopState((prev) => ({ ...prev, active: false, paused: false, playlistId: null }));
    }
  }, [liveState.content, studioLoopState.active, studioLoopState.playlistId]);

  // Automatic progression timer for published 16:9 Studio loops
  useEffect(() => {
    if (!studioLoopState.active || studioLoopState.paused || !studioLoopState.playlistId) return;
    const pl = publishedStudioLoops169.find((p) => p.id === studioLoopState.playlistId);
    if (!pl) return;
    const timeoutId = window.setTimeout(() => {
      const nextIdx = studioLoopState.currentIndex + 1;
      if (!pl.repeat && nextIdx >= studioLoopState.totalItems) {
        setStudioLoopState((prev) => ({ ...prev, paused: true }));
        return;
      }
      showStudioLoopIndex(pl, nextIdx);
    }, Math.max(3000, studioLoopState.durationSec * 1000));
    return () => window.clearTimeout(timeoutId);
  }, [studioLoopState, publishedStudioLoops169, showStudioLoopIndex]);

  const handleAddStudioArtToService = useCallback(
    (art: StudioArt) => {
      mutateActiveServiceItems((prev) => [
        ...prev,
        {
          id: `svc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          type: 'studio-art',
          refId: art.id,
          label: art.name,
          subtitle: `Arte do Estúdio · 16:9`,
        },
      ]);
    },
    [mutateActiveServiceItems]
  );

  const handleAddStudioLoopToService = useCallback(
    (playlist: StudioPlaylist) => {
      mutateActiveServiceItems((prev) => [
        ...prev,
        {
          id: `svc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          type: 'studio-loop',
          refId: playlist.id,
          label: playlist.name,
          subtitle: `Loop do Estúdio · ${playlist.items.length} artes`,
        },
      ]);
    },
    [mutateActiveServiceItems]
  );

  const openIndependentModule = useCallback(
    (moduleId: DesktopModuleId, options?: { artId?: string }) => {
      if (moduleId === 'studio' && !studioEnabled) return;
      if (moduleId === 'dmx' && !dmxEnabled) return;
      if (moduleId === 'instagram-live' && !igLiveEnabled) return;

      const desktop = typeof window !== 'undefined' ? window.luminaDesktop : undefined;
      if (desktop?.isDesktop && typeof desktop.openModule === 'function') {
        void desktop.openModule(moduleId, options).then((status) => {
          if (status) setOpenDesktopModules(status);
        });
        if (moduleId === 'studio' && options?.artId) {
          postModuleSync({ type: 'studio:open-art', artId: options.artId });
        }
        return;
      }

      // Non-desktop preview fallback: floating minimizable window that never alters Lumina
      if (moduleId === 'studio' && options?.artId) {
        setStudioInitialArtId(options.artId);
      }
      setFallbackModuleWindows((prev) => ({ ...prev, [moduleId]: 'open' }));
      setFocusedFallbackModule(moduleId);
    },
    [studioEnabled, dmxEnabled, igLiveEnabled]
  );

  const minimizeFallbackModule = useCallback((moduleId: DesktopModuleId) => {
    setFallbackModuleWindows((prev) => ({ ...prev, [moduleId]: 'minimized' }));
    setFocusedFallbackModule((curr) => (curr === moduleId ? null : curr));
  }, []);

  const closeFallbackModule = useCallback((moduleId: DesktopModuleId) => {
    setFallbackModuleWindows((prev) => ({ ...prev, [moduleId]: 'closed' }));
    setFocusedFallbackModule((curr) => (curr === moduleId ? null : curr));
  }, []);

  const handleEditInStudio = useCallback(
    (artId?: string) => {
      if (!studioEnabled) return;
      openIndependentModule('studio', artId ? { artId } : undefined);
    },
    [studioEnabled, openIndependentModule]
  );

  // Sync live DMX state, Emet outlines, Studio catalog & commands with independent native module windows
  const moduleSyncRefs = useRef({
    dmxConfig,
    dmxRuntime,
    midiRuntime,
    handleProjectFromEmetPc,
    handleSendOutlineFromEmetPc,
    handleProjectOutlineBlock,
    handleTriggerDmxScene,
    handleToggleDmxBlackout,
    openIndependentModule,
  });
  moduleSyncRefs.current = {
    dmxConfig,
    dmxRuntime,
    midiRuntime,
    handleProjectFromEmetPc,
    handleSendOutlineFromEmetPc,
    handleProjectOutlineBlock,
    handleTriggerDmxScene,
    handleToggleDmxBlackout,
    openIndependentModule,
  };

  const lastSyncedDmxConfigRef = useRef<DmxLightingConfig | null>(null);
  const lastRemoteDmxConfigRef = useRef<DmxLightingConfig | null>(null);

  useEffect(() => {
    if (!openDesktopModules.dmx) {
      lastSyncedDmxConfigRef.current = null;
      return;
    }
    const shouldIncludeConfig =
      dmxConfig !== lastSyncedDmxConfigRef.current && dmxConfig !== lastRemoteDmxConfigRef.current;
    if (shouldIncludeConfig) {
      lastSyncedDmxConfigRef.current = dmxConfig;
    }
    postModuleSync({
      type: 'dmx:state-sync',
      ...(shouldIncludeConfig ? { config: dmxConfig } : {}),
      runtime: dmxRuntime,
      midiRuntime,
    });
  }, [openDesktopModules.dmx, dmxConfig, dmxRuntime, midiRuntime]);

  useEffect(() => {
    if (!openDesktopModules['emet-pc']) return;
    postModuleSync({ type: 'emet:outlines-updated', outlines: emetOutlines });
  }, [openDesktopModules['emet-pc'], emetOutlines]);

  useEffect(() => {
    const unsub = subscribeModuleSync((msg) => {
      const refs = moduleSyncRefs.current;
      switch (msg.type) {
        case 'studio:catalog-updated':
          setStudioCatalog(msg.catalog);
          break;
        case 'studio:media-updated':
          setCustomMedia(loadCustomMediaMeta());
          setPresentationMedia(loadPresentationMediaMeta());
          break;
        case 'emet:project-verse':
          refs.handleProjectFromEmetPc(
            msg.bookId,
            msg.chapter,
            msg.verse,
            msg.text,
            msg.translation
          );
          break;
        case 'emet:send-outline':
          refs.handleSendOutlineFromEmetPc(msg.outline, msg.options);
          break;
        case 'emet:project-outline-block':
          refs.handleProjectOutlineBlock(msg.outline, msg.blockIndex);
          break;
        case 'dmx:request-state':
          postModuleSync({
            type: 'dmx:state-sync',
            config: refs.dmxConfig,
            runtime: refs.dmxRuntime,
            midiRuntime: refs.midiRuntime,
          });
          break;
        case 'dmx:update-config':
          lastRemoteDmxConfigRef.current = msg.config;
          setDmxConfig(msg.config);
          break;
        case 'dmx:trigger-scene':
          refs.handleTriggerDmxScene(msg.sceneId);
          break;
        case 'dmx:toggle-blackout':
          refs.handleToggleDmxBlackout();
          break;
        case 'dmx:flash-hold':
          dmxUsbEngine.holdFlash(msg.buttonId, 2600);
          break;
        case 'dmx:flash-release':
          dmxUsbEngine.releaseFlash(msg.buttonId);
          break;
        case 'dmx:connect-usb':
          void (async () => {
            if (msg.portGranted) {
              const ok = await dmxUsbEngine.reconnectKnownPort(msg.mode, msg.portInfo);
              if (!ok) {
                await dmxUsbEngine.connect(msg.mode);
              }
            } else {
              await dmxUsbEngine.connect(msg.mode);
            }
          })();
          break;
        case 'dmx:disconnect-usb':
          void dmxUsbEngine.disconnect(false);
          break;
        case 'dmx:init-midi':
          void midiEngine.initMidi().then((ok) => {
            if (ok) {
              setDmxConfig((prev) => (prev.midiEnabled ? prev : { ...prev, midiEnabled: true }));
            }
          });
          break;
        case 'dmx:scan-ble':
          void midiEngine.scanAndConnectBluetooth().then((ok) => {
            if (ok) {
              setDmxConfig((prev) => (prev.midiEnabled ? prev : { ...prev, midiEnabled: true }));
            }
          });
          break;
        case 'dmx:select-ble':
          void midiEngine.selectBluetoothScanDevice(msg.deviceId);
          break;
        case 'dmx:cancel-ble':
          void midiEngine.cancelBluetoothScan();
          break;
        case 'dmx:reconnect-ble':
          void midiEngine.tryAutoReconnectBluetooth({ manual: true }).then((ok) => {
            if (ok) {
              setDmxConfig((prev) => (prev.midiEnabled ? prev : { ...prev, midiEnabled: true }));
            }
          });
          break;
        case 'dmx:disconnect-ble':
          midiEngine.disconnectBluetooth();
          break;
        case 'dmx:forget-ble':
          midiEngine.forgetLastBluetoothDevice();
          break;
        case 'dmx:toggle-ble-auto':
          midiEngine.setAutoConnectLastBle(msg.enabled);
          break;
        case 'dmx:toggle-midi':
          setDmxConfig((prev) => ({ ...prev, midiEnabled: msg.enabled }));
          if (msg.enabled) void midiEngine.initMidi();
          break;
        case 'dmx:start-learn':
          midiEngine.startLearn(msg.actionKey, (mapping) => {
            setDmxConfig((prev) => ({
              ...prev,
              midiMappings: {
                ...(prev.midiMappings ?? {}),
                [msg.actionKey]: mapping,
              },
            }));
          });
          break;
        case 'dmx:cancel-learn':
          midiEngine.cancelLearn();
          break;
        case 'dmx:midi-action':
          handleDmxMidiAction(msg.actionId, msg.value);
          break;
        case 'ig:open-phone-qr-https':
          setRemoteModalDefaultHttps(true);
          setShowRemoteModal(true);
          break;
        case 'ig:open-studio':
          refs.openIndependentModule('studio');
          break;
        default:
          break;
      }
    });
    return unsub;
  }, []);

  const handleUpdateServiceItemScene = useCallback(
    (serviceItemId: string, dmxSceneId: string | undefined) => {
      mutateActiveServiceItems((prev) =>
        prev.map((item) => (item.id === serviceItemId ? { ...item, dmxSceneId } : item))
      );
      if (dmxEnabled && dmxSceneId && !liveStateRef.current.blackout && !liveStateRef.current.logoMode) {
        const curSvc = dmxAutomationContextRef.current.activeService;
        const item = curSvc?.items.find((i) => i.id === serviceItemId);
        const c = liveStateRef.current.content;
        const isLiveItem =
          (item?.type === 'song' && c.kind === 'song' && item.refId === c.songId) ||
          (item?.type === 'bible' &&
            c.kind === 'bible' &&
            item.bibleMeta?.bookId === c.bookId &&
            item.bibleMeta?.chapter === c.chapter) ||
          (item?.type === 'outline' && c.kind === 'outline' && item.refId === c.outlineId) ||
          (item?.type === 'sermon' && c.kind === 'sermon' && item.refId === c.deckId) ||
          (item?.type === 'media' && c.kind === 'media' && (item.mediaId ?? item.refId) === c.mediaId) ||
          (item?.type === 'pix' && c.kind === 'pix') ||
          (item?.type === 'notice' && c.kind === 'notice' && item.refId === c.noticeId);
        if (isLiveItem) {
          handleTriggerDmxScene(dmxSceneId);
        }
      }
    },
    [mutateActiveServiceItems, dmxEnabled, handleTriggerDmxScene]
  );

  const [aiDmxModalSongId, setAiDmxModalSongId] = useState<string | null | undefined>(undefined);

  const handlePreviewDmxZoneValues = useCallback(
    (zoneValues: Record<string, DmxRgbwValues>, fadeSeconds: number, masterDimmer: number) => {
      setDmxConfig((prev) => {
        const nextLive = { ...prev.liveValues };
        for (const zone of prev.zones) {
          if (zoneValues[zone.id]) {
            nextLive[zone.id] = { ...zoneValues[zone.id] };
          }
        }
        return {
          ...prev,
          blackout: false,
          activeChaseId: null,
          chasePaused: false,
          chases: prev.chases.map((c) => (c.active ? { ...c, active: false } : c)),
          fadeSeconds,
          masterDimmer,
          liveValues: nextLive,
        };
      });
    },
    []
  );

  const handleApplyAiSongDmxPlan = useCallback(
    (payload: {
      songId: string;
      scenes: DmxScene[];
      sectionScenes: Record<string, string>;
      defaultSceneId: string;
      summary: string;
      estimatedBpm?: number;
    }) => {
      setDmxConfig((prev) => {
        // Keep manual, built-in, and other songs' scenes; replace only prior AI scenes for this song
        const kept = prev.scenes.filter((s) => !(s.aiGenerated && s.songId === payload.songId));
        return {
          ...prev,
          scenes: [...kept, ...payload.scenes],
        };
      });
      setSongs((prev) =>
        prev.map((s) =>
          s.id === payload.songId
            ? {
                ...s,
                dmxSceneId: payload.defaultSceneId,
                dmxSectionScenes: payload.sectionScenes,
                dmxAiSummary: payload.summary,
                ...(payload.estimatedBpm && !s.bpm ? { bpm: payload.estimatedBpm } : {}),
                updatedAt: Date.now(),
              }
            : s
        )
      );
      if (dmxEnabled && !liveStateRef.current.blackout && !liveStateRef.current.logoMode) {
        const c = liveStateRef.current.content;
        if (c.kind === 'song' && c.songId === payload.songId) {
          const targetId =
            resolveSongSectionSceneId(
              { dmxSceneId: payload.defaultSceneId, dmxSectionScenes: payload.sectionScenes },
              c.slide?.section
            ) ?? payload.defaultSceneId;
          // Defer 1 tick so dmxConfig.scenes already holds the newly added scenes
          window.setTimeout(() => handleTriggerDmxScene(targetId), 20);
        }
      }
      showOperatorToast(
        'success',
        `${payload.scenes.length} cenas DMX criadas e vinculadas à música!`
      );
    },
    [dmxEnabled, handleTriggerDmxScene]
  );

  const handleClearSongAiScenes = useCallback((songId: string) => {
    setDmxConfig((prev) => {
      const removedIds = new Set(
        prev.scenes.filter((s) => s.aiGenerated && s.songId === songId).map((s) => s.id)
      );
      if (removedIds.size === 0) return prev;
      return {
        ...prev,
        scenes: prev.scenes.filter((s) => !removedIds.has(s.id)),
        activeSceneId:
          prev.activeSceneId && removedIds.has(prev.activeSceneId) ? null : prev.activeSceneId,
      };
    });
    setSongs((prev) =>
      prev.map((s) =>
        s.id === songId
          ? {
              ...s,
              dmxSectionScenes: undefined,
              dmxAiSummary: undefined,
              dmxSceneId: s.dmxSceneId?.startsWith('scene-ai-') ? undefined : s.dmxSceneId,
              updatedAt: Date.now(),
            }
          : s
      )
    );
    showOperatorToast('info', 'Cenas automáticas removidas desta música.');
  }, []);

  const activeService = useMemo(
    () => services.find((s) => s.id === activeServiceId) ?? services[0] ?? null,
    [services, activeServiceId]
  );

  // Unified DMX Worship Automation: triggers only when content/moment changes (never on slide-to-slide stepping)
  // Priority: 1) Active Service Item scene > 2) Song default scene > 3) Automatic Moment Rule > Keep current
  const dmxAutomationContextRef = useRef({
    activeService,
    songs,
    dmxConfig,
  });
  dmxAutomationContextRef.current = { activeService, songs, dmxConfig };

  const liveContentIdentityKey = useMemo(() => {
    const c = liveState.content;
    switch (c.kind) {
      case 'song':
        return `song:${c.songId}`;
      case 'bible':
        return `bible:${c.bookId}:${c.chapter}`;
      case 'outline':
        return `outline:${c.outlineId}`;
      case 'sermon':
        return `sermon:${c.deckId}`;
      case 'notice':
        return `notice:${c.noticeId}`;
      case 'media':
        return `media:${c.mediaId}`;
      case 'pix':
        return 'pix';
      case 'studio-art':
        return `studio:${c.artId}`;
      default:
        return 'idle';
    }
  }, [liveState.content]);

  const prevDmxContentIdentityRef = useRef<string>(liveContentIdentityKey);
  const prevDmxSongSectionKeyRef = useRef<string | null>(null);
  const liveSongSectionKey = useMemo(() => {
    if (liveState.content.kind !== 'song') return null;
    return normalizeDmxSectionKey(liveState.content.slide?.section) ?? 'VERSO';
  }, [liveState.content]);

  useEffect(() => {
    const contentChanged = prevDmxContentIdentityRef.current !== liveContentIdentityKey;
    const sectionChanged =
      liveState.content.kind === 'song' &&
      prevDmxSongSectionKeyRef.current !== liveSongSectionKey;

    if (!contentChanged && !sectionChanged) return;
    if (!dmxEnabled) {
      prevDmxContentIdentityRef.current = liveContentIdentityKey;
      prevDmxSongSectionKeyRef.current = liveSongSectionKey;
      return;
    }
    // Wait until blackout / logoMode clears before marking this content/section as triggered
    if (liveState.blackout || liveState.logoMode) return;
    prevDmxContentIdentityRef.current = liveContentIdentityKey;
    prevDmxSongSectionKeyRef.current = liveSongSectionKey;

    const c = liveState.content;
    if (c.kind === 'idle') return;

    const { activeService: svc, songs: allSongs, dmxConfig: cfg } = dmxAutomationContextRef.current;

    // 0) Per-section live lighting cue switching for songs with AI/section DMX cues
    if (c.kind === 'song') {
      const song = allSongs.find((s) => s.id === c.songId);
      if (song?.dmxSectionScenes && Object.keys(song.dmxSectionScenes).length > 0) {
        const cueSceneId = resolveSongSectionSceneId(song, c.slide?.section);
        if (cueSceneId) {
          handleTriggerDmxScene(cueSceneId);
        }
        return;
      }
      // Within the same song without section cues, never re-trigger on slide stepping
      if (!contentChanged) return;
    }

    const items = svc?.items ?? [];

    // 1) Explicit per-item lighting scene in the active Service Order (always runs when DMX is enabled)
    const matchedItem = items.find((item) => {
      if (item.type === 'song' && c.kind === 'song') return item.refId === c.songId;
      if (item.type === 'bible' && c.kind === 'bible' && item.bibleMeta) {
        return item.bibleMeta.bookId === c.bookId && item.bibleMeta.chapter === c.chapter;
      }
      if (item.type === 'outline' && c.kind === 'outline') return item.refId === c.outlineId;
      if (item.type === 'sermon' && c.kind === 'sermon') return item.refId === c.deckId;
      if (item.type === 'media' && c.kind === 'media') {
        return (item.mediaId ?? item.refId) === c.mediaId;
      }
      if (item.type === 'pix' && c.kind === 'pix') return true;
      if (item.type === 'notice' && c.kind === 'notice') return item.refId === c.noticeId;
      return false;
    });
    if (matchedItem?.dmxSceneId) {
      handleTriggerDmxScene(matchedItem.dmxSceneId);
      return;
    }

    // 2) Explicit song-linked DMX scene (always runs when DMX is enabled, even if general auto-rules are off)
    if (c.kind === 'song') {
      const song = allSongs.find((s) => s.id === c.songId);
      if (song?.dmxSceneId) {
        handleTriggerDmxScene(song.dmxSceneId);
      }
      return;
    }

    // 3) Automatic Moment Rules (requires dmxAutomation toggle)
    if (!features.director.dmxAutomation) return;
    if (c.kind === 'bible' && cfg.bibleSceneId) {
      handleTriggerDmxScene(cfg.bibleSceneId);
    } else if ((c.kind === 'outline' || c.kind === 'sermon') && cfg.sermonSceneId) {
      handleTriggerDmxScene(cfg.sermonSceneId);
    } else if ((c.kind === 'notice' || c.kind === 'pix' || c.kind === 'media') && cfg.noticeSceneId) {
      handleTriggerDmxScene(cfg.noticeSceneId);
    }
  }, [
    liveContentIdentityKey,
    liveSongSectionKey,
    liveState.blackout,
    liveState.logoMode,
    liveState.content,
    dmxEnabled,
    features.director.dmxAutomation,
    handleTriggerDmxScene,
  ]);

  const nextServiceItem = useMemo<ServiceItem | null>(() => {
    const items = activeService?.items ?? [];
    if (items.length === 0) return null;
    const c = liveState.content;
    const currentIdx = items.findIndex((item) => {
      if (item.type === 'song' && c.kind === 'song') return item.refId === c.songId;
      if (item.type === 'bible' && c.kind === 'bible' && item.bibleMeta) {
        return item.bibleMeta.bookId === c.bookId && item.bibleMeta.chapter === c.chapter;
      }
      if (item.type === 'outline' && c.kind === 'outline') return item.refId === c.outlineId;
      if (item.type === 'sermon' && c.kind === 'sermon') return item.refId === c.deckId;
      if (item.type === 'media' && c.kind === 'media') {
        return (item.mediaId ?? item.refId) === c.mediaId;
      }
      if (item.type === 'pix' && c.kind === 'pix') return true;
      return false;
    });
    if (currentIdx < 0) return items[0];
    return items[currentIdx + 1] ?? null;
  }, [activeService, liveState.content]);

  const handleAdvanceNextServiceItem = () => {
    if (!nextServiceItem) return;
    if (nextServiceItem.type === 'song') {
      const song = songs.find((s) => s.id === nextServiceItem.refId);
      if (song) {
        setSelectedSongId(song.id);
        handleProjectSlide(song, 0);
        setActiveTab('songs');
      }
      return;
    }
    if (nextServiceItem.type === 'bible' && nextServiceItem.bibleMeta) {
      const m = nextServiceItem.bibleMeta;
      setBibleJump({
        bookId: m.bookId,
        chapter: m.chapter,
        verse: m.verse,
        translation: m.translation,
      });
      setActiveTab('bible');
      void fetchBibleChapter(m.translation, m.bookId, m.chapter)
        .then((res) => {
          const target = res.verses.find((v) => v.verse === m.verse) ?? res.verses[0];
          if (!target) return;
          const book = getBibleBookById(m.bookId);
          const idx = res.verses.findIndex((v) => v.verse === target.verse);
          const nextV = idx >= 0 ? res.verses[idx + 1] : undefined;
          handleProjectBible({
            translation: m.translation,
            bookId: m.bookId,
            bookName: book.name,
            chapter: m.chapter,
            startVerse: target.verse,
            endVerse: target.verse,
            text: target.text,
            nextPreview: nextV
              ? `${book.abbrev} ${m.chapter}:${nextV.verse} — ${nextV.text}`
              : null,
          });
        })
        .catch(() => {});
      return;
    }
    handleOpenServiceItem(nextServiceItem);
  };

  const handleRecallRecent = (item: RecentHistoryItem) => {
    if (item.kind === 'song') {
      const song = songs.find((s) => s.id === item.songId);
      if (song) {
        handleProjectSlide(song, 0);
        setActiveTab('songs');
      }
      return;
    }

    setBibleJump({
      bookId: item.bookId,
      chapter: item.chapter,
      verse: item.startVerse,
      translation: item.translation,
    });
    setActiveTab('bible');

    void fetchBibleChapter(item.translation, item.bookId, item.chapter)
      .then((res) => {
        const rangeVerses = res.verses.filter(
          (v) => v.verse >= item.startVerse && v.verse <= item.endVerse
        );
        if (rangeVerses.length === 0) return;
        const endIdx = res.verses.findIndex((v) => v.verse === item.endVerse);
        const nextVerse = endIdx >= 0 ? res.verses[endIdx + 1] : undefined;
        const book = getBibleBookById(item.bookId);
        const combinedText =
          rangeVerses.length === 1
            ? rangeVerses[0].text
            : rangeVerses.map((v) => `${v.verse}. ${v.text}`).join(' ');
        handleProjectBible({
          translation: item.translation,
          bookId: item.bookId,
          bookName: item.bookName,
          chapter: item.chapter,
          startVerse: item.startVerse,
          endVerse: item.endVerse,
          text: combinedText,
          nextPreview: nextVerse
            ? `${book.abbrev} ${item.chapter}:${nextVerse.verse} — ${nextVerse.text}`
            : null,
        });
      })
      .catch(() => {
        // BibleWorkspace will handle chapter loading feedback
      });
  };

  const handleToggleAutoSplit = () => {
    const nextValue = !liveStateRef.current.settings.autoSplitLongVerses;
    commitLiveState((prev) => ({
      ...prev,
      settings: { ...prev.settings, autoSplitLongVerses: nextValue },
    }));

    const current = liveStateRef.current.content;
    if (current.kind === 'bible') {
      let followingVersePreview: string | null = null;
      const chapterData = activeBibleChapterRef.current;
      if (
        chapterData &&
        chapterData.bookId === current.bookId &&
        chapterData.chapter === current.chapter
      ) {
        const endIdx = chapterData.verses.findIndex((v) => v.verse === current.endVerse);
        const nextVerse = endIdx >= 0 ? chapterData.verses[endIdx + 1] : undefined;
        if (nextVerse) {
          const book = getBibleBookById(current.bookId);
          followingVersePreview = `${book.abbrev} ${current.chapter}:${nextVerse.verse} — ${nextVerse.text}`;
        }
      }
      handleProjectBible({
        translation: current.translation,
        bookId: current.bookId,
        bookName: current.bookName,
        chapter: current.chapter,
        startVerse: current.startVerse,
        endVerse: current.endVerse,
        text: current.fullText ?? current.text,
        nextPreview: followingVersePreview,
        secondaryTranslation: current.secondaryTranslation,
        secondaryText: current.secondaryFullText ?? current.secondaryText,
        partIndex: 0,
        skipHistory: true,
        overrideAutoSplit: nextValue,
      });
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
    notice: {
      title: string;
      body: string;
      category: NoticeCategory;
      durationSeconds?: number;
    } | null
  ) => {
    const expiresAt =
      notice && notice.durationSeconds && notice.durationSeconds > 0
        ? Date.now() + notice.durationSeconds * 1000
        : null;
    commitLiveState((prev) => ({
      ...prev,
      lowerThird: notice
        ? {
            active: true,
            title: notice.title,
            body: notice.body,
            category: notice.category,
            durationSeconds: notice.durationSeconds,
            expiresAt,
          }
        : { ...prev.lowerThird, active: false, expiresAt: null },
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

  const handleUpdateStageSettings = (patch: Partial<StageDisplaySettings>) => {
    const normalizedPatch: Partial<StageDisplaySettings> = {
      ...patch,
      ...(typeof patch.musiciansFontScale === 'number' && Number.isFinite(patch.musiciansFontScale)
        ? { musiciansFontScale: Math.max(0.65, Math.min(1.6, Number(patch.musiciansFontScale.toFixed(2)))) }
        : {}),
    };
    commitLiveState((prev) => ({
      ...prev,
      stageSettings: { ...prev.stageSettings, ...normalizedPatch },
    }));
  };

  const handleUpdateSettings = (patch: Partial<ProjectionSettings>) => {
    commitLiveState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const stopLocalCamera = useCallback(() => {
    setLocalCameraStream((prev) => {
      if (prev) prev.getTracks().forEach((t) => t.stop());
      return null;
    });
    setLocalCameraActive(false);
    setLocalCameraError(null);
    void fetch('/api/camera/stop?source=local', { method: 'POST', keepalive: true }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!igLiveEnabled && localCameraActive) {
      stopLocalCamera();
    }
  }, [igLiveEnabled, localCameraActive, stopLocalCamera]);

  const startLocalCamera = useCallback(
    async (deviceId?: string): Promise<boolean> => {
      setLocalCameraError(null);
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setLocalCameraError('Acesso à câmera indisponível neste navegador.');
        return false;
      }
      setLocalCameraStarting(true);
      try {
        if (localCameraStream) {
          localCameraStream.getTracks().forEach((t) => t.stop());
        }
        const constraints: MediaTrackConstraints = deviceId
          ? {
              deviceId: { exact: deviceId },
              width: { ideal: 1280 },
              height: { ideal: 720 },
              frameRate: { ideal: 30, max: 60 },
            }
          : {
              width: { ideal: 1280 },
              height: { ideal: 720 },
              frameRate: { ideal: 30, max: 60 },
            };

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: constraints, audio: false });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }

        setLocalCameraStream(stream);
        setLocalCameraActive(true);
        void igLive.refreshDevices();
        return true;
      } catch (err) {
        setLocalCameraActive(false);
        setLocalCameraStream(null);
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setLocalCameraError('Permissão da câmera bloqueada pelo sistema ou navegador.');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setLocalCameraError('Nenhuma webcam ou placa de captura foi detectada neste computador.');
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setLocalCameraError('A câmera está sendo usada por outro programa. Feche-o e tente novamente.');
        } else {
          setLocalCameraError('Não foi possível abrir a câmera do computador.');
        }
        return false;
      } finally {
        setLocalCameraStarting(false);
      }
    },
    [localCameraStream, igLive.refreshDevices]
  );
  startLocalCameraRef.current = startLocalCamera;

  // Broadcast local PC webcam at 30-60 FPS via LAN WebRTC + low-latency MJPEG fallback so Projector & Operator display it smoothly
  useEffect(() => {
    if (!localCameraActive || !localCameraStream) return;
    let cancelled = false;
    let mjpegListeners = 1;
    let rtcConnectedPeers = 0;

    const rtcHandle = startCameraBroadcaster({
      stream: localCameraStream,
      source: 'local',
      label: 'Câmera do PC',
      maxBitrateBps: 3_000_000,
      maxFramerate: 30,
      onStatsChange: (stats) => {
        mjpegListeners = stats.mjpegListeners;
        rtcConnectedPeers = stats.rtcConnectedPeers;
      },
    });

    const video = document.createElement('video');
    video.srcObject = localCameraStream;
    video.muted = true;
    video.playsInline = true;
    void video.play().catch(() => {});

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const frameUrl = `/api/camera/frame?source=local&label=${encodeURIComponent('Câmera do PC')}`;

    const captureBlob = (): Promise<Blob | null> =>
      new Promise((resolve) => {
        if (!ctx || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
          resolve(null);
          return;
        }
        const maxWidth = 960;
        const scale = Math.min(1, maxWidth / video.videoWidth);
        const w = Math.max(2, Math.round(video.videoWidth * scale));
        const h = Math.max(2, Math.round(video.videoHeight * scale));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        ctx.drawImage(video, 0, 0, w, h);
        canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.72);
      });

    const pump = async () => {
      let sentInitialSnapshot = false;
      while (!cancelled) {
        if (sentInitialSnapshot && rtcConnectedPeers > 0 && mjpegListeners === 0) {
          await new Promise((r) => window.setTimeout(r, 400));
          continue;
        }

        const started = performance.now();
        try {
          const blob = await captureBlob();
          if (cancelled) break;
          if (blob && blob.size > 0) {
            const resp = await fetch(frameUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'image/jpeg' },
              body: blob,
            });
            sentInitialSnapshot = true;
            if (resp.ok) {
              const data = (await resp.json().catch(() => null)) as { mjpegListeners?: number } | null;
              if (data && typeof data.mjpegListeners === 'number') {
                mjpegListeners = data.mjpegListeners;
              }
            }
          }
        } catch {
          // retry smoothly
        }
        const elapsed = performance.now() - started;
        const delay = Math.max(0, 33 - elapsed);
        if (delay > 0) {
          await new Promise((r) => window.setTimeout(r, delay));
        }
      }
    };

    void pump();

    return () => {
      cancelled = true;
      rtcHandle.stop();
      video.srcObject = null;
      void fetch('/api/camera/stop?source=local', { method: 'POST', keepalive: true }).catch(() => {});
    };
  }, [localCameraActive, localCameraStream]);

  // Release local webcam tracks on unmount
  useEffect(() => {
    return () => {
      if (localCameraStream) {
        localCameraStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [localCameraStream]);

  const handleUploadChurchLogo = async (file: File) => {
    const newLogoId = await saveChurchLogoFile(file, liveStateRef.current.settings.churchLogoId);
    handleUpdateSettings({ churchLogoId: newLogoId });
  };

  const handleRemoveChurchLogo = async () => {
    const currentLogoId = liveStateRef.current.settings.churchLogoId;
    if (currentLogoId) {
      await deleteChurchLogoFile(currentLogoId);
    }
    handleUpdateSettings({ churchLogoId: null, logoWatermark: false });
  };

  const handleUploadMedia = async (file: File) => {
    const saved = await savePresentationMediaFile(file);
    setPresentationMedia((prev) => [saved, ...prev]);
    handleUpdateSettings({ customMediaId: saved.id });
  };

  const handleDeleteMedia = async (id: string) => {
    await handleDeletePresentationMedia(id);
  };

  const projectorUrl = `${window.location.origin}${window.location.pathname}?mode=projector`;
  const stageUrl = `${window.location.origin}${window.location.pathname}?mode=stage`;

  const navItems: { id: OperatorTab; label: string; icon: typeof Music }[] = [
    { id: 'songs', label: 'Músicas & Culto', icon: Music },
    { id: 'bible', label: 'Bíblia Sagrada', icon: BookOpen },
    { id: 'emet', label: 'Esboço Emet', icon: FileText },
    { id: 'notices', label: 'Avisos & Palco', icon: Megaphone },
    { id: 'media', label: 'Mídia, PIX & Insta', icon: ImageIcon },
    { id: 'instagram-live', label: 'Live Instagram', icon: Instagram },
    { id: 'themes', label: 'Temas & Fundos', icon: Palette },
    { id: 'escalas', label: 'Escalas de Mídia', icon: Users },
    { id: 'dmx', label: 'Iluminação DMX', icon: Lightbulb },
    { id: 'settings', label: 'Configurações', icon: Settings },
  ];

  const visibleNavItems = navItems.filter((item) => {
    if (item.id === 'settings') return true;
    if (item.id === 'dmx' && !dmxEnabled) return false;
    if (item.id === 'instagram-live' && !igLiveEnabled) return false;
    if (item.id === 'studio') return false;
    if (!isBasicMode) return true;
    const key = item.id === 'instagram-live' ? 'instagramLive' : item.id;
    return features.tabs[key];
  });
  const activeTabMeta = navItems.find((item) => item.id === activeTab) ?? navItems[0];

  const carouselImageCount = presentationMedia.filter(
    (m) => m.kind === 'image' && m.includeInCarousel
  ).length;

  return (
    <>
    <div
      className={
        activeApp !== 'lumina'
          ? 'hidden'
          : 'flex h-screen w-screen overflow-hidden bg-studio-bg text-studio-text'
      }
    >
      {/* Left Navigation Rail (pinned brand header + scrollable nav & outputs) */}
      <nav
        style={{ width: sidebarCollapsed ? 64 : uiPrefs.leftSidebarWidth }}
        className={`flex min-h-0 shrink-0 flex-col border-r border-studio-border bg-studio-rail ${
          draggingEdge === 'left' ? '' : 'transition-[width] duration-150'
        }`}
      >
        {/* Single-element Brand Wordmark + Collapse Toggle */}
        <div
          className={`flex h-14 shrink-0 items-center border-b border-studio-border ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!sidebarCollapsed && (
            <span className="font-display-sans text-base font-bold tracking-tight text-studio-text whitespace-nowrap">
              Lumina{' '}
              <span className="font-editorial-serif italic font-semibold text-blue-600 dark:text-blue-400">
                Worship
              </span>
            </span>
          )}
          {(features.chrome.sidebarCollapse || sidebarCollapsed) && (
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              title={sidebarCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
              aria-label={sidebarCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto">
          {/* Primary Workspaces */}
          <div className={`space-y-1 ${sidebarCollapsed ? 'p-2' : 'p-2.5'}`}>
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isWindowedModule = item.id === 'dmx' || item.id === 'instagram-live';
              const windowModuleKey: DesktopModuleId | null =
                item.id === 'dmx'
                  ? 'dmx'
                  : item.id === 'instagram-live'
                    ? 'instagram-live'
                    : null;
              const isModuleWindowOpen = Boolean(
                windowModuleKey &&
                  (openDesktopModules[windowModuleKey] ||
                    fallbackModuleWindows[windowModuleKey] !== 'closed')
              );
              const active = !isWindowedModule && activeTab === item.id;
              const showSettingsUpdateDot =
                item.id === 'settings' &&
                (desktopUpdateState?.status === 'available' ||
                  desktopUpdateState?.status === 'downloaded');
              const showIgLiveDot =
                item.id === 'instagram-live' && igLive.status.state === 'live';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (windowModuleKey) {
                      openIndependentModule(windowModuleKey);
                    } else {
                      setActiveTab(item.id);
                    }
                  }}
                  title={
                    isWindowedModule
                      ? isModuleWindowOpen
                        ? `${item.label} · Janela aberta (clique para focar)`
                        : `Abrir ${item.label} em janela separada`
                      : showSettingsUpdateDot
                        ? `${item.label} · Atualização disponível`
                        : item.label
                  }
                  className={`relative flex h-9 w-full items-center rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
                  } ${
                    active
                      ? 'bg-studio-elevated text-studio-text font-semibold'
                      : isModuleWindowOpen
                        ? 'bg-blue-500/[0.08] text-blue-700 dark:text-blue-300'
                        : 'text-studio-muted hover:bg-studio-elevated/70 hover:text-studio-text'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active || isModuleWindowOpen
                        ? 'text-blue-600 dark:text-blue-400'
                        : showIgLiveDot
                          ? 'text-rose-500'
                          : 'text-studio-muted'
                    }`}
                  />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  {!sidebarCollapsed && isWindowedModule && (
                    <span className="ml-auto flex shrink-0 items-center gap-1 text-[10px] font-medium text-studio-subtle">
                      {isModuleWindowOpen ? (
                        <span className="text-blue-600 dark:text-blue-400">Aberta</span>
                      ) : (
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      )}
                    </span>
                  )}
                  {showIgLiveDot && sidebarCollapsed && (
                    <span className="absolute right-2 top-2 h-2 w-2 shrink-0 animate-pulse rounded-full bg-rose-500" />
                  )}
                  {showSettingsUpdateDot && (
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500 ${
                        sidebarCollapsed ? 'absolute right-2 top-2' : 'ml-auto'
                      }`}
                    />
                  )}
                </button>
              );
            })}

            {(features.chrome.onlineSearch || features.chrome.remoteControl || !sidebarCollapsed) && (
              <div className="space-y-1.5 border-t border-studio-border-subtle pt-2.5">
                {features.chrome.onlineSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setOnlineSearchQuery('');
                      setShowOnlineModal(true);
                    }}
                    title="Buscar Letras Online"
                    className={`flex h-9 w-full items-center rounded-lg border border-blue-500/35 bg-blue-600/10 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-600/18 dark:text-blue-300 whitespace-nowrap ${
                      sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
                    }`}
                  >
                    <Globe className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                    {!sidebarCollapsed && <span className="truncate">Buscar Letras Online</span>}
                  </button>
                )}

                {features.chrome.remoteControl && (
                  <button
                    type="button"
                    onClick={() => {
                      setRemoteModalDefaultHttps(false);
                      setShowRemoteModal(true);
                    }}
                    title={
                      connectedRemotes > 0
                        ? `Controle Remoto (${connectedRemotes} conectado)`
                        : 'Controle Remoto & Câmera do Celular'
                    }
                    className={`relative flex h-9 w-full items-center rounded-lg border border-studio-border bg-studio-surface text-xs font-medium text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text whitespace-nowrap ${
                      sidebarCollapsed ? 'justify-center px-0' : 'justify-between gap-2 px-3'
                    }`}
                  >
                    <span className={`flex min-w-0 items-center ${sidebarCollapsed ? '' : 'gap-2.5'}`}>
                      <Smartphone className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                      {!sidebarCollapsed && <span className="truncate">Controle Remoto</span>}
                    </span>
                    {connectedRemotes > 0 &&
                      (sidebarCollapsed ? (
                        <span className="absolute right-1.5 top-1 font-mono text-[10px] font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                          {connectedRemotes}
                        </span>
                      ) : (
                        <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                          {connectedRemotes}
                        </span>
                      ))}
                  </button>
                )}

                {/* In-app PWA Offline Install Button */}
                {!sidebarCollapsed && <PWAInstallButton />}
              </div>
            )}
          </div>

          {/* Dedicated Second Monitor / Stage Output Launchers + Desktop Updater */}
          <div className="shrink-0">
            {(features.chrome.emetPcButton || (studioEnabled && (!isBasicMode || features.tabs.studio))) && (
              <div className={`space-y-1 border-t border-studio-border-subtle ${sidebarCollapsed ? 'p-2' : 'px-2.5 pt-2.5 pb-1'}`}>
                {studioEnabled && (!isBasicMode || features.tabs.studio) && (
                  <button
                    type="button"
                    onClick={() => openIndependentModule('studio')}
                    title={
                      openDesktopModules.studio || fallbackModuleWindows.studio !== 'closed'
                        ? 'Estúdio de Artes · Janela aberta (clique para focar)'
                        : 'Abrir Estúdio de Artes em janela independente'
                    }
                    className={`flex h-8 w-full items-center rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                      openDesktopModules.studio || fallbackModuleWindows.studio !== 'closed'
                        ? 'border-blue-600/30 bg-blue-500/[0.10] text-blue-700 dark:border-blue-400/30 dark:text-blue-300'
                        : 'border-transparent text-studio-muted hover:border-blue-600/25 hover:bg-blue-500/[0.08] hover:text-blue-700 dark:hover:border-blue-400/25 dark:hover:text-blue-300'
                    } ${sidebarCollapsed ? 'justify-center px-0' : 'gap-2 px-2.5'}`}
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0 opacity-80" />
                    {!sidebarCollapsed && <span className="truncate">Estúdio · Artes</span>}
                    {!sidebarCollapsed && (
                      <span className="ml-auto shrink-0 text-[10px]">
                        {openDesktopModules.studio || fallbackModuleWindows.studio !== 'closed' ? (
                          'Aberta'
                        ) : (
                          <ExternalLink className="h-3 w-3 opacity-60" />
                        )}
                      </span>
                    )}
                  </button>
                )}
                {features.chrome.emetPcButton && (
                  <button
                    type="button"
                    onClick={() => openIndependentModule('emet-pc')}
                    title={
                      openDesktopModules['emet-pc'] || fallbackModuleWindows['emet-pc'] !== 'closed'
                        ? 'Emet PC · Janela aberta (clique para focar)'
                        : 'Abrir Emet PC — Bíblia e Sermões em janela independente'
                    }
                    className={`flex h-8 w-full items-center rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                      openDesktopModules['emet-pc'] || fallbackModuleWindows['emet-pc'] !== 'closed'
                        ? 'border-amber-600/30 bg-amber-500/[0.10] text-amber-800 dark:border-amber-400/30 dark:text-amber-300'
                        : 'border-transparent text-studio-muted hover:border-amber-600/25 hover:bg-amber-500/[0.08] hover:text-amber-800 dark:hover:border-amber-400/25 dark:hover:text-amber-300'
                    } ${sidebarCollapsed ? 'justify-center px-0' : 'gap-2 px-2.5'}`}
                  >
                    <BookMarked className="h-3.5 w-3.5 shrink-0 opacity-80" />
                    {!sidebarCollapsed && <span className="truncate">Emet PC · Estudos</span>}
                    {!sidebarCollapsed && (
                      <span className="ml-auto shrink-0 text-[10px]">
                        {openDesktopModules['emet-pc'] ||
                        fallbackModuleWindows['emet-pc'] !== 'closed' ? (
                          'Aberta'
                        ) : (
                          <ExternalLink className="h-3 w-3 opacity-60" />
                        )}
                      </span>
                    )}
                  </button>
                )}
              </div>
            )}
            <DesktopOutputsControl
              projectorUrl={projectorUrl}
              stageUrl={stageUrl}
              isBasicMode={isBasicMode}
              showStageOutput={features.chrome.stageOutput}
              showUpdates={features.chrome.updates}
              collapsed={sidebarCollapsed}
              onOpenStageQr={() => setShowStageQrModal(true)}
              connectedStageScreens={connectedStageScreens}
            />
          </div>
        </div>
      </nav>

      {/* Draggable Resizer: Left Sidebar <-> Center */}
      {!sidebarCollapsed && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Arraste para redimensionar o menu lateral"
          title="Arraste para ajustar largura · Duplo clique restaura padrão"
          onPointerDown={(e) => startResizeColumn('left', e)}
          onDoubleClick={() =>
            updateUiPrefs({ leftSidebarWidth: getDefaultUiPreferences().leftSidebarWidth })
          }
          className={`group relative z-20 w-1.5 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-blue-500/35 ${
            draggingEdge === 'left' ? 'bg-blue-500/50' : ''
          }`}
        />
      )}

      {/* Top Operator Header + Main Content & Live Director */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-studio-border bg-studio-rail px-4">
          {/* Zone 1: Live Cloud Notifications Rotating Ticker */}
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <TopNotificationTicker
              notifications={cloudNotifications}
              readIds={readNotificationIds}
              isLiveProjecting={Boolean(isDesktopApp && desktopOutputs.projectorOpen)}
              onOpenNotification={(ntf) => {
                markNotificationRead(ntf.id);
                setNotificationModalState({ open: true, selectedId: ntf.id });
              }}
            />
          </div>

          {/* Zone 2 & 3: Clear Camera + Projector Actions + Mode & Appearance */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Live Instagram Shortcut (hidden when Instagram Live module is disabled) */}
            {igLiveEnabled && features.chrome.camera && (
              <button
                type="button"
                onClick={() => openIndependentModule('instagram-live')}
                title={
                  igLive.status.state === 'live'
                    ? 'Live Instagram está NO AR — clique para gerenciar'
                    : cameraFeedStatus.active
                      ? 'Celular Wi-Fi conectado — clique para abrir Live Instagram'
                      : 'Abrir Live Instagram (Vertical 9:16)'
                }
                className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  igLive.status.state === 'live'
                    ? 'border-rose-500 bg-rose-600 text-white hover:bg-rose-500'
                    : cameraFeedStatus.active && cameraFeedStatus.source === 'remote'
                      ? 'border-emerald-600/60 bg-emerald-600/15 text-emerald-800 hover:bg-emerald-600/25 dark:text-emerald-200'
                      : 'border-studio-border bg-studio-bg text-studio-body hover:border-pink-500/50 hover:text-studio-text'
                }`}
              >
                <Instagram
                  className={`h-3.5 w-3.5 shrink-0 ${
                    igLive.status.state === 'live'
                      ? 'text-white'
                      : cameraFeedStatus.active && cameraFeedStatus.source === 'remote'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-pink-500'
                  }`}
                />
                <span>
                  {igLive.status.state === 'live' ? 'Live IG NO AR' : 'Live IG'}
                </span>
              </button>
            )}

            {/* Dominant Primary CTA: Projector Output */}
            <button
              type="button"
              onClick={handleToggleQuickProjector}
              title={
                isDesktopApp
                  ? desktopOutputs.projectorOpen
                    ? 'Fechar tela do Projetor (F5)'
                    : preferredExternalDisplay
                      ? `Abrir Projetor no Monitor ${preferredExternalDisplay.index} (${preferredExternalDisplay.isPrimary ? 'Principal' : 'Externo'}) · F5`
                      : 'Abrir Projetor (F5)'
                  : 'Expandir saída do Projetor em tela cheia (F5)'
              }
              className={`flex h-9 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                isDesktopApp && desktopOutputs.projectorOpen
                  ? 'border-rose-500 bg-rose-600 text-white hover:bg-rose-500'
                  : 'border-blue-600 bg-blue-600 text-white hover:bg-blue-500'
              }`}
            >
              {isDesktopApp && desktopOutputs.projectorOpen ? (
                <>
                  <MonitorOff className="h-3.5 w-3.5 shrink-0" />
                  <span>Fechar Telão</span>
                  <kbd className="hidden rounded bg-black/25 px-1 py-0.5 font-mono text-[10px] text-rose-100 sm:inline">
                    F5
                  </kbd>
                </>
              ) : (
                <>
                  <Monitor className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {isDesktopApp && preferredExternalDisplay && !preferredExternalDisplay.isPrimary
                      ? `Projetar · Tela ${preferredExternalDisplay.index}`
                      : 'Projetar Telão'}
                  </span>
                  <kbd className="hidden rounded bg-black/20 px-1 py-0.5 font-mono text-[10px] text-blue-100 sm:inline">
                    F5
                  </kbd>
                </>
              )}
            </button>

            {/* Compact Basic / Advanced Switcher */}
            {features.chrome.modeSwitch && (
              <div
                role="group"
                aria-label="Modo de operação"
                title="Alternar entre Modo Básico (essencial) e Modo Avançado (todos os recursos)"
                className="flex shrink-0 items-center gap-0.5 rounded-lg bg-studio-elevated p-1"
              >
                <button
                  type="button"
                  onClick={() => handleSetOperatorMode('basic')}
                  className={`h-7 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isBasicMode
                      ? 'bg-studio-surface text-studio-text shadow-sm'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  Básico
                </button>
                <button
                  type="button"
                  onClick={() => handleSetOperatorMode('advanced')}
                  className={`h-7 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    !isBasicMode
                      ? 'bg-studio-surface text-studio-text shadow-sm'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  Avançado
                </button>
              </div>
            )}

            {/* Compact 1-click Theme Toggle */}
            {features.chrome.themeToggle && (
              <button
                type="button"
                onClick={() =>
                  updateUiPrefs({ theme: uiPrefs.theme === 'dark' ? 'light' : 'dark' })
                }
                title={
                  uiPrefs.theme === 'dark'
                    ? 'Alternar para tema claro'
                    : 'Alternar para tema escuro'
                }
                aria-label={
                  uiPrefs.theme === 'dark'
                    ? 'Alternar para tema claro'
                    : 'Alternar para tema escuro'
                }
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-studio-body transition-colors hover:bg-studio-hover hover:text-studio-text"
              >
                {uiPrefs.theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-blue-600" />
                )}
              </button>
            )}

            {/* Quick button to reopen Monitor panel if collapsed */}
            {uiPrefs.rightCollapsed && (
              <button
                type="button"
                onClick={() => updateUiPrefs({ rightCollapsed: false })}
                title="Mostrar Monitor do Projetor"
                className="flex h-9 items-center gap-1.5 rounded-lg border border-blue-500/45 bg-blue-600/12 px-2.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-600/20 dark:text-blue-200 whitespace-nowrap"
              >
                <PanelRightOpen className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Monitor</span>
              </button>
            )}
          </div>
        </header>

        <StableUpdateBanner
          updateState={desktopUpdateState}
          isLiveProjecting={Boolean(isDesktopApp && desktopOutputs.projectorOpen)}
          dismissedVersion={dismissedUpdateVersion}
          onDismiss={(ver) => setDismissedUpdateVersion(ver)}
          onDownload={async () => {
            const next = await window.luminaDesktop?.downloadUpdate?.();
            if (next) setDesktopUpdateState(next);
          }}
          onInstall={async () => {
            await window.luminaDesktop?.installUpdate?.();
          }}
          onViewReleaseNotes={() => {
            setWhatsNewState({
              open: true,
              version:
                desktopUpdateState?.availableVersion ||
                desktopUpdateState?.currentVersion ||
                APP_VERSION,
              customNotes: desktopUpdateState?.releaseNotes,
            });
          }}
        />

        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Center Active Workspace */}
          <main className="flex min-w-0 flex-1 overflow-hidden">
            {activeTab === 'songs' && (
              <SongsWorkspace
                songs={songs}
                services={services}
                activeServiceId={activeServiceId}
                selectedSongId={selectedSongId}
                liveState={liveState}
                customMedia={unifiedMediaItems}
                onSelectSong={setSelectedSongId}
                onSelectService={setActiveServiceId}
                onCreateService={handleCreateService}
                onDuplicateService={handleDuplicateService}
                onUpdateServiceMeta={handleUpdateServiceMeta}
                onDeleteService={handleDeleteService}
                onOpenShareService={setShareServiceId}
                onExportFullBackup={handleExportFullBackup}
                onImportFullBackup={handleImportFullBackup}
                onProjectSlide={handleProjectSlide}
                onUpdateSlideStyle={handleUpdateSlideStyle}
                onUpdateSlideText={handleUpdateSlideText}
                onUpdateSongVisuals={handleUpdateSongVisuals}
                dmxScenes={
                  dmxEnabled ||
                  features.tabs.dmx ||
                  features.director.dmxAutomation ||
                  features.director.dmxControls
                    ? dmxConfig.scenes.map(({ id, name, accentHex }) => ({ id, name, accentHex }))
                    : []
                }
                onOpenAiDmxForSong={
                  dmxEnabled ||
                  features.tabs.dmx ||
                  features.director.dmxAutomation ||
                  features.director.dmxControls
                    ? (songId) => setAiDmxModalSongId(songId)
                    : undefined
                }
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
                onUpdateServiceItemScene={
                  dmxEnabled ||
                  features.tabs.dmx ||
                  features.director.dmxAutomation ||
                  features.director.dmxControls
                    ? handleUpdateServiceItemScene
                    : undefined
                }
                onReorderSlides={handleReorderSlides}
                onDuplicateSlide={handleDuplicateSlide}
                onDeleteSlide={handleDeleteSlide}
                onAddSlide={handleAddSlide}
                onRegroupSong={handleRegroupSong}
                isBasicMode={isBasicMode}
                showImportAndBackup={features.editing.importAndBackup}
                showServiceDuplicateShare={features.editing.serviceDuplicateShare}
                showSongVisualBar={features.editing.songVisualBar}
                showSlideEditing={features.editing.slideEditing}
                showChords={false}
                showSlideInspector={features.editing.slideInspector}
              />
            )}

            {activeTab === 'bible' && (
              <BibleWorkspace
                liveState={liveState}
                onProjectBible={handleProjectBible}
                onAddBibleToService={handleAddBibleToService}
                initialSelection={bibleJump}
                onChapterLoaded={setActiveBibleChapter}
                onToggleAutoSplit={handleToggleAutoSplit}
                onSelectBibleTheme={(bibleThemeId) =>
                  handleUpdateSettings({ bibleThemeId, bibleCustomMediaId: null })
                }
                isBasicMode={isBasicMode}
                showCompareAndSplit={features.editing.bibleCompareAndSplit}
                showOfflineManager={features.editing.bibleOffline}
              />
            )}

        {activeTab === 'emet' && (
          <EmetOutlineWorkspace
            outlines={emetOutlines}
            selectedOutlineId={selectedOutlineId}
            liveState={liveState}
            defaultTranslation={activeBibleChapter?.translation ?? 'NVI'}
            emetPendingRequests={emetPendingRequests}
            emetAuthorizedClients={emetAuthorizedClients}
            onAuthorizeEmet={handleAuthorizeEmet}
            onRevokeEmet={handleRevokeEmet}
            onSelectOutline={setSelectedOutlineId}
            onDraftParsed={setPendingEmetDraft}
            onUpdateOutline={handleUpdateEmetOutline}
            onDeleteOutline={handleDeleteEmetOutline}
            onProjectOutlineBlock={handleProjectOutlineBlock}
            onProjectBibleRef={handleProjectEmetBibleRef}
            onAddOutlineToService={handleAddOutlineToService}
            onGoToMediaSlides={() => setActiveTab('media')}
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
            onUpdateStageSettings={handleUpdateStageSettings}
            onSendStageAlert={(message, target: StageAlertTarget = 'all') =>
              commitLiveState((prev) => ({
                ...prev,
                stageAlert: message
                  ? { id: `alt-${Date.now()}`, message, active: true, sentAt: Date.now(), target }
                  : null,
              }))
            }
            onOpenStageQr={() => setShowStageQrModal(true)}
            connectedStageScreens={connectedStageScreens}
            viradaController={viradaController}
            dmxBlackout={dmxConfig.blackout}
          />
        )}

        {/* Estúdio now runs as a dedicated fullscreen module outside the projection shell */}

        {activeTab === 'media' && (
          <MediaPixWorkspace
            mediaItems={unifiedMediaItems}
            sermonDecks={sermonDecks}
            selectedDeckId={selectedDeckId}
            pixConfig={pixConfig}
            instagramConfig={instagramConfig}
            liveState={liveState}
            onSelectDeck={setSelectedDeckId}
            onSermonDeckImported={handleSermonDeckImported}
            onUpdateSermonDeckFit={handleUpdateSermonDeckFit}
            onReorderSermonSlides={handleReorderSermonSlides}
            onDeleteSermonDeck={handleDeleteSermonDeck}
            onProjectSermonSlide={handleProjectSermonSlide}
            onAddSermonDeckToService={handleAddSermonDeckToService}
            onUploadPresentationMedia={handleUploadPresentationMedia}
            onUpdatePresentationMedia={handleUpdatePresentationMedia}
            onDeletePresentationMedia={handleDeletePresentationMedia}
            onProjectMedia={handleProjectMedia}
            onUseMediaAsBackground={handleUseMediaAsBackground}
            onSelectThemeBg={(themeId) => handleUpdateSettings({ themeId, customMediaId: null })}
            onAddMediaToService={handleAddMediaToService}
            onUpdateLiveVideoControl={handleUpdateLiveVideoControl}
            onUpdatePixConfig={handleUpdatePixConfig}
            onProjectPix={() => handleProjectPix()}
            onAddPixToService={handleAddPixToService}
            onUpdateInstagramConfig={handleUpdateInstagramConfig}
            onProjectInstagram={() => handleProjectInstagram()}
            studioModuleEnabled={studioEnabled}
            publishedStudioArts169={studioEnabled ? publishedStudioArts169 : []}
            publishedStudioLoops169={studioEnabled ? publishedStudioLoops169 : []}
            studioLoopState={studioLoopState}
            canOpenStudio={studioEnabled && (!isBasicMode || features.tabs.studio)}
            onProjectStudioArt={(art) => handleProjectStudioArt(art)}
            onAddStudioArtToService={handleAddStudioArtToService}
            onStartStudioLoop={handleStartStudioLoop}
            onAddStudioLoopToService={handleAddStudioLoopToService}
            onToggleStudioLoopPause={handleToggleStudioLoopPause}
            onStepStudioLoop={handleStepStudioLoop}
            onEditInStudio={handleEditInStudio}
          />
        )}

        {igLiveEnabled && features.tabs.instagramLive && activeTab === 'instagram-live' && (
          <Suspense
            fallback={
              <div className="flex flex-1 items-center justify-center bg-studio-bg text-xs text-studio-muted">
                Carregando Live Instagram (9:16)...
              </div>
            }
          >
            <InstagramLiveWorkspace
              config={igLive.config}
              status={igLive.status}
              liveState={liveState}
              feedStatus={cameraFeedStatus}
              phoneHasAudio={igLive.phoneHasAudio}
              phone1Ready={igLive.phone1Ready}
              phone2Ready={igLive.phone2Ready}
              phone1HasAudio={igLive.phone1HasAudio}
              phone2HasAudio={igLive.phone2HasAudio}
              phone1Transport={igLive.phone1Transport}
              phone2Transport={igLive.phone2Transport}
              phone1LastFrameAgeMs={igLive.phone1LastFrameAgeMs}
              phone2LastFrameAgeMs={igLive.phone2LastFrameAgeMs}
              failoverNotice={igLive.failoverNotice}
              onClearFailoverNotice={igLive.clearFailoverNotice}
              onReconnectSlot={igLive.reconnectSlot}
              localCameraActive={localCameraActive}
              localCameraStarting={localCameraStarting}
              localCameraError={localCameraError}
              localVideoDevices={igLive.localVideoDevices}
              localAudioDevices={igLive.localAudioDevices}
              audioLevel={igLive.audioLevel}
              hasAudioSignal={igLive.hasAudioSignal}
              audioSilenceWarning={igLive.audioSilenceWarning}
              phoneTransport={igLive.phoneTransport}
              igPreviewViewers={igLive.igPreviewViewers}
              activeVideoEl={igLive.activeVideoEl}
              broadcastCanvasEl={igLive.broadcastCanvasEl}
              fallbackImgEl={igLive.fallbackImgEl}
              logoImgEl={igLive.logoImgEl}
              isDesktopApp={isDesktopApp}
              onUpdateConfig={igLive.updateConfig}
              onStartLocalCamera={startLocalCamera}
              onStopLocalCamera={stopLocalCamera}
              onStartLive={igLive.startLive}
              onStopLive={igLive.stopLive}
              onTestSignal={igLive.testSignal}
              onOpenPhoneQrHttps={() => {
                setRemoteModalDefaultHttps(true);
                setShowRemoteModal(true);
              }}
              onRefreshDevices={() => void igLive.refreshDevices()}
              publishedStudioArts916={studioEnabled ? publishedStudioArts916 : []}
              activeStudioArtId={studioEnabled ? activeStudioArt916Id : null}
              activeStudioArtAsOverlay={studioEnabled ? activeStudioArt916AsOverlay : false}
              onSelectStudioArt916={
                studioEnabled
                  ? (id) => {
                      setActiveStudioArt916Id(id);
                      setActiveStudioArt916StartedAt(Date.now());
                    }
                  : undefined
              }
              onToggleStudioArtOverlay={studioEnabled ? setActiveStudioArt916AsOverlay : undefined}
              canOpenStudio={studioEnabled && (!isBasicMode || features.tabs.studio)}
              onOpenStudio={studioEnabled ? () => handleEditInStudio() : undefined}
              pixConfig={pixConfig}
              instagramConfig={instagramConfig}
            />
          </Suspense>
        )}

        {activeTab === 'escalas' && (
          <EscalasWorkspace
            members={teamMembers}
            rosters={scheduleRosters}
            onSaveMember={(member) => {
              setTeamMembers((prev) => {
                const idx = prev.findIndex((m) => m.id === member.id);
                if (idx >= 0) {
                  const next = [...prev];
                  next[idx] = member;
                  return next;
                }
                return [...prev, member];
              });
            }}
            onDeleteMember={(id) => {
              setTeamMembers((prev) => prev.filter((m) => m.id !== id));
            }}
            onSaveRoster={(roster) => {
              setScheduleRosters((prev) => {
                const idx = prev.findIndex((r) => r.id === roster.id);
                if (idx >= 0) {
                  const next = [...prev];
                  next[idx] = roster;
                  return next;
                }
                return [...prev, roster];
              });
            }}
            onDeleteRoster={(id) => {
              setScheduleRosters((prev) => prev.filter((r) => r.id !== id));
            }}
          />
        )}

        {activeTab === 'themes' && (
          <ThemesWorkspace
            settings={liveState.settings}
            customMedia={unifiedMediaItems}
            onUpdateSettings={handleUpdateSettings}
            onUploadMedia={handleUploadMedia}
            onDeleteMedia={handleDeleteMedia}
            onUploadChurchLogo={handleUploadChurchLogo}
            onRemoveChurchLogo={handleRemoveChurchLogo}
          />
        )}

        {dmxEnabled && features.tabs.dmx && activeTab === 'dmx' && (
          <Suspense
            fallback={
              <div className="flex flex-1 items-center justify-center bg-studio-bg text-xs text-studio-muted">
                Carregando módulo de Iluminação DMX...
              </div>
            }
          >
            <DmxWorkspace
              config={dmxConfig}
              runtime={dmxRuntime}
              midiRuntime={midiRuntime}
              selectedScope={selectedDmxScope}
              onSelectScope={setSelectedDmxScope}
              onUpdateConfig={setDmxConfig}
              onTriggerScene={handleTriggerDmxScene}
              onToggleBlackout={handleToggleDmxBlackout}
              onHoldFlash={(buttonId) => dmxUsbEngine.holdFlash(buttonId)}
              onReleaseFlash={(buttonId) => dmxUsbEngine.releaseFlash(buttonId)}
              onConnectUsb={async (mode: Exclude<DmxDriverMode, 'simulation'>) => {
                await dmxUsbEngine.connect(mode);
              }}
              onDisconnectUsb={async () => {
                await dmxUsbEngine.disconnect(false);
              }}
              onInitMidi={async () => {
                const ok = await midiEngine.initMidi();
                if (ok) {
                  setDmxConfig((prev) => (prev.midiEnabled ? prev : { ...prev, midiEnabled: true }));
                }
              }}
              onScanBluetoothMidi={async () => {
                const ok = await midiEngine.scanAndConnectBluetooth();
                if (ok) {
                  setDmxConfig((prev) => (prev.midiEnabled ? prev : { ...prev, midiEnabled: true }));
                }
                return ok;
              }}
              onSelectBluetoothDevice={(deviceId) => midiEngine.selectBluetoothScanDevice(deviceId)}
              onCancelBluetoothScan={() => midiEngine.cancelBluetoothScan()}
              onReconnectBluetoothMidi={async () => {
                const ok = await midiEngine.tryAutoReconnectBluetooth({ manual: true });
                if (ok) {
                  setDmxConfig((prev) => (prev.midiEnabled ? prev : { ...prev, midiEnabled: true }));
                }
                return ok;
              }}
              onDisconnectBluetoothMidi={() => midiEngine.disconnectBluetooth()}
              onForgetBluetoothMidi={() => midiEngine.forgetLastBluetoothDevice()}
              onToggleBluetoothAutoConnect={(enabled) => midiEngine.setAutoConnectLastBle(enabled)}
              onToggleMidiEnabled={(enabled) => {
                setDmxConfig((prev) => ({ ...prev, midiEnabled: enabled }));
                if (enabled) void midiEngine.initMidi();
              }}
              onStartLearn={(actionKey) => {
                midiEngine.startLearn(actionKey, (mapping) => {
                  setDmxConfig((prev) => ({
                    ...prev,
                    midiMappings: {
                      ...(prev.midiMappings ?? {}),
                      [actionKey]: mapping,
                    },
                  }));
                });
              }}
              onCancelLearn={() => {
                midiEngine.cancelLearn();
              }}
              viradaController={viradaController}
              onOpenAiSongDmx={() =>
                setAiDmxModalSongId(
                  liveState.content.kind === 'song'
                    ? liveState.content.songId
                    : selectedSongId || null
                )
              }
            />
          </Suspense>
        )}

        {activeTab === 'settings' && (
          <SettingsWorkspace
            snapshot={backupSnapshot}
            onApplyRestoredBackup={handleApplyRestoredBackup}
            onUpdateChurchInfo={(patch) => handleUpdateSettings(patch)}
            lastBackupEvent={lastBackupEvent}
            basicModeConfig={basicModeConfig}
            isBasicMode={isBasicMode}
            onUpdateBasicModeConfig={handleUpdateBasicModeConfig}
            onSwitchToBasicMode={() => handleSetOperatorMode('basic')}
            onSwitchToAdvancedMode={() => handleSetOperatorMode('advanced')}
            uiPrefs={uiPrefs}
            isFullscreen={isFullscreen}
            onUpdateUiPrefs={updateUiPrefs}
            onResetLayout={resetUiLayout}
            onToggleFullscreen={() => void toggleFullscreen()}
            emetPendingRequests={emetPendingRequests}
            emetAuthorizedClients={emetAuthorizedClients}
            onAuthorizeEmet={handleAuthorizeEmet}
            onRevokeEmet={handleRevokeEmet}
            onOpenRemoteModal={() => {
              setRemoteModalDefaultHttps(false);
              setShowRemoteModal(true);
            }}
            desktopUpdateState={desktopUpdateState}
            onDesktopUpdateState={setDesktopUpdateState}
            modulesEnabled={modulesEnabled}
            modulesPrefs={modulesPrefs}
            onToggleModuleEnabled={handleToggleModuleEnabled}
            onChangeModuleStartupMode={handleChangeModuleStartupMode}
            onOpenModuleTab={(modId) => {
              if (modId === 'dmx') openIndependentModule('dmx');
              else if (modId === 'instagramLive') openIndependentModule('instagram-live');
              else if (modId === 'studio') openIndependentModule('studio');
            }}
            canOpenModuleTab={{
              dmx: features.tabs.dmx,
              instagramLive: features.tabs.instagramLive,
              studio: features.tabs.studio,
            }}
            studioCounts={{
              arts: studioCatalog.arts.length,
              playlists: studioCatalog.playlists.length,
            }}
            initialSection={settingsInitialSection}
            onOpenOnboarding={() => setShowOnboarding(true)}
            onOpenWhatsNew={() =>
              setWhatsNewState({
                open: true,
                version: desktopUpdateState?.currentVersion || APP_VERSION,
              })
            }
          />
        )}
      </main>

      {/* Draggable Resizer: Center <-> Right Monitor Panel */}
      {!uiPrefs.rightCollapsed && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Arraste para redimensionar o painel do monitor"
          title="Arraste para ajustar largura · Duplo clique restaura padrão"
          onPointerDown={(e) => startResizeColumn('right', e)}
          onDoubleClick={() =>
            updateUiPrefs({ rightPanelWidth: getDefaultUiPreferences().rightPanelWidth })
          }
          className={`group relative z-20 w-1.5 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-blue-500/35 ${
            draggingEdge === 'right' ? 'bg-blue-500/50' : ''
          }`}
        />
      )}

      {/* Right Live Output & Director Column */}
      {!uiPrefs.rightCollapsed && (
        <LiveDirectorPanel
          liveState={liveState}
          customMediaUrl={customMediaResolved.url}
          customMediaKind={customMediaResolved.kind}
          canPrev={canPrevSlide}
          canNext={canNextSlide}
          carouselActive={carouselActive}
          recentHistory={recentHistory}
          onRecallRecent={handleRecallRecent}
          onClearRecentHistory={() => setRecentHistory([])}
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
          isFrozen={Boolean(frozenLiveState)}
          frozenLiveState={effectiveOutgoingLiveState}
          onToggleFreeze={handleToggleFreeze}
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
          onSendStageAlert={(message, target: StageAlertTarget = 'all') =>
            commitLiveState((prev) => ({
              ...prev,
              stageAlert: message
                ? { id: `alt-${Date.now()}`, message, active: true, sentAt: Date.now(), target }
                : null,
            }))
          }
          nextServiceItemLabel={nextServiceItem?.label ?? null}
          onNextServiceItem={handleAdvanceNextServiceItem}
          onProjectPix={() => handleProjectPix()}
          pixConfigured={Boolean(pixConfig.pixKey.trim())}
          onOpenInlineFullscreen={() => setInlineFullscreen(true)}
          onOpenQuickSearch={() => setShowQuickCommand(true)}
          onOpenQuickLowerThird={() => setShowQuickLowerThird(true)}
          onClearLowerThird={() => handleToggleLowerThird(null)}
          onOpenShortcutsHelp={() => setShowShortcutsHelp(true)}
          dmxControl={
            features.director.dmxControls
              ? {
                  config: dmxConfig,
                  runtime: dmxRuntime,
                  stageMonitorVisible: uiPrefs.showDmxStageMonitor,
                  onToggleStageMonitor: () =>
                    updateUiPrefs({ showDmxStageMonitor: !uiPrefs.showDmxStageMonitor }),
                  selectedScope: selectedDmxScope,
                  onSelectScope: setSelectedDmxScope,
                  onTriggerScene: handleTriggerDmxScene,
                  onToggleBlackout: handleToggleDmxBlackout,
                  onOpenConsole: features.tabs.dmx
                    ? () => openIndependentModule('dmx')
                    : undefined,
                }
              : undefined
          }
          width={uiPrefs.rightPanelWidth}
          compactMonitor={uiPrefs.compactMonitor}
          onToggleCompactMonitor={() =>
            updateUiPrefs({ compactMonitor: !uiPrefs.compactMonitor })
          }
          onCollapsePanel={() => updateUiPrefs({ rightCollapsed: true })}
          isBasicMode={isBasicMode}
          showQuickSearchAndShortcuts={features.director.quickSearchAndShortcuts}
          showLowerThirdAndAlerts={features.director.lowerThirdAndAlerts}
          showCountdownAndPix={features.director.countdownAndPix}
          showCarouselControls={features.director.carouselControls}
          autoListenControl={{
            state: autoListen.state,
            prefs: autoListen.prefs,
            devices: autoListen.devices,
            cachedSizeMb: autoListen.cachedSizeMb,
            onToggle: () => void autoListen.toggle(),
            onUpdatePrefs: (patch) => void autoListen.updatePreferences(patch),
            onRefreshDevices: () => void autoListen.refreshDevices(),
            onDownloadModel: (profile) => void autoListen.downloadModel(profile),
            onCancelDownload: autoListen.cancelDownload,
            onRemoveModels: () => void autoListen.removeCachedModels(),
            onPreviewSuggestedVerse: (verse) => handlePreviewSuggestedVerse(verse),
            onProjectSuggestedVerse: (verse) => {
              void handleProjectSuggestedVerse(verse);
              autoListen.dismissSuggestedVerse(verse.id);
            },
            onDismissSuggestedVerse: (id) => autoListen.dismissSuggestedVerse(id),
          }}
        />
      )}
        </div>
      </div>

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
          defaultHttps={remoteModalDefaultHttps}
          onClose={() => {
            setShowRemoteModal(false);
            setRemoteModalDefaultHttps(false);
          }}
        />
      )}

      {/* Service Order WhatsApp & Print Export Modal */}
      {shareServiceId &&
        (() => {
          const targetService = services.find((s) => s.id === shareServiceId);
          if (!targetService) return null;
          return (
            <ServiceShareModal
              service={targetService}
              songs={songs}
              churchName={liveState.settings.churchName}
              onUpdateNotes={(svcId, notes) => handleUpdateServiceMeta(svcId, { notes })}
              onClose={() => setShareServiceId(null)}
            />
          );
        })()}

      {/* Manual / Smart Paste Song Editor Modal */}
      {editingSong !== undefined && (
        <SongEditorModal
          initialSong={editingSong}
          onClose={() => setEditingSong(undefined)}
          onSave={handleSaveSong}
        />
      )}

      {/* Emet PDF Outline Review & Import Modal */}
      {pendingEmetDraft && (
        <EmetImportModal
          draft={pendingEmetDraft}
          onClose={() => setPendingEmetDraft(null)}
          onConfirm={handleConfirmEmetImport}
        />
      )}

      {/* Quick Command Search Palette (Ctrl+K — Available in Basic & Advanced Mode) */}
      <QuickCommandModal
        open={showQuickCommand}
        songs={songs}
        serviceItems={services.find((s) => s.id === activeServiceId)?.items ?? []}
        notices={notices}
        outlines={emetOutlines}
        activeTranslation={activeBibleChapter?.translation ?? 'NVI'}
        liveState={liveState}
        onClose={() => setShowQuickCommand(false)}
        onProjectSongSlide={handleProjectSlide}
        onProjectBibleRef={async (bookId, chapter, startVerse, endVerse) => {
          const translation = activeBibleChapter?.translation ?? 'NVI';
          const res = await fetchBibleChapter(translation, bookId, chapter);
          const startV = Math.max(1, startVerse);
          const endV = Math.max(startV, endVerse ?? startV);
          const picked = res.verses.filter((v) => v.verse >= startV && v.verse <= endV);
          const fallback = picked.length > 0 ? picked : res.verses.slice(0, 1);
          if (fallback.length === 0) return;
          const book = getBibleBookById(bookId);
          const nextV = res.verses.find((v) => v.verse === fallback[fallback.length - 1].verse + 1);
          handleProjectBible({
            translation,
            bookId,
            bookName: book.name,
            chapter,
            startVerse: fallback[0].verse,
            endVerse: fallback[fallback.length - 1].verse,
            text:
              fallback.length === 1
                ? fallback[0].text
                : fallback.map((v) => `${v.verse}. ${v.text}`).join(' '),
            nextPreview: nextV
              ? `${book.abbrev} ${chapter}:${nextV.verse} — ${nextV.text}`
              : null,
          });
        }}
        onOpenServiceItem={handleOpenServiceItem}
        onProjectNotice={handleProjectFullNotice}
        onProjectOutline={(outline, blockIndex = 0) =>
          handleProjectOutlineBlock(outline, blockIndex)
        }
        onRunAction={(action: QuickCommandAction) => {
          if (action === 'blackout') {
            commitLiveState((prev) => ({ ...prev, blackout: !prev.blackout }));
          } else if (action === 'clear') {
            commitLiveState((prev) => ({ ...prev, clearText: !prev.clearText }));
          } else if (action === 'logo') {
            setCarouselActive(false);
            commitLiveState((prev) => ({
              ...prev,
              logoMode: !prev.logoMode,
              blackout: false,
              clearText: false,
              countdown: { ...prev.countdown, active: false },
            }));
          } else if (action === 'pix') {
            handleProjectPix();
          } else if (action === 'lower_third_modal') {
            setShowQuickLowerThird(true);
          } else if (action === 'shortcuts') {
            setShowShortcutsHelp(true);
          }
        }}
      />

      {/* Quick Lower Third Modal (Nursery / Vehicle Plate / Custom) */}
      {features.director.lowerThirdAndAlerts && (
        <QuickLowerThirdModal
          open={showQuickLowerThird}
          liveState={liveState}
          notices={notices}
          onClose={() => setShowQuickLowerThird(false)}
          onActivateLowerThird={(payload) => handleToggleLowerThird(payload)}
          onClearLowerThird={() => handleToggleLowerThird(null)}
        />
      )}

      {/* Keyboard Shortcuts Help Modal (?) */}
      {(features.director.quickSearchAndShortcuts || features.shortcuts.shortcutsHelp) && (
        <ShortcutsHelpModal
          open={showShortcutsHelp}
          onClose={() => setShowShortcutsHelp(false)}
          enabledShortcuts={isBasicMode ? features.shortcuts : undefined}
        />
      )}

      {/* First-Run Church Onboarding Wizard (3 steps) */}
      <ChurchOnboardingModal
        open={showOnboarding}
        churchName={liveState.settings.churchName}
        churchSubtitle={liveState.settings.churchSubtitle}
        churchLogoId={liveState.settings.churchLogoId}
        showChurchNameWithLogo={liveState.settings.showChurchNameWithLogo}
        isBasicMode={isBasicMode}
        onUpdateChurchInfo={(patch) => handleUpdateSettings(patch)}
        onSelectMode={(mode) => handleSetOperatorMode(mode)}
        onComplete={() => {
          markOnboardingCompleted(desktopUpdateState?.currentVersion || APP_VERSION);
          setShowOnboarding(false);
        }}
        onSkip={() => {
          markOnboardingCompleted(desktopUpdateState?.currentVersion || APP_VERSION);
          setShowOnboarding(false);
        }}
      />

      {/* What's New Release Notes Modal */}
      <WhatsNewModal
        open={whatsNewState.open}
        version={whatsNewState.version}
        customReleaseNotes={whatsNewState.customNotes}
        onClose={() => {
          markVersionSeen(desktopUpdateState?.currentVersion || APP_VERSION);
          setWhatsNewState((prev) => ({ ...prev, open: false }));
        }}
        onOpenSupportSection={() => {
          markVersionSeen(desktopUpdateState?.currentVersion || APP_VERSION);
          setWhatsNewState((prev) => ({ ...prev, open: false }));
          setSettingsInitialSection('system');
          setActiveTab('settings');
        }}
      />

      {/* Cloud Notification Full Details + PIX QR Code Modal */}
      <NotificationDetailModal
        open={notificationModalState.open}
        notifications={cloudNotifications}
        selectedId={notificationModalState.selectedId}
        readIds={readNotificationIds}
        onSelectId={(id) => {
          markNotificationRead(id);
          setNotificationModalState({ open: true, selectedId: id });
        }}
        onClose={() => setNotificationModalState((prev) => ({ ...prev, open: false }))}
        onOpenAdmin={() => setShowNotificationsAdmin(true)}
      />

      {/* Live Cloud Notifications Admin Panel (Google Sign-In Restricted) */}
      <NotificationsAdminModal
        open={showNotificationsAdmin}
        onClose={() => setShowNotificationsAdmin(false)}
      />

      {/* Mandatory Emet Remote Connection Authorization Modal (shown in Basic & Advanced modes) */}
      {emetPendingRequests.length > 0 &&
        (() => {
          const activeReq = emetPendingRequests[0];
          const isBusy = emetAuthBusyId === activeReq.requestId;
          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
              <div className="w-full max-w-md rounded-xl border border-studio-border bg-studio-surface p-5 shadow-2xl">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-blue-500/35 bg-blue-600/15 text-blue-600 dark:text-blue-400">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display-sans text-base font-bold text-studio-text">
                        Solicitação de Conexão do Emet
                      </h3>
                      {emetPendingRequests.length > 1 && (
                        <span className="font-mono text-xs text-blue-700 dark:text-blue-300 tabular-nums">
                          1 de {emetPendingRequests.length}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-studio-muted">
                      Um dispositivo na rede local está pedindo permissão para enviar esboços e
                      controlar a projeção do Lumina Worship.
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-lg border border-studio-border bg-studio-bg px-3.5 py-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-studio-text">
                    <Wifi className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                    <span className="truncate">{activeReq.deviceName}</span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-studio-muted">
                    IP: {activeReq.ip} · ID: {activeReq.clientId}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleAuthorizeEmet(activeReq.requestId, false)}
                    className="h-9 rounded-lg border border-studio-border bg-studio-elevated px-4 text-xs font-semibold text-studio-body transition-colors hover:border-red-500/50 hover:text-red-600 dark:hover:text-red-300 disabled:opacity-50"
                  >
                    Recusar
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleAuthorizeEmet(activeReq.requestId, true)}
                    className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
                  >
                    {isBusy ? 'Autorizando...' : 'Autorizar Conexão'}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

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
              className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-40"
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

      {/* Non-blocking Toast Feedback (e.g. phone media received) */}
      {operatorToast && (
        <div
          className={`fixed bottom-4 right-4 z-[80] flex max-w-sm items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md ${
            operatorToast.kind === 'error'
              ? 'border-rose-500/50 bg-rose-950/90 text-rose-100'
              : operatorToast.kind === 'success'
                ? 'border-emerald-500/50 bg-emerald-950/90 text-emerald-100'
                : 'border-blue-500/50 bg-studio-surface/95 text-studio-text'
          }`}
        >
          <span className="min-w-0 flex-1 leading-snug">{operatorToast.text}</span>
          <button
            type="button"
            onClick={() => setOperatorToast(null)}
            aria-label="Fechar aviso"
            className="shrink-0 opacity-75 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Unified Stage Return QR Code Modal (Musicians / Pulpit / General) */}
      <StageQrModal
        open={showStageQrModal}
        onClose={() => setShowStageQrModal(false)}
        connectedStageScreens={connectedStageScreens}
      />

      {/* AI Professional Song Lighting Designer Modal */}
      <AiSongDmxModal
        open={aiDmxModalSongId !== undefined}
        songs={songs}
        initialSongId={aiDmxModalSongId ?? null}
        dmxConfig={dmxConfig}
        onClose={() => setAiDmxModalSongId(undefined)}
        onPreviewLive={handlePreviewDmxZoneValues}
        onApplyPlan={handleApplyAiSongDmxPlan}
        onClearSongAiScenes={handleClearSongAiScenes}
      />

      {/* Discreet Offline Indicator (only appears when internet drops) */}
      <OfflineIndicator />
    </div>
      {/* Non-Desktop Preview Fallback: Floating Minimizable Module Windows (Desktop uses real OS BrowserWindows) */}
      {(['studio', 'emet-pc', 'dmx', 'instagram-live'] as DesktopModuleId[]).map((modId) => {
        const winState = fallbackModuleWindows[modId];
        if (winState === 'closed') return null;
        const isMinimized = winState === 'minimized';
        const zClass = focusedFallbackModule === modId ? 'z-50' : 'z-40';
        const titleMap: Record<DesktopModuleId, string> = {
          studio: 'Estúdio de Artes — Janela Independente',
          'emet-pc': 'Emet PC · Bíblia e Sermões — Janela Independente',
          dmx: 'Mesa DMX · Iluminação — Janela Independente',
          'instagram-live': 'Live Instagram (9:16) — Janela Independente',
        };
        return (
          <div
            key={modId}
            onMouseDown={() => setFocusedFallbackModule(modId)}
            className={`fixed inset-4 ${zClass} flex flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-bg shadow-2xl ${
              isMinimized ? 'hidden' : ''
            }`}
          >
            <div className="flex h-10 shrink-0 items-center justify-between gap-4 border-b border-studio-border bg-studio-panel px-4">
              <span className="truncate text-xs font-semibold text-studio-text">
                {titleMap[modId]}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => minimizeFallbackModule(modId)}
                  title="Minimizar para continuar usando o Lumina"
                  className="flex h-7 items-center gap-1 rounded-md px-2 text-xs text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text whitespace-nowrap"
                >
                  <Minus className="h-3.5 w-3.5" />
                  <span>Minimizar</span>
                </button>
                <button
                  type="button"
                  onClick={() => closeFallbackModule(modId)}
                  title="Fechar esta janela sem alterar o Lumina"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-studio-muted transition-colors hover:bg-rose-500/20 hover:text-rose-400"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 overflow-hidden">
              {modId === 'emet-pc' && (
                <EmetPcApp
                  luminaOutlines={emetOutlines}
                  onBackToLumina={() => minimizeFallbackModule('emet-pc')}
                  onProjectVerse={handleProjectFromEmetPc}
                  onSendOutlineToLumina={handleSendOutlineFromEmetPc}
                  onProjectOutlineBlock={handleProjectOutlineBlock}
                />
              )}
              {modId === 'studio' && studioEnabled && (
                <Suspense
                  fallback={
                    <div className="flex flex-1 items-center justify-center bg-studio-bg text-xs text-studio-muted">
                      Carregando Estúdio de Artes...
                    </div>
                  }
                >
                  <StudioWorkspace
                    catalog={studioCatalog}
                    initialArtId={studioInitialArtId}
                    pixConfig={pixConfig}
                    instagramConfig={instagramConfig}
                    churchLogoId={liveState.settings.churchLogoId}
                    churchName={liveState.settings.churchName}
                    customMedia={customMedia}
                    presentationMedia={presentationMedia}
                    onChangeCatalog={setStudioCatalog}
                    onUploadMedia={async (files) => {
                      await handleUploadPresentationMedia(files);
                    }}
                    onClearInitialArt={() => setStudioInitialArtId(null)}
                    onBackToLumina={() => minimizeFallbackModule('studio')}
                  />
                </Suspense>
              )}
              {modId === 'dmx' && dmxEnabled && (
                <Suspense
                  fallback={
                    <div className="flex flex-1 items-center justify-center bg-studio-bg text-xs text-studio-muted">
                      Carregando Mesa DMX...
                    </div>
                  }
                >
                  <DmxWorkspace
                    config={dmxConfig}
                    runtime={dmxRuntime}
                    midiRuntime={midiRuntime}
                    selectedScope={selectedDmxScope}
                    onSelectScope={setSelectedDmxScope}
                    onUpdateConfig={setDmxConfig}
                    onTriggerScene={handleTriggerDmxScene}
                    onToggleBlackout={handleToggleDmxBlackout}
                    onHoldFlash={(buttonId) => dmxUsbEngine.holdFlash(buttonId)}
                    onReleaseFlash={(buttonId) => dmxUsbEngine.releaseFlash(buttonId)}
                    onConnectUsb={async (mode: Exclude<DmxDriverMode, 'simulation'>) => {
                      await dmxUsbEngine.connect(mode);
                    }}
                    onDisconnectUsb={async () => {
                      await dmxUsbEngine.disconnect(false);
                    }}
                    onInitMidi={async () => {
                      const ok = await midiEngine.initMidi();
                      if (ok) {
                        setDmxConfig((prev) =>
                          prev.midiEnabled ? prev : { ...prev, midiEnabled: true }
                        );
                      }
                    }}
                    onScanBluetoothMidi={async () => {
                      const ok = await midiEngine.scanAndConnectBluetooth();
                      if (ok) {
                        setDmxConfig((prev) =>
                          prev.midiEnabled ? prev : { ...prev, midiEnabled: true }
                        );
                      }
                      return ok;
                    }}
                    onSelectBluetoothDevice={(deviceId) =>
                      midiEngine.selectBluetoothScanDevice(deviceId)
                    }
                    onCancelBluetoothScan={() => midiEngine.cancelBluetoothScan()}
                    onReconnectBluetoothMidi={async () => {
                      const ok = await midiEngine.tryAutoReconnectBluetooth({ manual: true });
                      if (ok) {
                        setDmxConfig((prev) =>
                          prev.midiEnabled ? prev : { ...prev, midiEnabled: true }
                        );
                      }
                      return ok;
                    }}
                    onDisconnectBluetoothMidi={() => midiEngine.disconnectBluetooth()}
                    onForgetBluetoothMidi={() => midiEngine.forgetLastBluetoothDevice()}
                    onToggleBluetoothAutoConnect={(enabled) =>
                      midiEngine.setAutoConnectLastBle(enabled)
                    }
                    onToggleMidiEnabled={(enabled) => {
                      setDmxConfig((prev) => ({ ...prev, midiEnabled: enabled }));
                      if (enabled) void midiEngine.initMidi();
                    }}
                    onStartLearn={(actionKey) => {
                      midiEngine.startLearn(actionKey, (mapping) => {
                        setDmxConfig((prev) => ({
                          ...prev,
                          midiMappings: {
                            ...(prev.midiMappings ?? {}),
                            [actionKey]: mapping,
                          },
                        }));
                      });
                    }}
                    onCancelLearn={() => {
                      midiEngine.cancelLearn();
                    }}
                    onOpenAiSongDmx={() =>
                      setAiDmxModalSongId(
                        liveState.content.kind === 'song'
                          ? liveState.content.songId
                          : selectedSongId || null
                      )
                    }
                  />
                </Suspense>
              )}
              {modId === 'instagram-live' && igLiveEnabled && (
                <Suspense
                  fallback={
                    <div className="flex flex-1 items-center justify-center bg-studio-bg text-xs text-studio-muted">
                      Carregando Live Instagram (9:16)...
                    </div>
                  }
                >
                  <InstagramLiveWorkspace
                    config={igLive.config}
                    status={igLive.status}
                    liveState={liveState}
                    feedStatus={cameraFeedStatus}
                    phoneHasAudio={igLive.phoneHasAudio}
                    phone1Ready={igLive.phone1Ready}
                    phone2Ready={igLive.phone2Ready}
                    phone1HasAudio={igLive.phone1HasAudio}
                    phone2HasAudio={igLive.phone2HasAudio}
                    phone1Transport={igLive.phone1Transport}
                    phone2Transport={igLive.phone2Transport}
                    phone1LastFrameAgeMs={igLive.phone1LastFrameAgeMs}
                    phone2LastFrameAgeMs={igLive.phone2LastFrameAgeMs}
                    failoverNotice={igLive.failoverNotice}
                    onClearFailoverNotice={igLive.clearFailoverNotice}
                    onReconnectSlot={igLive.reconnectSlot}
                    localCameraActive={localCameraActive}
                    localCameraStarting={localCameraStarting}
                    localCameraError={localCameraError}
                    localVideoDevices={igLive.localVideoDevices}
                    localAudioDevices={igLive.localAudioDevices}
                    audioLevel={igLive.audioLevel}
                    hasAudioSignal={igLive.hasAudioSignal}
                    audioSilenceWarning={igLive.audioSilenceWarning}
                    phoneTransport={igLive.phoneTransport}
                    igPreviewViewers={igLive.igPreviewViewers}
                    activeVideoEl={igLive.activeVideoEl}
                    broadcastCanvasEl={igLive.broadcastCanvasEl}
                    fallbackImgEl={igLive.fallbackImgEl}
                    logoImgEl={igLive.logoImgEl}
                    isDesktopApp={isDesktopApp}
                    onUpdateConfig={igLive.updateConfig}
                    onStartLocalCamera={startLocalCamera}
                    onStopLocalCamera={stopLocalCamera}
                    onStartLive={igLive.startLive}
                    onStopLive={igLive.stopLive}
                    onTestSignal={igLive.testSignal}
                    onOpenPhoneQrHttps={() => {
                      setRemoteModalDefaultHttps(true);
                      setShowRemoteModal(true);
                    }}
                    onRefreshDevices={() => void igLive.refreshDevices()}
                    publishedStudioArts916={studioEnabled ? publishedStudioArts916 : []}
                    activeStudioArtId={studioEnabled ? activeStudioArt916Id : null}
                    activeStudioArtAsOverlay={studioEnabled ? activeStudioArt916AsOverlay : false}
                    onSelectStudioArt916={
                      studioEnabled
                        ? (id) => {
                            setActiveStudioArt916Id(id);
                            setActiveStudioArt916StartedAt(Date.now());
                          }
                        : undefined
                    }
                    onToggleStudioArtOverlay={
                      studioEnabled ? setActiveStudioArt916AsOverlay : undefined
                    }
                    canOpenStudio={studioEnabled && (!isBasicMode || features.tabs.studio)}
                    onOpenStudio={studioEnabled ? () => handleEditInStudio() : undefined}
                    pixConfig={pixConfig}
                    instagramConfig={instagramConfig}
                  />
                </Suspense>
              )}
            </div>
          </div>
        );
      })}

      {/* Minimized Fallback Dock (Web Preview only) */}
      {(['studio', 'emet-pc', 'dmx', 'instagram-live'] as DesktopModuleId[]).some(
        (id) => fallbackModuleWindows[id] === 'minimized'
      ) && (
        <div className="fixed bottom-3 right-3 z-50 flex items-center gap-2 rounded-lg border border-studio-border bg-studio-panel/95 p-1.5 shadow-xl backdrop-blur">
          {(['studio', 'emet-pc', 'dmx', 'instagram-live'] as DesktopModuleId[])
            .filter((id) => fallbackModuleWindows[id] === 'minimized')
            .map((id) => {
              const label =
                id === 'studio'
                  ? 'Estúdio'
                  : id === 'emet-pc'
                    ? 'Emet PC'
                    : id === 'dmx'
                      ? 'Mesa DMX'
                      : 'Live Instagram';
              return (
                <div
                  key={id}
                  className="flex items-center gap-1 rounded-md border border-studio-border bg-studio-surface pl-2.5 pr-1 py-1 text-xs font-medium text-studio-text"
                >
                  <button
                    type="button"
                    onClick={() => openIndependentModule(id)}
                    className="hover:text-blue-400 whitespace-nowrap"
                    title={`Restaurar janela ${label}`}
                  >
                    {label}
                  </button>
                  <button
                    type="button"
                    onClick={() => closeFallbackModule(id)}
                    title={`Fechar ${label}`}
                    className="flex h-5 w-5 items-center justify-center rounded text-studio-muted hover:bg-rose-500/20 hover:text-rose-400"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
        </div>
      )}
    </>
  );
}

export default function App() {
  const mode = new URLSearchParams(window.location.search).get('mode');

  useEffect(() => {
    if (mode === 'projector' || mode === 'stage') {
      applyThemeToDocument('dark', true);
    }
  }, [mode]);

  if (mode === 'projector') {
    return <ProjectorScreen />;
  }

  if (mode === 'stage') {
    return <StageReturnScreen />;
  }

  if (mode === 'remote') {
    return <MobileRemoteScreen />;
  }

  if (mode === 'pulpit') {
    return <EmetPulpitReturnScreen />;
  }

  if (mode === 'studio') {
    return <StudioModuleWindow />;
  }

  if (mode === 'emet-pc') {
    return <EmetPcModuleWindow />;
  }

  if (mode === 'dmx') {
    return <DmxModuleWindow />;
  }

  if (mode === 'instagram-live') {
    return <InstagramLiveModuleWindow />;
  }

  if (mode === 'mobile-studio') {
    return (
      <Suspense
        fallback={
          <div className="flex h-[100dvh] items-center justify-center bg-studio-bg text-xs text-studio-muted">
            Carregando Lumina Studio...
          </div>
        }
      >
        <StandaloneMobileStudioWindow />
      </Suspense>
    );
  }

  return <OperatorStudio />;
}
