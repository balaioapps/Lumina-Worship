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
  Sparkles,
  Strikethrough,
  Underline,
} from 'lucide-react';
import {
  STUDIO_FONTS,
  STUDIO_FONT_CATEGORY_LABELS,
  type StudioFontCategory,
} from '../../data/studioFonts';
import { IMAGE_MASK_OPTIONS } from '../../lib/studioFormats';
import { applyLayerAlignment } from '../../lib/studioSnapEngine';
import {
  STUDIO_FX_VARIANT_META,
  STUDIO_METAL_LABELS,
  STUDIO_TEXT_EFFECT_LABELS,
  type StudioArt,
  type StudioFontFamily,
  type StudioFxLayerVariant,
  type StudioImageMask,
  type StudioLayer,
  type StudioLayerStyle,
  type StudioMetalPreset,
  type StudioTextEffect,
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
  const [effectsOpen, setEffectsOpen] = useState(false);
  const [spacingOpen, setSpacingOpen] = useState(false);
  const [opacityOpen, setOpacityOpen] = useState(false);
  const [gradOpen, setGradOpen] = useState(false);
  const [curveOpen, setCurveOpen] = useState(false);

  const highlightRef = useRef<HTMLDivElement>(null);
  const effectsRef = useRef<HTMLDivElement>(null);
  const spacingRef = useRef<HTMLDivElement>(null);
  const opacityRef = useRef<HTMLDivElement>(null);
  const gradRef = useRef<HTMLDivElement>(null);
  const curveRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (highlightRef.current && !highlightRef.current.contains(e.target as Node)) {
        setHighlightOpen(false);
      }
      if (effectsRef.current && !effectsRef.current.contains(e.target as Node)) {
        setEffectsOpen(false);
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
      if (curveRef.current && !curveRef.current.contains(e.target as Node)) {
        setCurveOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHighlightOpen(false);
        setEffectsOpen(false);
        setSpacingOpen(false);
        setOpacityOpen(false);
        setGradOpen(false);
        setCurveOpen(false);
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
  const isEffect = layer.kind === 'effect';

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

          {/* Canva Text Effects popover (Vazado, Emenda, Eco, Glitch) */}
          {layer.kind === 'text' && (
            <div ref={effectsRef} className="relative">
              <button
                type="button"
                onClick={() => setEffectsOpen((v) => !v)}
                title="Efeitos de texto (Vazado, Emenda, Eco, Glitch)"
                className={`flex h-7 items-center gap-1 rounded border px-2 text-[10px] font-medium whitespace-nowrap transition-colors ${
                  (st.textEffect && st.textEffect !== 'none') || effectsOpen
                    ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                    : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                <span>
                  {st.textEffect && st.textEffect !== 'none'
                    ? STUDIO_TEXT_EFFECT_LABELS[st.textEffect]
                    : 'Efeitos'}
                </span>
              </button>

              {effectsOpen && (
                <div className="absolute left-0 top-full z-50 mt-1.5 w-[248px] space-y-2.5 rounded-lg border border-studio-border bg-studio-surface p-2.5 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
                      Efeitos de Texto
                    </span>
                    {st.textEffect && st.textEffect !== 'none' && (
                      <button
                        type="button"
                        onClick={() => patchStyle({ textEffect: 'none' })}
                        className="text-[10px] font-medium text-rose-500 hover:underline"
                      >
                        Limpar
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-5 gap-1">
                    {(['none', 'hollow', 'splice', 'echo', 'glitch'] as StudioTextEffect[]).map((eff) => {
                      const active = (st.textEffect ?? 'none') === eff;
                      return (
                        <button
                          key={eff}
                          type="button"
                          onClick={() =>
                            patchStyle({
                              textEffect: eff,
                              textEffectThickness: st.textEffectThickness ?? 3,
                              textEffectOffset: st.textEffectOffset ?? 6,
                              textEffectColor:
                                eff === 'glitch'
                                  ? '#ff006e'
                                  : eff === 'splice'
                                    ? st.textEffectColor ?? art.accentColor ?? '#38bdf8'
                                    : st.textEffectColor ?? st.color ?? '#fbbf24',
                            })
                          }
                          className={`flex flex-col items-center justify-center rounded-md border py-1.5 transition-colors ${
                            active
                              ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                              : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                          }`}
                        >
                          <span
                            className="text-sm font-black leading-none"
                            style={
                              eff === 'hollow'
                                ? {
                                    color: 'transparent',
                                    WebkitTextStroke: '1.2px currentColor',
                                  }
                                : eff === 'splice'
                                  ? {
                                      color: 'transparent',
                                      WebkitTextStroke: '1.1px currentColor',
                                      textShadow: '2px 2px 0 #38bdf8',
                                    }
                                  : eff === 'echo'
                                    ? {
                                        textShadow: '2px 2px 0 rgba(59,130,246,0.55), 4px 4px 0 rgba(59,130,246,0.28)',
                                      }
                                    : eff === 'glitch'
                                      ? {
                                          textShadow: '-1.5px 0 0 #00f5ff, 1.5px 0 0 #ff006e',
                                        }
                                      : undefined
                            }
                          >
                            Ag
                          </span>
                          <span className="mt-1 text-[9px] font-medium leading-none">
                            {STUDIO_TEXT_EFFECT_LABELS[eff]}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {st.textEffect && st.textEffect !== 'none' && (
                    <div className="space-y-2 border-t border-studio-border-subtle pt-2">
                      {(st.textEffect === 'hollow' || st.textEffect === 'splice') && (
                        <div>
                          <div className="mb-0.5 flex justify-between text-[10px] text-studio-muted">
                            <span>Espessura</span>
                            <span className="tabular-nums">{st.textEffectThickness ?? 3}</span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={10}
                            step={0.5}
                            value={st.textEffectThickness ?? 3}
                            onChange={(e) => patchStyle({ textEffectThickness: Number(e.target.value) })}
                            className="w-full accent-blue-500"
                          />
                        </div>
                      )}

                      {st.textEffect !== 'hollow' && (
                        <div>
                          <div className="mb-0.5 flex justify-between text-[10px] text-studio-muted">
                            <span>Deslocamento</span>
                            <span className="tabular-nums">{st.textEffectOffset ?? 6}</span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={15}
                            step={1}
                            value={st.textEffectOffset ?? 6}
                            onChange={(e) => patchStyle({ textEffectOffset: Number(e.target.value) })}
                            className="w-full accent-blue-500"
                          />
                        </div>
                      )}

                      {st.textEffect !== 'hollow' && (
                        <div>
                          <div className="mb-1 text-[10px] text-studio-muted">
                            {st.textEffect === 'glitch' ? 'Cor secundária do Glitch' : 'Cor do efeito'}
                          </div>
                          <CanvaColorGrid
                            value={st.textEffectColor ?? (st.textEffect === 'glitch' ? '#ff006e' : art.accentColor)}
                            onChange={(hex) => patchStyle({ textEffectColor: hex })}
                            documentColors={documentColors}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Metal 3D + Curva / Anel 360° */}
          {layer.kind === 'text' && (
            <>
              <select
                value={st.textMetalStyle ?? 'none'}
                onChange={(e) =>
                  patchStyle({ textMetalStyle: e.target.value as StudioMetalPreset })
                }
                title="Acabamento Metálico 3D"
                className="h-7 rounded border border-studio-border bg-studio-bg px-1.5 text-[11px] font-medium text-studio-text outline-none focus:border-blue-500"
              >
                {(Object.keys(STUDIO_METAL_LABELS) as StudioMetalPreset[]).map((m) => (
                  <option key={m} value={m}>
                    {m === 'none' ? 'Metal: Nenhum' : STUDIO_METAL_LABELS[m]}
                  </option>
                ))}
              </select>

              <div ref={curveRef} className="relative">
                <button
                  type="button"
                  onClick={() => setCurveOpen((v) => !v)}
                  title="Texto curvo ou anel 360°"
                  className={`flex h-7 items-center rounded border px-2 text-[10px] font-medium whitespace-nowrap transition-colors ${
                    st.textCurveMode === 'circle' || (st.textCurve ?? 0) !== 0 || curveOpen
                      ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                      : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {st.textCurveMode === 'circle' ? 'Anel 360°' : 'Curva'}
                </button>
                {curveOpen && (
                  <div className="absolute left-0 top-full z-50 mt-1.5 w-[232px] space-y-2.5 rounded-lg border border-studio-border bg-studio-surface p-2.5 shadow-2xl">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
                        Texto curvo
                      </span>
                      {(st.textCurve ?? 0) !== 0 || st.textCurveMode === 'circle' ? (
                        <button
                          type="button"
                          onClick={() =>
                            patchStyle({
                              textCurveMode: 'arc',
                              textCurve: 0,
                            })
                          }
                          className="text-[10px] font-medium text-blue-500 hover:underline"
                        >
                          Deixar reto
                        </button>
                      ) : null}
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          patchStyle({
                            textCurveMode: 'arc',
                            textCurve:
                              st.textCurve && Math.abs(st.textCurve) >= 2 ? st.textCurve : 36,
                          })
                        }
                        className={`rounded border py-1 text-[10px] font-semibold ${
                          (st.textCurveMode ?? 'arc') === 'arc'
                            ? 'border-blue-500 bg-blue-600 text-white'
                            : 'border-studio-border bg-studio-bg text-studio-muted'
                        }`}
                      >
                        Arco
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          patchStyle({
                            textCurveMode: 'circle',
                            textCurveRadius: Math.max(
                              16,
                              Math.min(48, Math.round(st.textCurveRadius ?? 42))
                            ),
                          })
                        }
                        className={`rounded border py-1 text-[10px] font-semibold ${
                          st.textCurveMode === 'circle'
                            ? 'border-blue-500 bg-blue-600 text-white'
                            : 'border-studio-border bg-studio-bg text-studio-muted'
                        }`}
                      >
                        Anel 360°
                      </button>
                    </div>
                    {st.textCurveMode === 'circle' ? (
                      <div className="space-y-2">
                        <div>
                          <div className="mb-0.5 flex justify-between text-[10px] text-studio-muted">
                            <span>Raio do anel</span>
                            <span className="tabular-nums">
                              {Math.max(16, Math.min(48, Math.round(st.textCurveRadius ?? 42)))}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={16}
                            max={48}
                            step={1}
                            value={Math.max(16, Math.min(48, Math.round(st.textCurveRadius ?? 42)))}
                            onChange={(e) => patchStyle({ textCurveRadius: Number(e.target.value) })}
                            className="w-full accent-blue-500"
                          />
                        </div>
                        <div>
                          <div className="mb-0.5 flex justify-between text-[10px] text-studio-muted">
                            <span>Posição no anel</span>
                            <span className="tabular-nums">
                              {Math.round(((st.textCurve ?? 0) / 100) * 180)}°
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-100}
                            max={100}
                            step={2}
                            value={st.textCurve ?? 0}
                            onChange={(e) => patchStyle({ textCurve: Number(e.target.value) })}
                            className="w-full accent-blue-500"
                          />
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="mb-0.5 flex justify-between text-[10px] text-studio-muted">
                          <span>Curvatura</span>
                          <span className="tabular-nums">{st.textCurve ?? 0}%</span>
                        </div>
                        <input
                          type="range"
                          min={-100}
                          max={100}
                          step={2}
                          value={st.textCurve ?? 0}
                          onChange={(e) => patchStyle({ textCurve: Number(e.target.value) })}
                          className="w-full accent-blue-500"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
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
          <button
            type="button"
            onClick={() =>
              onUpdateLayer(layer.id, (prev) => {
                const nextCut = !prev.imageAutoCutout;
                return {
                  ...prev,
                  imageAutoCutout: nextCut,
                  imageCutoutMode: prev.imageCutoutMode ?? 'auto-edge',
                  imageCutoutTolerance: prev.imageCutoutTolerance ?? 28,
                  imageCutoutSoftness: prev.imageCutoutSoftness ?? 2,
                  imageMask:
                    nextCut && (!prev.imageMask || prev.imageMask === 'none')
                      ? 'fade-bottom'
                      : prev.imageMask,
                };
              })
            }
            title="Remover fundo automaticamente 100% offline"
            className={`flex h-7 items-center gap-1 rounded border px-2 text-[10px] font-semibold whitespace-nowrap transition-colors ${
              layer.imageAutoCutout
                ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
            }`}
          >
            {layer.imageAutoCutout ? 'Fundo Removido' : 'Remover Fundo'}
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateLayer(layer.id, (prev) => ({
                ...prev,
                imageRimSize: (prev.imageRimSize ?? 0) > 0 ? 0 : 16,
                imageRimColor: prev.imageRimColor ?? art.accentColor ?? '#fbbf24',
              }))
            }
            title="Brilho de contorno (Rim Light) atrás do retrato"
            className={`flex h-7 items-center gap-1 rounded border px-2 text-[10px] font-semibold whitespace-nowrap transition-colors ${
              (layer.imageRimSize ?? 0) > 0
                ? 'border-amber-500 bg-amber-500/15 text-amber-500'
                : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
            }`}
          >
            Luz Contorno
          </button>

          <select
            value={layer.imageMask ?? 'none'}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({
                ...prev,
                imageMask: e.target.value as StudioImageMask,
              }))
            }
            title="Moldura / máscara suave da imagem"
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

      {/* ── EFFECT (FLARES / FUMAÇA / BRILHOS) ──────────────────────────── */}
      {isEffect && (
        <>
          <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
            Efeito
          </span>
          <select
            value={st.fxVariant ?? 'flare-gold'}
            onChange={(e) => {
              const v = e.target.value as StudioFxLayerVariant;
              patchStyle({
                fxVariant: v,
                fxColor: STUDIO_FX_VARIANT_META[v]?.defaultColor ?? st.fxColor,
              });
            }}
            title="Tipo de efeito óptico ou fumaça"
            className="h-7 rounded border border-studio-border bg-studio-bg px-1.5 text-[11px] font-medium text-studio-text outline-none focus:border-blue-500"
          >
            {(Object.keys(STUDIO_FX_VARIANT_META) as StudioFxLayerVariant[]).map((v) => (
              <option key={v} value={v}>
                {STUDIO_FX_VARIANT_META[v].label}
              </option>
            ))}
          </select>

          <CanvaColorPopover
            value={st.fxColor ?? '#fbbf24'}
            onChange={(hex) => patchStyle({ fxColor: hex })}
            documentColors={documentColors}
            label="Cor da luz / efeito"
          />

          <div className="flex h-7 items-center gap-1 rounded border border-studio-border bg-studio-bg px-1.5 text-[10px] text-studio-muted">
            <span>Força</span>
            <input
              type="range"
              min={0.2}
              max={1.5}
              step={0.05}
              value={st.fxIntensity ?? 0.9}
              onChange={(e) => patchStyle({ fxIntensity: Number(e.target.value) })}
              className="w-16 accent-blue-500"
            />
            <span className="w-7 text-right tabular-nums text-studio-text">
              {Math.round((st.fxIntensity ?? 0.9) * 100)}%
            </span>
          </div>
        </>
      )}

      {/* ── Layer Alignment Tools ────────────────────────────────────────── */}
      <div className="flex items-center gap-0.5 border-l border-studio-border pl-1.5 ml-1">
        <button
          type="button"
          onClick={() => {
            const pos = applyLayerAlignment(layer, 'center-h');
            onUpdateLayer(layer.id, (prev) => ({ ...prev, x: pos.x, y: pos.y }));
          }}
          title="Centralizar horizontalmente"
          className="flex h-7 px-1.5 items-center justify-center rounded border border-studio-border bg-studio-bg text-[10px] font-medium text-studio-muted hover:text-studio-text hover:border-blue-500"
        >
          Centro H
        </button>
        <button
          type="button"
          onClick={() => {
            const pos = applyLayerAlignment(layer, 'center-v');
            onUpdateLayer(layer.id, (prev) => ({ ...prev, x: pos.x, y: pos.y }));
          }}
          title="Centralizar verticalmente"
          className="flex h-7 px-1.5 items-center justify-center rounded border border-studio-border bg-studio-bg text-[10px] font-medium text-studio-muted hover:text-studio-text hover:border-blue-500"
        >
          Centro V
        </button>
        <button
          type="button"
          onClick={() => {
            const pos = applyLayerAlignment(layer, 'center-both');
            onUpdateLayer(layer.id, (prev) => ({ ...prev, x: pos.x, y: pos.y }));
          }}
          title="Centralizar ambos os eixos"
          className="flex h-7 px-1.5 items-center justify-center rounded border border-studio-border bg-studio-bg text-[10px] font-medium text-studio-muted hover:text-studio-text hover:border-blue-500"
        >
          Ambos
        </button>
      </div>

      {/* ── Layer Alignment Tools ────────────────────────────────────────── */}
      <div className="flex items-center gap-0.5 border-l border-studio-border pl-1.5 ml-1">
        <button
          type="button"
          onClick={() => {
            const pos = applyLayerAlignment(layer, 'center-h');
            onUpdateLayer(layer.id, (prev) => ({ ...prev, x: pos.x, y: pos.y }));
          }}
          title="Centralizar horizontalmente"
          className="flex h-7 px-1.5 items-center justify-center rounded border border-studio-border bg-studio-bg text-[10px] font-medium text-studio-muted hover:text-studio-text hover:border-blue-500"
        >
          Centro H
        </button>
        <button
          type="button"
          onClick={() => {
            const pos = applyLayerAlignment(layer, 'center-v');
            onUpdateLayer(layer.id, (prev) => ({ ...prev, x: pos.x, y: pos.y }));
          }}
          title="Centralizar verticalmente"
          className="flex h-7 px-1.5 items-center justify-center rounded border border-studio-border bg-studio-bg text-[10px] font-medium text-studio-muted hover:text-studio-text hover:border-blue-500"
        >
          Centro V
        </button>
        <button
          type="button"
          onClick={() => {
            const pos = applyLayerAlignment(layer, 'center-both');
            onUpdateLayer(layer.id, (prev) => ({ ...prev, x: pos.x, y: pos.y }));
          }}
          title="Centralizar ambos os eixos"
          className="flex h-7 px-1.5 items-center justify-center rounded border border-studio-border bg-studio-bg text-[10px] font-medium text-studio-muted hover:text-studio-text hover:border-blue-500"
        >
          Ambos
        </button>
      </div>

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
