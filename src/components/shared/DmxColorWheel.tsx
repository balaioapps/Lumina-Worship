import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { DmxCustomColorPad, DmxRgbwValues } from '../../types/worship';

export interface DmxPaletteItem {
  label: string;
  hex: string;
  values: { r: number; g: number; b: number; w?: number; strobe?: number };
}

export const DEFAULT_DMX_PALETTE: DmxPaletteItem[] = [
  { label: 'Branco Quente', hex: '#FDE68A', values: { r: 255, g: 200, b: 120, w: 235 } },
  { label: 'Branco Frio', hex: '#F1F5F9', values: { r: 255, g: 255, b: 255, w: 255 } },
  { label: 'Âmbar', hex: '#F59E0B', values: { r: 255, g: 135, b: 15, w: 20 } },
  { label: 'Vermelho', hex: '#EF4444', values: { r: 255, g: 18, b: 18, w: 0 } },
  { label: 'Magenta', hex: '#EC4899', values: { r: 240, g: 22, b: 205, w: 0 } },
  { label: 'Roxo', hex: '#7C3AED', values: { r: 145, g: 35, b: 255, w: 0 } },
  { label: 'Azul Royal', hex: '#2563EB', values: { r: 20, g: 85, b: 255, w: 0 } },
  { label: 'Ciano', hex: '#06B6D4', values: { r: 10, g: 215, b: 255, w: 0 } },
  { label: 'Esmeralda', hex: '#10B981', values: { r: 15, g: 225, b: 120, w: 0 } },
];

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g).toString(16).padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`.toUpperCase();
}

export function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = Math.max(0, Math.min(255, r)) / 255;
  const gn = Math.max(0, Math.min(255, g)) / 255;
  const bn = Math.max(0, Math.min(255, b)) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

export function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const hh = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0];
  else if (hh < 120) [r, g, b] = [x, c, 0];
  else if (hh < 180) [r, g, b] = [0, c, x];
  else if (hh < 240) [r, g, b] = [0, x, c];
  else if (hh < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

interface DmxColorWheelProps {
  value: { r: number; g: number; b: number; w?: number; dimmer?: number };
  customPads?: DmxCustomColorPad[];
  onChangeColor: (rgb: { r: number; g: number; b: number; w?: number }) => void;
  onChangeDimmer?: (dimmer: number) => void;
  onChangeWhite?: (w: number) => void;
  showDimmer?: boolean;
  showWhite?: boolean;
  size?: number;
  compact?: boolean;
}

export function DmxColorWheel({
  value,
  customPads,
  onChangeColor,
  onChangeDimmer,
  onChangeWhite,
  showDimmer = true,
  showWhite = false,
  size = 188,
  compact = false,
}: DmxColorWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);

  const palette = useMemo<DmxPaletteItem[]>(() => {
    if (customPads && customPads.length > 0) {
      return customPads.map((pad) => ({
        label: pad.label,
        hex: pad.hex,
        values: { r: pad.r, g: pad.g, b: pad.b, w: pad.w ?? 0, strobe: pad.strobe ?? 0 },
      }));
    }
    return DEFAULT_DMX_PALETTE;
  }, [customPads]);

  const hsv = useMemo(() => rgbToHsv(value.r, value.g, value.b), [value.r, value.g, value.b]);
  const hex = useMemo(() => rgbToHex(value.r, value.g, value.b), [value.r, value.g, value.b]);
  const dimmer = value.dimmer ?? 255;
  const dimmerPct = Math.round((dimmer / 255) * 100);
  const whiteVal = value.w ?? 0;
  const whitePct = Math.round((whiteVal / 255) * 100);

  // Draw crisp HSV wheel once per size change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const radius = w / 2 - 2 * dpr;
    const img = ctx.createImageData(w, h);
    const data = img.data;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist <= radius) {
          const sat = Math.min(1, dist / radius);
          const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
          const hue = (angle + 360) % 360;
          const rgb = hsvToRgb(hue, sat, 1);
          const idx = (y * w + x) * 4;
          data[idx] = rgb.r;
          data[idx + 1] = rgb.g;
          data[idx + 2] = rgb.b;
          // Anti-alias outer edge smoothly
          data[idx + 3] = dist > radius - dpr ? Math.max(0, Math.round((radius - dist + dpr) / dpr * 255)) : 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [size]);

  const pickAtClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const radius = rect.width / 2 - 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.min(radius, Math.hypot(dx, dy));
      const sat = radius > 0 ? dist / radius : 0;
      const hue = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
      const rgb = hsvToRgb(hue, sat, 1);
      onChangeColor({ ...rgb, w: 0 });
    },
    [onChangeColor]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if unsupported
    }
    pickAtClientPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    pickAtClientPoint(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  // Cursor position mapped onto the wheel
  const angleRad = (hsv.h * Math.PI) / 180;
  const cursorDistPct = hsv.s * 48;
  const cursorLeftPct = 50 + Math.cos(angleRad) * cursorDistPct;
  const cursorTopPct = 50 + Math.sin(angleRad) * cursorDistPct;

  return (
    <div className={compact ? 'space-y-3' : 'flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:gap-5'}>
      {/* Touch-friendly HSL Color Wheel */}
      <div className="relative shrink-0 select-none self-center" style={{ width: size, height: size }}>
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ width: size, height: size, touchAction: 'none' }}
          aria-label="Roda de cores DMX"
          className="cursor-crosshair rounded-full border border-studio-border shadow-inner"
        />
        <div
          aria-hidden="true"
          style={{
            left: `${cursorLeftPct}%`,
            top: `${cursorTopPct}%`,
            backgroundColor: hex,
          }}
          className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_2px_rgba(15,23,42,0.65),0_2px_8px_rgba(0,0,0,0.45)]"
        />
      </div>

      {/* Right / Bottom: Quick Palette + Brightness + Optional White */}
      <div className="min-w-0 flex-1 space-y-3.5 w-full">
        {/* Selected Color Readout */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className="h-7 w-7 shrink-0 rounded-lg border border-studio-border shadow-sm"
              style={{ backgroundColor: hex }}
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-studio-text">Cor Selecionada</div>
              <div className="font-mono text-[11px] text-studio-muted tabular-nums">
                {hex} · R{value.r} G{value.g} B{value.b}
              </div>
            </div>
          </div>
          {showDimmer && (
            <span className="font-mono text-sm font-bold text-studio-text tabular-nums">
              {dimmerPct}%
            </span>
          )}
        </div>

        {/* Quick Palette Swatches */}
        <div className="flex flex-wrap gap-1.5">
          {palette.map((item) => {
            const isClose =
              Math.abs(item.values.r - value.r) < 12 &&
              Math.abs(item.values.g - value.g) < 12 &&
              Math.abs(item.values.b - value.b) < 12;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onChangeColor(item.values)}
                title={item.label}
                className={`flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  isClose
                    ? 'border-blue-500 bg-blue-600/15 text-blue-700 dark:text-blue-300 font-semibold'
                    : 'border-studio-border bg-studio-bg text-studio-body hover:border-studio-muted/60 hover:bg-studio-elevated'
                }`}
              >
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/20 dark:border-white/25"
                  style={{ backgroundColor: item.hex }}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Brightness / Dimmer Slider */}
        {showDimmer && onChangeDimmer && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-studio-body">Brilho (Dimmer)</span>
              <span className="font-mono font-semibold text-studio-text tabular-nums">
                {dimmerPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={255}
              value={dimmer}
              onChange={(e) => onChangeDimmer(Number(e.target.value))}
              aria-label="Brilho do refletor ou grupo"
              className="h-7 w-full cursor-pointer accent-blue-600"
            />
          </div>
        )}

        {/* Optional White (W) Channel Slider for RGBW fixtures */}
        {showWhite && onChangeWhite && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-studio-body">Branco (W)</span>
              <span className="font-mono font-semibold text-studio-text tabular-nums">
                {whitePct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={255}
              value={whiteVal}
              onChange={(e) => onChangeWhite(Number(e.target.value))}
              aria-label="Canal branco W"
              className="h-6 w-full cursor-pointer accent-amber-400"
            />
          </div>
        )}
      </div>
    </div>
  );
}
