export interface BasicModeTabsConfig {
  songs: boolean;
  bible: boolean;
  emet: boolean;
  studio: boolean;
  notices: boolean;
  media: boolean;
  instagramLive: boolean;
  themes: boolean;
  escalas: boolean;
  dmx: boolean;
}

export interface BasicModeChromeConfig {
  onlineSearch: boolean;
  remoteControl: boolean;
  camera: boolean;
  quickSearch: boolean;
  stageOutput: boolean;
  updates: boolean;
  emetPcButton: boolean;
  modeSwitch: boolean;
  themeToggle: boolean;
  sidebarCollapse: boolean;
}

export interface BasicModeEditingConfig {
  importAndBackup: boolean;
  serviceDuplicateShare: boolean;
  songVisualBar: boolean;
  slideEditing: boolean;
  showChords: boolean;
  slideInspector: boolean;
  bibleCompareAndSplit: boolean;
  bibleOffline: boolean;
}

export interface BasicModeDirectorConfig {
  quickSearchAndShortcuts: boolean;
  lowerThirdAndAlerts: boolean;
  countdownAndPix: boolean;
  carouselControls: boolean;
  dmxControls: boolean;
  dmxAutomation: boolean;
}

export interface BasicModeShortcutsConfig {
  slideNavigation: boolean; // Setas / PgUp / PgDn
  projectorToggle: boolean; // F5
  quickCommand: boolean; // Ctrl + K
  tabSwitching: boolean; // Alt + 1 / Alt + 2
  jumpSlide: boolean; // 1 – 9
  jumpSection: boolean; // Alt + 1 – 9 (seções da música)
  blackout: boolean; // B
  clearText: boolean; // C
  logoMode: boolean; // L
  pixOverlay: boolean; // P
  shortcutsHelp: boolean; // ?
  escapeClose: boolean; // Esc
}

export interface BasicModeConfig {
  tabs: BasicModeTabsConfig;
  chrome: BasicModeChromeConfig;
  editing: BasicModeEditingConfig;
  director: BasicModeDirectorConfig;
  shortcuts: BasicModeShortcutsConfig;
}

export type BasicModePresetId = 'essential' | 'notices-media' | 'band-sermon' | 'guided-full';

export interface BasicModePreset {
  id: BasicModePresetId;
  name: string;
  description: string;
  config: BasicModeConfig;
}

export const BASIC_MODE_STORAGE_KEY = 'lumina_basic_mode_config_v1';
export const BASIC_MODE_SYNC_EVENT = 'lumina:basic-mode-updated';

export const DEFAULT_BASIC_MODE_CONFIG: BasicModeConfig = {
  tabs: {
    songs: true,
    bible: true,
    emet: false,
    studio: false,
    notices: false,
    media: false,
    instagramLive: true,
    themes: false,
    escalas: false,
    dmx: false,
  },
  chrome: {
    onlineSearch: true,
    remoteControl: true,
    camera: true,
    quickSearch: true,
    stageOutput: false,
    updates: false,
    emetPcButton: false,
    modeSwitch: true,
    themeToggle: true,
    sidebarCollapse: true,
  },
  editing: {
    importAndBackup: false,
    serviceDuplicateShare: false,
    songVisualBar: false,
    slideEditing: false,
    showChords: false,
    slideInspector: false,
    bibleCompareAndSplit: false,
    bibleOffline: false,
  },
  director: {
    quickSearchAndShortcuts: false,
    lowerThirdAndAlerts: false,
    countdownAndPix: false,
    carouselControls: false,
    dmxControls: false,
    dmxAutomation: false,
  },
  shortcuts: {
    slideNavigation: true,
    projectorToggle: true,
    quickCommand: true,
    tabSwitching: true,
    jumpSlide: false,
    jumpSection: false,
    blackout: true,
    clearText: true,
    logoMode: true,
    pixOverlay: false,
    shortcutsHelp: false,
    escapeClose: true,
  },
};

