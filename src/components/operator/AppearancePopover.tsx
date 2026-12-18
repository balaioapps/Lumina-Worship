import { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  PanelLeft,
  PanelRight,
  RotateCcw,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import type { UiPreferences, UiZoomLevel } from '../../hooks/useUiPreferences';

interface AppearancePopoverProps {
  prefs: UiPreferences;
  isFullscreen: boolean;
  onUpdatePrefs: (patch: Partial<UiPreferences>) => void;
  onResetLayout: () => void;
  onToggleFullscreen: () => void;
}

const ZOOM_OPTIONS: { value: UiZoomLevel; label: string; hint: string }[] = [
  { value: 85, label: '85%', hint: 'Compacto' },
  { value: 95, label: '95%', hint: 'Notebook' },
  { value: 100, label: '100%', hint: 'Padrão' },
  { value: 110, label: '110%', hint: 'Grande' },
];

export function AppearancePopover({
  prefs,
  isFullscreen,
  onUpdatePrefs,
  onResetLayout,
  onToggleFullscreen,
}: AppearancePopoverProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Aparência, Tema Claro/Escuro, Zoom e Espaço da Tela"
        aria-expanded={open}
        className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
          open
            ? 'border-blue-500/60 bg-blue-600/15 text-blue-700 dark:text-blue-200'
            : 'border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated hover:text-studio-text'
        }`}
      >
        {prefs.theme === 'dark' ? (
          <Moon className="h-3.5 w-3.5 text-blue-500 dark:text-blue-400" />
        ) : (
          <Sun className="h-3.5 w-3.5 text-amber-500" />
        )}
        <SlidersHorizontal className="h-3.5 w-3.5 text-studio-muted" />
        <span className="hidden xl:inline">Tela</span>
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-76 rounded-xl border border-studio-border bg-studio-surface p-4 shadow-2xl">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-bold text-studio-text">Aparência e Espaço da Tela</span>
            <button
              type="button"
              onClick={onResetLayout}
              className="flex items-center gap-1 text-[11px] font-medium text-studio-muted transition-colors hover:text-studio-text"
            >
              <RotateCcw className="h-3 w-3" />
              Restaurar
            </button>
          </div>

          {/* Theme Switcher */}
          <div className="mb-3.5">
            <div className="mb-1.5 text-[11px] font-medium text-studio-muted">
              Tema do Painel (Telão permanece escuro)
            </div>
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-studio-elevated p-1">
              <button
                type="button"
                onClick={() => onUpdatePrefs({ theme: 'dark' })}
                className={`flex h-8 items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors ${
                  prefs.theme === 'dark'
                    ? 'bg-studio-surface text-studio-text shadow-sm'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                <Moon className="h-3.5 w-3.5 text-blue-400" />
                Escuro
              </button>
              <button
                type="button"
                onClick={() => onUpdatePrefs({ theme: 'light' })}
                className={`flex h-8 items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors ${
                  prefs.theme === 'light'
                    ? 'bg-studio-surface text-studio-text shadow-sm'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                Claro
              </button>
            </div>
          </div>

          {/* UI Zoom Scale */}
          <div className="mb-3.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-medium text-studio-muted">Zoom da Interface</span>
              <span className="font-mono font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                {prefs.uiZoom}%
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1 rounded-lg bg-studio-elevated p-1">
              {ZOOM_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdatePrefs({ uiZoom: opt.value })}
                  title={`Escala ${opt.label} (${opt.hint})`}
                  className={`flex flex-col items-center justify-center rounded-md py-1.5 text-center transition-colors ${
                    prefs.uiZoom === opt.value
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-studio-body hover:bg-studio-hover hover:text-studio-text'
                  }`}
                >
                  <span className="font-mono text-[11px] font-bold tabular-nums">{opt.label}</span>
                  <span
                    className={`text-[9px] leading-tight ${
                      prefs.uiZoom === opt.value ? 'text-blue-100' : 'text-studio-muted'
                    }`}
                  >
                    {opt.hint}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Panels & Laptop Ergonomics */}
          <div className="space-y-1.5 border-t border-studio-border pt-3">
            <div className="mb-1 text-[11px] font-medium text-studio-muted">
              Painéis (arraste as divisórias para ajustar)
            </div>

            <button
              type="button"
              onClick={() => onUpdatePrefs({ leftCollapsed: !prefs.leftCollapsed })}
              className="flex h-8 w-full items-center justify-between rounded-lg px-2.5 text-xs text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text"
            >
              <span className="flex items-center gap-2">
                <PanelLeft className="h-3.5 w-3.5 text-studio-muted" />
                Menu Lateral Esquerdo
              </span>
              <span className="font-mono text-[11px] font-semibold text-studio-muted">
                {prefs.leftCollapsed ? 'Recolhido' : 'Visível'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onUpdatePrefs({ rightCollapsed: !prefs.rightCollapsed })}
              className="flex h-8 w-full items-center justify-between rounded-lg px-2.5 text-xs text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text"
            >
              <span className="flex items-center gap-2">
                <PanelRight className="h-3.5 w-3.5 text-studio-muted" />
                Monitor do Projetor
              </span>
              <span className="font-mono text-[11px] font-semibold text-studio-muted">
                {prefs.rightCollapsed ? 'Oculto' : 'Visível'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onUpdatePrefs({ compactMonitor: !prefs.compactMonitor })}
              className="flex h-8 w-full items-center justify-between rounded-lg px-2.5 text-xs text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text"
            >
              <span className="flex items-center gap-2">
                <Monitor className="h-3.5 w-3.5 text-studio-muted" />
                Prévia Compacta (Notebook)
              </span>
              <span
                className={`font-mono text-[11px] font-semibold ${
                  prefs.compactMonitor
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-studio-muted'
                }`}
              >
                {prefs.compactMonitor ? 'Ativa' : 'Normal'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onToggleFullscreen();
                setOpen(false);
              }}
              className="flex h-8 w-full items-center justify-between rounded-lg px-2.5 text-xs text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text"
            >
              <span className="flex items-center gap-2">
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5 text-blue-500" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5 text-blue-500" />
                )}
                {isFullscreen ? 'Sair da Tela Cheia' : 'Janela em Tela Cheia'}
              </span>
              <kbd className="font-mono text-[10px] text-studio-muted">F11</kbd>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
