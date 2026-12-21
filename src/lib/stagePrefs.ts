import type { MusiciansLayoutMode, StageAlert, StageProfile, StageTheme } from '../types/worship';

export const STAGE_PROFILE_STORAGE_KEY = 'lumina_stage_device_profile_v1';
export const MUSICIANS_PREFS_STORAGE_KEY = 'lumina_stage_musicians_prefs_v2';
export const PULPIT_PREFS_STORAGE_KEY = 'lumina_stage_pulpit_prefs_v1';

export type MusiciansLayoutPreference = 'global' | MusiciansLayoutMode;

export interface MusiciansLocalPrefs {
  showChords: boolean;
  layoutOverride: MusiciansLayoutPreference;
  viewMode: 'triple' | 'full';
  preferFlats: boolean;
  showBpmPulse: boolean;
  fontOffset: number;
  theme: StageTheme;
  transposeBySong: Record<string, number>;
  capoBySong: Record<string, number>;
}

export interface PulpitLocalPrefs {
  showServiceOrder: boolean;
  showOutlineList: boolean;
  showClock: boolean;
  showTimer: boolean;
  fontOffset: number;
  theme: StageTheme;
  dismissedAlertId: string | null;
}

export const DEFAULT_MUSICIANS_PREFS: MusiciansLocalPrefs = {
  showChords: true,
  layoutOverride: 'global',
  viewMode: 'full',
  preferFlats: false,
  showBpmPulse: true,
  fontOffset: 0,
  theme: 'obsidian',
  transposeBySong: {},
  capoBySong: {},
};

export const DEFAULT_PULPIT_PREFS: PulpitLocalPrefs = {
  showServiceOrder: true,
  showOutlineList: true,
  showClock: true,
  showTimer: true,
  fontOffset: 0,
  theme: 'obsidian',
  dismissedAlertId: null,
};

export const STAGE_THEME_ORDER: StageTheme[] = [
  'obsidian',
  'high-contrast',
  'midnight-blue',
  'paper-light',
];

export const STAGE_THEME_LABELS: Record<StageTheme, string> = {
  obsidian: 'Obsidiana',
  'high-contrast': 'Alto Contraste',
  'midnight-blue': 'Azul Noturno',
  'paper-light': 'Papel Claro',
};

export interface StageThemePalette {
  root: string;
  surface: string;
  surfaceActive: string;
  surfaceMuted: string;
  border: string;
  borderActive: string;
  label: string;
  accent: string;
  primaryText: string;
  secondaryText: string;
  chordText: string;
  chordNextText: string;
  nextHeader: string;
  nextText: string;
  button: string;
  buttonActive: string;
  alertBanner: string;
  alertTitle: string;
  alertText: string;
  isLight: boolean;
}

