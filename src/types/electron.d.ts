export type ElectronMenuAction =
  | 'new-project'
  | 'open-projects'
  | 'open-project-file'
  | 'save-project'
  | 'export-react'
  | 'export-html'
  | 'export-svg'
  | 'undo'
  | 'redo'
  | 'toggle-code'
  | 'toggle-theme'
  | 'zoom-in'
  | 'zoom-out'
  | 'zoom-reset';

export interface ElectronRuntimeInfo {
  isElectron: boolean;
  appName: string;
  appVersion: string;
  platform: string;
  arch: string;
  electronVersion: string;
  chromeVersion: string;
  nodeVersion: string;
}

export interface ElectronSaveFilePayload {
  content: string;
  defaultFileName: string;
}

export interface ElectronSaveFileResult {
  saved: boolean;
  canceled?: boolean;
  fileName?: string;
  error?: string;
}

export interface ElectronOpenProjectResult {
  opened: boolean;
  canceled?: boolean;
  fileName?: string;
  content?: string;
  error?: string;
}

export interface ElectronOpenUrlResult {
  opened: boolean;
  error?: string;
}

export interface ElectronStudioBridge {
  readonly isElectron: true;
  readonly platform: string;
  getRuntimeInfo: () => Promise<ElectronRuntimeInfo>;
  saveFile: (payload: ElectronSaveFilePayload) => Promise<ElectronSaveFileResult>;
  openProjectFile: () => Promise<ElectronOpenProjectResult>;
  openExternalUrl: (url: string) => Promise<ElectronOpenUrlResult>;
  onMenuAction: (callback: (action: ElectronMenuAction) => void) => () => void;
}

declare global {
  interface Window {
    electronStudio?: ElectronStudioBridge;
  }
}
