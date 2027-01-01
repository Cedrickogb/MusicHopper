import { defineStore } from 'pinia';
import { parseBlob } from "music-metadata-browser";
import { LyricsService } from '../api/lyricsService';

var tracks = [];
let electron = window.electron;

type TrackNumber = { no?: number | null; of?: number | null } | string;

interface Track {
  artist: string;
  album: string;
  cover: string;
  title: string;
  src: string;
  year: number;
  /** Numéro de piste : objet { no, of } issu des tags, ou chaîne pour les imports */
  track: TrackNumber;
  id?: string;
  duration?: number;
  dateAdded?: Date;
}

interface Playlist {
  id: string;
  name: string;
  description?: string;
  cover?: string;
  tracks: Track[];
  dateCreated: Date;
  dateModified: Date;
  duration: number; // durée totale en secondes
  trackCount: number;
  isDefault?: boolean; // pour les playlists par défaut comme "Favoris"
}

interface PlaybackState {
  currentTime: number;
  duration: number;
  progress: number;
  volume: number;
  isPlaying: boolean;
  isPaused: boolean;
  isLoading: boolean;
}

export type PlayerPosition = 'top' | 'bottom';
const PLAYER_POSITION_KEY = 'musichopper.playerPosition';

const ACCENT_KEY = 'musichopper.accentColor';

// Réglages d'interface gardés dans le localStorage ; s'il est indisponible, ils valent pour la session
function readSetting(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}
function writeSetting(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // stockage indisponible
  }
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}
function writeJSON(key: string, value: unknown) {
  writeSetting(key, JSON.stringify(value));
}

// Réglages du lot « Lecture »
export interface PlaybackSettings {
  crossfade: number;        // durée du fondu enchaîné en secondes (0 = désactivé)
  resumeOnLaunch: boolean;  // reprendre le dernier morceau au lancement
}
const PLAYBACK_SETTINGS_KEY = 'musichopper.playbackSettings';
const PLAYBACK_PREFS_KEY = 'musichopper.playbackPrefs';   // volume, aléatoire, répétition
const SESSION_KEY = 'musichopper.session';                // dernier morceau, position, liste en cours
const DEFAULT_PLAYBACK_SETTINGS: PlaybackSettings = { crossfade: 0, resumeOnLaunch: true };

interface SavedSession {
  activeIds: string[];
  trackId: string;
  position: number;
  queueIds: string[];
}

// Réglages du lot « Paroles »
export interface LyricsSettings {
  onlineSearch: boolean;              // chercher les paroles sur Lrclib.net
  textSize: 's' | 'm' | 'l';          // taille du texte des paroles
  autoOpenInFullscreen: boolean;      // ouvrir les paroles en passant en plein écran
}
const LYRICS_SETTINGS_KEY = 'musichopper.lyricsSettings';
const DEFAULT_LYRICS_SETTINGS: LyricsSettings = { onlineSearch: true, textSize: 'm', autoOpenInFullscreen: false };

// Recherches de paroles en cours, pour ne pas lancer deux fois la même requête
const lyricsInflight = new Map<string, Promise<any>>();
const electronApi = () => (typeof window !== 'undefined' ? (window as any).electron : undefined);

// Réglages du lot « Apparence »
export type BackgroundStyle = 'animated' | 'static' | 'plain';
export interface AppearanceSettings {
  background: BackgroundStyle;  // fond aux couleurs de la pochette, animé ou fixe, ou fond sombre uni
  fullscreenHalo: boolean;      // halo coloré qui déborde de la pochette en plein écran
  reduceMotion: boolean;        // coupe les animations décoratives et raccourcit les transitions
}
const APPEARANCE_KEY = 'musichopper.appearance';
const DEFAULT_APPEARANCE: AppearanceSettings = { background: 'animated', fullscreenHalo: true, reduceMotion: false };

// Réglages du lot « Système »
export interface SystemSettings {
  mediaControls: boolean;   // touches multimédia et contrôles de lecture du système
  closeToTray: boolean;     // fermer la fenêtre garde l'app dans la zone de notification
  openAtLogin: boolean;     // lancer l'app à l'ouverture de session
}
const MEDIA_CONTROLS_KEY = 'musichopper.mediaControls';

/** Reporte les réglages d'apparence sur <html> sous forme de classes, lues par le CSS. */
export function applyAppearance(settings: AppearanceSettings) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement.classList;
  root.toggle('bg-static', settings.background === 'static');
  root.toggle('bg-plain', settings.background === 'plain');
  root.toggle('no-halo', !settings.fullscreenHalo);
  root.toggle('reduce-motion', settings.reduceMotion);
}

/** Nom du fichier sans extension, comme le scan du dossier. */
function fileTitle(src: string): string {
  return (src.split(/[\\/]/).pop() || src).replace(/\.[^.]+$/, '');
}

/** Piste minimale (titre = nom du fichier) affichée avant la lecture des tags. */
function baseTrack(f: { title: string; src: string }): Track {
  return {
    id: f.src,
    title: f.title,
    artist: '',
    album: '',
    cover: '',
    src: f.src,
    year: 0,
    track: '',
    duration: 0,
    dateAdded: new Date()
  };
}

export interface LibraryChanges {
  added: { title: string; src: string }[];
  removed: string[];
  total?: number;
  error?: string;
  /** Dossiers enregistrés mais introuvables lors de l'analyse. */
  missing?: string[];
}

/** Réponse du processus principal après l'ajout ou le retrait d'un dossier. */
export interface FolderChangeResult {
  folders: string[];
  changes?: LibraryChanges;
  error?: 'included' | 'last';
  folder?: string;
  parent?: string;
  /** Sous-dossiers déjà enregistrés, remplacés par le dossier ajouté. */
  replaced?: number;
}

const savedPrefs = readJSON(PLAYBACK_PREFS_KEY, { volume: 0.5, shuffle: false, loop: false });

function readPlayerPosition(): PlayerPosition {
  return readSetting(PLAYER_POSITION_KEY, 'top') === 'bottom' ? 'bottom' : 'top';
}

