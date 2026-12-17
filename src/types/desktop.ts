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

export interface LuminaDesktopBridge {
  isDesktop: boolean;
  getDisplays: () => Promise<DesktopDisplay[]>;
  getOutputs: () => Promise<DesktopOutputStatus>;
  openOutput: (kind: 'projector' | 'stage', displayId?: number) => Promise<DesktopOutputStatus>;
  closeOutput: (kind: 'projector' | 'stage') => Promise<DesktopOutputStatus>;
  onDisplaysChanged: (callback: (displays: DesktopDisplay[]) => void) => () => void;
  onOutputsChanged: (callback: (status: DesktopOutputStatus) => void) => () => void;
}

declare global {
  interface Window {
    luminaDesktop?: LuminaDesktopBridge;
  }
}
