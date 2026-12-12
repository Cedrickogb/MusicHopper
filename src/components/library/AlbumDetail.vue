<template>
  <div class="album-detail flex flex-col gap-5" :style="{ '--accent': musicStore.mainColor }">
    <button class="back-btn" @click="$emit('back')" aria-label="Retour">
      <svg fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="size-4"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" /></svg>
      <span>{{ backLabel }}</span>
    </button>

    <header class="flex flex-wrap items-end gap-5">
      <div class="h-40 w-40 lg:h-52 lg:w-52 flex-none overflow-hidden rounded-xl bg-white/10 shadow-2xl shadow-black/50">
        <img v-if="album.cover" :src="album.cover" alt="" class="h-full w-full object-cover">
      </div>
      <div class="flex min-w-0 flex-col gap-1">
        <p class="text-[11px] font-semibold uppercase tracking-wider text-white/50">Album</p>
        <h2 class="truncate text-2xl lg:text-3xl font-bold tracking-tight">{{ album.name }}</h2>
        <p class="truncate text-base font-medium text-[var(--accent)]">{{ album.artist }}</p>
        <p class="text-xs text-white/50">{{ meta }}</p>
        <div class="mt-3 flex gap-2">
          <button class="action-btn action-btn--primary" @click="playAll(false)">
            <svg viewBox="0 0 24 24" fill="currentColor" class="size-4"><path fill-rule="evenodd" d="M4.5 5.653c0-1.427 1.529-2.33 2.779-1.643l11.54 6.347c1.295.712 1.295 2.573 0 3.286L7.28 19.99c-1.25.687-2.779-.217-2.779-1.643V5.653Z" clip-rule="evenodd" /></svg>
            Lire
          </button>
          <button class="action-btn" @click="playAll(true)">
            <svg viewBox="0 0 24 24" fill="none" class="size-4"><path d="M18 4L21 7M21 7L18 10M21 7H17C16.0707 7 15.606 7 15.2196 7.07686C13.6329 7.39249 12.3925 8.63288 12.0769 10.2196C12 10.606 12 11.0707 12 12C12 12.9293 12 13.394 11.9231 13.7804C11.6075 15.3671 10.3671 16.6075 8.78036 16.9231C8.39397 17 7.92931 17 7 17H3M18 20L21 17M21 17L18 14M21 17H17C16.0707 17 15.606 17 15.2196 16.9231C15.1457 16.9084 15.0724 16.8917 15 16.873M3 7H7C7.92931 7 8.39397 7 8.78036 7.07686C8.85435 7.09158 8.92758 7.1083 9 7.12698" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            Aléatoire
          </button>
        </div>
      </div>
    </header>

    <div class="flex flex-col">
      <div class="flex items-center border-b border-white/10 px-2 pb-1 text-[11px] font-medium text-white/45">
        <span class="w-8 text-center">#</span>
        <span class="flex-1 pl-2">Titre</span>
        <span class="w-24 text-right pr-2">Durée</span>
        <span class="w-8"></span>
      </div>
      <div
        v-for="(track, index) in album.songs" :key="track.id || track.src"
        role="button" tabindex="0"
        @click="playAt(index)"
        @keydown.enter.self="playAt(index)"
        @keydown.space.self.prevent="playAt(index)"
        :class="['track-row group', { 'is-odd': index % 2 === 1, 'is-active': musicStore.isActiveTrack(track) }]"
      >
        <span class="w-8 flex-none text-center text-xs tabular-nums text-white/45">
          <template v-if="!musicStore.isActiveTrack(track)">{{ trackNumber(track, index) }}</template>
          <svg v-else-if="musicStore.playbackState.isPlaying" viewBox="0 0 24 24" fill="currentColor" class="playing size-4 mx-auto"><rect x="4" y="6" width="3" height="12" rx="1"/><rect x="10.5" y="3" width="3" height="18" rx="1"/><rect x="17" y="8" width="3" height="10" rx="1"/></svg>
          <svg v-else viewBox="0 0 24 24" fill="currentColor" class="playing size-4 mx-auto"><path fill-rule="evenodd" d="M6.75 5.25a.75.75 0 0 1 .75-.75H9a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H7.5a.75.75 0 0 1-.75-.75V5.25Zm7.5 0A.75.75 0 0 1 15 4.5h1.5a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H15a.75.75 0 0 1-.75-.75V5.25Z" clip-rule="evenodd" /></svg>
        </span>
        <span class="flex min-w-0 flex-1 flex-col pl-2 text-left">
          <span class="track-title truncate text-[13px]">{{ track.title }}</span>
          <span v-if="track.artist !== album.artist" class="truncate text-[11px] text-white/50">{{ track.artist }}</span>
        </span>
        <span class="w-24 flex-none pr-2 text-right text-xs tabular-nums text-white/50">
          {{ musicStore.isActiveTrack(track) ? `${musicStore.getFormattedState.currentTime} / ${musicStore.getFormattedState.totalTime}` : formatDuration(track.duration) }}
        </span>
        <!-- Menu du morceau : file d'attente -->
        <span class="relative flex w-8 flex-none justify-end" @click.stop>
          <button
            type="button"
            class="menu-btn"
            :class="{ 'is-open': openMenu === (track.id || track.src) }"
            @click="toggleMenu(track, $event)"
            aria-label="Plus d'options"
            :aria-expanded="openMenu === (track.id || track.src)"
          >
            <svg viewBox="0 0 16 16" fill="currentColor" class="size-4" aria-hidden="true"><circle cx="2" cy="8" r="1.6"/><circle cx="8" cy="8" r="1.6"/><circle cx="14" cy="8" r="1.6"/></svg>
          </button>
          <Teleport to="body">
            <span v-if="openMenu === (track.id || track.src)" class="track-menu" role="menu" :style="menuStyle" @click.stop>
              <QueueMenuItems :track="track" @done="openMenu = null" />
            </span>
          </Teleport>
        </span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue';
