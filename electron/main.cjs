'use strict';

const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB hard safety cap
const ALLOWED_SAVE_EXTENSIONS = new Set([
  'json',
  'tsx',
  'jsx',
  'html',
  'svg',
  'css',
  'xml',
  'txt',
]);

const ALLOWED_MENU_ACTIONS = new Set([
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
]);

/** @type {BrowserWindow | null} */
let mainWindow = null;

function isAllowedExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getValidatedDevUrl() {
  const raw = process.env.ELECTRON_START_URL;
  if (typeof raw !== 'string' || !raw.trim()) {
    return null;
  }
  try {
    const parsed = new URL(raw.trim());
    const isLocalHost =
      parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && isLocalHost) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function sanitizeDefaultFileName(rawName) {
  const baseName = path.basename(
    typeof rawName === 'string' && rawName.trim() ? rawName.trim() : 'react-ui-studio-export.txt'
  );
  const cleaned = baseName
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')
    .replace(/^\.+/, '')
    .slice(0, 120);

  const ext = path.extname(cleaned).replace(/^\./, '').toLowerCase();
  if (ext && ALLOWED_SAVE_EXTENSIONS.has(ext)) {
    return cleaned;
  }
  const stem = cleaned.replace(/\.[^.]+$/, '') || 'react-ui-studio-export';
  return `${stem}.txt`;
}

function buildSaveDialogFilters(fileName) {
  const ext = path.extname(fileName).replace(/^\./, '').toLowerCase();
  const filterLabels = {
    json: 'React UI Studio Project (JSON)',
    tsx: 'React TypeScript Component (TSX)',
    jsx: 'React Component (JSX)',
    html: 'HTML Document',
    svg: 'Scalable Vector Graphics (SVG)',
    css: 'Stylesheet (CSS)',
    xml: 'XML Sitemap',
    txt: 'Plain Text',
  };

  const filters = [];
  if (ext && ALLOWED_SAVE_EXTENSIONS.has(ext)) {
    filters.push({
      name: filterLabels[ext] || `${ext.toUpperCase()} File`,
      extensions: [ext],
    });
  }
  filters.push({
    name: 'All Supported Studio Files',
    extensions: Array.from(ALLOWED_SAVE_EXTENSIONS),
  });
  return filters;
}

function sendMenuAction(action) {
  if (!ALLOWED_MENU_ACTIONS.has(action)) return;
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('studio:menu-action', action);
}

function createApplicationMenu() {
  const isMac = process.platform === 'darwin';

  /** @type {import('electron').MenuItemConstructorOptions[]} */
  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' },
            ],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'New Project…',
          accelerator: 'CmdOrCtrl+N',
          click: () => sendMenuAction('new-project'),
        },
        {
          label: 'Projects Library…',
          accelerator: 'CmdOrCtrl+Shift+P',
          click: () => sendMenuAction('open-projects'),
        },
        {
          label: 'Open Project JSON…',
          accelerator: 'CmdOrCtrl+O',
          click: () => sendMenuAction('open-project-file'),
        },
        {
          label: 'Save Project',
          accelerator: 'CmdOrCtrl+S',
          click: () => sendMenuAction('save-project'),
        },
        { type: 'separator' },
        {
          label: 'Export React (JSX)…',
          accelerator: 'CmdOrCtrl+E',
          click: () => sendMenuAction('export-react'),
        },
        {
          label: 'Export HTML…',
          accelerator: 'CmdOrCtrl+Shift+E',
          click: () => sendMenuAction('export-html'),
        },
        {
          label: 'Export SVG…',
          click: () => sendMenuAction('export-svg'),
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        {
          label: 'Undo Canvas Action',
          accelerator: 'CmdOrCtrl+Z',
          click: () => sendMenuAction('undo'),
        },
        {
          label: 'Redo Canvas Action',
          accelerator: isMac ? 'Cmd+Shift+Z' : 'Ctrl+Y',
          click: () => sendMenuAction('redo'),
        },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Toggle Code Preview',
          accelerator: 'CmdOrCtrl+Shift+C',
          click: () => sendMenuAction('toggle-code'),
        },
        {
          label: 'Toggle Dark Mode',
          accelerator: 'CmdOrCtrl+Shift+D',
          click: () => sendMenuAction('toggle-theme'),
        },
        { type: 'separator' },
        {
          label: 'Zoom In Canvas',
          accelerator: 'CmdOrCtrl+=',
          click: () => sendMenuAction('zoom-in'),
        },
        {
          label: 'Zoom Out Canvas',
          accelerator: 'CmdOrCtrl+-',
          click: () => sendMenuAction('zoom-out'),
        },
        {
          label: 'Reset Canvas Zoom',
          accelerator: 'CmdOrCtrl+0',
          click: () => sendMenuAction('zoom-reset'),
        },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { role: 'toggleDevTools' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac ? [{ type: 'separator' }, { role: 'front' }] : [{ role: 'close' }]),
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

