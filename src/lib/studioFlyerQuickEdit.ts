import { convertPsdImageLayerToTextLayer } from './studioPsdImporter';
import { isCanvasPassthroughOverlay as isAtmosphericOverlayLayer } from './studioHitTest';
import { syncActivePage } from './studioPages';
import type { StudioArt, StudioBrandKit, StudioLayer } from '../types/studio';

export type FlyerFieldGroup =
  | 'title'
  | 'speaker'
  | 'dateTime'
  | 'church'
  | 'address'
  | 'instagram'
  | 'other';

export interface FlyerFieldSlot {
  layerId: string;
  layer: StudioLayer;
  group: FlyerFieldGroup;
  label: string;
  currentText: string;
  isPsdRasterText: boolean;
  isPlaceholderText: boolean;
}

export interface FlyerSpeakerSlot {
  layerId: string;
  layer: StudioLayer;
  label: string;
  score: number;
  hasCustomPhoto: boolean;
}

export interface FlyerQuickAnalysis {
  fields: FlyerFieldSlot[];
  speakers: FlyerSpeakerSlot[];
  hasChurchSlots: boolean;
  hasChurchPlaceholders: boolean;
}

const GROUP_ORDER: Record<FlyerFieldGroup, number> = {
  title: 0,
  speaker: 1,
  dateTime: 2,
  church: 3,
  address: 4,
  instagram: 5,
  other: 6,
};

export const FLYER_GROUP_LABELS: Record<FlyerFieldGroup, string> = {
  title: 'Evento e Título',
  speaker: 'Preletor / Convidado',
  dateTime: 'Data e Horário',
  church: 'Igreja / Ministério',
  address: 'Endereço / Local',
  instagram: 'Redes / Contato',
  other: 'Outros Textos',
};

