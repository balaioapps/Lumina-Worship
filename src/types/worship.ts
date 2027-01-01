import type {
  StudioArt,
  StudioArtRecord,
  StudioBrandKit,
  StudioCatalogState,
  StudioLiveLoopState,
  StudioPlaylistRecord,
  StudioTransition,
} from './studio';

export type SlideAlignment = 'auto' | 'center' | 'left';
export type TransitionStyle = 'cinematic' | 'dissolve' | 'slide' | 'zoom' | 'blur' | 'instant';
export type TypographyStyle =
  | 'editorial'
  | 'editorial-pulse'
  | 'editorial-pulse-free'
  | 'minimal'
  | 'cinema'
  | 'bold'
  | 'script'
  | 'outline'
  | 'classic'
  | 'highlight';
export type BackgroundEffect =
  | 'fog'
  | 'rays'
  | 'particles'
  | 'aurora'
  | 'starfield'
  | 'geometric'
  | 'cross'
  | 'fire'
  | 'clouds'
  | 'prism'
  | 'liquid'
  | 'halo'
  | 'topo'
  | 'mosaic';
export type BibleTranslation =
  | 'NVI'
  | 'ARA'
  | 'NTLH'
  | 'ACF'
  | 'ARC'
  | 'NVT'
  | 'NAA'
  | 'KJA'
  | 'A21'
  | 'NBV'
  | 'VFL'
  | 'MSG'
  | 'TB'
  | 'OL'
  | 'CNBB';
export type NoticeCategory = 'geral' | 'estacionamento' | 'oferta' | 'agenda';
export type MediaFitMode = 'contain' | 'cover';
export type LyricVerticalPosition = 'top' | 'center' | 'bottom';
export type StageTheme = 'obsidian' | 'high-contrast' | 'midnight-blue' | 'paper-light';
export type StageProfile = 'general' | 'musicians' | 'pulpit';
export type StageAlertTarget = 'all' | 'musicians' | 'pulpit';
export type MusiciansLayoutMode = 'auto' | '1col' | '2col' | '3col';

export interface AlignedChordLine {
  chords: string;
  lyric: string;
}

export interface SongSlide {
  id: string;
  text: string;
  section?: string;
  chords?: string;
  /** Column-aligned chord + lyric line pairs (Cifra Club format) rendered exclusively on Musicians Stage Return */
  chordLines?: AlignedChordLine[];
  /** Manual word index override (0-based). Undefined = automatic smart emphasis. -1 = no italic emphasis */
  emphasisIndex?: number;
  alignment?: SlideAlignment;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  musicalKey?: string;
  /** Original imported key preserved as immutable base for lossless musician transposition */
  originalKey?: string;
  /** Global band transposition offset in semitones (-11..11), controlled exclusively by Musicians Stage Return */
  transposeSemitones?: number;
  /** Global enharmonic preference (# vs b), controlled by Musicians Stage Return */
  preferFlats?: boolean;
  bpm?: number;
  /** Optional linked visual theme or custom media applied automatically when projecting */
  themeId?: string;
  customMediaId?: string | null;
  typographyStyle?: TypographyStyle;
  /** Optional linked DMX lighting scene applied automatically when projecting (Advanced Mode) */
  dmxSceneId?: string;
  /** Optional per-section DMX lighting cues (normalized section key -> DmxScene.id) for live cue switching */
  dmxSectionScenes?: Record<string, string>;
  /** Optional lighting designer concept note generated for this song */
  dmxAiSummary?: string;
  /** Explicit slide line-density mode chosen by operator */
  slideDensity?: 'short' | 'grouped' | 'full';
  /** Canonical source lyrics preserved for lossless switching between 1 linha, 2-3 linhas and Bloco (4) */
  sourceLyrics?: string;
  /** Full untouched chord + lyric sheet (e.g. Cifra Club) rendered as a complete sheet on Musicians Stage Return */
  chordSheet?: string;
  slides: SongSlide[];
  updatedAt: number;
}

export interface BibleVerse {
  verse: number;
  text: string;
}

export interface BibleBook {
  id: number;
  name: string;
  abbrev: string;
  aliases: string[];
  chapters: number;
  testament: 'AT' | 'NT';
}

export interface NoticeItem {
  id: string;
  title: string;
  body: string;
  category: NoticeCategory;
  updatedAt: number;
}

export type ThemeTopicCategory =
  | 'culto'
  | 'natureza'
  | 'biblia'
  | 'sacro'
  | 'fogo'
  | 'aurora'
  | 'jovens';

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  effect: BackgroundEffect;
  baseColor: string;
  midColor: string;
  glowColor: string;
  accentColor: string;
  cloudOpacity: number;
  vignetteStrength: number;
  minimal?: boolean;
  collection?: 'cmg' | 'bible';
  topic?: ThemeTopicCategory;
  tags?: string[];
  preserveColor?: boolean;
  photoFilter?: string;
  objectPosition?: string;
  /** Optional bundled 16:9 photographic artwork blended with live atmospheric FX */
  backdropImageUrl?: string;
}

export interface CustomMediaBg {
  id: string;
  name: string;
  kind: 'image' | 'video';
  mimeType: string;
  createdAt: number;
}

export interface PresentationMediaItem {
  id: string;
  name: string;
  kind: 'image' | 'video';
  mimeType: string;
  fit: MediaFitMode;
  includeInCarousel: boolean;
  createdAt: number;
}

export interface SermonSlide {
  id: string;
  mediaId: string;
  label: string;
}

export interface SermonDeck {
  id: string;
  name: string;
  source: 'pdf' | 'images';
  fit: MediaFitMode;
  slides: SermonSlide[];
  createdAt: number;
}

