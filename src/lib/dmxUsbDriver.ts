import { DMX_PROFILE_CHANNEL_COUNT } from '../data/defaultDmx';
import { resolveDmxScopeZones } from './dmxScopes';
import type {
  DmxCalibrationMultipliers,
  DmxDriverMode,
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

export interface DmxDriverRuntimeState {
  connectionStatus: DmxConnectionStatus;
  portLabel: string;
  driverMode: DmxDriverMode;
  fps: number;
  lastError: string | null;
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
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
    return `FTDI / Enttec USB-DMX (${vid}:${pid})`;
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
  private currentMaster = 255;
  private targetMaster = 255;
  private lastTickMs = 0;
  private chaseAppliedLastTick = false;
  private autoReconnectAttempted = false;

  private tickIntervalId: number | null = null;
  private txRunning = false;
  private txBusy = false;
  private frameTimestamps: number[] = [];
  private listeners = new Set<(state: DmxDriverRuntimeState) => void>();

  private openDmxFrame = new Uint8Array(513); // [0x00 start code, ...512 channels]

  subscribe(listener: (state: DmxDriverRuntimeState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getRuntimeState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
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
      renderedZones: { ...this.renderedZones },
      universePreview: Array.from(universe.slice(0, previewLen)),
    };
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
    const prevConfig = this.config;
    const firstInit = prevConfig === null;
    this.config = nextConfig;
    this.activeMode = nextConfig.driverMode;

    const baseTarget = this.computeCalibratedBaseZones(nextConfig);
    this.targetZones = baseTarget;
    this.targetMaster = nextConfig.blackout ? 0 : nextConfig.masterDimmer;

    const sceneChanged = !firstInit && prevConfig.activeSceneId !== nextConfig.activeSceneId;
    const enteredBlackout = !firstInit && !prevConfig.blackout && nextConfig.blackout;
    const manualMasterChanged =
      !firstInit &&
      !sceneChanged &&
      !nextConfig.blackout &&
      prevConfig.masterDimmer !== nextConfig.masterDimmer;

    if (firstInit) {
      this.currentZones = Object.fromEntries(
        Object.entries(baseTarget).map(([k, v]) => [k, { ...v }])
      );
      this.currentMaster = this.targetMaster;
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
        }
      }
      for (const zone of nextConfig.zones) {
        if (!this.currentZones[zone.id] && baseTarget[zone.id]) {
          this.currentZones[zone.id] = { ...baseTarget[zone.id] };
        }
      }

      // Blackout ON and manual Master Dimmer drags must react instantaneously (0ms)
      if (enteredBlackout || nextConfig.blackout) {
        this.currentMaster = 0;
        this.renderedZones = this.applyMasterAndBlackout(this.currentZones, 0, true);
      } else if (manualMasterChanged) {
        this.currentMaster = this.targetMaster;
        this.renderedZones = this.applyMasterAndBlackout(
          this.currentZones,
          this.currentMaster,
          false
        );
      }
    }

    if (nextConfig.driverMode === 'simulation' && this.port) {
      void this.disconnect();
    } else if (
      nextConfig.driverMode !== 'simulation' &&
      !this.autoReconnectAttempted &&
      this.connectionStatus === 'disconnected'
    ) {
      this.autoReconnectAttempted = true;
      void this.tryAutoReconnectSinglePort(nextConfig.driverMode);
    }

    this.ensureEngineLoop();
    this.emit();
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
    if (this.tickIntervalId !== null) return;
    if (typeof window === 'undefined') return;
    this.lastTickMs = performance.now();
    this.tickIntervalId = window.setInterval(() => {
      this.stepCrossfade();
      if (this.connectionStatus === 'connected' && !this.txBusy) {
        void this.transmitFrame();
      }
    }, 33); // ~30 Hz universe refresh
  }

  private stepCrossfade() {
    if (!this.config) return;
    const now = performance.now();
    const dtSec = Math.max(0.001, Math.min(0.25, (now - this.lastTickMs) / 1000));
    this.lastTickMs = now;

    const fadeSec = Math.max(0, this.config.fadeSeconds);
    let changed = false;

    const stepVal = (curr: number, target: number): number => {
      if (Math.abs(target - curr) < 0.5) return target;
      if (fadeSec <= 0.05) return target;
      const maxDelta = (255 / fadeSec) * dtSec;
      const diff = target - curr;
      const next = Math.abs(diff) <= maxDelta ? target : curr + Math.sign(diff) * maxDelta;
      return Math.max(0, Math.min(255, next));
    };

    const nextCurrentBase: Record<string, DmxRgbwValues> = {};
    for (const zone of this.config.zones) {
      const curr = this.currentZones[zone.id] ?? { dimmer: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
      const tgt = this.targetZones[zone.id] ?? { dimmer: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0 };
      // Strobe snaps directly to target to avoid accidental slow strobe sweeps during crossfade
      const targetStrobe = clampByte(tgt.strobe ?? 0);
      const updated: DmxRgbwValues = {
        dimmer: stepVal(curr.dimmer, tgt.dimmer),
        r: stepVal(curr.r, tgt.r),
        g: stepVal(curr.g, tgt.g),
        b: stepVal(curr.b, tgt.b),
        w: stepVal(curr.w, tgt.w),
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

    const nextMaster = this.config.blackout ? 0 : stepVal(this.currentMaster, this.targetMaster);
    if (nextMaster !== this.currentMaster) changed = true;

    const scaledOutput = this.applyMasterAndBlackout(
      nextCurrentBase,
      nextMaster,
      this.config.blackout
    );

    // Apply active chase / movement effects on top of base crossfade without mutating base state
    let finalZones = scaledOutput;
    let hasActiveChase = false;
    if (this.config && this.config.activeChaseId && !this.config.blackout) {
      const activeChase = this.config.chases.find((c) => c.id === this.config?.activeChaseId);
      if (activeChase && activeChase.active) {
        hasActiveChase = true;
        const timeSec = now / 1000;
        const freq = (activeChase.speedBpm / 60) * Math.PI * 2;
        const chasedZones: Record<string, DmxRgbwValues> = { ...scaledOutput };
        const scope = activeChase.targetScope || 'all';
        const targetZones = resolveDmxScopeZones(this.config.zones, scope, true);

        const hasPrimary = Boolean(activeChase.primaryColor);
        const hasSecondary = Boolean(activeChase.secondaryColor);
        const pCol = activeChase.primaryColor;
        const sCol = activeChase.secondaryColor ?? pCol;
        const masterFactor = Math.max(0, Math.min(1, nextMaster / 255));

        targetZones.forEach((zone, idx) => {
          const base = scaledOutput[zone.id] ?? { dimmer: 220, r: 200, g: 150, b: 100, w: 0, strobe: 0 };
          const cal = resolveZoneCalibration(
            zone,
            this.config?.rgbCalibration,
            this.config?.groupCalibrations
          );
          let modR = base.r;
          let modG = base.g;
          let modB = base.b;
          let modW = base.w;
          let modDim = base.dimmer;
          const modStrobe = base.strobe ?? 0;

          if (activeChase.effect === 'rainbow') {
            const phase = timeSec * freq * 0.45 + idx * 0.72;
            modR = clampByte(127.5 * (Math.sin(phase) + 1) * cal.r);
            modG = clampByte(127.5 * (Math.sin(phase + 2.094) + 1) * cal.g);
            modB = clampByte(127.5 * (Math.sin(phase + 4.188) + 1) * cal.b);
            modW = 0;
            modDim = Math.max(base.dimmer, Math.round(235 * masterFactor));
          } else if (activeChase.effect === 'pulse') {
            const wave = (Math.sin(timeSec * freq * 0.5) + 1) / 2;
            if (hasPrimary && pCol && sCol) {
              modR = clampByte((pCol.r * (1 - wave) + sCol.r * wave) * cal.r);
              modG = clampByte((pCol.g * (1 - wave) + sCol.g * wave) * cal.g);
              modB = clampByte((pCol.b * (1 - wave) + sCol.b * wave) * cal.b);
              modW = 0;
            }
            modDim = Math.round((55 + wave * 200) * masterFactor);
          } else if (activeChase.effect === 'wave') {
            const wave = (Math.sin(timeSec * freq * 0.55 - idx * 0.75) + 1) / 2;
            if (hasPrimary && pCol && sCol) {
              modR = clampByte((pCol.r * (1 - wave) + sCol.r * wave) * cal.r);
              modG = clampByte((pCol.g * (1 - wave) + sCol.g * wave) * cal.g);
              modB = clampByte((pCol.b * (1 - wave) + sCol.b * wave) * cal.b);
              modW = 0;
              modDim = Math.round((130 + wave * 125) * masterFactor);
            } else {
              modR = clampByte(base.r * (0.3 + 0.7 * wave));
              modB = clampByte(base.b * (1.3 - 0.7 * wave));
            }
          } else if (activeChase.effect === 'strobe-sweep') {
            const total = Math.max(1, targetZones.length);
            const step = Math.floor(timeSec * (activeChase.speedBpm / 22)) % total;
            const isLead = step === idx;
            const isTrail = (step - 1 + total) % total === idx;
            if (hasPrimary && pCol && hasSecondary && sCol) {
              const col = isLead ? pCol : sCol;
              modR = clampByte(col.r * cal.r);
              modG = clampByte(col.g * cal.g);
              modB = clampByte(col.b * cal.b);
              modW = 0;
            } else if (hasPrimary && pCol) {
              modR = clampByte(pCol.r * cal.r);
              modG = clampByte(pCol.g * cal.g);
              modB = clampByte(pCol.b * cal.b);
              modW = 0;
            }
            modDim = isLead
              ? Math.round(255 * masterFactor)
              : isTrail
                ? Math.round(135 * masterFactor)
                : Math.round(36 * masterFactor);
          }

          chasedZones[zone.id] = {
            dimmer: modDim,
            r: modR,
            g: modG,
            b: modB,
            w: modW,
            strobe: modStrobe,
          };
        });
        finalZones = chasedZones;
        changed = true;
      }
    }

    const chaseJustStopped = this.chaseAppliedLastTick && !hasActiveChase;
    this.chaseAppliedLastTick = hasActiveChase;

    if (changed || chaseJustStopped) {
      this.currentZones = nextCurrentBase;
      this.renderedZones = finalZones;
      this.currentMaster = nextMaster;
      this.emit();
    } else if (
      this.connectionStatus !== 'connected' &&
      !hasActiveChase &&
      this.tickIntervalId !== null
    ) {
      // Suspend idle 30Hz simulation loop once crossfade has settled and no chase is running
      window.clearInterval(this.tickIntervalId);
      this.tickIntervalId = null;
    }
  }

  private async transmitFrame() {
    if (!this.writer || !this.port || !this.txRunning || !this.config) return;
    this.txBusy = true;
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
        await this.writer.write(packet);
      } else if (this.activeMode === 'open-dmx-ftdi') {
        // Open DMX / FTDI RS-485 requires serial BREAK (>= 88us) + Mark After Break (>= 8us) + 513 bytes
        if (this.port.setSignals) {
          await this.port.setSignals({ break: true });
          await sleep(1);
          await this.port.setSignals({ break: false });
        }
        this.openDmxFrame[0] = 0x00;
        this.openDmxFrame.set(universe, 1);
        await this.writer.write(this.openDmxFrame);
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
    } finally {
      this.txBusy = false;
    }
  }

  async connect(mode: Exclude<DmxDriverMode, 'simulation'>): Promise<boolean> {
    const serial = (navigator as NavigatorWithSerial).serial;
    if (!serial) {
      this.connectionStatus = 'error';
      this.lastError =
        'Web Serial indisponível neste navegador. Use Chrome, Edge ou o aplicativo Lumina Windows.';
      this.emit();
      return false;
    }

    await this.disconnect(false);
    this.activeMode = mode;
    this.connectionStatus = 'connecting';
    this.lastError = null;
    this.emit();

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
      this.emit();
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
      this.emit();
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
      this.emit();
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
      });
    } else {
      await port.open({
        baudRate: 57600,
        dataBits: 8,
        stopBits: 1,
        parity: 'none',
        flowControl: 'none',
      });
    }

    if (!port.writable) {
      await port.close();
      throw new Error('A porta serial selecionada não aceita escrita DMX.');
    }

    this.port = port;
    this.writer = port.writable.getWriter();
    this.portLabel = describeSerialPort(port);
    this.txRunning = true;
    this.connectionStatus = 'connected';
    this.lastError = null;
    this.frameTimestamps = [];
    this.ensureEngineLoop();
    this.emit();
  }

  async disconnect(preserveError = false) {
    this.txRunning = false;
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
    this.emit();
  }

  stopEngine() {
    if (this.tickIntervalId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.tickIntervalId);
      this.tickIntervalId = null;
    }
    this.frameTimestamps = [];
    if (this.port || this.writer || this.connectionStatus === 'connected' || this.connectionStatus === 'connecting') {
      void this.disconnect(false);
    } else {
      this.txRunning = false;
      this.emit();
    }
  }
}

export const dmxUsbEngine = new DmxUsbEngine();
