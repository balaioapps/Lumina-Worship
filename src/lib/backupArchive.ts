import type { WorshipFavoritesState } from '../hooks/useFavorites';
import type {
  CustomMediaBg,
  DmxLightingConfig,
  EmetOutline,
  NoticeItem,
  PixOfferConfig,
  PresentationMediaItem,
  ScheduleRoster,
  SermonDeck,
  Song,
  TeamMember,
  TypographyStyle,
  LyricVerticalPosition,
  WorshipService,
} from '../types/worship';
import {
  sanitizeBasicModeConfig,
  type BasicModeConfig,
} from './basicModeConfig';
import {
  loadEmetStudioState,
  mergeEmetStudioStates,
  sanitizeEmetStudioState,
  saveEmetStudioState,
  type EmetPcStudioState,
} from './emetStudioStore';
import {
  loadStudioCatalog,
  mergeStudioCatalogs,
  sanitizeStudioCatalog,
  saveStudioCatalog,
} from './studioStore';
import type { StudioCatalogState } from '../types/studio';
import { DEFAULT_PIX_CONFIG, parseChurchBackupJson } from './liveSync';
import {
  deleteMediaBlob,
  listMediaBlobSizes,
  loadMediaBlob,
  saveMediaBlob,
} from './mediaStorage';

export type BackupCategoryKey =
  | 'core'
  | 'escalas'
  | 'dmx'
  | 'favorites'
  | 'imagesAndDocs'
  | 'videos';

export type BackupCategorySelection = Record<BackupCategoryKey, boolean>;

export const DEFAULT_BACKUP_SELECTION: BackupCategorySelection = {
  core: true,
  escalas: true,
  dmx: true,
  favorites: true,
  imagesAndDocs: true,
  videos: true,
};

export type BackupRestoreMode = 'merge' | 'replace';

export interface BackupProgress {
  stage: 'preparing' | 'packing' | 'uploading' | 'downloading' | 'reading' | 'restoring' | 'done';
  label: string;
  current: number;
  total: number;
  percent: number;
}

export interface BackupMediaIndexEntry {
  id: string;
  group: 'background' | 'presentation' | 'logo' | 'sermon-slide';
  kind: 'image' | 'video';
  name: string;
  mimeType: string;
  size: number;
  path: string;
}

export interface BackupChurchVisualSettings {
  themeId: string;
  customMediaId: string | null;
  bibleThemeId?: string;
  bibleCustomMediaId?: string | null;
  motionSpeed: number;
  scrimOpacity: number;
  fontScale: number;
  verticalPosition: LyricVerticalPosition;
  textShadowStrength: number;
  autoSplitLongVerses: boolean;
  typographyStyle: TypographyStyle;
  churchName: string;
  churchSubtitle: string;
  churchLogoId: string | null;
  showChurchNameWithLogo: boolean;
  logoWatermark: boolean;
}

export interface BackupManifest {
  format: 'lumina-worship-archive';
  version: 4;
  createdAt: string;
  appVersion: string;
  categories: BackupCategorySelection;
  counts: {
    songs: number;
    services: number;
    notices: number;
    emetOutlines: number;
    teamMembers: number;
    scheduleRosters: number;
    dmxZones: number;
    dmxScenes: number;
    favoritesTotal: number;
    customBgImages: number;
    customBgVideos: number;
    presentationImages: number;
    presentationVideos: number;
    sermonDecks: number;
    sermonSlides: number;
    hasLogo: boolean;
  };
  sizes: {
    dataBytes: number;
    imagesAndDocsBytes: number;
    videosBytes: number;
    totalBytes: number;
  };
  media: BackupMediaIndexEntry[];
}

export interface BackupDataPayload {
  songs?: Song[];
  services?: WorshipService[];
  notices?: NoticeItem[];
  pixConfig?: PixOfferConfig;
  emetOutlines?: EmetOutline[];
  churchSettings?: BackupChurchVisualSettings;
  basicModeConfig?: BasicModeConfig;
  emetPcStudio?: EmetPcStudioState;
  mediaStudio?: StudioCatalogState;
  teamMembers?: TeamMember[];
  scheduleRosters?: ScheduleRoster[];
  dmxConfig?: DmxLightingConfig;
  favorites?: WorshipFavoritesState;
  customMediaMeta?: CustomMediaBg[];
  presentationMediaMeta?: PresentationMediaItem[];
  sermonDecksMeta?: SermonDeck[];
}

export interface LiveWorkspaceBackupSnapshot {
  songs: Song[];
  services: WorshipService[];
  notices: NoticeItem[];
  pixConfig: PixOfferConfig;
  emetOutlines: EmetOutline[];
  teamMembers: TeamMember[];
  scheduleRosters: ScheduleRoster[];
  dmxConfig: DmxLightingConfig;
  favorites: WorshipFavoritesState;
  customMedia: CustomMediaBg[];
  presentationMedia: PresentationMediaItem[];
  sermonDecks: SermonDeck[];
  churchSettings: BackupChurchVisualSettings;
  basicModeConfig?: BasicModeConfig;
}

export interface BackupInventorySummary {
  counts: BackupManifest['counts'];
  sizes: {
    coreBytes: number;
    escalasBytes: number;
    dmxBytes: number;
    favoritesBytes: number;
    imagesAndDocsBytes: number;
    videosBytes: number;
  };
  missingMediaIds: string[];
}

export interface InspectedBackupArchive {
  sourceKind: 'zip' | 'legacy-json';
  fileName: string;
  fileSize: number;
  manifest: BackupManifest;
  data: BackupDataPayload;
  zipEntries: Map<string, ZipEntryPointer>;
  sourceBlob: Blob;
}

