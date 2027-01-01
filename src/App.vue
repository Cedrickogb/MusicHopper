<template>
  <div id="app" class="big-gradient-bg relative flex flex-col w-full h-[100vh] overflow-hidden">
    <!-- Barre du haut : déplace la fenêtre, contient la barre de lecture -->
    <header class="topbar flex flex-none items-center w-full" :class="{ 'topbar--compact': musicStore.playerPosition === 'bottom' }">
      <div class="flex flex-none items-center w-14 lg:w-52 h-full px-4 lg:px-5">
        <span class="app-title hidden lg:inline">MusicHopper</span>
        <span class="app-title lg:hidden">MH</span>
      </div>

      <div class="flex flex-1 min-w-0 h-full items-center px-2">
        <div id="player-slot-top" v-show="$route.name != 'settings'" class="w-full h-full"></div>
      </div>

      <div class="window-controls">
        <button @click="minimizeWindow" class="control-btn minimize-btn" aria-label="Réduire">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><rect x="2" y="5" width="8" height="2"/></svg>
        </button>
        <button @click="toggleMaximize" class="control-btn maximize-btn" aria-label="Agrandir">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><rect x="2" y="2" width="8" height="8" fill="none" stroke="currentColor" stroke-width="1"/></svg>
        </button>
        <button @click="closeWindow" class="control-btn close-btn" aria-label="Fermer">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><path d="M2 2L10 10M10 2L2 10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        </button>
      </div>
    </header>

    <div class="gradient-bg absolute top-0 left-0 w-full h-full backdrop-blur-sm overflow-hidden -z-10">
      <div :class="`absolute flex top-0 left-0 w-full h-full bg-black/50 blur-lg`"></div>
      <div :class="`g1 absolute flex top-0 left-0 w-[20em] h-full blur-lg`"></div>
      <div :class="`g2 absolute flex top-[10%] left-[20%] w-[30em] h-[25em] rounded-full blur-lg`"></div>
      <div :class="`g3 absolute flex top-0 right-0 w-[30em] h-[50%] blur-lg`"></div>
      <div :class="`g4 absolute flex top-[20%] right-[20%] w-[20%] h-[40%] rounded-full blur-lg`"></div>
      <div :class="`g5 absolute flex top-[70%] left-0 w-[20%] h-[40%] rounded-full blur-lg`"></div>
      <div :class="`g5 absolute flex top-[50%] left-[30%] w-[20em] h-[20em] rounded-full blur-lg`"></div>
      <div :class="`g1 absolute flex bottom-0 left-[75%] w-[50%] h-[40%] rounded-full blur-lg`"></div>
    </div>
    <!-- Barre de progression du chargement des métadonnées -->
    <div 
      v-if="musicStore.loadingProgress.isLoading"
      class="absolute top-0 left-0 w-full h-0.5 z-50 bg-transparent"
    >
      <div 
        class="h-full transition-all duration-500 ease-out"
        :style="{ 
          width: loadingWidth + '%',
          background: `linear-gradient(90deg, ${musicStore.mainColor}, ${musicStore.mainColor}aa)` 
        }"
      ></div>
    </div>

    <!-- Message bref : bibliothèque modifiée, morceau ajouté à la file… -->
    <Transition name="toast">
      <div v-if="toastMessage" :key="musicStore.toast?.at" class="library-toast" role="status">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4 flex-none" :style="{ color: musicStore.mainColor }"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg>
        <span class="truncate">{{ toastMessage }}</span>
      </div>
    </Transition>

    <div v-if="isloading" class="absolute left-0 -top-[10%] flex justify-center items-center w-full h-[110%] bg-black/30 backdrop-blur-md z-10">
        <span :class="`flex text-cyan-600`">
            <svg class="size-40" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><radialGradient id="a12" cx=".66" fx=".66" cy=".3125" fy=".3125" gradientTransform="scale(1.5)"><stop offset="0" stop-color="currentColor"></stop><stop offset=".3" stop-color="currentColor" stop-opacity=".9"></stop><stop offset=".6" stop-color="currentColor" stop-opacity=".6"></stop><stop offset=".8" stop-color="currentColor" stop-opacity=".3"></stop><stop offset="1" stop-color="currentColor" stop-opacity="0"></stop></radialGradient><circle transform-origin="center" fill="none" stroke="url(#a12)" stroke-width="14" stroke-linecap="round" stroke-dasharray="200 1000" stroke-dashoffset="0" cx="100" cy="100" r="70"><animateTransform type="rotate" attributeName="transform" calcMode="spline" dur="2" values="360;0" keyTimes="0;1" keySplines="0 0 1 1" repeatCount="indefinite"></animateTransform></circle><circle transform-origin="center" fill="none" opacity=".2" stroke="currentColor" stroke-width="14" stroke-linecap="round" cx="100" cy="100" r="70"></circle></svg>
        </span>
    </div>

    <!-- Contenu principal -->
    <div class="main-content flex flex-1 min-h-0 w-full pr-2 gap-2" :class="musicStore.playerPosition === 'bottom' && $route.name != 'settings' ? 'pb-0' : 'pb-2'">
      <SideBar class="flex-none"/>

      <RouterView class="content-panel flex-1 min-w-0 rounded-xl"/>

      <aside v-if="$route.name != 'settings' && musicStore.sidePanel" class="content-panel w-[28%] min-w-64 max-w-96 p-2 rounded-xl overflow-y-auto scrollBar">
        <lyricsViewer v-if="musicStore.sidePanel === 'lyrics'" :currentTrack="musicStore.activeTrack" :mini="true" />
        <QueuePanel v-else @close="musicStore.sidePanel = null" :mini="true" />
      </aside>
    </div>

    <div id="player-slot-bottom" v-show="$route.name != 'settings'" class="flex-none w-full"></div>

    <!-- Un seul lecteur, déplacé (sans être recréé) selon la position choisie dans les réglages -->
    <Teleport defer :to="musicStore.playerPosition === 'bottom' ? '#player-slot-bottom' : '#player-slot-top'">
      <Player :layout="musicStore.playerPosition"/>
    </Teleport>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref, computed, watch } from 'vue';
