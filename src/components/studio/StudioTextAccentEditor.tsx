import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import {
  STUDIO_FONT_CATEGORY_LABELS,
  STUDIO_FONTS,
  resolveStudioFontCss,
  type StudioFontCategory,
} from '../../data/studioFonts';
import { useUserFonts } from '../../hooks/useUserFonts';
import { convertPsdImageLayerToTextLayer } from '../../lib/studioPsdImporter';
import {
  getActiveAccentDefaults,
  isIndexInAccentRuns,
  normalizeTextAccentRuns,
  patchAllAccentRuns,
  toggleAccentCharIndex,
  type StudioAccentCaseTransform,
} from '../../lib/studioTextRuns';
import type { StudioFontFamily, StudioLayer } from '../../types/studio';

const FONT_GROUPS: StudioFontCategory[] = ['display', 'sans', 'serif', 'classic', 'script', 'mono'];

const FALLBACK_SWATCHES = ['#FFFFFF', '#F288C2', '#F59E0B', '#38BDF8', '#A855F7', '#18181B'];

interface StudioTextAccentEditorProps {
  layer: StudioLayer;
  documentColors?: string[];
  compact?: boolean;
  onUpdateLayer: (updater: (layer: StudioLayer) => StudioLayer, commit?: boolean) => void;
}

