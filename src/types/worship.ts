export type SlideAlignment = 'auto' | 'center' | 'left';
export type TransitionStyle = 'cinematic' | 'dissolve' | 'slide' | 'instant';
export type TypographyStyle = 'editorial' | 'minimal' | 'cinema' | 'bold';
export type BibleTranslation = 'NVI' | 'ARA' | 'NTLH';
export type NoticeCategory = 'geral' | 'estacionamento' | 'oferta' | 'agenda';

export interface SongSlide {
  id: string;
  text: string;
  section?: string;
  /** Manual word index override (0-based). Undefined = automatic smart emphasis. -1 = no italic emphasis */
  emphasisIndex?: number;
  alignment?: SlideAlignment;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  musicalKey?: string;
  bpm?: number;
  /** Optional linked visual theme or custom media applied automatically when projecting */
  themeId?: string;
  customMediaId?: string | null;
  typographyStyle?: TypographyStyle;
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

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  baseColor: string;
  midColor: string;
  glowColor: string;
  accentColor: string;
  cloudOpacity: number;
  vignetteStrength: number;
  minimal?: boolean;
}

export interface CustomMediaBg {
  id: string;
  name: string;
  kind: 'image' | 'video';
  mimeType: string;
  createdAt: number;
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
}

export interface StageAlert {
  id: string;
  message: string;
  active: boolean;
  sentAt: number;
}

export type LiveContent =
  | {
      kind: 'song';
      songId: string;
      songTitle: string;
      artist: string;
      slideIndex: number;
      totalSlides: number;
      slide: SongSlide;
      nextSlide?: SongSlide | null;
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
      kind: 'idle';
    };

export interface ProjectionSettings {
  themeId: string;
  customMediaId: string | null;
  motionSpeed: number; // 0.25 to 2.0
  scrimOpacity: number; // 0.1 to 0.85
  fontScale: number; // 0.8 to 1.3
  transition: TransitionStyle;
  typographyStyle: TypographyStyle;
  churchName: string;
  churchSubtitle: string;
}

export interface LiveOutputState {
  revision: number;
  content: LiveContent;
  blackout: boolean;
  clearText: boolean;
  logoMode: boolean;
  lowerThird: {
    active: boolean;
    title: string;
    body: string;
    category: NoticeCategory;
  };
  countdown: CountdownState;
  stageAlert: StageAlert | null;
  settings: ProjectionSettings;
}

export interface RemoteSlideCue {
  index: number;
  label: string;
  text: string;
  section?: string;
}

export interface RemoteSnapshot {
  updatedAt: number;
  modeLabel: string;
  title: string;
  subtitle: string;
  activeIndex: number;
  currentText: string;
  nextText: string;
  cues: RemoteSlideCue[];
  blackout: boolean;
  clearText: boolean;
  logoMode: boolean;
  canPrev: boolean;
  canNext: boolean;
}

export type RemoteCommand =
  | { action: 'NEXT' }
  | { action: 'PREV' }
  | { action: 'JUMP'; index: number }
  | { action: 'TOGGLE_BLACKOUT' }
  | { action: 'TOGGLE_CLEAR' }
  | { action: 'TOGGLE_LOGO' };

export interface ServiceItem {
  id: string;
  type: 'song' | 'bible' | 'notice';
  refId: string;
  label: string;
  subtitle?: string;
  /** Optional metadata for bible items in service order */
  bibleMeta?: {
    bookId: number;
    bookName: string;
    chapter: number;
    verse: number;
    translation: BibleTranslation;
  };
}
