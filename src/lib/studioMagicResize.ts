import { convertArtFormat } from '../data/studioTemplates';
import { getStudioArtDimensions, getStudioFormatMeta } from './studioFormats';
import { getArtPages, syncActivePage } from './studioPages';
import type { StudioArt, StudioArtPage, StudioFormat, StudioLayer } from '../types/studio';

const SUFFIX_BY_FORMAT: Record<StudioFormat, string> = {
  '4:5': '4:5 Instagram',
  '1:1': '1:1 Feed',
  '9:16': '9:16 Story',
  '16:9': '16:9 Telão',
};

function stripOldFormatSuffix(name: string): string {
  return name
    .replace(/\s*\((?:4:5|1:1|9:16|16:9)(?:\s+[^)]*)?\)\s*$/i, '')
    .replace(/\s*\(cópia\)\s*$/i, '')
    .trim();
}

function resizeLayerList(
  art: StudioArt,
  layers: StudioLayer[],
  targetFormat: StudioFormat
): StudioLayer[] {
  if (art.format === targetFormat) {
    const groupMap = new Map<string, string>();
    return layers.map((l, idx) => {
      let nextGroup = l.groupId;
      if (l.groupId) {
        if (!groupMap.has(l.groupId)) {
          groupMap.set(l.groupId, `grp-${Date.now().toString(36)}-${idx}`);
        }
        nextGroup = groupMap.get(l.groupId);
      }
      return {
        ...l,
        id: `ly-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        groupId: nextGroup,
      };
    });
  }

  // Delegate baseline reflow to convertArtFormat and enhance masked image aspect + group preservation
  const tempArt: StudioArt = { ...art, layers, pages: undefined, activePageId: undefined };
  const converted = convertArtFormat(tempArt, targetFormat);

  const srcMeta = getStudioArtDimensions(art);
  const dstMeta = getStudioFormatMeta(targetFormat);
  const aspectFactor = dstMeta.ratio / srcMeta.ratio;
  const groupMap = new Map<string, string>();

  return converted.layers.map((ly, idx) => {
    const orig = layers[idx];
    let nextGroup = orig?.groupId;
    if (orig?.groupId) {
      if (!groupMap.has(orig.groupId)) {
        groupMap.set(orig.groupId, `grp-${Date.now().toString(36)}-${idx}`);
      }
      nextGroup = groupMap.get(orig.groupId);
    }

    // Preserve square visual aspect for circular/diamond masked photos
    const effectiveMask = ly.style.clipMask || ly.imageMask;
    if (
      orig &&
      ly.kind === 'image' &&
      (effectiveMask === 'circle' || effectiveMask === 'diamond')
    ) {
      const targetH = Math.max(8, Math.min(76, ly.width * aspectFactor * (orig.height / Math.max(1, orig.width))));
      const cx = ly.x + ly.width / 2;
      const cy = ly.y + ly.height / 2;
      const nx = Math.max(3, Math.min(97 - ly.width, Number((cx - ly.width / 2).toFixed(1))));
      const ny = Math.max(3, Math.min(97 - targetH, Number((cy - targetH / 2).toFixed(1))));
      return {
        ...ly,
        groupId: nextGroup,
        x: nx,
        y: ny,
        height: Number(targetH.toFixed(1)),
      };
    }

    return {
      ...ly,
      groupId: nextGroup,
    };
  });
}

export function magicResizeArt(
  sourceArt: StudioArt,
  targetFormat: StudioFormat,
  opts: { inPlace?: boolean } = {}
): StudioArt {
  const synced = syncActivePage(sourceArt);
  const srcPages = getArtPages(synced);
  const now = Date.now();

  const resizedPages: StudioArtPage[] = srcPages.map((pg, idx) => ({
    id: opts.inPlace ? pg.id : `pg-${now.toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
    name: pg.name,
    background: JSON.parse(JSON.stringify(pg.background)) as StudioArt['background'],
    layers: resizeLayerList(synced, pg.layers, targetFormat),
  }));

  const activeIdx = Math.max(
    0,
    srcPages.findIndex((p) => p.id === synced.activePageId)
  );
  const activePage = resizedPages[activeIdx] ?? resizedPages[0];
  const baseName = stripOldFormatSuffix(synced.name) || synced.name;

  if (opts.inPlace) {
    return {
      ...synced,
      format: targetFormat,
      customWidth: undefined,
      customHeight: undefined,
      background: activePage.background,
      layers: activePage.layers,
      pages: resizedPages.length > 1 ? resizedPages : undefined,
      activePageId: resizedPages.length > 1 ? activePage.id : undefined,
      guides: [],
      updatedAt: now,
    };
  }

  return {
    ...synced,
    id: `art-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: `${baseName} (${SUFFIX_BY_FORMAT[targetFormat]})`,
    format: targetFormat,
    customWidth: undefined,
    customHeight: undefined,
    background: activePage.background,
    layers: activePage.layers,
    pages: resizedPages.length > 1 ? resizedPages : undefined,
    activePageId: resizedPages.length > 1 ? activePage.id : undefined,
    guides: [],
    folderId: synced.folderId ?? null,
    createdAt: now,
    updatedAt: now,
  };
}