function createMainWindow() {
  const iconPath = path.join(__dirname, 'resources', 'icon.png');
  const devUrl = getValidatedDevUrl();

  mainWindow = new BrowserWindow({
    title: 'React UI Studio',
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 680,
    backgroundColor: '#0f172a',
    show: false,
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const allowedDevOrigin = devUrl ? new URL(devUrl).origin : null;
    try {
      const parsed = new URL(targetUrl);
      if (parsed.protocol === 'file:' && !devUrl) {
        return;
      }
      if (allowedDevOrigin && parsed.origin === allowedDevOrigin) {
        return;
      }
    } catch {
      // Block malformed navigation URLs
    }

    event.preventDefault();
    if (isAllowedExternalUrl(targetUrl)) {
      void shell.openExternal(targetUrl);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    const indexHtmlPath = path.join(__dirname, '..', 'dist', 'index.html');
    void mainWindow.loadFile(indexHtmlPath);
  }
}

function registerIpcHandlers() {
  ipcMain.handle('studio:get-runtime-info', () => ({
    isElectron: true,
    appName: app.getName(),
    appVersion: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    electronVersion: process.versions.electron,
    chromeVersion: process.versions.chrome,
    nodeVersion: process.versions.node,
  }));

  ipcMain.handle('studio:save-file-dialog', async (_event, payload) => {
    if (!payload || typeof payload !== 'object') {
      return { saved: false, error: 'Invalid save payload.' };
    }
    const content = typeof payload.content === 'string' ? payload.content : null;
    if (content === null) {
      return { saved: false, error: 'File content must be a string.' };
    }
    if (Buffer.byteLength(content, 'utf8') > MAX_FILE_BYTES) {
      return { saved: false, error: 'File exceeds the 10 MB desktop export limit.' };
    }

    const safeFileName = sanitizeDefaultFileName(payload.defaultFileName);
    const parentWindow = BrowserWindow.getFocusedWindow() || mainWindow || null;
    const saveDialogOptions = {
      title: 'Save Exported File',
      defaultPath: path.join(app.getPath('documents'), safeFileName),
      filters: buildSaveDialogFilters(safeFileName),
    };

    const result = parentWindow
      ? await dialog.showSaveDialog(parentWindow, saveDialogOptions)
      : await dialog.showSaveDialog(saveDialogOptions);

    if (result.canceled || !result.filePath) {
      return { saved: false, canceled: true };
    }

    const chosenExt = path.extname(result.filePath).replace(/^\./, '').toLowerCase();
    const targetPath =
      chosenExt && ALLOWED_SAVE_EXTENSIONS.has(chosenExt)
        ? result.filePath
        : `${result.filePath}.${path.extname(safeFileName).replace(/^\./, '') || 'txt'}`;

    try {
      await fs.writeFile(targetPath, content, 'utf8');
      return {
        saved: true,
        fileName: path.basename(targetPath),
      };
    } catch {
      return {
        saved: false,
        error: 'Unable to write file to the selected location.',
      };
    }
  });

  ipcMain.handle('studio:open-project-dialog', async () => {
    const parentWindow = BrowserWindow.getFocusedWindow() || mainWindow || null;
    const openDialogOptions = {
      title: 'Open React UI Studio Project',
      properties: ['openFile'],
      filters: [
        { name: 'React UI Studio Project (JSON)', extensions: ['json'] },
      ],
    };
    const result = parentWindow
      ? await dialog.showOpenDialog(parentWindow, openDialogOptions)
      : await dialog.showOpenDialog(openDialogOptions);

    if (result.canceled || !Array.isArray(result.filePaths) || result.filePaths.length === 0) {
      return { opened: false, canceled: true };
    }

    const selectedPath = result.filePaths[0];
    if (path.extname(selectedPath).toLowerCase() !== '.json') {
      return { opened: false, error: 'Only JSON project files can be opened.' };
    }

    try {
      const stats = await fs.stat(selectedPath);
      if (stats.size > MAX_FILE_BYTES) {
        return { opened: false, error: 'Project file exceeds the 10 MB limit.' };
      }
      const content = await fs.readFile(selectedPath, 'utf8');
      return {
        opened: true,
        fileName: path.basename(selectedPath),
        content,
      };
    } catch {
      return {
        opened: false,
        error: 'Unable to read the selected project file.',
      };
    }
  });

  ipcMain.handle('studio:open-external-url', async (_event, rawUrl) => {
    if (!isAllowedExternalUrl(rawUrl)) {
      return { opened: false, error: 'Only http and https URLs are permitted.' };
    }
    try {
      await shell.openExternal(new URL(rawUrl.trim()).toString());
      return { opened: true };
    } catch {
      return { opened: false, error: 'Failed to open URL in system browser.' };
    }
  });
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    registerIpcHandlers();
    createApplicationMenu();
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
