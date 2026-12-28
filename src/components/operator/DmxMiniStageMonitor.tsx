import { memo, useMemo } from 'react';
import { ChevronDown, ChevronUp, EyeOff, Lightbulb } from 'lucide-react';
import { DMX_PROFILE_CHANNEL_COUNT } from '../../data/defaultDmx';
import { getDmxScopeDisplayName, resolveDmxScopeZoneIds } from '../../lib/dmxScopes';
import {
  resolveZoneCalibration,
  type DmxDriverRuntimeState,
  type ResolvedZoneCalibration,
} from '../../lib/dmxUsbDriver';
import type { DmxLightingConfig, DmxRgbwValues, DmxZone } from '../../types/worship';

export interface DmxMiniStageMonitorProps {
  config: DmxLightingConfig;
  runtime: DmxDriverRuntimeState;
  visible: boolean;
  onToggleVisible: () => void;
  selectedScope: string; // 'all' | 'group:<name>' | <zoneId>
  onSelectScope: (scope: string) => void;
  onTriggerScene: (sceneId: string) => void;
  onToggleBlackout: () => void;
  onOpenConsole?: () => void;
}

export function formatLedVisual(
  vals: DmxRgbwValues,
  isOff: boolean,
  cal?: ResolvedZoneCalibration
): { cssColor: string; pct: number } {
  if (isOff || vals.dimmer <= 0) {
    return { cssColor: 'rgb(28, 34, 46)', pct: 0 };
  }
  const factor = vals.dimmer / 255;
  const calR = cal ? cal.r : 1;
  const calG = cal ? cal.g : 1;
  const calB = cal ? cal.b : 1;
  const r = Math.min(255, Math.round((vals.r * calR + vals.w * calR * 0.85) * factor));
  const g = Math.min(255, Math.round((vals.g * calG + vals.w * calG * 0.82) * factor));
  const b = Math.min(255, Math.round((vals.b * calB + vals.w * calB * 0.72) * factor));
  return {
    cssColor: `rgb(${r}, ${g}, ${b})`,
    pct: Math.round(factor * 100),
  };
}

function channelRangeLabel(zone: DmxZone): string {
  const count = DMX_PROFILE_CHANNEL_COUNT[zone.profile] ?? 5;
  const start = zone.startAddress;
  const end = Math.min(512, start + count - 1);
  return `CH ${start}–${end}`;
}

/**
 * Computes normalized (x, y) coordinates (0..1) inside the U-stage diagram.
 * Uses imported LuzDMX coordinates when present; otherwise lays out fixtures
 * automatically in a clean U shape (Fundo top, Laterais left/right, Altar bottom).
 */
export function computeUStagePositions(zones: DmxZone[]): Map<string, { x: number; y: number }> {
  const map = new Map<string, { x: number; y: number }>();
  const back: DmxZone[] = [];
  const left: DmxZone[] = [];
  const right: DmxZone[] = [];
  const altar: DmxZone[] = [];
  const other: DmxZone[] = [];

  for (const z of zones) {
    if (z.position && Number.isFinite(z.position.x) && Number.isFinite(z.position.y)) {
      map.set(z.id, {
        x: Math.max(0.07, Math.min(0.93, z.position.x)),
        y: Math.max(0.14, Math.min(0.86, z.position.y)),
      });
      continue;
    }

    const sz = (z.stageZone ?? '').toUpperCase();
    const grp = (z.group ?? '').toLowerCase();
    const name = z.name.toLowerCase();

    if (sz === 'ALTAR' || grp.includes('altar') || name.includes('altar') || name.includes('frente') || name.includes('púlpito') || name.includes('pulpito')) {
      altar.push(z);
    } else if (sz === 'BACK' || grp.includes('fundo') || name.includes('fundo') || name.includes('back')) {
      back.push(z);
    } else if (sz === 'LEFT_SIDE' || name.includes('esq') || name.includes('left')) {
      left.push(z);
    } else if (sz === 'RIGHT_SIDE' || name.includes('dir') || name.includes('right')) {
      right.push(z);
    } else if (grp.includes('lateral') || grp.includes('laterais') || name.includes('lateral')) {
      if (left.length <= right.length) left.push(z);
      else right.push(z);
    } else {
      other.push(z);
    }
  }

  // Distribute uncategorized fixtures evenly across top/sides/bottom so U always looks balanced
  if (other.length > 0) {
    other.forEach((z, idx) => {
      if (back.length === 0 && altar.length === 0 && left.length === 0 && right.length === 0) {
        const pct = other.length === 1 ? 0.5 : 0.16 + (idx / (other.length - 1)) * 0.68;
        map.set(z.id, { x: pct, y: 0.5 });
      } else {
        altar.push(z);
      }
    });
  }

  const placeRow = (list: DmxZone[], y: number, minX: number, maxX: number) => {
    list.forEach((z, idx) => {
      const x = list.length === 1 ? 0.5 : minX + (idx / (list.length - 1)) * (maxX - minX);
      map.set(z.id, { x, y });
    });
  };

  const placeCol = (list: DmxZone[], x: number, minY: number, maxY: number) => {
    list.forEach((z, idx) => {
      const y = list.length === 1 ? 0.5 : minY + (idx / (list.length - 1)) * (maxY - minY);
      map.set(z.id, { x, y });
    });
  };

  placeRow(back, 0.16, 0.22, 0.78);
  placeRow(altar, 0.84, 0.24, 0.76);
  placeCol(left, 0.1, 0.3, 0.72);
  placeCol(right, 0.9, 0.3, 0.72);

  return map;
}

