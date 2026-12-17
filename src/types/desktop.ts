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
  isPortable: boolean;
  lastCheckedAt?: number;
}

export interface LuminaDesktopAPI {
  isDesktop: true;
  getDisplays: () => Promise<DesktopDisplay[]>;
  getOutputs: () => Promise<DesktopOutputStatus>;
  openOutput: (kind: 'projector' | 'stage', displayId?: number) => Promise<DesktopOutputStatus>;
  closeOutput: (kind: 'projector' | 'stage') => Promise<DesktopOutputStatus>;
  onDisplaysChanged: (cb: (displays: DesktopDisplay[]) => void) => () => void;
  onOutputsChanged: (cb: (status: DesktopOutputStatus) => void) => () => void;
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
}

declare global {
  interface Window {
    luminaDesktop?: LuminaDesktopAPI;
  }
}
