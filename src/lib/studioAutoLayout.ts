import { getStudioFormatMeta } from './studioFormats';
import { magicResizeArt } from './studioMagicResize';
import { syncActivePage } from './studioPages';
import type { StudioArt, StudioFormat, StudioLayer } from '../types/studio';

/**
 * Automatically reflows and repositions all layers when changing between
 * formats (4:5, 9:16, 1:1, 16:9).
 * Preserves visual hierarchy, adjusts font sizes for portrait vs landscape (telão),
 * and prevents text or elements from clipping safe margins.
 */
export function autoReflowArt(art: StudioArt, targetFormat: StudioFormat): StudioArt {
  if (art.format === targetFormat) return art;

  // Use base in-place resize
  const resized = magicResizeArt(art, targetFormat, { inPlace: true });
  const srcMeta = getStudioFormatMeta(art.format);
  const dstMeta = getStudioFormatMeta(targetFormat);

  // If going to widescreen (16:9 Telão) from portrait (9:16 or 4:5):
  const isTargetWide = dstMeta.ratio > 1.2;
  const isSourceTall = srcMeta.ratio < 1.0;

  const adjustLayerList = (layers: StudioLayer[]): StudioLayer[] =>
    layers.map((layer) => {
      let nextStyle = layer.style;

      // If going from tall to wide, adjust overly large vertical spans and typography
      if (isTargetWide && isSourceTall) {
        const isHeader =
          layer.name.toLowerCase().includes('título') ||
          layer.name.toLowerCase().includes('manchete') ||
          (layer.kind === 'text' && (layer.style?.fontSizeCqw ?? 0) > 8);

        if (isHeader && layer.style?.fontSizeCqw) {
          // In 16:9, cqw is relative to width (1920), which is much wider than in 9:16 (1080).
          // Scale font slightly so headlines remain punchy without taking 3 lines.
          const scaledFontSize = Math.max(3.5, Math.min(10, layer.style.fontSizeCqw * 0.75));
          nextStyle = {
            ...layer.style,
            fontSizeCqw: Number(scaledFontSize.toFixed(1)),
          };
        }
      }

      // Keep layer within safe boundary (0..100)
      const clampedW = Math.min(100, Math.max(4, layer.width));
      const clampedH = Math.min(100, Math.max(3, layer.height));
      const clampedX = Math.max(0, Math.min(100 - clampedW, layer.x));
      const clampedY = Math.max(0, Math.min(100 - clampedH, layer.y));

      return {
        ...layer,
        x: Number(clampedX.toFixed(1)),
        y: Number(clampedY.toFixed(1)),
        width: Number(clampedW.toFixed(1)),
        height: Number(clampedH.toFixed(1)),
        style: nextStyle,
      };
    });

  const adjustedLayers = adjustLayerList(resized.layers);
  const adjustedPages = resized.pages?.map((pg) =>
    pg.id === resized.activePageId
      ? { ...pg, layers: adjustedLayers }
      : { ...pg, layers: adjustLayerList(pg.layers) }
  );

  return syncActivePage({
    ...resized,
    layers: adjustedLayers,
    pages: adjustedPages,
  });
}
