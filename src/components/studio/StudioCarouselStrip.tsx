import { ChevronLeft, ChevronRight, Copy, Plus, Trash2 } from 'lucide-react';
import { getStudioFormatMeta } from '../../lib/studioFormats';
import { buildArtForPage, getActivePageId, getArtPages } from '../../lib/studioPages';
import type { StudioArt } from '../../types/studio';
import type { InstagramConfig, PixOfferConfig } from '../../types/worship';
import { StudioArtCanvas } from './StudioArtCanvas';

interface StudioCarouselStripProps {
  art: StudioArt;
  pixConfig: PixOfferConfig;
  instagramConfig: InstagramConfig;
  churchLogoId: string | null;
  churchName?: string;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onDuplicatePage: (pageId: string) => void;
  onMovePage: (pageId: string, dir: 'left' | 'right') => void;
  onDeletePage: (pageId: string) => void;
}

export function StudioCarouselStrip({
  art,
  pixConfig,
  instagramConfig,
  churchLogoId,
  churchName,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onMovePage,
  onDeletePage,
}: StudioCarouselStripProps) {
  const pages = getArtPages(art);
  const activeId = getActivePageId(art);
  const formatMeta = getStudioFormatMeta(art.format);

  // Compact proportional thumbnail height
  const thumbWidthClass =
    art.format === '16:9'
      ? 'w-[78px]'
      : art.format === '1:1'
        ? 'w-[46px]'
        : art.format === '4:5'
          ? 'w-[38px]'
          : 'w-[28px]';

  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-t border-studio-border bg-studio-surface/95 px-3 py-1.5 backdrop-blur-md">
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-0.5">
        <span className="shrink-0 pr-1 text-[10px] font-bold uppercase tracking-wider text-studio-muted tabular-nums">
          Slides ({pages.length})
        </span>

        {pages.map((page, idx) => {
          const isActive = page.id === activeId;
          const pageArt = buildArtForPage(art, page);
          const num = String(idx + 1).padStart(2, '0');
          return (
            <div
              key={page.id}
              className={`group relative flex shrink-0 items-center gap-1 rounded-lg border p-1 transition-colors ${
                isActive
                  ? 'border-blue-500 bg-blue-500/12'
                  : 'border-studio-border bg-studio-bg hover:border-blue-500/40'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectPage(page.id)}
                className="flex flex-col items-center gap-0.5"
                title={`Ir para slide ${num}`}
              >
                <div
                  className={`relative overflow-hidden rounded-[4px] border border-studio-border-subtle bg-black ${thumbWidthClass} ${formatMeta.aspectClass}`}
                >
                  <StudioArtCanvas
                    art={pageArt}
                    pixConfig={pixConfig}
                    instagramConfig={instagramConfig}
                    churchLogoId={churchLogoId}
                    churchName={churchName}
                    isPreview
                    disableAnimations
                  />
                </div>
                <span
                  className={`text-[9px] font-bold leading-none tabular-nums ${
                    isActive ? 'text-blue-600 dark:text-blue-400' : 'text-studio-muted'
                  }`}
                >
                  {num}
                </span>
              </button>

              {isActive && (
                <div className="flex flex-col gap-0.5 pl-0.5">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMovePage(page.id, 'left')}
                      title="Mover slide para a esquerda"
                      className="flex h-4 w-4 items-center justify-center rounded text-studio-muted hover:bg-studio-hover hover:text-studio-text disabled:opacity-30"
                    >
                      <ChevronLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === pages.length - 1}
                      onClick={() => onMovePage(page.id, 'right')}
                      title="Mover slide para a direita"
                      className="flex h-4 w-4 items-center justify-center rounded text-studio-muted hover:bg-studio-hover hover:text-studio-text disabled:opacity-30"
                    >
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onDuplicatePage(page.id)}
                      title="Duplicar slide"
                      className="flex h-4 w-4 items-center justify-center rounded text-studio-muted hover:bg-studio-hover hover:text-studio-text"
                    >
                      <Copy className="h-2.5 w-2.5" />
                    </button>
                    <button
                      type="button"
                      disabled={pages.length <= 1}
                      onClick={() => onDeletePage(page.id)}
                      title="Excluir slide"
                      className="flex h-4 w-4 items-center justify-center rounded text-studio-muted hover:bg-rose-500/15 hover:text-rose-500 disabled:opacity-30"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={onAddPage}
          title="Adicionar nova página ao carrossel"
          className="flex h-[54px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-dashed border-studio-border bg-studio-bg px-2.5 text-[11px] font-semibold text-studio-muted transition-colors hover:border-blue-500/60 hover:text-studio-text"
        >
          <Plus className="h-3.5 w-3.5" />
          Página
        </button>
      </div>
    </div>
  );
}