export const FULL_ADVANCED_FEATURES: BasicModeConfig = {
  tabs: {
    songs: true,
    bible: true,
    emet: true,
    studio: true,
    notices: true,
    media: true,
    instagramLive: true,
    themes: true,
    escalas: true,
    dmx: true,
  },
  chrome: {
    onlineSearch: true,
    remoteControl: true,
    camera: true,
    quickSearch: true,
    stageOutput: true,
    updates: true,
    emetPcButton: true,
    modeSwitch: true,
    themeToggle: true,
    sidebarCollapse: true,
  },
  editing: {
    importAndBackup: true,
    serviceDuplicateShare: true,
    songVisualBar: true,
    slideEditing: true,
    showChords: false,
    slideInspector: true,
    bibleCompareAndSplit: true,
    bibleOffline: true,
  },
  director: {
    quickSearchAndShortcuts: true,
    lowerThirdAndAlerts: true,
    countdownAndPix: true,
    carouselControls: true,
    dmxControls: true,
    dmxAutomation: true,
  },
  shortcuts: {
    slideNavigation: true,
    projectorToggle: true,
    quickCommand: true,
    tabSwitching: true,
    jumpSlide: true,
    jumpSection: true,
    blackout: true,
    clearText: true,
    logoMode: true,
    pixOverlay: true,
    shortcutsHelp: true,
    escapeClose: true,
  },
};

export const BASIC_MODE_PRESETS: BasicModePreset[] = [
  {
    id: 'essential',
    name: 'Essencial (Padrão)',
    description:
      'Somente Músicas, Bíblia, Live Instagram, projeção, busca rápida e atalhos básicos de telão.',
    config: DEFAULT_BASIC_MODE_CONFIG,
  },
  {
    id: 'notices-media',
    name: 'Culto com Avisos e Mídia',
    description:
      'Libera Avisos, Mídia & PIX, Live Instagram, rodapé no monitor, carrossel e atalho PIX (P).',
    config: {
      tabs: {
        songs: true,
        bible: true,
        emet: false,
        studio: false,
        notices: true,
        media: true,
        instagramLive: true,
        themes: false,
        escalas: false,
        dmx: false,
      },
      chrome: {
        onlineSearch: true,
        remoteControl: true,
        camera: true,
        quickSearch: true,
        stageOutput: false,
        updates: false,
        emetPcButton: false,
        modeSwitch: true,
        themeToggle: true,
        sidebarCollapse: true,
      },
      editing: {
        importAndBackup: false,
        serviceDuplicateShare: false,
        songVisualBar: true,
        slideEditing: false,
        showChords: false,
        slideInspector: false,
        bibleCompareAndSplit: false,
        bibleOffline: false,
      },
      director: {
        quickSearchAndShortcuts: true,
        lowerThirdAndAlerts: true,
        countdownAndPix: true,
        carouselControls: true,
        dmxControls: false,
        dmxAutomation: false,
      },
      shortcuts: {
        slideNavigation: true,
        projectorToggle: true,
        quickCommand: true,
        tabSwitching: true,
        jumpSlide: true,
        jumpSection: false,
        blackout: true,
        clearText: true,
        logoMode: true,
        pixOverlay: true,
        shortcutsHelp: true,
        escapeClose: true,
      },
    },
  },
  {
    id: 'band-sermon',
    name: 'Banda & Esboço',
    description:
      'Edição de slides, Esboço Emet, divisão bíblica, Retorno de Palco e atalhos de seção.',
    config: {
      tabs: {
        songs: true,
        bible: true,
        emet: true,
        studio: false,
        notices: false,
        media: false,
        instagramLive: false,
        themes: false,
        escalas: false,
        dmx: false,
      },
      chrome: {
        onlineSearch: true,
        remoteControl: true,
        camera: false,
        quickSearch: true,
        stageOutput: true,
        updates: false,
        emetPcButton: true,
        modeSwitch: true,
        themeToggle: true,
        sidebarCollapse: true,
      },
      editing: {
        importAndBackup: false,
        serviceDuplicateShare: true,
        songVisualBar: false,
        slideEditing: true,
        showChords: false,
        slideInspector: false,
        bibleCompareAndSplit: true,
        bibleOffline: true,
      },
      director: {
        quickSearchAndShortcuts: true,
        lowerThirdAndAlerts: false,
        countdownAndPix: false,
        carouselControls: false,
        dmxControls: false,
        dmxAutomation: false,
      },
      shortcuts: {
        slideNavigation: true,
        projectorToggle: true,
        quickCommand: true,
        tabSwitching: true,
        jumpSlide: true,
        jumpSection: true,
        blackout: true,
        clearText: true,
        logoMode: true,
        pixOverlay: false,
        shortcutsHelp: true,
        escapeClose: true,
      },
    },
  },
  {
    id: 'guided-full',
    name: 'Operação Guiada Completa',
    description:
      'Todas as abas e atalhos visíveis, ocultando apenas edições técnicas e automação DMX.',
    config: {
      tabs: {
        songs: true,
        bible: true,
        emet: true,
        studio: true,
        notices: true,
        media: true,
        instagramLive: true,
        themes: true,
        escalas: true,
        dmx: true,
      },
      chrome: {
        onlineSearch: true,
        remoteControl: true,
        camera: true,
        quickSearch: true,
        stageOutput: true,
        updates: false,
        emetPcButton: true,
        modeSwitch: true,
        themeToggle: true,
        sidebarCollapse: true,
      },
      editing: {
        importAndBackup: false,
        serviceDuplicateShare: true,
        songVisualBar: false,
        slideEditing: false,
        showChords: false,
        slideInspector: false,
        bibleCompareAndSplit: true,
        bibleOffline: false,
      },
      director: {
        quickSearchAndShortcuts: true,
        lowerThirdAndAlerts: true,
        countdownAndPix: true,
        carouselControls: true,
        dmxControls: true,
        dmxAutomation: false,
      },
      shortcuts: {
        slideNavigation: true,
        projectorToggle: true,
        quickCommand: true,
        tabSwitching: true,
        jumpSlide: true,
        jumpSection: true,
        blackout: true,
        clearText: true,
        logoMode: true,
        pixOverlay: true,
        shortcutsHelp: true,
        escapeClose: true,
      },
    },
  },
];

