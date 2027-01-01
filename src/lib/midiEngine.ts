import type { DmxLightingConfig } from '../types/worship';

export const BLE_MIDI_SERVICE_UUID = '03b80e5a-ede8-4b33-a751-6ce34ec4c700';
export const BLE_MIDI_CHARACTERISTIC_UUID = '7772e5db-3868-4112-a1a9-f2669d106bf3';

const LAST_BLE_DEVICE_KEY = 'lumina_ble_midi_last_device_v1';
const AUTO_CONNECT_BLE_KEY = 'lumina_ble_midi_autoconnect_v1';

export interface MidiDeviceItem {
  id: string;
  name: string;
  manufacturer?: string;
  state: string;
  transport?: 'midi' | 'bluetooth';
}

export interface BleScannedDeviceItem {
  deviceId: string;
  deviceName: string;
}

export interface SavedBleDeviceMeta {
  id: string;
  name: string;
  connectedAt: number;
}

export interface MidiEngineRuntimeState {
  supported: boolean;
  permissionGranted: boolean;
  blockedByPolicy: boolean;
  devices: MidiDeviceItem[];
  lastMessage: string | null;
  learningKey: string | null;
  lastError: string | null;
  bleSupported: boolean;
  bleInAppPickerSupported: boolean;
  bleScanning: boolean;
  bleConnecting: boolean;
  bleReconnecting: boolean;
  bleScannedDevices: BleScannedDeviceItem[];
  bleConnectedDevice: { id: string; name: string } | null;
  lastBleDevice: SavedBleDeviceMeta | null;
  autoConnectLastBle: boolean;
  bleError: string | null;
}

type MidiActionListener = (actionId: string, value: number) => void;
type StateListener = (state: MidiEngineRuntimeState) => void;

interface BleCharacteristicLike {
  uuid: string;
  value?: DataView | null;
  startNotifications: () => Promise<BleCharacteristicLike>;
  stopNotifications?: () => Promise<BleCharacteristicLike>;
  addEventListener: (type: string, listener: (ev: Event) => void) => void;
  removeEventListener: (type: string, listener: (ev: Event) => void) => void;
}

interface BleServiceLike {
  getCharacteristic: (uuid: string) => Promise<BleCharacteristicLike>;
}

interface BleServerLike {
  connected: boolean;
  connect: () => Promise<BleServerLike>;
  disconnect: () => void;
  getPrimaryService: (uuid: string) => Promise<BleServiceLike>;
}

interface BleDeviceLike {
  id: string;
  name?: string;
  gatt?: BleServerLike;
  watchingAdvertisements?: boolean;
  watchAdvertisements?: () => Promise<void>;
  addEventListener: (type: string, listener: (ev: Event) => void) => void;
  removeEventListener: (type: string, listener: (ev: Event) => void) => void;
}