export type PixThemeId =
  | 'global'
  | 'esmeralda-dourado'
  | 'azul-nobre'
  | 'ouro-sagrado'
  | 'minimal-escuro'
  | 'claro-clean';

export type InstagramThemeId =
  | 'global'
  | 'insta-vibrante'
  | 'rosa-editorial'
  | 'noite-neon'
  | 'dourado-moderno'
  | 'minimal-claro';

export interface PixTextScales {
  badge?: number;
  headline?: number;
  subtitle?: number;
  keyLabel?: number;
  pixKey?: number;
  merchantName?: number;
  bankInfo?: number;
  verseText?: number;
  qrCaption?: number;
  qrSize?: number;
}

export interface InstagramTextScales {
  badge?: number;
  headline?: number;
  subtitle?: number;
  profileLabel?: number;
  handle?: number;
  ctaText?: number;
  qrCaption?: number;
  qrSize?: number;
}

export interface PixOfferConfig {
  headline: string;
  subtitle: string;
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  bankInfo: string;
  verseText: string;
  themeId?: PixThemeId;
  customBgMediaId?: string | null;
  bgOverlayOpacity?: number;
  textScales?: PixTextScales;
}

export interface InstagramConfig {
  handle: string;
  headline: string;
  subtitle: string;
  ctaText: string;
  themeId?: InstagramThemeId;
  customBgMediaId?: string | null;
  bgOverlayOpacity?: number;
  textScales?: InstagramTextScales;
}

export interface CountdownState {
  active: boolean;
  running: boolean;
  headline: string;
  subtext: string;
  durationSeconds: number;
  remainingSeconds: number;
  /** Epoch ms when countdown hits 0 if running */
  targetTimestamp: number | null;
  /** 'duration' (countdown by seconds) or 'target-time' (clock HH:MM like 00:00) */
  mode?: 'duration' | 'target-time';
  /** HH:MM clock target when mode === 'target-time' */
  targetTime?: string;
  /** Optional celebration text shown when countdown hits 00:00 */
  finishMessage?: string;
}

export interface PreacherTimerState {
  active: boolean;
  running: boolean;
  durationSeconds: number;
  remainingSeconds: number;
  /** Epoch ms when timer hits 0 if running (can go negative for overtime) */
  targetTimestamp: number | null;
  warningThresholdSeconds: number;
  allowOvertime: boolean;
}

export interface StageAlert {
  id: string;
  message: string;
  active: boolean;
  sentAt: number;
  target?: StageAlertTarget;
}

export interface StageDisplaySettings {
  fontScale: number; // 0.75 to 1.4
  musiciansFontScale?: number; // 0.65 to 1.6
  musiciansLayout?: MusiciansLayoutMode;
  showClock: boolean;
  showNextSlide: boolean;
  showPreacherTimer: boolean;
  showChords?: boolean;
  theme: StageTheme;
}

export type RecentHistoryItem =
  | {
      id: string;
      kind: 'song';
      songId: string;
      label: string;
      subtitle: string;
      projectedAt: number;
    }
  | {
      id: string;
      kind: 'bible';
      translation: BibleTranslation;
      bookId: number;
      bookName: string;
      chapter: number;
      startVerse: number;
      endVerse: number;
      label: string;
      subtitle: string;
      projectedAt: number;
    };

export interface EmetBibleRef {
  id: string;
  bookId: number;
  bookName: string;
  abbrev: string;
  chapter: number;
  startVerse: number;
  endVerse: number;
  label: string;
}

export type EmetOutlineBlockKind = 'cover' | 'point' | 'quote' | 'scripture';

export interface EmetOutlineBlock {
  id: string;
  kind: EmetOutlineBlockKind;
  label: string;
  headline: string;
  body: string;
  stageNotes?: string;
  bibleRef?: EmetBibleRef;
}

export interface EmetOutline {
  id: string;
  title: string;
  preacher?: string;
  dateLabel?: string;
  baseScripture?: string;
  translation: BibleTranslation;
  fileName: string;
  blocks: EmetOutlineBlock[];
  references: EmetBibleRef[];
  createdAt: number;
  updatedAt: number;
}

export type LiveContent =
  | {
      kind: 'song';
      songId: string;
      songTitle: string;
      artist: string;
      musicalKey?: string;
      originalKey?: string;
      transposeSemitones?: number;
      preferFlats?: boolean;
      bpm?: number;
      slideIndex: number;
      totalSlides: number;
      slide: SongSlide;
      prevSlide?: SongSlide | null;
      nextSlide?: SongSlide | null;
      allSlides?: SongSlide[];
      chordSheet?: string;
    }
  | {
      kind: 'bible';
      translation: BibleTranslation;
      bookId: number;
      bookName: string;
      chapter: number;
      startVerse: number;
      endVerse: number;
      text: string;
      fullText?: string;
      partIndex?: number;
      totalParts?: number;
      nextPreview?: string | null;
      secondaryTranslation?: BibleTranslation;
      secondaryText?: string;
      secondaryFullText?: string;
      emetContext?: {
        outlineId: string;
        outlineTitle: string;
        blockIndex: number;
        totalBlocks: number;
        label: string;
      };
    }
  | {
      kind: 'outline';
      outlineId: string;
      outlineTitle: string;
      preacher?: string;
      blockIndex: number;
      totalBlocks: number;
      blockKind: 'cover' | 'point' | 'quote';
      label: string;
      headline: string;
      body?: string;
      stageNotes?: string;
      nextPreview?: string | null;
    }
  | {
      kind: 'notice';
      noticeId: string;
      title: string;
      body: string;
      category: NoticeCategory;
    }
  | {
      kind: 'media';
      mediaId: string;
      name: string;
      mediaKind: 'image' | 'video';
      fit: MediaFitMode;
      playing: boolean;
      muted: boolean;
      loop: boolean;
      restartNonce?: number;
    }
  | {
      kind: 'sermon';
      deckId: string;
      deckName: string;
      slideIndex: number;
      totalSlides: number;
      mediaId: string;
      nextMediaId?: string | null;
      fit: MediaFitMode;
    }
  | {
      kind: 'pix';
      config: PixOfferConfig;
    }
  | {
      kind: 'instagram';
      config: InstagramConfig;
    }
  | {
      kind: 'studio-art';
      artId: string;
      art: StudioArt;
      pixConfig?: PixOfferConfig;
      instagramConfig?: InstagramConfig;
      playlistId?: string;
      playlistName?: string;
      slideIndex?: number;
      totalSlides?: number;
      transition?: StudioTransition;
      startedAt?: number;
      nonce?: number;
    }
  | {
      kind: 'idle';
    };

