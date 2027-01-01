import type { EmetTranslationId } from './emetDataLoader';
import type { DmxDriverRuntimeState } from './dmxUsbDriver';
import type { MidiEngineRuntimeState } from './midiEngine';
import type { StudioCatalogState } from '../types/studio';
import type {
  DmxDriverMode,
  DmxLightingConfig,
  EmetOutline,
} from '../types/worship';

export const MODULE_SYNC_CHANNEL_NAME = 'lumina-modules-sync';

export type ModuleSyncMessage =
  | { type: 'studio:catalog-updated'; catalog: StudioCatalogState; senderId: string }
  | { type: 'studio:media-updated'; senderId: string }
  | { type: 'studio:open-art'; artId: string; senderId: string }
  | {
      type: 'emet:project-verse';
      bookId: number;
      chapter: number;
      verse: number;
      text: string;
      translation: EmetTranslationId;
      senderId: string;
    }
  | {
      type: 'emet:send-outline';
      outline: EmetOutline;
      options: { addToService: boolean; openInLumina: boolean };
      senderId: string;
    }
  | {
      type: 'emet:project-outline-block';
      outline: EmetOutline;
      blockIndex: number;
      senderId: string;
    }
  | { type: 'emet:outlines-updated'; outlines: EmetOutline[]; senderId: string }
  | { type: 'dmx:request-state'; senderId: string }
  | {
      type: 'dmx:state-sync';
      config?: DmxLightingConfig;
      runtime: DmxDriverRuntimeState;
      midiRuntime: MidiEngineRuntimeState;
      senderId: string;
    }
  | { type: 'dmx:update-config'; config: DmxLightingConfig; senderId: string }
  | { type: 'dmx:trigger-scene'; sceneId: string; senderId: string }
  | { type: 'dmx:toggle-blackout'; senderId: string }
  | { type: 'dmx:flash-hold'; buttonId: string; senderId: string }
  | { type: 'dmx:flash-release'; buttonId?: string; senderId: string }
  | {
      type: 'dmx:connect-usb';
      mode: Exclude<DmxDriverMode, 'simulation'>;
      portGranted?: boolean;
      portInfo?: { usbVendorId?: number; usbProductId?: number };
      senderId: string;
    }
  | { type: 'dmx:disconnect-usb'; senderId: string }
  | { type: 'dmx:init-midi'; senderId: string }
  | { type: 'dmx:scan-ble'; senderId: string }
  | { type: 'dmx:select-ble'; deviceId: string; senderId: string }
  | { type: 'dmx:cancel-ble'; senderId: string }
  | { type: 'dmx:reconnect-ble'; senderId: string }
  | { type: 'dmx:disconnect-ble'; senderId: string }
  | { type: 'dmx:forget-ble'; senderId: string }
  | { type: 'dmx:toggle-ble-auto'; enabled: boolean; senderId: string }
  | { type: 'dmx:toggle-midi'; enabled: boolean; senderId: string }
  | { type: 'dmx:start-learn'; actionKey: string; senderId: string }
  | { type: 'dmx:cancel-learn'; senderId: string }
  | { type: 'dmx:midi-action'; actionId: string; value: number; senderId: string }
  | { type: 'ig:open-phone-qr-https'; senderId: string }
  | { type: 'ig:open-studio'; senderId: string };

const WINDOW_INSTANCE_ID = `win-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

let sharedChannel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  if (!sharedChannel) {
    try {
      sharedChannel = new BroadcastChannel(MODULE_SYNC_CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return sharedChannel;
}

export function getModuleWindowSenderId(): string {
  return WINDOW_INSTANCE_ID;
}

type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;

export function postModuleSync(payload: DistributiveOmit<ModuleSyncMessage, 'senderId'>): void {
  const ch = getChannel();
  if (!ch) return;
  try {
    ch.postMessage({ ...payload, senderId: WINDOW_INSTANCE_ID } as ModuleSyncMessage);
  } catch {
    // ignore closed channel or serialization failure
  }
}

export function subscribeModuleSync(handler: (msg: ModuleSyncMessage) => void): () => void {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return () => {};
  }
  let ch: BroadcastChannel | null = null;
  try {
    ch = new BroadcastChannel(MODULE_SYNC_CHANNEL_NAME);
  } catch {
    return () => {};
  }
  const onMessage = (event: MessageEvent<ModuleSyncMessage>) => {
    const data = event.data;
    if (!data || typeof data !== 'object' || data.senderId === WINDOW_INSTANCE_ID) {
      return;
    }
    handler(data);
  };
  ch.addEventListener('message', onMessage);
  return () => {
    ch?.removeEventListener('message', onMessage);
    try {
      ch?.close();
    } catch {
      // ignore
    }
  };
}
