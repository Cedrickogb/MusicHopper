const { contextBridge, ipcRenderer } = require("electron");

console.log("Preload chargé !");

// On expose toutes vos fonctions sur un seul objet 'electron'
contextBridge.exposeInMainWorld("electron", {
  // Fonctions de fichiers et dossiers
  openFolderDialog: () => ipcRenderer.invoke("open-folder-dialog"),
  readFile: (filePath) => ipcRenderer.invoke("read-file", filePath),
  validateFolder: () => ipcRenderer.invoke("validate-folder"),

  // Contrôles de fenêtre
  minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
  maximizeWindow: () => ipcRenderer.invoke('maximize-window'),
  closeWindow: () => ipcRenderer.invoke('close-window'),
  isMaximized: () => ipcRenderer.invoke('is-maximized'),

  // Playlists
  savePlaylists: (data) => ipcRenderer.invoke('save-playlists', data),
  loadPlaylists: () => ipcRenderer.invoke('load-playlists'),

  // Cache métadonnées (chargement progressif)
  getCachedMetadata: (srcList) => ipcRenderer.invoke('get-cached-metadata', srcList),
  saveCachedMetadata: (batchData) => ipcRenderer.invoke('save-cached-metadata', batchData),

  // Bibliothèque : réanalyse, surveillance du dossier, cache des métadonnées
  rescanFolder: () => ipcRenderer.invoke('rescan-folder'),
  getMusicFolders: () => ipcRenderer.invoke('get-music-folders'),
  addMusicFolder: () => ipcRenderer.invoke('add-music-folder'),
  removeMusicFolder: (folder) => ipcRenderer.invoke('remove-music-folder', folder),
  getWatchFolder: () => ipcRenderer.invoke('get-watch-folder'),
  setWatchFolder: (enabled) => ipcRenderer.invoke('set-watch-folder', enabled),
  clearMetadataCache: () => ipcRenderer.invoke('clear-metadata-cache'),
  onLibraryChanged: (callback) => {
    const listener = (event, changes) => callback(changes);
    ipcRenderer.on('library-changed', listener);
    return () => ipcRenderer.removeListener('library-changed', listener);
  },

  // Système : zone de notification, lancement au démarrage
  getSystemSettings: () => ipcRenderer.invoke('get-system-settings'),
  setSystemSetting: (key, value) => ipcRenderer.invoke('set-system-setting', key, value),
  sendPlayerState: (state) => ipcRenderer.send('player-state', state),
  onTrayCommand: (callback) => {
    const listener = (event, command) => callback(command);
    ipcRenderer.on('tray-command', listener);
    return () => ipcRenderer.removeListener('tray-command', listener);
  },

  // Cache des paroles sur disque
  getCachedLyrics: (key) => ipcRenderer.invoke('get-cached-lyrics', key),
  saveCachedLyrics: (key, data) => ipcRenderer.invoke('save-cached-lyrics', key, data),
  getLyricsCacheInfo: () => ipcRenderer.invoke('get-lyrics-cache-info'),
  clearLyricsCache: () => ipcRenderer.invoke('clear-lyrics-cache'),
});