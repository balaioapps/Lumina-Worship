import { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  Italic,
  Minus,
  Plus,
  Strikethrough,
  Underline,
} from 'lucide-react';
import {
  STUDIO_FONTS,
  STUDIO_FONT_CATEGORY_LABELS,
  type StudioFontCategory,
} from '../../data/studioFonts';
import { IMAGE_MASK_OPTIONS } from '../../lib/studioFormats';
import type {
  StudioArt,
  StudioFontFamily,
  StudioImageMask,
  StudioLayer,
  StudioLayerStyle,
} from '../../types/studio';
import { CanvaColorGrid, CanvaColorPopover } from './CanvaColorPopover';

interface StudioFormatToolbarProps {
  art: StudioArt;
  layer: StudioLayer;
  onUpdateLayer: (id: string, updater: (prev: StudioLayer) => StudioLayer) => void;
}

const FONT_GROUPS: StudioFontCategory[] = ['display', 'sans', 'serif', 'classic', 'script', 'mono'];

export function StudioFormatToolbar({
  art,
  layer,
  onUpdateLayer,
}: StudioFormatToolbarProps) {
  const [highlightOpen, setHighlightOpen] = useState(false);
  const [spacingOpen, setSpacingOpen] = useState(false);
  const [opacityOpen, setOpacityOpen] = useState(false);
  const [gradOpen, setGradOpen] = useState(false);

  const highlightRef = useRef<HTMLDivElement>(null);
  const spacingRef = useRef<HTMLDivElement>(null);
  const opacityRef = useRef<HTMLDivElement>(null);
  const gradRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (highlightRef.current && !highlightRef.current.contains(e.target as Node)) {
        setHighlightOpen(false);
      }
      if (spacingRef.current && !spacingRef.current.contains(e.target as Node)) {
        setSpacingOpen(false);
      }
      if (opacityRef.current && !opacityRef.current.contains(e.target as Node)) {
        setOpacityOpen(false);
      }
      if (gradRef.current && !gradRef.current.contains(e.target as Node)) {
        setGradOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHighlightOpen(false);
        setSpacingOpen(false);
        setOpacityOpen(false);
        setGradOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const st = layer.style;
  const patchStyle = (patch: Partial<StudioLayerStyle>) => {
    onUpdateLayer(layer.id, (prev) => ({
      ...prev,
      style: { ...prev.style, ...patch },
    }));
  };

  // Collect document colors so user can harmonize text/shapes/vectors effortlessly
  const documentColors: string[] = [
    art.accentColor,
    ...art.background.gradientColors.filter((c): c is string => Boolean(c)),
    ...(art.background.meshColors ?? []),
    ...art.layers
      .flatMap((l) => [l.style.color, l.style.bgColor, l.style.borderColor, l.style.textHighlightColor])
      .filter((c): c is string => Boolean(c)),
  ];

  const isTextLike =
    layer.kind === 'text' ||
    layer.kind === 'badge' ||
    layer.kind === 'ticker' ||
    layer.kind === 'countdown';

  const isGraphic = layer.kind === 'graphic';
  const isShape = layer.kind === 'shape';
  const isImage = layer.kind === 'image';

  const isBold = (st.fontWeight ?? 700) >= 600;
  const hasHighlight = Boolean(st.textHighlightOpacity && st.textHighlightOpacity > 0 && st.textHighlightColor);
  const currentFontSize = Number((st.fontSizeCqw ?? 5).toFixed(1));
  const currentAlign = st.textAlign ?? 'center';

  const cycleAlign = () => {
    const next = currentAlign === 'left' ? 'center' : currentAlign === 'center' ? 'right' : 'left';
    patchStyle({ textAlign: next });
  };

  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-studio-border bg-studio-surface/95 px-2.5 py-1.5 backdrop-blur-sm">
      {/* ── TEXT / BADGE / TICKER / COUNTDOWN ───────────────────────────── */}
      {isTextLike && (
        <>
          <select
            value={st.fontFamily ?? 'sans'}
            onChange={(e) => patchStyle({ fontFamily: e.target.value as StudioFontFamily })}
            title="Fonte"
            className="h-7 max-w-[138px] rounded border border-studio-border bg-studio-bg px-1.5 text-[11px] font-medium text-studio-text outline-none focus:border-blue-500"
          >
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

          {/* Font size stepper */}
          <div className="flex h-7 items-center overflow-hidden rounded border border-studio-border bg-studio-bg">
            <button
              type="button"
              onClick={() => patchStyle({ fontSizeCqw: Math.max(1.2, Number((currentFontSize - 0.5).toFixed(1))) })}
              title="Diminuir fonte"
              className="flex h-full w-6 items-center justify-center text-studio-muted hover:bg-studio-surface hover:text-studio-text"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="min-w-[34px] text-center text-[11px] font-medium text-studio-text tabular-nums">
              {currentFontSize}
            </span>
            <button
              type="button"
              onClick={() => patchStyle({ fontSizeCqw: Math.min(28, Number((currentFontSize + 0.5).toFixed(1))) })}
              title="Aumentar fonte"
              className="flex h-full w-6 items-center justify-center text-studio-muted hover:bg-studio-surface hover:text-studio-text"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          <div className="mx-0.5 h-4 w-px bg-studio-border" />

          {/* Text Color */}
          <CanvaColorPopover
            value={st.color ?? '#ffffff'}
            onChange={(hex) => patchStyle({ color: hex, textGradient: null })}
            documentColors={documentColors}
            label="Cor do texto"
            indicator="text-a"
          />

          {/* Bold */}
          <button
            type="button"
            onClick={() => patchStyle({ fontWeight: isBold ? 400 : 800 })}
            title="Negrito (Bold)"
            className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${
              isBold
                ? 'border-blue-500/70 bg-blue-600/15 text-blue-500'
                : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
            }`}
          >
            <Bold className="h-3.5 w-3.5" />
          </button>

          {/* Italic */}
          <button
            type="button"
            onClick={() => patchStyle({ italic: !st.italic })}
            title="Itálico"
            className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${
              st.italic
                ? 'border-blue-500/70 bg-blue-600/15 text-blue-500'
                : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
            }`}
          >
            <Italic className="h-3.5 w-3.5" />
          </button>

          {/* Underline */}
          <button
            type="button"
            onClick={() => patchStyle({ underline: !st.underline })}
            title="Sublinhado"
            className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${
              st.underline
                ? 'border-blue-500/70 bg-blue-600/15 text-blue-500'
                : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
            }`}
          >
            <Underline className="h-3.5 w-3.5" />
          </button>

          {/* Strikethrough */}
          <button
            type="button"
            onClick={() => patchStyle({ strikethrough: !st.strikethrough })}
            title="Tachado / Riscado"
            className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${
              st.strikethrough
                ? 'border-blue-500/70 bg-blue-600/15 text-blue-500'
                : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
            }`}
          >
            <Strikethrough className="h-3.5 w-3.5" />
          </button>

          {/* Uppercase */}
          <button
            type="button"
            onClick={() => patchStyle({ uppercase: !st.uppercase })}
            title="Maiúsculas (AA / Aa)"
            className={`flex h-7 items-center justify-center rounded border px-1.5 text-[10px] font-bold transition-colors ${
              st.uppercase
                ? 'border-blue-500/70 bg-blue-600/15 text-blue-500'
                : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
            }`}
          >
            aA
          </button>

          {/* Highlight / Grifo / Marca-texto */}
          <div ref={highlightRef} className="relative">
            <button
              type="button"
              onClick={() => setHighlightOpen((v) => !v)}
              title="Grifar / Marca-texto"
              className={`flex h-7 items-center gap-0.5 rounded border px-1.5 transition-colors ${
                hasHighlight || highlightOpen
                  ? 'border-blue-500/70 bg-blue-600/15 text-studio-text'
                  : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
              }`}
            >
              <span className="flex flex-col items-center leading-none">
                <Highlighter className="h-3.5 w-3.5" />
                <span
                  className="mt-[1px] h-[2.5px] w-3.5 rounded-full"
                  style={{ backgroundColor: hasHighlight ? st.textHighlightColor : '#facc15' }}
                />
              </span>
            </button>

            {highlightOpen && (
              <div className="absolute left-0 top-full z-50 mt-1.5 w-[224px] space-y-2.5 rounded-lg border border-studio-border bg-studio-surface p-2.5 shadow-2xl">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
                    Grifo / Marca-texto
                  </span>
                  {hasHighlight && (
                    <button
                      type="button"
                      onClick={() => patchStyle({ textHighlightOpacity: 0 })}
                      className="text-[10px] font-medium text-rose-500 hover:underline"
                    >
                      Remover
                    </button>
                  )}
                </div>

                <CanvaColorGrid
                  value={st.textHighlightColor ?? '#facc15'}
                  onChange={(hex) =>
                    patchStyle({
                      textHighlightColor: hex,
                      textHighlightOpacity: Math.max(0.85, st.textHighlightOpacity ?? 0.9),
                    })
                  }
                  documentColors={documentColors}
                />

                <div className="space-y-1.5 border-t border-studio-border-subtle pt-2">
                  <div>
                    <div className="mb-0.5 flex justify-between text-[10px] text-studio-muted">
                      <span>Opacidade do grifo</span>
                      <span className="tabular-nums">{Math.round((st.textHighlightOpacity ?? 0) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={st.textHighlightOpacity ?? 0}
                      onChange={(e) =>
                        patchStyle({
                          textHighlightOpacity: Number(e.target.value),
                          textHighlightColor: st.textHighlightColor ?? '#facc15',
                        })
                      }
                      className="w-full accent-blue-500"
                    />
                  </div>

                  <div>
                    <div className="mb-1 text-[10px] text-studio-muted">Formato</div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { label: 'Reto', rad: 0, pad: 0.28 },
                          { label: 'Suave', rad: 0.16, pad: 0.34 },
                          { label: 'Pílula', rad: 0.85, pad: 0.5 },
                        ] as const
                      ).map((opt) => {
                        const active = Math.abs((st.textHighlightRadius ?? 0.16) - opt.rad) < 0.08;
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() =>
                              patchStyle({
                                textHighlightRadius: opt.rad,
                                textHighlightPad: opt.pad,
                                textHighlightOpacity: Math.max(0.85, st.textHighlightOpacity ?? 0.9),
                                textHighlightColor: st.textHighlightColor ?? '#facc15',
                              })
                            }
                            className={`rounded border py-0.5 text-[10px] font-medium ${
                              active
                                ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                                : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mx-0.5 h-4 w-px bg-studio-border" />

          {/* Alignment */}
          <button
            type="button"
            onClick={cycleAlign}
            title={`Alinhamento (${currentAlign}) — clique para alternar`}
            className="flex h-7 w-7 items-center justify-center rounded border border-studio-border bg-studio-bg text-studio-muted hover:border-blue-500/70 hover:text-studio-text"
          >
            {currentAlign === 'left' ? (
              <AlignLeft className="h-3.5 w-3.5" />
            ) : currentAlign === 'right' ? (
              <AlignRight className="h-3.5 w-3.5" />
            ) : (
              <AlignCenter className="h-3.5 w-3.5" />
            )}
          </button>

          {/* Spacing popover */}
          <div ref={spacingRef} className="relative">
            <button
              type="button"
              onClick={() => setSpacingOpen((v) => !v)}
              title="Espaçamento entre letras e linhas"
              className={`flex h-7 items-center rounded border px-1.5 text-[10px] font-medium transition-colors ${
                spacingOpen
                  ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                  : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
              }`}
            >
              Espaç.
            </button>
            {spacingOpen && (
              <div className="absolute left-0 top-full z-50 mt-1.5 w-[200px] space-y-2.5 rounded-lg border border-studio-border bg-studio-surface p-2.5 shadow-2xl">
                <div>
                  <div className="mb-0.5 flex justify-between text-[10px] text-studio-muted">
                    <span>Entrelinha</span>
                    <span className="tabular-nums">{(st.lineHeight ?? 1.18).toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.85}
                    max={2.2}
                    step={0.05}
                    value={st.lineHeight ?? 1.18}
                    onChange={(e) => patchStyle({ lineHeight: Number(e.target.value) })}
                    className="w-full accent-blue-500"
                  />
                </div>
                <div>
                  <div className="mb-0.5 flex justify-between text-[10px] text-studio-muted">
                    <span>Letras</span>
                    <span className="tabular-nums">{(st.letterSpacingEm ?? 0).toFixed(2)}em</span>
                  </div>
                  <input
                    type="range"
                    min={-0.06}
                    max={0.4}
                    step={0.01}
                    value={st.letterSpacingEm ?? 0}
                    onChange={(e) => patchStyle({ letterSpacingEm: Number(e.target.value) })}
                    className="w-full accent-blue-500"
                  />
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* ── VECTOR GRAPHIC ──────────────────────────────────────────────── */}
      {isGraphic && (
        <>
          <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
            Vetor
          </span>

          <CanvaColorPopover
            value={st.color ?? '#fbbf24'}
            onChange={(hex) =>
              patchStyle({
                color: hex,
                graphicGradient: st.graphicGradient ? [hex, st.graphicGradient[1]] : undefined,
              })
            }
            documentColors={documentColors}
            label="Cor principal do vetor"
          />

          <div className="flex h-7 items-center gap-0.5 rounded border border-studio-border bg-studio-bg p-0.5">
            {(
              [
                { id: 'solid', label: 'Sólido' },
                { id: 'gradient', label: 'Degradê' },
                { id: 'outline', label: 'Contorno' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() =>
                  patchStyle({
                    graphicFillMode: m.id,
                    graphicGradient:
                      m.id === 'gradient'
                        ? st.graphicGradient ?? [st.color ?? '#fbbf24', '#f43f5e']
                        : st.graphicGradient,
                  })
                }
                className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                  (st.graphicFillMode ?? 'solid') === m.id
                    ? 'bg-blue-600 text-white'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {(st.graphicFillMode ?? 'solid') === 'gradient' && (
            <div ref={gradRef} className="relative">
              <CanvaColorPopover
                value={st.graphicGradient?.[1] ?? '#f43f5e'}
                onChange={(hex) =>
                  patchStyle({ graphicGradient: [st.color ?? '#fbbf24', hex] })
                }
                documentColors={documentColors}
                label="Cor 2 do degradê"
              />
            </div>
          )}
        </>
      )}

      {/* ── SHAPE / CARD ────────────────────────────────────────────────── */}
      {isShape && (
        <>
          <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
            Forma
          </span>

          <CanvaColorPopover
            value={st.bgColor ?? st.color ?? art.accentColor}
            onChange={(hex) =>
              patchStyle({
                bgColor: hex,
                bgOpacity: Math.max(0.85, st.bgOpacity ?? 1),
                cardGradient: null,
              })
            }
            documentColors={documentColors}
            label="Cor de preenchimento"
          />

          <CanvaColorPopover
            value={st.borderColor ?? '#ffffff'}
            onChange={(hex) =>
              patchStyle({
                borderColor: hex,
                borderWidth: Math.max(2, st.borderWidth ?? 2),
              })
            }
            documentColors={documentColors}
            label="Cor da borda"
            allowTransparent
            clearLabel="Sem borda"
            onClear={() => patchStyle({ borderWidth: 0 })}
          />

          <div className="flex h-7 items-center gap-1 rounded border border-studio-border bg-studio-bg px-1.5 text-[10px] text-studio-muted">
            <span>Borda</span>
            <input
              type="range"
              min={0}
              max={16}
              value={st.borderWidth ?? 0}
              onChange={(e) => patchStyle({ borderWidth: Number(e.target.value) })}
              className="w-14 accent-blue-500"
            />
            <span className="w-6 text-right tabular-nums text-studio-text">
              {st.borderWidth ?? 0}
            </span>
          </div>

          <div className="flex h-7 items-center gap-1 rounded border border-studio-border bg-studio-bg px-1.5 text-[10px] text-studio-muted">
            <span>Raio</span>
            <input
              type="range"
              min={0}
              max={120}
              value={st.borderRadius ?? 0}
              onChange={(e) => patchStyle({ borderRadius: Number(e.target.value) })}
              className="w-14 accent-blue-500"
            />
            <span className="w-6 text-right tabular-nums text-studio-text">
              {st.borderRadius ?? 0}
            </span>
          </div>
        </>
      )}

      {/* ── IMAGE ───────────────────────────────────────────────────────── */}
      {isImage && (
        <>
          <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
            Foto
          </span>
          <select
            value={layer.imageMask ?? 'none'}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({
                ...prev,
                imageMask: e.target.value as StudioImageMask,
              }))
            }
            title="Moldura / recorte da imagem"
            className="h-7 rounded border border-studio-border bg-studio-bg px-1.5 text-[11px] font-medium text-studio-text outline-none focus:border-blue-500"
          >
            {IMAGE_MASK_OPTIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <CanvaColorPopover
            value={st.borderColor ?? '#ffffff'}
            onChange={(hex) =>
              patchStyle({
                borderColor: hex,
                borderWidth: Math.max(2, st.borderWidth ?? 3),
              })
            }
            documentColors={documentColors}
            label="Cor da borda da foto"
            allowTransparent
            clearLabel="Sem borda"
            onClear={() => patchStyle({ borderWidth: 0 })}
          />
        </>
      )}

      {/* ── Shared Opacity Popover ──────────────────────────────────────── */}
      <div className="ml-auto flex items-center gap-1">
        <div ref={opacityRef} className="relative">
          <button
            type="button"
            onClick={() => setOpacityOpen((v) => !v)}
            title="Opacidade da camada"
            className={`flex h-7 items-center gap-1 rounded border px-2 text-[10px] font-medium tabular-nums transition-colors ${
              opacityOpen
                ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
            }`}
          >
            Opac. {Math.round(layer.opacity * 100)}%
          </button>
          {opacityOpen && (
            <div className="absolute right-0 top-full z-50 mt-1.5 w-[176px] rounded-lg border border-studio-border bg-studio-surface p-2.5 shadow-2xl">
              <div className="mb-1 flex justify-between text-[10px] text-studio-muted">
                <span>Opacidade</span>
                <span className="tabular-nums">{Math.round(layer.opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.01}
                value={layer.opacity}
                onChange={(e) =>
                  onUpdateLayer(layer.id, (prev) => ({
                    ...prev,
                    opacity: Number(e.target.value),
                  }))
                }
                className="w-full accent-blue-500"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