export interface ProjectionSettings {
  themeId: string;
  customMediaId: string | null;
  bibleThemeId?: string;
  bibleCustomMediaId?: string | null;
  motionSpeed: number; // 0.25 to 2.0
  smokeIntensity?: number; // 0.0 to 1.0 (default 0.55)
  smokeSpeed?: number; // 0.0 to 2.0 (default 0.85)
  scrimOpacity: number; // 0.1 to 0.85
  fontScale: number; // 0.8 to 1.3
  verticalPosition: LyricVerticalPosition;
  textShadowStrength: number; // 0.2 to 1.0
  autoSplitLongVerses: boolean;
  transition: TransitionStyle;
  typographyStyle: TypographyStyle;
  churchName: string;
  churchSubtitle: string;
  churchLogoId: string | null;
  showChurchNameWithLogo: boolean;
  logoWatermark: boolean;
}

export interface LiveCameraState {
  active: boolean;
  mode: 'fullscreen' | 'background';
  source: 'remote' | 'local';
  fit: MediaFitMode;
  mirror: boolean;
  sessionId: number;
}

export interface InstagramLiveOverlays {
  bible: boolean;
  song: boolean;
  outline: boolean;
  lowerThird: boolean;
  logo: boolean;
  pix: boolean;
}

export type InstagramOverlaySlotKey = 'primary' | 'lowerThird' | 'logo';

export interface InstagramOverlayItemLayout {
  x: number; // 0..100 (% center horizontal)
  y: number; // 0..100 (% center vertical)
  scale: number; // 0.45..2.2
  widthPct?: number; // 40..96 (card width % for primary & lowerThird)
}

export interface InstagramOverlayLayoutMap {
  primary: InstagramOverlayItemLayout;
  lowerThird: InstagramOverlayItemLayout;
  logo: InstagramOverlayItemLayout;
}

export type InstagramLiveConfigPatch = Partial<
  Omit<InstagramLiveConfig, 'overlays' | 'overlayLayout'>
> & {
  overlays?: Partial<InstagramLiveOverlays>;
  overlayLayout?: Partial<{
    primary: Partial<InstagramOverlayItemLayout>;
    lowerThird: Partial<InstagramOverlayItemLayout>;
    logo: Partial<InstagramOverlayItemLayout>;
  }>;
};

export interface InstagramLiveConfig {
  videoSource: 'local' | 'remote' | 'remote-1' | 'remote-2';
  audioSource: 'local' | 'remote';
  localVideoDeviceId: string;
  localAudioDeviceId: string;
  audioMuted: boolean;
  audioGain: number; // 0..2
  audioDelayMs: number; // 0..1000
  mirror: boolean;
  fit: MediaFitMode;
  sceneMode?: 'camera' | 'camera-art' | 'standby';
  autoFailover?: boolean;
  rtmpUrl: string;
  streamKey: string;
  overlays: InstagramLiveOverlays;
  overlayLayout?: InstagramOverlayLayoutMap;
}

export interface InstagramLiveStatus {
  state: 'idle' | 'starting' | 'live' | 'reconnecting' | 'error';
  startedAt: number | null;
  elapsedSeconds: number;
  error: string | null;
  ffmpegAvailable: boolean;
  ffmpegPath: string | null;
  bytesSent: number;
  bitrateKbps: number;
  fps: number;
  reconnectAttempt: number;
  spawnSeq?: number;
}

export interface RemoteInstagramLiveSummary {
  config: {
    videoSource: 'local' | 'remote' | 'remote-1' | 'remote-2';
    audioSource: 'local' | 'remote';
    audioMuted: boolean;
    audioGain: number;
    audioDelayMs: number;
    mirror: boolean;
    fit: MediaFitMode;
    autoFailover?: boolean;
    rtmpUrl: string;
    hasStreamKey: boolean;
    streamKeyLast4: string;
    overlays: InstagramLiveOverlays;
    overlayLayout?: InstagramOverlayLayoutMap;
  };
  status: InstagramLiveStatus;
  phoneReady: boolean;
  phoneHasAudio: boolean;
  phoneTransport?: 'webrtc' | 'mjpeg' | 'none';
  phone1Ready?: boolean;
  phone2Ready?: boolean;
  phone1HasAudio?: boolean;
  phone2HasAudio?: boolean;
  phone1Transport?: 'webrtc' | 'mjpeg' | 'none';
  phone2Transport?: 'webrtc' | 'mjpeg' | 'none';
  phone1LastFrameAgeMs?: number;
  phone2LastFrameAgeMs?: number;
  failoverNotice?: string | null;
  audioSilenceWarning?: boolean;
  hasAudioSignal?: boolean;
  localAudioLevel: number;
}

