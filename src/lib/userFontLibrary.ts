import type { StudioFontFamily, StudioUserFontFamily } from '../types/studio';

export const USER_FONT_PREFIX = 'user-font:' as const;
const USER_FONTS_DB_NAME = 'lumina-user-fonts-v1';
const USER_FONTS_STORE = 'font-blobs';
const USER_FONTS_META_KEY = 'lumina_user_fonts_meta_v1';
const PSD_FONT_OVERRIDES_KEY = 'lumina_psd_font_overrides_v1';
const MAX_FONT_FILE_BYTES = 15 * 1024 * 1024;
const ALLOWED_EXTS = ['.ttf', '.otf', '.woff2', '.woff'] as const;

export interface UserFontRecord {
  id: StudioUserFontFamily;
  rawId: string;
  label: string;
  cssName: string;
  fileName: string;
  format: 'ttf' | 'otf' | 'woff2' | 'woff';
  sizeBytes: number;
  psdFontNames: string[];
  createdAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;
let metaCache: UserFontRecord[] | null = null;
let overridesCache: Record<string, StudioFontFamily> | null = null;
const registeredFaces = new Map<string, FontFace>();
let hydratePromise: Promise<void> | null = null;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  }
}

export function subscribeUserFonts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isUserFontId(id: string | null | undefined): id is StudioUserFontFamily {
  return Boolean(id && id.startsWith(USER_FONT_PREFIX));
}

export function normalizePsdFontKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function makeShortId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function cleanFontLabelFromFileName(fileName: string): string {
  const base = fileName.replace(/\.(ttf|otf|woff2|woff)$/i, '').replace(/[_-]+/g, ' ').trim();
  if (!base) return 'Fonte Personalizada';
  return base.replace(/\s+/g, ' ').slice(0, 48);
}

function detectFontFormat(fileName: string): UserFontRecord['format'] | null {
  const lower = fileName.toLowerCase();
  for (const ext of ALLOWED_EXTS) {
    if (lower.endsWith(ext)) {
      return ext.slice(1) as UserFontRecord['format'];
    }
  }
  return null;
}

function openFontDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  const pending = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Armazenamento local indisponível neste navegador.'));
      return;
    }
    const req = indexedDB.open(USER_FONTS_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(USER_FONTS_STORE)) {
        db.createObjectStore(USER_FONTS_STORE);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        try {
          db.close();
        } catch {
          // ignore
        }
        if (dbPromise === pending) dbPromise = null;
      };
      db.onclose = () => {
        if (dbPromise === pending) dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      if (dbPromise === pending) dbPromise = null;
      reject(req.error ?? new Error('Falha ao abrir banco local de fontes.'));
    };
  });
  dbPromise = pending;
  return pending;
}

async function putFontBlob(rawId: string, blob: Blob): Promise<void> {
  const db = await openFontDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(USER_FONTS_STORE, 'readwrite');
    tx.objectStore(USER_FONTS_STORE).put(blob, rawId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Falha ao salvar fonte no aparelho.'));
  });
}

async function getFontBlob(rawId: string): Promise<Blob | null> {
  const db = await openFontDb();
  return new Promise<Blob | null>((resolve) => {
    const tx = db.transaction(USER_FONTS_STORE, 'readonly');
    const req = tx.objectStore(USER_FONTS_STORE).get(rawId);
    req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
    req.onerror = () => resolve(null);
  });
}

