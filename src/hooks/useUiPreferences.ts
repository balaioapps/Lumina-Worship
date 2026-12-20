import { useCallback, useEffect, useState } from 'react';

export type UiTheme = 'dark' | 'light';
export type UiZoomLevel = 85 | 95 | 100 | 110;

export interface UiPreferences {
  theme: UiTheme;
  uiZoom: UiZoomLevel;
  leftSidebarWidth: number;
  rightPanelWidth: number;
  leftCollapsed: boolean;
  rightCollapsed: boolean;
  compactMonitor: boolean;
  showDmxStageMonitor: boolean;
}

const STORAGE_KEY = 'lumina_ui_prefs_v1';
const LEGACY_SIDEBAR_KEY = 'lumina_sidebar_collapsed';
const SYNC_EVENT = 'lumina:ui-prefs-updated';

export const LEFT_MIN_WIDTH = 188;
export const LEFT_MAX_WIDTH = 300;
export const RIGHT_MIN_WIDTH = 264;
export const RIGHT_MAX_WIDTH = 420;

export function getDefaultUiPreferences(): UiPreferences {
  const isCompactLaptop = typeof window !== 'undefined' && window.innerWidth < 1280;
  let legacyCollapsed = false;
  try {
    legacyCollapsed = localStorage.getItem(LEGACY_SIDEBAR_KEY) === 'true';
  } catch {
    // ignore
  }
  return {
    theme: 'dark',
    uiZoom: isCompactLaptop ? 95 : 100,
    leftSidebarWidth: isCompactLaptop ? 204 : 228,
    rightPanelWidth: isCompactLaptop ? 286 : 324,
    leftCollapsed: legacyCollapsed,
    rightCollapsed: false,
    compactMonitor: isCompactLaptop && typeof window !== 'undefined' && window.innerHeight < 800,
    showDmxStageMonitor: true,
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function loadPreferences(): UiPreferences {
  const defaults = getDefaultUiPreferences();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<UiPreferences>;
    const validZooms: UiZoomLevel[] = [85, 95, 100, 110];
    return {
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      uiZoom: validZooms.includes(parsed.uiZoom as UiZoomLevel)
        ? (parsed.uiZoom as UiZoomLevel)
        : defaults.uiZoom,
      leftSidebarWidth:
        typeof parsed.leftSidebarWidth === 'number'
          ? clamp(parsed.leftSidebarWidth, LEFT_MIN_WIDTH, LEFT_MAX_WIDTH)
          : defaults.leftSidebarWidth,
      rightPanelWidth:
        typeof parsed.rightPanelWidth === 'number'
          ? clamp(parsed.rightPanelWidth, RIGHT_MIN_WIDTH, RIGHT_MAX_WIDTH)
          : defaults.rightPanelWidth,
      leftCollapsed:
        typeof parsed.leftCollapsed === 'boolean' ? parsed.leftCollapsed : defaults.leftCollapsed,
      rightCollapsed:
        typeof parsed.rightCollapsed === 'boolean'
          ? parsed.rightCollapsed
          : defaults.rightCollapsed,
      compactMonitor:
        typeof parsed.compactMonitor === 'boolean'
          ? parsed.compactMonitor
          : defaults.compactMonitor,
      showDmxStageMonitor:
        typeof parsed.showDmxStageMonitor === 'boolean'
          ? parsed.showDmxStageMonitor
          : defaults.showDmxStageMonitor,
    };
  } catch {
    return defaults;
  }
}

export function applyThemeToDocument(theme: UiTheme, forceDark = false) {
  if (typeof document === 'undefined') return;
  const effectiveDark = forceDark || theme === 'dark';
  document.documentElement.classList.toggle('dark', effectiveDark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', effectiveDark ? '#090C10' : '#F4F6FA');
  }
}

export function applyZoomToDocument(zoom: UiZoomLevel | null) {
  if (typeof document === 'undefined') return;
  if (zoom === null || zoom === 100) {
    document.documentElement.style.fontSize = '';
  } else {
    document.documentElement.style.fontSize = `${zoom}%`;
  }
}

export function useUiPreferences(options?: { applyZoom?: boolean; forceDark?: boolean }) {
  const applyZoom = options?.applyZoom ?? false;
  const forceDark = options?.forceDark ?? false;
  const [prefs, setPrefs] = useState<UiPreferences>(() => loadPreferences());

  useEffect(() => {
    applyThemeToDocument(prefs.theme, forceDark);
  }, [prefs.theme, forceDark]);

  useEffect(() => {
    if (!applyZoom) return;
    applyZoomToDocument(prefs.uiZoom);
    return () => {
      applyZoomToDocument(null);
    };
  }, [prefs.uiZoom, applyZoom]);

  useEffect(() => {
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<UiPreferences>).detail;
      if (detail) setPrefs(detail);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setPrefs(loadPreferences());
    };
    window.addEventListener(SYNC_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SYNC_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const updatePrefs = useCallback((patch: Partial<UiPreferences>) => {
    setPrefs((prev) => {
      const next: UiPreferences = {
        ...prev,
        ...patch,
        leftSidebarWidth:
          patch.leftSidebarWidth !== undefined
            ? clamp(patch.leftSidebarWidth, LEFT_MIN_WIDTH, LEFT_MAX_WIDTH)
            : prev.leftSidebarWidth,
        rightPanelWidth:
          patch.rightPanelWidth !== undefined
            ? clamp(patch.rightPanelWidth, RIGHT_MIN_WIDTH, RIGHT_MAX_WIDTH)
            : prev.rightPanelWidth,
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: next }));
      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setPrefs((prev) => {
      const next: UiPreferences = {
        ...prev,
        theme: prev.theme === 'dark' ? 'light' : 'dark',
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: next }));
      return next;
    });
  }, []);

  const resetLayout = useCallback(() => {
    const defaults = getDefaultUiPreferences();
    setPrefs((prev) => {
      const next: UiPreferences = {
        ...defaults,
        theme: prev.theme,
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: next }));
      return next;
    });
  }, []);

  return {
    prefs,
    updatePrefs,
    toggleTheme,
    resetLayout,
  };
}