export interface LiveOutputState {
  revision: number;
  content: LiveContent;
  blackout: boolean;
  clearText: boolean;
  logoMode: boolean;
  liveCamera?: LiveCameraState;
  lowerThird: {
    active: boolean;
    title: string;
    body: string;
    category: NoticeCategory;
    expiresAt?: number | null;
    durationSeconds?: number;
  };
  countdown: CountdownState;
  preacherTimer: PreacherTimerState;
  stageAlert: StageAlert | null;
  stageSettings: StageDisplaySettings;
  settings: ProjectionSettings;
}

export interface StageServiceOrderItem {
  id: string;
  type: ServiceItem['type'];
  label: string;
  subtitle?: string;
}

export interface StageOutlineBlockSummary {
  id: string;
  kind: EmetOutlineBlockKind;
  label: string;
  headline: string;
  body?: string;
  stageNotes?: string;
}

export type SuggestedVerseSource = 'reference' | 'quote';

export type BibleIndexStatus = 'idle' | 'indexing' | 'ready' | 'error';

export interface SuggestedVerse {
  id: string;
  bookId: number;
  bookName: string;
  bookAbbrev: string;
  chapter: number;
  startVerse: number;
  endVerse: number;
  referenceLabel: string;
  sourceTranslation: string;
  projectionTranslation: BibleTranslation;
  text: string;
  confidence: number;
  matchedBy: SuggestedVerseSource;
  heardSnippet: string;
  detectedAt: number;
}

export type AutoListenStatus =
  | 'idle'
  | 'model-missing'
  | 'downloading'
  | 'loading'
  | 'listening'
  | 'listening-bible'
  | 'paused-manual'
  | 'waiting-song'
  | 'error';

export type AutoListenModelProfile = 'fast' | 'balanced';

export interface AutoListenState {
  enabled: boolean;
  status: AutoListenStatus;
  modelProfile: AutoListenModelProfile;
  modelReady: boolean;
  audioLevel: number; // 0..1 real RMS signal
  lastHeardText: string;
  lastMatchConfidence: number; // 0..1
  lastMatchSlideIndex: number | null;
  lastJumpAt: number | null;
  manualHoldUntil: number | null;
  deviceId: string;
  deviceLabel: string;
  downloadProgress: number; // 0..1
  downloadLabel?: string;
  errorMessage: string | null;
  listenFocus?: 'song' | 'bible';
  suggestedVerse?: SuggestedVerse | null;
  recentSuggestedVerses?: SuggestedVerse[];
  bibleIndexStatus?: BibleIndexStatus;
  bibleIndexedCount?: number;
  bibleIndexTotal?: number;
}

export interface AutoListenPreferences {
  preferredDeviceId: string;
  modelProfile: AutoListenModelProfile;
  sensitivity: number; // 0.01..0.25 (RMS VAD threshold)
  confidenceThreshold: number; // 0.35..0.85
  cooldownSeconds: number; // 1.5..8
  manualHoldSeconds: number; // 3..15
  verseDetectionEnabled?: boolean;
}

export interface StageBroadcastPayload {
  updatedAt: number;
  liveState: LiveOutputState;
  autoListen?: AutoListenState;
  songSlides?: SongSlide[];
  songChordSheet?: string;
  songOriginalKey?: string;
  serviceOrder?: {
    serviceName: string;
    activeItemId: string | null;
    items: StageServiceOrderItem[];
  };
  activeOutline?: {
    id: string;
    title: string;
    preacher?: string;
    baseScripture?: string;
    activeBlockIndex: number;
    blocks: StageOutlineBlockSummary[];
  } | null;
}

export interface RemoteSlideCue {
  index: number;
  label: string;
  text: string;
  section?: string;
}

export interface RemoteServiceSummary {
  id: string;
  name: string;
  date: string;
  itemCount: number;
}

export interface RemoteSongSummary {
  id: string;
  title: string;
  artist: string;
  slideCount: number;
  lyricsText?: string;
}

export interface RemoteOutlineSummary {
  id: string;
  title: string;
  preacher?: string;
  blockCount: number;
  translation: BibleTranslation;
}

export interface RemoteSermonDeckSummary {
  id: string;
  name: string;
  slideCount: number;
  coverMediaId?: string | null;
  hasThumb?: boolean;
}

export interface RemoteMediaSummary {
  id: string;
  name: string;
  kind: 'image' | 'video';
  fit?: MediaFitMode;
  hasThumb?: boolean;
}

export interface RemoteNoticeSummary {
  id: string;
  title: string;
  body: string;
  category: NoticeCategory;
}

