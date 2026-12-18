import * as pdfjsLib from 'pdfjs-dist';
import type { SermonDeck, SermonSlide } from '../types/worship';
import { addSermonDeck, saveMediaBlob } from './mediaStorage';

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version || '3.11.174'}/pdf.worker.min.js`;



export interface ImportProgress {
  current: number;
  total: number;
  label: string;
}

const MAX_RENDER_WIDTH = 1920;

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }
        canvas.toBlob((fallback) => {
          if (fallback) resolve(fallback);
          else reject(new Error('Falha ao gerar imagem do slide.'));
        }, 'image/png');
      },
      'image/webp',
      0.9
    );
  });
}

/**
 * Renders every page of a local PDF file client-side into crisp 1080p WebP slides
 * and saves each slide blob into IndexedDB for instant offline playback across windows.
 */
export async function importPdfSermonDeck(
  file: File,
  onProgress?: (progress: ImportProgress) => void
): Promise<SermonDeck> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const totalPages = pdf.numPages;
  if (totalPages === 0) {
    throw new Error('O arquivo PDF não possui páginas.');
  }

  const deckId = `deck-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const deckName = file.name.replace(/\.pdf$/i, '').trim() || 'Slides da Pregação';
  const slides: SermonSlide[] = [];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Contexto gráfico indisponível para renderizar o PDF.');
  }

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    onProgress?.({
      current: pageNum,
      total: totalPages,
      label: `Convertendo página ${pageNum} de ${totalPages}...`,
    });

    const page = await pdf.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const targetScale = Math.min(2.2, MAX_RENDER_WIDTH / Math.max(1, baseViewport.width));
    const viewport = page.getViewport({ scale: Math.max(1, targetScale) });

    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
    }).promise;

    const blob = await canvasToBlob(canvas);
    const mediaId = `sermon-${deckId}-p${pageNum}`;
    await saveMediaBlob(mediaId, blob);

    slides.push({
      id: `${deckId}-slide-${pageNum}`,
      mediaId,
      label: `Slide ${String(pageNum).padStart(2, '0')}`,
    });

    page.cleanup();
  }

  await loadingTask.destroy();

  const deck: SermonDeck = {
    id: deckId,
    name: deckName,
    source: 'pdf',
    fit: 'contain',
    slides,
    createdAt: Date.now(),
  };

  addSermonDeck(deck);
  return deck;
}

/**
 * Imports one or more image files sorted naturally by filename as a Sermon Slide Deck.
 */
export async function importImageSermonDeck(
  files: File[],
  deckNameInput?: string,
  onProgress?: (progress: ImportProgress) => void
): Promise<SermonDeck> {
  const imageFiles = files
    .filter((f) => f.type.startsWith('image/'))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true, sensitivity: 'base' }));

  if (imageFiles.length === 0) {
    throw new Error('Selecione ao menos uma imagem (PNG, JPG ou WebP).');
  }

  const deckId = `deck-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const fallbackName =
    imageFiles.length === 1
      ? imageFiles[0].name.replace(/\.[^.]+$/, '')
      : `Slides da Pregação (${imageFiles.length} imgs)`;
  const deckName = (deckNameInput || '').trim() || fallbackName;
  const slides: SermonSlide[] = [];

  for (let idx = 0; idx < imageFiles.length; idx++) {
    const file = imageFiles[idx];
    onProgress?.({
      current: idx + 1,
      total: imageFiles.length,
      label: `Salvando imagem ${idx + 1} de ${imageFiles.length}...`,
    });

    const mediaId = `sermon-${deckId}-i${idx + 1}`;
    await saveMediaBlob(mediaId, file);
    slides.push({
      id: `${deckId}-slide-${idx + 1}`,
      mediaId,
      label: file.name.replace(/\.[^.]+$/, '') || `Slide ${String(idx + 1).padStart(2, '0')}`,
    });
  }

  const deck: SermonDeck = {
    id: deckId,
    name: deckName,
    source: 'images',
    fit: 'contain',
    slides,
    createdAt: Date.now(),
  };

  addSermonDeck(deck);
  return deck;
}
