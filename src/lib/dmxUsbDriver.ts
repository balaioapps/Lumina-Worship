import { DEFAULT_DMX_FLASH_BUTTONS, DMX_PROFILE_CHANNEL_COUNT } from '../data/defaultDmx';
import { resolveDmxScopeZones } from './dmxScopes';
import {
  applyHoldEase01,
  clampTransitionSeconds,
  resolveChaseTiming,
  resolveDirectionalProgress,
} from './dmxTiming';
import type {
  DmxCalibrationMultipliers,
  DmxChase,
  DmxDriverMode,
  DmxFlashButton,
  DmxGroupCalibration,
  DmxLightingConfig,
  DmxRgbwValues,
  DmxZone,
} from '../types/worship';

export interface SerialPortLike {
  open: (options: {
    baudRate: number;
    dataBits?: 7 | 8;
    stopBits?: 1 | 2;
    parity?: 'none' | 'even' | 'odd';
    flowControl?: 'none' | 'hardware';
    bufferSize?: number;
  }) => Promise<void>;
  close: () => Promise<void>;
  setSignals?: (signals: { break?: boolean; requestToSend?: boolean; dataTerminalReady?: boolean }) => Promise<void>;
  getInfo?: () => { usbVendorId?: number; usbProductId?: number };
  writable?: WritableStream<Uint8Array> | null;
}

interface NavigatorWithSerial {
  serial?: {
    requestPort: (options?: { filters?: Array<{ usbVendorId?: number; usbProductId?: number }> }) => Promise<SerialPortLike>;
    getPorts: () => Promise<SerialPortLike[]>;
  };
}

export type DmxConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export type ViradaDmxOverrideState =
  | { active: false }
  | { active: true; phase: 'countdown'; endEpochMs: number }
  | { active: true; phase: 'celebration'; startedAtEpochMs: number };

export interface DmxDriverRuntimeState {
  connectionStatus: DmxConnectionStatus;
  portLabel: string;
  driverMode: DmxDriverMode;
  fps: number;
  lastError: string | null;
  activeFlashId: string | null;
  viradaPhase: 'countdown' | 'celebration' | null;
  renderedZones: Record<string, DmxRgbwValues>;
  universePreview: number[]; // channels 1..N covering all patched fixtures (min 48, up to 512)
}

export interface ResolvedZoneCalibration {
  r: number;
  g: number;
  b: number;
  w: number;
}

function clampByte(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(255, Math.round(v)));
}

