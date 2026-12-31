export interface DesktopDisplay {
  id: number;
  index: number;
  isPrimary: boolean;
  label: string;
  width: number;
  height: number;
  x: number;
  y: number;
}

export interface DesktopOutputStatus {
  projectorOpen: boolean;
  stageOpen: boolean;
  projectorDisplayId: number | null;
  stageDisplayId: number | null;
}

export type DesktopUpdateStatus =
  | 'unconfigured'
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'up-to-date'
  | 'error';

export interface DesktopUpdateState {
  status: DesktopUpdateStatus;
  currentVersion: string;
  availableVersion?: string;
  releaseNotes?: string;
  downloadPercent?: number;
  errorMessage?: string;
  repo: string;
  hasToken: boolean;
  lastCheckedAt?: number;
}

export type DesktopModuleId = 'studio' | 'emet-pc' | 'dmx' | 'instagram-live';

export type DesktopOpenModulesStatus = Record<DesktopModuleId, boolean>;

export interface LuminaDesktopAPI {
  isDesktop: true;
  getDisplays: () => Promise<DesktopDisplay[]>;
  getOutputs: () => Promise<DesktopOutputStatus>;
  openOutput: (kind: 'projector' | 'stage', displayId?: number) => Promise<DesktopOutputStatus>;
  closeOutput: (kind: 'projector' | 'stage') => Promise<DesktopOutputStatus>;
  onDisplaysChanged: (cb: (displays: DesktopDisplay[]) => void) => () => void;
  onOutputsChanged: (cb: (status: DesktopOutputStatus) => void) => () => void;
  getOpenModules?: () => Promise<DesktopOpenModulesStatus>;
  openModule?: (
    moduleId: DesktopModuleId,
    options?: { artId?: string }
  ) => Promise<DesktopOpenModulesStatus>;
  closeModule?: (moduleId: DesktopModuleId) => Promise<DesktopOpenModulesStatus>;
  focusMainWindow?: () => Promise<boolean>;
  isMainWindowOpen?: () => Promise<boolean>;
  onMainWindowStateChanged?: (cb: (isOpen: boolean) => void) => () => void;
  onModulesChanged?: (cb: (status: DesktopOpenModulesStatus) => void) => () => void;
  getUpdateState: () => Promise<DesktopUpdateState>;
  saveUpdaterConfig: (payload: {
    repo: string;
    token?: string;
    clearToken?: boolean;
  }) => Promise<DesktopUpdateState>;
  checkForUpdates: () => Promise<DesktopUpdateState>;
  downloadUpdate: () => Promise<DesktopUpdateState>;
  installUpdate: () => Promise<void>;
  onUpdateStateChanged: (cb: (state: DesktopUpdateState) => void) => () => void;
  openExternalUrl?: (url: string) => Promise<boolean>;
  igLive?: {
    getStatus: () => Promise<{
      state: 'idle' | 'starting' | 'live' | 'reconnecting' | 'error';
      startedAt: number | null;
      elapsedSeconds: number;
      error: string | null;
      ffmpegAvailable: boolean;
      ffmpegPath: string | null;
      bytesSent: number;
      bitrateKbps: number;
      fps: number;
      reconnectAttempt: number;
      spawnSeq?: number;
    }>;
    start: (payload: { rtmpUrl: string; streamKey: string; mimeType: string }) => Promise<{
      ok: boolean;
      error: string | null;
      status: {
        state: 'idle' | 'starting' | 'live' | 'reconnecting' | 'error';
        startedAt: number | null;
        elapsedSeconds: number;
        error: string | null;
        ffmpegAvailable: boolean;
        ffmpegPath: string | null;
        bytesSent: number;
        bitrateKbps: number;
        fps: number;
        reconnectAttempt: number;
        spawnSeq?: number;
      };
    }>;
    writeChunk: (chunk: ArrayBuffer | Uint8Array, spawnSeq?: number) => void;
    stop: () => Promise<{
      state: 'idle' | 'starting' | 'live' | 'reconnecting' | 'error';
      startedAt: number | null;
      elapsedSeconds: number;
      error: string | null;
      ffmpegAvailable: boolean;
      ffmpegPath: string | null;
      bytesSent: number;
      bitrateKbps: number;
      fps: number;
      reconnectAttempt: number;
      spawnSeq?: number;
    }>;
    onStatusChanged: (
      cb: (status: {
        state: 'idle' | 'starting' | 'live' | 'reconnecting' | 'error';
        startedAt: number | null;
        elapsedSeconds: number;
        error: string | null;
        ffmpegAvailable: boolean;
        ffmpegPath: string | null;
        bytesSent: number;
        bitrateKbps: number;
        fps: number;
        reconnectAttempt: number;
        spawnSeq?: number;
      }) => void
    ) => () => void;
  };
  bluetooth?: {
    selectDevice: (deviceId: string) => Promise<boolean>;
    cancelScan: () => Promise<boolean>;
    onDevicesUpdated: (
      cb: (devices: Array<{ deviceId: string; deviceName: string }>) => void
    ) => () => void;
    onScanStopped: (cb: (info: { selectedDeviceId: string | null }) => void) => () => void;
  };
}

declare global {
  interface Window {
    luminaDesktop?: LuminaDesktopAPI;
  }
}