export const STAGE_THEME_PALETTES: Record<StageTheme, StageThemePalette> = {
  obsidian: {
    root: 'bg-[#06080C] text-[#F1F5F9]',
    surface: 'bg-[#0D1117]',
    surfaceActive: 'bg-[#121924]',
    surfaceMuted: 'bg-[#0A0E14]',
    border: 'border-[#1E2633]',
    borderActive: 'border-[#3B82F6]/65',
    label: 'text-[#8B98AA]',
    accent: 'text-[#60A5FA]',
    primaryText: 'text-white',
    secondaryText: 'text-[#CBD5E1]',
    chordText: 'text-[#FBBF24]',
    chordNextText: 'text-[#FCD34D]/85',
    nextHeader: 'text-[#FBBF24]',
    nextText: 'text-[#E2E8F0]',
    button: 'border-[#253041] bg-[#111722] text-[#CBD5E1] hover:bg-[#192232] hover:text-white',
    buttonActive: 'border-[#3B82F6]/70 bg-[#1D4ED8]/25 text-[#93C5FD]',
    alertBanner: 'border-amber-500/60 bg-amber-500/15',
    alertTitle: 'text-amber-300',
    alertText: 'text-white',
    isLight: false,
  },
  'high-contrast': {
    root: 'bg-black text-white',
    surface: 'bg-[#0A0A0A]',
    surfaceActive: 'bg-[#111111]',
    surfaceMuted: 'bg-[#050505]',
    border: 'border-white/25',
    borderActive: 'border-yellow-400',
    label: 'text-white/75',
    accent: 'text-yellow-400',
    primaryText: 'text-yellow-300',
    secondaryText: 'text-white/90',
    chordText: 'text-cyan-300',
    chordNextText: 'text-cyan-200/85',
    nextHeader: 'text-white/90',
    nextText: 'text-white',
    button: 'border-white/30 bg-black text-white hover:bg-white/15',
    buttonActive: 'border-yellow-400 bg-yellow-400/20 text-yellow-300',
    alertBanner: 'border-yellow-400 bg-yellow-500/20',
    alertTitle: 'text-yellow-300',
    alertText: 'text-white',
    isLight: false,
  },
  'midnight-blue': {
    root: 'bg-[#071122] text-[#F4F8FF]',
    surface: 'bg-[#0C1A33]',
    surfaceActive: 'bg-[#122649]',
    surfaceMuted: 'bg-[#091529]',
    border: 'border-[#1E355B]',
    borderActive: 'border-sky-400/75',
    label: 'text-sky-200/70',
    accent: 'text-sky-400',
    primaryText: 'text-[#F8FBFF]',
    secondaryText: 'text-sky-100/85',
    chordText: 'text-amber-300',
    chordNextText: 'text-amber-200/85',
    nextHeader: 'text-sky-300',
    nextText: 'text-sky-100/90',
    button: 'border-[#25416E] bg-[#0F203E] text-sky-100 hover:bg-[#17305A] hover:text-white',
    buttonActive: 'border-sky-400/80 bg-sky-500/25 text-sky-200',
    alertBanner: 'border-amber-400/70 bg-amber-500/20',
    alertTitle: 'text-amber-300',
    alertText: 'text-white',
    isLight: false,
  },
  'paper-light': {
    root: 'bg-[#F6F4EE] text-[#14181F]',
    surface: 'bg-white',
    surfaceActive: 'bg-[#FFFDF8]',
    surfaceMuted: 'bg-[#EFECE3]',
    border: 'border-[#D6D0C4]',
    borderActive: 'border-[#1D4ED8]',
    label: 'text-[#576071]',
    accent: 'text-[#1D4ED8]',
    primaryText: 'text-[#0F172A]',
    secondaryText: 'text-[#334155]',
    chordText: 'text-[#B45309]',
    chordNextText: 'text-[#92400E]',
    nextHeader: 'text-[#1D4ED8]',
    nextText: 'text-[#1E293B]',
    button: 'border-[#CFC8B9] bg-white text-[#1E293B] hover:bg-[#ECE8DD]',
    buttonActive: 'border-[#1D4ED8] bg-[#DBEAFE] text-[#1E3A8A]',
    alertBanner: 'border-amber-600/60 bg-amber-100',
    alertTitle: 'text-amber-900',
    alertText: 'text-[#14181F]',
    isLight: true,
  },
};

export function parseProfileFromUrl(): StageProfile | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('profile');
    if (raw === 'musicians' || raw === 'pulpit' || raw === 'general') {
      return raw;
    }
  } catch {
    // ignore
  }
  return null;
}