function normText(s: string | undefined): string {
  return (s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const CHURCH_PLACEHOLDER_RE =
  /(nome\s+da\s+igreja|enderec[o]?\s+da\s+igreja|escreva\s+o\s+enderec|seu\s+enderec|rua\s+cibele|rua\s+exemplo|@suaigreja|@igreja|nome\s+do\s+pastor|nome\s+da\s+pastora|seu\s+ministerio|coloque\s+aqui)/i;

const ADDRESS_RE =
  /\b(rua|av\.?|avenida|estrada|rodovia|travessa|alameda|praca|enderec[o]?|bairro|cep|n[º°o]\s*\d|sede|templo|auditorio|local|campo\s+grande|centro)\b/i;

const CHURCH_RE =
  /\b(igreja|ministerio|assembleia|batista|presbiteriana|quadrangular|metodista|comunidade|templo|ad\s+|obpc|sara\s+nossa|videira|lagoinha|bola\s+de\s+neve)\b/i;

const SPEAKER_RE =
  /\b(pr\.?|pra\.?|pastor|pastora|bispo|bispa|apostolo|apostola|ev\.?|evangelista|preletor|preletora|ministrante|convidad[oa]|cantor|cantora|banda|participacao|miss\.?|missionari[oa])\b/i;

const DATE_TIME_RE =
  /\b(\d{1,2}\s*h(\d{2})?|\d{1,2}:\d{2}|segunda|terca|quarta|quinta|sexta|sabado|domingo|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|\d{1,2}\s*de\s+[a-z]{3,}|\d{1,2}\/\d{1,2}|hoje|amanha|dias?\s+\d{1,2})\b/i;

const INSTAGRAM_RE = /(@[a-z0-9._]{2,}|instagram|youtube|whatsapp|\(\d{2}\)\s*\d{4,5})/i;

const SPEAKER_IMAGE_NAME_RE =
  /(pr[\s._-]|pra[\s._-]|pastor|pastora|preletor|convidad|retrato|speaker|modelo|cantor|cantora|bispo|apostol|foto\s*preletor|pessoa|homem|mulher)/i;

const DECORATIVE_IMAGE_NAME_RE =
  /(luz|light|flare|glow|sombra|shadow|fumaca|smoke|particula|spark|brasa|estrela|flor|rosa|arvore|fita|tag|selo|logo|icone|icon|ponto|pin|retangulo|shape|forma|borda|frame|moldura|textura|granulado|cimento|paper|papel|overlay|vignette|vinheta|fundo|background|bg|objeto\s+inteligente)/i;

export function getLayerEditableText(layer: StudioLayer): string {
  if (layer.kind === 'image' && layer.psdTextData) {
    return layer.psdTextData.text ?? '';
  }
  return layer.text ?? '';
}

function classifyTextLayer(layer: StudioLayer, maxFontSize: number): {
  group: FlyerFieldGroup;
  label: string;
} {
  const rawText = getLayerEditableText(layer);
  const text = normText(rawText);
  const name = normText(layer.name);
  const combined = `${name} ${text}`;

  if (layer.guidedRole === 'location') {
    return { group: 'address', label: 'Endereço / Local' };
  }
  if (layer.guidedRole === 'dateTime') {
    return { group: 'dateTime', label: 'Data e Horário' };
  }
  if (layer.guidedRole === 'instagram') {
    return { group: 'instagram', label: 'Instagram' };
  }
  if (layer.guidedRole === 'headline' || layer.guidedRole === 'title') {
    return { group: 'title', label: layer.name || 'Título Principal' };
  }
  if (layer.guidedRole === 'verse') {
    return { group: 'other', label: 'Versículo' };
  }

  if (INSTAGRAM_RE.test(text) || name.includes('insta') || name.includes('whatsapp')) {
    return { group: 'instagram', label: 'Instagram / Contato' };
  }

  if (ADDRESS_RE.test(combined)) {
    return { group: 'address', label: 'Endereço da Igreja' };
  }

  if (CHURCH_RE.test(combined)) {
    return { group: 'church', label: 'Nome da Igreja' };
  }

  if (SPEAKER_RE.test(combined)) {
    const isCaption = text === 'preletor' || text === 'preletora' || text === 'convidado';
    return {
      group: 'speaker',
      label: isCaption ? 'Rótulo de Preletor' : 'Nome do Preletor',
    };
  }

  if (DATE_TIME_RE.test(combined)) {
    return { group: 'dateTime', label: 'Data / Horário' };
  }

  const fontSize =
    layer.kind === 'image' && layer.psdTextData
      ? layer.psdTextData.style.fontSizeCqw ?? 4
      : layer.style.fontSizeCqw ?? 4;

  const isLargeHeadline =
    (maxFontSize > 0 && fontSize >= maxFontSize * 0.62) ||
    layer.guidedRole === 'subtitle' ||
    layer.guidedRole === 'badge' ||
    (layer.y <= 48 && rawText.length <= 36 && fontSize >= 5.5);

  if (isLargeHeadline) {
    return { group: 'title', label: layer.name || 'Título / Tema' };
  }

  return { group: 'other', label: layer.name || 'Texto' };
}

/**
 * Detects portrait / speaker photo layers in any StudioArt (including PSD templates),
 * ranked by confidence so the primary speaker comes first while still exposing
 * secondary portrait slots (e.g. multi-speaker Vigília / Conferência flyers).
 */
export function detectSpeakerSlots(art: StudioArt): FlyerSpeakerSlot[] {
  const candidates: FlyerSpeakerSlot[] = [];

  for (const ly of art.layers) {
    if (ly.kind !== 'image') continue;
    if (ly.psdTextData) continue; // PSD raster text, not a photo
    if (isAtmosphericOverlayLayer(ly)) continue;

    const area = (ly.width * ly.height) / 100;
    if (area < 2.2) continue; // Tiny icons / pins

    const name = normText(ly.name);
    const isFullBg = ly.width >= 96 && ly.height >= 96 && ly.zIndex <= 1;
    if (isFullBg) continue;

    let score = 0;
    const isNamedSpeaker = SPEAKER_IMAGE_NAME_RE.test(name);
    const isNamedDecor = DECORATIVE_IMAGE_NAME_RE.test(name);

    if (isNamedSpeaker) score += 60;
    if (isNamedDecor && !isNamedSpeaker) score -= 45;

    // Portrait or mid-size hero framing
    const aspect = ly.width / Math.max(1, ly.height);
    if (aspect >= 0.45 && aspect <= 1.35) score += 16;
    if (area >= 12 && area <= 82) score += 18;
    if (ly.imageAutoCutout || ly.imageMask === 'fade-bottom') score += 22;
    if (!ly.mediaId) score += 35; // Empty speaker silhouette slot
    if (ly.y >= 4 && ly.y <= 55) score += 8;

    if (score >= 12 || isNamedSpeaker) {
      candidates.push({
        layerId: ly.id,
        layer: ly,
        label: ly.name || 'Foto do Preletor',
        score,
        hasCustomPhoto: Boolean(ly.mediaId),
      });
    }
  }

  // Fallback: if no portrait scored strongly, list up to 4 largest non-decorative images
  if (candidates.length === 0) {
    const fallbackImgs = art.layers
      .filter((ly) => {
        if (ly.kind !== 'image' || ly.psdTextData || isAtmosphericOverlayLayer(ly)) return false;
        const area = (ly.width * ly.height) / 100;
        if (area < 4) return false;
        if (ly.width >= 97 && ly.height >= 97 && ly.zIndex <= 1) return false;
        return true;
      })
      .sort((a, b) => b.width * b.height - a.width * a.height)
      .slice(0, 4);

    for (const ly of fallbackImgs) {
      candidates.push({
        layerId: ly.id,
        layer: ly,
        label: ly.name || 'Imagem',
        score: 10,
        hasCustomPhoto: Boolean(ly.mediaId),
      });
    }
  }

  return candidates.sort((a, b) => b.score - a.score || a.layer.x - b.layer.x);
}

/**
 * Analyzes any StudioArt (built-in or imported PSD) and extracts clean grouped
 * quick-edit text fields and speaker photo slots.
 */
export function analyzeFlyerQuickFields(art: StudioArt): FlyerQuickAnalysis {
  const editableLayers = art.layers.filter((ly) => {
    if (ly.kind === 'text' || ly.kind === 'badge' || ly.kind === 'ticker') {
      return true;
    }
    if (ly.kind === 'image' && ly.psdTextData && ly.psdTextData.text.trim().length > 0) {
      return true;
    }
    return false;
  });

  let maxFontSize = 0;
  for (const ly of editableLayers) {
    const fs =
      ly.kind === 'image' && ly.psdTextData
        ? ly.psdTextData.style.fontSizeCqw ?? 0
        : ly.style.fontSizeCqw ?? 0;
    if (fs > maxFontSize) maxFontSize = fs;
  }

  const fields: FlyerFieldSlot[] = editableLayers.map((ly) => {
    const currentText = getLayerEditableText(ly);
    const { group, label } = classifyTextLayer(ly, maxFontSize);
    const isPsdRasterText = ly.kind === 'image' && Boolean(ly.psdTextData);
    const isPlaceholderText = CHURCH_PLACEHOLDER_RE.test(normText(currentText));
    return {
      layerId: ly.id,
      layer: ly,
      group,
      label,
      currentText,
      isPsdRasterText,
      isPlaceholderText,
    };
  });

  fields.sort((a, b) => {
    const gDiff = GROUP_ORDER[a.group] - GROUP_ORDER[b.group];
    if (gDiff !== 0) return gDiff;
    return a.layer.y - b.layer.y || a.layer.x - b.layer.x;
  });

  const speakers = detectSpeakerSlots(art);
  const hasChurchSlots = fields.some(
    (f) => f.group === 'church' || f.group === 'address' || f.group === 'instagram'
  );
  const hasChurchPlaceholders = fields.some((f) => f.isPlaceholderText);

  return {
    fields,
    speakers,
    hasChurchSlots,
    hasChurchPlaceholders,
  };
}

/**
 * Updates a quick-edit text field seamlessly — if the layer is a pixel-faithful
 * PSD text image layer, converts it to a native editable text layer first while
 * preserving its exact visual typography and psdFontName.
 */
export function updateQuickFlyerTextLayer(layer: StudioLayer, nextText: string): StudioLayer {
  if (layer.kind === 'image' && layer.psdTextData) {
    const converted = convertPsdImageLayerToTextLayer(layer);
    return {
      ...converted,
      text: nextText,
    };
  }
  return {
    ...layer,
    text: nextText,
  };
}

/**
 * Applies saved Church Profile data (name, address, Instagram, optional default speaker/time)
 * to all matching detected slots in a single reversible update.
 */
export function applyChurchDataToArt(
  art: StudioArt,
  kit: StudioBrandKit,
  options?: { includeDefaultSpeaker?: boolean; includeDefaultTime?: boolean }
): { art: StudioArt; updatedCount: number } {
  const analysis = analyzeFlyerQuickFields(art);
  const updates = new Map<string, string>();

  const churchName = kit.brandName?.trim();
  const churchAddress = kit.churchAddress?.trim();
  const churchInstagram = kit.churchInstagram?.trim();
  const defaultSpeaker = options?.includeDefaultSpeaker ? kit.defaultSpeaker?.trim() : '';
  const defaultTime = options?.includeDefaultTime ? kit.defaultTime?.trim() : '';

  let filledSpeaker = false;
  let filledTime = false;

  for (const field of analysis.fields) {
    if (field.group === 'church' && churchName) {
      updates.set(field.layerId, churchName);
    } else if (field.group === 'address' && churchAddress) {
      updates.set(field.layerId, churchAddress);
    } else if (field.group === 'instagram' && churchInstagram) {
      const normalizedIg = churchInstagram.startsWith('@')
        ? churchInstagram
        : `@${churchInstagram}`;
      updates.set(field.layerId, normalizedIg);
    } else if (
      field.group === 'speaker' &&
      defaultSpeaker &&
      !filledSpeaker &&
      field.label !== 'Rótulo de Preletor'
    ) {
      updates.set(field.layerId, defaultSpeaker);
      filledSpeaker = true;
    } else if (field.group === 'dateTime' && defaultTime && !filledTime) {
      updates.set(field.layerId, defaultTime);
      filledTime = true;
    }
  }

  if (updates.size === 0) {
    return { art, updatedCount: 0 };
  }

  const nextLayers = art.layers.map((ly) => {
    const nextVal = updates.get(ly.id);
    if (nextVal === undefined) return ly;
    return updateQuickFlyerTextLayer(ly, nextVal);
  });

  return {
    art: syncActivePage({
      ...art,
      layers: nextLayers,
      updatedAt: Date.now(),
    }),
    updatedCount: updates.size,
  };
}

/**
 * Harmonizes a speaker portrait layer with the active flyer's palette and lighting:
 * balanced studio contrast, gentle warmth/saturation control, bottom fade enabled,
 * and subtle backlit rim light matching the art's accent color.
 */
export function harmonizeSpeakerLayerWithArt(
  layer: StudioLayer,
  art: Pick<StudioArt, 'accentColor' | 'background'>
): StudioLayer {
  const accent = art.accentColor && /^#[0-9a-fA-F]{3,6}$/.test(art.accentColor)
    ? art.accentColor
    : art.background.gradientColors?.[2] ?? art.background.gradientColors?.[1] ?? '#fbbf24';

  return {
    ...layer,
    imageMask: 'fade-bottom',
    imageFadeStart: layer.imageFadeStart ?? 46,
    imageFadeSoftness: layer.imageFadeSoftness ?? 44,
    imageRimColor: accent,
    imageRimSize: Math.max(12, layer.imageRimSize ?? 16),
    style: {
      ...layer.style,
      clipMask: undefined,
      filterContrast: 1.09,
      filterBrightness: 1.02,
      filterSaturate: 0.94,
    },
  };
}

export function resetSpeakerLayerEffects(layer: StudioLayer): StudioLayer {
  return {
    ...layer,
    imageAutoCutout: false,
    imageMask: 'none',
    imageFadeStart: undefined,
    imageFadeSoftness: undefined,
    imageRimSize: 0,
    imageScale: 1,
    imagePosX: 50,
    imagePosY: 50,
    imageDuotone: 'none',
    imageDuotoneShadow: undefined,
    imageDuotoneHighlight: undefined,
    imageDuotoneIntensity: 0,
    style: {
      ...layer.style,
      clipMask: undefined,
      filterContrast: 1,
      filterBrightness: 1,
      filterSaturate: 1,
    },
  };
}

/**
 * Returns all visible layers whose bounding box intersects (xPct, yPct),
 * sorted from topmost zIndex to bottommost so users can pick obscured layers
 * without opening the full layer manager.
 */
export function getLayersAtPointPct(
  art: StudioArt,
  xPct: number,
  yPct: number
): StudioLayer[] {
  return art.layers
    .filter((ly) => {
      if (!ly.visible) return false;
      const pad = ly.height < 6 ? 1.8 : 0.6;
      return (
        xPct >= ly.x - pad &&
        xPct <= ly.x + ly.width + pad &&
        yPct >= ly.y - pad &&
        yPct <= ly.y + ly.height + pad
      );
    })
    .sort((a, b) => b.zIndex - a.zIndex);
}
