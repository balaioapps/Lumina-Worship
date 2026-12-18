import type {
  DmxDriverMode,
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
  universePreview: number[]; // first 48 channels for quick monitor
}

function clampByte(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(255, Math.round(v)));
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

export function computeEffectiveZoneValues(
  zones: DmxZone[],
  rawZones: Record<string, DmxRgbwValues>,
  masterDimmer: number,
  blackout: boolean
): Record<string, DmxRgbwValues> {
  const masterFactor = blackout ? 0 : Math.max(0, Math.min(1, masterDimmer / 255));
  const out: Record<string, DmxRgbwValues> = {};
  for (const zone of zones) {
    const src = rawZones[zone.id] ?? { dimmer: 0, r: 0, g: 0, b: 0, w: 0 };
    if (!zone.enabled) {
      out[zone.id] = { dimmer: 0, r: 0, g: 0, b: 0, w: 0 };
      continue;
    }
    out[zone.id] = {
      dimmer: clampByte(src.dimmer * masterFactor),
      r: clampByte(src.r),
      g: clampByte(src.g),
      b: clampByte(src.b),
      w: clampByte(src.w),
    };
  }
  return out;
}

export function buildDmxUniverse(
  zones: DmxZone[],
  effectiveZones: Record<string, DmxRgbwValues>
): Uint8Array {
  const universe = new Uint8Array(512);
  for (const zone of zones) {
    if (!zone.enabled) continue;
    const vals = effectiveZones[zone.id];
    if (!vals) continue;
    const baseIdx = Math.max(0, Math.min(511, Math.round(zone.startAddress) - 1));
    const writeCh = (offset: number, val: number) => {
      const idx = baseIdx + offset;
      if (idx >= 0 && idx < 512) {
        universe[idx] = clampByte(val);
      }
    };

    if (zone.profile === 'rgbw-4ch') {
      // Scale RGBW channels directly by dimmer when fixture has no dedicated dimmer channel
      const scale = Math.max(0, Math.min(1, vals.dimmer / 255));
      writeCh(0, vals.r * scale);
      writeCh(1, vals.g * scale);
      writeCh(2, vals.b * scale);
      writeCh(3, vals.w * scale);
    } else if (zone.profile === 'dimmer-rgbw-5ch') {
      writeCh(0, vals.dimmer);
      writeCh(1, vals.r);
      writeCh(2, vals.g);
      writeCh(3, vals.b);
      writeCh(4, vals.w);
    } else {
      // par-7ch: CH1 Dimmer, CH2 R, CH3 G, CH4 B, CH5 W, CH6 Strobe (0), CH7 Macro (0)
      writeCh(0, vals.dimmer);
      writeCh(1, vals.r);
      writeCh(2, vals.g);
      writeCh(3, vals.b);
      writeCh(4, vals.w);
      writeCh(5, 0);
      writeCh(6, 0);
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
  private targetZones: Record<string, DmxRgbwValues> = {};
  private currentMaster = 255;
  private targetMaster = 255;
  private lastTickMs = 0;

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
    const universe = buildDmxUniverse(zones, this.currentZones);
    const now = performance.now();
    const recentFrames = this.frameTimestamps.filter((ts) => now - ts < 1000).length;
    return {
      connectionStatus: this.connectionStatus,
      portLabel: this.portLabel,
      driverMode: this.activeMode,
      fps: this.connectionStatus === 'connected' ? recentFrames : 0,
      lastError: this.lastError,
      renderedZones: { ...this.currentZones },
      universePreview: Array.from(universe.slice(0, 48)),
    };
  }

  syncConfig(nextConfig: DmxLightingConfig) {
    const firstInit = this.config === null;
    this.config = nextConfig;
    this.activeMode = nextConfig.driverMode;

    const effectiveTarget = computeEffectiveZoneValues(
      nextConfig.zones,
      nextConfig.liveValues,
      nextConfig.masterDimmer,
      nextConfig.blackout
    );

    this.targetZones = effectiveTarget;
    this.targetMaster = nextConfig.blackout ? 0 : nextConfig.masterDimmer;

    if (firstInit) {
      this.currentZones = Object.fromEntries(
        Object.entries(effectiveTarget).map(([k, v]) => [k, { ...v }])
      );
      this.currentMaster = this.targetMaster;
    }

    if (nextConfig.driverMode === 'simulation' && this.port) {
      void this.disconnect();
    }

    this.ensureEngineLoop();
    this.emit();
  }

  private ensureEngineLoop() {
    if (this.tickIntervalId !== null) return;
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

    const nextCurrent: Record<string, DmxRgbwValues> = {};
    for (const zone of this.config.zones) {
      const curr = this.currentZones[zone.id] ?? { dimmer: 0, r: 0, g: 0, b: 0, w: 0 };
      const tgt = this.targetZones[zone.id] ?? { dimmer: 0, r: 0, g: 0, b: 0, w: 0 };
      const updated: DmxRgbwValues = {
        dimmer: stepVal(curr.dimmer, tgt.dimmer),
        r: stepVal(curr.r, tgt.r),
        g: stepVal(curr.g, tgt.g),
        b: stepVal(curr.b, tgt.b),
        w: stepVal(curr.w, tgt.w),
      };
      if (
        updated.dimmer !== curr.dimmer ||
        updated.r !== curr.r ||
        updated.g !== curr.g ||
        updated.b !== curr.b ||
        updated.w !== curr.w
      ) {
        changed = true;
      }
      nextCurrent[zone.id] = updated;
    }

    const nextMaster = stepVal(this.currentMaster, this.targetMaster);
    if (nextMaster !== this.currentMaster) changed = true;

    // Apply active chase / movement effects if any
    let finalZones = nextCurrent;
    if (this.config && this.config.activeChaseId && !this.config.blackout) {
      const activeChase = this.config.chases.find((c) => c.id === this.config?.activeChaseId);
      if (activeChase && activeChase.active) {
        const timeSec = now / 1000;
        const freq = (activeChase.speedBpm / 60) * Math.PI * 2;
        const chasedZones: Record<string, DmxRgbwValues> = {};
        const enabledZones = this.config.zones.filter((z) => z.enabled);

        enabledZones.forEach((zone, idx) => {
          const base = nextCurrent[zone.id] ?? { dimmer: 200, r: 200, g: 150, b: 100, w: 100 };
          let modR = base.r;
          let modG = base.g;
          let modB = base.b;
          let modDim = base.dimmer;

          if (activeChase.effect === 'rainbow') {
            const phase = timeSec * freq + idx * 0.8;
            modR = Math.round(127.5 * (Math.sin(phase) + 1));
            modG = Math.round(127.5 * (Math.sin(phase + 2.094) + 1));
            modB = Math.round(127.5 * (Math.sin(phase + 4.188) + 1));
          } else if (activeChase.effect === 'pulse') {
            const wave = (Math.sin(timeSec * freq) + 1) / 2;
            modDim = Math.round(60 + wave * 195);
          } else if (activeChase.effect === 'wave') {
            const wave = (Math.sin(timeSec * freq - idx * 0.7) + 1) / 2;
            modR = Math.round(base.r * (0.3 + 0.7 * wave));
            modB = Math.round(base.b * (1.3 - 0.7 * wave));
          } else if (activeChase.effect === 'strobe-sweep') {
            const step = Math.floor(timeSec * (activeChase.speedBpm / 15)) % Math.max(1, enabledZones.length);
            modDim = step === idx ? 255 : Math.round(base.dimmer * 0.2);
          }

          chasedZones[zone.id] = {
            dimmer: modDim,
            r: modR,
            g: modG,
            b: modB,
            w: base.w,
          };
        });
        finalZones = chasedZones;
        changed = true;
      }
    }

    if (changed) {
      this.currentZones = finalZones;
      this.currentMaster = nextMaster;
      this.emit();
    }
  }

  private async transmitFrame() {
    if (!this.writer || !this.port || !this.txRunning || !this.config) return;
    this.txBusy = true;
    try {
      const roundedZones: Record<string, DmxRgbwValues> = {};
      for (const [id, vals] of Object.entries(this.currentZones)) {
        roundedZones[id] = {
          dimmer: Math.round(vals.dimmer),
          r: Math.round(vals.r),
          g: Math.round(vals.g),
          b: Math.round(vals.b),
          w: Math.round(vals.w),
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

  async reconnectKnownPort(mode: Exclude<DmxDriverMode, 'simulation'>): Promise<boolean> {
    const serial = (navigator as NavigatorWithSerial).serial;
    if (!serial) return false;
    try {
      const ports = await serial.getPorts();
      if (ports.length === 0) return false;
      await this.disconnect(false);
      this.activeMode = mode;
      this.connectionStatus = 'connecting';
      this.lastError = null;
      this.emit();
      await this.openPort(ports[0], mode);
      return true;
    } catch {
      this.connectionStatus = 'error';
      this.lastError = 'Falha ao reconectar à porta USB-DMX.';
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
}

export const dmxUsbEngine = new DmxUsbEngine();
