import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, net, protocol, Tray } from "electron";
import os from "os";
import path from "path";
import fs from "fs";
import { Readable } from "stream";
import Store from "electron-store";
import { fileURLToPath, pathToFileURL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ─── Dossier des données ──────────────────────────────────────────────────────
// Selon les versions, l'app s'est appelée « musicHooper » (nom npm) ou « MusicHopper »
// (nom du produit) : on garde le dossier qui contient déjà des données, le plus récent
// s'il y en a deux, pour que playlists, réglages et caches suivent les mises à jour.
function resolveUserDataDir() {
  const appData = app.getPath('appData');
  const candidates = ['MusicHopper', 'musicHooper']
    .map((name) => path.join(appData, name))
    .map((dir) => {
      try {
        return { dir, mtime: fs.statSync(path.join(dir, 'config.json')).mtimeMs };
      } catch {
        return { dir, mtime: -1 };
      }
    });
  const withData = candidates.filter((c) => c.mtime >= 0).sort((a, b) => b.mtime - a.mtime);
  app.setPath('userData', (withData[0] || candidates[0]).dir);
}
resolveUserDataDir();

const store = new Store();

let mainWindow;

// ─── Accès sécurisé aux fichiers audio ─────────────────────────────────────────
// Le renderer n'accède plus directement à file:// : il passe par media://,
// qui ne sert que les fichiers audio situés dans le dossier musique choisi.
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'media',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true }
  },
  {
    scheme: 'app',
    privileges: { standard: true, secure: true, supportFetchAPI: true }
  }
]);

/** Sert les fichiers du build Vite (dossier dist) pour le protocole app://. */
function serveAppFile(request) {
  const distDir = path.join(__dirname, '..', 'dist');
  let relativePath = decodeURIComponent(new URL(request.url).pathname).replace(/^\/+/, '');
  // Les fichiers de public/ sont copiés à la racine de dist par Vite
  relativePath = relativePath.replace(/^public\//, '');
  const filePath = path.join(distDir, relativePath || 'index.html');

  const relative = path.relative(distDir, filePath);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    return new Response('Forbidden', { status: 403 });
  }
  return net.fetch(pathToFileURL(filePath).toString());
}

const AUDIO_MIME_TYPES = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac'
};

/**
 * Dossiers de musique enregistrés. Reprend l'ancien réglage à un seul dossier
 * (« musicFolder ») tant que la liste n'a jamais été enregistrée.
 */
function getMusicFolders() {
  const list = store.get("musicFolders");
  if (Array.isArray(list)) return list.filter(f => typeof f === 'string' && f);
  const single = store.get("musicFolder");
  return single ? [single] : [];
}

function setMusicFolders(folders) {
  store.set("musicFolders", folders);
  // Gardé pour qu'une ancienne version retrouve au moins le premier dossier
  store.set("musicFolder", folders[0] || '');
}

function realOrResolved(p) {
  try { return fs.realpathSync(p); } catch { return path.resolve(p); }
}

/** Vrai si child est parent lui-même ou un de ses sous-dossiers. */
function isSameOrInside(child, parent) {
  const relative = path.relative(realOrResolved(parent), realOrResolved(child));
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

/** Vrai si filePath est un fichier audio situé dans un des dossiers de musique. */
function isAllowedMediaPath(filePath) {
  if (typeof filePath !== 'string') return false;
  if (!AUDIO_MIME_TYPES[path.extname(filePath).toLowerCase()]) return false;
  let realFile;
  try {
    // realpath : neutralise les « .. » et les liens symboliques
    realFile = fs.realpathSync(filePath);
  } catch {
    return false;
  }
  return getMusicFolders().some(folder => {
    try {
      const relative = path.relative(fs.realpathSync(folder), realFile);
      return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
    } catch {
      return false;
    }
  });
}

/** Sert un fichier audio en gérant les requêtes Range (nécessaires pour avancer dans la piste). */
async function serveMediaFile(request) {
  const url = new URL(request.url);
  const filePath = decodeURIComponent(url.pathname.slice(1));

  if (!isAllowedMediaPath(filePath)) {
    console.warn('Accès refusé (media://) :', filePath);
    return new Response('Forbidden', { status: 403 });
  }

  const { size } = await fs.promises.stat(filePath);
  const headers = {
    'Content-Type': AUDIO_MIME_TYPES[path.extname(filePath).toLowerCase()],
    'Accept-Ranges': 'bytes',
    'Access-Control-Allow-Origin': '*'
  };

  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
  if (range && (range[1] || range[2])) {
    let start, end;
    if (range[1]) {
      start = Number(range[1]);
      end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    } else {
      // « bytes=-N » : les N derniers octets
      start = Math.max(size - Number(range[2]), 0);
      end = size - 1;
    }
    if (start >= size || start > end) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    }
    const stream = fs.createReadStream(filePath, { start, end });
    return new Response(Readable.toWeb(stream), {
      status: 206,
      headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1) }
    });
  }

  return new Response(Readable.toWeb(fs.createReadStream(filePath)), {
    status: 200,
    headers: { ...headers, 'Content-Length': String(size) }
  });
}

