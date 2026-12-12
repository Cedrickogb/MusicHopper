<template>
  <div class="album-grid" :style="{ '--accent': musicStore.mainColor }">
    <div v-for="album in albums" :key="album.key" class="album-card group">
      <div class="relative">
      <button class="cover-btn" @click="$emit('open', album)" :aria-label="`Ouvrir l'album ${album.name}`">
        <img v-if="album.cover" :src="album.cover" loading="lazy" alt="" class="h-full w-full object-cover">
        <span v-else class="flex h-full w-full items-center justify-center text-white/30">
          <svg viewBox="0 0 24 24" fill="currentColor" class="size-10"><path fill-rule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25ZM12 9.75a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5Z" clip-rule="evenodd"/></svg>
        </span>
      </button>
      <button class="play-btn" @click.stop="play(album)" :aria-label="`Lire l'album ${album.name}`">
        <svg viewBox="0 0 24 24" fill="currentColor" class="size-4"><path fill-rule="evenodd" d="M4.5 5.653c0-1.427 1.529-2.33 2.779-1.643l11.54 6.347c1.295.712 1.295 2.573 0 3.286L7.28 19.99c-1.25.687-2.779-.217-2.779-1.643V5.653Z" clip-rule="evenodd" /></svg>
      </button>
      </div>
      <p class="mt-2 truncate text-[13px] font-medium" :title="album.name">{{ album.name }}</p>
      <p class="truncate text-xs text-white/55">{{ subtitle(album) }}</p>
    </div>
  </div>
</template>

<script setup>
import { useMusicStore } from '@/assets/script';

const props = defineProps({
  albums: { type: Array, required: true },
  // 'artist' : sous-titre = artiste ; 'year' : sous-titre = année (vue d'un artiste)
  subtitleMode: { type: String, default: 'artist' },
});
defineEmits(['open']);

const musicStore = useMusicStore();

const subtitle = (album) =>
  props.subtitleMode === 'year' ? (album.year ? String(album.year) : `${album.songs.length} morceaux`) : album.artist;

const play = (album) => musicStore.playTrack(album.songs, 0);
</script>

<style scoped>
.album-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 1.25rem 1rem;
}
.album-card { position: relative; min-width: 0; }
.cover-btn {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.08);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.35);
  transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.25s ease;
}
.album-card:hover .cover-btn { transform: translateY(-3px); box-shadow: 0 14px 28px rgba(0, 0, 0, 0.45); }
.cover-btn:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }

.play-btn {
  position: absolute;
  right: 8px;
  bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--accent);
  color: #fff;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
  opacity: 0;
  transform: translateY(4px) scale(0.9);
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.album-card:hover .play-btn, .play-btn:focus-visible { opacity: 1; transform: translateY(-3px) scale(1); }
.play-btn:hover { filter: brightness(1.1); }

@media (prefers-reduced-motion: reduce) {
  .cover-btn, .play-btn { transition: none; }
}
</style>