export const useMusicStore = defineStore("music", {
  state: () => ({
    // ... (tout votre 'state' reste inchangé)
    // Collection complète des musiques
    tracks: [
      { title: "Chargement...", artist: "Inconnu", album: "Inconnu", cover: "./public/Images/black.jpg", src: "" }
    ] as Track[],
    
    // Playlists
    playlists: [
      {
        id: 'favorites',
        name: 'Favoris',
        description: 'Vos musiques favorites',
        tracks: [],
        dateCreated: new Date(),
        dateModified: new Date(),
        duration: 0,
        trackCount: 0,
        isDefault: true
      },
      {
        id: 'recently-played',
        name: 'Récemment jouées',
        description: 'Vos dernières écoutes',
        tracks: [],
        dateCreated: new Date(),
        dateModified: new Date(),
        duration: 0,
        trackCount: 0,
        isDefault: true
      }
    ] as Playlist[],
    
    // Playlist active (peut être différente de tracks selon le contexte)
    activeTracks: [] as Track[],
    currentPlaylist: null as Playlist | null,
    
    // Index de la musique actuellement jouée dans activeTracks
    activeTrackId: 0 as number | null,
    
    // Musique actuellement jouée (objet complet)
    activeTrack: { 
      title: "Chargement...", 
      artist: "Inconnu", 
      album: "Inconnu", 
      cover: "./public/Images/black.jpg", 
      src: "",
      id: undefined,
      year: 0,
      track: ""
    } as Track,

    currentLyrics: {
      lyrics: '',
      source: ''
    } as { lyrics: string; source: string } | null,
    lyricsLoading: false,
    // Paroles déjà cherchées pendant la session (null = pas trouvées)
    lyricsCache: {} as Record<string, any>,
    
    // État de lecture détaillé
    playbackState: {
      currentTime: 0,
      duration: 0,
      progress: 0,
      volume: savedPrefs.volume,
      isPlaying: false,
      isPaused: false,
      isLoading: false
    } as PlaybackState,
    
    // Options de lecture
    playbackOptions: {
      shuffle: savedPrefs.shuffle,
      loop: savedPrefs.loop,
      repeat: 'none' // 'none', 'one', 'all'
    },
    
    // Trigger pour notifier les changements
    trigger: false as boolean,
    
    // Historique de lecture
    playHistory: [] as Track[],
    
    // Queue de lecture suivante
    playQueue: [] as Track[],
    // Position dans la liste en cours pendant la lecture de la file d'attente, pour y revenir ensuite
    resumeIndex: null as number | null,
    // Message bref affiché en bas de la fenêtre
    toast: null as null | { message: string; at: number },

    // Couleur principale de l'app (mémorisée entre deux lancements)
    mainColor: readSetting(ACCENT_KEY, '#0891B2'),

    // Dossier de musique en cours (affiché dans les réglages)
    musicFolder: '' as string,
    /** Tous les dossiers dont les morceaux forment la bibliothèque. */
    musicFolders: [] as string[],
    /** Dossiers enregistrés mais introuvables (disque débranché, dossier renommé…). */
    missingFolders: [] as string[],

    // Texte saisi dans la recherche de la barre latérale
    searchQuery: '',

    // Position de la barre de lecture : en haut (intégrée) ou en bas de la fenêtre
    playerPosition: readPlayerPosition(),

    // Panneau latéral ouvert (paroles ou file d'attente), partagé par la barre et le plein écran
    sidePanel: null as null | 'lyrics' | 'queue',

    // Demande de déplacement dans le morceau (ex. clic sur une ligne de paroles), exécutée par le lecteur
    seekRequest: null as null | { time: number; at: number },

    // Incrémenté pour demander au lecteur de basculer lecture/pause
    playToggleRequest: 0,

    // Réglages de lecture (fondu enchaîné, reprise au lancement)
    playbackSettings: readJSON(PLAYBACK_SETTINGS_KEY, DEFAULT_PLAYBACK_SETTINGS) as PlaybackSettings,

    // Réglages des paroles (recherche en ligne, taille, ouverture en plein écran)
    lyricsSettings: readJSON(LYRICS_SETTINGS_KEY, DEFAULT_LYRICS_SETTINGS) as LyricsSettings,

    // Apparence : style du fond, halo du plein écran, animations
    appearance: readJSON(APPEARANCE_KEY, DEFAULT_APPEARANCE) as AppearanceSettings,

    // Système : contrôles média (local), barre des tâches et démarrage (gérés par Electron)
    systemSettings: {
      mediaControls: readSetting(MEDIA_CONTROLS_KEY, 'on') !== 'off',
      closeToTray: false,
      openAtLogin: false,
    } as SystemSettings,
    // Ce que le système permet : zone de notification, lancement au démarrage (app installée seulement)
    systemSupport: { tray: true, openAtLogin: false, reason: '' },

    // Bibliothèque : surveillance du dossier, et dernier changement à signaler à l'écran
    watchFolder: true,
    libraryNotice: null as null | { added: number; removed: number; at: number },

    // Reprise au lancement : le lecteur charge le morceau en pause à cette position
    pendingResume: null as null | { position: number },

    // Progression du chargement progressif des métadonnées
    loadingProgress: {
      current: 0,
      total: 0,
      isLoading: false
    }
  }),

  getters: {
    // ... (tous vos 'getters' restent inchangés)
    getCurrentTrack: (state) => {
      return {
        ...state.activeTrack,
        ...state.playbackState,
        playbackOptions: state.playbackOptions
      };
    },
    isTrackPlaying: (state) => (track: Track) => {
      return state.activeTrack.id === track.id && state.playbackState.isPlaying;
    },
    isActiveTrack: (state) => (track: Track) => {
      return state.activeTrack.id === track.id;
    },
    getProgressPercentage: (state) => {
      if (state.playbackState.duration === 0) return 0;
      return (state.playbackState.currentTime / state.playbackState.duration) * 100;
    },
    getFormattedState: (state) => {
      return {
        currentTime: formatTime(state.playbackState.currentTime),
        totalTime: formatTime(state.playbackState.duration),
        progress: state.playbackState.progress,
        isPlaying: state.playbackState.isPlaying
      };
    },
    getPlaylistById: (state) => (id: string) => {
      return state.playlists.find(playlist => playlist.id === id);
    },
    getUserPlaylists: (state) => {
      return state.playlists.filter(playlist => !playlist.isDefault);
    },
    getDefaultPlaylists: (state) => {
      return state.playlists.filter(playlist => playlist.isDefault);
    },
    isTrackInPlaylist: (state) => (trackId: string, playlistId: string) => {
      const playlist = state.playlists.find(p => p.id === playlistId);
      return playlist ? playlist.tracks.some(track => track.id === trackId) : false;
    },
    isTrackFavorite: (state) => (trackId: string) => {
      const favPlaylist = state.playlists.find(p => p.id === 'favorites');
      return favPlaylist ? favPlaylist.tracks.some(track => track.id === trackId) : false;
    },
    getPlaylistsWithTrack: (state) => (trackId: string) => {
      return state.playlists.filter(playlist => 
        playlist.tracks.some(track => track.id === trackId)
      );
    },
    getPlaylistStats: (state) => {
      return {
        totalPlaylists: state.playlists.length,
        userPlaylists: state.playlists.filter(p => !p.isDefault).length,
        totalTracksInPlaylists: state.playlists.reduce((sum, p) => sum + p.trackCount, 0),
        totalDuration: state.playlists.reduce((sum, p) => sum + p.duration, 0)
      };
    },
    getUpcomingTracks: (state) => {
      // Si l'ID est null (car la musique vient de la playQueue)
      // ou si la lecture aléatoire est activée, on ne peut pas prédire.
      const index = state.activeTrackId ?? state.resumeIndex;
      if (index === null || state.playbackOptions.shuffle) {
        return [];
      }
      
      // S'il n'y a pas de liste active
      if (state.activeTracks.length === 0) {
        return [];
      }

      // On retourne les 10 prochaines chansons (ou moins s'il n'y en a pas 10)
      return state.activeTracks.slice(index + 1, index + 11);
    },
    hasLyrics: (state) => !!state.currentLyrics,
    lyricsText: (state) => state.currentLyrics?.lyrics || '',
    lyricsSource: (state) => state.currentLyrics?.source || '',
  },

  actions: {

    //changer la couleur principale
    updateMainColor(color: string){
      this.mainColor = color;
      writeSetting(ACCENT_KEY, color);
    },

    requestSeek(time: number) {
      this.seekRequest = { time, at: Date.now() };
    },

    toggleSidePanel(panel: 'lyrics' | 'queue') {
      this.sidePanel = this.sidePanel === panel ? null : panel;
    },

    async loadSystemSettings() {
      const fromMain = await electronApi()?.getSystemSettings?.().catch(() => null);
      if (fromMain) {
        this.systemSettings = { ...this.systemSettings, closeToTray: !!fromMain.closeToTray, openAtLogin: !!fromMain.openAtLogin };
        this.systemSupport = { ...this.systemSupport, ...fromMain.support };
      }
    },

    async setSystemSetting<K extends keyof SystemSettings>(key: K, value: SystemSettings[K]) {
      this.systemSettings = { ...this.systemSettings, [key]: value };
      if (key === 'mediaControls') {
        writeSetting(MEDIA_CONTROLS_KEY, value ? 'on' : 'off');
        return;
      }
      const result = await electronApi()?.setSystemSetting?.(key, value).catch(() => null);
      // Electron renvoie la valeur réellement appliquée (ex. démarrage refusé par le système)
      if (result && typeof result.value === 'boolean') {
        this.systemSettings = { ...this.systemSettings, [key]: result.value };
      }
    },

    setAppearance<K extends keyof AppearanceSettings>(key: K, value: AppearanceSettings[K]) {
      this.appearance = { ...this.appearance, [key]: value };
      writeJSON(APPEARANCE_KEY, this.appearance);
      applyAppearance(this.appearance);
    },

    setPlayerPosition(position: PlayerPosition) {
      this.playerPosition = position;
      writeSetting(PLAYER_POSITION_KEY, position);
    },

    // === ACTIONS MUSIQUES EXISTANTES ===
    async setTracks(newTracks: Track[]) {
      this.tracks = newTracks.map((track, index) => ({
        ...track,
        id: track.id || track.src || `track_${index}_${Date.now()}`,
        dateAdded: track.dateAdded || new Date()
      }));
    },

    /**
     * Chargement progressif des métadonnées.
     * Phase 1 : affiche immédiatement les pistes avec titre de base.
     * Phase 2 : applique le cache persistant (instantané).
     * Phase 3 : charge les métadonnées manquantes par lots de 5 en parallèle.
     * @param rawFiles  List de { title, src } retournée par le main process
     * @param onReady   Callback appelé dès que les pistes de base sont prêtes (avant chargement complet)
     */
    async loadTracksProgressively(
      rawFiles: { title: string; src: string }[],
      onReady?: () => void
    ) {
      if (!rawFiles || rawFiles.length === 0) return;

      // ── Phase 1 : affichage immédiat ──────────────────────────────────────────
      // L'id d'une piste est son chemin (src) : il reste identique d'un lancement
      // à l'autre, ce qui permet aux playlists de retrouver leurs pistes.
      this.tracks = rawFiles.map(baseTrack);

      // Notifier le composant parent pour naviguer vers /songs immédiatement
      onReady?.();

      // ── Phase 2 : appliquer le cache persistant ───────────────────────────────
      this.loadingProgress = { current: 0, total: rawFiles.length, isLoading: true };

      const srcList = rawFiles.map(f => f.src);
      let cachedMap: Record<string, any> = {};

      try {
        if (typeof window !== 'undefined' && window.electron) {
          // @ts-expect-error
          cachedMap = await window.electron.getCachedMetadata(srcList);
        }
      } catch (e) {
        console.warn('Impossible de charger le cache métadonnées :', e);
      }

      // Appliquer immédiatement les métadonnées en cache
      let cachedCount = 0;
      for (let i = 0; i < this.tracks.length; i++) {
        const cached = cachedMap[this.tracks[i].src];
        if (cached) {
          this.tracks[i] = { ...this.tracks[i], ...cached };
          cachedCount++;
        }
      }
      this.loadingProgress.current = cachedCount;
      console.log(`📦 ${cachedCount} pistes chargées depuis le cache`);
      // Le morceau repris au lancement a été copié avant le cache : lui donner ses infos
      this.syncTrackCopies();

      // ── Phase 3 : charger les métadonnées manquantes par lots ─────────────────
      await this.enrichTracks(this.tracks.filter(t => t.artist === ''), cachedCount);

      this.loadingProgress = { current: rawFiles.length, total: rawFiles.length, isLoading: false };
      // Les playlists ont été reconstruites avant la fin du chargement : on leur
      // applique les métadonnées complètes (artiste, pochette, durée).
      this.refreshPlaylistTracks();
      console.log('✅ Chargement progressif terminé');
    },

    /**
     * Lit les métadonnées (tags, pochette) des pistes données, par lots de 5,
     * met à jour la bibliothèque et les enregistre dans le cache persistant.
     */
    async enrichTracks(uncachedTracks: Track[], alreadyDone = 0) {
      const cachedCount = alreadyDone;
      const BATCH_SIZE = 5;
      const newCacheBatch: Record<string, any> = {};

      for (let i = 0; i < uncachedTracks.length; i += BATCH_SIZE) {
        const batch = uncachedTracks.slice(i, i + BATCH_SIZE);

        // Charger 5 fichiers en parallèle
        const results = await Promise.allSettled(
          batch.map(track => loadMetadata(track))
        );

        for (let j = 0; j < results.length; j++) {
          const result = results[j];
          if (result.status === 'fulfilled' && result.value) {
            const enriched = result.value;
            // Trouver l'index dans this.tracks et mettre à jour
            const trackIndex = this.tracks.findIndex(t => t.src === batch[j].src);
            if (trackIndex !== -1) {
              this.tracks[trackIndex] = { ...this.tracks[trackIndex], ...enriched };
            }
            // Préparer la mise en cache (cover compressée en miniature base64)
            const coverDataUrl = enriched.cover 
              ? await blobUrlToThumbnail(enriched.cover, 80)
              : null;
          
            // Libérer le blob URL original (non persistable) pour éviter les fuites mémoire
            if (enriched.cover && enriched.cover.startsWith('blob:')) {
              URL.revokeObjectURL(enriched.cover);
              // Remplacer par le thumbnail data URI dans la piste affichée aussi
              if (trackIndex !== -1 && coverDataUrl) {
                this.tracks[trackIndex].cover = coverDataUrl;
              }
            }

            newCacheBatch[batch[j].src] = {
              title: enriched.title,
              artist: enriched.artist,
              album: enriched.album,
              year: enriched.year,
              duration: enriched.duration,
              track: enriched.track,
              cover: coverDataUrl  // Data URI persistable (JPEG 80x80, ~3KB)
            };
          }
        }

        this.loadingProgress.current = cachedCount + Math.min(i + BATCH_SIZE, uncachedTracks.length);
        this.syncTrackCopies();
      }

      // Sauvegarder le nouveau lot de métadonnées dans le cache persistant
      if (Object.keys(newCacheBatch).length > 0) {
        try {
          if (typeof window !== 'undefined' && window.electron) {
            // @ts-expect-error
            await window.electron.saveCachedMetadata(newCacheBatch);
            console.log(`💾 ${Object.keys(newCacheBatch).length} nouvelles entrées sauvegardées dans le cache`);
          }
        } catch (e) {
          console.warn('Impossible de sauvegarder le cache métadonnées :', e);
        }
      }
    },

    /**
     * Applique les fichiers ajoutés ou retirés du dossier (surveillance ou réanalyse).
     * Le morceau en cours reste jouable même si son fichier a disparu de la liste.
     */
    async applyLibraryChanges(changes: LibraryChanges) {
      if (changes.missing) this.missingFolders = changes.missing.filter(f => this.musicFolders.includes(f));
      const removed = new Set(changes.removed || []);
      const known = new Set(this.tracks.map(t => t.src));
      const added = (changes.added || []).filter(f => !known.has(f.src));
      if (!removed.size && !added.length) return;

      if (removed.size) {
        const currentId = this.activeTrack?.id;
        this.tracks = this.tracks.filter(t => !removed.has(t.src));
        this.activeTracks = this.activeTracks.filter(t => t.id === currentId || !removed.has(t.src));
        this.playQueue = this.playQueue.filter(t => !removed.has(t.src));
        const index = this.activeTracks.findIndex(t => t.id === currentId);
        this.activeTrackId = index >= 0 ? index : null;
      }

      this.libraryNotice = { added: added.length, removed: removed.size, at: Date.now() };

      if (added.length) {
        const fresh = added.map(baseTrack);
        this.tracks.push(...fresh);

        let cachedMap: Record<string, any> = {};
        try {
          cachedMap = (await electronApi()?.getCachedMetadata(fresh.map(t => t.src))) || {};
        } catch { /* pas de cache : les tags seront lus */ }
        for (const track of fresh) {
          const cached = cachedMap[track.src];
          const i = this.tracks.findIndex(t => t.src === track.src);
          if (cached && i !== -1) this.tracks[i] = { ...this.tracks[i], ...cached };
        }

        const toRead = this.tracks.filter(t => t.artist === '' && fresh.some(f => f.src === t.src));
        if (toRead.length) {
          this.loadingProgress = { current: 0, total: toRead.length, isLoading: true };
          await this.enrichTracks(toRead);
          this.loadingProgress = { current: toRead.length, total: toRead.length, isLoading: false };
        }
      }

      this.refreshPlaylistTracks();
    },

    setMusicFolders(folders: string[], missing?: string[]) {
      this.musicFolders = folders;
      this.musicFolder = folders[0] || '';
      if (missing) this.missingFolders = missing.filter(f => folders.includes(f));
      else this.missingFolders = this.missingFolders.filter(f => folders.includes(f));
    },

    async loadMusicFolders() {
      const folders = await electronApi()?.getMusicFolders?.();
      if (Array.isArray(folders)) this.setMusicFolders(folders);
    },

    /** Ouvre le sélecteur, ajoute le dossier choisi et ses morceaux. null si annulé. */
    async addMusicFolder(): Promise<FolderChangeResult | null> {
      const result: FolderChangeResult | null = (await electronApi()?.addMusicFolder?.()) || null;
      if (!result) return null;
      this.setMusicFolders(result.folders, result.changes?.missing);
      if (result.changes) await this.applyLibraryChanges(result.changes);
      return result;
    },

    /** Retire un dossier : ses morceaux quittent la bibliothèque, les fichiers restent sur le disque. */
    async removeMusicFolder(folder: string): Promise<FolderChangeResult | null> {
      const result: FolderChangeResult | null = (await electronApi()?.removeMusicFolder?.(folder)) || null;
      if (!result) return null;
      this.setMusicFolders(result.folders, result.changes?.missing);
      if (result.changes) await this.applyLibraryChanges(result.changes);
      return result;
    },

    /** Relit les dossiers et applique les différences. */
    async rescanLibrary(): Promise<LibraryChanges> {
      const changes: LibraryChanges = (await electronApi()?.rescanFolder?.()) || { added: [], removed: [] };
      if (changes.missing) this.missingFolders = changes.missing;
      if (!changes.error) {
        await this.applyLibraryChanges(changes);
        if (!changes.added.length && !changes.removed.length) {
          this.libraryNotice = { added: 0, removed: 0, at: Date.now() };
        }
      }
      return changes;
    },

    async loadWatchFolderSetting() {
      const value = await electronApi()?.getWatchFolder?.();
      if (typeof value === 'boolean') this.watchFolder = value;
    },

    async setWatchFolder(enabled: boolean) {
      this.watchFolder = enabled;
      await electronApi()?.setWatchFolder?.(enabled);
    },

    /** Vide le cache des métadonnées et relit les tags de tous les fichiers. */
    async rebuildMetadata() {
      if (this.loadingProgress.isLoading) return;
      await electronApi()?.clearMetadataCache?.();
      this.tracks = this.tracks.map(t => ({ ...baseTrack({ title: fileTitle(t.src), src: t.src }), dateAdded: t.dateAdded }));
      this.loadingProgress = { current: 0, total: this.tracks.length, isLoading: true };
      await this.enrichTracks([...this.tracks]);
      this.loadingProgress = { current: this.tracks.length, total: this.tracks.length, isLoading: false };
      this.refreshPlaylistTracks();
    },

    /**
     * Le morceau en cours, la liste en cours et la file d'attente contiennent des copies des pistes.
     * Quand les tags d'une piste arrivent (cache ou lecture du fichier), on met ces copies à jour.
     * Si le titre ou l'artiste du morceau en cours change, les paroles sont recherchées à nouveau.
     */
    syncTrackCopies() {
      const byId = new Map(this.tracks.map(t => [t.id, t]));
      const fresh = (t: Track) => {
        const lib = t.id ? byId.get(t.id) : undefined;
        return lib && (lib.artist !== t.artist || lib.title !== t.title || lib.duration !== t.duration || lib.album !== t.album)
          ? { ...t, ...lib }
          : t;
      };

      if (this.activeTracks.some(t => fresh(t) !== t)) this.activeTracks = this.activeTracks.map(fresh);
      if (this.playQueue.some(t => fresh(t) !== t)) this.playQueue = this.playQueue.map(fresh);

      const current = this.activeTrack;
      if (current?.id) {
        const updated = fresh(current);
        if (updated !== current) {
          const lyricsKeyChanged = updated.artist !== current.artist || updated.title !== current.title;
          // Garder la pochette HD déjà chargée par le lecteur (blob:) plutôt que la miniature
          this.activeTrack = { ...updated, cover: current.cover?.startsWith('blob:') ? current.cover : updated.cover };
          if (lyricsKeyChanged) this.fetchLyricsForCurrentTrack();
        }
      }
    },

    /** Remplace les copies de pistes des playlists par leur version à jour dans this.tracks. */
    refreshPlaylistTracks() {
      const byId = new Map(this.tracks.map(t => [t.id, t]));
      for (const playlist of this.playlists) {
        playlist.tracks = playlist.tracks.map(t => {
          const fresh = t.id ? byId.get(t.id) : undefined;
          return fresh ? { ...fresh, dateAdded: t.dateAdded } : t;
        });
        this.updatePlaylistMetadata(playlist.id);
      }
    },

    /**
     * Retrouve une piste à partir de la référence sauvegardée dans playlists.json.
     * Les anciennes versions utilisaient des ids `track_<index>_<timestamp>` qui
     * changeaient à chaque lancement : on les retrouve grâce à l'index, qui
     * correspond à l'ordre des fichiers du dossier.
     */
    resolveSavedTrack(trackRef: any): Track | undefined {
      const direct = this.findTrack(trackRef?.id);
      if (direct) return direct;
      const legacy = /^track_(\d+)_\d+$/.exec(trackRef?.id ?? '');
      if (legacy) return this.tracks[Number(legacy[1])];
      return undefined;
    },

    setActiveTracks(newTracks: Track[]) {
      this.activeTracks = newTracks.map((track, index) => ({
        ...track,
        id: track.id || `track_${index}_${Date.now()}`
      }));
    },

    setActiveTrackId(id: number) {
      if (id >= 0 && id < this.activeTracks.length) {
        this.activeTrackId = id;
        this.resumeIndex = null;
        this.activeTrack = { ...this.activeTracks[id] };
        this.trigger = !this.trigger;
        
        // Ajouter à l'historique et à "récemment jouées"
        this.addToHistory(this.activeTrack);
        this.addToRecentlyPlayed(this.activeTrack);

        this.fetchLyricsForCurrentTrack();
      }
    },

    playTrack(tracks: Track[], trackIndex: number, playlistId?: string) {
      this.setActiveTracks(tracks);
      if (playlistId) {
        this.currentPlaylist = this.getPlaylistById(playlistId) || null;
      }
      this.setActiveTrackId(trackIndex);
      this.playbackState.isPlaying = true;
      this.playbackState.isPaused = false;
    },

    updatePlaybackState(newState: Partial<PlaybackState>) {
      this.playbackState = { ...this.playbackState, ...newState };
      if ('volume' in newState) this.savePlaybackPrefs();
    },

    savePlaybackPrefs() {
      writeJSON(PLAYBACK_PREFS_KEY, {
        volume: Number(this.playbackState.volume) || 0,
        shuffle: this.playbackOptions.shuffle,
        loop: this.playbackOptions.loop,
      });
    },

    setLyricsSetting<K extends keyof LyricsSettings>(key: K, value: LyricsSettings[K]) {
      this.lyricsSettings = { ...this.lyricsSettings, [key]: value };
      writeJSON(LYRICS_SETTINGS_KEY, this.lyricsSettings);
      // Réactiver la recherche en ligne : oublier les « pas de paroles » de la session
      if (key === 'onlineSearch' && value) {
        for (const k of Object.keys(this.lyricsCache)) if (!this.lyricsCache[k]) delete this.lyricsCache[k];
      }
    },

    forgetMissingLyrics(artist?: string, title?: string) {
      const key = `${(artist || '').toLowerCase().trim()}-${(title || '').toLowerCase().trim()}`;
      if (!this.lyricsCache[key]) delete this.lyricsCache[key];
    },

    async getLyricsCacheCount(): Promise<number> {
      const info = await electronApi()?.getLyricsCacheInfo?.();
      return info?.count ?? 0;
    },

    /**
     * Paroles enregistrées sur le disque, reliées aux morceaux de la bibliothèque
     * (même clé « artiste-titre » que la recherche). Une entrée sans morceau
     * correspondant (fichier supprimé ou renommé) garde sa clé comme titre.
     */
    async getLyricsCacheEntries(): Promise<Array<{ key: string; title: string; artist: string; cover: string | null; isSynced: boolean; inLibrary: boolean }>> {
      const info = await electronApi()?.getLyricsCacheInfo?.();
      const entries: Array<{ key: string; isSynced: boolean }> = info?.entries ?? [];
      const byKey = new Map<string, Track>();
      for (const t of this.tracks) {
        if (!t.artist) continue;
        const k = `${t.artist.toLowerCase().trim()}-${(t.title || '').toLowerCase().trim()}`;
        if (!byKey.has(k)) byKey.set(k, t);
      }
      return entries
        .map(({ key, isSynced }) => {
          const track = byKey.get(key);
          return {
            key,
            title: track?.title ?? key,
            artist: track?.artist ?? '',
            cover: typeof track?.cover === 'string' && track.cover.startsWith('data:') ? track.cover : null,
            isSynced,
            inLibrary: Boolean(track),
          };
        })
        .sort((a, b) => Number(b.inLibrary) - Number(a.inLibrary) || a.title.localeCompare(b.title));
    },

    async clearLyricsCache() {
      this.lyricsCache = {};
      await electronApi()?.clearLyricsCache?.();
    },

    setPlaybackSetting<K extends keyof PlaybackSettings>(key: K, value: PlaybackSettings[K]) {
      this.playbackSettings = { ...this.playbackSettings, [key]: value };
      writeJSON(PLAYBACK_SETTINGS_KEY, this.playbackSettings);
      if (key === 'resumeOnLaunch' && !value) writeSetting(SESSION_KEY, '');
    },

    /** Mémorise le morceau en cours, sa position et la liste, pour la reprise au lancement. */
    saveSession() {
      if (!this.playbackSettings.resumeOnLaunch || !this.activeTrack?.src) return;
      const session: SavedSession = {
        activeIds: this.activeTracks.map(t => t.id as string),
        trackId: this.activeTrack.id as string,
        position: this.playbackState.currentTime || 0,
        queueIds: this.playQueue.map(t => t.id as string),
      };
      writeJSON(SESSION_KEY, session);
    },

    /**
     * Recharge la dernière session : même liste, même morceau, en pause à la même position.
     * Renvoie false s'il n'y a rien à reprendre (réglage coupé, fichiers disparus…).
     */
    restoreSession(): boolean {
      if (!this.playbackSettings.resumeOnLaunch) return false;
      const session = readJSON<SavedSession | null>(SESSION_KEY, null as any);
      if (!session?.trackId) return false;
      const resolve = (ids: string[] = []) => ids.map(id => this.findTrack(id)).filter(Boolean) as Track[];
      let list = resolve(session.activeIds);
      const current = this.findTrack(session.trackId);
      if (!current) return false;
      if (!list.length) list = [current];

      this.setActiveTracks(list);
      this.playQueue = resolve(session.queueIds);
      const index = this.activeTracks.findIndex(t => t.id === current.id);
      this.activeTrackId = index >= 0 ? index : null;
      this.activeTrack = { ...current };
      this.pendingResume = { position: Math.max(0, session.position || 0) };
      this.playbackState = { ...this.playbackState, currentTime: session.position || 0, progress: session.position || 0 };
      this.trigger = !this.trigger;
      this.fetchLyricsForCurrentTrack();
      return true;
    },

    // Demande au lecteur de basculer lecture/pause ; c'est lui qui met à jour l'état
    // (avant, seul l'état changeait et la musique continuait de jouer)
    togglePlay() {
      this.playToggleRequest++;
    },

    play() {
      this.playbackState.isPlaying = true;
      this.playbackState.isPaused = false;
    },

    pause() {
      this.playbackState.isPlaying = false;
      this.playbackState.isPaused = true;
    },

    stop() {
      this.playbackState.isPlaying = false;
      this.playbackState.isPaused = false;
      this.playbackState.currentTime = 0;
      this.playbackState.progress = 0;
    },

    // nextTrack() {
    //   let nextIndex;
      
    //   if (this.playbackOptions.shuffle) {
    //     nextIndex = Math.floor(Math.random() * this.activeTracks.length);
    //   } else {
    //     nextIndex = (this.activeTrackId + 1) % this.activeTracks.length;
    //   }
      
    //   this.setActiveTrackId(nextIndex);
    // },
    nextTrack() {
      // ÉTAPE 1 : La file d'attente "À suivre" (playQueue) est PRIORITAIRE
      if (this.playQueue.length > 0) {
        
        // On prend la première musique de la file d'attente et on la retire
        const nextTrackInQueue = this.playQueue.shift(); 
        
        if (nextTrackInQueue) {
          // Mémoriser où on en était dans la liste, pour la reprendre après la file
          if (this.activeTrackId !== null) this.resumeIndex = this.activeTrackId;
          // On définit cette musique comme la musique active
          this.activeTrack = { ...nextTrackInQueue };
          
          // IMPORTANT : On met l'ID à null
          this.activeTrackId = null; 
          
          // On notifie l'interface du changement
          this.trigger = !this.trigger;
          
          // On met à jour l'historique et on charge les paroles
          this.addToHistory(this.activeTrack);
          this.addToRecentlyPlayed(this.activeTrack);
          this.fetchLyricsForCurrentTrack(); // (Nous l'avions ajouté avant)
        }

      // ÉTAPE 2 : S'il n'y a rien dans la file d'attente, on continue normalement
      } else {
        
        // Dernière position dans la liste (celle d'avant la file d'attente le cas échéant)
        let lastValidIndex = this.activeTrackId ?? this.resumeIndex ?? -1;
        
        if (this.activeTracks.length === 0) return; // Sécurité

        let nextIndex;
        
        if (this.playbackOptions.shuffle) {
          nextIndex = randomIndexExcept(this.activeTracks.length, this.activeTrackId);
        } else {
          // On passe à la suivante dans la liste active
          nextIndex = (lastValidIndex + 1) % this.activeTracks.length;
        }
        
        // On appelle 'setActiveTrackId' qui va remettre un ID numérique
        this.setActiveTrackId(nextIndex);
      }
    },
    // nextTrack() {
    //   // ÉTAPE 1 : La file d'attente "À suivre" (playQueue) est prioritaire
    //   if (this.playQueue.length > 0) {
        
    //     // On prend la première musique de la file d'attente et on la retire
    //     const nextTrackInQueue = this.playQueue.shift(); 
        
    //     if (nextTrackInQueue) {
    //       // On définit cette musique comme la musique active
    //       this.activeTrack = { ...nextTrackInQueue };
          
    //       // On met l'ID à null, car cette musique ne vient pas de 'activeTracks'
    //       this.activeTrackId = null; 
          
    //       // On déclenche la mise à jour
    //       this.trigger = !this.trigger;
          
    //       // On l'ajoute à l'historique et aux paroles
    //       this.addToHistory(this.activeTrack);
    //       this.addToRecentlyPlayed(this.activeTrack);
    //       this.fetchLyricsForCurrentTrack();
    //     }

    //   // ÉTAPE 2 : S'il n'y a rien dans la file d'attente, on continue normalement
    //   } else {
        
    //     // Si la dernière musique n'était pas dans la liste (ID=null)
    //     // On reprend simplement à la suite de la dernière "vraie" musique jouée
    //     let lastValidIndex = this.activeTrackId !== null ? this.activeTrackId : 0;

    //     let nextIndex;
        
    //     if (this.playbackOptions.shuffle) {
    //       nextIndex = Math.floor(Math.random() * this.activeTracks.length);
    //     } else {
    //       nextIndex = (lastValidIndex + 1) % this.activeTracks.length;
    //     }
        
    //     this.setActiveTrackId(nextIndex);
    //   }
    // },

    // prevTrack() {
    //   const prevIndex = (this.activeTrackId - 1 + this.activeTracks.length) % this.activeTracks.length;
    //   this.setActiveTrackId(prevIndex);
    // },
    prevTrack() {
      if (this.activeTracks.length === 0) return;

      // En aléatoire, « précédent » revient à la piste réellement jouée avant,
      // grâce à l'historique (le dernier élément est la piste en cours).
      if (this.playbackOptions.shuffle && this.playHistory.length >= 2) {
        this.playHistory.pop();
        const previous = this.playHistory[this.playHistory.length - 1];
        const index = this.activeTracks.findIndex(t => t.id === previous.id);
        if (index !== -1) {
          this.setActiveTrackId(index);
          return;
        }
      }

      // On vérifie si l'ID est null (si la musique venait de la queue)
      // Si c'est null, on utilise 0 comme point de départ
      const currentId = this.activeTrackId ?? (this.resumeIndex !== null ? this.resumeIndex + 1 : 0);

      // Le reste de ton calcul fonctionne parfaitement
      const prevIndex = (currentId - 1 + this.activeTracks.length) % this.activeTracks.length;
      this.setActiveTrackId(prevIndex);
    },

    updatePlaybackOptions(options: Partial<typeof this.playbackOptions>) {
      this.playbackOptions = { ...this.playbackOptions, ...options };
    },

    toggleShuffle() {
      this.playbackOptions.shuffle = !this.playbackOptions.shuffle;
      this.savePlaybackPrefs();
    },

    toggleLoop() {
      this.playbackOptions.loop = !this.playbackOptions.loop;
      this.savePlaybackPrefs();
    },

    addToHistory(track: Track) {
      // Supprimer les doublons récents
      this.playHistory = this.playHistory.filter(t => t.id !== track.id);
      this.playHistory.push({ ...track, dateAdded: new Date() });
      
      // Garder seulement les 100 dernières musiques
      if (this.playHistory.length > 100) {
        this.playHistory.shift();
      }
    },

    addToQueue(track: Track) {
      this.playLater(track);
    },

    /** « Lire ensuite » : le morceau passe juste après celui en cours. */
    playNext(track: Track) {
      if (!this.activeTrack?.src) return this.playSingle(track);
      this.playQueue.unshift({ ...track });
      this.notify(`« ${track.title} » sera lu ensuite`);
    },

    /** « À la fin de la file » : le morceau passe après ceux déjà ajoutés à la file. */
    playLater(track: Track) {
      if (!this.activeTrack?.src) return this.playSingle(track);
      this.playQueue.push({ ...track });
      this.notify(`« ${track.title} » ajouté à la fin de la file`);
    },

    /** Rien n'est en cours : lancer directement le morceau. */
    playSingle(track: Track) {
      const index = this.tracks.findIndex(t => t.id === track.id);
      if (index !== -1) this.playTrack(this.tracks, index);
      else this.playTrack([track], 0);
    },

    /** Déplace un morceau de la file d'attente (glisser-déposer ou boutons). */
    moveInQueue(from: number, to: number) {
      if (from === to || from < 0 || from >= this.playQueue.length) return;
      const [track] = this.playQueue.splice(from, 1);
      this.playQueue.splice(Math.max(0, Math.min(to, this.playQueue.length)), 0, track);
    },

    notify(message: string) {
      this.toast = { message, at: Date.now() };
    },

    removeFromQueueAt(index: number) {
      if (index >= 0 && index < this.playQueue.length) this.playQueue.splice(index, 1);
    },

    removeFromQueue(trackId: string) {
      const index = this.playQueue.findIndex(track => track.id === trackId);
      if (index !== -1) this.playQueue.splice(index, 1);
    },

    clearQueue() {
      this.playQueue = [];
    },

    updateProgress(currentTime: number, duration: number) {
      this.playbackState.currentTime = currentTime;
      this.playbackState.duration = duration;
      this.playbackState.progress = currentTime;
    },

    findTrack(trackId: string): Track | undefined {
      return this.tracks.find(track => track.id === trackId);
    },

    async fetchLyricsForCurrentTrack() {
      if (!this.activeTrack?.artist || !this.activeTrack?.title) {
        this.currentLyrics = null;
        return;
      }

      this.lyricsLoading = true;
      this.currentLyrics = null;

      try {
        // ON UTILISE L'ACTION DU CACHE ICI
        const lyrics = await this.fetchLyricsWithCache(
          this.activeTrack.artist,
          this.activeTrack.title
        );
        this.currentLyrics = lyrics;
      } catch (error) {
        console.error('Erreur lors de la récupération des paroles:', error);
        this.currentLyrics = null;
      } finally {
        this.lyricsLoading = false;
      }
    },

    // Cache des paroles pour éviter les requêtes répétées
    // lyricsCache: new Map(),
    // async fetchLyricsWithCache(artist: string, title: string) {
    //   const cacheKey = `${artist}-${title}`.toLowerCase();
      
    //   if (this.lyricsCache.has(cacheKey)) {
    //     return this.lyricsCache.get(cacheKey);
    //   }

    //   const lyrics = await LyricsService.fetchLyrics(artist, title);
      
    //   // Mettre en cache même si null pour éviter les requêtes inutiles
    //   this.lyricsCache.set(cacheKey, lyrics);
      
    //   return lyrics;
    // },
    /**
     * Paroles d'un morceau : mémoire, puis disque (écoute hors ligne), puis Lrclib.net
     * si la recherche en ligne est autorisée dans les réglages.
     */
    async fetchLyricsWithCache(artist: string, title: string, album?: string, duration?: number) {
      const cacheKey = `${(artist || '').toLowerCase().trim()}-${(title || '').toLowerCase().trim()}`;

      if (this.lyricsCache[cacheKey] !== undefined) return this.lyricsCache[cacheKey];
      const inflight = lyricsInflight.get(cacheKey);
      if (inflight) return inflight;

      const lookup = (async () => {
        const fromDisk = await electronApi()?.getCachedLyrics?.(cacheKey).catch(() => null);
        if (fromDisk) {
          this.lyricsCache[cacheKey] = fromDisk;
          return fromDisk;
        }

        // Hors ligne volontaire : rien n'est envoyé, et on ne mémorise pas l'absence
        if (!this.lyricsSettings.onlineSearch) return null;

        const lyrics = await LyricsService.fetchLyrics(artist, title, album, duration);
        // L'absence de résultat reste en mémoire (pas sur disque : ce peut être une coupure réseau)
        this.lyricsCache[cacheKey] = lyrics;
        if (lyrics) {
          await electronApi()?.saveCachedLyrics?.(cacheKey, JSON.parse(JSON.stringify(lyrics))).catch(() => {});
        }
        return lyrics;
      })();

      lyricsInflight.set(cacheKey, lookup);
      try {
        return await lookup;
      } finally {
        lyricsInflight.delete(cacheKey);
      }
    },

    // === NOUVELLES ACTIONS POUR PLAYLISTS ===

    // Créer une nouvelle playlist
    createPlaylist(name: string, description?: string): Playlist {
      const newPlaylist: Playlist = {
        id: `playlist_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        name: name.trim(),
        description: description?.trim() || '',
        tracks: [],
        dateCreated: new Date(),
        dateModified: new Date(),
        duration: 0,
        trackCount: 0,
        isDefault: false
      };

      this.playlists.push(newPlaylist);
      this.savePlaylistsToStorage();
      return newPlaylist;
    },

    // Supprimer une playlist
    deletePlaylist(playlistId: string): boolean {
      const index = this.playlists.findIndex(p => p.id === playlistId);
      if (index === -1) return false;

      const playlist = this.playlists[index];
      if (playlist.isDefault) return false; // Ne pas supprimer les playlists par défaut

      this.playlists.splice(index, 1);
      
      // Si c'était la playlist active, la réinitialiser
      if (this.currentPlaylist?.id === playlistId) {
        this.currentPlaylist = null;
      }

      this.savePlaylistsToStorage();
      return true;
    },

    // Renommer une playlist
    renamePlaylist(playlistId: string, newName: string): boolean {
      const playlist = this.playlists.find(p => p.id === playlistId);
      if (!playlist || newName.trim() === '') return false;

      playlist.name = newName.trim();
      playlist.dateModified = new Date();
      this.savePlaylistsToStorage();
      return true;
    },

    // Modifier la description d'une playlist
    updatePlaylistDescription(playlistId: string, description: string): boolean {
      const playlist = this.playlists.find(p => p.id === playlistId);
      if (!playlist) return false;

      playlist.description = description.trim();
      playlist.dateModified = new Date();
      this.savePlaylistsToStorage();
      return true;
    },

    // Ajouter une musique à une playlist
    addTrackToPlaylist(trackId: string, playlistId: string): boolean {
      const track = this.findTrack(trackId);
      const playlist = this.playlists.find(p => p.id === playlistId);
      
      if (!track || !playlist) return false;
      
      // Vérifier si la musique n'est pas déjà dans la playlist
      if (playlist.tracks.some(t => t.id === trackId)) return false;

      const trackWithDate = { ...track, dateAdded: new Date() };
      playlist.tracks.push(trackWithDate);
      
      this.updatePlaylistMetadata(playlistId);
      this.savePlaylistsToStorage();
      return true;
    },

    // Supprimer une musique d'une playlist
    removeTrackFromPlaylist(trackId: string, playlistId: string): boolean {
      const playlist = this.playlists.find(p => p.id === playlistId);
      if (!playlist) return false;

      const initialLength = playlist.tracks.length;
      playlist.tracks = playlist.tracks.filter(track => track.id !== trackId);
      
      if (playlist.tracks.length === initialLength) return false; // Musique non trouvée

      this.updatePlaylistMetadata(playlistId);
      this.savePlaylistsToStorage();
      return true;
    },

    // Ajouter/retirer des favoris
    toggleFavorite(trackId: string): boolean {
      const favPlaylist = this.playlists.find(p => p.id === 'favorites');
      if (!favPlaylist) return false;

      if (this.isTrackFavorite(trackId)) {
        return this.removeTrackFromPlaylist(trackId, 'favorites');
      } else {
        return this.addTrackToPlaylist(trackId, 'favorites');
      }
    },

    // Réorganiser les musiques dans une playlist
    reorderPlaylistTracks(playlistId: string, fromIndex: number, toIndex: number): boolean {
      const playlist = this.playlists.find(p => p.id === playlistId);
      if (!playlist || fromIndex < 0 || toIndex < 0 || fromIndex >= playlist.tracks.length || toIndex >= playlist.tracks.length) {
        return false;
      }

      const track = playlist.tracks.splice(fromIndex, 1)[0];
      playlist.tracks.splice(toIndex, 0, track);
      
      playlist.dateModified = new Date();
      this.savePlaylistsToStorage();
      return true;
    },

    // Dupliquer une playlist
    duplicatePlaylist(playlistId: string, newName?: string): Playlist | null {
      const originalPlaylist = this.playlists.find(p => p.id === playlistId);
      if (!originalPlaylist) return null;

      const duplicatedPlaylist: Playlist = {
        id: `playlist_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        name: newName || `${originalPlaylist.name} (Copie)`,
        description: originalPlaylist.description,
        tracks: [...originalPlaylist.tracks], // Copie des musiques
        dateCreated: new Date(),
        dateModified: new Date(),
        duration: originalPlaylist.duration,
        trackCount: originalPlaylist.trackCount,
        isDefault: false
      };

      this.playlists.push(duplicatedPlaylist);
      this.savePlaylistsToStorage();
      return duplicatedPlaylist;
    },

    // Vider une playlist
    clearPlaylist(playlistId: string): boolean {
      const playlist = this.playlists.find(p => p.id === playlistId);
      if (!playlist) return false;

      playlist.tracks = [];
      this.updatePlaylistMetadata(playlistId);
      this.savePlaylistsToStorage();
      return true;
    },

    // Jouer une playlist
    playPlaylist(playlistId: string, trackIndex: number = 0): boolean {
      const playlist = this.playlists.find(p => p.id === playlistId);
      if (!playlist || playlist.tracks.length === 0) return false;

      this.playTrack(playlist.tracks, trackIndex, playlistId);
      return true;
    },

    // Ajouter une musique aux récemment jouées
    addToRecentlyPlayed(track: Track) {
      const recentPlaylist = this.playlists.find(p => p.id === 'recently-played');
      if (!recentPlaylist) return;

      // Supprimer l'ancienne occurrence si elle existe
      recentPlaylist.tracks = recentPlaylist.tracks.filter(t => t.id !== track.id);
      
      // Ajouter en début de liste
      recentPlaylist.tracks.unshift({ ...track, dateAdded: new Date() });
      
      // Garder seulement les 50 dernières
      if (recentPlaylist.tracks.length > 50) {
        recentPlaylist.tracks = recentPlaylist.tracks.slice(0, 50);
      }

      this.updatePlaylistMetadata('recently-played');
    },

    // Mettre à jour les métadonnées d'une playlist (durée, nombre de musiques)
    updatePlaylistMetadata(playlistId: string) {
      const playlist = this.playlists.find(p => p.id === playlistId);
      if (!playlist) return;

      playlist.trackCount = playlist.tracks.length;
      playlist.duration = playlist.tracks.reduce((total, track) => total + (track.duration || 0), 0);
      playlist.dateModified = new Date();
    },

    /**
     * Sauvegarder les playlists dans le fichier JSON via Electron
     */
    async savePlaylistsToStorage() {
      try {
        const playlistsToSave = this.playlists.map(playlist => ({
          ...playlist,
          // Ne sauvegarder que les IDs des musiques pour économiser l'espace
          tracks: playlist.tracks.map(track => ({
            id: track.id,
            dateAdded: track.dateAdded
          }))
        }));
        
        // APPEL À ELECTRON AU LIEU DE localStorage
        if(typeof window !== "undefined" && window.electron){
          // @ts-expect-error
          await window.electron.savePlaylists(playlistsToSave);
        }

      } catch (error) {
        console.error('Erreur (Pinia) lors de la sauvegarde des playlists:', error);
      }
    },

    /**
     * Charger les playlists depuis le fichier JSON via Electron
     */
    async loadPlaylistsFromStorage() {
      try {
        // APPEL À ELECTRON AU LIEU DE localStorage
        let savedPlaylists
        if(typeof window !== "undefined" && window.electron){
          // @ts-expect-error
          savedPlaylists = await window.electron.loadPlaylists();
        }
        
        // Si le fichier n'existe pas ou est vide (premier lancement)
        if (!savedPlaylists) {
          console.log("Aucun fichier de playlists trouvé, chargement initial.");
          return;
        }

        savedPlaylists.forEach((savedPlaylist: any) => {
          const existingPlaylist = this.playlists.find(p => p.id === savedPlaylist.id);
          
          if (existingPlaylist) {
            // Reconstruire les musiques complètes à partir des IDs
            existingPlaylist.tracks = savedPlaylist.tracks
              .map((trackRef: any) => {
                const fullTrack = this.resolveSavedTrack(trackRef);
                return fullTrack ? { ...fullTrack, dateAdded: new Date(trackRef.dateAdded) } : null;
              })
              .filter((track: any) => track !== null);
            
            existingPlaylist.name = savedPlaylist.name;
            existingPlaylist.description = savedPlaylist.description;
            existingPlaylist.dateCreated = new Date(savedPlaylist.dateCreated);
            existingPlaylist.dateModified = new Date(savedPlaylist.dateModified);
            
            this.updatePlaylistMetadata(existingPlaylist.id);
          } else if (!savedPlaylist.isDefault) {
            // Créer une nouvelle playlist utilisateur
            const newPlaylist: Playlist = {
              ...savedPlaylist,
              dateCreated: new Date(savedPlaylist.dateCreated),
              dateModified: new Date(savedPlaylist.dateModified),
              tracks: savedPlaylist.tracks
                .map((trackRef: any) => {
                  const fullTrack = this.resolveSavedTrack(trackRef);
                  return fullTrack ? { ...fullTrack, dateAdded: new Date(trackRef.dateAdded) } : null;
                })
                .filter((track: any) => track !== null)
            };
            
            // On met à jour les métadonnées de la nouvelle playlist aussi
            this.playlists.push(newPlaylist);
            this.updatePlaylistMetadata(newPlaylist.id);
          }
        });

        // Réécrire le fichier si d'anciens ids ont été convertis
        const hadLegacyIds = savedPlaylists.some((p: any) =>
          p.tracks?.some((t: any) => /^track_\d+_\d+$/.test(t?.id ?? ''))
        );
        if (hadLegacyIds) {
          console.log('🔄 Migration des playlists vers des ids stables');
          await this.savePlaylistsToStorage();
        }
      } catch (error) {
        console.error('Erreur (Pinia) lors du chargement des playlists:', error);
      }
    },

    // Importer des musiques dans une playlist depuis un fichier
    async importToPlaylist(playlistId: string, files: FileList) {
      const playlist = this.playlists.find(p => p.id === playlistId);
      if (!playlist) return false;

      for (const file of Array.from(files)) {
        if (file.type.startsWith('audio/')) {
          try {
            const track = await this.createTrackFromFile(file);
            if (track && !playlist.tracks.some(t => t.src === track.src)) {
              playlist.tracks.push(track);
            }
          } catch (error) {
            console.error('Erreur lors de l\'importation:', error);
          }
        }
      }

      this.updatePlaylistMetadata(playlistId);
      this.savePlaylistsToStorage();
      return true;
    },

    // Créer un objet Track à partir d'un fichier
    async createTrackFromFile(file: File): Promise<Track> {
      const url = URL.createObjectURL(file);
      const metadata = await parseBlob(file);

      let cover = "./public/Images/black.jpg";
      if (metadata.common.picture && metadata.common.picture.length > 0) {
        const picture = metadata.common.picture[0];
        cover = URL.createObjectURL(new Blob([picture.data], { type: picture.format }));
      }

      return {
        id: `track_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        title: metadata.common.title || file.name,
        artist: metadata.common.artist || "Artiste inconnu",
        album: metadata.common.album || "Album inconnu",
        year: metadata.common.year || 0,
        track: metadata.common.track
          ? `${metadata.common.track.no ?? ""}${metadata.common.track.of ? "/" + metadata.common.track.of : ""}`
          : "",
        src: url,
        cover,
        duration: metadata.format.duration || 0,
        dateAdded: new Date()
      };
    },

    getFullState() {
      return {
        activeTrack: this.activeTrack,
        playbackState: this.playbackState,
        playbackOptions: this.playbackOptions,
        activeTracks: this.activeTracks,
        activeTrackId: this.activeTrackId,
        currentPlaylist: this.currentPlaylist,
        playlists: this.playlists
      };
    }
  }
});

// ... (vos fonctions 'formatTime' et 'loadMetadata' restent inchangées)
/** Index aléatoire dans [0, length[, différent de `current` quand c'est possible. */
function randomIndexExcept(length: number, current: number | null): number {
  if (length <= 1 || current === null) return Math.floor(Math.random() * length);
  const index = Math.floor(Math.random() * (length - 1));
  return index >= current ? index + 1 : index;
}

// Fonction utilitaire pour formater le temps
function formatTime(seconds: number): string {
  if (isNaN(seconds)) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${secs < 10 ? "0" : ""}${secs}`;
}

// Fonction pour charger les métadonnées (inchangée)
export async function loadMetadata(track: Track) {
  try {
    let currentTrack = {
      title: "Chargement...",
      artist: "Inconnu",
      album: "Inconnu",
      cover: "",
      track: {} as TrackNumber,
      year: 0,
      src: track.src,
      id: track.id || `track_${Date.now()}`,
      duration: 0
    };

    const filePath = track.src.replace("file://", "");
    let fileBuffer
    if(typeof window !== "undefined" && window.electron){
      fileBuffer = await window.electron.readFile(filePath);
    }
    if (!fileBuffer) throw new Error("Impossible de lire le fichier");

    const metadata = await parseBlob(new Blob([fileBuffer]));

    currentTrack.title = metadata.common.title || track.title || "Titre inconnu";
    currentTrack.artist = metadata.common.artist || track.artist || "Artiste inconnu";
    currentTrack.album = metadata.common.album || track.album || "Album inconnu";
    currentTrack.track = metadata.common.track || track.track || {};
    currentTrack.year = metadata.common.year || track.year || 0;
    currentTrack.duration = metadata.format.duration || 0;

    if (typeof metadata.common.picture === "object" && metadata.common.picture?.length > 0) {
      const picture = metadata.common.picture[0];
      const blobUrl = URL.createObjectURL(new Blob([picture.data], { type: picture.format }));
      currentTrack.cover = blobUrl;
    } else {
      currentTrack.cover = track.cover || "./public/Images/black.jpg";
    }

    return currentTrack;
  } catch (error) {
    console.error("Erreur lors du chargement des métadonnées :", error);
  }
}

/**
 * Convertit un blob URL (cover extraite d'un MP3) en miniature JPEG base64.
 * Résultat : ~2-5KB par image au lieu de 100-300KB — idéal pour le cache JSON.
 *
 * @param blobUrl  URL blob temporaire (ex: blob:http://localhost:5173/abc123)
 * @param size     Taille en pixels du carré de sortie (défaut: 80)
 * @param quality  Qualité JPEG 0-1 (défaut: 0.75)
 * @returns        Data URI JPEG (data:image/jpeg;base64,...) ou null si erreur
 */
async function blobUrlToThumbnail(
  blobUrl: string,
  size = 80,
  quality = 0.75
): Promise<string | null> {
  if (!blobUrl) return null;
  try {
    // Charger l'image depuis le blob URL
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = reject;
      img.src = blobUrl;
    });

    // Dessiner sur un canvas carré
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Centrage/recadrage (cover art est toujours carré normalement)
    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = (img.height - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

    return canvas.toDataURL('image/jpeg', quality);
  } catch (err) {
    console.warn('Impossible de convertir la cover en thumbnail :', err);
    return null;
  }
}