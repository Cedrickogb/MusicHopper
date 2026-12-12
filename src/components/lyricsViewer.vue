<template>
  <div
    :class="['lyrics-container w-full h-full flex justify-center items-center', props.mini ? 'is-mini' : 'is-full']"
    :style="{ '--main-color': mainColor, '--lyrics-scale': textScale }"
  >
    <div v-if="loading" class="loading">
      <p class="text-white/60 animate-pulse">Recherche des paroles…</p>
    </div>

    <div v-else-if="lyricsData" class="flex flex-col h-full w-full relative">
      <!-- Paroles façon Apple Music : grandes lignes en gras, alignées à gauche, la ligne chantée ressort -->
      <div
        ref="lyricsContainer"
        :class="['lyrics-scroll flex-1 min-h-0 overflow-y-auto scrollBar', { 'is-browsing': userBrowsing, 'is-synced': lyricsData.isSynced }]"
        @wheel.passive="onUserScroll"
        @touchmove.passive="onUserScroll"
      >
        <div class="lyrics-spacer-top"></div>

        <template v-if="lyricsData.isSynced">
          <p
            v-for="(line, index) in processedLyrics"
            :key="index"
            :ref="(el) => setLineRef(el, index)"
            :class="['lyrics-line', lineState(index), { 'is-instrumental': line.isInstrumental }]"
            :style="{ '--distance': Math.min(Math.abs(index - currentLineIndex), 4) }"
            @click="seekToLine(line.time)"
          >
            <template v-if="line.isInstrumental">
              <span class="dot"></span><span class="dot"></span><span class="dot"></span>
            </template>
            <template v-else>{{ line.text }}</template>
          </p>
        </template>

        <template v-else>
          <p v-for="(line, index) in lyricsData.parsedLyrics" :key="index" class="lyrics-line is-static">
            {{ line.text }}
          </p>
        </template>

        <div class="lyrics-spacer-bottom"></div>
      </div>

      <small class="lyrics-source mt-2 text-xs text-white/40 font-mono text-center">
        Source: {{ lyricsData.source }} {{ lyricsData.isSynced ? 'Synced' : 'Text' }}
      </small>
    </div>

    <div v-else class="flex flex-col text-sm text-white justify-center items-center text-center gap-4 opacity-80">
      <p>Aucune parole trouvée pour cette chanson</p>
      <p v-if="!musicStore.lyricsSettings.onlineSearch" class="max-w-xs text-xs text-white/50">
        La recherche en ligne est désactivée dans les réglages : seules les paroles déjà enregistrées s'affichent.
      </p>
      <button v-if="musicStore.lyricsSettings.onlineSearch" @click="retrySearch" class="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-full transition-all text-xs uppercase tracking-wider border border-white/20">
        Réessayer
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, computed, onUnmounted } from 'vue';
import { useMusicStore } from '../assets/script';

const props = defineProps({
  currentTrack: Object,
  mini: Boolean
});

const musicStore = useMusicStore();
const lyricsData = ref(null);
const loading = ref(false);
const currentLineIndex = ref(-1);
const processedLyrics = ref([]); // Nouvelle ref pour stocker les paroles avec les points

const lineRefs = ref({});
const lyricsContainer = ref(null);
let mainColor = ref("#0891B2"); // Déplacé pour être accessible

const setLineRef = (el, index) => {
  if (el) lineRefs.value[index] = el;
};

// --- FONCTION MAGIQUE : AJOUT DES POINTS ---
const processLyricsWithGaps = (originalLyrics) => {
  if (!originalLyrics || originalLyrics.length === 0) return [];
  
  const newLyrics = [];
  const GAP_THRESHOLD = 10; // Seuil en secondes pour afficher les points (ex: 10s)

  // 1. Vérifier s'il y a une longue intro
  if (originalLyrics[0].time > GAP_THRESHOLD) {
    newLyrics.push({
      time: 0, // Début de la chanson
      text: '• • •',
      isInstrumental: true
    });
  }

  // 2. Vérifier les intervalles entre les lignes
  for (let i = 0; i < originalLyrics.length; i++) {
    const currentLine = originalLyrics[i];
    newLyrics.push(currentLine); // On ajoute la ligne normale

    // S'il y a une ligne suivante
    if (i < originalLyrics.length - 1) {
      const nextLine = originalLyrics[i + 1];
      const gap = nextLine.time - currentLine.time;

      // Si l'écart est grand, on ajoute une ligne instrumentale au milieu
      if (gap > GAP_THRESHOLD) {
        // On peut ajuster le 'time' pour que les points s'allument un peu après la fin de la phrase
        // Ici, on les met à 1/3 du chemin
        newLyrics.push({
          time: currentLine.time + (gap * 0.3), 
          text: '• • •',
          isInstrumental: true
        });
      }
    }
  }
  
  return newLyrics;
};

// Taille du texte choisie dans les réglages
const TEXT_SCALES = { s: 0.82, m: 1, l: 1.22 };
const textScale = computed(() => TEXT_SCALES[musicStore.lyricsSettings.textSize] ?? 1);

// « Réessayer » : oublier l'absence de résultat mémorisée, puis relancer la recherche
const retrySearch = () => {
  musicStore.forgetMissingLyrics(props.currentTrack?.artist, props.currentTrack?.title);
  searchLyrics();
};

