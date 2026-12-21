import type { StudioArt, StudioArtCategory, StudioFormat } from '../types/studio';

const USER_TEMPLATES_KEY = 'lumina_studio_user_templates_v1';
const FOLDERS_KEY = 'lumina_studio_folders_v1';

export interface StudioFolder {
  id: string;
  name: string;
  createdAt: number;
}

export interface StudioUserTemplate {
  id: string;
  name: string;
  category: StudioArtCategory;
  format: StudioFormat;
  artSnapshot: StudioArt;
  createdAt: number;
}

function cloneDeep<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function loadStudioFolders(): StudioFolder[] {
  try {
    const raw = localStorage.getItem(FOLDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStudioFolders(folders: StudioFolder[]): void {
  try {
    localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
  } catch {
    // ignore quota errors
  }
}

export function createStudioFolder(name: string): StudioFolder {
  return {
    id: `fld-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    createdAt: Date.now(),
  };
}

export function loadUserTemplates(): StudioUserTemplate[] {
  try {
    const raw = localStorage.getItem(USER_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUserTemplates(templates: StudioUserTemplate[]): void {
  try {
    localStorage.setItem(USER_TEMPLATES_KEY, JSON.stringify(templates));
  } catch {
    // ignore quota errors
  }
}

export function createUserTemplateFromArt(
  art: StudioArt,
  name: string,
  category: StudioArtCategory
): StudioUserTemplate {
  const now = Date.now();
  return {
    id: `utpl-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || art.name,
    category,
    format: art.format,
    artSnapshot: cloneDeep({ ...art, folderId: null }),
    createdAt: now,
  };
}

export function instantiateArtFromUserTemplate(tpl: StudioUserTemplate): StudioArt {
  const now = Date.now();
  const snap = cloneDeep(tpl.artSnapshot);
  const reid = (prefix: string) =>
    `${prefix}-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const layers = snap.layers.map((l) => ({ ...l, id: reid('ly') }));
  const pages = snap.pages?.map((p) => ({
    ...p,
    id: reid('pg'),
    layers: p.layers.map((l) => ({ ...l, id: reid('ly') })),
  }));
  return {
    ...snap,
    id: reid('art'),
    name: tpl.name,
    category: tpl.category,
    layers,
    pages,
    activePageId: pages?.[0]?.id,
    createdAt: now,
    updatedAt: now,
  };
}