// Chemins des fichiers de persistance
const playlistsPath = path.join(app.getPath('userData'), 'playlists.json');
const metadataCachePath = path.join(app.getPath('userData'), 'metadata-cache.json');

// ─── Scan récursif du dossier musique ─────────────────────────────────────────
const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.flac', '.m4a', '.aac'];

/**
 * Liste les fichiers audio d'un dossier et de ses sous-dossiers.
 * Les fichiers du dossier racine viennent en premier, dans l'ordre de readdir,
 * pour que les index des anciennes playlists restent valides lors de la migration.
 * Les liens symboliques vers des dossiers sont ignorés (évite les boucles).
 */
function scanAudioFiles(rootFolder) {
  const results = [];
  const pending = [rootFolder];

  while (pending.length > 0) {
    const folder = pending.shift();
    let entries;
    try {
      entries = fs.readdirSync(folder, { withFileTypes: true });
    } catch (err) {
      if (folder === rootFolder) throw err;
      console.warn(`Dossier ignoré (${err.code}) :`, folder);
      continue;
    }

    for (const entry of entries) {
      const fullPath = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        pending.push(fullPath);
      } else if (entry.isFile() && AUDIO_EXTENSIONS.includes(path.extname(entry.name).toLowerCase())) {
        results.push({
          title: path.basename(entry.name, path.extname(entry.name)),
          src: `file://${fullPath}`
        });
      }
    }
  }

  return results;
}

// ─── Surveillance du dossier de musique ───────────────────────────────────────
// Le renderer reçoit « library-changed » avec les fichiers ajoutés et retirés.
let folderWatchers = [];
let watchTimer = null;
/**
 * Analyse tous les dossiers. Un dossier introuvable (disque débranché…) est
 * ignoré et signalé dans missing ; les doublons ne sont comptés qu'une fois.
 */
function scanMusicFolders(folders = getMusicFolders()) {
  const files = [];
  const seen = new Set();
  const missing = [];
  for (const folder of folders) {
    let found;
    try {
      found = scanAudioFiles(folder);
    } catch (err) {
      console.warn(`Dossier de musique introuvable (${err.code}) :`, folder);
      missing.push(folder);
      continue;
    }
    for (const file of found) {
      if (!seen.has(file.src)) { seen.add(file.src); files.push(file); }
    }
  }
  return { files, missing };
}

let lastScanSrcs = new Set();

/** Compare un nouveau scan au précédent et mémorise le nouveau. */
function diffScan(files) {
  const next = new Set(files.map(f => f.src));
  const added = files.filter(f => !lastScanSrcs.has(f.src));
  const removed = [...lastScanSrcs].filter(src => !next.has(src));
  lastScanSrcs = next;
  return { added, removed, total: files.length };
}

function rememberScan(files) {
  lastScanSrcs = new Set(files.map(f => f.src));
}

function stopWatchingFolder() {
  clearTimeout(watchTimer);
  for (const watcher of folderWatchers) watcher.close();
  folderWatchers = [];
}

function onFolderEvent() {
  // Une copie de fichiers produit des dizaines d'événements : on attend que ça se calme
  clearTimeout(watchTimer);
  watchTimer = setTimeout(() => {
    try {
      const { files, missing } = scanMusicFolders();
      const changes = { ...diffScan(files), missing };
      if (changes.added.length || changes.removed.length || missing.length) {
        console.log(`📂 Dossiers modifiés : +${changes.added.length} / -${changes.removed.length}`);
        mainWindow?.webContents.send('library-changed', changes);
      }
    } catch (err) {
      console.warn("Analyse des dossiers impossible :", err.message);
    }
  }, 1500);
}

