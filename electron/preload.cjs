// Bridges the sandboxed renderer to main-process capabilities.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('chuckleNative', {
  // Debug capture (0.4.0): the renderer cannot write files, so main does it.
  // Returns { ok, path } — the path is shown in the UI so a bug report can
  // just name the file.
  writeDebugLog: (contents) => ipcRenderer.invoke('write-debug-log', contents),
  // Save/resume (0.4.1): one continuous match, read back by the app itself
  // on launch (unlike the debug log, which is write-and-export-only).
  writeSave: (contents) => ipcRenderer.invoke('write-save', contents),
  readSave: () => ipcRenderer.invoke('read-save'),
  deleteSave: () => ipcRenderer.invoke('delete-save'),
  // Deck library (0.5.1): saved decklists, separate from the match slot.
  writeDecks: (contents) => ipcRenderer.invoke('write-decks', contents),
  readDecks: () => ipcRenderer.invoke('read-decks'),
  // Persona library (0.8.0 S3): character cards the user added.
  writePersonas: (contents) => ipcRenderer.invoke('write-personas', contents),
  readPersonas: () => ipcRenderer.invoke('read-personas'),
  // Brew Night rooms (0.96.0): the tables in progress, in a file of their own.
  writeHangout: (contents) => ipcRenderer.invoke('write-hangout', contents),
  readHangout: () => ipcRenderer.invoke('read-hangout'),
  // Updates (0.25.0): check the newest release, download it, restart into it.
  // `onState` is called with every state change and returns its unsubscribe.
  updates: {
    state: () => ipcRenderer.invoke('updater-state'),
    check: () => ipcRenderer.invoke('updater-check'),
    download: () => ipcRenderer.invoke('updater-download'),
    install: () => ipcRenderer.invoke('updater-install'),
    openReleasePage: () => ipcRenderer.invoke('updater-open-page'),
    onState: (callback) => {
      const listener = (_event, state) => callback(state);
      ipcRenderer.on('updater-state', listener);
      return () => ipcRenderer.removeListener('updater-state', listener);
    }
  }
});