function clampMultiplier(v: number | undefined, fallback = 1): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(2, v));
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const hue = ((h % 1) + 1) % 1;
  const sat = Math.max(0, Math.min(1, s));
  const val = Math.max(0, Math.min(1, v));
  const i = Math.floor(hue * 6);
  const f = hue * 6 - i;
  const p = val * (1 - sat);
  const q = val * (1 - f * sat);
  const t = val * (1 - (1 - f) * sat);
  let r = 0;
  let g = 0;
  let b = 0;
  switch (i % 6) {
    case 0:
      r = val;
      g = t;
      b = p;
      break;
    case 1:
      r = q;
      g = val;
      b = p;
      break;
    case 2:
      r = p;
      g = val;
      b = t;
      break;
    case 3:
      r = p;
      g = q;
      b = val;
      break;
    case 4:
      r = t;
      g = p;
      b = val;
      break;
    case 5:
      r = val;
      g = p;
      b = q;
      break;
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

/**
 * Groups fixtures sharing the same physical DMX startAddress so chases never emit
 * conflicting RGB/Dimmer values onto the same DMX channel (avoiding HTP color collisions).
 */
export function buildChaseAddressGroups(zones: DmxZone[]): {
  stepIdxByZoneId: Map<string, number>;
  totalSteps: number;
} {
  const addrToStep = new Map<number, number>();
  const stepIdxByZoneId = new Map<string, number>();
  for (const zone of zones) {
    const addr = Math.round(zone.startAddress);
    let step = addrToStep.get(addr);
    if (step === undefined) {
      step = addrToStep.size;
      addrToStep.set(addr, step);
    }
    stepIdxByZoneId.set(zone.id, step);
  }
  return {
    stepIdxByZoneId,
    totalSteps: Math.max(1, addrToStep.size),
  };
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && Boolean((navigator as NavigatorWithSerial).serial);
}

export function describeSerialPort(port: SerialPortLike): string {
  const info = port.getInfo?.();
  if (!info || (!info.usbVendorId && !info.usbProductId)) {
    return 'Cabo USB-DMX Serial';
  }
  const vid = info.usbVendorId?.toString(16).toUpperCase().padStart(4, '0') ?? '----';
  const pid = info.usbProductId?.toString(16).toUpperCase().padStart(4, '0') ?? '----';
  if (vid === '0403') {
    return `FTDI / SL3000 USB-DMX (${vid}:${pid})`;
  }
  if (vid === '1A86') {
    return `USB-RS485 CH340 (${vid}:${pid})`;
  }
  if (vid === '10C4') {
    return `CP210x USB-DMX (${vid}:${pid})`;
  }
  return `Interface DMX USB (${vid}:${pid})`;
}

/**
 * Resolves the combined calibration multipliers for a fixture/zone:
 * Global RGBW calibration (0..255 normalized to 0..1)
 * × Group calibration multiplier (if zone.group matches config.groupCalibrations)
 * × Per-zone calibration override (if zone.calibration is defined)
 */
export function resolveZoneCalibration(
  zone: DmxZone,
  globalCalibration?: { r: number; g: number; b: number; w: number },
  groupCalibrations?: Record<string, DmxGroupCalibration>
): ResolvedZoneCalibration {
  const gR = clampMultiplier((globalCalibration?.r ?? 255) / 255, 1);
  const gG = clampMultiplier((globalCalibration?.g ?? 255) / 255, 1);
  const gB = clampMultiplier((globalCalibration?.b ?? 255) / 255, 1);
  const gW = clampMultiplier((globalCalibration?.w ?? 255) / 255, 1);

  let grp: DmxCalibrationMultipliers | undefined;
  if (zone.group && groupCalibrations) {
    grp = groupCalibrations[zone.group];
    if (!grp) {
      const lower = zone.group.toLowerCase();
      const matchedKey = Object.keys(groupCalibrations).find(
        (k) => k.toLowerCase() === lower || groupCalibrations[k]?.label?.toLowerCase() === lower
      );
      if (matchedKey) grp = groupCalibrations[matchedKey];
    }
  }

  const zCal = zone.calibration;

  return {
    r: gR * clampMultiplier(grp?.r, 1) * clampMultiplier(zCal?.r, 1),
    g: gG * clampMultiplier(grp?.g, 1) * clampMultiplier(zCal?.g, 1),
    b: gB * clampMultiplier(grp?.b, 1) * clampMultiplier(zCal?.b, 1),
    w: gW * clampMultiplier(grp?.w, 1) * clampMultiplier(zCal?.w, 1),
  };
}

export function getHighestPatchedChannel(zones: DmxZone[]): number {
  let maxCh = 48;
  for (const zone of zones) {
    const chCount = DMX_PROFILE_CHANNEL_COUNT[zone.profile] ?? 5;
    const endCh = Math.min(512, Math.max(1, Math.round(zone.startAddress)) + chCount - 1);
    if (endCh > maxCh) maxCh = endCh;
  }
  return Math.min(512, Math.ceil(maxCh / 8) * 8);
}

export function computeEffectiveZoneValues(
  zones: DmxZone[],
  rawZones: Record<string, DmxRgbwValues>,
  masterDimmer: number,
  blackout: boolean,
  globalCalibration?: { r: number; g: number; b: number; w: number },
  groupCalibrations?: Record<string, DmxGroupCalibration>
): Record<string, DmxRgbwValues> {
  const masterFactor = blackout ? 0 : Math.max(0, Math.min(1, masterDimmer / 255));
  const out: Record<string, DmxRgbwValues> = {};
  for (const zone of zones) {
    const src = rawZones[zone.id] ?? { dimmer: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
    if (!zone.enabled) {
      out[zone.id] = { dimmer: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
      continue;
    }
    const cal = resolveZoneCalibration(zone, globalCalibration, groupCalibrations);
    out[zone.id] = {
      dimmer: clampByte(src.dimmer * masterFactor),
      r: clampByte(src.r * cal.r),
      g: clampByte(src.g * cal.g),
      b: clampByte(src.b * cal.b),
      w: clampByte(src.w * cal.w),
      strobe: blackout ? 0 : clampByte(src.strobe ?? 0),
    };
  }
  return out;
}

/**
 * Builds the 512-channel DMX universe frame from effective (already calibrated) zone values.
 *
 * Supported fixture profiles:
 * - `rgb-3ch` (`3ch (RGB)`): CH1=R*dim, CH2=G*dim, CH3=B*dim (no dimmer channel, no white)
 * - `rgbw-4ch` (`4ch (RGBW)`): CH1=R*dim, CH2=G*dim, CH3=B*dim, CH4=W*dim
 * - `dimmer-rgbw-5ch` (`5ch (Dimmer + RGBW)`): CH1=Dim, CH2=R, CH3=G, CH4=B, CH5=W
 * - `dimmer-rgb-00-strobe-7ch` (`7ch (Dimmer + RGB + 0 + 0 + Strobe)`):
 *     CH1=Dim, CH2=R, CH3=G, CH4=B, CH5=0 (FIXED_ZERO), CH6=0 (FIXED_ZERO), CH7=Strobe
 * - `par-7ch` (legacy 7ch PAR LED): CH1=Dim, CH2=R, CH3=G, CH4=B, CH5=W, CH6=Strobe, CH7=0
 *
 * Shared DMX addresses (e.g. Altar 1 & Altar 4 on CH 1; Altar 2 & Altar 3 on CH 17)
 * are merged using HTP (Highest Takes Precedence) while keeping FIXED_ZERO channels strictly locked at 0.
 */
export function buildDmxUniverse(
  zones: DmxZone[],
  effectiveZones: Record<string, DmxRgbwValues>
): Uint8Array {
  const universe = new Uint8Array(512);
  const fixedZeroMask = new Uint8Array(512);

  for (const zone of zones) {
    if (!zone.enabled) continue;
    const vals = effectiveZones[zone.id];
    if (!vals) continue;

    const baseIdx = Math.max(0, Math.min(511, Math.round(zone.startAddress) - 1));
    const writeHtp = (offset: number, val: number) => {
      const idx = baseIdx + offset;
      if (idx >= 0 && idx < 512 && fixedZeroMask[idx] === 0) {
        const clamped = clampByte(val);
        if (clamped > universe[idx]) {
          universe[idx] = clamped;
        }
      }
    };
    const lockFixedZero = (offset: number) => {
      const idx = baseIdx + offset;
      if (idx >= 0 && idx < 512) {
        fixedZeroMask[idx] = 1;
        universe[idx] = 0;
      }
    };

    if (zone.profile === 'rgb-3ch') {
      const scale = Math.max(0, Math.min(1, vals.dimmer / 255));
      writeHtp(0, vals.r * scale);
      writeHtp(1, vals.g * scale);
      writeHtp(2, vals.b * scale);
    } else if (zone.profile === 'rgbw-4ch') {
      const scale = Math.max(0, Math.min(1, vals.dimmer / 255));
      writeHtp(0, vals.r * scale);
      writeHtp(1, vals.g * scale);
      writeHtp(2, vals.b * scale);
      writeHtp(3, vals.w * scale);
    } else if (zone.profile === 'dimmer-rgbw-5ch') {
      writeHtp(0, vals.dimmer);
      writeHtp(1, vals.r);
      writeHtp(2, vals.g);
      writeHtp(3, vals.b);
      writeHtp(4, vals.w);
    } else if (zone.profile === 'dimmer-rgb-00-strobe-7ch') {
      // 7ch: Dimmer, R, G, B, FIXED_ZERO (0), FIXED_ZERO (0), Strobe
      writeHtp(0, vals.dimmer);
      writeHtp(1, vals.r);
      writeHtp(2, vals.g);
      writeHtp(3, vals.b);
      lockFixedZero(4);
      lockFixedZero(5);
      writeHtp(6, vals.strobe ?? 0);
    } else {
      // Legacy par-7ch: CH1 Dimmer, CH2 R, CH3 G, CH4 B, CH5 W, CH6 Strobe, CH7 Macro (0)
      writeHtp(0, vals.dimmer);
      writeHtp(1, vals.r);
      writeHtp(2, vals.g);
      writeHtp(3, vals.b);
      writeHtp(4, vals.w);
      writeHtp(5, vals.strobe ?? 0);
      lockFixedZero(6);
    }
  }
  return universe;
}

/**
 * Enttec DMX USB Pro / DMXKing packet wrapper (Label 6 = Send DMX Packet Request):
 * [0x7E, 0x06, lenLSB, lenMSB, 0x00 (DMX Start Code), ...512 DMX channels, 0xE7]
 */
function encodeEnttecProPacket(universe: Uint8Array): Uint8Array {
  const payloadLen = 513; // 1 start code + 512 channels
  const packet = new Uint8Array(4 + payloadLen + 1);
  packet[0] = 0x7e;
  packet[1] = 0x06;
  packet[2] = payloadLen & 0xff;
  packet[3] = (payloadLen >> 8) & 0xff;
  packet[4] = 0x00; // DMX512 start code
  packet.set(universe, 5);
  packet[packet.length - 1] = 0xe7;
  return packet;
}

export function getChaseTotalPeriodSeconds(chase: DmxChase): number {
  const timing = resolveChaseTiming(chase);
  return Math.max(0.3, timing.cycleSeconds + timing.holdSeconds);
}

/**
 * Evaluates a single frame of a DMX movement/chase using a continuous phase accumulator
 * (`phaseCycles`), where `1.0` equals one full `cycleSeconds + holdSeconds` period.
 */
export function evaluateChaseFrameZones(
  zones: DmxZone[],
  scaledOutput: Record<string, DmxRgbwValues>,
  chase: DmxChase,
  phaseCycles: number,
  masterDimmer: number,
  rgbCalibration?: { r: number; g: number; b: number; w: number },
  groupCalibrations?: Record<string, DmxGroupCalibration>
): Record<string, DmxRgbwValues> {
  const timing = resolveChaseTiming(chase);
  const totalPeriod = Math.max(0.3, timing.cycleSeconds + timing.holdSeconds);
  const holdRatio = Math.min(0.85, timing.holdSeconds / totalPeriod);
  const dirPhase = resolveDirectionalProgress(phaseCycles, timing.direction);

  const targetZones = resolveDmxScopeZones(zones, chase.targetScope || 'all', true);
  const { stepIdxByZoneId, totalSteps } = buildChaseAddressGroups(targetZones);

  const hasPrimary = Boolean(chase.primaryColor);
  const hasSecondary = Boolean(chase.secondaryColor);
  const pCol = chase.primaryColor;
  const sCol = chase.secondaryColor ?? pCol;
  const masterFactor = Math.max(0, Math.min(1, masterDimmer / 255));

  const minDim = Math.round((timing.minBrightness / 100) * 255 * masterFactor);
  const maxDim = Math.round((timing.maxBrightness / 100) * 255 * masterFactor);
  const mapDim = (t01: number): number =>
    clampByte(minDim + Math.max(0, Math.min(1, t01)) * (maxDim - minDim));

  const out: Record<string, DmxRgbwValues> = { ...scaledOutput };

  for (const zone of targetZones) {
    const base = scaledOutput[zone.id] ?? { dimmer: 220, r: 200, g: 150, b: 100, w: 0, strobe: 0 };
    const cal = resolveZoneCalibration(zone, rgbCalibration, groupCalibrations);
    const stepIdx = stepIdxByZoneId.get(zone.id) ?? 0;

    let modR = base.r;
    let modG = base.g;
    let modB = base.b;
    let modW = base.w;
    let modDim = base.dimmer;
    const modStrobe = base.strobe ?? 0;

    if (chase.effect === 'rainbow') {
      const stepped = Math.floor(dirPhase) + applyHoldEase01(dirPhase, holdRatio);
      const hueSpread = stepIdx / Math.max(4, totalSteps);
      const hue = (((stepped / 6) + hueSpread) % 1 + 1) % 1;
      const [rr, gg, bb] = hsvToRgb(hue, 0.96, 1);
      modR = clampByte(rr * cal.r);
      modG = clampByte(gg * cal.g);
      modB = clampByte(bb * cal.b);
      modW = 0;
      modDim = mapDim(1);
    } else if (chase.effect === 'pulse') {
      const seg = Math.floor(dirPhase);
      const eased = applyHoldEase01(dirPhase, holdRatio);
      const wave = Math.abs(seg) % 2 === 0 ? eased : 1 - eased;
      if (hasPrimary && pCol && sCol) {
        modR = clampByte((pCol.r * (1 - wave) + sCol.r * wave) * cal.r);
        modG = clampByte((pCol.g * (1 - wave) + sCol.g * wave) * cal.g);
        modB = clampByte((pCol.b * (1 - wave) + sCol.b * wave) * cal.b);
        modW = 0;
      }
      modDim = mapDim(wave);
    } else if (chase.effect === 'wave') {
      const zonePhase = dirPhase - stepIdx / Math.max(1, totalSteps);
      const seg = Math.floor(zonePhase);
      const eased = applyHoldEase01(zonePhase, holdRatio);
      const wave = Math.abs(seg) % 2 === 0 ? eased : 1 - eased;
      if (hasPrimary && pCol && sCol) {
        modR = clampByte((pCol.r * (1 - wave) + sCol.r * wave) * cal.r);
        modG = clampByte((pCol.g * (1 - wave) + sCol.g * wave) * cal.g);
        modB = clampByte((pCol.b * (1 - wave) + sCol.b * wave) * cal.b);
        modW = 0;
      }
      modDim = mapDim(wave);
    } else if (chase.effect === 'strobe-sweep') {
      let head: number;
      if (timing.direction === 'bounce' && totalSteps > 1) {
        const clampedBounce = Math.max(0, Math.min(1, dirPhase));
        const rawPos = clampedBounce * (totalSteps - 1);
        const easedPos = Math.floor(rawPos) + applyHoldEase01(rawPos, holdRatio);
        head = Math.max(0, Math.min(totalSteps - 1, easedPos));
      } else {
        const rawPos = dirPhase * totalSteps;
        const posInStep = Math.floor(rawPos) + applyHoldEase01(rawPos, holdRatio);
        head = ((posInStep % totalSteps) + totalSteps) % totalSteps;
      }
      const rawDiff = Math.abs(stepIdx - head);
      const circDist =
        timing.direction === 'bounce' ? rawDiff : Math.min(rawDiff, totalSteps - rawDiff);
      const spread = Math.max(1.35, totalSteps * 0.24);
      const beam = Math.max(0, Math.cos(Math.min(1, circDist / spread) * (Math.PI / 2)));
      const highlight = beam * beam;
      if (hasPrimary && pCol && hasSecondary && sCol) {
        modR = clampByte((sCol.r * (1 - highlight) + pCol.r * highlight) * cal.r);
        modG = clampByte((sCol.g * (1 - highlight) + pCol.g * highlight) * cal.g);
        modB = clampByte((sCol.b * (1 - highlight) + pCol.b * highlight) * cal.b);
        modW = 0;
      } else if (hasPrimary && pCol) {
        modR = clampByte(pCol.r * cal.r);
        modG = clampByte(pCol.g * cal.g);
        modB = clampByte(pCol.b * cal.b);
        modW = 0;
      }
      modDim = mapDim(highlight);
    }

    out[zone.id] = {
      dimmer: modDim,
      r: modR,
      g: modG,
      b: modB,
      w: modW,
      strobe: modStrobe,
    };
  }

  return out;
}

/**
 * Applies a temporary momentary Flash/Bump highlight layer above the current rendered frame.
 * Never mutates liveValues, activeSceneId, or activeChaseId; releasing smoothly restores the exact previous state.
 */
export function applyFlashOverlayZones(
  zones: DmxZone[],
  baseOutput: Record<string, DmxRgbwValues>,
  flashButton: DmxFlashButton,
  blend01: number,
  rgbCalibration?: { r: number; g: number; b: number; w: number },
  groupCalibrations?: Record<string, DmxGroupCalibration>
): Record<string, DmxRgbwValues> {
  const b = Math.max(0, Math.min(1, blend01));
  if (b <= 0.001) return baseOutput;

  const scopedZones = resolveDmxScopeZones(zones, flashButton.targetScope || 'all', true);
  if (scopedZones.length === 0) return baseOutput;

  // Include sibling fixtures sharing the exact same DMX startAddress to prevent HTP divergence
  const sharedAddresses = new Set(scopedZones.map((z) => Math.round(z.startAddress)));
  const affectedZones = zones.filter(
    (z) => z.enabled && sharedAddresses.has(Math.round(z.startAddress))
  );

  const out: Record<string, DmxRgbwValues> = { ...baseOutput };
  for (const zone of affectedZones) {
    const prev = baseOutput[zone.id] ?? { dimmer: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
    const cal = resolveZoneCalibration(zone, rgbCalibration, groupCalibrations);
    const targetDim = clampByte(flashButton.dimmer);
    const targetR = clampByte(flashButton.r * cal.r);
    const targetG = clampByte(flashButton.g * cal.g);
    const targetB = clampByte(flashButton.b * cal.b);
    const targetW = clampByte(flashButton.w * cal.w);
    const targetStrobe = clampByte(flashButton.strobe ?? 0);

    out[zone.id] = {
      dimmer: clampByte(prev.dimmer + (targetDim - prev.dimmer) * b),
      r: clampByte(prev.r + (targetR - prev.r) * b),
      g: clampByte(prev.g + (targetG - prev.g) * b),
      b: clampByte(prev.b + (targetB - prev.b) * b),
      w: clampByte(prev.w + (targetW - prev.w) * b),
      strobe: b > 0.25 ? targetStrobe : prev.strobe ?? 0,
    };
  }

  return out;
}

function classifyViradaBank(zone: DmxZone): 'altar' | 'left' | 'right' | 'back' {
  const stage = (zone.stageZone ?? '').toUpperCase();
  const grp = (zone.group ?? '').toLowerCase();
  if (stage === 'ALTAR' || grp.includes('altar')) return 'altar';
  if (stage === 'LEFT_SIDE' || grp.includes('esq')) return 'left';
  if (stage === 'RIGHT_SIDE' || grp.includes('dir')) return 'right';
  if (stage === 'BACK' || grp.includes('fundo')) return 'back';
  const px = zone.position?.x ?? 0.5;
  const py = zone.position?.y ?? 0.5;
  if (py > 0.7) return 'altar';
  if (px < 0.35) return 'left';
  if (px > 0.65) return 'right';
  return 'back';
}

/**
 * Evaluates a single frame of the New Year's Eve ("Virada") DMX light show:
 * - Countdown (final 10s -> 0s): every second all lights snap ON together at 100% max brightness,
 *   then cut sharply to total blackout before the next beat (final 3s in pure blinding white).
 * - Celebration (t >= 0): blinding strobe explosion, alternating high-energy color hits,
 *   rainbow sweeps, cross-stage ping-pong strobe banks, and intense climax bursts.
 */
export function evaluateViradaShowFrameZones(
  zones: DmxZone[],
  override: Exclude<ViradaDmxOverrideState, { active: false }>,
  nowEpochMs: number,
  rgbCalibration?: { r: number; g: number; b: number; w: number },
  groupCalibrations?: Record<string, DmxGroupCalibration>
): Record<string, DmxRgbwValues> {
  const enabledZones = zones.filter((z) => z.enabled);
  const { stepIdxByZoneId, totalSteps } = buildChaseAddressGroups(enabledZones);
  const out: Record<string, DmxRgbwValues> = {};

  const writeCalibrated = (
    zone: DmxZone,
    dimmer: number,
    r: number,
    g: number,
    b: number,
    w: number,
    strobe = 0
  ) => {
    const cal = resolveZoneCalibration(zone, rgbCalibration, groupCalibrations);
    out[zone.id] = {
      dimmer: clampByte(dimmer),
      r: clampByte(r * cal.r),
      g: clampByte(g * cal.g),
      b: clampByte(b * cal.b),
      w: clampByte(w * cal.w),
      strobe: clampByte(strobe),
    };
  };

  for (const zone of zones) {
    if (!zone.enabled) {
      out[zone.id] = { dimmer: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
    }
  }

  let celebrationElapsedMs = -1;
  if (override.phase === 'countdown') {
    const remainingMs = override.endEpochMs - nowEpochMs;
    if (remainingMs <= 0) {
      celebrationElapsedMs = Math.abs(remainingMs);
    } else {
      const clampedRem = Math.min(10_000, remainingMs);
      const secPhaseMs = (10_000 - clampedRem) % 1000;
      const isFinalThree = clampedRem <= 3_000;
      const onWindowMs = isFinalThree ? 290 : 380;
      const isLightOn = secPhaseMs < onWindowMs;

      for (const zone of enabledZones) {
        if (!isLightOn) {
          out[zone.id] = { dimmer: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
        } else if (isFinalThree) {
          writeCalibrated(zone, 255, 255, 255, 255, 255, 0);
        } else {
          writeCalibrated(zone, 255, 255, 220, 145, 255, 0);
        }
      }
      return out;
    }
  } else {
    celebrationElapsedMs = Math.max(0, nowEpochMs - override.startedAtEpochMs);
  }

  if (celebrationElapsedMs < 2400) {
    const strobeOn = Math.floor(celebrationElapsedMs / 80) % 2 === 0;
    const dim = strobeOn ? 255 : 22;
    const warmPulse = Math.floor(celebrationElapsedMs / 240) % 2 === 0;
    for (const zone of enabledZones) {
      if (warmPulse) {
        writeCalibrated(zone, dim, 255, 232, 165, 255, 238);
      } else {
        writeCalibrated(zone, dim, 255, 255, 255, 255, 238);
      }
    }
    return out;
  }

  const cycleMs = (celebrationElapsedMs - 2400) % 16_000;
  const palette: Array<[number, number, number, number]> = [
    [255, 200, 35, 110],
    [25, 95, 255, 0],
    [255, 20, 195, 0],
    [255, 255, 255, 255],
    [0, 225, 255, 0],
  ];

  if (cycleMs < 4000) {
    const beatMs = 461.5;
    const beatIdx = Math.floor(cycleMs / beatMs);
    const beatFrac = (cycleMs % beatMs) / beatMs;
    const isBlinderBeat = beatIdx % 4 === 3;
    const cMain = palette[beatIdx % palette.length];
    const cAlt = palette[(beatIdx + 2) % palette.length];
    const shutterOn = Math.floor(cycleMs / 75) % 2 === 0;

    for (const zone of enabledZones) {
      const bank = classifyViradaBank(zone);
      if (isBlinderBeat) {
        writeCalibrated(zone, shutterOn ? 255 : 30, 255, 255, 255, 255, 225);
      } else {
        const pairA = bank === 'altar' || bank === 'back';
        const isLitGroup = beatIdx % 2 === 0 ? pairA : !pairA;
        if (isLitGroup) {
          const punch = beatFrac < 0.72 ? 255 : 150;
          writeCalibrated(zone, punch, cMain[0], cMain[1], cMain[2], cMain[3], 0);
        } else {
          writeCalibrated(zone, 95, cAlt[0], cAlt[1], cAlt[2], cAlt[3], 0);
        }
      }
    }
  } else if (cycleMs < 8000) {
    const segMs = cycleMs - 4000;
    const slamWindow = segMs % 2000 > 1680;
    const slamShutter = Math.floor(segMs / 70) % 2 === 0;
    const waveSpeed = segMs / 1350;

    for (const zone of enabledZones) {
      if (slamWindow) {
        writeCalibrated(zone, slamShutter ? 255 : 24, 255, 255, 255, 255, 235);
      } else {
        const stepIdx = stepIdxByZoneId.get(zone.id) ?? 0;
        const hue = ((waveSpeed + stepIdx / Math.max(1, totalSteps)) % 1 + 1) % 1;
        const [rr, gg, bb] = hsvToRgb(hue, 0.96, 1);
        writeCalibrated(zone, 255, rr, gg, bb, 0, 0);
      }
    }
  } else if (cycleMs < 12_000) {
    const segMs = cycleMs - 8000;
    const step = Math.floor(segMs / 240) % 4;
    const shutterOn = Math.floor(segMs / 65) % 2 === 0;
    const col = palette[(Math.floor(segMs / 960) + step) % palette.length];

    for (const zone of enabledZones) {
      const bank = classifyViradaBank(zone);
      const activeBank =
        (step === 0 && bank === 'left') ||
        (step === 1 && bank === 'back') ||
        (step === 2 && bank === 'right') ||
        (step === 3 && bank === 'altar');
      if (activeBank) {
        writeCalibrated(
          zone,
          shutterOn ? 255 : 40,
          col[0],
          col[1],
          col[2],
          Math.max(col[3], 120),
          230
        );
      } else {
        writeCalibrated(zone, 35, col[0] * 0.4, col[1] * 0.4, col[2] * 0.4, 0, 0);
      }
    }
  } else {
    const segMs = cycleMs - 12_000;
    const isFinaleBurst = segMs >= 2600;
    const shutterOn = Math.floor(segMs / 68) % 2 === 0;
    const pulse = 0.55 + 0.45 * Math.sin((segMs / 1000) * Math.PI * 3.2);

    for (const zone of enabledZones) {
      if (isFinaleBurst) {
        writeCalibrated(zone, shutterOn ? 255 : 20, 255, 240, 185, 255, 245);
      } else {
        writeCalibrated(zone, clampByte(150 + pulse * 105), 255, 200, 45, 175, 0);
      }
    }
  }

  return out;
}

class DmxUsbEngine {
  private port: SerialPortLike | null = null;
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  private activeMode: DmxDriverMode = 'simulation';
  private connectionStatus: DmxConnectionStatus = 'disconnected';
  private portLabel = '';
  private lastError: string | null = null;

  private config: DmxLightingConfig | null = null;
  private currentZones: Record<string, DmxRgbwValues> = {};
  private renderedZones: Record<string, DmxRgbwValues> = {};
  private targetZones: Record<string, DmxRgbwValues> = {};
  private transitionFromZones: Record<string, DmxRgbwValues> = {};
  private currentMaster = 255;
  private targetMaster = 255;
  private transitionFromMaster = 255;
  private transitionElapsedSec = 0;
  private transitionDurationSec = 0;

  private lastTickMs = 0;
  private lastEmitMs = 0;
  private lastConfigSyncMs = 0;
  private chasePhaseCycles = 0;
  private lastRenderedChaseId: string | null = null;
  private chaseTransitionFromZones: Record<string, DmxRgbwValues> = {};
  private chaseTransitionElapsedSec = 0;
  private chaseTransitionDurationSec = 0;
  private activeFlashId: string | null = null;
  private renderedFlashId: string | null = null;
  private flashLevel = 0;
  private flashSafetyTimerId: number | null = null;
  private viradaOverride: ViradaDmxOverrideState = { active: false };
  private autoReconnectAttempted = false;

  private tickIntervalId: number | null = null;
  private txTimerId: number | null = null;
  private txRunning = false;
  private txBusy = false;
  private lastWriteStartMs = 0;
  private lastWriteEndMs = 0;
  private frameTimestamps: number[] = [];
  private listeners = new Set<(state: DmxDriverRuntimeState) => void>();

  subscribe(listener: (state: DmxDriverRuntimeState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getRuntimeState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(force = false) {
    const now = performance.now();
    if (!force && now - this.lastEmitMs < 65) {
      return;
    }
    this.lastEmitMs = now;
    const snap = this.getRuntimeState();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  getRuntimeState(): DmxDriverRuntimeState {
    const zones = this.config?.zones ?? [];
    const universe = buildDmxUniverse(zones, this.renderedZones);
    const previewLen = getHighestPatchedChannel(zones);
    const now = performance.now();
    const recentFrames = this.frameTimestamps.filter((ts) => now - ts < 1000).length;
    return {
      connectionStatus: this.connectionStatus,
      portLabel: this.portLabel,
      driverMode: this.activeMode,
      fps: this.connectionStatus === 'connected' ? recentFrames : 0,
      lastError: this.lastError,
      activeFlashId: this.activeFlashId,
      viradaPhase: this.viradaOverride.active ? this.viradaOverride.phase : null,
      renderedZones: { ...this.renderedZones },
      universePreview: Array.from(universe.slice(0, previewLen)),
    };
  }

  setViradaShowOverride(next: ViradaDmxOverrideState) {
    this.viradaOverride = next;
    if (next.active) {
      this.ensureEngineLoop();
    }
    this.stepCrossfade();
    this.emit(true);
  }

  private getFlashButtons(): DmxFlashButton[] {
    if (this.config?.flashButtons && this.config.flashButtons.length > 0) {
      return this.config.flashButtons;
    }
    return DEFAULT_DMX_FLASH_BUTTONS;
  }

  private clearFlashSafetyTimer() {
    if (this.flashSafetyTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.flashSafetyTimerId);
      this.flashSafetyTimerId = null;
    }
  }

  holdFlash(buttonId: string, safetyTimeoutMs?: number) {
    if (!this.config || this.config.blackout) return;
    const btn = this.getFlashButtons().find((b) => b.id === buttonId);
    if (!btn) return;

    const changedButton = this.activeFlashId !== buttonId;
    this.activeFlashId = buttonId;
    this.renderedFlashId = buttonId;

    this.clearFlashSafetyTimer();
    if (safetyTimeoutMs && safetyTimeoutMs > 0 && typeof window !== 'undefined') {
      this.flashSafetyTimerId = window.setTimeout(() => {
        this.flashSafetyTimerId = null;
        this.releaseFlash(buttonId);
      }, safetyTimeoutMs);
    }

    if (btn.fadeInSeconds <= 0.02) {
      this.flashLevel = 1;
    } else if (changedButton && this.flashLevel <= 0) {
      this.flashLevel = 0.02;
    }

    this.ensureEngineLoop();
    this.stepCrossfade();
    this.emit(true);
  }

  releaseFlash(buttonId?: string) {
    if (buttonId && this.activeFlashId && this.activeFlashId !== buttonId) {
      return;
    }
    this.clearFlashSafetyTimer();
    const prevId = this.activeFlashId;
    this.activeFlashId = null;

    const btn = this.renderedFlashId
      ? this.getFlashButtons().find((b) => b.id === this.renderedFlashId)
      : null;
    if (!btn || btn.fadeOutSeconds <= 0.02) {
      this.flashLevel = 0;
      this.renderedFlashId = null;
    }

    if (prevId !== null || this.flashLevel > 0) {
      this.ensureEngineLoop();
      this.stepCrossfade();
      this.emit(true);
    }
  }

  private computeCalibratedBaseZones(nextConfig: DmxLightingConfig): Record<string, DmxRgbwValues> {
    const out: Record<string, DmxRgbwValues> = {};
    for (const zone of nextConfig.zones) {
      const src = nextConfig.liveValues[zone.id] ?? { dimmer: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
      if (!zone.enabled) {
        out[zone.id] = { dimmer: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
        continue;
      }
      const cal = resolveZoneCalibration(zone, nextConfig.rgbCalibration, nextConfig.groupCalibrations);
      out[zone.id] = {
        dimmer: clampByte(src.dimmer),
        r: clampByte(src.r * cal.r),
        g: clampByte(src.g * cal.g),
        b: clampByte(src.b * cal.b),
        w: clampByte(src.w * cal.w),
        strobe: clampByte(src.strobe ?? 0),
      };
    }
    return out;
  }

  private applyMasterAndBlackout(
    baseZones: Record<string, DmxRgbwValues>,
    masterValue: number,
    blackout: boolean
  ): Record<string, DmxRgbwValues> {
    const factor = blackout ? 0 : Math.max(0, Math.min(1, masterValue / 255));
    const out: Record<string, DmxRgbwValues> = {};
    for (const [id, vals] of Object.entries(baseZones)) {
      out[id] = {
        dimmer: clampByte(vals.dimmer * factor),
        r: vals.r,
        g: vals.g,
        b: vals.b,
        w: vals.w,
        strobe: blackout ? 0 : clampByte(vals.strobe ?? 0),
      };
    }
    return out;
  }

  syncConfig(nextConfig: DmxLightingConfig) {
    const now = performance.now();
    const prevConfig = this.config;
    const firstInit = prevConfig === null;
    this.config = nextConfig;
    this.activeMode = nextConfig.driverMode;

    const baseTarget = this.computeCalibratedBaseZones(nextConfig);
    const prevTargetZones = this.targetZones;
    const prevTargetMaster = this.targetMaster;
    this.targetZones = baseTarget;
    this.targetMaster = nextConfig.blackout ? 0 : nextConfig.masterDimmer;

    const sceneChanged = !firstInit && prevConfig.activeSceneId !== nextConfig.activeSceneId;
    const enteredBlackout = !firstInit && !prevConfig.blackout && nextConfig.blackout;
    const exitedBlackout = !firstInit && prevConfig.blackout && !nextConfig.blackout;
    const manualMasterChanged =
      !firstInit &&
      !sceneChanged &&
      !nextConfig.blackout &&
      prevConfig.masterDimmer !== nextConfig.masterDimmer;

    let zonesTargetChanged = firstInit;
    if (!zonesTargetChanged) {
      const prevIds = Object.keys(prevTargetZones);
      const nextIds = Object.keys(baseTarget);
      if (prevIds.length !== nextIds.length) {
        zonesTargetChanged = true;
      } else {
        for (const id of nextIds) {
          const a = prevTargetZones[id];
          const b = baseTarget[id];
          if (
            !a ||
            !b ||
            a.dimmer !== b.dimmer ||
            a.r !== b.r ||
            a.g !== b.g ||
            a.b !== b.b ||
            a.w !== b.w ||
            (a.strobe ?? 0) !== (b.strobe ?? 0)
          ) {
            zonesTargetChanged = true;
            break;
          }
        }
      }
    }

    const lightingTargetChanged =
      firstInit ||
      sceneChanged ||
      enteredBlackout ||
      exitedBlackout ||
      manualMasterChanged ||
      zonesTargetChanged ||
      prevTargetMaster !== this.targetMaster;

    const isRapidSliderDrag =
      !firstInit &&
      !sceneChanged &&
      !enteredBlackout &&
      !exitedBlackout &&
      nextConfig.activeSceneId === null &&
      prevConfig.activeSceneId === null &&
      zonesTargetChanged &&
      now - this.lastConfigSyncMs < 180;
    if (zonesTargetChanged || manualMasterChanged) {
      this.lastConfigSyncMs = now;
    }

    if (firstInit) {
      this.currentZones = Object.fromEntries(
        Object.entries(baseTarget).map(([k, v]) => [k, { ...v }])
      );
      this.transitionFromZones = Object.fromEntries(
        Object.entries(baseTarget).map(([k, v]) => [k, { ...v }])
      );
      this.currentMaster = this.targetMaster;
      this.transitionFromMaster = this.targetMaster;
      this.transitionDurationSec = 0;
      this.transitionElapsedSec = 0;
      this.renderedZones = this.applyMasterAndBlackout(
        this.currentZones,
        this.currentMaster,
        nextConfig.blackout
      );
    } else {
      // Keep currentZones aligned with active patch: init new zones and prune deleted ones
      const activeIds = new Set(nextConfig.zones.map((z) => z.id));
      for (const existingId of Object.keys(this.currentZones)) {
        if (!activeIds.has(existingId)) {
          delete this.currentZones[existingId];
          delete this.renderedZones[existingId];
          delete this.transitionFromZones[existingId];
          delete this.chaseTransitionFromZones[existingId];
        }
      }
      for (const zone of nextConfig.zones) {
        if (!this.currentZones[zone.id] && baseTarget[zone.id]) {
          this.currentZones[zone.id] = { ...baseTarget[zone.id] };
        }
      }

      if (enteredBlackout || nextConfig.blackout) {
        if (enteredBlackout) {
          this.viradaOverride = { active: false };
        }
        this.transitionFromZones = Object.fromEntries(
          Object.entries(this.currentZones).map(([k, v]) => [k, { ...v }])
        );
        this.transitionFromMaster = this.currentMaster;
        this.transitionElapsedSec = 0;
        this.transitionDurationSec = 0;
        this.currentMaster = 0;
        this.chaseTransitionDurationSec = 0;
        this.chaseTransitionElapsedSec = 0;
        this.chaseTransitionFromZones = {};
        this.lastRenderedChaseId = null;
        this.clearFlashSafetyTimer();
        this.activeFlashId = null;
        this.renderedFlashId = null;
        this.flashLevel = 0;
        this.renderedZones = this.applyMasterAndBlackout(this.currentZones, 0, true);
      } else if (manualMasterChanged) {
        this.currentMaster = this.targetMaster;
        this.transitionFromMaster = this.targetMaster;
        if (zonesTargetChanged) {
          this.transitionFromZones = Object.fromEntries(
            Object.entries(this.currentZones).map(([k, v]) => [k, { ...v }])
          );
          this.transitionElapsedSec = 0;
          this.transitionDurationSec = isRapidSliderDrag
            ? 0.04
            : Math.max(0, nextConfig.fadeSeconds);
        }
        // Re-evaluate through stepCrossfade so active chases, crossfades, Flash/Bump & Virada never blink out
        this.stepCrossfade();
      } else if (lightingTargetChanged) {
        this.transitionFromZones = Object.fromEntries(
          Object.entries(this.currentZones).map(([k, v]) => [k, { ...v }])
        );
        this.transitionFromMaster = this.currentMaster;
        this.transitionElapsedSec = 0;
        this.transitionDurationSec = isRapidSliderDrag
          ? 0.04
          : Math.max(0, nextConfig.fadeSeconds);
      }
    }

    if (nextConfig.driverMode === 'simulation' && this.port) {
      void this.disconnect();
    } else if (
      !firstInit &&
      this.port &&
      nextConfig.driverMode !== 'simulation' &&
      prevConfig.driverMode !== nextConfig.driverMode
    ) {
      const info = this.port.getInfo?.();
      void this.reconnectKnownPort(nextConfig.driverMode, info, true);
    } else if (
      nextConfig.driverMode !== 'simulation' &&
      !this.autoReconnectAttempted &&
      this.connectionStatus === 'disconnected'
    ) {
      this.autoReconnectAttempted = true;
      void this.tryAutoReconnectSinglePort(nextConfig.driverMode);
    }

    this.ensureEngineLoop();
    this.emit(firstInit || enteredBlackout || exitedBlackout || sceneChanged);
  }

  private async tryAutoReconnectSinglePort(mode: Exclude<DmxDriverMode, 'simulation'>) {
    const serial = (navigator as NavigatorWithSerial).serial;
    if (!serial) return;
    try {
      const ports = await serial.getPorts();
      if (ports.length === 1 && this.connectionStatus === 'disconnected') {
        await this.reconnectKnownPort(mode, ports[0].getInfo?.(), true);
      }
    } catch {
      // silent best-effort reconnect
    }
  }

  private ensureEngineLoop() {
    if (typeof window === 'undefined') return;
    if (this.tickIntervalId === null) {
      this.lastTickMs = performance.now();
      this.tickIntervalId = window.setInterval(() => {
        this.stepCrossfade();
      }, 30); // ~33 Hz smooth animation tick
    }
    if (this.connectionStatus === 'connected' && this.txRunning && this.txTimerId === null && !this.txBusy) {
      this.scheduleNextTx(0);
    }
  }

  private scheduleNextTx(delayMs: number) {
    if (typeof window === 'undefined') return;
    if (this.txTimerId !== null) {
      window.clearTimeout(this.txTimerId);
      this.txTimerId = null;
    }
    if (!this.txRunning || this.connectionStatus !== 'connected') return;
    this.txTimerId = window.setTimeout(() => {
      this.txTimerId = null;
      void this.transmitFrameLoop();
    }, Math.max(0, Math.round(delayMs)));
  }

  private stepCrossfade() {
    if (!this.config) return;
    const now = performance.now();
    const dtSec = Math.max(0.001, Math.min(0.1, (now - this.lastTickMs) / 1000));
    this.lastTickMs = now;

    let changed = false;
    let settledThisTick = false;

    const dur = this.transitionDurationSec;
    let ease = 1;
    if (dur > 0.03 && this.transitionElapsedSec < dur) {
      this.transitionElapsedSec = Math.min(dur, this.transitionElapsedSec + dtSec);
      ease = smoothstep(this.transitionElapsedSec / dur);
      if (this.transitionElapsedSec >= dur) {
        settledThisTick = true;
      }
    }

    const lerpByte = (from: number, to: number): number => {
      if (ease >= 1 || Math.abs(to - from) < 0.35) return to;
      return Math.max(0, Math.min(255, from + (to - from) * ease));
    };

    const nextCurrentBase: Record<string, DmxRgbwValues> = {};
    for (const zone of this.config.zones) {
      const curr = this.currentZones[zone.id] ?? { dimmer: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
      const from = this.transitionFromZones[zone.id] ?? curr;
      const tgt = this.targetZones[zone.id] ?? { dimmer: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
      const targetStrobe = clampByte(tgt.strobe ?? 0);
      const updated: DmxRgbwValues = {
        dimmer: lerpByte(from.dimmer, tgt.dimmer),
        r: lerpByte(from.r, tgt.r),
        g: lerpByte(from.g, tgt.g),
        b: lerpByte(from.b, tgt.b),
        w: lerpByte(from.w, tgt.w),
        strobe: targetStrobe,
      };
      if (
        updated.dimmer !== curr.dimmer ||
        updated.r !== curr.r ||
        updated.g !== curr.g ||
        updated.b !== curr.b ||
        updated.w !== curr.w ||
        (updated.strobe ?? 0) !== (curr.strobe ?? 0)
      ) {
        changed = true;
      }
      nextCurrentBase[zone.id] = updated;
    }

    const nextMaster = this.config.blackout
      ? 0
      : lerpByte(this.transitionFromMaster, this.targetMaster);
    if (nextMaster !== this.currentMaster) changed = true;

    const scaledOutput = this.applyMasterAndBlackout(
      nextCurrentBase,
      nextMaster,
      this.config.blackout
    );

    // Pausable phase accumulator + global movement-to-movement crossfade in seconds
    const activeChase =
      this.config && this.config.activeChaseId && !this.config.blackout
        ? this.config.chases.find((c) => c.id === this.config?.activeChaseId && c.active) ?? null
        : null;
    const nextChaseId = activeChase?.id ?? null;
    const isPaused = Boolean(this.config.chasePaused);

    if (nextChaseId !== this.lastRenderedChaseId) {
      // Capture current live rendered frame so switching A -> B or ON/OFF crossfades smoothly
      this.chaseTransitionFromZones = Object.fromEntries(
        Object.entries(this.renderedZones).map(([k, v]) => [k, { ...v }])
      );
      this.chaseTransitionElapsedSec = 0;
      this.chaseTransitionDurationSec = this.config.blackout
        ? 0
        : clampTransitionSeconds(this.config.chaseTransitionSeconds ?? 1.5);
      if (this.lastRenderedChaseId === null && nextChaseId !== null) {
        this.chasePhaseCycles = 0;
      }
      this.lastRenderedChaseId = nextChaseId;
      changed = true;
    }

    let targetOutput = scaledOutput;
    if (activeChase && !this.config.blackout) {
      if (!isPaused) {
        const totalPeriod = getChaseTotalPeriodSeconds(activeChase);
        this.chasePhaseCycles += dtSec / totalPeriod;
        changed = true;
      }
      targetOutput = evaluateChaseFrameZones(
        this.config.zones,
        scaledOutput,
        activeChase,
        this.chasePhaseCycles,
        nextMaster,
        this.config.rgbCalibration,
        this.config.groupCalibrations
      );
    }

    let finalZones = targetOutput;
    let chaseTransitioning = false;
    if (
      !this.config.blackout &&
      this.chaseTransitionDurationSec > 0.03 &&
      this.chaseTransitionElapsedSec < this.chaseTransitionDurationSec
    ) {
      chaseTransitioning = true;
      this.chaseTransitionElapsedSec = Math.min(
        this.chaseTransitionDurationSec,
        this.chaseTransitionElapsedSec + dtSec
      );
      const blend = smoothstep(this.chaseTransitionElapsedSec / this.chaseTransitionDurationSec);
      const blended: Record<string, DmxRgbwValues> = {};
      for (const zone of this.config.zones) {
        const from = this.chaseTransitionFromZones[zone.id] ?? targetOutput[zone.id] ?? {
          dimmer: 0,
          r: 0,
          g: 0,
          b: 0,
          w: 0,
          strobe: 0,
        };
        const to = targetOutput[zone.id] ?? from;
        blended[zone.id] = {
          dimmer: clampByte(from.dimmer + (to.dimmer - from.dimmer) * blend),
          r: clampByte(from.r + (to.r - from.r) * blend),
          g: clampByte(from.g + (to.g - from.g) * blend),
          b: clampByte(from.b + (to.b - from.b) * blend),
          w: clampByte(from.w + (to.w - from.w) * blend),
          strobe: to.strobe ?? from.strobe ?? 0,
        };
      }
      finalZones = blended;
      changed = true;
      if (this.chaseTransitionElapsedSec >= this.chaseTransitionDurationSec) {
        this.chaseTransitionDurationSec = 0;
        this.chaseTransitionFromZones = {};
        settledThisTick = true;
      }
    }

    // Momentary Flash/Bump overlay layer (above base scene & active chase, returns cleanly on release)
    let flashAnimating = false;
    if (this.config.blackout) {
      if (this.flashLevel > 0 || this.activeFlashId !== null || this.renderedFlashId !== null) {
        this.clearFlashSafetyTimer();
        this.activeFlashId = null;
        this.renderedFlashId = null;
        this.flashLevel = 0;
        changed = true;
      }
    } else {
      const flashId = this.activeFlashId ?? this.renderedFlashId;
      const flashBtn = flashId
        ? this.getFlashButtons().find((b) => b.id === flashId) ?? null
        : null;

      if (this.activeFlashId && flashBtn) {
        if (this.flashLevel < 1) {
          const fadeIn = Math.max(0, flashBtn.fadeInSeconds);
          this.flashLevel = fadeIn <= 0.02 ? 1 : Math.min(1, this.flashLevel + dtSec / fadeIn);
          changed = true;
          if (this.flashLevel < 1) flashAnimating = true;
        }
      } else if (this.flashLevel > 0) {
        const fadeOut = Math.max(0, flashBtn?.fadeOutSeconds ?? 0.35);
        this.flashLevel = fadeOut <= 0.02 ? 0 : Math.max(0, this.flashLevel - dtSec / fadeOut);
        changed = true;
        if (this.flashLevel <= 0.001) {
          this.flashLevel = 0;
          this.renderedFlashId = null;
          settledThisTick = true;
        } else {
          flashAnimating = true;
        }
      } else if (this.renderedFlashId !== null && !this.activeFlashId) {
        this.renderedFlashId = null;
      }

      if (this.flashLevel > 0 && flashBtn) {
        finalZones = applyFlashOverlayZones(
          this.config.zones,
          finalZones,
          flashBtn,
          smoothstep(this.flashLevel),
          this.config.rgbCalibration,
          this.config.groupCalibrations
        );
        changed = true;
      }
    }

    if (this.viradaOverride.active && !this.config.blackout) {
      finalZones = evaluateViradaShowFrameZones(
        this.config.zones,
        this.viradaOverride,
        Date.now(),
        this.config.rgbCalibration,
        this.config.groupCalibrations
      );
      changed = true;
    }

    if (changed || settledThisTick) {
      this.currentZones = nextCurrentBase;
      this.renderedZones = finalZones;
      this.currentMaster = nextMaster;
      this.emit(settledThisTick);
    } else if (
      this.connectionStatus !== 'connected' &&
      !this.viradaOverride.active &&
      (!activeChase || isPaused) &&
      !chaseTransitioning &&
      !flashAnimating &&
      this.activeFlashId === null &&
      this.flashLevel <= 0 &&
      this.tickIntervalId !== null
    ) {
      // Suspend idle simulation loop once crossfade, chase fade-out & flash release settle
      window.clearInterval(this.tickIntervalId);
      this.tickIntervalId = null;
    }
  }

  private async transmitFrameLoop() {
    if (!this.writer || !this.port || !this.txRunning || !this.config || this.txBusy) return;

    // For Open DMX / Sour Light SL3000 (250,000 baud 8N2 = 22.57ms for 513 bytes),
    // leave generous headroom above wire time + FTDI latency timer so BREAK never truncates an in-flight frame.
    if (this.activeMode === 'open-dmx-ftdi' && this.lastWriteStartMs > 0) {
      const nowPre = performance.now();
      const nextAllowedMs = Math.max(this.lastWriteStartMs + 38, this.lastWriteEndMs + 10);
      const remainingWireMs = nextAllowedMs - nowPre;
      if (remainingWireMs > 1) {
        this.scheduleNextTx(remainingWireMs);
        return;
      }
    }

    this.txBusy = true;
    const cycleStart = performance.now();
    try {
      const roundedZones: Record<string, DmxRgbwValues> = {};
      for (const [id, vals] of Object.entries(this.renderedZones)) {
        roundedZones[id] = {
          dimmer: Math.round(vals.dimmer),
          r: Math.round(vals.r),
          g: Math.round(vals.g),
          b: Math.round(vals.b),
          w: Math.round(vals.w),
          strobe: Math.round(vals.strobe ?? 0),
        };
      }
      const universe = buildDmxUniverse(this.config.zones, roundedZones);

      if (this.activeMode === 'enttec-pro') {
        const packet = encodeEnttecProPacket(universe);
        this.lastWriteStartMs = performance.now();
        await this.writer.write(packet);
        this.lastWriteEndMs = performance.now();
      } else if (this.activeMode === 'open-dmx-ftdi') {
        // Open DMX / Sour Light SL3000: BREAK (>= 88us) + MAB (>= 8us) + 513 bytes @ 250k baud 8N2
        if (this.port.setSignals) {
          await this.port.setSignals({ break: true });
          const brkHoldStart = performance.now();
          while (performance.now() - brkHoldStart < 0.16) {
            // sub-ms busy-wait avoids Windows setTimeout(1) 15ms timer jitter
          }
          await this.port.setSignals({ break: false });
          const mabStart = performance.now();
          while (performance.now() - mabStart < 0.02) {
            // 20us MAB margin (>= 8us spec)
          }
        }
        const frame = new Uint8Array(513);
        frame[0] = 0x00;
        frame.set(universe, 1);
        this.lastWriteStartMs = performance.now();
        await this.writer.write(frame);
        this.lastWriteEndMs = performance.now();
      }

      const now = performance.now();
      this.frameTimestamps.push(now);
      if (this.frameTimestamps.length > 40) {
        this.frameTimestamps = this.frameTimestamps.filter((ts) => now - ts < 1100);
      }
    } catch {
      this.lastError =
        'Cabo USB-DMX desconectado ou porta ocupada por outro software. Reconecte o cabo.';
      await this.disconnect(true);
      return;
    } finally {
      this.txBusy = false;
    }

    if (this.txRunning && this.connectionStatus === 'connected') {
      const elapsed = performance.now() - cycleStart;
      const targetPeriodMs = this.activeMode === 'open-dmx-ftdi' ? 38 : 30;
      const nextDelay = Math.max(4, targetPeriodMs - elapsed);
      this.scheduleNextTx(nextDelay);
    }
  }

  async connect(mode: Exclude<DmxDriverMode, 'simulation'>): Promise<boolean> {
    const serial = (navigator as NavigatorWithSerial).serial;
    if (!serial) {
      this.connectionStatus = 'error';
      this.lastError =
        'Web Serial indisponível neste navegador. Use Chrome, Edge ou o aplicativo Lumina Windows.';
      this.emit(true);
      return false;
    }

    await this.disconnect(false);
    this.activeMode = mode;
    this.connectionStatus = 'connecting';
    this.lastError = null;
    this.emit(true);

    try {
      const selectedPort = await serial.requestPort();
      await this.openPort(selectedPort, mode);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('no port selected') || msg.toLowerCase().includes('abort')) {
        this.connectionStatus = 'disconnected';
        this.lastError = null;
      } else {
        this.connectionStatus = 'error';
        this.lastError =
          msg || 'Não foi possível abrir a porta USB-DMX. Verifique o driver FTDI/USB.';
      }
      this.emit(true);
      return false;
    }
  }

  async reconnectKnownPort(
    mode: Exclude<DmxDriverMode, 'simulation'>,
    preferredInfo?: { usbVendorId?: number; usbProductId?: number },
    silent = false
  ): Promise<boolean> {
    const serial = (navigator as NavigatorWithSerial).serial;
    if (!serial) return false;
    try {
      const ports = await serial.getPorts();
      if (ports.length === 0) return false;
      const targetPort =
        preferredInfo && (preferredInfo.usbVendorId !== undefined || preferredInfo.usbProductId !== undefined)
          ? ports.find((p) => {
              const info = p.getInfo?.();
              return (
                info?.usbVendorId === preferredInfo.usbVendorId &&
                info?.usbProductId === preferredInfo.usbProductId
              );
            }) ?? ports[ports.length - 1]
          : ports[0];
      await this.disconnect(false);
      this.activeMode = mode;
      this.connectionStatus = 'connecting';
      this.lastError = null;
      this.emit(true);
      await this.openPort(targetPort, mode);
      return true;
    } catch {
      if (silent) {
        this.connectionStatus = 'disconnected';
        this.lastError = null;
      } else {
        this.connectionStatus = 'error';
        this.lastError = 'Falha ao reconectar à porta USB-DMX.';
      }
      this.emit(true);
      return false;
    }
  }

  private async openPort(port: SerialPortLike, mode: Exclude<DmxDriverMode, 'simulation'>) {
    if (mode === 'open-dmx-ftdi') {
      await port.open({
        baudRate: 250000,
        dataBits: 8,
        stopBits: 2,
        parity: 'none',
        flowControl: 'none',
        bufferSize: 4096,
      });
      if (port.setSignals) {
        try {
          await port.setSignals({ break: false });
        } catch {
          // ignore if interface does not require initial signal reset
        }
      }
    } else {
      await port.open({
        baudRate: 57600,
        dataBits: 8,
        stopBits: 1,
        parity: 'none',
        flowControl: 'none',
        bufferSize: 4096,
      });
    }

    if (!port.writable) {
      await port.close();
      throw new Error('A porta serial selecionada não aceita escrita DMX.');
    }

    this.port = port;
    this.writer = port.writable.getWriter();
    this.portLabel = describeSerialPort(port);
    this.lastWriteStartMs = 0;
    this.lastWriteEndMs = 0;
    this.txRunning = true;
    this.connectionStatus = 'connected';
    this.lastError = null;
    this.frameTimestamps = [];
    this.ensureEngineLoop();
    this.emit(true);
  }

  async disconnect(preserveError = false) {
    this.txRunning = false;
    if (this.txTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.txTimerId);
      this.txTimerId = null;
    }
    this.lastWriteStartMs = 0;
    this.lastWriteEndMs = 0;
    if (this.writer) {
      try {
        this.writer.releaseLock();
      } catch {
        // ignore
      }
      this.writer = null;
    }
    if (this.port) {
      try {
        await this.port.close();
      } catch {
        // ignore
      }
      this.port = null;
    }
    this.portLabel = '';
    this.frameTimestamps = [];
    this.connectionStatus = preserveError ? 'error' : 'disconnected';
    if (!preserveError) {
      this.lastError = null;
    }
    this.emit(true);
  }

  stopEngine() {
    this.viradaOverride = { active: false };
    this.clearFlashSafetyTimer();
    this.activeFlashId = null;
    this.renderedFlashId = null;
    this.flashLevel = 0;
    if (this.tickIntervalId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.tickIntervalId);
      this.tickIntervalId = null;
    }
    if (this.txTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.txTimerId);
      this.txTimerId = null;
    }
    this.frameTimestamps = [];
    if (this.port || this.writer || this.connectionStatus === 'connected' || this.connectionStatus === 'connecting') {
      void this.disconnect(false);
    } else {
      this.txRunning = false;
      this.emit(true);
    }
  }
}

export const dmxUsbEngine = new DmxUsbEngine();