function boolOr(val: unknown, fallback: boolean): boolean {
  return typeof val === 'boolean' ? val : fallback;
}

export function sanitizeBasicModeConfig(raw: unknown): BasicModeConfig {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const tabs = src.tabs && typeof src.tabs === 'object' ? (src.tabs as Record<string, unknown>) : {};
  const chrome =
    src.chrome && typeof src.chrome === 'object' ? (src.chrome as Record<string, unknown>) : {};
  const editing =
    src.editing && typeof src.editing === 'object' ? (src.editing as Record<string, unknown>) : {};
  const director =
    src.director && typeof src.director === 'object'
      ? (src.director as Record<string, unknown>)
      : {};
  const shortcuts =
    src.shortcuts && typeof src.shortcuts === 'object'
      ? (src.shortcuts as Record<string, unknown>)
      : {};

  const d = DEFAULT_BASIC_MODE_CONFIG;
  const legacyCamera = boolOr(chrome.camera, d.chrome.camera);
  const legacyQuickSearchAndShortcuts = boolOr(
    director.quickSearchAndShortcuts,
    d.director.quickSearchAndShortcuts
  );
  const legacyCountdownAndPix = boolOr(director.countdownAndPix, d.director.countdownAndPix);

  return {
    tabs: {
      songs: boolOr(tabs.songs, d.tabs.songs),
      bible: boolOr(tabs.bible, d.tabs.bible),
      emet: boolOr(tabs.emet, d.tabs.emet),
      studio: boolOr(tabs.studio, d.tabs.studio),
      notices: boolOr(tabs.notices, d.tabs.notices),
      media: boolOr(tabs.media, d.tabs.media),
      instagramLive: boolOr(tabs.instagramLive, legacyCamera),
      themes: boolOr(tabs.themes, d.tabs.themes),
      escalas: boolOr(tabs.escalas, d.tabs.escalas),
      dmx: boolOr(tabs.dmx, d.tabs.dmx),
    },
    chrome: {
      onlineSearch: boolOr(chrome.onlineSearch, d.chrome.onlineSearch),
      remoteControl: boolOr(chrome.remoteControl, d.chrome.remoteControl),
      camera: legacyCamera,
      quickSearch: boolOr(chrome.quickSearch, d.chrome.quickSearch),
      stageOutput: boolOr(chrome.stageOutput, d.chrome.stageOutput),
      updates: boolOr(chrome.updates, d.chrome.updates),
      emetPcButton: boolOr(chrome.emetPcButton, d.chrome.emetPcButton),
      modeSwitch: boolOr(chrome.modeSwitch, d.chrome.modeSwitch),
      themeToggle: boolOr(chrome.themeToggle, d.chrome.themeToggle),
      sidebarCollapse: boolOr(chrome.sidebarCollapse, d.chrome.sidebarCollapse),
    },
    editing: {
      importAndBackup: boolOr(editing.importAndBackup, d.editing.importAndBackup),
      serviceDuplicateShare: boolOr(editing.serviceDuplicateShare, d.editing.serviceDuplicateShare),
      songVisualBar: boolOr(editing.songVisualBar, d.editing.songVisualBar),
      slideEditing: boolOr(editing.slideEditing, d.editing.slideEditing),
      showChords: false,
      slideInspector: boolOr(editing.slideInspector, d.editing.slideInspector),
      bibleCompareAndSplit: boolOr(editing.bibleCompareAndSplit, d.editing.bibleCompareAndSplit),
      bibleOffline: boolOr(editing.bibleOffline, d.editing.bibleOffline),
    },
    director: {
      quickSearchAndShortcuts: legacyQuickSearchAndShortcuts,
      lowerThirdAndAlerts: boolOr(director.lowerThirdAndAlerts, d.director.lowerThirdAndAlerts),
      countdownAndPix: legacyCountdownAndPix,
      carouselControls: boolOr(director.carouselControls, d.director.carouselControls),
      dmxControls: boolOr(director.dmxControls, d.director.dmxControls),
      dmxAutomation: boolOr(director.dmxAutomation, d.director.dmxAutomation),
    },
    shortcuts: {
      slideNavigation: boolOr(shortcuts.slideNavigation, d.shortcuts.slideNavigation),
      projectorToggle: boolOr(shortcuts.projectorToggle, d.shortcuts.projectorToggle),
      quickCommand: boolOr(shortcuts.quickCommand, d.shortcuts.quickCommand),
      tabSwitching: boolOr(shortcuts.tabSwitching, d.shortcuts.tabSwitching),
      jumpSlide: boolOr(shortcuts.jumpSlide, d.shortcuts.jumpSlide),
      jumpSection: boolOr(shortcuts.jumpSection, d.shortcuts.jumpSection),
      blackout: boolOr(shortcuts.blackout, d.shortcuts.blackout),
      clearText: boolOr(shortcuts.clearText, d.shortcuts.clearText),
      logoMode: boolOr(shortcuts.logoMode, d.shortcuts.logoMode),
      pixOverlay: boolOr(shortcuts.pixOverlay, legacyCountdownAndPix),
      shortcutsHelp: boolOr(shortcuts.shortcutsHelp, legacyQuickSearchAndShortcuts),
      escapeClose: boolOr(shortcuts.escapeClose, d.shortcuts.escapeClose),
    },
  };
}