export function loadSavedStageProfile(): StageProfile | null {
  try {
    const raw = localStorage.getItem(STAGE_PROFILE_STORAGE_KEY);
    if (raw === 'musicians' || raw === 'pulpit' || raw === 'general') {
      return raw;
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveStageProfile(profile: StageProfile | null) {
  try {
    if (!profile) {
      localStorage.removeItem(STAGE_PROFILE_STORAGE_KEY);
    } else {
      localStorage.setItem(STAGE_PROFILE_STORAGE_KEY, profile);
    }
  } catch {
    // ignore
  }
}

export function loadMusiciansPrefs(): MusiciansLocalPrefs {
  try {
    let raw = localStorage.getItem(MUSICIANS_PREFS_STORAGE_KEY);
    let legacyParsed: Partial<MusiciansLocalPrefs> | null = null;
    if (!raw) {
      const v1 = localStorage.getItem('lumina_stage_musicians_prefs_v1');
      if (v1) {
        try {
          legacyParsed = JSON.parse(v1);
        } catch {
          // ignore
        }
      }
    }
    const parsed = (raw ? JSON.parse(raw) : (legacyParsed ?? {})) as Partial<MusiciansLocalPrefs>;
    const layoutOverride: MusiciansLayoutPreference =
      parsed.layoutOverride === 'auto' ||
      parsed.layoutOverride === '1col' ||
      parsed.layoutOverride === '2col' ||
      parsed.layoutOverride === '3col' ||
      parsed.layoutOverride === 'global'
        ? parsed.layoutOverride
        : 'global';
    return {
      ...DEFAULT_MUSICIANS_PREFS,
      ...parsed,
      showChords: raw && typeof parsed.showChords === 'boolean' ? parsed.showChords : true,
      layoutOverride,
      fontOffset:
        typeof parsed.fontOffset === 'number' && Number.isFinite(parsed.fontOffset)
          ? Math.max(-0.35, Math.min(0.55, parsed.fontOffset))
          : 0,
      theme:
        parsed.theme && parsed.theme in STAGE_THEME_PALETTES
          ? parsed.theme
          : DEFAULT_MUSICIANS_PREFS.theme,
      transposeBySong:
        parsed.transposeBySong && typeof parsed.transposeBySong === 'object'
          ? parsed.transposeBySong
          : {},
      capoBySong:
        parsed.capoBySong && typeof parsed.capoBySong === 'object' ? parsed.capoBySong : {},
    };
  } catch {
    return DEFAULT_MUSICIANS_PREFS;
  }
}

export function saveMusiciansPrefs(prefs: MusiciansLocalPrefs) {
  try {
    localStorage.setItem(MUSICIANS_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function loadPulpitPrefs(): PulpitLocalPrefs {
  try {
    const raw = localStorage.getItem(PULPIT_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PULPIT_PREFS;
    const parsed = JSON.parse(raw) as Partial<PulpitLocalPrefs>;
    return {
      ...DEFAULT_PULPIT_PREFS,
      ...parsed,
      fontOffset:
        typeof parsed.fontOffset === 'number' && Number.isFinite(parsed.fontOffset)
          ? Math.max(-0.25, Math.min(0.45, parsed.fontOffset))
          : 0,
      theme:
        parsed.theme && parsed.theme in STAGE_THEME_PALETTES
          ? parsed.theme
          : DEFAULT_PULPIT_PREFS.theme,
    };
  } catch {
    return DEFAULT_PULPIT_PREFS;
  }
}

export function savePulpitPrefs(prefs: PulpitLocalPrefs) {
  try {
    localStorage.setItem(PULPIT_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function isAlertForProfile(
  alert: StageAlert | null | undefined,
  profile: StageProfile
): boolean {
  if (!alert || !alert.active || !alert.message.trim()) return false;
  const target = alert.target ?? 'all';
  if (target === 'all') return true;
  return target === profile;
}

export function nextStageTheme(current: StageTheme): StageTheme {
  const idx = STAGE_THEME_ORDER.indexOf(current);
  return STAGE_THEME_ORDER[(idx + 1) % STAGE_THEME_ORDER.length];
}

export function formatStageClock(date: Date): string {
  return date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatStageCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatPreacherTimer(seconds: number): string {
  const isOvertime = seconds < 0;
  const abs = Math.abs(Math.trunc(seconds));
  const hrs = Math.floor(abs / 3600);
  const mins = Math.floor((abs % 3600) / 60);
  const secs = abs % 60;
  const prefix = isOvertime ? '+' : '';
  if (hrs > 0) {
    return `${prefix}${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${prefix}${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