import QueueMenuItems from './QueueMenuItems.vue';
import { useMusicStore } from '@/assets/script';
import { formatDuration, formatLongDuration, totalDuration, plural } from '@/utils/library';

const props = defineProps({
  album: { type: Object, required: true },
  backLabel: { type: String, default: 'Albums' },
});
defineEmits(['back']);

const musicStore = useMusicStore();

// Menu « ⋯ » ouvert (un seul à la fois), fermé par un clic ailleurs ou Échap
const openMenu = ref(null);
const menuStyle = ref({});
const MENU_HEIGHT = 90;
const toggleMenu = (track, event) => {
  const key = track.id || track.src;
  if (openMenu.value === key) {
    openMenu.value = null;
    return;
  }
  // Affiché par-dessus la page : vers le bas, ou vers le haut s'il manque de place
  const rect = event?.currentTarget?.getBoundingClientRect();
  if (rect) {
    const right = `${Math.max(8, window.innerWidth - rect.right)}px`;
    menuStyle.value = rect.bottom + MENU_HEIGHT > window.innerHeight
      ? { right, bottom: `${window.innerHeight - rect.top + 4}px` }
      : { right, top: `${rect.bottom + 4}px` };
  }
  openMenu.value = key;
};
const closeMenu = () => { openMenu.value = null; };
const closeOnEscape = (event) => { if (event.key === 'Escape') closeMenu(); };
onMounted(() => {
  document.addEventListener('click', closeMenu);
  document.addEventListener('keydown', closeOnEscape);
  document.addEventListener('scroll', closeMenu, true);
  window.addEventListener('resize', closeMenu);
});
onUnmounted(() => {
  document.removeEventListener('click', closeMenu);
  document.removeEventListener('keydown', closeOnEscape);
  document.removeEventListener('scroll', closeMenu, true);
  window.removeEventListener('resize', closeMenu);
});

const meta = computed(() => {
  const parts = [];
  if (props.album.year) parts.push(props.album.year);
  parts.push(plural(props.album.songs.length, 'morceau', 'morceaux'));
  const total = totalDuration(props.album.songs);
  if (total) parts.push(formatLongDuration(total));
  return parts.join(' · ');
});

const trackNumber = (track, index) => (typeof track.track === 'object' && track.track?.no) || index + 1;

const playAt = (index) => {
  const track = props.album.songs[index];
  if (musicStore.isActiveTrack(track)) musicStore.togglePlay();
  else musicStore.playTrack(props.album.songs, index);
};

// « Aléatoire » active le mode aléatoire et démarre sur un morceau au hasard
const playAll = (shuffle) => {
  const songs = props.album.songs;
  if (!songs.length) return;
  if (musicStore.playbackOptions.shuffle !== shuffle) musicStore.toggleShuffle();
  musicStore.playTrack(songs, shuffle ? Math.floor(Math.random() * songs.length) : 0);
};
</script>

<style scoped>
.back-btn {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0.6rem 0.25rem 0.4rem;
  border-radius: 8px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.75);
  transition: background-color 0.15s ease, color 0.15s ease;
}
.back-btn:hover { background: rgba(255, 255, 255, 0.1); color: #fff; }

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.4rem 1.1rem;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  transition: filter 0.15s ease, background-color 0.15s ease;
}
.action-btn:hover { background: rgba(255, 255, 255, 0.16); }
.action-btn--primary { background: var(--accent); }
.action-btn--primary:hover { background: var(--accent); filter: brightness(1.1); }

.track-row {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 42px;
  padding: 0.25rem 0.5rem;
  border-radius: 6px;
  transition: background-color 0.12s ease;
}
.track-row.is-odd { background: rgba(255, 255, 255, 0.035); }
.track-row:hover { background: rgba(255, 255, 255, 0.09); }
.track-row.is-active { background: color-mix(in srgb, var(--accent) 18%, transparent); }
.track-row.is-active .track-title, .track-row .playing { color: var(--accent); }

.menu-btn {
  display: grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 6px;
  color: rgba(255, 255, 255, 0.7);
  opacity: 0;
  transition: opacity 0.15s ease, background-color 0.15s ease;
}
.track-row:hover .menu-btn,
.track-row:focus-within .menu-btn,
.menu-btn.is-open { opacity: 1; }
.menu-btn:hover,
.menu-btn.is-open { background: rgba(255, 255, 255, 0.12); color: #fff; }
.menu-btn:focus-visible { opacity: 1; outline: 2px solid #fff; outline-offset: 1px; }

.track-menu {
  position: fixed;
  z-index: 1150;
  color: #fff;
  display: flex;
  min-width: 12rem;
  flex-direction: column;
  padding: 0.25rem 0;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 10px;
  background: rgba(15, 15, 18, 0.95);
  backdrop-filter: blur(16px);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
  font-size: 13px;
}
.track-row:focus-visible { outline: 2px solid #fff; outline-offset: -2px; }
</style>