function startWatchingFolder() {
  stopWatchingFolder();
  if (store.get("watchFolder", true) === false) return;
  for (const folder of getMusicFolders()) {
    try {
      const watcher = fs.watch(folder, { recursive: true }, onFolderEvent);
      watcher.on('error', (err) => {
        console.warn(`Surveillance interrompue (${folder}) :`, err.message);
        watcher.close();
        folderWatchers = folderWatchers.filter(w => w !== watcher);
      });
      folderWatchers.push(watcher);
    } catch (err) {
      console.warn(`Impossible de surveiller ${folder} :`, err.message);
    }
  }
}

// ─── Cache Métadonnées (en mémoire) ───────────────────────────────────────────
let metadataCache = {};

function loadMetadataCacheFromDisk() {
  try {
    if (fs.existsSync(metadataCachePath)) {
      const raw = fs.readFileSync(metadataCachePath, 'utf8');
      const parsed = JSON.parse(raw);

      // Migration : si les entrées de cache n'ont pas de cover (ancienne version),
      // on invalide le cache pour forcer la régénération avec les thumbnails.
      const firstEntry = Object.values(parsed)[0];
      if (firstEntry && typeof firstEntry === 'object' && !('cover' in firstEntry)) {
        console.log('🔄 Cache obsolète détecté (pas de cover), réinitialisation...');
        metadataCache = {};
        // Supprimer l'ancien fichier
        fs.unlinkSync(metadataCachePath);
        return;
      }

      metadataCache = parsed;
      console.log(`✅ Cache métadonnées chargé : ${Object.keys(metadataCache).length} entrées`);
    }
  } catch (err) {
    console.warn("Impossible de charger le cache métadonnées :", err.message);
    metadataCache = {};
  }
}

function saveMetadataCacheToDisk() {
  try {
    fs.writeFileSync(metadataCachePath, JSON.stringify(metadataCache));
  } catch (err) {
    console.warn("Impossible de sauvegarder le cache métadonnées :", err.message);
  }
}

// ─── Cache des paroles (sur disque, pour l'écoute hors ligne) ────────────────
const lyricsCachePath = path.join(app.getPath('userData'), 'lyrics-cache.json');
let lyricsCache = {};
let lyricsSaveTimer = null;

function loadLyricsCacheFromDisk() {
  try {
    if (fs.existsSync(lyricsCachePath)) {
      lyricsCache = JSON.parse(fs.readFileSync(lyricsCachePath, 'utf8')) || {};
    }
  } catch (err) {
    console.warn("Impossible de charger le cache des paroles :", err.message);
    lyricsCache = {};
  }
}

// Écriture regroupée : plusieurs morceaux à la suite ne réécrivent le fichier qu'une fois
function scheduleLyricsCacheSave() {
  clearTimeout(lyricsSaveTimer);
  lyricsSaveTimer = setTimeout(() => {
    fs.promises.writeFile(lyricsCachePath, JSON.stringify(lyricsCache))
      .catch((err) => console.warn("Impossible de sauvegarder le cache des paroles :", err.message));
  }, 1000);
}

// ─── Création de la fenêtre ────────────────────────────────────────────────────
// ─── Zone de notification, fermeture et démarrage ─────────────────────────────
const APP_ICON_PATH = path.join(__dirname, 'icons', 'musicHopper.png');
let tray = null;
let isQuitting = false;
let playerState = { title: '', artist: '', isPlaying: false, hasTrack: false };
// Lancé à l'ouverture de session : démarrer caché dans la zone de notification
const startHidden = process.argv.includes('--hidden');
// Une seule instance : relancer l'app (ex. depuis le menu) réaffiche la fenêtre existante
const hasInstanceLock = app.requestSingleInstanceLock();
if (!hasInstanceLock) app.quit();

function showMainWindow() {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function sendTrayCommand(command) {
  mainWindow?.webContents.send('tray-command', command);
}

function refreshTrayMenu() {
  if (!tray) return;
  const nowPlaying = playerState.hasTrack
    ? `${playerState.title}${playerState.artist ? ' — ' + playerState.artist : ''}`
    : 'Aucun morceau';
  tray.setToolTip(playerState.hasTrack ? `MusicHopper · ${nowPlaying}` : 'MusicHopper');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: nowPlaying.length > 60 ? nowPlaying.slice(0, 57) + '…' : nowPlaying, enabled: false },
    { type: 'separator' },
    { label: playerState.isPlaying ? 'Pause' : 'Lecture', enabled: playerState.hasTrack, click: () => sendTrayCommand('toggle') },
    { label: 'Suivant', enabled: playerState.hasTrack, click: () => sendTrayCommand('next') },
    { label: 'Précédent', enabled: playerState.hasTrack, click: () => sendTrayCommand('previous') },
    { type: 'separator' },
    { label: 'Afficher MusicHopper', click: showMainWindow },
    { label: 'Quitter', click: () => { isQuitting = true; app.quit(); } },
  ]));
}

