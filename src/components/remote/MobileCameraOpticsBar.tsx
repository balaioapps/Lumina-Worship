import { useEffect, useMemo, useState } from 'react';
import { Focus, RotateCcw, SunMedium, ZoomIn } from 'lucide-react';
import type {
  MobileCameraCapabilities,
  MobileCameraOpticsValues,
} from '../../hooks/useMobileCameraOptics';

type OpticsTab = 'zoom' | 'focus' | 'exposure';

interface MobileCameraOpticsBarProps {
  capabilities: MobileCameraCapabilities;
  values: MobileCameraOpticsValues;
  onChangeZoom: (zoom: number) => void;
  onChangeFocusMode: (mode: 'auto' | 'manual') => void;
  onChangeFocusDistance: (distance: number) => void;
  onChangeExposure: (ev: number) => void;
}

export function MobileCameraOpticsBar({
  capabilities,
  values,
  onChangeZoom,
  onChangeFocusMode,
  onChangeFocusDistance,
  onChangeExposure,
}: MobileCameraOpticsBarProps) {
  const availableTabs = useMemo(() => {
    const list: Array<{ key: OpticsTab; label: string; icon: typeof ZoomIn }> = [];
    if (capabilities.zoom) list.push({ key: 'zoom', label: 'Zoom', icon: ZoomIn });
    if (capabilities.focus) list.push({ key: 'focus', label: 'Foco', icon: Focus });
    if (capabilities.exposure) list.push({ key: 'exposure', label: 'Brilho', icon: SunMedium });
    return list;
  }, [capabilities.zoom, capabilities.focus, capabilities.exposure]);

  const [activeTab, setActiveTab] = useState<OpticsTab>('zoom');

  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.some((t) => t.key === activeTab)) {
      setActiveTab(availableTabs[0].key);
    }
  }, [availableTabs, activeTab]);

  const zoomPresets = useMemo(() => {
    const z = capabilities.zoom;
    if (!z) return [];
    const candidates: number[] = [];
    if (z.min < 0.92) {
      candidates.push(Number(z.min.toFixed(1)));
    }
    for (const step of [1, 1.5, 2, 3, 5]) {
      if (step >= z.min - 0.02 && step <= z.max + 0.02) {
        candidates.push(Math.min(z.max, Math.max(z.min, step)));
      }
    }
    if (candidates.length < 2 && z.max > z.min) {
      candidates.push(Number(((z.min + z.max) / 2).toFixed(1)));
      candidates.push(Number(z.max.toFixed(1)));
    }
    return Array.from(new Set(candidates.map((n) => Number(n.toFixed(1))))).slice(0, 5);
  }, [capabilities.zoom]);

  if (availableTabs.length === 0) return null;

  const currentTab: OpticsTab = availableTabs.some((t) => t.key === activeTab)
    ? activeTab
    : availableTabs[0].key;

  const formatEv = (ev: number) => `${ev > 0 ? '+' : ''}${ev.toFixed(1)} EV`;

  const focusPercent = capabilities.focus?.distance
    ? Math.round(
        ((values.focusDistance - capabilities.focus.distance.min) /
          Math.max(0.0001, capabilities.focus.distance.max - capabilities.focus.distance.min)) *
          100
      )
    : 0;

  return (
    <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-surface p-3.5">
      {/* Header / Tab Switcher */}
      <div className="flex items-center justify-between gap-2">
        {availableTabs.length > 1 ? (
          <div className="flex items-center gap-1 rounded-xl bg-studio-bg p-1">
            {availableTabs.map(({ key, label, icon: Icon }) => {
              const selected = currentTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors shrink-0 ${
                    selected
                      ? 'bg-pink-600 text-white shadow-sm'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-studio-text">
            {(() => {
              const OnlyIcon = availableTabs[0].icon;
              return <OnlyIcon className="h-3.5 w-3.5 text-pink-500" />;
            })()}
            {availableTabs[0].label}
          </span>
        )}

        {/* Unboxed tabular numeric readout */}
        <span className="font-mono text-xs font-semibold text-studio-text tabular-nums">
          {currentTab === 'zoom' && capabilities.zoom
            ? `${values.zoom.toFixed(1)}×`
            : currentTab === 'focus'
              ? values.focusMode === 'manual'
                ? capabilities.focus?.distance
                  ? `Manual · ${focusPercent}%`
                  : 'Manual'
                : 'Auto'
              : formatEv(values.exposure)}
        </span>
      </div>

      {/* Active Control Body */}
      {currentTab === 'zoom' && capabilities.zoom && (
        <div className="space-y-2.5">
          {zoomPresets.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {zoomPresets.map((preset) => {
                const isClose = Math.abs(values.zoom - preset) <= 0.12;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChangeZoom(preset)}
                    className={`flex min-h-[40px] flex-1 items-center justify-center whitespace-nowrap rounded-xl border px-2 font-mono text-xs font-semibold tabular-nums transition-colors ${
                      isClose
                        ? 'border-pink-500 bg-pink-500/15 text-pink-700 dark:text-pink-300'
                        : 'border-studio-border bg-studio-bg text-studio-body hover:text-studio-text'
                    }`}
                  >
                    {preset.toFixed(preset % 1 === 0 ? 0 : 1)}×
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex h-10 items-center gap-2.5">
            <span className="w-9 font-mono text-[11px] text-studio-muted tabular-nums">
              {capabilities.zoom.min.toFixed(1)}×
            </span>
            <input
              type="range"
              aria-label="Zoom da câmera"
              min={capabilities.zoom.min}
              max={capabilities.zoom.max}
              step={capabilities.zoom.step}
              value={values.zoom}
              onChange={(e) => onChangeZoom(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-pink-500"
            />
            <span className="w-9 text-right font-mono text-[11px] text-studio-muted tabular-nums">
              {capabilities.zoom.max.toFixed(1)}×
            </span>
          </div>
        </div>
      )}

      {currentTab === 'focus' && capabilities.focus && (
        <div className="space-y-2.5">
          {capabilities.focus.autoMode && capabilities.focus.supportsManual && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeFocusMode('auto')}
                className={`flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-xl border text-xs font-semibold transition-colors ${
                  values.focusMode === 'auto'
                    ? 'border-pink-500 bg-pink-500/15 text-pink-700 dark:text-pink-300'
                    : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                }`}
              >
                Foco Automático
              </button>
              <button
                type="button"
                onClick={() => onChangeFocusMode('manual')}
                className={`flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-xl border text-xs font-semibold transition-colors ${
                  values.focusMode === 'manual'
                    ? 'border-pink-500 bg-pink-500/15 text-pink-700 dark:text-pink-300'
                    : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                }`}
              >
                Foco Manual
              </button>
            </div>
          )}

          {capabilities.focus.distance && values.focusMode === 'manual' && (
            <div className="flex h-10 items-center gap-2.5">
              <span className="whitespace-nowrap text-[11px] text-studio-muted">Perto</span>
              <input
                type="range"
                aria-label="Distância focal manual"
                min={capabilities.focus.distance.min}
                max={capabilities.focus.distance.max}
                step={capabilities.focus.distance.step}
                value={values.focusDistance}
                onChange={(e) => onChangeFocusDistance(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-pink-500"
              />
              <span className="whitespace-nowrap text-[11px] text-studio-muted">Infinito</span>
            </div>
          )}
        </div>
      )}

      {currentTab === 'exposure' && capabilities.exposure && (
        <div className="flex h-10 items-center gap-2.5">
          <span className="w-10 font-mono text-[11px] text-studio-muted tabular-nums">
            {capabilities.exposure.min.toFixed(1)}
          </span>
          <input
            type="range"
            aria-label="Brilho / exposição"
            min={capabilities.exposure.min}
            max={capabilities.exposure.max}
            step={capabilities.exposure.step}
            value={values.exposure}
            onChange={(e) => onChangeExposure(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-pink-500"
          />
          <span className="w-10 text-right font-mono text-[11px] text-studio-muted tabular-nums">
            +{capabilities.exposure.max.toFixed(1)}
          </span>
          {Math.abs(values.exposure) > 0.05 && (
            <button
              type="button"
              onClick={() => onChangeExposure(0)}
              title="Restaurar brilho padrão"
              className="flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-lg border border-studio-border bg-studio-bg px-2.5 text-[11px] font-medium text-studio-body hover:text-studio-text shrink-0"
            >
              <RotateCcw className="h-3 w-3" />
              0
            </button>
          )}
        </div>
      )}
    </div>
  );
}