export interface RemoteSnapshot {
  updatedAt: number;
  modeLabel: string;
  title: string;
  subtitle: string;
  contentKind: LiveContent['kind'];
  activeIndex: number;
  currentText: string;
  nextText: string;
  cues: RemoteSlideCue[];
  blackout: boolean;
  clearText: boolean;
  logoMode: boolean;
  liveCamera?: {
    active: boolean;
    mode: 'fullscreen' | 'background';
    source: 'remote' | 'local';
  };
  canPrev: boolean;
  canNext: boolean;
  carouselActive: boolean;
  autoListen?: AutoListenState;
  activeIds?: {
    songId?: string;
    outlineId?: string;
    deckId?: string;
    mediaId?: string;
    noticeId?: string;
  };
  mediaControl?: {
    playing: boolean;
    muted: boolean;
    loop: boolean;
  } | null;
  lowerThird: {
    active: boolean;
    title: string;
    body: string;
  };
  countdown: {
    active: boolean;
    running: boolean;
    headline: string;
    durationSeconds: number;
    remainingSeconds: number;
    targetTimestamp: number | null;
  };
  preacherTimer: {
    active: boolean;
    running: boolean;
    durationSeconds: number;
    remainingSeconds: number;
    targetTimestamp: number | null;
  };
  stageAlert: string | null;
  bible: {
    translation: BibleTranslation;
    bookId: number;
    bookName: string;
    chapter: number;
    startVerse?: number;
    autoSplit: boolean;
  };
  activeServiceId: string;
  services: RemoteServiceSummary[];
  activeServiceItems: ServiceItem[];
  songs: RemoteSongSummary[];
  outlines: RemoteOutlineSummary[];
  sermonDecks: RemoteSermonDeckSummary[];
  mediaItems: RemoteMediaSummary[];
  notices: RemoteNoticeSummary[];
  pix: {
    configured: boolean;
    headline: string;
  };
  instagram?: {
    configured: boolean;
    handle: string;
    headline: string;
  };
  instagramLive?: RemoteInstagramLiveSummary;
  settings: {
    themeId: string;
    customMediaId?: string | null;
    bibleThemeId?: string;
    bibleCustomMediaId?: string | null;
    fontScale: number;
    verticalPosition: LyricVerticalPosition;
    typographyStyle: TypographyStyle;
    scrimOpacity: number;
    logoWatermark: boolean;
  };
  dmx?: {
    blackout: boolean;
    masterDimmer: number;
    fadeSeconds: number;
    chaseTransitionSeconds?: number;
    chasePaused?: boolean;
    autoCycle?: DmxAutoCycleConfig;
    activeSceneId: string | null;
    activeChaseId: string | null;
    syncWithBlackout: boolean;
    logoSceneId: string | null;
    bibleSceneId?: string | null;
    sermonSceneId?: string | null;
    noticeSceneId?: string | null;
    zones: DmxZone[];
    liveValues: Record<string, DmxRgbwValues>;
    scenes: Array<{
      id: string;
      name: string;
      description?: string;
      accentHex: string;
      fadeSeconds: number;
      masterDimmer: number;
      builtin?: boolean;
    }>;
    chases: DmxChase[];
    flashButtons?: DmxFlashButton[];
    activeFlashId?: string | null;
    customColorPads?: DmxCustomColorPad[];
    rgbCalibration: { r: number; g: number; b: number; w: number };
    groupCalibrations?: Record<string, DmxGroupCalibration>;
  };
  escalas?: {
    members: TeamMember[];
    rosters: ScheduleRoster[];
  };
}

export type RemoteWorkspaceSlice =
  | 'library'
  | 'media'
  | 'studio'
  | 'operations'
  | 'settings';

export interface RemoteWorkspaceEntry<T = unknown> {
  version: number;
  updatedAt: number;
  data: T;
}

export interface RemoteWorkspaceLibrarySlice {
  songs: Song[];
  services: WorshipService[];
  activeServiceId: string | null;
  sermonDecks: SermonDeck[];
  emetOutlines: EmetOutline[];
}

export interface RemoteWorkspaceMediaSlice {
  customMedia: CustomMediaBg[];
  presentationMedia: PresentationMediaItem[];
  pixConfig: PixOfferConfig;
  instagramConfig: InstagramConfig;
  customThemes: ThemePreset[];
}

export interface RemoteWorkspaceStudioSlice {
  catalog: StudioCatalogState;
  brandKit: StudioBrandKit;
  activeArt916Id: string | null;
  activeArt916AsOverlay: boolean;
  loopState: StudioLiveLoopState;
}

export interface RemoteWorkspaceOperationsSlice {
  notices: NoticeItem[];
  teamMembers: TeamMember[];
  scheduleRosters: ScheduleRoster[];
  dmxConfig: DmxLightingConfig;
}

export interface RemoteWorkspaceSettingsSlice {
  projectionSettings: ProjectionSettings;
  isBasicMode: boolean;
  dmxEnabled: boolean;
  igLiveEnabled: boolean;
  studioEnabled: boolean;
  instagramLiveConfig?: {
    rtmpUrl: string;
    hasStreamKey: boolean;
    streamKeyLast4: string;
    fps: number;
    bitrateKbps: number;
    bufferMs?: number;
  };
}

export interface RemoteWorkspaceState {
  library?: RemoteWorkspaceEntry<RemoteWorkspaceLibrarySlice>;
  media?: RemoteWorkspaceEntry<RemoteWorkspaceMediaSlice>;
  studio?: RemoteWorkspaceEntry<RemoteWorkspaceStudioSlice>;
  operations?: RemoteWorkspaceEntry<RemoteWorkspaceOperationsSlice>;
  settings?: RemoteWorkspaceEntry<RemoteWorkspaceSettingsSlice>;
}

