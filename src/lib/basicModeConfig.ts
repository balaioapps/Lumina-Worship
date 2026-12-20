export interface BasicModeTabsConfig {
  songs: boolean;
  bible: boolean;
  emet: boolean;
  notices: boolean;
  media: boolean;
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

export interface BasicModeConfig {
  tabs: BasicModeTabsConfig;
  chrome: BasicModeChromeConfig;
  editing: BasicModeEditingConfig;
  director: BasicModeDirectorConfig;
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
    notices: false,
    media: false,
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
};

export const FULL_ADVANCED_FEATURES: BasicModeConfig = {
  tabs: {
    songs: true,
    bible: true,
    emet: true,
    notices: true,
    media: true,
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
  },
  editing: {
    importAndBackup: true,
    serviceDuplicateShare: true,
    songVisualBar: true,
    slideEditing: true,
    showChords: true,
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
};

export const BASIC_MODE_PRESETS: BasicModePreset[] = [
  {
    id: 'essential',
    name: 'Essencial (Padrão)',
    description: 'Somente Músicas, Bíblia, projeção, câmera, busca rápida e controle remoto.',
    config: DEFAULT_BASIC_MODE_CONFIG,
  },
  {
    id: 'notices-media',
    name: 'Culto com Avisos e Mídia',
    description: 'Libera Avisos, Mídia & PIX, rodapé no monitor, carrossel e fundo por música.',
    config: {
      tabs: {
        songs: true,
        bible: true,
        emet: false,
        notices: true,
        media: true,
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
    },
  },
  {
    id: 'band-sermon',
    name: 'Banda & Esboço',
    description: 'Músicas com cifras, edição de slides, Esboço Emet, divisão bíblica e Retorno.',
    config: {
      tabs: {
        songs: true,
        bible: true,
        emet: true,
        notices: false,
        media: false,
        themes: false,
        escalas: false,
        dmx: false,
      },
      chrome: {
        onlineSearch: true,
        remoteControl: true,
        camera: true,
        quickSearch: true,
        stageOutput: true,
        updates: false,
        emetPcButton: true,
      },
      editing: {
        importAndBackup: false,
        serviceDuplicateShare: true,
        songVisualBar: false,
        slideEditing: true,
        showChords: true,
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
    },
  },
  {
    id: 'guided-full',
    name: 'Operação Guiada Completa',
    description: 'Todas as abas visíveis, mas ocultando edições técnicas e automação DMX.',
    config: {
      tabs: {
        songs: true,
        bible: true,
        emet: true,
        notices: true,
        media: true,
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

  const d = DEFAULT_BASIC_MODE_CONFIG;
  return {
    tabs: {
      songs: boolOr(tabs.songs, d.tabs.songs),
      bible: boolOr(tabs.bible, d.tabs.bible),
      emet: boolOr(tabs.emet, d.tabs.emet),
      notices: boolOr(tabs.notices, d.tabs.notices),
      media: boolOr(tabs.media, d.tabs.media),
      themes: boolOr(tabs.themes, d.tabs.themes),
      escalas: boolOr(tabs.escalas, d.tabs.escalas),
      dmx: boolOr(tabs.dmx, d.tabs.dmx),
    },
    chrome: {
      onlineSearch: boolOr(chrome.onlineSearch, d.chrome.onlineSearch),
      remoteControl: boolOr(chrome.remoteControl, d.chrome.remoteControl),
      camera: boolOr(chrome.camera, d.chrome.camera),
      quickSearch: boolOr(chrome.quickSearch, d.chrome.quickSearch),
      stageOutput: boolOr(chrome.stageOutput, d.chrome.stageOutput),
      updates: boolOr(chrome.updates, d.chrome.updates),
      emetPcButton: boolOr(chrome.emetPcButton, d.chrome.emetPcButton),
    },
    editing: {
      importAndBackup: boolOr(editing.importAndBackup, d.editing.importAndBackup),
      serviceDuplicateShare: boolOr(editing.serviceDuplicateShare, d.editing.serviceDuplicateShare),
      songVisualBar: boolOr(editing.songVisualBar, d.editing.songVisualBar),
      slideEditing: boolOr(editing.slideEditing, d.editing.slideEditing),
      showChords: boolOr(editing.showChords, d.editing.showChords),
      slideInspector: boolOr(editing.slideInspector, d.editing.slideInspector),
      bibleCompareAndSplit: boolOr(editing.bibleCompareAndSplit, d.editing.bibleCompareAndSplit),
      bibleOffline: boolOr(editing.bibleOffline, d.editing.bibleOffline),
    },
    director: {
      quickSearchAndShortcuts: boolOr(
        director.quickSearchAndShortcuts,
        d.director.quickSearchAndShortcuts
      ),
      lowerThirdAndAlerts: boolOr(director.lowerThirdAndAlerts, d.director.lowerThirdAndAlerts),
      countdownAndPix: boolOr(director.countdownAndPix, d.director.countdownAndPix),
      carouselControls: boolOr(director.carouselControls, d.director.carouselControls),
      dmxControls: boolOr(director.dmxControls, d.director.dmxControls),
      dmxAutomation: boolOr(director.dmxAutomation, d.director.dmxAutomation),
    },
  };
}

export function cloneBasicModeConfig(cfg: BasicModeConfig): BasicModeConfig {
  return {
    tabs: { ...cfg.tabs },
    chrome: { ...cfg.chrome },
    editing: { ...cfg.editing },
    director: { ...cfg.director },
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
      sameGroup(config.director, preset.config.director)
    ) {
      return preset.id;
    }
  }
  return 'custom';
}

export function countBasicModeEnabled(config: BasicModeConfig) {
  const count = (obj: object) => {
    const values = Object.values(obj) as boolean[];
    return { enabled: values.filter(Boolean).length, total: values.length };
  };
  return {
    tabs: count(config.tabs),
    chrome: count(config.chrome),
    editing: count(config.editing),
    director: count(config.director),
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
