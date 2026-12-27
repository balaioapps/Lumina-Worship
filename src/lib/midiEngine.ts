import type { DmxLightingConfig } from '../types/worship';

export interface MidiDeviceItem {
  id: string;
  name: string;
  manufacturer?: string;
  state: string;
}

export interface MidiEngineRuntimeState {
  supported: boolean;
  permissionGranted: boolean;
  devices: MidiDeviceItem[];
  lastMessage: string | null;
  learningKey: string | null;
  lastError: string | null;
}

type MidiActionListener = (actionId: string, value: number) => void;
type StateListener = (state: MidiEngineRuntimeState) => void;

class MidiEngine {
  private midiAccess: any | null = null;
  private state: MidiEngineRuntimeState = {
    supported: typeof window !== 'undefined' && 'navigator' in window && 'requestMIDIAccess' in navigator,
    permissionGranted: false,
    devices: [],
    lastMessage: null,
    learningKey: null,
    lastError: null,
  };
  private actionListeners: Set<MidiActionListener> = new Set();
  private stateListeners: Set<StateListener> = new Set();
  private currentConfig: DmxLightingConfig | null = null;
  private learningCallback: ((mapping: { type: 'cc' | 'note'; number: number }) => void) | null = null;

  constructor() {
    // init check
  }

  public subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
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

  public syncConfig(config: DmxLightingConfig) {
    this.currentConfig = config;
    if (config.midiEnabled && !this.midiAccess && this.state.supported) {
      void this.initMidi();
    }
  }

  public async initMidi(): Promise<boolean> {
    if (!this.state.supported) {
      this.state.lastError =
        'Web MIDI não é suportado neste navegador. Use Google Chrome, Microsoft Edge ou o aplicativo Desktop.';
      this.notifyState();
      return false;
    }
    try {
      const nav = navigator as unknown as { requestMIDIAccess?: (options?: { sysex?: boolean }) => Promise<any> };
      if (!nav.requestMIDIAccess) return false;

      const access = await nav.requestMIDIAccess({ sysex: false });
      this.midiAccess = access;
      this.state.permissionGranted = true;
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
      this.state.lastError =
        err instanceof Error && err.message
          ? `Acesso MIDI bloqueado: ${err.message}`
          : 'Permissão MIDI negada pelo navegador ou sistema operacional.';
      this.notifyState();
      return false;
    }
  }

  public startLearn(actionKey: string, callback: (mapping: { type: 'cc' | 'note'; number: number }) => void) {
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
    this.notifyState();
  }

  private updateDevicesList() {
    if (!this.midiAccess || !this.midiAccess.inputs) return;
    const devices: MidiDeviceItem[] = [];
    for (const input of this.midiAccess.inputs.values()) {
      devices.push({
        id: input.id,
        name: input.name || 'Controlador MIDI Desconhecido',
        manufacturer: input.manufacturer,
        state: input.state,
      });
      input.onmidimessage = (event: any) => this.handleMidiMessage(event);
    }
    this.state.devices = devices;
    this.notifyState();
  }

  private handleMidiMessage(event: { data: Uint8Array }) {
    const data = event.data;
    if (!data || data.length < 2) return;

    const status = data[0];
    const data1 = data[1]; // CC number or Note number
    const data2 = data.length > 2 ? data[2] : 127; // Velocity or CC value

    const messageType = status & 0xf0;
    // 0x90 = Note On, 0xB0 = Control Change
    const isNoteOn = messageType === 0x90 && data2 > 0;
    const isCc = messageType === 0xb0;

    if (!isNoteOn && !isCc) return;

    const type: 'cc' | 'note' = isCc ? 'cc' : 'note';
    const number = data1;

    this.state.lastMessage = `${type.toUpperCase()} #${number} (Val: ${data2})`;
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
        // Trigger/toggle actions (buttons/pads) ignore CC release value 0 so momentary pads only fire on press.
        // Continuous fader actions (like action-master-dimmer) receive the full 0..127 CC range.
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
    for (const l of this.stateListeners) {
      l({ ...this.state });
    }
  }
}

export const midiEngine = new MidiEngine();
