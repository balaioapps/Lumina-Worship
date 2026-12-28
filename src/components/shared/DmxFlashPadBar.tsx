import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Pencil, Plus, RotateCcw, Trash2, Zap } from 'lucide-react';
import { DEFAULT_DMX_FLASH_BUTTONS } from '../../data/defaultDmx';
import { buildDmxQuickScopes, getDmxScopeDisplayName } from '../../lib/dmxScopes';
import type { DmxFlashButton, DmxZone } from '../../types/worship';

interface DmxFlashPadBarProps {
  buttons: DmxFlashButton[];
  activeFlashId: string | null;
  blackout?: boolean;
  zones: DmxZone[];
  onHold: (buttonId: string) => void;
  onRelease: (buttonId?: string) => void;
  heartbeatMs?: number;
  haptic?: boolean;
  compact?: boolean;
  large?: boolean;
  editable?: boolean;
  onSaveButtons?: (nextButtons: DmxFlashButton[]) => void;
}

const QUICK_FLASH_SWATCHES = [
  { label: 'Branco', hex: '#F8FAFC', r: 255, g: 255, b: 255, w: 255 },
  { label: 'Branco Quente', hex: '#FDE68A', r: 255, g: 215, b: 145, w: 235 },
  { label: 'Azul Royal', hex: '#2563EB', r: 15, g: 75, b: 255, w: 0 },
  { label: 'Âmbar', hex: '#F59E0B', r: 255, g: 135, b: 15, w: 40 },
  { label: 'Ciano', hex: '#06B6D4', r: 10, g: 215, b: 255, w: 20 },
  { label: 'Violeta', hex: '#7C3AED', r: 150, g: 45, b: 255, w: 0 },
  { label: 'Vermelho', hex: '#EF4444', r: 255, g: 20, b: 15, w: 0 },
];

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { r: 255, g: 255, b: 255 };
  const n = parseInt(clean, 16);
  if (!Number.isFinite(n)) return { r: 255, g: 255, b: 255 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function scopeShortLabel(scope: string): string {
  if (!scope || scope === 'all') return 'Palco';
  if (scope === 'group:u-surround') return 'U-Surround';
  return getDmxScopeDisplayName(scope);
}

export function DmxFlashPadBar({
  buttons,
  activeFlashId,
  blackout = false,
  zones,
  onHold,
  onRelease,
  heartbeatMs,
  haptic = false,
  compact = false,
  large = false,
  editable = false,
  onSaveButtons,
}: DmxFlashPadBarProps) {
  const heldIdRef = useRef<string | null>(null);
  const heartbeatRef = useRef<number | null>(null);
  const onHoldRef = useRef(onHold);
  const onReleaseRef = useRef(onRelease);
  onHoldRef.current = onHold;
  onReleaseRef.current = onRelease;

  const [editing, setEditing] = useState(false);
  const [draftButtons, setDraftButtons] = useState<DmxFlashButton[]>(buttons);

  useEffect(() => {
    if (!editing) {
      setDraftButtons(buttons);
    }
  }, [buttons, editing]);

  const stopHeartbeat = () => {
    if (heartbeatRef.current !== null) {
      window.clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }
  };

  const releaseLocal = () => {
    const heldId = heldIdRef.current;
    heldIdRef.current = null;
    stopHeartbeat();
    if (heldId) {
      onReleaseRef.current(heldId);
    }
  };

  useEffect(() => {
    const handleGlobalRelease = () => {
      releaseLocal();
    };
    window.addEventListener('blur', handleGlobalRelease);
    document.addEventListener('visibilitychange', handleGlobalRelease);
    return () => {
      window.removeEventListener('blur', handleGlobalRelease);
      document.removeEventListener('visibilitychange', handleGlobalRelease);
      releaseLocal();
    };
  }, []);

  const startHold = (buttonId: string, e: React.PointerEvent<HTMLButtonElement>) => {
    if (blackout || editing) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }

    if (heldIdRef.current && heldIdRef.current !== buttonId) {
      onReleaseRef.current(heldIdRef.current);
    }
    heldIdRef.current = buttonId;
    if (haptic && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(12);
    }
    onHoldRef.current(buttonId);

    stopHeartbeat();
    if (heartbeatMs && heartbeatMs > 0) {
      heartbeatRef.current = window.setInterval(() => {
        if (heldIdRef.current === buttonId) {
          onHoldRef.current(buttonId);
        }
      }, heartbeatMs);
    }
  };

  const endHold = (buttonId: string, e?: React.PointerEvent<HTMLButtonElement>) => {
    if (e) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    }
    if (heldIdRef.current === buttonId) {
      heldIdRef.current = null;
      stopHeartbeat();
      onReleaseRef.current(buttonId);
    }
  };

  const availableScopes = useMemo(() => {
    const base = buildDmxQuickScopes(zones).map((s) => ({
      key: s.key,
      label: s.label,
    }));
    const hasUSurround = base.some((s) => s.key === 'group:u-surround');
    if (!hasUSurround && zones.some((z) => (z.group ?? '').toLowerCase() !== 'altar')) {
      base.splice(1, 0, { key: 'group:u-surround', label: 'U-Surround (Laterais + Fundo)' });
    }
    return base;
  }, [zones]);

  const activeButton = activeFlashId
    ? buttons.find((b) => b.id === activeFlashId) ?? null
    : null;

  const updateDraftItem = (id: string, patch: Partial<DmxFlashButton>) => {
    setDraftButtons((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const handleAddDraft = () => {
    const next: DmxFlashButton = {
      id: `flash-${Date.now().toString(36)}`,
      label: 'Novo Destaque',
      accentHex: '#F8FAFC',
      targetScope: 'all',
      dimmer: 255,
      r: 255,
      g: 255,
      b: 255,
      w: 255,
      strobe: 0,
      fadeInSeconds: 0.15,
      fadeOutSeconds: 0.4,
    };
    setDraftButtons((prev) => [...prev, next]);
  };

  const handleCommitDraft = () => {
    const cleaned = draftButtons
      .map((b) => ({
        ...b,
        label: b.label.trim() || 'Destaque',
      }))
      .slice(0, 8);
    onSaveButtons?.(cleaned.length > 0 ? cleaned : DEFAULT_DMX_FLASH_BUTTONS);
    setEditing(false);
  };

  return (
    <section
      className={`rounded-xl border border-studio-border bg-studio-panel ${
        compact ? 'p-3' : 'p-4'
      }`}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Zap
              className={`h-3.5 w-3.5 shrink-0 ${
                activeButton ? 'text-amber-400' : 'text-blue-400'
              }`}
            />
            <h3 className={`${compact ? 'text-xs' : 'text-sm'} font-semibold text-studio-text`}>
              Destaques Rápidos
            </h3>
            <span className="text-[11px] text-studio-muted">
              · Segure e solte
            </span>
          </div>
          {activeButton && !blackout && (
            <p className="mt-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-300">
              Destaque ativo: {activeButton.label} — solte para voltar à luz anterior
            </p>
          )}
          {blackout && (
            <p className="mt-0.5 text-[11px] text-rose-500">
              Blackout ativo — desative o blackout para usar destaques
            </p>
          )}
        </div>

        {editable && onSaveButtons && (
          <div className="flex shrink-0 items-center gap-1.5">
            {editing ? (
              <>
                <button
                  type="button"
                  onClick={() => setDraftButtons(DEFAULT_DMX_FLASH_BUTTONS)}
                  className="flex h-7 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2 text-[11px] font-medium text-studio-muted hover:text-studio-text whitespace-nowrap"
                >
                  <RotateCcw className="h-3 w-3" />
                  Padrões
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftButtons(buttons);
                    setEditing(false);
                  }}
                  className="h-7 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-[11px] font-medium text-studio-body hover:text-studio-text whitespace-nowrap"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleCommitDraft}
                  className="flex h-7 items-center gap-1 rounded-lg bg-blue-600 px-2.5 text-[11px] font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
                >
                  <Check className="h-3 w-3" />
                  Salvar
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDraftButtons(buttons);
                  setEditing(true);
                }}
                className="flex h-7 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-[11px] font-medium text-studio-body hover:bg-studio-elevated hover:text-studio-text whitespace-nowrap"
              >
                <Pencil className="h-3 w-3" />
                Personalizar
              </button>
            )}
          </div>
        )}
      </div>

      {!editing ? (
        <div
          className={`grid gap-2 ${
            compact
              ? 'grid-cols-2 sm:grid-cols-3'
              : large
                ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
                : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
          }`}
        >
          {buttons.map((btn) => {
            const isActive = activeFlashId === btn.id && !blackout;
            const pct = Math.round((btn.dimmer / 255) * 100);
            const hasStrobe = (btn.strobe ?? 0) > 0;
            return (
              <button
                key={btn.id}
                type="button"
                disabled={blackout}
                onPointerDown={(e) => startHold(btn.id, e)}
                onPointerUp={(e) => endHold(btn.id, e)}
                onPointerCancel={(e) => endHold(btn.id, e)}
                onLostPointerCapture={() => endHold(btn.id)}
                onContextMenu={(e) => e.preventDefault()}
                onKeyDown={(e) => {
                  if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && !blackout) {
                    e.preventDefault();
                    heldIdRef.current = btn.id;
                    onHoldRef.current(btn.id);
                  }
                }}
                onKeyUp={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    endHold(btn.id);
                  }
                }}
                className={`relative flex flex-col justify-between overflow-hidden rounded-xl border text-left transition-colors touch-none select-none disabled:opacity-45 ${
                  large
                    ? 'min-h-[68px] px-3.5 py-3'
                    : compact
                      ? 'min-h-[50px] px-3 py-2.5'
                      : 'min-h-[56px] px-3 py-2.5'
                } ${
                  isActive
                    ? 'border-amber-400 bg-amber-500/15 text-studio-text'
                    : 'border-studio-border bg-studio-bg text-studio-text hover:bg-studio-surface active:border-amber-400'
                }`}
              >
                <span
                  className="absolute inset-x-0 top-0 h-1"
                  style={{ backgroundColor: btn.accentHex }}
                />
                <div className="flex items-center justify-between gap-1.5 pt-0.5">
                  <span
                    className={`truncate font-semibold ${
                      large ? 'text-sm' : 'text-xs'
                    }`}
                  >
                    {btn.label}
                  </span>
                  {isActive && (
                    <span className="shrink-0 font-mono text-[10px] font-bold uppercase text-amber-500 dark:text-amber-300">
                      ON
                    </span>
                  )}
                </div>
                <span className="mt-1 truncate font-mono text-[10px] text-studio-muted tabular-nums">
                  {scopeShortLabel(btn.targetScope)} · {pct}%
                  {hasStrobe ? ' · Strobe' : ''}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2.5">
          {draftButtons.map((btn) => {
            const hexVal = rgbToHex(btn.r, btn.g, btn.b);
            const pct = Math.round((btn.dimmer / 255) * 100);
            const strobeEnabled = (btn.strobe ?? 0) > 0;
            return (
              <div
                key={btn.id}
                className="space-y-2 rounded-lg border border-studio-border-subtle bg-studio-bg p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="color"
                    value={hexVal}
                    onChange={(e) => {
                      const rgb = hexToRgb(e.target.value);
                      updateDraftItem(btn.id, {
                        accentHex: e.target.value,
                        r: rgb.r,
                        g: rgb.g,
                        b: rgb.b,
                        w: rgb.r > 235 && rgb.g > 235 && rgb.b > 235 ? 255 : 0,
                      });
                    }}
                    aria-label={`Cor de ${btn.label}`}
                    className="h-8 w-8 shrink-0 cursor-pointer rounded border border-studio-border bg-transparent p-0.5"
                  />
                  <input
                    type="text"
                    value={btn.label}
                    onChange={(e) => updateDraftItem(btn.id, { label: e.target.value })}
                    placeholder="Nome do botão"
                    className="h-8 min-w-[140px] flex-1 rounded-lg border border-studio-border bg-studio-panel px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  />
                  <select
                    value={btn.targetScope}
                    onChange={(e) => updateDraftItem(btn.id, { targetScope: e.target.value })}
                    aria-label={`Setor de ${btn.label}`}
                    className="h-8 rounded-lg border border-studio-border bg-studio-panel px-2 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  >
                    {availableScopes.map((sc) => (
                      <option key={sc.key} value={sc.key}>
                        {sc.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftButtons((prev) =>
                        prev.length > 1 ? prev.filter((item) => item.id !== btn.id) : prev
                      )
                    }
                    disabled={draftButtons.length <= 1}
                    title="Remover destaque"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-panel text-studio-muted hover:text-rose-400 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-studio-muted">
                  <div className="flex items-center gap-1">
                    {QUICK_FLASH_SWATCHES.map((sw) => (
                      <button
                        key={sw.label}
                        type="button"
                        title={sw.label}
                        onClick={() =>
                          updateDraftItem(btn.id, {
                            accentHex: sw.hex,
                            r: sw.r,
                            g: sw.g,
                            b: sw.b,
                            w: sw.w,
                          })
                        }
                        className="h-4 w-4 rounded-full border border-white/25 transition-transform hover:scale-110"
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>

                  <label className="flex items-center gap-1.5">
                    <span>Brilho</span>
                    <input
                      type="range"
                      min={20}
                      max={100}
                      value={pct}
                      onChange={(e) =>
                        updateDraftItem(btn.id, {
                          dimmer: Math.round((Number(e.target.value) / 100) * 255),
                        })
                      }
                      className="w-20 cursor-pointer accent-blue-500"
                    />
                    <span className="w-8 font-mono text-studio-text tabular-nums">{pct}%</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={strobeEnabled}
                      onChange={(e) =>
                        updateDraftItem(btn.id, { strobe: e.target.checked ? 145 : 0 })
                      }
                      className="h-3.5 w-3.5 accent-blue-600"
                    />
                    <span>Strobe</span>
                  </label>

                  <label className="flex items-center gap-1">
                    <span>Volta</span>
                    <select
                      value={btn.fadeOutSeconds}
                      onChange={(e) =>
                        updateDraftItem(btn.id, { fadeOutSeconds: Number(e.target.value) })
                      }
                      className="h-6 rounded border border-studio-border bg-studio-panel px-1.5 font-mono text-[11px] text-studio-text"
                    >
                      <option value={0.1}>0.1s</option>
                      <option value={0.3}>0.3s</option>
                      <option value={0.5}>0.5s</option>
                      <option value={1}>1.0s</option>
                      <option value={1.5}>1.5s</option>
                    </select>
                  </label>
                </div>
              </div>
            );
          })}

          {draftButtons.length < 8 && (
            <button
              type="button"
              onClick={handleAddDraft}
              className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-studio-border text-xs font-medium text-studio-muted hover:border-blue-500/60 hover:text-studio-text"
            >
              <Plus className="h-3.5 w-3.5" />
              Adicionar destaque rápido
            </button>
          )}
        </div>
      )}
    </section>
  );
}
