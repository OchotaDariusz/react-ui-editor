'use strict';

const { contextBridge, ipcRenderer } = require('electron');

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

contextBridge.exposeInMainWorld(
  'electronStudio',
  Object.freeze({
    isElectron: true,
    platform: process.platform,
    getRuntimeInfo: () => ipcRenderer.invoke('studio:get-runtime-info'),
    saveFile: (payload) =>
      ipcRenderer.invoke('studio:save-file-dialog', {
        content: typeof payload?.content === 'string' ? payload.content : '',
        defaultFileName:
          typeof payload?.defaultFileName === 'string'
            ? payload.defaultFileName
            : 'react-ui-studio-export.txt',
      }),
    openProjectFile: () => ipcRenderer.invoke('studio:open-project-dialog'),
    openExternalUrl: (url) =>
      ipcRenderer.invoke(
        'studio:open-external-url',
        typeof url === 'string' ? url : ''
      ),
    onMenuAction: (callback) => {
      if (typeof callback !== 'function') {
        return () => {};
      }
      const listener = (_event, action) => {
        if (typeof action === 'string' && ALLOWED_MENU_ACTIONS.has(action)) {
          callback(action);
        }
      };
      ipcRenderer.on('studio:menu-action', listener);
      return () => {
        ipcRenderer.removeListener('studio:menu-action', listener);
      };
    },
  })
);
