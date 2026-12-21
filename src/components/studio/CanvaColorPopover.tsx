import { useEffect, useRef, useState } from 'react';
import { Check, Pipette } from 'lucide-react';

export const CANVA_SWATCH_PALETTE: string[] = [
  '#ffffff', '#f8fafc', '#f5f0e6', '#e2e8f0', '#94a3b8', '#334155', '#18181b', '#000000',
  '#fef08a', '#facc15', '#f59e0b', '#d4af37', '#ea580c', '#c87b58', '#ef4444', '#881337',
  '#f472b6', '#db2777', '#a855f7', '#6d28d9', '#3b82f6', '#1e3a8a', '#06b6d4', '#10b981',
];

function normalizeHex(input: string): string | null {
  const clean = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`.toLowerCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean}`.toLowerCase();
  }
  return null;
}

interface CanvaColorGridProps {
  value: string;
  onChange: (hex: string) => void;
  documentColors?: string[];
  allowTransparent?: boolean;
  onClear?: () => void;
  clearLabel?: string;
}

export function CanvaColorGrid({
  value,
  onChange,
  documentColors = [],
  allowTransparent,
  onClear,
  clearLabel = 'Remover cor',
}: CanvaColorGridProps) {
  const [hexDraft, setHexDraft] = useState(value);
  useEffect(() => {
    setHexDraft(value);
  }, [value]);

  const docUnique = Array.from(
    new Set(
      documentColors
        .map((c) => normalizeHex(c))
        .filter((c): c is string => Boolean(c))
    )
  ).slice(0, 8);

  const normalizedVal = normalizeHex(value) ?? '#ffffff';

  return (
    <div className="space-y-2">
      {/* Custom picker + Hex field */}
      <div className="flex items-center gap-1.5">
        <label
          className="relative flex h-7 w-8 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded border border-studio-border"
          style={{ backgroundColor: normalizedVal }}
          title="Escolher cor personalizada"
        >
          <Pipette className="h-3 w-3 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]" />
          <input
            type="color"
            value={normalizedVal}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
        <input
          type="text"
          value={hexDraft}
          onChange={(e) => {
            const v = e.target.value;
            setHexDraft(v);
            const parsed = normalizeHex(v);
            if (parsed) onChange(parsed);
          }}
          placeholder="#FFFFFF"
          maxLength={7}
          className="h-7 min-w-0 flex-1 rounded border border-studio-border bg-studio-bg px-2 font-mono text-[11px] uppercase text-studio-text outline-none focus:border-blue-500"
        />
      </div>

      {/* Document / Brand Kit colors */}
      {docUnique.length > 0 && (
        <div>
          <div className="mb-1 text-[10px] font-medium text-studio-muted">
            Cores desta arte
          </div>
          <div className="grid grid-cols-8 gap-1">
            {docUnique.map((hex) => {
              const active = normalizedVal === hex;
              return (
                <button
                  key={`doc-${hex}`}
                  type="button"
                  onClick={() => onChange(hex)}
                  title={hex.toUpperCase()}
                  className={`relative h-5 w-5 rounded border transition-transform hover:scale-110 ${
                    active ? 'border-blue-500 ring-1 ring-blue-500' : 'border-studio-border'
                  }`}
                  style={{ backgroundColor: hex }}
                >
                  {active && (
                    <Check
                      className={`mx-auto h-3 w-3 ${
                        hex === '#ffffff' || hex === '#f8fafc' || hex === '#f5f0e6' || hex === '#fef08a'
                          ? 'text-slate-900'
                          : 'text-white'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Curated palette */}
      <div>
        <div className="mb-1 text-[10px] font-medium text-studio-muted">
          Paleta rápida
        </div>
        <div className="grid grid-cols-8 gap-1">
          {CANVA_SWATCH_PALETTE.map((hex) => {
            const active = normalizedVal === hex;
            const light =
              hex === '#ffffff' ||
              hex === '#f8fafc' ||
              hex === '#f5f0e6' ||
              hex === '#e2e8f0' ||
              hex === '#fef08a' ||
              hex === '#facc15';
            return (
              <button
                key={hex}
                type="button"
                onClick={() => onChange(hex)}
                title={hex.toUpperCase()}
                className={`relative h-5 w-5 rounded border transition-transform hover:scale-110 ${
                  active ? 'border-blue-500 ring-1 ring-blue-500' : 'border-studio-border/80'
                }`}
                style={{ backgroundColor: hex }}
              >
                {active && (
                  <Check className={`mx-auto h-3 w-3 ${light ? 'text-slate-900' : 'text-white'}`} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {allowTransparent && onClear && (
        <button
          type="button"
          onClick={onClear}
          className="w-full rounded border border-studio-border bg-studio-bg py-1 text-[10px] font-medium text-studio-muted transition-colors hover:border-rose-500/60 hover:text-rose-500"
        >
          {clearLabel}
        </button>
      )}
    </div>
  );
}

interface CanvaColorPopoverProps {
  value: string;
  onChange: (hex: string) => void;
  documentColors?: string[];
  label: string;
  indicator?: 'fill' | 'text-a' | 'underline';
  allowTransparent?: boolean;
  onClear?: () => void;
  clearLabel?: string;
}

export function CanvaColorPopover({
  value,
  onChange,
  documentColors,
  label,
  indicator = 'fill',
  allowTransparent,
  onClear,
  clearLabel,
}: CanvaColorPopoverProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const safeColor = normalizeHex(value) ?? '#ffffff';

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={label}
        className={`flex h-7 items-center gap-1 rounded border px-1.5 text-[11px] font-medium transition-colors ${
          open
            ? 'border-blue-500 bg-blue-600/12 text-studio-text'
            : 'border-studio-border bg-studio-bg text-studio-text hover:border-blue-500/70'
        }`}
      >
        {indicator === 'text-a' ? (
          <span className="flex flex-col items-center leading-none px-0.5">
            <span className="text-[11px] font-bold">A</span>
            <span className="mt-[1px] h-[3px] w-3.5 rounded-full" style={{ backgroundColor: safeColor }} />
          </span>
        ) : (
          <span
            className="h-4 w-4 shrink-0 rounded-sm border border-studio-border shadow-inner"
            style={{ backgroundColor: safeColor }}
          />
        )}
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-1.5 w-[212px] rounded-lg border border-studio-border bg-studio-surface p-2.5 shadow-2xl">
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
            {label}
          </div>
          <CanvaColorGrid
            value={safeColor}
            onChange={onChange}
            documentColors={documentColors}
            allowTransparent={allowTransparent}
            onClear={() => {
              onClear?.();
              setOpen(false);
            }}
            clearLabel={clearLabel}
          />
        </div>
      )}
    </div>
  );
}