async function deleteFontBlob(rawId: string): Promise<void> {
  try {
    const db = await openFontDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(USER_FONTS_STORE, 'readwrite');
      tx.objectStore(USER_FONTS_STORE).delete(rawId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore cleanup failures
  }
}

export function getUserFonts(): UserFontRecord[] {
  if (metaCache) return metaCache;
  try {
    if (typeof localStorage === 'undefined') {
      metaCache = [];
      return metaCache;
    }
    const raw = localStorage.getItem(USER_FONTS_META_KEY);
    if (!raw) {
      metaCache = [];
      return metaCache;
    }
    const parsed = JSON.parse(raw);
    metaCache = Array.isArray(parsed)
      ? parsed.filter((r): r is UserFontRecord => Boolean(r && typeof r.id === 'string' && r.cssName))
      : [];
    return metaCache;
  } catch {
    metaCache = [];
    return metaCache;
  }
}

function saveUserFontsMeta(list: UserFontRecord[]): void {
  metaCache = list;
  try {
    localStorage.setItem(USER_FONTS_META_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

export function getUserFontById(id: string | null | undefined): UserFontRecord | undefined {
  if (!id || !isUserFontId(id)) return undefined;
  return getUserFonts().find((f) => f.id === id);
}

export function getUserFontCssFamily(id: StudioUserFontFamily): string | null {
  const rec = getUserFontById(id);
  if (!rec) return null;
  return `'${rec.cssName}', 'Plus Jakarta Sans', sans-serif`;
}

export function getPsdFontOverrides(): Record<string, StudioFontFamily> {
  if (overridesCache) return overridesCache;
  try {
    if (typeof localStorage === 'undefined') {
      overridesCache = {};
      return overridesCache;
    }
    const raw = localStorage.getItem(PSD_FONT_OVERRIDES_KEY);
    if (!raw) {
      overridesCache = {};
      return overridesCache;
    }
    const parsed = JSON.parse(raw);
    overridesCache =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, StudioFontFamily>)
        : {};
    return overridesCache;
  } catch {
    overridesCache = {};
    return overridesCache;
  }
}

function savePsdFontOverrides(next: Record<string, StudioFontFamily>): void {
  overridesCache = next;
  try {
    localStorage.setItem(PSD_FONT_OVERRIDES_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}

export function getPsdFontOverride(psdFontName: string | undefined): StudioFontFamily | undefined {
  if (!psdFontName) return undefined;
  const key = normalizePsdFontKey(psdFontName);
  if (!key) return undefined;
  const overrides = getPsdFontOverrides();
  const mapped = overrides[key];
  if (!mapped) return undefined;
  if (isUserFontId(mapped) && !getUserFontById(mapped)) return undefined;
  return mapped;
}

export function setPsdFontOverride(psdFontName: string, targetFontId: StudioFontFamily): void {
  const key = normalizePsdFontKey(psdFontName);
  if (!key) return;
  const next = { ...getPsdFontOverrides(), [key]: targetFontId };
  savePsdFontOverrides(next);
  notifyListeners();
}

export function clearPsdFontOverride(psdFontName: string): void {
  const key = normalizePsdFontKey(psdFontName);
  if (!key) return;
  const current = getPsdFontOverrides();
  if (!(key in current)) return;
  const next = { ...current };
  delete next[key];
  savePsdFontOverrides(next);
  notifyListeners();
}

async function registerFontFaceBuffer(cssName: string, buffer: ArrayBuffer): Promise<FontFace> {
  if (typeof FontFace === 'undefined' || typeof document === 'undefined') {
    throw new Error('Seu navegador não suporta carregamento dinâmico de fontes.');
  }
  const existing = registeredFaces.get(cssName);
  if (existing) {
    try {
      document.fonts.delete(existing);
    } catch {
      // ignore
    }
    registeredFaces.delete(cssName);
  }
  const face = new FontFace(cssName, buffer.slice(0));
  const loaded = await face.load();
  document.fonts.add(loaded);
  registeredFaces.set(cssName, loaded);
  return loaded;
}

export async function hydrateUserFonts(): Promise<void> {
  if (typeof window === 'undefined' || typeof FontFace === 'undefined') return;
  if (hydratePromise) return hydratePromise;

  hydratePromise = (async () => {
    const list = getUserFonts();
    if (list.length === 0) return;

    let loadedAny = false;
    await Promise.all(
      list.map(async (rec) => {
        if (registeredFaces.has(rec.cssName)) return;
        try {
          const blob = await getFontBlob(rec.rawId);
          if (!blob) return;
          const buf = await blob.arrayBuffer();
          await registerFontFaceBuffer(rec.cssName, buf);
          loadedAny = true;
        } catch {
          // ignore broken font entry without breaking boot
        }
      })
    );
    if (loadedAny) {
      notifyListeners();
    }
  })().finally(() => {
    hydratePromise = null;
  });

  return hydratePromise;
}

export async function importUserFontFile(
  file: File,
  opts?: { label?: string; psdFontName?: string }
): Promise<UserFontRecord> {
  const format = detectFontFormat(file.name);
  if (!format) {
    throw new Error('Formato não suportado. Envie um arquivo .TTF, .OTF, .WOFF2 ou .WOFF.');
  }
  if (file.size <= 0) {
    throw new Error('O arquivo de fonte está vazio.');
  }
  if (file.size > MAX_FONT_FILE_BYTES) {
    throw new Error('Arquivo de fonte muito grande (máximo 15 MB).');
  }

  const buffer = await file.arrayBuffer();
  const rawId = makeShortId();
  const id: StudioUserFontFamily = `${USER_FONT_PREFIX}${rawId}`;
  const cssName = `LuminaUserFont-${rawId}`;

  let loadedFace: FontFace;
  try {
    loadedFace = await registerFontFaceBuffer(cssName, buffer);
  } catch {
    throw new Error('Não foi possível ler esta fonte. Verifique se o arquivo não está corrompido.');
  }

  const mime =
    format === 'woff2'
      ? 'font/woff2'
      : format === 'woff'
        ? 'font/woff'
        : format === 'otf'
          ? 'font/otf'
          : 'font/ttf';
  const blob = new Blob([buffer], { type: mime });
  try {
    await putFontBlob(rawId, blob);
  } catch (err) {
    try {
      document.fonts.delete(loadedFace);
    } catch {
      // ignore
    }
    registeredFaces.delete(cssName);
    throw err;
  }

  const label = (opts?.label?.trim() || cleanFontLabelFromFileName(file.name)).slice(0, 48);
  const psdKey = opts?.psdFontName ? normalizePsdFontKey(opts.psdFontName) : null;
  const record: UserFontRecord = {
    id,
    rawId,
    label,
    cssName,
    fileName: file.name,
    format,
    sizeBytes: file.size,
    psdFontNames: psdKey ? [opts!.psdFontName!.trim()] : [],
    createdAt: Date.now(),
  };

  saveUserFontsMeta([record, ...getUserFonts()]);

  if (psdKey) {
    const nextOverrides = { ...getPsdFontOverrides(), [psdKey]: id };
    savePsdFontOverrides(nextOverrides);
  }

  notifyListeners();
  return record;
}

export async function deleteUserFont(id: StudioUserFontFamily): Promise<void> {
  const rec = getUserFontById(id);
  if (!rec) return;

  const face = registeredFaces.get(rec.cssName);
  if (face && typeof document !== 'undefined') {
    try {
      document.fonts.delete(face);
    } catch {
      // ignore
    }
    registeredFaces.delete(rec.cssName);
  }

  await deleteFontBlob(rec.rawId);
  saveUserFontsMeta(getUserFonts().filter((f) => f.id !== id));

  const currentOverrides = getPsdFontOverrides();
  let changed = false;
  const nextOverrides: Record<string, StudioFontFamily> = {};
  for (const [k, v] of Object.entries(currentOverrides)) {
    if (v === id) {
      changed = true;
    } else {
      nextOverrides[k] = v;
    }
  }
  if (changed) {
    savePsdFontOverrides(nextOverrides);
  }

  notifyListeners();
}

export function findMatchingUserFontByPsdName(
  psdFontName: string | undefined
): UserFontRecord | undefined {
  if (!psdFontName) return undefined;
  const norm = normalizePsdFontKey(psdFontName).replace(/[^a-z0-9]/g, '');
  if (!norm) return undefined;

  const list = getUserFonts();
  // Exact saved association first
  for (const f of list) {
    if (f.psdFontNames.some((p) => normalizePsdFontKey(p) === normalizePsdFontKey(psdFontName))) {
      return f;
    }
  }
  // Normalized label match (e.g. "BebasNeue-Regular" matches uploaded "Bebas Neue Regular.ttf")
  for (const f of list) {
    const labelKey = f.label.toLowerCase().replace(/[^a-z0-9]/g, '');
    const fileKey = f.fileName.replace(/\.(ttf|otf|woff2|woff)$/i, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (labelKey && (norm === labelKey || (labelKey.length >= 4 && norm.includes(labelKey)))) {
      return f;
    }
    if (fileKey && (norm === fileKey || (fileKey.length >= 4 && norm.includes(fileKey)))) {
      return f;
    }
  }
  return undefined;
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === USER_FONTS_META_KEY || e.key === null) {
      metaCache = null;
      void hydrateUserFonts();
      notifyListeners();
    }
    if (e.key === PSD_FONT_OVERRIDES_KEY || e.key === null) {
      overridesCache = null;
      notifyListeners();
    }
  });
}