import { RouterLink, RouterView } from 'vue-router'
import router from '@/router';
import SideBar from './components/sideBar.vue';
import Player from '@/components/player.vue';
import { useMusicStore, applyAppearance } from '@/assets/script';
import lyricsViewer from './components/lyricsViewer.vue';

import QueuePanel from './components/QueuePanel.vue';

const musicStore = useMusicStore();

let isloading = ref(false)

var tracks = ref([])
var activeTrackId = ref(0)
var restart = ref(false)


// Progression de chargement en pourcentage (pour la barre)
const loadingWidth = computed(() => {
  const { current, total } = musicStore.loadingProgress;
  if (total === 0) return 0;
  return Math.round((current / total) * 100);
});

// Fonctions pour les contrôles de fenêtre
const minimizeWindow = async () => {
  try {
    await window.electron?.minimizeWindow();
  } catch (error) {
    console.error('Erreur lors de la minimisation:', error);
  }
};

const toggleMaximize = async () => {
  try {
    await window.electron?.maximizeWindow();
  } catch (error) {
    console.error('Erreur lors du toggle maximize:', error);
  }
};

const closeWindow = async () => {
  try {
    await window.electron?.closeWindow();
  } catch (error) {
    console.error('Erreur lors de la fermeture:', error);
  }
};

// Message bref en bas de la fenêtre (bibliothèque modifiée, morceau ajouté à la file…)
const toastMessage = ref('');
let toastTimer = null;
watch(() => musicStore.toast, (toast) => {
  if (!toast) return;
  toastMessage.value = toast.message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastMessage.value = ''; }, 3000);
});

const songs = (n) => `${n} morceau${n > 1 ? 'x' : ''}`;
watch(() => musicStore.libraryNotice, (notice) => {
  if (!notice) return;
  const parts = [];
  if (notice.added) parts.push(`${songs(notice.added)} ajouté${notice.added > 1 ? 's' : ''}`);
  if (notice.removed) parts.push(`${songs(notice.removed)} retiré${notice.removed > 1 ? 's' : ''}`);
  musicStore.notify(parts.length ? parts.join(' · ') : 'Bibliothèque à jour');
});

// Fichiers ajoutés ou retirés du dossier pendant que l'app est ouverte
const stopLibraryListener = window.electron?.onLibraryChanged?.((changes) => musicStore.applyLibraryChanges(changes));
onUnmounted(() => {
  stopLibraryListener?.();
  clearTimeout(toastTimer);
});

onMounted(async() => {
  musicStore.loadWatchFolderSetting();
  musicStore.loadSystemSettings();
  applyAppearance(musicStore.appearance);
  document.documentElement.style.setProperty('--scrollBar-color', musicStore.mainColor);
  isloading.value = true
  router.push('/')

  const result = await window.electron.validateFolder();
  if (result?.valid) {
    console.log("Dossiers de musique :", result.folders || [result.path]);
    musicStore.setMusicFolders(result.folders || [result.path], result.missing || []);

    // Chargement progressif : naviguer vers /songs immédiatement,
    // les métadonnées se chargent en arrière-plan
    isloading.value = false
    await musicStore.loadTracksProgressively(result.musics, async () => {
      // onReady : appelé dès que les titres de base sont prêts (Phase 1 terminée)
      await musicStore.loadPlaylistsFromStorage()
      // Reprendre le dernier morceau là où il s'était arrêté (en pause)
      musicStore.restoreSession()
      router.push('/songs')
    });
  } else {
    console.log("Aucun dossier valide trouvé, l'utilisateur devra en sélectionner un.");
    // Garder la liste visible dans les réglages, avec les dossiers introuvables signalés
    await musicStore.loadMusicFolders();
    if (result?.reason === 'missing') musicStore.missingFolders = [...musicStore.musicFolders];
    isloading.value = false
    router.push('/settings')
  }
})
</script>

<style scoped>
/* Barre du haut : sert de poignée pour déplacer la fenêtre */
.topbar {
  -webkit-app-region: drag;
  height: var(--topbar-h);
}
.topbar--compact { height: 40px; }

.app-title {
  color: white;
  font-weight: 600;
  font-size: 15px;
  letter-spacing: -0.01em;
  user-select: none;
}

.window-controls {
  display: flex;
  align-self: flex-start;
  height: 32px;
  -webkit-app-region: no-drag;
}

.control-btn {
  width: 46px;
  height: 32px;
  border: none;
  background: transparent;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.2s ease;
}
.control-btn:hover { background: rgba(255, 255, 255, 0.15); }
.close-btn:hover { background: #e81123 !important; }

.content-panel {
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(16px);
}

.library-toast {
  position: fixed;
  max-width: min(36rem, calc(100vw - 2rem));
  left: 50%;
  bottom: 1.25rem;
  z-index: 1200;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 1rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(24, 24, 27, 0.85);
  backdrop-filter: blur(18px);
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.45);
  color: #fff;
  font-size: 13px;
  font-weight: 500;
  transform: translateX(-50%);
}
.toast-enter-active, .toast-leave-active { transition: opacity 0.3s ease, transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1); }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translate(-50%, 12px); }
@media (prefers-reduced-motion: reduce) {
  .toast-enter-active, .toast-leave-active { transition: opacity 0.2s ease; }
  .toast-enter-from, .toast-leave-to { transform: translateX(-50%); }
}
</style>
