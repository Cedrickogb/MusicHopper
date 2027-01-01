<template>
  <div class="relative text-white h-full flex flex-col min-h-0" :style="{ '--accent': musicStore.mainColor }">
    <div class="flex-1 min-h-0 overflow-y-auto scrollBar p-5">
      <div class="mx-auto flex max-w-2xl flex-col gap-6">
        <h1 class="text-3xl font-semibold tracking-tight">Réglages</h1>

        <!-- Bibliothèque -->
        <section class="flex flex-col gap-2">
          <h2 class="section-title">Bibliothèque</h2>
          <div class="settings-card">
            <div class="settings-row settings-row--stack">
              <div class="flex w-full items-start justify-between gap-4">
                <div class="row-label">
                  <p class="row-title">Dossiers de musique</p>
                  <p class="row-desc">{{ folderMessage || (musicStore.musicFolders.length ? 'Les morceaux de tous ces dossiers forment ta bibliothèque.' : 'Aucun dossier choisi.') }}</p>
                </div>
                <button v-if="musicStore.musicFolders.length" class="btn btn--primary" :disabled="!!busy" @click="addFolder()">Ajouter un dossier…</button>
                <button v-else class="btn btn--primary" @click="selectFolder()">Choisir un dossier…</button>
              </div>
              <ul v-if="musicStore.musicFolders.length" class="folder-list">
                <li v-for="folder in musicStore.musicFolders" :key="folder" class="folder-item">
                  <svg viewBox="0 0 24 24" fill="currentColor" class="size-4 flex-none" :class="isMissing(folder) ? 'text-amber-300' : 'text-white/50'" aria-hidden="true"><path d="M19.5 21a3 3 0 0 0 3-3v-4.5a3 3 0 0 0-3-3h-15a3 3 0 0 0-3 3V18a3 3 0 0 0 3 3h15ZM1.5 10.146V6a3 3 0 0 1 3-3h5.379a2.25 2.25 0 0 1 1.59.659l2.122 2.121c.14.141.331.22.53.22H19.5a3 3 0 0 1 3 3v1.146A4.483 4.483 0 0 0 19.5 9h-15a4.483 4.483 0 0 0-3 1.146Z" /></svg>
                  <div class="min-w-0 flex-1">
                    <p class="truncate font-mono text-[12px]" :title="folder">{{ folder }}</p>
                    <p v-if="isMissing(folder)" class="text-[11px] text-amber-300">Introuvable : disque débranché, ou dossier déplacé ou renommé.</p>
                  </div>
                  <button
                    class="btn btn--small"
                    :disabled="!!busy || musicStore.musicFolders.length === 1"
                    :title="musicStore.musicFolders.length === 1 ? 'Ajoute un autre dossier avant de retirer celui-ci' : 'Retirer ce dossier de la bibliothèque'"
                    @click="removeFolder(folder)"
                  >Retirer</button>
                </li>
              </ul>
            </div>
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Contenu</p>
                <p class="row-desc">Les sous-dossiers sont inclus. Formats lus : MP3, FLAC, WAV, OGG, M4A, AAC.</p>
              </div>
            </div>
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Surveiller les dossiers</p>
                <p class="row-desc">Les morceaux ajoutés ou supprimés dans ces dossiers apparaissent sans relancer l'app.</p>
              </div>
              <button
                role="switch" :aria-checked="musicStore.watchFolder"
                :class="['switch', { 'is-on': musicStore.watchFolder }]"
                @click="musicStore.setWatchFolder(!musicStore.watchFolder)"
                aria-label="Surveiller les dossiers de musique"
              ><span></span></button>
            </div>
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Réanalyser les dossiers</p>
                <p class="row-desc">{{ rescanMessage || 'Cherche les morceaux ajoutés ou supprimés depuis la dernière analyse.' }}</p>
              </div>
              <button class="btn" :disabled="busy || !musicStore.musicFolders.length" @click="rescan">
                {{ busy === 'rescan' ? 'Analyse…' : 'Réanalyser' }}
              </button>
            </div>
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Relire les informations des morceaux</p>
                <p class="row-desc">Titres, artistes, albums et pochettes sont relus dans les fichiers. Utile si tu as modifié leurs tags. Peut prendre quelques minutes.</p>
              </div>
              <button class="btn" :disabled="busy || musicStore.loadingProgress.isLoading || !musicStore.tracks.length" @click="rebuild">
                {{ busy === 'rebuild' || musicStore.loadingProgress.isLoading ? `${loadingPct} %` : 'Relire' }}
              </button>
            </div>
            <div class="stats">
              <div v-for="stat in stats" :key="stat.label" class="stat">
                <p class="stat-value">{{ stat.value }}</p>
                <p class="stat-label">{{ stat.label }}</p>
              </div>
            </div>
          </div>
        </section>

        <!-- Lecture -->
        <section class="flex flex-col gap-2">
          <h2 class="section-title">Lecture</h2>
          <div class="settings-card">
            <div class="settings-row settings-row--stack">
              <div class="flex w-full items-start justify-between gap-4">
                <div class="row-label">
                  <p class="row-title">Fondu enchaîné</p>
                  <p class="row-desc">La fin d'un morceau se fond dans le début du suivant. Désactivé en mode répétition.</p>
                </div>
                <span class="flex-none text-sm tabular-nums text-white/70">{{ crossfadeLabel }}</span>
              </div>
              <input
                type="range" min="0" max="12" step="1"
                :value="musicStore.playbackSettings.crossfade"
                @input="musicStore.setPlaybackSetting('crossfade', Number($event.target.value))"
                class="settings-range w-full" :style="{ '--pct': (musicStore.playbackSettings.crossfade / 12) * 100 + '%' }"
                aria-label="Durée du fondu enchaîné en secondes"
              />
            </div>
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Reprendre la lecture au lancement</p>
                <p class="row-desc">Rouvre le dernier morceau, en pause, là où il s'était arrêté, avec sa liste et sa file d'attente.</p>
              </div>
              <button
                role="switch" :aria-checked="musicStore.playbackSettings.resumeOnLaunch"
                :class="['switch', { 'is-on': musicStore.playbackSettings.resumeOnLaunch }]"
                @click="musicStore.setPlaybackSetting('resumeOnLaunch', !musicStore.playbackSettings.resumeOnLaunch)"
                aria-label="Reprendre la lecture au lancement"
              ><span></span></button>
            </div>
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Volume, aléatoire et répétition</p>
                <p class="row-desc">Mémorisés automatiquement d'un lancement à l'autre.</p>
              </div>
            </div>
          </div>
        </section>

        <!-- Paroles -->
        <section class="flex flex-col gap-2">
          <h2 class="section-title">Paroles</h2>
          <div class="settings-card">
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Rechercher les paroles en ligne</p>
                <p class="row-desc">Le titre et l'artiste du morceau sont envoyés à Lrclib.net. Désactivé, seules les paroles déjà enregistrées s'affichent.</p>
              </div>
              <button
                role="switch" :aria-checked="musicStore.lyricsSettings.onlineSearch"
                :class="['switch', { 'is-on': musicStore.lyricsSettings.onlineSearch }]"
                @click="musicStore.setLyricsSetting('onlineSearch', !musicStore.lyricsSettings.onlineSearch)"
                aria-label="Rechercher les paroles en ligne"
              ><span></span></button>
            </div>
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Taille du texte</p>
                <p class="row-desc">Dans le panneau latéral et en plein écran.</p>
              </div>
              <div class="segmented" role="radiogroup" aria-label="Taille du texte des paroles">
                <button
                  v-for="size in textSizes" :key="size.value"
                  role="radio" :aria-checked="musicStore.lyricsSettings.textSize === size.value"
                  :class="{ 'is-on': musicStore.lyricsSettings.textSize === size.value }"
                  @click="musicStore.setLyricsSetting('textSize', size.value)"
                  :style="{ fontSize: size.preview }"
                >{{ size.label }}</button>
              </div>
            </div>
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Afficher les paroles en plein écran</p>
                <p class="row-desc">Ouvre les paroles à droite quand tu passes en plein écran.</p>
              </div>
              <button
                role="switch" :aria-checked="musicStore.lyricsSettings.autoOpenInFullscreen"
                :class="['switch', { 'is-on': musicStore.lyricsSettings.autoOpenInFullscreen }]"
                @click="musicStore.setLyricsSetting('autoOpenInFullscreen', !musicStore.lyricsSettings.autoOpenInFullscreen)"
                aria-label="Afficher les paroles en plein écran"
              ><span></span></button>
            </div>
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Paroles enregistrées</p>
                <p class="row-desc">
                  {{ lyricsCount === null ? '…' : lyricsCount === 0 ? 'Aucune pour l\'instant.' : lyricsCount > 1 ? `${lyricsCount} morceaux, disponibles hors ligne.` : '1 morceau, disponible hors ligne.' }}
                </p>
              </div>
              <div ref="lyricsListAnchor" class="relative flex shrink-0 items-center gap-2">
                <button
                  class="btn btn--quiet" :disabled="!lyricsCount" @click="toggleLyricsList"
                  :aria-expanded="showLyricsList" aria-controls="saved-lyrics-card"
                >{{ showLyricsList ? 'Masquer' : 'Voir' }}</button>
                <button class="btn btn--quiet" :disabled="!lyricsCount" @click="clearLyrics">Effacer</button>

                <!-- Carte au-dessus des boutons : les morceaux dont les paroles sont enregistrées -->
                <!-- Affichée par-dessus la page : la carte des réglages couperait son contenu -->
                <Teleport to="body">
                <Transition name="pop">
                  <div
                    v-if="showLyricsList" id="saved-lyrics-card" ref="lyricsCard" class="lyrics-card"
                    :style="[lyricsCardStyle, { '--accent': musicStore.mainColor }]" role="dialog" aria-label="Paroles enregistrées"
                  >
                    <div class="lyrics-card__head">
                      <p class="row-title">Paroles enregistrées</p>
                      <span class="row-desc !mt-0">{{ savedLyrics.length }}</span>
                    </div>
                    <p v-if="savedLyricsLoading" class="lyrics-card__empty">Chargement…</p>
                    <ul v-else class="lyrics-card__list">
                      <li v-for="entry in savedLyrics" :key="entry.key" class="lyrics-card__item">
                        <img v-if="entry.cover" :src="entry.cover" alt="" class="lyrics-card__cover" />
                        <span v-else class="lyrics-card__cover lyrics-card__cover--empty" aria-hidden="true">♪</span>
                        <span class="min-w-0 flex-1">
                          <span class="block truncate text-[13px]">{{ entry.title }}</span>
                          <span class="block truncate text-[11px] text-white/50">
                            {{ entry.inLibrary ? entry.artist : 'Plus dans la bibliothèque' }}
                          </span>
                        </span>
                        <span :class="['lyrics-card__badge', { 'is-synced': entry.isSynced }]">
                          {{ entry.isSynced ? 'Synchronisées' : 'Texte' }}
                        </span>
                      </li>
                    </ul>
                  </div>
                </Transition>
                </Teleport>
              </div>
            </div>
          </div>
        </section>

        <!-- Apparence -->
        <section class="flex flex-col gap-2">
          <h2 class="section-title">Apparence</h2>
          <div class="settings-card">
            <div class="settings-row settings-row--stack">
              <div class="row-label">
                <p class="row-title">Couleur d'accent</p>
                <p class="row-desc">Utilisée pour le morceau en cours, les boutons et la progression.</p>
              </div>
              <div class="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Couleur d'accent">
                <button
                  v-for="color in accentPresets" :key="color"
                  role="radio" :aria-checked="sameColor(color)" :aria-label="color"
                  :class="['swatch', { 'is-selected': sameColor(color) }]"
                  :style="{ background: color }"
                  @click="setAccent(color)"
                ></button>
                <label :class="['swatch swatch--custom', { 'is-selected': !accentPresets.some(sameColor) }]" title="Couleur personnalisée">
                  <input type="color" :value="musicStore.mainColor" @input="setAccent($event.target.value)" aria-label="Couleur personnalisée" />
                </label>
              </div>
            </div>

            <div class="settings-row settings-row--stack">
              <div class="row-label">
                <p class="row-title">Position du lecteur</p>
                <p class="row-desc">Intégré à la barre du haut, ou en bas de la fenêtre comme avant.</p>
              </div>
              <div class="flex gap-3" role="radiogroup" aria-label="Position du lecteur">
                <button
                  v-for="option in playerPositions" :key="option.value"
                  type="button" role="radio"
                  :aria-checked="musicStore.playerPosition === option.value"
                  @click="musicStore.setPlayerPosition(option.value)"
                  :class="['position-option', { 'is-selected': musicStore.playerPosition === option.value }]"
                >
                  <!-- Aperçu schématique de la disposition -->
                  <span class="flex h-14 w-24 flex-col gap-1 rounded-md bg-black/40 p-1">
                    <span v-if="option.value === 'top'" class="h-2.5 rounded-sm bg-[var(--accent)]"></span>
                    <span class="flex flex-1 gap-1">
                      <span class="w-4 rounded-sm bg-white/20"></span>
                      <span class="flex-1 rounded-sm bg-white/10"></span>
                    </span>
                    <span v-if="option.value === 'bottom'" class="h-2.5 rounded-sm bg-[var(--accent)]"></span>
                  </span>
                  <span class="text-[13px]">{{ option.label }}</span>
                </button>
              </div>
            </div>
            <div class="settings-row settings-row--stack">
              <div class="row-label">
                <p class="row-title">Fond de la fenêtre</p>
                <p class="row-desc">{{ backgroundOptions.find(o => o.value === musicStore.appearance.background)?.desc }}</p>
              </div>
              <div class="flex gap-3" role="radiogroup" aria-label="Fond de la fenêtre">
                <button
                  v-for="option in backgroundOptions" :key="option.value"
                  type="button" role="radio"
                  :aria-checked="musicStore.appearance.background === option.value"
                  @click="musicStore.setAppearance('background', option.value)"
                  :class="['position-option', { 'is-selected': musicStore.appearance.background === option.value }]"
                >
                  <!-- Aperçu : couleurs de la pochette en cours -->
                  <span :class="['bg-preview', `bg-preview--${option.value}`]"><span></span><span></span></span>
                  <span class="text-[13px]">{{ option.label }}</span>
                </button>
              </div>
            </div>
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Halo coloré en plein écran</p>
                <p class="row-desc">Les couleurs de la pochette débordent sur sa droite, en mouvement lent.</p>
              </div>
              <button
                role="switch" :aria-checked="musicStore.appearance.fullscreenHalo"
                :class="['switch', { 'is-on': musicStore.appearance.fullscreenHalo }]"
                @click="musicStore.setAppearance('fullscreenHalo', !musicStore.appearance.fullscreenHalo)"
                aria-label="Halo coloré en plein écran"
              ><span></span></button>
            </div>
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Réduire les animations</p>
                <p class="row-desc">Coupe les mouvements du fond, du halo et des paroles, et rend les transitions instantanées. Déjà appliqué si ton système le demande.</p>
              </div>
              <button
                role="switch" :aria-checked="musicStore.appearance.reduceMotion"
                :class="['switch', { 'is-on': musicStore.appearance.reduceMotion }]"
                @click="musicStore.setAppearance('reduceMotion', !musicStore.appearance.reduceMotion)"
                aria-label="Réduire les animations"
              ><span></span></button>
            </div>
          </div>
        </section>

        <!-- Système -->
        <section class="flex flex-col gap-2">
          <h2 class="section-title">Système</h2>
          <div class="settings-card">
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Touches multimédia et contrôles du système</p>
                <p class="row-desc">Lecture, pause, suivant et précédent depuis le clavier, un casque ou le lecteur du bureau, avec le titre et la pochette du morceau.</p>
              </div>
              <button
                role="switch" :aria-checked="musicStore.systemSettings.mediaControls"
                :class="['switch', { 'is-on': musicStore.systemSettings.mediaControls }]"
                @click="musicStore.setSystemSetting('mediaControls', !musicStore.systemSettings.mediaControls)"
                aria-label="Touches multimédia et contrôles du système"
              ><span></span></button>
            </div>
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Garder dans la zone de notification</p>
                <p class="row-desc">Fermer la fenêtre laisse la musique jouer. L'icône près de l'horloge rouvre l'app ou la quitte.</p>
              </div>
              <button
                role="switch" :aria-checked="musicStore.systemSettings.closeToTray"
                :class="['switch', { 'is-on': musicStore.systemSettings.closeToTray }]"
                @click="musicStore.setSystemSetting('closeToTray', !musicStore.systemSettings.closeToTray)"
                aria-label="Garder dans la zone de notification"
              ><span></span></button>
            </div>
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Lancer à l'ouverture de session</p>
                <p class="row-desc">{{ openAtLoginDesc }}</p>
              </div>
              <button
                role="switch" :aria-checked="musicStore.systemSettings.openAtLogin"
                :disabled="!musicStore.systemSupport.openAtLogin"
                :class="['switch', { 'is-on': musicStore.systemSettings.openAtLogin }]"
                @click="musicStore.setSystemSetting('openAtLogin', !musicStore.systemSettings.openAtLogin)"
                aria-label="Lancer à l'ouverture de session"
              ><span></span></button>
            </div>
          </div>
        </section>

        <!-- À propos -->
        <section class="flex flex-col gap-2 pb-4">
          <h2 class="section-title">À propos</h2>
          <div class="settings-card">
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">MusicHopper</p>
                <p class="row-desc">Lecteur de musique local. Les paroles proviennent de Lrclib.net.</p>
              </div>
            </div>
            <div class="settings-row">
              <div class="row-label">
                <p class="row-title">Raccourcis</p>
                <p class="row-desc">Espace : lecture / pause · Échap : quitter le plein écran ou vider la recherche</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>

    <div v-if="isloading" class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/40 backdrop-blur-md">
      <span class="spinner" aria-hidden="true"></span>
      <p class="text-sm text-white/70">Analyse de la bibliothèque…</p>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import router from '@/router';