export function cloneBasicModeConfig(cfg: BasicModeConfig): BasicModeConfig {
  return {
    tabs: { ...cfg.tabs },
    chrome: { ...cfg.chrome },
    editing: { ...cfg.editing },
    director: { ...cfg.director },
    shortcuts: { ...cfg.shortcuts },
  };
}

function sameGroup<T extends object>(a: T, b: T): boolean {
  const keys = Object.keys(a) as Array<keyof T>;
  return keys.every((k) => Boolean(a[k]) === Boolean(b[k]));
}

export function detectBasicModePresetId(config: BasicModeConfig): BasicModePresetId | 'custom' {
  for (const preset of BASIC_MODE_PRESETS) {
    if (
      sameGroup(config.tabs, preset.config.tabs) &&
      sameGroup(config.chrome, preset.config.chrome) &&
      sameGroup(config.editing, preset.config.editing) &&
      sameGroup(config.director, preset.config.director) &&
      sameGroup(config.shortcuts, preset.config.shortcuts)
    ) {
      return preset.id;
    }
  }
  return 'custom';
}

export function countBasicModeEnabled(config: BasicModeConfig) {
  const count = (obj: object, excludeKey?: string) => {
    const values = Object.entries(obj)
      .filter(([key]) => key !== excludeKey)
      .map(([, val]) => Boolean(val));
    return { enabled: values.filter(Boolean).length, total: values.length };
  };
  return {
    tabs: count(config.tabs),
    chrome: count(config.chrome),
    editing: count(config.editing, 'showChords'),
    director: count(config.director),
    shortcuts: count(config.shortcuts),
  };
}

export function loadBasicModeConfig(): BasicModeConfig {
  if (typeof window === 'undefined') return cloneBasicModeConfig(DEFAULT_BASIC_MODE_CONFIG);
  try {
    const raw = window.localStorage.getItem(BASIC_MODE_STORAGE_KEY);
    if (!raw) return cloneBasicModeConfig(DEFAULT_BASIC_MODE_CONFIG);
    return sanitizeBasicModeConfig(JSON.parse(raw));
  } catch {
    return cloneBasicModeConfig(DEFAULT_BASIC_MODE_CONFIG);
  }
}

export function saveBasicModeConfig(config: BasicModeConfig): void {
  if (typeof window === 'undefined') return;
  const clean = sanitizeBasicModeConfig(config);
  try {
    window.localStorage.setItem(BASIC_MODE_STORAGE_KEY, JSON.stringify(clean));
    window.dispatchEvent(new CustomEvent(BASIC_MODE_SYNC_EVENT, { detail: clean }));
  } catch {
    // ignore storage quota errors
  }
}

export function resolveOperatorFeatures(
  isBasicMode: boolean,
  basicModeConfig: BasicModeConfig
): BasicModeConfig {
  return isBasicMode ? basicModeConfig : FULL_ADVANCED_FEATURES;
}