function createTray() {
  if (tray) return;
  try {
    const icon = nativeImage.createFromPath(APP_ICON_PATH).resize({ width: 22, height: 22 });
    tray = new Tray(icon);
    tray.on('click', showMainWindow);
    refreshTrayMenu();
  } catch (err) {
    console.warn("Zone de notification indisponible :", err.message);
    tray = null;
  }
}

function destroyTray() {
  tray?.destroy();
  tray = null;
}

/** Lancement à l'ouverture de session. Windows et macOS : API d'Electron ; Linux : fichier .desktop. */
const linuxAutostartPath = path.join(os.homedir(), '.config', 'autostart', 'musichopper.desktop');

function openAtLoginSupport() {
  if (!app.isPackaged) return { openAtLogin: false, reason: 'dev' };
  return { openAtLogin: true, reason: '' };
}

function getOpenAtLogin() {
  if (process.platform === 'linux') return fs.existsSync(linuxAutostartPath);
  return app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin;
}

function setOpenAtLogin(enabled) {
  if (!openAtLoginSupport().openAtLogin) return false;
  if (process.platform === 'linux') {
    if (enabled) {
      // AppImage : le chemin du fichier .AppImage ; paquet .deb : l'exécutable installé
      const exec = process.env.APPIMAGE || process.execPath;
      fs.mkdirSync(path.dirname(linuxAutostartPath), { recursive: true });
      fs.writeFileSync(linuxAutostartPath, [
        '[Desktop Entry]',
        'Type=Application',
        'Name=MusicHopper',
        `Exec="${exec}" --hidden`,
        'X-GNOME-Autostart-enabled=true',
        '',
      ].join('\n'));
    } else if (fs.existsSync(linuxAutostartPath)) {
      fs.unlinkSync(linuxAutostartPath);
    }
  } else {
    app.setLoginItemSettings({ openAtLogin: enabled, args: ['--hidden'] });
  }
  return getOpenAtLogin();
}

function createWindow() {
  const isDev = !app.isPackaged;
  const iconPath = fs.existsSync(APP_ICON_PATH) ? APP_ICON_PATH : undefined;

  mainWindow = new BrowserWindow({
    frame: false,
    width: 1100,
    height: 600,
    icon: iconPath,
    webPreferences: {
      preload: path.resolve(__dirname, "preload.cjs"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true
    },
    show: false
  });

  // Empêcher l'ouverture de fenêtres et la navigation vers d'autres pages
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const appUrl = isDev ? 'http://localhost:5173' : 'app://bundle/';
    if (!url.startsWith(appUrl)) event.preventDefault();
  });

  mainWindow.once('ready-to-show', () => {
    // Démarrage caché seulement si l'app reste accessible depuis la zone de notification
    if (startHidden && tray) return;
    mainWindow.show();
  });

  // Fermer la fenêtre : la cacher dans la zone de notification si le réglage est actif
  mainWindow.on('close', (event) => {
    if (!isQuitting && store.get('closeToTray', false) && tray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });


  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    // L'interface est servie par app:// et non file:// : une page file:// pourrait
    // lire n'importe quel fichier du disque avec fetch('file://…').
    mainWindow.loadURL('app://bundle/index.html');
  }

  if (isDev || process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    console.error('Échec du chargement:', errorCode, errorDescription, validatedURL);
  });
}