export type RemoteCommandPayload =
  | { action: 'NEXT' }
  | { action: 'PREV' }
  | { action: 'JUMP'; index: number }
  | { action: 'NEXT_SERVICE_ITEM' }
  | { action: 'TOGGLE_BLACKOUT' }
  | { action: 'TOGGLE_CLEAR' }
  | { action: 'TOGGLE_LOGO' }
  | { action: 'CLEAR_LIVE' }
  | { action: 'SET_AUTO_LISTEN'; enabled: boolean }
  | { action: 'TOGGLE_AUTO_LISTEN' }
  | {
      action: 'OPEN_SUGGESTED_VERSE';
      verse: {
        bookId: number;
        chapter: number;
        startVerse: number;
        endVerse?: number;
        translation: BibleTranslation;
        sourceTranslation?: string;
      };
    }
  | {
      action: 'PROJECT_SUGGESTED_VERSE';
      verse: {
        bookId: number;
        chapter: number;
        startVerse: number;
        endVerse?: number;
        translation: BibleTranslation;
        sourceTranslation?: string;
        text?: string;
      };
    }
  | { action: 'DISMISS_SUGGESTED_VERSE'; id?: string }
  | { action: 'SELECT_SERVICE'; serviceId: string }
  | { action: 'ACTIVATE_SERVICE_ITEM'; itemId: string }
  | { action: 'PROJECT_SONG'; songId: string; slideIndex?: number }
  | {
      action: 'IMPORT_AND_PROJECT_SONG';
      title: string;
      artist: string;
      lyrics: string;
      musicalKey?: string;
      chordSheet?: string;
    }
  | {
      action: 'PROJECT_BIBLE';
      translation: BibleTranslation;
      bookId: number;
      chapter: number;
      startVerse: number;
      endVerse?: number;
    }
  | { action: 'TOGGLE_AUTO_SPLIT' }
  | { action: 'PROJECT_OUTLINE'; outlineId: string; blockIndex?: number }
  | { action: 'PROJECT_SERMON_SLIDE'; deckId: string; slideIndex?: number }
  | { action: 'PROJECT_MEDIA'; mediaId: string }
  | {
      action: 'MEDIA_CONTROL';
      patch: Partial<{ playing: boolean; muted: boolean; loop: boolean; restart: boolean }>;
    }
  | { action: 'PROJECT_PIX' }
  | { action: 'PROJECT_INSTAGRAM' }
  | { action: 'PROJECT_NOTICE'; noticeId: string }
  | {
      action: 'SET_LOWER_THIRD';
      notice: { title: string; body: string; category?: NoticeCategory } | null;
    }
  | { action: 'TOGGLE_CAROUSEL' }
  | {
      action: 'SET_COUNTDOWN';
      active: boolean;
      minutes?: number;
      label?: string;
    }
  | {
      action: 'PREACHER_TIMER';
      op: 'start' | 'pause' | 'reset' | 'set_minutes' | 'toggle_visible';
      minutes?: number;
    }
  | { action: 'SEND_STAGE_ALERT'; message: string | null; target?: StageAlertTarget }
  | {
      action: 'SET_LIVE_CAMERA';
      active: boolean;
      mode?: 'fullscreen' | 'background';
      source?: 'remote' | 'local';
      fit?: MediaFitMode;
      mirror?: boolean;
    }
  | {
      action: 'IG_LIVE_UPDATE_CONFIG';
      patch: InstagramLiveConfigPatch;
    }
  | { action: 'IG_LIVE_START' }
  | { action: 'IG_LIVE_STOP' }
  | {
      action: 'UPDATE_SETTINGS';
      patch: Partial<{
        themeId: string;
        bibleThemeId: string;
        fontScale: number;
        verticalPosition: LyricVerticalPosition;
        typographyStyle: TypographyStyle;
        scrimOpacity: number;
        logoWatermark: boolean;
        customMediaId: string | null;
        bibleCustomMediaId: string | null;
      }>;
    }
  | { action: 'UPDATE_FULL_SETTINGS'; patch: Partial<ProjectionSettings> }
  | { action: 'TOGGLE_BASIC_MODE'; isBasicMode?: boolean }
  | { action: 'DMX_TRIGGER_SCENE'; sceneId: string }
  | { action: 'DMX_TOGGLE_BLACKOUT' }
  | { action: 'DMX_SET_MASTER'; value: number }
  | { action: 'DMX_SET_FADE'; seconds: number }
  | { action: 'DMX_SET_CHASE_TRANSITION'; seconds: number }
  | { action: 'DMX_TOGGLE_CHASE_PAUSE'; paused?: boolean }
  | { action: 'DMX_SET_AUTO_CYCLE'; patch: Partial<DmxAutoCycleConfig> }
  | { action: 'DMX_AUTO_CYCLE_STEP'; direction: 'prev' | 'next' }
  | {
      action: 'DMX_SET_SCOPE_COLOR';
      scope: string;
      values: Partial<DmxRgbwValues>;
    }
  | { action: 'DMX_SAVE_SCENE'; name: string; accentHex: string; description?: string; fadeSeconds?: number }
  | { action: 'DMX_UPDATE_SCENE'; sceneId: string }
  | { action: 'DMX_DUPLICATE_SCENE'; sceneId: string }
  | { action: 'DMX_REORDER_SCENE'; sceneId: string; direction: 'up' | 'down' }
  | { action: 'DMX_DELETE_SCENE'; sceneId: string }
  | { action: 'DMX_FLASH_HOLD'; buttonId: string }
  | { action: 'DMX_FLASH_RELEASE'; buttonId?: string }
  | { action: 'DMX_SAVE_FLASH_BUTTONS'; buttons: DmxFlashButton[] }
  | { action: 'DMX_TOGGLE_CHASE'; chaseId: string }
  | {
      action: 'DMX_SAVE_CHASE';
      chase: {
        id?: string;
        name: string;
        effect: DmxChase['effect'];
        speedBpm: number;
        cycleSeconds?: number;
        holdSeconds?: number;
        minBrightness?: number;
        maxBrightness?: number;
        direction?: DmxChaseDirection;
        primaryColor?: { r: number; g: number; b: number };
        secondaryColor?: { r: number; g: number; b: number };
        targetScope?: string;
        activate?: boolean;
      };
    }
  | { action: 'DMX_DELETE_CHASE'; chaseId: string }
  | {
      action: 'DMX_SET_AUTOMATION';
      patch: Partial<{
        syncWithBlackout: boolean;
        logoSceneId: string | null;
        bibleSceneId: string | null;
        sermonSceneId: string | null;
        noticeSceneId: string | null;
      }>;
    }
  | { action: 'DMX_UPDATE_CONFIG'; patch: Partial<DmxLightingConfig> }
  | {
      action: 'ESCALAS_TOGGLE_ASSIGNMENT';
      rosterId: string;
      dayId: string;
      role: string;
      memberId: string;
    }
  | { action: 'UPSERT_TEAM_MEMBER'; member: TeamMember }
  | { action: 'DELETE_TEAM_MEMBER'; memberId: string }
  | { action: 'UPSERT_SCHEDULE_ROSTER'; roster: ScheduleRoster }
  | { action: 'DELETE_SCHEDULE_ROSTER'; rosterId: string }
  | { action: 'UPSERT_SONG'; song: Song }
  | { action: 'DELETE_SONG'; songId: string }
  | { action: 'UPSERT_SERVICE'; service: WorshipService }
  | { action: 'DELETE_SERVICE'; serviceId: string }
  | { action: 'ADD_SERVICE_ITEM'; serviceId: string; item: ServiceItem }
  | { action: 'REMOVE_SERVICE_ITEM'; serviceId: string; itemId: string }
  | { action: 'MOVE_SERVICE_ITEM'; serviceId: string; itemId: string; direction: 'up' | 'down' }
  | { action: 'UPSERT_OUTLINE'; outline: EmetOutline }
  | { action: 'DELETE_OUTLINE'; outlineId: string }
  | { action: 'UPSERT_NOTICE'; notice: NoticeItem }
  | { action: 'DELETE_NOTICE'; noticeId: string }
  | { action: 'DELETE_MEDIA'; mediaId: string; kind: 'presentation' | 'custom' }
  | { action: 'UPDATE_PIX_CONFIG'; config: Partial<PixOfferConfig> }
  | { action: 'UPDATE_INSTAGRAM_CONFIG'; config: Partial<InstagramConfig> }
  | { action: 'UPSERT_CUSTOM_THEME'; theme: ThemePreset }
  | { action: 'DELETE_CUSTOM_THEME'; themeId: string }
  | { action: 'STUDIO_UPSERT_ART'; record: StudioArtRecord }
  | { action: 'STUDIO_DELETE_ART'; artId: string }
  | { action: 'STUDIO_PUBLISH_ART'; artId: string }
  | { action: 'STUDIO_UNPUBLISH_ART'; artId: string }
  | { action: 'STUDIO_UPSERT_PLAYLIST'; record: StudioPlaylistRecord }
  | { action: 'STUDIO_DELETE_PLAYLIST'; playlistId: string }
  | { action: 'STUDIO_PROJECT_ART'; artId: string; useDraft?: boolean }
  | { action: 'STUDIO_SET_ART_916'; artId: string | null; asOverlay?: boolean }
  | {
      action: 'STUDIO_TOGGLE_LOOP';
      op: 'start' | 'stop' | 'pause' | 'prev' | 'next';
      playlistId?: string;
    }
  | { action: 'STUDIO_UPDATE_BRAND_KIT'; brandKit: StudioBrandKit };

