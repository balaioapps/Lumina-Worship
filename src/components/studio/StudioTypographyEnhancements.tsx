import { Maximize2 } from 'lucide-react';
import { resolveStudioFontCss } from '../../data/studioFonts';
import {
  STUDIO_FONT_PAIRINGS,
  computeAutoFitFontSizeCqw,
  transformTextCasePreservingRuns,
  type StudioTextCaseMode,
} from '../../lib/studioTypographyTools';
import type { StudioFormat, StudioLayer } from '../../types/studio';

interface StudioTypographyEnhancementsProps {
  layer: StudioLayer;
  artFormat?: StudioFormat;
  compact?: boolean;
  onUpdateLayer: (updater: (prev: StudioLayer) => StudioLayer) => void;
}

const HIGHLIGHT_SWATCHES = ['#000000', '#FFFFFF', '#FBBF24', '#3B82F6', '#EF4444', '#10B981'];

const FORMAT_ASPECT: Record<StudioFormat, number> = {
  '4:5': 0.8,
  '1:1': 1,
  '9:16': 9 / 16,
  '16:9': 16 / 9,
};

export function StudioTypographyEnhancements({
  layer,
  artFormat = '4:5',
  compact = false,
  onUpdateLayer,
}: StudioTypographyEnhancementsProps) {
  const wordSpacing = layer.style.wordSpacingEm ?? 0;
  const highlightActive = Boolean(
    layer.style.textHighlightEnabled !== false &&
      layer.style.textHighlightOpacity &&
      layer.style.textHighlightOpacity > 0 &&
      layer.style.textHighlightColor
  );
  const hlColor = layer.style.textHighlightColor ?? '#FBBF24';
  const hlOpacity = Math.round((layer.style.textHighlightOpacity ?? 0.9) * 100);
  const hlPadX = layer.style.textHighlightPad ?? 0.34;
  const hlPadY = layer.style.textHighlightPadY ?? 0.08;
  const hlRadius = layer.style.textHighlightRadius ?? 0.16;

  const btnH = compact ? 'h-8 text-[11px]' : 'min-h-[40px] text-xs';

  const applyCase = (mode: StudioTextCaseMode) => {
    onUpdateLayer((prev) => transformTextCasePreservingRuns(prev, mode));
  };

  const applyAutoFit = () => {
    const ratio = FORMAT_ASPECT[artFormat] ?? 0.8;
    onUpdateLayer((prev) => ({
      ...prev,
      style: {
        ...prev.style,
        fontSizeCqw: computeAutoFitFontSizeCqw(prev, ratio),
      },
    }));
  };

  return (
    <div className="space-y-3">
      {/* Caixa inteligente + Auto-ajustar à caixa */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-studio-muted">Caixa do texto</span>
          <button
            type="button"
            onClick={applyAutoFit}
            className="flex items-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-0.5 text-[11px] font-semibold text-blue-500 hover:bg-blue-500/10"
          >
            <Maximize2 className="h-3 w-3" />
            <span>Ajustar à caixa</span>
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-studio-bg p-1">
          {(
            [
              { id: 'normal', label: 'Aa' },
              { id: 'upper', label: 'AA' },
              { id: 'lower', label: 'aa' },
              { id: 'title', label: 'Título' },
            ] as const
          ).map((item) => {
            const isUpperActive = item.id === 'upper' && Boolean(layer.style.uppercase);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => applyCase(item.id)}
                className={`whitespace-nowrap rounded-lg font-semibold transition-colors ${btnH} ${
                  isUpperActive
                    ? 'bg-blue-600 text-white'
                    : 'text-studio-muted hover:bg-studio-surface hover:text-studio-text'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Espaçamento entre palavras */}
      <label className="block space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-studio-muted">Espaço entre palavras</span>
          <span className="font-mono tabular-nums text-studio-text">
            {wordSpacing.toFixed(2)}em
          </span>
        </div>
        <input
          type="range"
          min={-0.1}
          max={0.8}
          step={0.02}
          value={wordSpacing}
          onChange={(e) => {
            const val = Number(e.target.value);
            onUpdateLayer((prev) => ({
              ...prev,
              style: { ...prev.style, wordSpacingEm: val === 0 ? undefined : val },
            }));
          }}
          className="w-full accent-blue-500"
        />
      </label>

      {/* Pares de fontes 1-toque */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-medium text-studio-muted">Pares de fontes 1-toque</div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {STUDIO_FONT_PAIRINGS.map((pair) => {
            const active = layer.style.fontFamily === pair.titleFont;
            return (
              <button
                key={pair.id}
                type="button"
                onClick={() =>
                  onUpdateLayer((prev) => ({
                    ...prev,
                    style: {
                      ...prev.style,
                      fontFamily: pair.titleFont,
                      fontWeight: pair.titleWeight,
                      letterSpacingEm: pair.titleTracking,
                      uppercase: pair.titleUpper,
                    },
                  }))
                }
                className={`flex shrink-0 flex-col items-start rounded-xl border px-2.5 py-1.5 text-left transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-600/12'
                    : 'border-studio-border bg-studio-bg hover:border-studio-muted/50'
                }`}
              >
                <span
                  className="whitespace-nowrap text-xs font-bold leading-tight text-studio-text"
                  style={{ fontFamily: resolveStudioFontCss(pair.titleFont) }}
                >
                  {pair.sampleTitle}
                </span>
                <span
                  className="whitespace-nowrap text-[10px] leading-tight text-studio-muted"
                  style={{ fontFamily: resolveStudioFontCss(pair.bodyFont) }}
                >
                  {pair.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Marca-texto / Fundo da frase */}
      <div className="space-y-2 rounded-xl border border-studio-border bg-studio-bg p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-studio-text">Marca-texto da frase</span>
          <button
            type="button"
            onClick={() =>
              onUpdateLayer((prev) => ({
                ...prev,
                style: {
                  ...prev.style,
                  textHighlightEnabled: !highlightActive,
                  textHighlightColor: prev.style.textHighlightColor ?? '#FBBF24',
                  textHighlightOpacity: prev.style.textHighlightOpacity ?? 0.9,
                  textHighlightPad: prev.style.textHighlightPad ?? 0.34,
                  textHighlightPadY: prev.style.textHighlightPadY ?? 0.08,
                  textHighlightRadius: prev.style.textHighlightRadius ?? 0.16,
                },
              }))
            }
            className={`whitespace-nowrap rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
              compact ? 'h-7' : 'min-h-[34px]'
            } ${
              highlightActive
                ? 'bg-blue-600 text-white'
                : 'border border-studio-border bg-studio-surface text-studio-muted'
            }`}
          >
            {highlightActive ? 'Ativo' : 'Ativar'}
          </button>
        </div>

        {highlightActive && (
          <div className="space-y-2 pt-0.5">
            <div className="flex items-center gap-1.5">
              {HIGHLIGHT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() =>
                    onUpdateLayer((prev) => ({
                      ...prev,
                      style: { ...prev.style, textHighlightColor: hex, textHighlightEnabled: true },
                    }))
                  }
                  className={`h-6 w-6 shrink-0 rounded-full border-2 ${
                    hlColor.toUpperCase() === hex ? 'scale-105 border-blue-500' : 'border-studio-border'
                  }`}
                  style={{ backgroundColor: hex }}
                  title={hex}
                />
              ))}
              <input
                type="color"
                value={hlColor}
                onChange={(e) =>
                  onUpdateLayer((prev) => ({
                    ...prev,
                    style: {
                      ...prev.style,
                      textHighlightColor: e.target.value,
                      textHighlightEnabled: true,
                    },
                  }))
                }
                className="ml-auto h-6 w-8 cursor-pointer rounded border border-studio-border bg-transparent p-0"
                title="Cor do marca-texto"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block text-[10px] text-studio-muted">
                <span className="flex justify-between tabular-nums">
                  <span>Opacidade</span>
                  <span className="text-studio-text">{hlOpacity}%</span>
                </span>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={5}
                  value={hlOpacity}
                  onChange={(e) =>
                    onUpdateLayer((prev) => ({
                      ...prev,
                      style: { ...prev.style, textHighlightOpacity: Number(e.target.value) / 100 },
                    }))
                  }
                  className="w-full accent-blue-500"
                />
              </label>
              <label className="block text-[10px] text-studio-muted">
                <span className="flex justify-between tabular-nums">
                  <span>Raio</span>
                  <span className="text-studio-text">{hlRadius.toFixed(2)}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={0.6}
                  step={0.02}
                  value={hlRadius}
                  onChange={(e) =>
                    onUpdateLayer((prev) => ({
                      ...prev,
                      style: { ...prev.style, textHighlightRadius: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-blue-500"
                />
              </label>
              <label className="block text-[10px] text-studio-muted">
                <span className="flex justify-between tabular-nums">
                  <span>Respiro H</span>
                  <span className="text-studio-text">{hlPadX.toFixed(2)}</span>
                </span>
                <input
                  type="range"
                  min={0.06}
                  max={0.75}
                  step={0.02}
                  value={hlPadX}
                  onChange={(e) =>
                    onUpdateLayer((prev) => ({
                      ...prev,
                      style: { ...prev.style, textHighlightPad: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-blue-500"
                />
              </label>
              <label className="block text-[10px] text-studio-muted">
                <span className="flex justify-between tabular-nums">
                  <span>Respiro V</span>
                  <span className="text-studio-text">{hlPadY.toFixed(2)}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={0.4}
                  step={0.02}
                  value={hlPadY}
                  onChange={(e) =>
                    onUpdateLayer((prev) => ({
                      ...prev,
                      style: { ...prev.style, textHighlightPadY: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-blue-500"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