const searchLyrics = async () => {
  if (!props.currentTrack?.artist || !props.currentTrack?.title) return;
  
  loading.value = true;
  lyricsData.value = null;
  processedLyrics.value = []; // Reset
  currentLineIndex.value = -1;
  
  try {
    const result = await musicStore.fetchLyricsWithCache(
      props.currentTrack.artist,
      props.currentTrack.title,
      props.currentTrack.album,
      props.currentTrack.duration
    );
    
    lyricsData.value = result;

    // Si synchronisé, on traite les trous
    if (result && result.isSynced) {
      processedLyrics.value = processLyricsWithGaps(result.parsedLyrics);
    } else if (result) {
      processedLyrics.value = result.parsedLyrics;
    }

  } catch (error) {
    console.error('Erreur:', error);
  } finally {
    loading.value = false;
  }
};

// --- COEUR DE LA SYNCHRONISATION (Modifié pour utiliser processedLyrics) ---
watch(
  () => musicStore.playbackState.currentTime,
  (newTime) => {
    if (!lyricsData.value?.isSynced || processedLyrics.value.length === 0) return;

    // On utilise processedLyrics ici au lieu de lyricsData.parsedLyrics
    const lines = processedLyrics.value;
    
    let activeIndex = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].time <= newTime) {
        activeIndex = i;
      } else {
        break;
      }
    }

    if (activeIndex !== currentLineIndex.value) {
      currentLineIndex.value = activeIndex;
      scrollToActiveLine(activeIndex);
    }
  }
);

// Quand l'utilisateur fait défiler lui-même, on arrête de suivre la ligne chantée quelques secondes
// et on retire le flou (comme sur Apple Music)
const userBrowsing = ref(false);
let browseTimer = null;
const onUserScroll = () => {
  userBrowsing.value = true;
  clearTimeout(browseTimer);
  browseTimer = setTimeout(() => {
    userBrowsing.value = false;
    scrollToActiveLine(currentLineIndex.value);
  }, 3000);
};

const lineState = (index) => {
  if (index === currentLineIndex.value) return 'is-active';
  return index < currentLineIndex.value ? 'is-past' : 'is-upcoming';
};

// Place la ligne chantée au tiers supérieur de la zone, avec un défilement doux
const scrollToActiveLine = (index) => {
  if (userBrowsing.value) return;
  const element = lineRefs.value[index];
  const container = lyricsContainer.value;
  if (!element || !container) return;
  const target = element.offsetTop - container.clientHeight * 0.3;
  const reduceMotion = musicStore.appearance.reduceMotion
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  container.scrollTo({ top: Math.max(0, target), behavior: reduceMotion ? 'auto' : 'smooth' });
};

const seekToLine = (time) => {
  if (typeof time !== 'number') return;
  musicStore.requestSeek(time);
  userBrowsing.value = false;
};

watch(() => props.currentTrack, searchLyrics, { immediate: true });
onUnmounted(() => clearTimeout(browseTimer));
watch(() => musicStore.mainColor, (color) => {
  mainColor.value = color; // Correction: .value nécessaire avec ref
});
</script>

<style scoped>
.lyrics-container.is-full { padding: 1rem; }

/* Zone de défilement : les bords s'estompent en haut et en bas */
.lyrics-scroll {
  position: relative;
  padding: 0 1.25rem;
  scrollbar-width: none;
  -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 12%, #000 80%, transparent 100%);
  mask-image: linear-gradient(to bottom, transparent 0, #000 12%, #000 80%, transparent 100%);
}
.lyrics-scroll::-webkit-scrollbar { display: none; }
.lyrics-spacer-top { height: 30%; }
.lyrics-spacer-bottom { height: 60%; }

.lyrics-line {
  --line-size: calc(30px * var(--lyrics-scale, 1));
  margin: 0;
  padding: 0.45em 0.5rem;
  border-radius: 10px;
  font-size: var(--line-size);
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.01em;
  text-align: left;
  color: #fff;
  transform-origin: left center;
  transition: opacity 0.5s ease, filter 0.5s ease, transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1), background-color 0.2s ease;
  cursor: pointer;
  user-select: none;
}
.is-mini .lyrics-line { --line-size: calc(19px * var(--lyrics-scale, 1)); padding: 0.4em 0.35rem; }

/* Lignes non chantées : estompées et légèrement floues selon leur distance */
.is-synced .lyrics-line { opacity: 0.32; filter: blur(calc(var(--distance) * 0.45px)); transform: scale(0.97); }
.is-synced .lyrics-line.is-past { opacity: 0.22; }
.is-synced .lyrics-line.is-active { opacity: 1; filter: none; transform: scale(1); }
.lyrics-line:not(.is-active):hover { opacity: 0.65; filter: none; background-color: rgba(255, 255, 255, 0.07); }
.is-browsing .lyrics-line { filter: none; }
.lyrics-line.is-static { opacity: 0.9; cursor: default; filter: none; transform: none; }

/* Passage instrumental : trois points qui grossissent tour à tour */
.lyrics-line.is-instrumental { display: flex; gap: 0.35em; align-items: center; height: calc(var(--line-size) * 1.6); }
.dot {
  width: 0.38em;
  height: 0.38em;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.6;
}
.is-active .dot { animation: dot-breathe 1.8s ease-in-out infinite; }
.is-active .dot:nth-child(2) { animation-delay: 0.3s; }
.is-active .dot:nth-child(3) { animation-delay: 0.6s; }
@keyframes dot-breathe {
  0%, 100% { transform: scale(0.8); opacity: 0.45; }
  50% { transform: scale(1.25); opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .lyrics-line { transition: none; }
  .is-active .dot { animation: none; }
}
</style>
