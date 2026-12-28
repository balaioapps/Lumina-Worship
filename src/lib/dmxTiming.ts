import type { DmxAutoCycleConfig, DmxChase, DmxChaseDirection } from '../types/worship';

export const DEFAULT_CHASE_TRANSITION_SECONDS = 1.5;

export const DIRECTION_OPTIONS: Array<{ id: DmxChaseDirection; label: string }> = [
  { id: 'normal', label: 'Ida' },
  { id: 'reverse', label: 'Volta' },
  { id: 'bounce', label: 'Vai e volta' },
];

export const CHASE_CYCLE_PRESETS = [1, 2, 4, 8, 15];
export const CHASE_HOLD_PRESETS = [0, 1, 2, 4, 8];
export const CHASE_TRANSITION_PRESETS = [0, 0.8, 1.5, 2.5, 4, 6];
export const SCENE_FADE_PRESETS = [0, 0.8, 1.5, 2.5, 4];
export const AUTO_CYCLE_INTERVAL_PRESETS = [5, 10, 15, 30, 60];

export const DEFAULT_AUTO_CYCLE: DmxAutoCycleConfig = {
  enabled: false,
  mode: 'scenes',
  intervalSeconds: 15,
  itemIds: [],
  paused: false,
  nextSwitchAt: null,
};

export function clampCycleSeconds(value: number): number {
  if (!Number.isFinite(value)) return 4;
  return Math.max(0.3, Math.min(60, Math.round(value * 10) / 10));
}

export function clampHoldSeconds(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(30, Math.round(value * 10) / 10));
}

export function clampTransitionSeconds(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_CHASE_TRANSITION_SECONDS;
  return Math.max(0, Math.min(6, Math.round(value * 10) / 10));
}

export function clampBrightnessRange(minVal: number | undefined, maxVal: number | undefined): {
  minBrightness: number;
  maxBrightness: number;
} {
  const rawMax = typeof maxVal === 'number' && Number.isFinite(maxVal) ? maxVal : 100;
  const maxBrightness = Math.max(0, Math.min(100, Math.round(rawMax)));
  const rawMin = typeof minVal === 'number' && Number.isFinite(minVal) ? minVal : 20;
  const minBrightness = Math.max(0, Math.min(maxBrightness, Math.round(rawMin)));
  return { minBrightness, maxBrightness };
}

export function normalizeChaseDirection(raw: unknown): DmxChaseDirection {
  if (raw === 'reverse' || raw === 'bounce') return raw;
  return 'normal';
}

export function secondsToBpm(seconds: number): number {
  const sec = Math.max(0.25, Number.isFinite(seconds) ? seconds : 4);
  return Math.max(1, Math.min(240, Math.round(60 / sec)));
}

export function bpmToSeconds(bpm: number): number {
  const safeBpm = Math.max(1, Math.min(240, Number.isFinite(bpm) && bpm > 0 ? bpm : 15));
  return clampCycleSeconds(60 / safeBpm);
}

/**
 * Resolves all timing/brightness/direction properties for a chase,
 * migrating legacy BPM-only records cleanly to seconds.
 */
export function resolveChaseTiming(chase: Partial<DmxChase>): {
  cycleSeconds: number;
  holdSeconds: number;
  minBrightness: number;
  maxBrightness: number;
  direction: DmxChaseDirection;
  speedBpm: number;
} {
  const cycleSeconds =
    typeof chase.cycleSeconds === 'number' && Number.isFinite(chase.cycleSeconds) && chase.cycleSeconds > 0
      ? clampCycleSeconds(chase.cycleSeconds)
      : typeof chase.speedBpm === 'number' && Number.isFinite(chase.speedBpm) && chase.speedBpm > 0
        ? clampCycleSeconds(60 / chase.speedBpm)
        : 4;
  const holdSeconds =
    typeof chase.holdSeconds === 'number' && Number.isFinite(chase.holdSeconds)
      ? clampHoldSeconds(chase.holdSeconds)
      : 0;
  const { minBrightness, maxBrightness } = clampBrightnessRange(
    chase.minBrightness,
    chase.maxBrightness
  );
  const direction = normalizeChaseDirection(chase.direction);
  const speedBpm =
    typeof chase.speedBpm === 'number' && Number.isFinite(chase.speedBpm) && chase.speedBpm > 0
      ? Math.round(chase.speedBpm)
      : secondsToBpm(cycleSeconds);

  return {
    cycleSeconds,
    holdSeconds,
    minBrightness,
    maxBrightness,
    direction,
    speedBpm,
  };
}

export function formatSecondsPt(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const rounded = Math.round(safe * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1).replace('.', ',')}s`;
}

export function formatDirectionLabel(direction: DmxChaseDirection): string {
  if (direction === 'reverse') return 'Volta';
  if (direction === 'bounce') return 'Vai e volta';
  return 'Ida';
}

export function normalizeAutoCycle(raw: unknown): DmxAutoCycleConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_AUTO_CYCLE };
  }
  const obj = raw as Partial<DmxAutoCycleConfig>;
  return {
    enabled: Boolean(obj.enabled),
    mode: obj.mode === 'chases' ? 'chases' : 'scenes',
    intervalSeconds:
      typeof obj.intervalSeconds === 'number' && Number.isFinite(obj.intervalSeconds)
        ? Math.max(2, Math.min(300, Math.round(obj.intervalSeconds)))
        : DEFAULT_AUTO_CYCLE.intervalSeconds,
    itemIds: Array.isArray(obj.itemIds)
      ? obj.itemIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : [],
    paused: Boolean(obj.paused),
    nextSwitchAt: typeof obj.nextSwitchAt === 'number' ? obj.nextSwitchAt : null,
  };
}

/**
 * Computes a smooth hold-and-fade phase inside a repeating [0..1) cycle.
 * During `holdRatio` of each half/segment, the value plateaus smoothly on the color/peak;
 * during the remaining fraction it eases with a smoothstep curve to the next state.
 */
export function applyHoldEase01(rawPhase: number, holdRatio: number): number {
  const u = ((rawPhase % 1) + 1) % 1;
  const h = Math.max(0, Math.min(0.85, holdRatio));
  if (h <= 0.001) return u;
  const move = 1 - h;
  if (u < h) return 0;
  const t = (u - h) / move;
  return t * t * (3 - 2 * t);
}

/**
 * Maps a continuous monotonic phase to an ordered wave progress taking direction into account.
 * For `bounce`, oscillates smoothly back and forth between 0 and 1.
 */
export function resolveDirectionalProgress(
  phaseCycles: number,
  direction: DmxChaseDirection
): number {
  if (direction === 'reverse') {
    return -phaseCycles;
  }
  if (direction === 'bounce') {
    const tri = ((phaseCycles * 0.5) % 1 + 1) % 1;
    const ping = tri < 0.5 ? tri * 2 : 2 - tri * 2;
    return ping;
  }
  return phaseCycles;
}