export type RemoteCommand = RemoteCommandPayload & {
  clientMsgId?: string;
};

export interface ServiceItem {
  id: string;
  type: 'song' | 'bible' | 'notice' | 'media' | 'pix' | 'sermon' | 'outline' | 'studio-art' | 'studio-loop';
  refId: string;
  label: string;
  subtitle?: string;
  mediaId?: string;
  /** Optional metadata for bible items in service order */
  bibleMeta?: {
    bookId: number;
    bookName: string;
    chapter: number;
    verse: number;
    translation: BibleTranslation;
  };
  /** Optional linked DMX lighting scene triggered automatically when this service item goes live */
  dmxSceneId?: string;
}

export interface WorshipService {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  notes?: string;
  items: ServiceItem[];
  updatedAt: number;
}

export interface EmetPairRequest {
  requestId: string;
  clientId: string;
  deviceName: string;
  ip: string;
  createdAt: number;
}

export interface EmetAuthorizedDevice {
  clientId: string;
  deviceName: string;
  ip: string;
  approvedAt: number;
  lastSeenAt: number;
}

export type DmxDriverMode = 'simulation' | 'open-dmx-ftdi' | 'enttec-pro';
export type DmxFixtureProfile =
  | 'rgb-3ch'
  | 'rgbw-4ch'
  | 'dimmer-rgbw-5ch'
  | 'dimmer-rgb-00-strobe-7ch'
  | 'par-7ch';

export interface DmxCalibrationMultipliers {
  r: number; // multiplier 0..1 (e.g. 0.25, 1.0)
  g: number; // multiplier 0..1
  b: number; // multiplier 0..1
  w?: number; // multiplier 0..1 (default 1.0)
}

export interface DmxGroupCalibration extends DmxCalibrationMultipliers {
  label?: string;
}

export interface DmxRgbwValues {
  dimmer: number; // 0..255
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
  w: number; // 0..255
  strobe?: number; // 0..255 (default 0; drives channel S on 7ch fixtures)
}

