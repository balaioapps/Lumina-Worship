import { useState } from 'react';
import { Loader2, Trash2, Upload } from 'lucide-react';
import { useUserFonts } from '../../hooks/useUserFonts';
import { resolveStudioFontCss } from '../../data/studioFonts';
import type { StudioFontFamily } from '../../types/studio';

interface UserFontsManagerProps {
  activeFontId?: StudioFontFamily;
  onSelectFont?: (fontId: StudioFontFamily) => void;
  compact?: boolean;
}

/**
 * Compact offline custom-font manager (.TTF / .OTF / .WOFF2) backed by IndexedDB.
 * Lets users upload, preview, apply, and remove fonts without leaving the Studio.
 */
export function UserFontsManager({
  activeFontId,
  onSelectFont,
  compact = false,
}: UserFontsManagerProps) {
  const { userFonts: fonts, uploadFont, removeFont } = useUserFonts();
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      let lastId: StudioFontFamily | null = null;
      for (const file of Array.from(fileList)) {
        const rec = await uploadFont(file);
        lastId = rec.id;
      }
      if (lastId && onSelectFont) {
        onSelectFont(lastId);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível importar o arquivo de fonte.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-lg border border-studio-border bg-studio-surface/70">
      <div className="flex items-center justify-between gap-2 px-2.5 py-2">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold text-studio-text">
            Minhas fontes (offline)
            {fonts.length > 0 && (
              <span className="ml-1 font-normal tabular-nums text-studio-muted">
                · {fonts.length}
              </span>
            )}
          </p>
        </div>

        <label
          className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-studio-border bg-studio-elevated px-2.5 text-[11px] font-semibold text-studio-text transition-colors hover:border-blue-500/60 ${
            compact ? 'h-7' : 'h-9'
          }`}
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />
          ) : (
            <Upload className="h-3.5 w-3.5 text-blue-500" />
          )}
          <span>{busy ? 'Salvando...' : 'Subir .TTF/.OTF'}</span>
          <input
            type="file"
            accept=".ttf,.otf,.woff2,.woff"
            multiple
            disabled={busy}
            className="sr-only"
            onChange={(e) => {
              void handleFiles(e.target.files);
              e.currentTarget.value = '';
            }}
          />
        </label>
      </div>

      {errorMsg && (
        <div className="border-t border-studio-border bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-400">
          {errorMsg}
        </div>
      )}

      {fonts.length > 0 && (
        <div className="divide-y divide-studio-border border-t border-studio-border">
          {fonts.map((font) => {
            const active = activeFontId === font.id;
            return (
              <div
                key={font.id}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 transition-colors ${
                  active ? 'bg-blue-600/10' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectFont?.(font.id)}
                  className={`min-w-0 flex-1 text-left ${compact ? 'py-0.5' : 'py-1.5'}`}
                >
                  <div
                    className="truncate text-sm leading-tight text-studio-text"
                    style={{ fontFamily: resolveStudioFontCss(font.id) }}
                  >
                    {font.label}
                  </div>
                  <div className="truncate text-[10px] text-studio-muted">
                    {font.format.toUpperCase()} · salva offline
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void removeFont(font.id)}
                  aria-label={`Remover fonte ${font.label}`}
                  className={`flex shrink-0 items-center justify-center rounded-md text-studio-muted transition-colors hover:bg-red-500/12 hover:text-red-400 ${
                    compact ? 'h-7 w-7' : 'h-9 w-9'
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