import { useMusicStore } from '@/assets/script';
import { groupByAlbum, groupByArtist, formatLongDuration, totalDuration } from '@/utils/library';

const isloading = ref(false);
const musicStore = useMusicStore();

// Chemin commun à tous les fichiers choisis = dossier sélectionné
const commonFolder = (files) => {
  // Les chemins arrivent tels quels après « file:// » (sans encodage)
  const paths = files.map((f) => String(f.src || f.path || f).replace(/^file:\/\//, ''));
  if (!paths.length) return '';
  const split = paths.map((p) => p.split(/[\\/]/));
  const first = split[0].slice(0, -1);
  let n = first.length;
  for (const parts of split) {
    let i = 0;
    while (i < n && parts[i] === first[i]) i++;
    n = i;
  }
  const sep = paths[0].includes('\\') && !paths[0].includes('/') ? '\\' : '/';
  return first.slice(0, n).join(sep) || sep;
};

// Sélection manuelle d'un dossier
const selectFolder = async () => {
  if (!window.electron) return;
  isloading.value = true;
  const files = await window.electron.openFolderDialog();
  isloading.value = false;

  if (files && files.length > 0) {
    musicStore.setMusicFolders([commonFolder(files)], []);
    // Chargement progressif : naviguer vers /songs immédiatement
    // puis enrichir les métadonnées en arrière-plan
    await musicStore.loadTracksProgressively(files, () => {
      router.push('/songs');
    });
  }
};

const folderMessage = ref('');
const isMissing = (folder) => musicStore.missingFolders.includes(folder);
const songCount = (n) => `${n} morceau${n > 1 ? 'x' : ''}`;
const shortName = (folder) => folder.split(/[\\/]/).filter(Boolean).pop() || folder;

const addFolder = async () => {
  busy.value = 'folder';
  try {
    const result = await musicStore.addMusicFolder();
    if (!result) return;
    if (result.error === 'included') {
      folderMessage.value = `« ${shortName(result.folder)} » est déjà inclus dans « ${shortName(result.parent)} ».`;
      return;
    }
    const added = result.changes?.added.length || 0;
    folderMessage.value = `« ${shortName(result.folder)} » ajouté : ${added ? songCount(added) + ' en plus' : 'aucun nouveau morceau'}.`
      + (result.replaced ? ' Ses sous-dossiers déjà enregistrés ont été regroupés.' : '');
  } finally {
    busy.value = '';
  }
};

const removeFolder = async (folder) => {
  busy.value = 'folder';
  try {
    const result = await musicStore.removeMusicFolder(folder);
    if (!result || result.error) return;
    const removed = result.changes?.removed.length || 0;
    folderMessage.value = `« ${shortName(folder)} » retiré : ${songCount(removed)} en moins. Les fichiers restent sur le disque.`;
  } finally {
    busy.value = '';
  }
};

const stats = computed(() => {
  const albums = groupByAlbum(musicStore.tracks);
  return [
    { label: 'Morceaux', value: musicStore.tracks.length },
    { label: 'Albums', value: albums.length },
    { label: 'Artistes', value: groupByArtist(albums).length },
    { label: 'Durée totale', value: formatLongDuration(totalDuration(musicStore.tracks)) },
  ];
});

const accentPresets = ['#0891B2', '#FA2D48', '#FF9500', '#FFCC00', '#34C759', '#5856D6', '#AF52DE', '#FF2D92'];
const sameColor = (c) => c.toLowerCase() === String(musicStore.mainColor).toLowerCase();
const setAccent = (color) => {
  musicStore.updateMainColor(color);
  document.documentElement.style.setProperty('--scrollBar-color', color);
};

// Réanalyse du dossier et relecture des tags
const busy = ref('');
const rescanMessage = ref('');
const loadingPct = computed(() => {
  const { current, total } = musicStore.loadingProgress;
  return total ? Math.round((current / total) * 100) : 0;
});
const rescan = async () => {
  busy.value = 'rescan';
  try {
    const changes = await musicStore.rescanLibrary();
    if (changes.error) {
      rescanMessage.value = 'Aucun dossier n’est accessible. Rebranche le disque ou ajoute un autre dossier.';
    } else {
      const songs = (n, verb) => `${n} morceau${n > 1 ? 'x' : ''} ${verb}${n > 1 ? 's' : ''}`;
      const parts = [];
      if (changes.added.length) parts.push(songs(changes.added.length, 'ajouté'));
      if (changes.removed.length) parts.push(songs(changes.removed.length, 'retiré'));
      const missing = changes.missing || [];
      const missingText = missing.length === 1
        ? `« ${shortName(missing[0])} » est introuvable : ses morceaux reviendront avec lui.`
        : missing.length > 1 ? `${missing.length} dossiers sont introuvables : leurs morceaux reviendront avec eux.` : '';
      rescanMessage.value = parts.length
        ? [parts.join(', ') + '.', missingText].filter(Boolean).join(' ')
        : missingText || 'Aucun changement : la bibliothèque est à jour.';
    }
  } finally {
    busy.value = '';
  }
};
const rebuild = async () => {
  busy.value = 'rebuild';
  try {
    await musicStore.rebuildMetadata();
  } finally {
    busy.value = '';
  }
};

const openAtLoginDesc = computed(() => {
  if (!musicStore.systemSupport.openAtLogin) {
    return "Disponible dans l'app installée seulement (pas en mode développement).";
  }
  return musicStore.systemSettings.closeToTray
    ? "MusicHopper démarre discrètement dans la zone de notification."
    : "MusicHopper s'ouvre quand tu te connectes à ta session.";
});

const backgroundOptions = [
  { value: 'animated', label: 'Animé', desc: 'Les couleurs de la pochette en cours bougent lentement derrière l\'app.' },
  { value: 'static', label: 'Fixe', desc: 'Les couleurs de la pochette, sans mouvement. Plus léger pour les petites machines.' },
  { value: 'plain', label: 'Sobre', desc: 'Un gris très sombre uni. Le plein écran garde les couleurs de la pochette.' },
];

const textSizes = [
  { value: 's', label: 'Petit', preview: '12px' },
  { value: 'm', label: 'Moyen', preview: '13px' },
  { value: 'l', label: 'Grand', preview: '15px' },
];

// Nombre de morceaux dont les paroles sont gardées sur le disque
const lyricsCount = ref(null);
musicStore.getLyricsCacheCount().then((n) => { lyricsCount.value = n; });
const clearLyrics = async () => {
  await musicStore.clearLyricsCache();
  lyricsCount.value = await musicStore.getLyricsCacheCount();
  showLyricsList.value = false;
  savedLyrics.value = [];
};

// Liste des paroles enregistrées, affichée dans une carte au-dessus du bouton « Voir »
const showLyricsList = ref(false);
const savedLyrics = ref([]);
const savedLyricsLoading = ref(false);
const lyricsListAnchor = ref(null);
const lyricsCard = ref(null);
const lyricsCardStyle = ref({});
const toggleLyricsList = async () => {
  showLyricsList.value = !showLyricsList.value;
  if (!showLyricsList.value) return;
  // Au-dessus des boutons, alignée sur leur bord droit
  const rect = lyricsListAnchor.value.getBoundingClientRect();
  lyricsCardStyle.value = {
    right: `${Math.max(8, window.innerWidth - rect.right)}px`,
    bottom: `${window.innerHeight - rect.top + 8}px`,
    maxHeight: `${Math.max(160, rect.top - 16)}px`,
  };
  savedLyricsLoading.value = true;
  savedLyrics.value = await musicStore.getLyricsCacheEntries();
  savedLyricsLoading.value = false;
};
const closeLyricsListOutside = (event) => {
  if (!showLyricsList.value) return;
  if (lyricsListAnchor.value?.contains(event.target) || lyricsCard.value?.contains(event.target)) return;
  showLyricsList.value = false;
};
const closeLyricsList = () => { showLyricsList.value = false; };
const closeLyricsListOnEscape = (event) => {
  if (event.key === 'Escape') showLyricsList.value = false;
};
onMounted(() => {
  document.addEventListener('click', closeLyricsListOutside);
  document.addEventListener('keydown', closeLyricsListOnEscape);
  document.addEventListener('scroll', closeLyricsList, true);
  window.addEventListener('resize', closeLyricsList);
});
onUnmounted(() => {
  document.removeEventListener('click', closeLyricsListOutside);
  document.removeEventListener('keydown', closeLyricsListOnEscape);
  document.removeEventListener('scroll', closeLyricsList, true);
  window.removeEventListener('resize', closeLyricsList);
});

const crossfadeLabel = computed(() => {
  const s = Number(musicStore.playbackSettings.crossfade) || 0;
  return s === 0 ? 'Désactivé' : `${s} s`;
});

const playerPositions = [
  { value: 'top', label: 'En haut' },
  { value: 'bottom', label: 'En bas' },
];
</script>

<style scoped>
.section-title {
  padding-left: 0.25rem;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: rgba(255, 255, 255, 0.5);
}
.settings-card {
  overflow: hidden;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.settings-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.85rem 1rem;
}
.settings-row + .settings-row, .settings-row + .stats { border-top: 1px solid rgba(255, 255, 255, 0.07); }
.settings-row--stack { flex-direction: column; align-items: flex-start; gap: 0.75rem; }
.row-label { min-width: 0; }
.row-title { font-size: 14px; font-weight: 500; }
.row-desc { margin-top: 2px; font-size: 12px; color: rgba(255, 255, 255, 0.5); }

.stats { display: grid; grid-template-columns: repeat(4, 1fr); }
.stat { padding: 0.85rem 1rem; }
.stat + .stat { border-left: 1px solid rgba(255, 255, 255, 0.07); }
.stat-value { font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; }
.stat-label { font-size: 11px; color: rgba(255, 255, 255, 0.5); }

.btn {
  flex: none;
  padding: 0.4rem 0.9rem;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.1);
  transition: filter 0.15s ease;
}
.btn--primary { background: var(--accent); }
.btn--quiet { background: rgba(255, 255, 255, 0.1); }
.btn:disabled { opacity: 0.4; cursor: default; filter: none; }
.btn--small { padding: 0.25rem 0.65rem; font-size: 12px; background: rgba(255, 255, 255, 0.1); }

.folder-list { display: flex; width: 100%; flex-direction: column; gap: 0.25rem; }
.folder-item {
  display: flex; align-items: center; gap: 0.65rem;
  border-radius: 0.6rem; background: rgba(255, 255, 255, 0.05); padding: 0.5rem 0.6rem;
}
.btn:hover { filter: brightness(1.12); }

/* Carte des paroles enregistrées, ouverte au-dessus des boutons */
.lyrics-card {
  position: fixed;
  z-index: 1150;
  display: flex;
  flex-direction: column;
  color: #fff;
  width: min(22rem, 80vw);
  padding: 0.5rem;
  border-radius: 12px;
  background: rgba(24, 24, 27, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(12px);
  transform-origin: bottom right;
}
.lyrics-card__head { display: flex; align-items: baseline; justify-content: space-between; padding: 0.25rem 0.5rem 0.5rem; }
.lyrics-card__list { max-height: 16rem; min-height: 0; overflow-y: auto; }
.lyrics-card__empty { padding: 0.75rem 0.5rem; font-size: 12px; color: rgba(255, 255, 255, 0.5); }
.lyrics-card__item { display: flex; align-items: center; gap: 0.625rem; padding: 0.375rem 0.5rem; border-radius: 8px; }
.lyrics-card__item:hover { background: rgba(255, 255, 255, 0.06); }
.lyrics-card__cover { width: 32px; height: 32px; flex-shrink: 0; border-radius: 5px; object-fit: cover; }
.lyrics-card__cover--empty { display: grid; place-items: center; background: rgba(255, 255, 255, 0.08); color: rgba(255, 255, 255, 0.4); font-size: 13px; }
.lyrics-card__badge { flex-shrink: 0; padding: 2px 7px; border-radius: 999px; font-size: 10px; background: rgba(255, 255, 255, 0.08); color: rgba(255, 255, 255, 0.6); }
.lyrics-card__badge.is-synced { background: color-mix(in srgb, var(--accent) 22%, transparent); color: #fff; }

.pop-enter-active, .pop-leave-active { transition: opacity 0.16s ease, transform 0.16s ease; }
.pop-enter-from, .pop-leave-to { opacity: 0; transform: translateY(4px) scale(0.97); }

.swatch {
  position: relative;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.15);
  transition: transform 0.15s ease;
}
.swatch:hover { transform: scale(1.1); }
.swatch.is-selected { box-shadow: 0 0 0 2px #1c1c1e, 0 0 0 4px #fff; }
.swatch--custom {
  overflow: hidden;
  cursor: pointer;
  background: conic-gradient(#f43, #fc0, #3c6, #0bf, #85f, #f3a, #f43);
}
.swatch--custom input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }

.position-option {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  transition: background-color 0.15s ease, border-color 0.15s ease;
}
.position-option:hover { background: rgba(255, 255, 255, 0.05); }
.position-option.is-selected { border-color: var(--accent); background: rgba(255, 255, 255, 0.08); }

.settings-range {
  -webkit-appearance: none;
  appearance: none;
  height: 4px;
  border-radius: 999px;
  background: linear-gradient(to right, var(--accent) var(--pct), rgba(255, 255, 255, 0.18) var(--pct));
  cursor: pointer;
}
.settings-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
}

.segmented {
  display: inline-flex;
  flex: none;
  padding: 2px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.08);
}
.segmented button {
  min-width: 58px;
  padding: 4px 10px;
  border-radius: 7px;
  color: rgba(255, 255, 255, 0.7);
  transition: background-color 0.2s ease, color 0.2s ease;
}
.segmented button:hover { color: #fff; }
.segmented button.is-on {
  background: rgba(255, 255, 255, 0.18);
  color: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}
.segmented button:focus-visible { outline: 2px solid #fff; outline-offset: 1px; }

.bg-preview {
  position: relative;
  display: block;
  width: 6rem;
  height: 3.5rem;
  overflow: hidden;
  border-radius: 6px;
  background: rgb(var(--color1, 40, 40, 48));
}
.bg-preview span {
  position: absolute;
  width: 70%;
  height: 120%;
  border-radius: 50%;
  filter: blur(10px);
}
.bg-preview span:first-child { left: -15%; top: -10%; background: rgba(var(--color2, 90, 90, 110), 0.9); }
.bg-preview span:last-child { right: -20%; top: 10%; background: rgba(var(--color4, 60, 60, 80), 0.9); }
.bg-preview--animated span:first-child { animation: preview-drift 6s ease-in-out infinite alternate; }
.bg-preview--animated span:last-child { animation: preview-drift 8s ease-in-out infinite alternate-reverse; }
.bg-preview--plain { background: #141416; }
.bg-preview--plain span { display: none; }
@keyframes preview-drift {
  from { transform: translate(0, 0); }
  to { transform: translate(25%, -15%); }
}
@media (prefers-reduced-motion: reduce) {
  .bg-preview span { animation: none !important; }
}

.switch {
  position: relative;
  flex: none;
  width: 40px;
  height: 24px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  transition: background-color 0.2s ease;
}
.switch span {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
  transition: transform 0.2s ease;
}
.switch.is-on { background: var(--accent); }
.switch.is-on span { transform: translateX(16px); }
.switch:disabled { opacity: 0.4; cursor: default; }
.switch:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }

.spinner {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 3px solid rgba(255, 255, 255, 0.15);
  border-top-color: var(--accent);
  animation: spin 0.9s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
</style>