export interface DmxZone {
  id: string;
  name: string;
  startAddress: number; // 1..512
  profile: DmxFixtureProfile;
  enabled: boolean;
  group?: string; // e.g. 'Altar' | 'Laterais' | 'Fundo'
  stageZone?: string; // e.g. 'ALTAR' | 'LEFT_SIDE' | 'BACK' | 'RIGHT_SIDE'
  position?: {
    x: number; // 0..1 normalized stage width (left -> right)
    y: number; // 0..1 normalized stage depth (back -> front/altar)
  };
  calibration?: DmxCalibrationMultipliers; // optional per-zone multiplier override
}

export interface DmxCustomColorPad {
  id: string;
  label: string;
  hex: string;
  r: number; // 0..255 (preserved raw/calibrated pad value)
  g: number; // 0..255
  b: number; // 0..255
  w?: number; // 0..255
  dimmer?: number; // 0..255
  strobe?: number; // 0..255
  zones?: Record<string, Partial<DmxRgbwValues>>;
}

export interface DmxScene {
  id: string;
  name: string;
  description?: string;
  accentHex: string;
  fadeSeconds: number;
  masterDimmer: number; // 0..255
  zones: Record<string, DmxRgbwValues>;
  builtin?: boolean;
  aiGenerated?: boolean;
  songId?: string;
  sectionKey?: string;
}

export type DmxChaseDirection = 'normal' | 'reverse' | 'bounce';

export interface DmxAutoCycleConfig {
  enabled: boolean;
  mode: 'scenes' | 'chases';
  intervalSeconds: number;
  itemIds: string[];
  paused: boolean;
  nextSwitchAt?: number | null;
}

export interface DmxChase {
  id: string;
  name: string;
  /** Legacy / optional BPM representation kept in sync with cycleSeconds */
  speedBpm: number;
  /** Primary duration in seconds for one color change / cycle */
  cycleSeconds?: number;
  /** Optional pause in seconds holding each color/peak before transitioning */
  holdSeconds?: number;
  /** Minimum brightness percent (0..100) during the effect */
  minBrightness?: number;
  /** Maximum brightness percent (0..100) during the effect */
  maxBrightness?: number;
  /** Movement travel direction */
  direction?: DmxChaseDirection;
  effect: 'rainbow' | 'pulse' | 'wave' | 'strobe-sweep';
  active: boolean;
  /** Optional primary RGB color (0..255) for wave/pulse/strobe-sweep effects */
  primaryColor?: { r: number; g: number; b: number };
  /** Optional secondary RGB color (0..255) to blend with primaryColor */
  secondaryColor?: { r: number; g: number; b: number };
  /** Optional scope: 'all' (default) or 'group:<name>' */
  targetScope?: string;
}

export interface DmxFlashButton {
  id: string;
  label: string;
  accentHex: string;
  targetScope: string; // 'all' | 'group:altar' | 'group:u-surround' | 'group:<name>'
  r: number;
  g: number;
  b: number;
  w: number;
  dimmer: number; // 0..255
  strobe?: number; // 0..255
  fadeInSeconds: number; // 0..2
  fadeOutSeconds: number; // 0..3
}

export interface DmxLightingConfig {
  formatVersion?: string; // e.g. 'luzdmx_stage_v1'
  universe?: number; // default 1
  driverMode: DmxDriverMode;
  blackout: boolean;
  masterDimmer: number; // 0..255
  activeSceneId: string | null;
  fadeSeconds: number;
  /** Global transition duration in seconds when starting, stopping, or switching movements */
  chaseTransitionSeconds?: number;
  /** Freezes the currently running movement at its current frame/phase */
  chasePaused?: boolean;
  /** Optional automatic playlist rotating between selected scenes or movements */
  autoCycle?: DmxAutoCycleConfig;
  /** Momentary hold-to-flash buttons that temporarily override stage output and smoothly return on release */
  flashButtons?: DmxFlashButton[];
  syncWithBlackout: boolean;
  logoSceneId: string | null;
  bibleSceneId?: string | null;
  sermonSceneId?: string | null;
  noticeSceneId?: string | null;
  zones: DmxZone[];
  scenes: DmxScene[];
  liveValues: Record<string, DmxRgbwValues>;
  chases: DmxChase[];
  activeChaseId: string | null;
  rgbCalibration: {
    r: number; // 0..255
    g: number; // 0..255
    b: number; // 0..255
    w: number; // 0..255
  };
  groupCalibrations?: Record<string, DmxGroupCalibration>;
  customColorPads?: DmxCustomColorPad[];
  midiEnabled: boolean;
  midiMappings: Record<string, { type: 'cc' | 'note' | 'pc'; number: number }>;
}

export type TeamRole =
  | 'Projeção'
  | 'Sonoplastia'
  | 'Transmissão'
  | 'Direção de Vídeo'
  | 'Câmera 1'
  | 'Câmera 2'
  | 'Iluminação'
  | 'Fotografia'
  | 'Mídias Sociais'
  | 'Coordenação de Mídia';

export interface TeamMember {
  id: string;
  name: string;
  phone: string;
  roles: TeamRole[];
  notes?: string;
}

export interface ScheduleDay {
  id: string;
  date: string; // YYYY-MM-DD
  serviceName: string;
  assignments: Record<string, string[]>; // role -> memberIds[]
  notes?: string;
}

export interface ScheduleRoster {
  id: string;
  title: string;
  days: ScheduleDay[];
  createdAt: number;
  updatedAt: number;
}

export interface ViradaShowConfig {
  enabled: boolean;
  lightShowEnabled: boolean;
  audioEnabled: boolean;
  audioTrackId: string | null;
  audioFileName: string | null;
  audioDurationSec: number | null;
  audioVolume: number; // 0..1
  celebrationDurationSec: number; // seconds after 00:00
  syncLightsWithAudio: boolean; // keep lights running until audio ends (if longer)
}
