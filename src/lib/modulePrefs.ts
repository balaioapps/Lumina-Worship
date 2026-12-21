const LEGACY_DMX_MODULE_PREFS_STORAGE_KEY = 'lumina_dmx_module_prefs_v1';

export type OptionalModuleId = 'dmx' | 'instagramLive' | 'studio';
export type ModuleStartupMode = 'remember' | 'always-on' | 'manual';

export interface ModulePref {
  startupMode: ModuleStartupMode;
  lastEnabled: boolean;
}

export type OptionalModulesPrefs = Record<OptionalModuleId, ModulePref>;
export type OptionalModulesEnabled = Record<OptionalModuleId, boolean>;

export const OPTIONAL_MODULES_STORAGE_KEY = 'lumina_optional_modules_prefs_v1';

export const DEFAULT_MODULE_PREF: ModulePref = {
  startupMode: 'remember',
  lastEnabled: true,
};

export const DEFAULT_OPTIONAL_MODULES_PREFS: OptionalModulesPrefs = {
  dmx: { ...DEFAULT_MODULE_PREF },
  instagramLive: { ...DEFAULT_MODULE_PREF },
  studio: { ...DEFAULT_MODULE_PREF },
};

function isValidStartupMode(value: unknown): value is ModuleStartupMode {
  return value === 'remember' || value === 'always-on' || value === 'manual';
}

function sanitizeModulePref(raw: unknown): ModulePref {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_MODULE_PREF };
  const obj = raw as Partial<ModulePref>;
  return {
    startupMode: isValidStartupMode(obj.startupMode)
      ? obj.startupMode
      : DEFAULT_MODULE_PREF.startupMode,
    lastEnabled:
      typeof obj.lastEnabled === 'boolean' ? obj.lastEnabled : DEFAULT_MODULE_PREF.lastEnabled,
  };
}

export function loadOptionalModulesPrefs(): OptionalModulesPrefs {
  try {
    const raw = window.localStorage.getItem(OPTIONAL_MODULES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<OptionalModuleId, unknown>> | null;
      if (parsed && typeof parsed === 'object') {
        return {
          dmx: sanitizeModulePref(parsed.dmx),
          instagramLive: sanitizeModulePref(parsed.instagramLive),
          studio: sanitizeModulePref(parsed.studio),
        };
      }
    }

    // One-time migration from legacy DMX-only module prefs
    const legacyDmxRaw = window.localStorage.getItem(LEGACY_DMX_MODULE_PREFS_STORAGE_KEY);
    if (legacyDmxRaw) {
      const migrated: OptionalModulesPrefs = {
        dmx: sanitizeModulePref(JSON.parse(legacyDmxRaw)),
        instagramLive: { ...DEFAULT_MODULE_PREF },
        studio: { ...DEFAULT_MODULE_PREF },
      };
      saveOptionalModulesPrefs(migrated);
      return migrated;
    }

    return {
      dmx: { ...DEFAULT_MODULE_PREF },
      instagramLive: { ...DEFAULT_MODULE_PREF },
      studio: { ...DEFAULT_MODULE_PREF },
    };
  } catch {
    return {
      dmx: { ...DEFAULT_MODULE_PREF },
      instagramLive: { ...DEFAULT_MODULE_PREF },
      studio: { ...DEFAULT_MODULE_PREF },
    };
  }
}

export function saveOptionalModulesPrefs(prefs: OptionalModulesPrefs): void {
  try {
    window.localStorage.setItem(OPTIONAL_MODULES_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function resolveModuleEnabled(pref: ModulePref): boolean {
  switch (pref.startupMode) {
    case 'always-on':
      return true;
    case 'manual':
      return false;
    case 'remember':
    default:
      return pref.lastEnabled;
  }
}

export function resolveInitialModulesEnabled(
  prefs: OptionalModulesPrefs
): OptionalModulesEnabled {
  return {
    dmx: resolveModuleEnabled(prefs.dmx),
    instagramLive: resolveModuleEnabled(prefs.instagramLive),
    studio: resolveModuleEnabled(prefs.studio),
  };
}