export function StudioTextAccentEditor({
  layer,
  documentColors = [],
  compact = false,
  onUpdateLayer,
}: StudioTextAccentEditorProps) {
  const { userFonts } = useUserFonts();
  const effectiveStyle =
    layer.kind === 'image' && layer.psdTextData
      ? layer.psdTextData.style
      : layer.style;
  const rawText = layer.text ?? layer.psdTextData?.text ?? '';
  const activeRuns = useMemo(
    () => normalizeTextAccentRuns(effectiveStyle.textAccentRuns, rawText.length),
    [effectiveStyle.textAccentRuns, rawText.length]
  );

  const [expanded, setExpanded] = useState(activeRuns.length > 0);
  const initialDefaults = useMemo(
    () => getActiveAccentDefaults(activeRuns, effectiveStyle),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layer.id]
  );
  const [draftFont, setDraftFont] = useState<StudioFontFamily>(initialDefaults.fontFamily);
  const [draftColor, setDraftColor] = useState<string | undefined>(initialDefaults.color);
  const [draftCase, setDraftCase] = useState<StudioAccentCaseTransform | undefined>(
    initialDefaults.caseTransform
  );

  useEffect(() => {
    const next = getActiveAccentDefaults(activeRuns, effectiveStyle);
    if (activeRuns.length > 0) {
      setExpanded(true);
      setDraftFont(next.fontFamily);
      setDraftColor(next.color);
      setDraftCase(next.caseTransform);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer.id, activeRuns.length > 0]);

  const swatches = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const c of [...documentColors, ...FALLBACK_SWATCHES]) {
      const norm = c.trim().toUpperCase();
      if (!/^#[0-9A-F]{6}$/.test(norm) || seen.has(norm)) continue;
      seen.add(norm);
      out.push(norm);
      if (out.length >= 6) break;
    }
    return out;
  }, [documentColors]);

  if (!rawText) return null;

  const ensureTextAndPatch = (
    patchRuns: (currentLayer: StudioLayer) => StudioLayer['style']['textAccentRuns'],
    commit = true
  ) => {
    onUpdateLayer((prev) => {
      const base =
        prev.kind === 'image' && prev.psdTextData
          ? convertPsdImageLayerToTextLayer(prev)
          : prev;
      const nextRuns = patchRuns(base);
      return {
        ...base,
        style: {
          ...base.style,
          textAccentRuns: nextRuns && nextRuns.length > 0 ? nextRuns : undefined,
        },
      };
    }, commit);
  };

  const handleToggleChar = (charIndex: number) => {
    ensureTextAndPatch((base) => {
      const txt = base.text ?? '';
      return toggleAccentCharIndex(base.style.textAccentRuns, txt.length, charIndex, {
        fontFamily: draftFont,
        color: draftColor,
        caseTransform: draftCase,
      });
    }, true);
  };

  const handleFontChange = (nextFont: StudioFontFamily) => {
    setDraftFont(nextFont);
    if (activeRuns.length > 0) {
      ensureTextAndPatch((base) =>
        patchAllAccentRuns(base.style.textAccentRuns, (base.text ?? '').length, {
          fontFamily: nextFont,
        })
      );
    }
  };

  const handleColorChange = (nextColor: string | null) => {
    setDraftColor(nextColor ?? undefined);
    if (activeRuns.length > 0) {
      ensureTextAndPatch((base) =>
        patchAllAccentRuns(base.style.textAccentRuns, (base.text ?? '').length, {
          color: nextColor,
        })
      );
    }
  };

  const handleCaseChange = (nextCase: StudioAccentCaseTransform | undefined) => {
    setDraftCase(nextCase);
    if (activeRuns.length > 0) {
      ensureTextAndPatch((base) =>
        patchAllAccentRuns(base.style.textAccentRuns, (base.text ?? '').length, {
          caseTransform: nextCase ?? null,
        })
      );
    }
  };

  const handleClearAll = () => {
    ensureTextAndPatch(() => undefined, true);
  };

  const baseColor =
    effectiveStyle.color && effectiveStyle.color !== 'transparent'
      ? effectiveStyle.color
      : '#FFFFFF';
  const baseFontCss = resolveStudioFontCss(effectiveStyle.fontFamily ?? 'sans');
  const accentFontCss = resolveStudioFontCss(draftFont);
  const selectedCount = activeRuns.reduce((sum, r) => sum + (r.end - r.start), 0);
  const usesDirtyline =
    draftFont === 'dirtyline' || effectiveStyle.fontFamily === 'dirtyline';

  return (
    <div className="rounded-xl border border-studio-border bg-studio-surface/70">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 px-3 text-left transition-colors hover:bg-studio-elevated/60 ${
          compact ? 'min-h-[36px] py-1.5' : 'min-h-[44px] py-2'
        }`}
      >
        <span className="min-w-0 truncate text-xs font-semibold text-studio-text">
          Letras de destaque (2ª fonte)
          {selectedCount > 0 ? (
            <span className="ml-1.5 font-normal text-studio-muted tabular-nums">
              · {selectedCount} {selectedCount === 1 ? 'letra' : 'letras'}
            </span>
          ) : null}
        </span>
        {expanded ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-studio-muted" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-studio-muted" />
        )}
      </button>

      {expanded && (
        <div className="space-y-3 border-t border-studio-border px-3 py-3">
          <p className="text-[11px] leading-snug text-studio-muted">
            Toque nas letras que vão usar a segunda fonte ou outra cor.
            {usesDirtyline
              ? ' Na fonte Dirtyline, MAIÚSC. ativa a letra estilizada e minúsc. deixa a letra reta.'
              : ''}
          </p>

          {/* Character selector tiles */}
          <div className="flex flex-wrap gap-1.5">
            {Array.from(rawText).map((ch, idx) => {
              if (ch === '\n') {
                return <span key={`br-${idx}`} className="h-0 basis-full" aria-hidden="true" />;
              }
              const isSelected = isIndexInAccentRuns(activeRuns, idx);
              const isSpace = ch === ' ';
              const displayChar = isSpace
                ? '␣'
                : isSelected
                  ? draftCase === 'upper'
                    ? ch.toUpperCase()
                    : draftCase === 'lower'
                      ? ch.toLowerCase()
                      : effectiveStyle.uppercase
                        ? ch.toUpperCase()
                        : ch
                  : effectiveStyle.uppercase
                    ? ch.toUpperCase()
                    : ch;

              return (
                <button
                  key={`${idx}-${ch}`}
                  type="button"
                  onClick={() => handleToggleChar(idx)}
                  aria-pressed={isSelected}
                  aria-label={isSpace ? `Espaço na posição ${idx + 1}` : `Letra ${ch}`}
                  className={`flex items-center justify-center rounded-lg border text-sm transition-colors ${
                    compact ? 'min-h-[34px] min-w-[32px] px-1.5' : 'min-h-[44px] min-w-[44px] px-2'
                  } ${
                    isSelected
                      ? 'border-blue-500 bg-blue-600/18 text-studio-text ring-1 ring-blue-500/40'
                      : 'border-studio-border bg-studio-bg/60 text-studio-muted hover:text-studio-text'
                  }`}
                  style={{
                    fontFamily: isSelected ? accentFontCss : baseFontCss,
                    color: isSelected && draftColor ? draftColor : undefined,
                  }}
                >
                  <span className={isSpace ? 'font-sans text-[11px] opacity-55' : 'text-base leading-none'}>
                    {displayChar}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Secondary font picker */}
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-studio-muted">
              2ª fonte
            </label>
            <select
              value={draftFont}
              onChange={(e) => handleFontChange(e.target.value as StudioFontFamily)}
              className={`w-full rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-text outline-none focus:border-blue-500 ${
                compact ? 'h-8' : 'h-10'
              }`}
            >
              {userFonts.length > 0 && (
                <optgroup label="Minhas fontes (offline)">
                  {userFonts.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </optgroup>
              )}
              {FONT_GROUPS.map((cat) => (
                <optgroup key={cat} label={STUDIO_FONT_CATEGORY_LABELS[cat]}>
                  {STUDIO_FONTS.filter((f) => f.category === cat).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          {/* Independent highlight color */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-studio-muted">
                Cor do destaque
              </span>
              {draftColor ? (
                <button
                  type="button"
                  onClick={() => handleColorChange(null)}
                  className="text-[11px] font-medium text-blue-500 hover:underline whitespace-nowrap"
                >
                  Igual à principal
                </button>
              ) : (
                <span className="text-[11px] text-studio-muted">Igual à principal</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {swatches.map((hex) => {
                const active = draftColor?.toUpperCase() === hex;
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => handleColorChange(hex)}
                    aria-label={`Usar cor ${hex}`}
                    className={`rounded-lg border transition-transform active:scale-95 ${
                      compact ? 'h-7 w-7' : 'h-9 w-9'
                    } ${active ? 'border-blue-500 ring-2 ring-blue-500/40' : 'border-studio-border'}`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
              <label
                className={`flex cursor-pointer items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-[11px] font-medium text-studio-muted hover:text-studio-text ${
                  compact ? 'h-7 px-2' : 'h-9 px-2.5'
                }`}
              >
                <span>Outra</span>
                <input
                  type="color"
                  value={draftColor ?? baseColor}
                  onChange={(e) => handleColorChange(e.target.value)}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {/* Case override & clear row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1 rounded-lg border border-studio-border bg-studio-bg p-0.5">
              {(
                [
                  { id: undefined, label: 'Normal' },
                  { id: 'upper', label: 'MAIÚSC.' },
                  { id: 'lower', label: 'minúsc.' },
                ] as Array<{ id: StudioAccentCaseTransform | undefined; label: string }>
              ).map((opt) => {
                const active = draftCase === opt.id;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => handleCaseChange(opt.id)}
                    aria-pressed={active}
                    className={`rounded-md px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                      compact ? 'h-7' : 'h-9'
                    } ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {selectedCount > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className={`inline-flex items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs font-medium text-studio-muted whitespace-nowrap transition-colors hover:text-studio-text ${
                  compact ? 'h-8' : 'h-10'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Limpar
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