function loadSavedBleDevice(): SavedBleDeviceMeta | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_BLE_DEVICE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedBleDeviceMeta>;
    if (typeof parsed.id === 'string' && parsed.id.trim()) {
      return {
        id: parsed.id,
        name:
          typeof parsed.name === 'string' && parsed.name.trim()
            ? parsed.name.trim()
            : 'Controlador Bluetooth MIDI',
        connectedAt:
          typeof parsed.connectedAt === 'number' && Number.isFinite(parsed.connectedAt)
            ? parsed.connectedAt
            : Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveLastBleDevice(meta: SavedBleDeviceMeta | null) {
  if (typeof window === 'undefined') return;
  try {
    if (!meta) {
      window.localStorage.removeItem(LAST_BLE_DEVICE_KEY);
    } else {
      window.localStorage.setItem(LAST_BLE_DEVICE_KEY, JSON.stringify(meta));
    }
  } catch {
    // ignore storage failures
  }
}

function loadAutoConnectBle(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(AUTO_CONNECT_BLE_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

function saveAutoConnectBle(enabled: boolean) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTO_CONNECT_BLE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage failures
  }
}

function isPermissionsPolicyError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'string'
        ? err
        : String(err ?? '');
  const lower = msg.toLowerCase();
  if (lower.includes('user gesture') || lower.includes('user activation')) {
    return false;
  }
  const inIframe = typeof window !== 'undefined' && window.self !== window.top;
  return (
    lower.includes('permissions policy') ||
    lower.includes('permission policy') ||
    lower.includes('feature policy') ||
    lower.includes('disallowed by') ||
    (inIframe && lower.includes('securityerror'))
  );
}

function withPromiseTimeout<T>(promise: Promise<T>, timeoutMs: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Decodes an Apple / MMA BLE-MIDI 1.0 GATT notification payload into individual
 * standard 2-byte or 3-byte MIDI packets. Supports packed messages and running status.
 */
export function parseBleMidiPacket(bytes: Uint8Array): Uint8Array[] {
  const messages: Uint8Array[] = [];
  if (!bytes || bytes.length < 3) return messages;
  // Byte 0 is BLE-MIDI Header (must have bit 7 set)
  if ((bytes[0] & 0x80) === 0) return messages;

  let i = 1;
  let runningStatus = 0;

  while (i < bytes.length) {
    // Skip any BLE-MIDI timestamp byte preceding a MIDI status byte
    if ((bytes[i] & 0x80) !== 0 && i + 1 < bytes.length && (bytes[i + 1] & 0x80) !== 0) {
      i += 1;
    }

    if (i >= bytes.length) break;

    let status = runningStatus;
    if ((bytes[i] & 0x80) !== 0) {
      status = bytes[i];
      i += 1;
      if (status < 0xf0) {
        runningStatus = status;
      } else {
        runningStatus = 0;
      }
    }

    if (status === 0) break;

    // System Common / SysEx / System Real-Time
    if (status >= 0xf0) {
      if (status === 0xf0) {
        // Advance past SysEx payload until 0xF7
        while (i < bytes.length) {
          if (bytes[i] === 0xf7) {
            i += 1;
            break;
          }
          i += 1;
        }
      } else if (status === 0xf1 || status === 0xf3) {
        i += 1;
      } else if (status === 0xf2) {
        i += 2;
      }
      continue;
    }

    const msgType = status & 0xf0;
    const expectedDataBytes = msgType === 0xc0 || msgType === 0xd0 ? 1 : 2;

    if (expectedDataBytes === 1) {
      if (i >= bytes.length || (bytes[i] & 0x80) !== 0) continue;
      const d1 = bytes[i++];
      messages.push(new Uint8Array([status, d1]));
    } else {
      if (i + 1 >= bytes.length || (bytes[i] & 0x80) !== 0 || (bytes[i + 1] & 0x80) !== 0) {
        continue;
      }
      const d1 = bytes[i++];
      const d2 = bytes[i++];
      messages.push(new Uint8Array([status, d1, d2]));
    }
  }

  return messages;
}

export function createInitialMidiRuntimeState(): MidiEngineRuntimeState {
  const hasNav = typeof window !== 'undefined' && 'navigator' in window;
  const hasBle = hasNav && 'bluetooth' in navigator;
  const hasDesktopBle =
    typeof window !== 'undefined' && Boolean(window.luminaDesktop?.bluetooth);
  return {
    supported: hasNav && 'requestMIDIAccess' in navigator,
    permissionGranted: false,
    blockedByPolicy: false,
    devices: [],
    lastMessage: null,
    learningKey: null,
    lastError: null,
    bleSupported: hasBle,
    bleInAppPickerSupported: hasDesktopBle,
    bleScanning: false,
    bleConnecting: false,
    bleReconnecting: false,
    bleScannedDevices: [],
    bleConnectedDevice: null,
    lastBleDevice: loadSavedBleDevice(),
    autoConnectLastBle: loadAutoConnectBle(),
    bleError: null,
  };
}

class MidiEngine {
  private midiAccess: any | null = null;
  private state: MidiEngineRuntimeState = createInitialMidiRuntimeState();
  private actionListeners: Set<MidiActionListener> = new Set();
  private stateListeners: Set<StateListener> = new Set();
  private currentConfig: DmxLightingConfig | null = null;
  private learningCallback:
    | ((mapping: { type: 'cc' | 'note' | 'pc'; number: number }) => void)
    | null = null;

  private activeBleDevice: BleDeviceLike | null = null;
  private activeBleChar: BleCharacteristicLike | null = null;
  private bleManualDisconnect = false;
  private bleAutoReconnectTimer: number | null = null;
  private autoReconnectInFlight = false;
  private autoReconnectBooted = false;
  private desktopBleListenersWired = false;
  private desktopBleUnsubs: Array<() => void> = [];

  private readonly onBleCharacteristicChanged = (ev: Event) => {
    const target = ev.target as unknown as BleCharacteristicLike | null;
    const view = target?.value;
    if (!view) return;
    const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
    const packets = parseBleMidiPacket(bytes);
    for (const pkt of packets) {
      this.handleMidiMessage({ data: pkt });
    }
  };

  private readonly onBleDisconnected = () => {
    const prevName = this.state.bleConnectedDevice?.name || this.state.lastBleDevice?.name || 'Bluetooth';
    this.cleanupBleCharOnly();
    this.state.bleConnectedDevice = null;
    this.updateDevicesList();
    if (!this.bleManualDisconnect && this.state.autoConnectLastBle && this.state.lastBleDevice) {
      this.state.bleError = `${prevName} desconectou. Aguardando para reconectar automaticamente...`;
      this.notifyState();
      this.ensureAutoReconnectLoop();
    } else {
      this.notifyState();
    }
  };

  constructor() {
    this.wireDesktopBluetoothEvents();
  }

  private wireDesktopBluetoothEvents() {
    if (this.desktopBleListenersWired || typeof window === 'undefined') return;
    const bt = window.luminaDesktop?.bluetooth;
    if (!bt) return;
    this.desktopBleListenersWired = true;
    const unsubDevices = bt.onDevicesUpdated((devices) => {
      const sorted = [...devices].sort((a, b) => {
        const lastId = this.state.lastBleDevice?.id;
        const lastName = this.state.lastBleDevice?.name?.toLowerCase();
        const aIsLast = a.deviceId === lastId || (lastName && a.deviceName.toLowerCase() === lastName);
        const bIsLast = b.deviceId === lastId || (lastName && b.deviceName.toLowerCase() === lastName);
        if (aIsLast && !bIsLast) return -1;
        if (!aIsLast && bIsLast) return 1;
        const aNamed = !a.deviceName.startsWith('Dispositivo Bluetooth sem nome');
        const bNamed = !b.deviceName.startsWith('Dispositivo Bluetooth sem nome');
        if (aNamed && !bNamed) return -1;
        if (!aNamed && bNamed) return 1;
        return a.deviceName.localeCompare(b.deviceName, 'pt-BR');
      });
      this.state.bleScannedDevices = sorted;
      this.notifyState();
    });
    const unsubStopped = bt.onScanStopped(() => {
      this.state.bleScanning = false;
      this.notifyState();
    });
    this.desktopBleUnsubs.push(unsubDevices, unsubStopped);
  }

  public subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener({ ...this.state });
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public subscribeActions(listener: MidiActionListener): () => void {
    this.actionListeners.add(listener);
    return () => {
      this.actionListeners.delete(listener);
    };
  }

  public syncConfig(config: DmxLightingConfig, options?: { skipAutoReconnect?: boolean }) {
    this.currentConfig = config;
    if (
      !options?.skipAutoReconnect &&
      config.midiEnabled &&
      !this.midiAccess &&
      this.state.supported &&
      !this.state.blockedByPolicy
    ) {
      void this.initMidi({ silent: true });
    }
    if (!this.autoReconnectBooted && !options?.skipAutoReconnect) {
      this.autoReconnectBooted = true;
      if (this.state.autoConnectLastBle && this.state.lastBleDevice && this.state.bleSupported) {
        void this.tryAutoReconnectBluetooth();
        this.ensureAutoReconnectLoop();
      }
    }
  }

  public async initMidi(options?: { silent?: boolean }): Promise<boolean> {
    if (!this.state.supported) {
      if (!options?.silent) {
        this.state.lastError =
          'Web MIDI não está disponível neste navegador. Use a conexão Bluetooth direta abaixo ou o aplicativo Desktop.';
        this.notifyState();
      }
      return false;
    }
    try {
      const nav = navigator as unknown as {
        requestMIDIAccess?: (options?: { sysex?: boolean }) => Promise<any>;
      };
      if (!nav.requestMIDIAccess) return false;

      const access = await nav.requestMIDIAccess({ sysex: false });
      this.midiAccess = access;
      this.state.permissionGranted = true;
      this.state.blockedByPolicy = false;
      this.state.lastError = null;
      this.updateDevicesList();

      access.onstatechange = () => {
        this.updateDevicesList();
      };

      if (access.inputs && typeof access.inputs.values === 'function') {
        for (const input of access.inputs.values()) {
          input.onmidimessage = (event: any) => this.handleMidiMessage(event);
        }
      }

      this.notifyState();
      return true;
    } catch (err) {
      this.state.permissionGranted = false;
      const blocked = isPermissionsPolicyError(err);
      this.state.blockedByPolicy = blocked;
      if (blocked) {
        this.state.lastError =
          'O navegador bloqueou o acesso MIDI dentro desta janela incorporada (Permissions-Policy). Use o aplicativo Desktop ou abra o Lumina em uma aba própria.';
      } else {
        this.state.lastError =
          err instanceof Error && err.message
            ? `Acesso MIDI bloqueado: ${err.message}`
            : 'Permissão MIDI negada pelo navegador ou sistema operacional.';
      }
      this.notifyState();
      return false;
    }
  }

  public async scanAndConnectBluetooth(): Promise<boolean> {
    this.wireDesktopBluetoothEvents();
    const nav = navigator as unknown as {
      bluetooth?: {
        requestDevice?: (opts: Record<string, unknown>) => Promise<BleDeviceLike>;
        getDevices?: () => Promise<BleDeviceLike[]>;
      };
    };

    if (!nav.bluetooth || typeof nav.bluetooth.requestDevice !== 'function') {
      const insecureHttp =
        typeof window !== 'undefined' &&
        window.isSecureContext === false;
      this.state.bleError = insecureHttp
        ? 'O navegador bloqueia Bluetooth em endereço HTTP comum. Use HTTPS (QR Code HTTPS), localhost ou o Lumina Desktop.'
        : 'Bluetooth Web não é suportado neste navegador. Use Google Chrome, Microsoft Edge ou o Lumina Desktop.';
      this.notifyState();
      return false;
    }

    // Stop background auto-reconnect & clear any orphaned desktop scan before opening a new picker
    this.bleManualDisconnect = false;
    this.stopAutoReconnectLoop();
    try {
      await window.luminaDesktop?.bluetooth?.cancelScan?.();
    } catch {
      // ignore desktop cancel errors
    }

    this.state.bleError = null;
    this.state.bleScannedDevices = [];
    this.state.bleScanning = true;
    this.notifyState();

    try {
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [BLE_MIDI_SERVICE_UUID, 'device_information', 'battery_service'],
      });
      this.state.bleScanning = false;
      this.state.bleScannedDevices = [];
      this.notifyState();
      return await this.connectToBleDevice(device);
    } catch (err) {
      this.state.bleScanning = false;
      this.state.bleScannedDevices = [];
      const msg = err instanceof Error ? err.message : String(err ?? '');
      const lower = msg.toLowerCase();
      if (
        lower.includes('cancel') ||
        lower.includes('chosen') ||
        (err instanceof Error && err.name === 'NotFoundError')
      ) {
        // User cancelled or closed the picker — do not show an error
        this.state.bleError = null;
      } else if (isPermissionsPolicyError(err)) {
        this.state.blockedByPolicy = true;
        this.state.bleError =
          'Bluetooth bloqueado nesta janela incorporada. Abra em nova aba ou use o Lumina Desktop.';
      } else if (lower.includes('user gesture') || lower.includes('user activation')) {
        this.state.bleError =
          'Clique diretamente no botão "Procurar Bluetooth MIDI" na janela principal para autorizar a busca.';
      } else {
        this.state.bleError = msg
          ? `Não foi possível buscar dispositivos Bluetooth: ${msg}`
          : 'Não foi possível iniciar a busca Bluetooth.';
      }
      this.notifyState();
      return false;
    }
  }

  public async selectBluetoothScanDevice(deviceId: string): Promise<void> {
    const bt = window.luminaDesktop?.bluetooth;
    if (bt) {
      this.state.bleConnecting = true;
      this.notifyState();
      await bt.selectDevice(deviceId);
    }
  }

  public async cancelBluetoothScan(): Promise<void> {
    this.state.bleScanning = false;
    this.state.bleScannedDevices = [];
    this.notifyState();
    const bt = window.luminaDesktop?.bluetooth;
    if (bt) {
      await bt.cancelScan();
    }
  }

  public async tryAutoReconnectBluetooth(options?: { manual?: boolean }): Promise<boolean> {
    if (this.autoReconnectInFlight || this.state.bleScanning || this.state.bleConnecting) {
      return false;
    }
    if (this.state.bleConnectedDevice && this.activeBleDevice?.gatt?.connected) {
      return true;
    }
    const saved = this.state.lastBleDevice;
    if (!saved) {
      if (options?.manual) {
        this.state.bleError = 'Nenhum dispositivo Bluetooth salvo anteriormente.';
        this.notifyState();
      }
      return false;
    }

    const nav = navigator as unknown as {
      bluetooth?: {
        getDevices?: () => Promise<BleDeviceLike[]>;
      };
    };

    if (!nav.bluetooth || typeof nav.bluetooth.getDevices !== 'function') {
      if (options?.manual) {
        // Fall back to opening the scanner if silent getDevices isn't available
        return await this.scanAndConnectBluetooth();
      }
      return false;
    }

    this.autoReconnectInFlight = true;
    this.state.bleReconnecting = true;
    if (options?.manual) {
      this.state.bleError = null;
    }
    this.notifyState();

    try {
      const devices = await nav.bluetooth.getDevices();
      const target =
        devices.find((d) => d.id === saved.id) ||
        devices.find(
          (d) =>
            d.name &&
            saved.name &&
            d.name.trim().toLowerCase() === saved.name.trim().toLowerCase()
        );

      if (!target) {
        if (options?.manual) {
          this.state.bleError = `"${saved.name}" precisa ser selecionado novamente na busca Bluetooth.`;
          this.state.bleReconnecting = false;
          this.notifyState();
          return await this.scanAndConnectBluetooth();
        }
        return false;
      }

      const ok = await this.connectToBleDevice(target, { quiet: !options?.manual });
      if (ok) {
        return true;
      }

      // Only watch advertisements AFTER direct connect fails so scan & connect don't collide on Windows BLE
      if (typeof target.watchAdvertisements === 'function' && !target.watchingAdvertisements) {
        try {
          const onAdv = () => {
            target.removeEventListener('advertisementreceived', onAdv);
            if (!this.state.bleConnectedDevice && !this.bleManualDisconnect) {
              void this.connectToBleDevice(target, { quiet: true });
            }
          };
          target.addEventListener('advertisementreceived', onAdv);
          void target.watchAdvertisements().catch(() => {});
        } catch {
          // ignore if advertisements unsupported
        }
      }

      if (options?.manual) {
        this.state.bleError = `Não foi possível reconectar em "${saved.name}". Confirme se o aparelho está ligado e próximo.`;
      }
      return false;
    } catch {
      if (options?.manual) {
        this.state.bleError = `Falha ao tentar reconectar em "${saved.name}".`;
      }
      return false;
    } finally {
      this.autoReconnectInFlight = false;
      this.state.bleReconnecting = false;
      this.notifyState();
    }
  }

  private async tryAttachOsMidiFallback(deviceName?: string): Promise<boolean> {
    if (!this.state.supported || this.state.blockedByPolicy) return false;
    const beforeIds = new Set(this.state.devices.map((d) => d.id));
    const midiOk = await this.initMidi({ silent: true });
    if (!midiOk || !this.midiAccess?.inputs) return false;
    const cleanTarget = (deviceName || '').trim().toLowerCase();
    for (const input of this.midiAccess.inputs.values()) {
      const inputName = String(input.name || '').trim().toLowerCase();
      const nameMatches =
        cleanTarget.length >= 3 &&
        (inputName.includes(cleanTarget) || cleanTarget.includes(inputName));
      const isNewInput = !beforeIds.has(input.id);
      if (nameMatches || isNewInput) {
        this.state.bleError = null;
        this.state.lastError = null;
        this.updateDevicesList();
        return true;
      }
    }
    return false;
  }

  private async connectToBleDevice(
    device: BleDeviceLike,
    options?: { quiet?: boolean }
  ): Promise<boolean> {
    if (!device || !device.gatt) {
      if (!options?.quiet) {
        this.state.bleError = 'Este dispositivo Bluetooth não oferece conexão GATT BLE.';
        this.notifyState();
      }
      return false;
    }

    this.bleManualDisconnect = false;
    this.state.bleConnecting = true;
    if (!options?.quiet) {
      this.state.bleError = null;
    }
    this.notifyState();

    let lastErr: unknown = null;
    try {
      // Tear down previous BLE device safely if switching devices
      if (this.activeBleDevice && this.activeBleDevice.id !== device.id) {
        this.disconnectBluetoothInternal(false);
      }

      const maxAttempts = options?.quiet ? 2 : 3;
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          device.removeEventListener('gattserverdisconnected', this.onBleDisconnected);
          const server = device.gatt.connected
            ? device.gatt
            : await withPromiseTimeout(
                device.gatt.connect(),
                10000,
                'Tempo esgotado ao conectar no dispositivo Bluetooth.'
              );

          const service = await withPromiseTimeout(
            server.getPrimaryService(BLE_MIDI_SERVICE_UUID),
            8000,
            'Tempo esgotado ao localizar o serviço BLE MIDI.'
          );
          const characteristic = await withPromiseTimeout(
            service.getCharacteristic(BLE_MIDI_CHARACTERISTIC_UUID),
            8000,
            'Tempo esgotado ao abrir canal de dados MIDI.'
          );

          this.cleanupBleCharOnly();
          characteristic.addEventListener('characteristicvaluechanged', this.onBleCharacteristicChanged);
          await withPromiseTimeout(
            characteristic.startNotifications(),
            8000,
            'Tempo esgotado ao ativar leitura MIDI.'
          );

          device.addEventListener('gattserverdisconnected', this.onBleDisconnected);

          const devName = device.name?.trim() || 'Controlador Bluetooth MIDI';
          const meta: SavedBleDeviceMeta = {
            id: device.id,
            name: devName,
            connectedAt: Date.now(),
          };
          this.activeBleDevice = device;
          this.activeBleChar = characteristic;
          this.state.bleConnectedDevice = { id: device.id, name: devName };
          this.state.lastBleDevice = meta;
          this.state.bleError = null;
          this.state.blockedByPolicy = false;
          saveLastBleDevice(meta);
          this.stopAutoReconnectLoop();
          this.updateDevicesList();
          return true;
        } catch (err) {
          lastErr = err;
          try {
            if (device.gatt?.connected) {
              device.gatt.disconnect();
            }
          } catch {
            // ignore disconnect cleanup
          }
          const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
          const missingService = msg.includes('no services matching');
          if (missingService || attempt >= maxAttempts) {
            break;
          }
          await delayMs(400);
        }
      }

      // If Windows/macOS already paired the controller natively as an OS MIDI port, attach via Web MIDI automatically
      const fallbackAttached = await this.tryAttachOsMidiFallback(device.name);
      if (fallbackAttached) {
        return true;
      }

      const msg = lastErr instanceof Error ? lastErr.message : String(lastErr ?? '');
      const lower = msg.toLowerCase();
      if (!options?.quiet) {
        if (lower.includes('no services matching') || lower.includes('service')) {
          this.state.bleError =
            `"${device.name || 'Dispositivo'}" conectou via Bluetooth, mas não expôs o perfil BLE MIDI (UUID 03b80e5a). Verifique se a pedaleira/teclado está em modo BLE MIDI ou clique em "Ativar MIDI (USB / Sistema)" caso já esteja pareado no Windows.`;
        } else {
          this.state.bleError = msg
            ? `Erro ao conectar no Bluetooth: ${msg}`
            : 'Falha ao conectar no dispositivo Bluetooth.';
        }
      }
      return false;
    } finally {
      this.state.bleConnecting = false;
      this.notifyState();
    }
  }

  public disconnectBluetooth() {
    this.bleManualDisconnect = true;
    this.stopAutoReconnectLoop();
    this.disconnectBluetoothInternal(true);
  }

  public forgetLastBluetoothDevice() {
    this.bleManualDisconnect = true;
    this.stopAutoReconnectLoop();
    this.disconnectBluetoothInternal(false);
    this.state.lastBleDevice = null;
    this.state.bleError = null;
    saveLastBleDevice(null);
    this.updateDevicesList();
  }

  public setAutoConnectLastBle(enabled: boolean) {
    this.state.autoConnectLastBle = enabled;
    saveAutoConnectBle(enabled);
    if (enabled && !this.state.bleConnectedDevice && this.state.lastBleDevice) {
      this.bleManualDisconnect = false;
      void this.tryAutoReconnectBluetooth();
      this.ensureAutoReconnectLoop();
    } else if (!enabled) {
      this.stopAutoReconnectLoop();
    }
    this.notifyState();
  }

  private cleanupBleCharOnly() {
    if (this.activeBleChar) {
      try {
        this.activeBleChar.removeEventListener(
          'characteristicvaluechanged',
          this.onBleCharacteristicChanged
        );
        void this.activeBleChar.stopNotifications?.().catch(() => {});
      } catch {
        // ignore
      }
      this.activeBleChar = null;
    }
  }

  private disconnectBluetoothInternal(notify = true) {
    this.cleanupBleCharOnly();
    if (this.activeBleDevice) {
      try {
        this.activeBleDevice.removeEventListener('gattserverdisconnected', this.onBleDisconnected);
        if (this.activeBleDevice.gatt?.connected) {
          this.activeBleDevice.gatt.disconnect();
        }
      } catch {
        // ignore
      }
      this.activeBleDevice = null;
    }
    this.state.bleConnectedDevice = null;
    if (notify) {
      this.updateDevicesList();
    }
  }

  private ensureAutoReconnectLoop() {
    if (typeof window === 'undefined') return;
    if (this.bleAutoReconnectTimer !== null) return;
    this.bleAutoReconnectTimer = window.setInterval(() => {
      if (
        this.bleManualDisconnect ||
        !this.state.autoConnectLastBle ||
        !this.state.lastBleDevice ||
        this.state.bleConnectedDevice ||
        this.state.bleScanning
      ) {
        if (this.state.bleConnectedDevice || !this.state.autoConnectLastBle || !this.state.lastBleDevice) {
          this.stopAutoReconnectLoop();
        }
        return;
      }
      void this.tryAutoReconnectBluetooth();
    }, 5500);
  }

  private stopAutoReconnectLoop() {
    if (this.bleAutoReconnectTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bleAutoReconnectTimer);
      this.bleAutoReconnectTimer = null;
    }
  }

  public startLearn(
    actionKey: string,
    callback: (mapping: { type: 'cc' | 'note' | 'pc'; number: number }) => void
  ) {
    this.state.learningKey = actionKey;
    this.learningCallback = callback;
    this.notifyState();
  }

  public cancelLearn() {
    this.state.learningKey = null;
    this.learningCallback = null;
    this.notifyState();
  }

  public suspend() {
    this.currentConfig = null;
    this.state.learningKey = null;
    this.learningCallback = null;
    this.stopAutoReconnectLoop();
    this.disconnectBluetoothInternal(false);
    if (this.midiAccess) {
      try {
        this.midiAccess.onstatechange = null;
        if (this.midiAccess.inputs && typeof this.midiAccess.inputs.values === 'function') {
          for (const input of this.midiAccess.inputs.values()) {
            input.onmidimessage = null;
          }
        }
      } catch {
        // ignore cleanup errors
      }
      this.midiAccess = null;
    }
    this.state.permissionGranted = false;
    this.state.devices = [];
    this.state.lastMessage = null;
    this.state.lastError = null;
    this.state.bleError = null;
    this.notifyState();
  }

  private updateDevicesList() {
    const devices: MidiDeviceItem[] = [];
    if (this.state.bleConnectedDevice) {
      devices.push({
        id: `ble:${this.state.bleConnectedDevice.id}`,
        name: this.state.bleConnectedDevice.name,
        manufacturer: 'Bluetooth MIDI (BLE)',
        state: 'connected',
        transport: 'bluetooth',
      });
    }
    if (this.midiAccess && this.midiAccess.inputs) {
      for (const input of this.midiAccess.inputs.values()) {
        devices.push({
          id: input.id,
          name: input.name || 'Controlador MIDI Desconhecido',
          manufacturer: input.manufacturer || 'MIDI Input',
          state: input.state || 'connected',
          transport: 'midi',
        });
        input.onmidimessage = (event: any) => this.handleMidiMessage(event);
      }
    }
    this.state.devices = devices;
    this.notifyState();
  }

  private handleMidiMessage(event: { data: Uint8Array }) {
    const data = event.data;
    if (!data || data.length < 2) return;

    const status = data[0];
    const data1 = data[1]; // CC number, Note number, or Program Change number
    const data2 = data.length > 2 ? data[2] : 127; // Velocity or CC value (127 for Program Change)

    const messageType = status & 0xf0;
    // 0x90 = Note On, 0xB0 = Control Change, 0xC0 = Program Change
    const isNoteOn = messageType === 0x90 && data2 > 0;
    const isCc = messageType === 0xb0;
    const isPc = messageType === 0xc0;

    if (!isNoteOn && !isCc && !isPc) return;

    const type: 'cc' | 'note' | 'pc' = isCc ? 'cc' : isPc ? 'pc' : 'note';
    const number = data1;

    this.state.lastMessage = isPc
      ? `PC #${number}`
      : `${type.toUpperCase()} #${number} (Val: ${data2})`;
    this.notifyState();

    // If MIDI Learn is active, capture it (ignore CC release 0 during learn if a button was just released)
    if (this.state.learningKey && this.learningCallback) {
      if (isCc && data2 === 0) return;
      const capturedMapping = { type, number };
      const cb = this.learningCallback;
      this.cancelLearn();
      cb(capturedMapping);
      return;
    }

    // Otherwise, check mapped actions from currentConfig
    if (!this.currentConfig || !this.currentConfig.midiEnabled) return;

    const mappings = this.currentConfig.midiMappings ?? {};
    for (const [actionId, mapping] of Object.entries(mappings)) {
      if (mapping.type === type && mapping.number === number) {
        const isContinuousAction = actionId === 'action-master-dimmer';
        if (isCc && !isContinuousAction && data2 === 0) {
          continue;
        }
        for (const listener of this.actionListeners) {
          listener(actionId, data2);
        }
      }
    }
  }

  private notifyState() {
    const snapshot: MidiEngineRuntimeState = {
      ...this.state,
      devices: [...this.state.devices],
      bleScannedDevices: [...this.state.bleScannedDevices],
      bleConnectedDevice: this.state.bleConnectedDevice ? { ...this.state.bleConnectedDevice } : null,
      lastBleDevice: this.state.lastBleDevice ? { ...this.state.lastBleDevice } : null,
    };
    for (const l of this.stateListeners) {
      l(snapshot);
    }
  }
}

export const midiEngine = new MidiEngine();