export const DmxMiniStageMonitor = memo(function DmxMiniStageMonitor({
  config,
  runtime,
  visible,
  onToggleVisible,
  selectedScope,
  onSelectScope,
  onTriggerScene,
  onToggleBlackout,
  onOpenConsole,
}: DmxMiniStageMonitorProps) {
  const calibration = config.rgbCalibration ?? { r: 255, g: 255, b: 255, w: 255 };
  const positions = useMemo(() => computeUStagePositions(config.zones), [config.zones]);
  const activeScene = config.scenes.find((s) => s.id === config.activeSceneId);
  const activeChase = config.activeChaseId
    ? config.chases.find((c) => c.id === config.activeChaseId && c.active) ?? null
    : null;

  const selectedZone = useMemo(() => {
    if (selectedScope === 'all' || selectedScope.startsWith('group:')) return null;
    return config.zones.find((z) => z.id === selectedScope) ?? null;
  }, [config.zones, selectedScope]);

  const selectedGroupName = selectedScope.startsWith('group:')
    ? getDmxScopeDisplayName(selectedScope)
    : null;

  const highlightedZoneIds = useMemo(
    () =>
      selectedScope === 'all'
        ? new Set<string>()
        : new Set(resolveDmxScopeZoneIds(config.zones, selectedScope, false)),
    [config.zones, selectedScope]
  );

  return (
    <div className="border-b border-studio-border bg-studio-panel px-3 py-2">
      {/* Compact Header with Hide/Show toggle */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenConsole}
          title="Abrir console completo de Iluminação DMX"
          className="flex min-w-0 items-center gap-1.5 text-left text-[11px] font-semibold text-studio-text transition-colors hover:text-blue-600 dark:hover:text-blue-400"
        >
          <Lightbulb className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
          <span className="truncate">Palco DMX</span>
          <span className="truncate font-normal text-studio-muted">
            ·{' '}
            {config.blackout
              ? 'Blackout'
              : activeChase
                ? `${activeChase.name}${config.chasePaused ? ' (Pausado)' : ''}`
                : activeScene?.name ?? 'Manual'}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onToggleBlackout}
            title={config.blackout ? 'Desativar blackout das luzes' : 'Apagar luzes do palco (Blackout)'}
            className={`flex h-6 items-center gap-1 rounded border px-1.5 text-[10px] font-semibold transition-colors whitespace-nowrap ${
              config.blackout
                ? 'border-rose-500 bg-rose-600 text-white'
                : 'border-studio-border bg-studio-surface text-studio-body hover:border-rose-500/50 hover:text-rose-600 dark:hover:text-rose-300'
            }`}
          >
            <EyeOff className="h-3 w-3" />
            {config.blackout ? 'Apagado' : 'Apagar'}
          </button>
          <button
            type="button"
            onClick={onToggleVisible}
            title={visible ? 'Ocultar monitor do palco' : 'Mostrar monitor do palco'}
            aria-label={visible ? 'Ocultar monitor do palco' : 'Mostrar monitor do palco'}
            className="flex h-6 items-center gap-0.5 rounded border border-studio-border bg-studio-surface px-1.5 text-[10px] font-medium text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text whitespace-nowrap"
          >
            {visible ? (
              <>
                <ChevronUp className="h-3 w-3" />
                Ocultar
              </>
            ) : (
              <>
                <ChevronDown className="h-3 w-3" />
                Mostrar
              </>
            )}
          </button>
        </div>
      </div>

      {visible && (
        <div className="mt-2 space-y-2">
          {/* Compact Dark U-Stage Map (stays dark even in light mode for accurate RGB glow) */}
          <div
            className="relative h-[116px] w-full overflow-hidden rounded-lg border border-slate-800 bg-[#0B1018]"
            onClick={() => {
              if (selectedScope !== 'all') onSelectScope('all');
            }}
          >
            {/* Subtle U-stage architecture outline */}
            <svg
              viewBox="0 0 240 116"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
            >
              <path
                d="M 24 88 L 24 18 L 216 18 L 216 88"
                fill="none"
                stroke="#475569"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <line
                x1="48"
                y1="96"
                x2="192"
                y2="96"
                stroke="#334155"
                strokeWidth="1.25"
              />
            </svg>

            {/* Quiet spatial labels */}
            <span className="pointer-events-none absolute left-1/2 top-1 -translate-x-1/2 text-[9px] font-medium tracking-wider text-slate-500">
              FUNDO
            </span>
            <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] font-medium tracking-wider text-slate-500">
              ALTAR
            </span>

            {/* Individual compact PAR LED nodes */}
            {config.zones.map((zone) => {
              const pos = positions.get(zone.id) ?? { x: 0.5, y: 0.5 };
              const rendered = runtime.renderedZones[zone.id];
              const live = rendered ??
                config.liveValues[zone.id] ?? { dimmer: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
              const visualCal = rendered
                ? undefined
                : resolveZoneCalibration(zone, calibration, config.groupCalibrations);
              const visual = formatLedVisual(live, config.blackout || !zone.enabled, visualCal);

              const isDirectlySelected = selectedScope === zone.id;
              const isHighlighted = highlightedZoneIds.has(zone.id);

              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectScope(isDirectlySelected ? 'all' : zone.id);
                  }}
                  title={`${zone.name} (${channelRangeLabel(zone)}) · ${zone.enabled ? `${visual.pct}%` : 'Inativa'}${zone.group ? ` · ${zone.group}` : ''}`}
                  aria-label={`${zone.name} ${visual.pct}%`}
                  style={{
                    left: `${(pos.x * 100).toFixed(1)}%`,
                    top: `${(pos.y * 100).toFixed(1)}%`,
                    backgroundColor: visual.cssColor,
                    boxShadow:
                      visual.pct > 6
                        ? `0 0 11px ${visual.cssColor}`
                        : 'inset 0 0 4px rgba(0,0,0,0.7)',
                  }}
                  className={`absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border transition-transform hover:scale-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                    isHighlighted
                      ? 'scale-125 border-white ring-2 ring-blue-400/90'
                      : 'border-white/35'
                  } ${!zone.enabled ? 'opacity-35' : ''}`}
                />
              );
            })}

            {/* Tiny selection / master readout */}
            <div className="pointer-events-none absolute bottom-1 right-2 font-mono text-[9px] text-slate-400 tabular-nums">
              {Math.round((config.masterDimmer / 255) * 100)}%
            </div>
            {(selectedZone || selectedGroupName) && (
              <div className="pointer-events-none absolute bottom-1 left-2 max-w-[115px] truncate text-[9px] font-medium text-blue-300">
                {selectedZone ? selectedZone.name : `Grupo: ${selectedGroupName}`}
              </div>
            )}
          </div>

          {/* 1-Click Quick Scene Buttons */}
          {config.scenes.length > 0 && (
            <div className="grid grid-cols-2 gap-1.5">
              {config.scenes.slice(0, 8).map((scene) => {
                const isActive =
                  config.activeSceneId === scene.id && !config.blackout && !config.activeChaseId;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => onTriggerScene(scene.id)}
                    title={`Ativar cena ${scene.name}`}
                    className={`flex h-7 items-center gap-1.5 rounded-md border px-2 text-left text-[11px] font-medium transition-colors ${
                      isActive
                        ? 'border-blue-500/70 bg-blue-600/15 text-blue-800 dark:text-blue-200 font-semibold'
                        : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated hover:text-studio-text'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/20"
                      style={{ backgroundColor: scene.accentHex }}
                    />
                    <span className="truncate">{scene.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