app.whenReady().then(() => {
  if (!hasInstanceLock) return;
  // Charger le cache métadonnées au démarrage
  loadMetadataCacheFromDisk();
  loadLyricsCacheFromDisk();

  // Enregistrement du protocole personnalisé
  protocol.handle('app', serveAppFile);

  protocol.handle('media', (request) =>
    serveMediaFile(request).catch((err) => {
      console.error('Erreur media:// :', err);
      return new Response('Not found', { status: 404 });
    })
  );

  // ─── Persistance Playlists ───────────────────────────────────────────────────

  ipcMain.handle('save-playlists', (event, playlistsData) => {
    try {
      fs.writeFileSync(playlistsPath, JSON.stringify(playlistsData, null, 2));
      return { success: true };
    } catch (error) {
      console.error("Erreur lors de la sauvegarde des playlists :", error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('load-playlists', () => {
    try {
      if (!fs.existsSync(playlistsPath)) return null;
      const data = fs.readFileSync(playlistsPath, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      console.error("Erreur lors du chargement des playlists :", error);
      return null;
    }
  });

  // ─── Ouverture de dossier ────────────────────────────────────────────────────

  ipcMain.handle("open-folder-dialog", async () => {
    try {
      const result = await dialog.showOpenDialog(mainWindow, {
        properties: ["openDirectory"],
      });

      if (result.canceled) return null;

      const folderPath = result.filePaths[0];

      // Retourner uniquement les infos légères (pas de lecture de fichier)
      const files = scanAudioFiles(folderPath);

      setMusicFolders([folderPath]);
      rememberScan(files);
      startWatchingFolder();
      return files;
    } catch (error) {
      console.error("Erreur lors de l'ouverture du dossier:", error);
      return null;
    }
  });

  // ─── Validation du dossier ───────────────────────────────────────────────────

  ipcMain.handle("validate-folder", async () => {
    try {
      const folders = getMusicFolders();
      if (!folders.length) return { valid: false, reason: "missing" };

      // Retourner uniquement les infos légères (titre + src) — PAS le contenu des fichiers
      const { files: musics, missing } = scanMusicFolders(folders);
      if (missing.length === folders.length) return { valid: false, reason: "missing" };
      if (musics.length === 0) return { valid: false, reason: "no-music" };

      rememberScan(musics);
      startWatchingFolder();
      return { valid: true, path: folders[0], folders, missing, musics };
    } catch (error) {
      if (error.code === 'ENOENT') return { valid: false, reason: "missing" };
      console.error("Erreur lors de la validation du dossier:", error);
      return { valid: false, reason: "error" };
    }
  });

  // ─── Lecture d'un seul fichier (métadonnées à la demande) ───────────────────

  ipcMain.handle('read-file', async (event, filePath) => {
    if (!isAllowedMediaPath(filePath)) {
      throw new Error(`Accès refusé : ${filePath} n'est pas un fichier audio du dossier musique`);
    }
    try {
      return await fs.promises.readFile(filePath);
    } catch (error) {
      console.error("Erreur lors de la lecture du fichier:", error);
      throw error;
    }
  });

  // ─── Cache Métadonnées : lecture ─────────────────────────────────────────────

  /**
   * Retourne les métadonnées cachées pour une liste de src.
   * Le renderer envoie la liste des src, on retourne un objet { src: metadata }.
   */
  ipcMain.handle('get-cached-metadata', (event, srcList) => {
    const result = {};
    for (const src of srcList) {
      if (metadataCache[src]) {
        result[src] = metadataCache[src];
      }
    }
    console.log(`📦 Cache hit : ${Object.keys(result).length}/${srcList.length} fichiers`);
    return result;
  });

  // ─── Cache Métadonnées : écriture ────────────────────────────────────────────

  /**
   * Sauvegarde les métadonnées d'un lot de fichiers dans le cache.
   * Le renderer envoie un objet { src: metadata }.
   */
  ipcMain.handle('save-cached-metadata', (event, batchData) => {
    try {
      Object.assign(metadataCache, batchData);
      saveMetadataCacheToDisk();
      return { success: true };
    } catch (error) {
      console.error("Erreur lors de la sauvegarde du cache métadonnées :", error);
      return { success: false, error: error.message };
    }
  });

  // ─── Bibliothèque : réanalyse, surveillance, cache des métadonnées ───────────

  ipcMain.handle('rescan-folder', () => {
    const folders = getMusicFolders();
    if (!folders.length) return { added: [], removed: [], total: 0 };
    const { files, missing } = scanMusicFolders(folders);
    if (missing.length === folders.length) return { added: [], removed: [], total: 0, missing, error: 'missing' };
    const changes = { ...diffScan(files), missing };
    // Un dossier revenu (disque rebranché) est de nouveau surveillé
    startWatchingFolder();
    return changes;
  });

  // ─── Plusieurs dossiers de musique ───────────────────────────────────────────

  ipcMain.handle('get-music-folders', () => getMusicFolders());

  /** Ajoute un dossier choisi par l'utilisateur et renvoie les morceaux en plus. */
  ipcMain.handle('add-music-folder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, { properties: ["openDirectory"] });
    if (result.canceled) return null;
    const folder = result.filePaths[0];
    const folders = getMusicFolders();

    const parent = folders.find(f => isSameOrInside(folder, f));
    if (parent) return { folders, error: 'included', folder, parent };

    // Un dossier parent remplace ses sous-dossiers déjà enregistrés
    const next = [...folders.filter(f => !isSameOrInside(f, folder)), folder];
    setMusicFolders(next);
    const { files, missing } = scanMusicFolders(next);
    const changes = { ...diffScan(files), missing };
    startWatchingFolder();
    return { folders: next, folder, replaced: folders.length + 1 - next.length, changes };
  });

  /** Retire un dossier : ses morceaux quittent la bibliothèque (les fichiers restent). */
  ipcMain.handle('remove-music-folder', (event, folder) => {
    const folders = getMusicFolders();
    if (!folders.includes(folder) || folders.length === 1) return { folders, error: 'last' };
    const next = folders.filter(f => f !== folder);
    setMusicFolders(next);
    const { files, missing } = scanMusicFolders(next);
    const changes = { ...diffScan(files), missing };
    startWatchingFolder();
    return { folders: next, changes };
  });

  ipcMain.handle('get-watch-folder', () => store.get("watchFolder", true) !== false);

  ipcMain.handle('set-watch-folder', (event, enabled) => {
    store.set("watchFolder", !!enabled);
    if (enabled) startWatchingFolder(); else stopWatchingFolder();
    return !!enabled;
  });

  ipcMain.handle('clear-metadata-cache', () => {
    metadataCache = {};
    try {
      if (fs.existsSync(metadataCachePath)) fs.unlinkSync(metadataCachePath);
    } catch (err) {
      console.warn("Impossible de supprimer le cache métadonnées :", err.message);
    }
    return { success: true };
  });

  // ─── Cache des paroles ───────────────────────────────────────────────────────

  ipcMain.handle('get-cached-lyrics', (event, key) => {
    return typeof key === 'string' && lyricsCache[key] ? lyricsCache[key] : null;
  });

  ipcMain.handle('save-cached-lyrics', (event, key, data) => {
    if (typeof key !== 'string' || !data || typeof data !== 'object') return { success: false };
    lyricsCache[key] = data;
    scheduleLyricsCacheSave();
    return { success: true };
  });

  // Nombre de paroles enregistrées et, pour chacune, sa clé et son type (sans le texte)
  ipcMain.handle('get-lyrics-cache-info', () => ({
    count: Object.keys(lyricsCache).length,
    entries: Object.entries(lyricsCache).map(([key, data]) => ({
      key,
      isSynced: Boolean(data?.isSynced),
      source: typeof data?.source === 'string' ? data.source : '',
    })),
  }));

  ipcMain.handle('clear-lyrics-cache', () => {
    lyricsCache = {};
    scheduleLyricsCacheSave();
    return { success: true };
  });

  // ─── Contrôles de fenêtre ────────────────────────────────────────────────────

  ipcMain.handle('minimize-window', () => {
    mainWindow.minimize();
  });

  ipcMain.handle('maximize-window', () => {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  });

  ipcMain.handle('close-window', () => {
    mainWindow.close();
  });

  // ─── Réglages système ────────────────────────────────────────────────────────

  ipcMain.handle('get-system-settings', () => ({
    closeToTray: store.get('closeToTray', false),
    openAtLogin: getOpenAtLogin(),
    support: { tray: true, ...openAtLoginSupport() },
  }));

  ipcMain.handle('set-system-setting', (event, key, value) => {
    if (key === 'closeToTray') {
      store.set('closeToTray', !!value);
      if (value) createTray(); else destroyTray();
      return { value: !!value && !!tray };
    }
    if (key === 'openAtLogin') {
      try {
        return { value: setOpenAtLogin(!!value) };
      } catch (err) {
        console.warn("Lancement au démarrage impossible :", err.message);
        return { value: getOpenAtLogin() };
      }
    }
    return null;
  });

  // État du lecteur, pour le menu de la zone de notification
  ipcMain.on('player-state', (event, state) => {
    if (!state || typeof state !== 'object') return;
    playerState = {
      title: String(state.title || ''),
      artist: String(state.artist || ''),
      isPlaying: !!state.isPlaying,
      hasTrack: !!state.hasTrack,
    };
    refreshTrayMenu();
  });

  ipcMain.handle('is-maximized', () => {
    return mainWindow.isMaximized();
  });

  if (store.get('closeToTray', false)) createTray();
  createWindow();
});

app.on('second-instance', showMainWindow);

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});