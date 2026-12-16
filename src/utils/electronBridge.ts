import type {
  ElectronMenuAction,
  ElectronOpenProjectResult,
  ElectronSaveFileResult,
  ElectronStudioBridge,
} from '../types/electron';

export const ELECTRON_ALLOWED_EXTENSIONS = [
  'json',
  'tsx',
  'jsx',
  'html',
  'svg',
  'css',
  'xml',
  'txt',
] as const;

export const ELECTRON_MENU_ACTIONS: readonly ElectronMenuAction[] = [
  'new-project',
  'open-projects',
  'open-project-file',
  'save-project',
  'export-react',
  'export-html',
  'export-svg',
  'undo',
  'redo',
  'toggle-code',
  'toggle-theme',
  'zoom-in',
  'zoom-out',
  'zoom-reset',
] as const;

const ALLOWED_EXTENSION_SET = new Set<string>(ELECTRON_ALLOWED_EXTENSIONS);

export const getElectronBridge = (
  targetWindow?: { electronStudio?: ElectronStudioBridge } | null
): ElectronStudioBridge | null => {
  const win =
    targetWindow !== undefined
      ? targetWindow
      : typeof window !== 'undefined'
        ? window
        : null;
  if (win?.electronStudio && win.electronStudio.isElectron === true) {
    return win.electronStudio;
  }
  return null;
};

export const isElectronRuntime = (
  targetWindow?: { electronStudio?: ElectronStudioBridge } | null
): boolean => getElectronBridge(targetWindow) !== null;

export const validateExternalUrl = (rawUrl: string): string | null => {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return null;
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
};

export const sanitizeElectronFilename = (
  rawName: string,
  fallbackExtension: (typeof ELECTRON_ALLOWED_EXTENSIONS)[number] = 'txt'
): string => {
  const withoutPath = (rawName || '')
    .trim()
    .split(/[\\/]/)
    .pop() || '';
  const cleaned = withoutPath
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')
    .replace(/^\.+/, '')
    .replace(/\s+/g, '-')
    .slice(0, 120);

  const lastDot = cleaned.lastIndexOf('.');
  const rawExt = lastDot > 0 ? cleaned.slice(lastDot + 1).toLowerCase() : '';
  const stem =
    (lastDot > 0 ? cleaned.slice(0, lastDot) : cleaned).replace(/-+$/g, '') ||
    'react-ui-studio-export';

  const safeExt = ALLOWED_EXTENSION_SET.has(rawExt)
    ? rawExt
    : fallbackExtension;

  return `${stem}.${safeExt}`;
};

export interface ElectronFileFilter {
  name: string;
  extensions: string[];
}

export const buildElectronSaveFilters = (
  fileName: string
): ElectronFileFilter[] => {
  const safeName = sanitizeElectronFilename(fileName);
  const ext = safeName.slice(safeName.lastIndexOf('.') + 1).toLowerCase();

  const labels: Record<string, string> = {
    json: 'React UI Studio Project (JSON)',
    tsx: 'React TypeScript Component (TSX)',
    jsx: 'React Component (JSX)',
    html: 'HTML Document',
    svg: 'Scalable Vector Graphics (SVG)',
    css: 'Stylesheet (CSS)',
    xml: 'XML Document',
    txt: 'Plain Text',
  };

  const filters: ElectronFileFilter[] = [];
  if (ALLOWED_EXTENSION_SET.has(ext)) {
    filters.push({
      name: labels[ext] || `${ext.toUpperCase()} File`,
      extensions: [ext],
    });
  }
  filters.push({
    name: 'All Supported Studio Files',
    extensions: [...ELECTRON_ALLOWED_EXTENSIONS],
  });
  return filters;
};

export const saveFileWithNativeFallback = async (
  content: string,
  fileName: string,
  mimeType: string,
  browserDownload: (content: string, fileName: string, mimeType: string) => void,
  targetWindow?: { electronStudio?: ElectronStudioBridge } | null
): Promise<ElectronSaveFileResult> => {
  const safeName = sanitizeElectronFilename(fileName);
  const bridge = getElectronBridge(targetWindow);

  if (bridge) {
    try {
      const result = await bridge.saveFile({
        content,
        defaultFileName: safeName,
      });
      return result;
    } catch {
      // Fall back to standard browser download if IPC call fails unexpectedly
    }
  }

  browserDownload(content, safeName, mimeType);
  return { saved: true, fileName: safeName };
};

export const openProjectFileNative = async (
  targetWindow?: { electronStudio?: ElectronStudioBridge } | null
): Promise<ElectronOpenProjectResult> => {
  const bridge = getElectronBridge(targetWindow);
  if (!bridge) {
    return {
      opened: false,
      error: 'Native file dialog is only available in the desktop app.',
    };
  }
  try {
    return await bridge.openProjectFile();
  } catch {
    return {
      opened: false,
      error: 'Failed to open native project picker.',
    };
  }
};

export const subscribeToElectronMenuActions = (
  handler: (action: ElectronMenuAction) => void,
  targetWindow?: { electronStudio?: ElectronStudioBridge } | null
): (() => void) => {
  const bridge = getElectronBridge(targetWindow);
  if (!bridge) {
    return () => {};
  }
  return bridge.onMenuAction(handler);
};