export interface RestoredBackupResult {
  songs: Song[];
  services: WorshipService[];
  notices: NoticeItem[];
  pixConfig: PixOfferConfig;
  emetOutlines: EmetOutline[];
  teamMembers: TeamMember[];
  scheduleRosters: ScheduleRoster[];
  dmxConfig: DmxLightingConfig;
  favorites: WorshipFavoritesState;
  customMedia: CustomMediaBg[];
  presentationMedia: PresentationMediaItem[];
  sermonDecks: SermonDeck[];
  churchSettings: BackupChurchVisualSettings;
  basicModeConfig?: BasicModeConfig;
  summaryText: string;
  restoredMediaCount: number;
  skippedMediaCount: number;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function countFavorites(favs?: WorshipFavoritesState | null): number {
  if (!favs) return 0;
  return (
    (favs.themes?.length ?? 0) +
    (favs.customMediaBg?.length ?? 0) +
    (favs.typography?.length ?? 0) +
    (favs.songs?.length ?? 0) +
    (favs.mediaItems?.length ?? 0) +
    (favs.sermonDecks?.length ?? 0) +
    (favs.notices?.length ?? 0) +
    (favs.bibleBooks?.length ?? 0) +
    (favs.bibleVerses?.length ?? 0)
  );
}

// ============================================================================
// Pure binary STORE ZIP (method 0) writer & lazy Blob-slice reader
// Avoids Base64 bloat and keeps large videos binary without full RAM copies.
// ============================================================================

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32Update(crc: number, chunk: Uint8Array): number {
  let c = crc >>> 0;
  for (let i = 0; i < chunk.length; i++) {
    c = CRC32_TABLE[(c ^ chunk[i]) & 0xff] ^ (c >>> 8);
  }
  return c >>> 0;
}

async function computeBlobCrc32(blob: Blob): Promise<number> {
  const CHUNK_SIZE = 4 * 1024 * 1024;
  let crc = 0xffffffff;
  for (let offset = 0; offset < blob.size; offset += CHUNK_SIZE) {
    const slice = blob.slice(offset, Math.min(blob.size, offset + CHUNK_SIZE));
    const buf = new Uint8Array(await slice.arrayBuffer());
    crc = crc32Update(crc, buf);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function getDosDateTime(date = new Date()): { time: number; date: number } {
  const year = Math.max(1980, date.getFullYear());
  const time =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((Math.floor(date.getSeconds() / 2)) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { time, date: dosDate };
}

interface ZipEntryPointer {
  path: string;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
  compressionMethod: number;
}

function isSafeZipPath(entryPath: string): boolean {
  if (!entryPath || entryPath.length > 260) return false;
  if (entryPath.startsWith('/') || entryPath.startsWith('\\') || entryPath.includes('\0')) {
    return false;
  }
  const normalized = entryPath.replace(/\\/g, '/');
  if (/^[a-zA-Z]:/.test(normalized)) return false;
  const parts = normalized.split('/');
  return parts.every((seg) => seg !== '..' && seg !== '.');
}

async function buildStoreZipBlob(
  entries: Array<{ path: string; blob: Blob }>,
  onProgress?: (current: number, total: number, path: string) => void
): Promise<Blob> {
  const encoder = new TextEncoder();
  const dos = getDosDateTime();
  const parts: BlobPart[] = [];
  const centralRecords: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (!isSafeZipPath(entry.path)) {
      throw new Error(`Caminho inválido no pacote: ${entry.path}`);
    }
    onProgress?.(i, entries.length, entry.path);
    const nameBytes = encoder.encode(entry.path);
    const size = entry.blob.size;
    if (size > 0xffffffff || offset > 0xffffffff) {
      throw new Error(
        'O pacote ultrapassou o limite de 4 GB do formato ZIP padrão. Desmarque alguns vídeos pesados para continuar.'
      );
    }
    const crc = await computeBlobCrc32(entry.blob);

    // Local File Header (30 bytes + filename)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lfhView = new DataView(lfh.buffer);
    lfhView.setUint32(0, 0x04034b50, true);
    lfhView.setUint16(4, 20, true); // version needed
    lfhView.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lfhView.setUint16(8, 0, true); // STORE (no compression)
    lfhView.setUint16(10, dos.time, true);
    lfhView.setUint16(12, dos.date, true);
    lfhView.setUint32(14, crc, true);
    lfhView.setUint32(18, size, true);
    lfhView.setUint32(22, size, true);
    lfhView.setUint16(26, nameBytes.length, true);
    lfhView.setUint16(28, 0, true); // extra length
    lfh.set(nameBytes, 30);

    parts.push(lfh);
    parts.push(entry.blob);

    // Central Directory File Header (46 bytes + filename)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cdhView = new DataView(cdh.buffer);
    cdhView.setUint32(0, 0x02014b50, true);
    cdhView.setUint16(4, 20, true);
    cdhView.setUint16(6, 20, true);
    cdhView.setUint16(8, 0x0800, true);
    cdhView.setUint16(10, 0, true);
    cdhView.setUint16(12, dos.time, true);
    cdhView.setUint16(14, dos.date, true);
    cdhView.setUint32(16, crc, true);
    cdhView.setUint32(20, size, true);
    cdhView.setUint32(24, size, true);
    cdhView.setUint16(28, nameBytes.length, true);
    cdhView.setUint16(30, 0, true); // extra
    cdhView.setUint16(32, 0, true); // comment
    cdhView.setUint16(34, 0, true); // disk start
    cdhView.setUint16(36, 0, true); // internal attrs
    cdhView.setUint32(38, 0, true); // external attrs
    cdhView.setUint32(42, offset, true);
    cdh.set(nameBytes, 46);
    centralRecords.push(cdh);

    offset += lfh.length + size;
  }

  let cdSize = 0;
  for (const rec of centralRecords) {
    parts.push(rec);
    cdSize += rec.length;
  }

  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  eocdView.setUint32(0, 0x06054b50, true);
  eocdView.setUint16(4, 0, true);
  eocdView.setUint16(6, 0, true);
  eocdView.setUint16(8, entries.length, true);
  eocdView.setUint16(10, entries.length, true);
  eocdView.setUint32(12, cdSize, true);
  eocdView.setUint32(16, offset, true);
  eocdView.setUint16(20, 0, true);
  parts.push(eocd);

  onProgress?.(entries.length, entries.length, 'finalizado');
  return new Blob(parts, { type: 'application/zip' });
}

async function readZipIndex(blob: Blob): Promise<Map<string, ZipEntryPointer>> {
  const maxTail = Math.min(blob.size, 65557);
  if (maxTail < 22) {
    throw new Error('Arquivo muito pequeno para ser um pacote de backup Lumina.');
  }
  const tailBytes = new Uint8Array(await blob.slice(blob.size - maxTail, blob.size).arrayBuffer());
  let eocdOffset = -1;
  for (let i = tailBytes.length - 22; i >= 0; i--) {
    if (
      tailBytes[i] === 0x50 &&
      tailBytes[i + 1] === 0x4b &&
      tailBytes[i + 2] === 0x05 &&
      tailBytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('O arquivo selecionado não é um pacote .lumina.zip válido.');
  }

  const eocdView = new DataView(tailBytes.buffer, tailBytes.byteOffset + eocdOffset, 22);
  const totalEntries = eocdView.getUint16(10, true);
  const cdSize = eocdView.getUint32(12, true);
  const cdOffset = eocdView.getUint32(16, true);

  if (cdOffset + cdSize > blob.size) {
    throw new Error('O índice do pacote de backup está incompleto ou corrompido.');
  }

  const cdBytes = new Uint8Array(await blob.slice(cdOffset, cdOffset + cdSize).arrayBuffer());
  const decoder = new TextDecoder('utf-8');
  const entries = new Map<string, ZipEntryPointer>();

  let pos = 0;
  for (let i = 0; i < totalEntries; i++) {
    if (pos + 46 > cdBytes.length) break;
    const view = new DataView(cdBytes.buffer, cdBytes.byteOffset + pos, 46);
    if (view.getUint32(0, true) !== 0x02014b50) {
      throw new Error('Entrada inválida no índice do backup.');
    }
    const compressionMethod = view.getUint16(10, true);
    const compressedSize = view.getUint32(20, true);
    const uncompressedSize = view.getUint32(24, true);
    const nameLen = view.getUint16(28, true);
    const extraLen = view.getUint16(30, true);
    const commentLen = view.getUint16(32, true);
    const localHeaderOffset = view.getUint32(42, true);
    const name = decoder.decode(cdBytes.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;

    if (!isSafeZipPath(name)) {
      throw new Error(`Arquivo com caminho inválido detectado no backup: ${name}`);
    }
    entries.set(name, {
      path: name,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
      compressionMethod,
    });
  }

  return entries;
}

async function extractZipEntryBlob(
  zipBlob: Blob,
  pointer: ZipEntryPointer,
  mimeType = 'application/octet-stream'
): Promise<Blob> {
  if (pointer.compressionMethod !== 0) {
    throw new Error(
      'Este ZIP usa compressão externa não suportada. Use o arquivo .lumina.zip gerado pelo próprio Lumina Worship.'
    );
  }
  const headerSlice = zipBlob.slice(pointer.localHeaderOffset, pointer.localHeaderOffset + 30);
  const headerBytes = new Uint8Array(await headerSlice.arrayBuffer());
  if (headerBytes.length < 30) {
    throw new Error(`Cabeçalho corrompido para ${pointer.path}.`);
  }
  const view = new DataView(headerBytes.buffer);
  if (view.getUint32(0, true) !== 0x04034b50) {
    throw new Error(`Assinatura inválida para ${pointer.path}.`);
  }
  const nameLen = view.getUint16(26, true);
  const extraLen = view.getUint16(28, true);
  const dataStart = pointer.localHeaderOffset + 30 + nameLen + extraLen;
  const dataEnd = dataStart + pointer.uncompressedSize;
  if (dataEnd > zipBlob.size) {
    throw new Error(`Dados truncados para ${pointer.path}.`);
  }
  return zipBlob.slice(dataStart, dataEnd, mimeType);
}

// ============================================================================
// Inventory & Size Estimation
// ============================================================================

function jsonByteSize(value: unknown): number {
  try {
    return new Blob([JSON.stringify(value)]).size;
  } catch {
    return 0;
  }
}

export function extFromMimeType(mimeType: string, kind: 'image' | 'video'): string {
  const m = mimeType.toLowerCase();
  if (m.includes('png')) return 'png';
  if (m.includes('webp')) return 'webp';
  if (m.includes('gif')) return 'gif';
  if (m.includes('svg')) return 'svg';
  if (m.includes('webm')) return 'webm';
  if (m.includes('quicktime') || m.includes('mov')) return 'mov';
  if (m.includes('mp4')) return 'mp4';
  if (m.includes('jpeg') || m.includes('jpg')) return 'jpg';
  return kind === 'video' ? 'mp4' : 'jpg';
}

export async function estimateBackupSummary(
  snapshot: LiveWorkspaceBackupSnapshot
): Promise<BackupInventorySummary> {
  const allMediaIds: string[] = [];
  for (const bg of snapshot.customMedia) allMediaIds.push(bg.id);
  for (const item of snapshot.presentationMedia) allMediaIds.push(item.id);
  if (snapshot.churchSettings.churchLogoId) allMediaIds.push(snapshot.churchSettings.churchLogoId);
  for (const deck of snapshot.sermonDecks) {
    for (const slide of deck.slides) {
      allMediaIds.push(slide.mediaId);
    }
  }

  const sizeMap = await listMediaBlobSizes(allMediaIds);
  const missingMediaIds: string[] = [];
  let imagesAndDocsBytes = 0;
  let videosBytes = 0;

  let customBgImages = 0;
  let customBgVideos = 0;
  for (const bg of snapshot.customMedia) {
    const s = sizeMap[bg.id] ?? 0;
    if (s <= 0) missingMediaIds.push(bg.id);
    if (bg.kind === 'video') {
      customBgVideos++;
      videosBytes += s;
    } else {
      customBgImages++;
      imagesAndDocsBytes += s;
    }
  }

  let presentationImages = 0;
  let presentationVideos = 0;
  for (const item of snapshot.presentationMedia) {
    const s = sizeMap[item.id] ?? 0;
    if (s <= 0) missingMediaIds.push(item.id);
    if (item.kind === 'video') {
      presentationVideos++;
      videosBytes += s;
    } else {
      presentationImages++;
      imagesAndDocsBytes += s;
    }
  }

  const hasLogo = Boolean(snapshot.churchSettings.churchLogoId);
  if (snapshot.churchSettings.churchLogoId) {
    const s = sizeMap[snapshot.churchSettings.churchLogoId] ?? 0;
    if (s <= 0) missingMediaIds.push(snapshot.churchSettings.churchLogoId);
    imagesAndDocsBytes += s;
  }

  let sermonSlides = 0;
  for (const deck of snapshot.sermonDecks) {
    for (const slide of deck.slides) {
      sermonSlides++;
      const s = sizeMap[slide.mediaId] ?? 0;
      if (s <= 0) missingMediaIds.push(slide.mediaId);
      imagesAndDocsBytes += s;
    }
  }

  const coreBytes = jsonByteSize({
    songs: snapshot.songs,
    services: snapshot.services,
    notices: snapshot.notices,
    pixConfig: snapshot.pixConfig,
    emetOutlines: snapshot.emetOutlines,
    churchSettings: snapshot.churchSettings,
  });
  const escalasBytes = jsonByteSize({
    teamMembers: snapshot.teamMembers,
    scheduleRosters: snapshot.scheduleRosters,
  });
  const dmxBytes = jsonByteSize(snapshot.dmxConfig);
  const favoritesBytes = jsonByteSize(snapshot.favorites);

  return {
    counts: {
      songs: snapshot.songs.length,
      services: snapshot.services.length,
      notices: snapshot.notices.length,
      emetOutlines: snapshot.emetOutlines.length,
      teamMembers: snapshot.teamMembers.length,
      scheduleRosters: snapshot.scheduleRosters.length,
      dmxZones: snapshot.dmxConfig.zones.length,
      dmxScenes: snapshot.dmxConfig.scenes.length,
      favoritesTotal: countFavorites(snapshot.favorites),
      customBgImages,
      customBgVideos,
      presentationImages,
      presentationVideos,
      sermonDecks: snapshot.sermonDecks.length,
      sermonSlides,
      hasLogo,
    },
    sizes: {
      coreBytes,
      escalasBytes,
      dmxBytes,
      favoritesBytes,
      imagesAndDocsBytes,
      videosBytes,
    },
    missingMediaIds,
  };
}

// ============================================================================
// Create .lumina.zip Archive
// ============================================================================

export async function createBackupArchive(
  snapshot: LiveWorkspaceBackupSnapshot,
  selection: BackupCategorySelection,
  onProgress?: (progress: BackupProgress) => void
): Promise<{ blob: Blob; fileName: string; manifest: BackupManifest }> {
  onProgress?.({
    stage: 'preparing',
    label: 'Reunindo dados e mídias do Lumina...',
    current: 0,
    total: 1,
    percent: 5,
  });

  const data: BackupDataPayload = {};
  if (selection.core) {
    data.songs = snapshot.songs;
    data.services = snapshot.services;
    data.notices = snapshot.notices;
    data.pixConfig = snapshot.pixConfig;
    data.emetOutlines = snapshot.emetOutlines;
    data.churchSettings = {
      ...snapshot.churchSettings,
      churchLogoId: selection.imagesAndDocs ? snapshot.churchSettings.churchLogoId : null,
    };
    if (snapshot.basicModeConfig) {
      data.basicModeConfig = sanitizeBasicModeConfig(snapshot.basicModeConfig);
    }
    data.emetPcStudio = loadEmetStudioState();
    data.mediaStudio = loadStudioCatalog();
  }
  if (selection.escalas) {
    data.teamMembers = snapshot.teamMembers;
    data.scheduleRosters = snapshot.scheduleRosters;
  }
  if (selection.dmx) {
    // Strip only local hardware driver mode expectation on restore (kept in payload for reference)
    data.dmxConfig = snapshot.dmxConfig;
  }
  if (selection.favorites) {
    data.favorites = snapshot.favorites;
  }

  const mediaCandidates: Array<{
    id: string;
    group: BackupMediaIndexEntry['group'];
    kind: 'image' | 'video';
    name: string;
    mimeType: string;
  }> = [];

  if (selection.imagesAndDocs || selection.videos) {
    const filteredCustomBg = snapshot.customMedia.filter((bg) =>
      bg.kind === 'video' ? selection.videos : selection.imagesAndDocs
    );
    data.customMediaMeta = filteredCustomBg;
    for (const bg of filteredCustomBg) {
      mediaCandidates.push({
        id: bg.id,
        group: 'background',
        kind: bg.kind,
        name: bg.name,
        mimeType: bg.mimeType,
      });
    }

    const filteredPres = snapshot.presentationMedia.filter((item) =>
      item.kind === 'video' ? selection.videos : selection.imagesAndDocs
    );
    data.presentationMediaMeta = filteredPres;
    for (const item of filteredPres) {
      mediaCandidates.push({
        id: item.id,
        group: 'presentation',
        kind: item.kind,
        name: item.name,
        mimeType: item.mimeType,
      });
    }
  }

  if (selection.imagesAndDocs) {
    if (snapshot.churchSettings.churchLogoId) {
      mediaCandidates.push({
        id: snapshot.churchSettings.churchLogoId,
        group: 'logo',
        kind: 'image',
        name: 'Logo da Igreja',
        mimeType: 'image/png',
      });
    }
    data.sermonDecksMeta = snapshot.sermonDecks;
    for (const deck of snapshot.sermonDecks) {
      for (const slide of deck.slides) {
        mediaCandidates.push({
          id: slide.mediaId,
          group: 'sermon-slide',
          kind: 'image',
          name: `${deck.name} - ${slide.label || 'Slide'}`,
          mimeType: 'image/jpeg',
        });
      }
    }
  }

  const zipFiles: Array<{ path: string; blob: Blob }> = [];
  const mediaIndex: BackupMediaIndexEntry[] = [];
  let imagesAndDocsBytes = 0;
  let videosBytes = 0;
  const seenIds = new Set<string>();

  for (let i = 0; i < mediaCandidates.length; i++) {
    const item = mediaCandidates[i];
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    onProgress?.({
      stage: 'preparing',
      label: `Lendo mídia ${i + 1} de ${mediaCandidates.length}: ${item.name}`,
      current: i + 1,
      total: Math.max(1, mediaCandidates.length),
      percent: 8 + Math.round(((i + 1) / Math.max(1, mediaCandidates.length)) * 32),
    });

    const blob = await loadMediaBlob(item.id);
    if (!blob) continue;

    const effectiveMime = blob.type || item.mimeType || (item.kind === 'video' ? 'video/mp4' : 'image/jpeg');
    const ext = extFromMimeType(effectiveMime, item.kind);
    const safeId = item.id.replace(/[^a-zA-Z0-9_-]/g, '_');
    const entryPath = `media/${item.group}/${safeId}.${ext}`;
    zipFiles.push({ path: entryPath, blob });
    mediaIndex.push({
      id: item.id,
      group: item.group,
      kind: item.kind,
      name: item.name,
      mimeType: effectiveMime,
      size: blob.size,
      path: entryPath,
    });
    if (item.kind === 'video') {
      videosBytes += blob.size;
    } else {
      imagesAndDocsBytes += blob.size;
    }
  }

  const dataBlob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const manifest: BackupManifest = {
    format: 'lumina-worship-archive',
    version: 4,
    createdAt: new Date().toISOString(),
    appVersion: '1.5.0',
    categories: { ...selection },
    counts: {
      songs: data.songs?.length ?? 0,
      services: data.services?.length ?? 0,
      notices: data.notices?.length ?? 0,
      emetOutlines: data.emetOutlines?.length ?? 0,
      teamMembers: data.teamMembers?.length ?? 0,
      scheduleRosters: data.scheduleRosters?.length ?? 0,
      dmxZones: data.dmxConfig?.zones.length ?? 0,
      dmxScenes: data.dmxConfig?.scenes.length ?? 0,
      favoritesTotal: countFavorites(data.favorites),
      customBgImages: data.customMediaMeta?.filter((x) => x.kind === 'image').length ?? 0,
      customBgVideos: data.customMediaMeta?.filter((x) => x.kind === 'video').length ?? 0,
      presentationImages: data.presentationMediaMeta?.filter((x) => x.kind === 'image').length ?? 0,
      presentationVideos: data.presentationMediaMeta?.filter((x) => x.kind === 'video').length ?? 0,
      sermonDecks: data.sermonDecksMeta?.length ?? 0,
      sermonSlides:
        data.sermonDecksMeta?.reduce((acc, deck) => acc + deck.slides.length, 0) ?? 0,
      hasLogo: Boolean(mediaIndex.some((m) => m.group === 'logo')),
    },
    sizes: {
      dataBytes: dataBlob.size,
      imagesAndDocsBytes,
      videosBytes,
      totalBytes: dataBlob.size + imagesAndDocsBytes + videosBytes,
    },
    media: mediaIndex,
  };

  const manifestBlob = new Blob([JSON.stringify(manifest, null, 2)], {
    type: 'application/json',
  });

  const orderedEntries: Array<{ path: string; blob: Blob }> = [
    { path: 'manifest.json', blob: manifestBlob },
    { path: 'data.json', blob: dataBlob },
    ...zipFiles,
  ];

  const archiveBlob = await buildStoreZipBlob(orderedEntries, (current, total, path) => {
    const pct = 42 + Math.round((current / Math.max(1, total)) * 56);
    onProgress?.({
      stage: 'packing',
      label: current === total ? 'Finalizando pacote...' : `Empacotando: ${path.split('/').pop()}`,
      current,
      total,
      percent: Math.min(99, pct),
    });
  });

  const now = new Date();
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const suffix = selection.videos ? 'completo' : 'sem-videos';
  const fileName = `lumina-backup-${stamp}-${suffix}.lumina.zip`;

  onProgress?.({
    stage: 'done',
    label: 'Backup pronto!',
    current: orderedEntries.length,
    total: orderedEntries.length,
    percent: 100,
  });

  return { blob: archiveBlob, fileName, manifest };
}

export function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ============================================================================
// Inspect Archive (.lumina.zip or legacy .json)
// ============================================================================

export async function inspectBackupFile(
  file: Blob,
  fileName: string
): Promise<InspectedBackupArchive> {
  // Check if JSON legacy backup
  const headBytes = new Uint8Array(await file.slice(0, Math.min(64, file.size)).arrayBuffer());
  const headText = new TextDecoder('utf-8').decode(headBytes).trimStart();
  if (headText.startsWith('{') || fileName.toLowerCase().endsWith('.json')) {
    const raw = await file.text();
    const legacy = parseChurchBackupJson(raw);
    if (!legacy) {
      throw new Error('Arquivo .json inválido ou não pertence ao formato de backup do Lumina.');
    }
    const manifest: BackupManifest = {
      format: 'lumina-worship-archive',
      version: 4,
      createdAt: legacy.exportedAt,
      appVersion: 'legacy-v3',
      categories: {
        core: true,
        escalas: false,
        dmx: false,
        favorites: false,
        imagesAndDocs: false,
        videos: false,
      },
      counts: {
        songs: legacy.songs.length,
        services: legacy.services.length,
        notices: legacy.notices.length,
        emetOutlines: 0,
        teamMembers: 0,
        scheduleRosters: 0,
        dmxZones: 0,
        dmxScenes: 0,
        favoritesTotal: 0,
        customBgImages: 0,
        customBgVideos: 0,
        presentationImages: 0,
        presentationVideos: 0,
        sermonDecks: 0,
        sermonSlides: 0,
        hasLogo: false,
      },
      sizes: {
        dataBytes: file.size,
        imagesAndDocsBytes: 0,
        videosBytes: 0,
        totalBytes: file.size,
      },
      media: [],
    };
    return {
      sourceKind: 'legacy-json',
      fileName,
      fileSize: file.size,
      manifest,
      data: {
        songs: legacy.songs,
        services: legacy.services,
        notices: legacy.notices,
        pixConfig: legacy.pixConfig,
      },
      zipEntries: new Map(),
      sourceBlob: file,
    };
  }

  const zipEntries = await readZipIndex(file);
  const manifestPtr = zipEntries.get('manifest.json');
  const dataPtr = zipEntries.get('data.json');
  if (!manifestPtr || !dataPtr) {
    throw new Error('Este arquivo não contém os dados esperados (manifest.json / data.json).');
  }

  const manifestBlob = await extractZipEntryBlob(file, manifestPtr, 'application/json');
  const manifest = JSON.parse(await manifestBlob.text()) as BackupManifest;
  if (!manifest || manifest.format !== 'lumina-worship-archive' || !manifest.categories) {
    throw new Error('Formato de manifesto inválido ou incompatível.');
  }

  const dataBlob = await extractZipEntryBlob(file, dataPtr, 'application/json');
  const data = JSON.parse(await dataBlob.text()) as BackupDataPayload;
  if (!data || typeof data !== 'object') {
    throw new Error('Dados internos do backup inválidos.');
  }

  return {
    sourceKind: 'zip',
    fileName,
    fileSize: file.size,
    manifest,
    data,
    zipEntries,
    sourceBlob: file,
  };
}

// ============================================================================
// Restore (Merge or Replace)
// ============================================================================

function mergeById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const seen = new Set(existing.map((item) => item.id));
  const added = incoming.filter((item) => item && typeof item.id === 'string' && !seen.has(item.id));
  return [...existing, ...added];
}

function mergeStringIds(existing: string[] = [], incoming: string[] = []): string[] {
  return Array.from(new Set([...existing, ...incoming]));
}

function mergeFavorites(
  existing: WorshipFavoritesState,
  incoming: WorshipFavoritesState
): WorshipFavoritesState {
  const verseSeen = new Set(existing.bibleVerses.map((v) => v.id));
  return {
    themes: mergeStringIds(existing.themes, incoming.themes),
    customMediaBg: mergeStringIds(existing.customMediaBg, incoming.customMediaBg),
    typography: mergeStringIds(existing.typography, incoming.typography),
    songs: mergeStringIds(existing.songs, incoming.songs),
    mediaItems: mergeStringIds(existing.mediaItems, incoming.mediaItems),
    sermonDecks: mergeStringIds(existing.sermonDecks, incoming.sermonDecks),
    notices: mergeStringIds(existing.notices, incoming.notices),
    bibleBooks: Array.from(new Set([...existing.bibleBooks, ...(incoming.bibleBooks ?? [])])),
    bibleVerses: [
      ...existing.bibleVerses,
      ...(incoming.bibleVerses ?? []).filter((v) => !verseSeen.has(v.id)),
    ],
  };
}

export interface RestoreOptions {
  mode: BackupRestoreMode;
  preserveLocalDmxDriver: boolean;
  preserveUnincludedVideos: boolean;
}

export async function restoreBackupArchive(
  inspected: InspectedBackupArchive,
  current: LiveWorkspaceBackupSnapshot,
  options: RestoreOptions,
  onProgress?: (progress: BackupProgress) => void
): Promise<RestoredBackupResult> {
  const { manifest, data, zipEntries, sourceBlob } = inspected;
  const isReplace = options.mode === 'replace';
  const cats = manifest.categories;

  onProgress?.({
    stage: 'restoring',
    label: 'Preparando restauração dos dados...',
    current: 0,
    total: Math.max(1, manifest.media.length + 1),
    percent: 5,
  });

  // 1. Restore media blobs first so UI never shows broken images
  let restoredMediaCount = 0;
  let skippedMediaCount = 0;
  const incomingMediaIds = new Set<string>();

  if (inspected.sourceKind === 'zip' && manifest.media.length > 0) {
    for (let i = 0; i < manifest.media.length; i++) {
      const entry = manifest.media[i];
      incomingMediaIds.add(entry.id);
      const ptr = zipEntries.get(entry.path);
      if (!ptr) {
        skippedMediaCount++;
        continue;
      }

      onProgress?.({
        stage: 'restoring',
        label: `Restaurando mídia ${i + 1} de ${manifest.media.length}: ${entry.name}`,
        current: i + 1,
        total: manifest.media.length,
        percent: 8 + Math.round(((i + 1) / manifest.media.length) * 80),
      });

      if (!isReplace) {
        const existingBlob = await loadMediaBlob(entry.id);
        if (existingBlob && existingBlob.size > 0) {
          skippedMediaCount++;
          continue;
        }
      }

      const blob = await extractZipEntryBlob(sourceBlob, ptr, entry.mimeType);
      await saveMediaBlob(entry.id, blob);
      restoredMediaCount++;
    }
  }

  // 2. Cleanup replaced media blobs safely (only for categories actually included in this archive)
  if (isReplace && inspected.sourceKind === 'zip') {
    const toDelete = new Set<string>();
    if (cats.imagesAndDocs) {
      for (const bg of current.customMedia) {
        if (bg.kind === 'image' && !incomingMediaIds.has(bg.id)) toDelete.add(bg.id);
      }
      for (const item of current.presentationMedia) {
        if (item.kind === 'image' && !incomingMediaIds.has(item.id)) toDelete.add(item.id);
      }
      if (
        current.churchSettings.churchLogoId &&
        !incomingMediaIds.has(current.churchSettings.churchLogoId)
      ) {
        toDelete.add(current.churchSettings.churchLogoId);
      }
      for (const deck of current.sermonDecks) {
        for (const slide of deck.slides) {
          if (!incomingMediaIds.has(slide.mediaId)) toDelete.add(slide.mediaId);
        }
      }
    }
    if (cats.videos || !options.preserveUnincludedVideos) {
      for (const bg of current.customMedia) {
        if (bg.kind === 'video' && !incomingMediaIds.has(bg.id)) toDelete.add(bg.id);
      }
      for (const item of current.presentationMedia) {
        if (item.kind === 'video' && !incomingMediaIds.has(item.id)) toDelete.add(item.id);
      }
    }
    await Promise.all(Array.from(toDelete).map((id) => deleteMediaBlob(id)));
  }

  // 3. Build next state for each category
  const nextSongs =
    cats.core && Array.isArray(data.songs)
      ? isReplace && data.songs.length > 0
        ? data.songs
        : mergeById(current.songs, data.songs)
      : current.songs;

  const nextServices =
    cats.core && Array.isArray(data.services)
      ? isReplace && data.services.length > 0
        ? data.services
        : mergeById(current.services, data.services)
      : current.services;

  const nextNotices =
    cats.core && Array.isArray(data.notices)
      ? isReplace
        ? data.notices
        : mergeById(current.notices, data.notices)
      : current.notices;

  const nextPixConfig: PixOfferConfig =
    cats.core && data.pixConfig
      ? isReplace
        ? { ...DEFAULT_PIX_CONFIG, ...data.pixConfig }
        : current.pixConfig
      : current.pixConfig;

  const nextEmetOutlines =
    cats.core && Array.isArray(data.emetOutlines)
      ? isReplace
        ? data.emetOutlines
        : mergeById(current.emetOutlines, data.emetOutlines)
      : current.emetOutlines;

  const nextTeamMembers =
    cats.escalas && Array.isArray(data.teamMembers)
      ? isReplace
        ? data.teamMembers
        : mergeById(current.teamMembers, data.teamMembers)
      : current.teamMembers;

  const nextScheduleRosters =
    cats.escalas && Array.isArray(data.scheduleRosters)
      ? isReplace
        ? data.scheduleRosters
        : mergeById(current.scheduleRosters, data.scheduleRosters)
      : current.scheduleRosters;

  let nextDmxConfig = current.dmxConfig;
  if (cats.dmx && data.dmxConfig) {
    if (isReplace) {
      nextDmxConfig = {
        ...data.dmxConfig,
        driverMode: options.preserveLocalDmxDriver
          ? current.dmxConfig.driverMode
          : data.dmxConfig.driverMode,
        blackout: false,
      };
    } else {
      const mergedZones = mergeById(current.dmxConfig.zones, data.dmxConfig.zones);
      const mergedScenes = mergeById(current.dmxConfig.scenes, data.dmxConfig.scenes);
      const mergedChases = mergeById(current.dmxConfig.chases, data.dmxConfig.chases);
      nextDmxConfig = {
        ...current.dmxConfig,
        zones: mergedZones,
        scenes: mergedScenes,
        chases: mergedChases,
        groupCalibrations: {
          ...(data.dmxConfig.groupCalibrations ?? {}),
          ...(current.dmxConfig.groupCalibrations ?? {}),
        },
        customColorPads: mergeById(
          current.dmxConfig.customColorPads ?? [],
          data.dmxConfig.customColorPads ?? []
        ),
        driverMode: options.preserveLocalDmxDriver
          ? current.dmxConfig.driverMode
          : data.dmxConfig.driverMode,
      };
    }
  }

  const nextFavorites =
    cats.favorites && data.favorites
      ? isReplace
        ? data.favorites
        : mergeFavorites(current.favorites, data.favorites)
      : current.favorites;

  // Media metadata reconciliation (respecting preserveUnincludedVideos)
  let nextCustomMedia = current.customMedia;
  let nextPresentationMedia = current.presentationMedia;
  if (cats.imagesAndDocs || cats.videos) {
    const incomingBg = Array.isArray(data.customMediaMeta) ? data.customMediaMeta : [];
    const incomingPres = Array.isArray(data.presentationMediaMeta) ? data.presentationMediaMeta : [];
    if (isReplace) {
      const keepVideosBg =
        !cats.videos && options.preserveUnincludedVideos
          ? current.customMedia.filter((m) => m.kind === 'video')
          : [];
      const keepImagesBg =
        !cats.imagesAndDocs
          ? current.customMedia.filter((m) => m.kind === 'image')
          : [];
      nextCustomMedia = mergeById(incomingBg, [...keepVideosBg, ...keepImagesBg]);

      const keepVideosPres =
        !cats.videos && options.preserveUnincludedVideos
          ? current.presentationMedia.filter((m) => m.kind === 'video')
          : [];
      const keepImagesPres =
        !cats.imagesAndDocs
          ? current.presentationMedia.filter((m) => m.kind === 'image')
          : [];
      nextPresentationMedia = mergeById(incomingPres, [...keepVideosPres, ...keepImagesPres]);
    } else {
      nextCustomMedia = mergeById(current.customMedia, incomingBg);
      nextPresentationMedia = mergeById(current.presentationMedia, incomingPres);
    }
  }

  let nextSermonDecks = current.sermonDecks;
  if (cats.imagesAndDocs && Array.isArray(data.sermonDecksMeta)) {
    nextSermonDecks = isReplace
      ? data.sermonDecksMeta
      : mergeById(current.sermonDecks, data.sermonDecksMeta);
  }

  let nextChurchSettings = current.churchSettings;
  if (cats.core && data.churchSettings) {
    if (isReplace) {
      nextChurchSettings = {
        ...current.churchSettings,
        ...data.churchSettings,
        churchLogoId:
          cats.imagesAndDocs && manifest.counts.hasLogo
            ? data.churchSettings.churchLogoId
            : current.churchSettings.churchLogoId,
      };
    } else {
      nextChurchSettings = {
        ...current.churchSettings,
        churchLogoId:
          current.churchSettings.churchLogoId ??
          (manifest.counts.hasLogo ? data.churchSettings.churchLogoId : null),
      };
    }
  } else if (cats.imagesAndDocs && manifest.counts.hasLogo && !current.churchSettings.churchLogoId) {
    const logoEntry = manifest.media.find((m) => m.group === 'logo');
    if (logoEntry) {
      nextChurchSettings = { ...current.churchSettings, churchLogoId: logoEntry.id };
    }
  }

  const nextBasicModeConfig: BasicModeConfig | undefined =
    cats.core && data.basicModeConfig
      ? sanitizeBasicModeConfig(data.basicModeConfig)
      : current.basicModeConfig;

  if (cats.core && data.emetPcStudio) {
    const incomingStudio = sanitizeEmetStudioState(data.emetPcStudio);
    const restoredStudio = isReplace
      ? incomingStudio
      : mergeEmetStudioStates(loadEmetStudioState(), incomingStudio);
    saveEmetStudioState(restoredStudio, { notifyExternal: true });
  }

  if (cats.core && data.mediaStudio) {
    const incomingMediaStudio = sanitizeStudioCatalog(data.mediaStudio);
    const restoredMediaStudio = isReplace
      ? incomingMediaStudio
      : mergeStudioCatalogs(loadStudioCatalog(), incomingMediaStudio);
    saveStudioCatalog(restoredMediaStudio);
  }

  onProgress?.({
    stage: 'done',
    label: 'Restauração concluída!',
    current: manifest.media.length,
    total: Math.max(1, manifest.media.length),
    percent: 100,
  });

  const actionWord = isReplace ? 'substituído' : 'mesclado';
  const summaryParts = [
    `${nextSongs.length} músicas`,
    `${nextServices.length} cultos`,
    `${nextNotices.length} avisos`,
  ];
  if (cats.dmx) summaryParts.push(`${nextDmxConfig.zones.length} refletores DMX`);
  if (restoredMediaCount > 0) summaryParts.push(`${restoredMediaCount} mídias gravadas`);
  const summaryText = `Backup ${actionWord} com sucesso: ${summaryParts.join(', ')}.`;

  return {
    songs: nextSongs,
    services: nextServices,
    notices: nextNotices,
    pixConfig: nextPixConfig,
    emetOutlines: nextEmetOutlines,
    teamMembers: nextTeamMembers,
    scheduleRosters: nextScheduleRosters,
    dmxConfig: nextDmxConfig,
    favorites: nextFavorites,
    customMedia: nextCustomMedia,
    presentationMedia: nextPresentationMedia,
    sermonDecks: nextSermonDecks,
    churchSettings: nextChurchSettings,
    basicModeConfig: nextBasicModeConfig,
    summaryText,
    restoredMediaCount,
    skippedMediaCount,
  };
}
