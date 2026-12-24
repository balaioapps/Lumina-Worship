import JSZip from 'jszip';

export interface PsdSourceEntry {
  fileName: string;
  readBuffer: () => Promise<ArrayBuffer>;
}

export interface PsdCollectionResult {
  entries: PsdSourceEntry[];
  discardedCount: number;
  errors: { fileName: string; message: string }[];
}

const MAX_NESTED_ZIP_DEPTH = 4;

const IGNORED_DIR_SEGMENTS = new Set([
  '__macosx',
  '.spotlight-v100',
  '.trashes',
  '.fseventsd',
  '$recycle.bin',
  'system volume information',
  '.git',
  'node_modules',
]);

const IGNORED_FILE_NAMES = new Set([
  '.ds_store',
  'thumbs.db',
  'desktop.ini',
  'icon\r',
]);

export function normalizeArchivePath(rawPath: string): string {
  return rawPath
    .replace(/\\/g, '/')
    .replace(/\/+/g, '/')
    .replace(/^(\.\/|\/)+/, '');
}

export function isIgnoredArchivePath(rawPath: string): boolean {
  const norm = normalizeArchivePath(rawPath);
  if (!norm) return true;
  const segments = norm.split('/').filter(Boolean);
  if (segments.length === 0) return true;

  for (let i = 0; i < segments.length - 1; i++) {
    if (IGNORED_DIR_SEGMENTS.has(segments[i].toLowerCase())) {
      return true;
    }
  }

  const base = segments[segments.length - 1];
  const baseLower = base.toLowerCase();
  if (!base || IGNORED_FILE_NAMES.has(baseLower)) return true;
  if (base.startsWith('.') || base.startsWith('._') || base.startsWith('~$')) {
    return true;
  }
  return false;
}

/**
 * Verifies the real Adobe Photoshop binary signature ("8BPS") and basic header
 * integrity so empty, AppleDouble, renamed, or corrupted non-PSD files are
 * discarded cleanly before hitting the PSD parser.
 */
export function isValidPsdBuffer(buffer: ArrayBuffer): boolean {
  if (!buffer || buffer.byteLength < 26) return false;
  const view = new DataView(buffer);
  // "8BPS" = 0x38 0x42 0x50 0x53
  if (
    view.getUint8(0) !== 0x38 ||
    view.getUint8(1) !== 0x42 ||
    view.getUint8(2) !== 0x50 ||
    view.getUint8(3) !== 0x53
  ) {
    return false;
  }
  const version = view.getUint16(4, false);
  if (version !== 1 && version !== 2) return false;

  const channels = view.getUint16(12, false);
  const height = view.getUint32(14, false);
  const width = view.getUint32(18, false);
  if (channels < 1 || channels > 56 || height === 0 || width === 0) {
    return false;
  }
  return true;
}

async function scanZipForPsdEntries(
  zip: JSZip,
  pathPrefix: string,
  depth: number,
  entries: PsdSourceEntry[],
  onStatus?: (label: string) => void
): Promise<number> {
  let discarded = 0;
  const keys = Object.keys(zip.files).sort();

  for (const key of keys) {
    const entry = zip.files[key];
    if (entry.dir) continue;

    const normKey = normalizeArchivePath(key);
    if (isIgnoredArchivePath(normKey)) {
      discarded += 1;
      continue;
    }

    const base = normKey.split('/').pop() ?? normKey;
    const baseLower = base.toLowerCase();
    const displayPath = pathPrefix ? `${pathPrefix}/${normKey}` : normKey;

    if (baseLower.endsWith('.psd')) {
      entries.push({
        fileName: displayPath,
        readBuffer: () => entry.async('arraybuffer'),
      });
      continue;
    }

    if (baseLower.endsWith('.zip') && depth < MAX_NESTED_ZIP_DEPTH) {
      try {
        onStatus?.(`Verificando ZIP interno ${base}...`);
        const nestedBuf = await entry.async('arraybuffer');
        const nestedZip = await JSZip.loadAsync(nestedBuf);
        const beforeCount = entries.length;
        const nestedDiscarded = await scanZipForPsdEntries(
          nestedZip,
          displayPath,
          depth + 1,
          entries,
          onStatus
        );
        if (entries.length === beforeCount) {
          // Nested ZIP had no PSDs (e.g. fontes.zip / assets.zip): discard cleanly
          discarded += 1;
        } else {
          discarded += nestedDiscarded;
        }
      } catch {
        // Corrupt or non-ZIP nested file: discard cleanly without aborting the batch
        discarded += 1;
      }
      continue;
    }

    // Any non-PSD file (.jpg, .png, .ttf, .otf, .pdf, .txt, .ai, .eps, .cdr, .mp4, etc.)
    discarded += 1;
  }

  return discarded;
}

/**
 * Collects ONLY candidate .PSD entries from uploaded .ZIP and/or .PSD files
 * (including nested .ZIPs), silently discarding all non-PSD files and OS junk.
 */
export async function collectPsdEntriesFromFiles(
  files: File[],
  onStatus?: (label: string) => void
): Promise<PsdCollectionResult> {
  const entries: PsdSourceEntry[] = [];
  const errors: { fileName: string; message: string }[] = [];
  let discardedCount = 0;

  for (const file of files) {
    const rawRel =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const normRel = normalizeArchivePath(rawRel);

    if (isIgnoredArchivePath(normRel)) {
      discardedCount += 1;
      continue;
    }

    const lower = normRel.toLowerCase();
    if (lower.endsWith('.zip')) {
      onStatus?.(`Filtrando apenas .PSD em ${file.name}...`);
      try {
        const zip = await JSZip.loadAsync(await file.arrayBuffer());
        discardedCount += await scanZipForPsdEntries(zip, '', 0, entries, onStatus);
      } catch {
        errors.push({
          fileName: file.name,
          message: 'Arquivo ZIP inválido ou formato não suportado (use .ZIP padrão, não .RAR/.7z).',
        });
      }
    } else if (lower.endsWith('.psd')) {
      entries.push({
        fileName: normRel,
        readBuffer: () => file.arrayBuffer(),
      });
    } else {
      discardedCount += 1;
    }
  }

  return { entries, discardedCount, errors };
}
