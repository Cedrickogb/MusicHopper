<template>
  <div class="text-white h-full flex min-h-0" :style="{ '--accent': musicStore.mainColor }">
    <!-- Liste des artistes -->
    <aside class="artist-list flex w-56 lg:w-64 flex-none flex-col min-h-0 border-r border-white/10">
      <div class="flex items-center justify-between gap-2 p-5 pb-3">
        <h1 class="text-3xl font-semibold tracking-tight">Artistes</h1>
      </div>
      <div class="px-3 pb-2">
        <SortSelect v-model="sortBy" :options="sortOptions" class="w-full" />
      </div>
      <div class="flex-1 min-h-0 overflow-y-auto scrollBar px-2 pb-3">
        <button
          v-for="artist in sortedArtists" :key="artist.name"
          @click="selectArtist(artist)"
          :class="['artist-row', { 'is-selected': selected?.name === artist.name }]"
        >
          <span class="h-9 w-9 flex-none overflow-hidden rounded-full bg-white/10">
            <img v-if="artist.cover" :src="artist.cover" loading="lazy" alt="" class="h-full w-full object-cover">
          </span>
          <span class="flex min-w-0 flex-col text-left">
            <span class="truncate text-[13px] font-medium">{{ artist.name }}</span>
            <span class="truncate text-[11px] text-white/50">{{ plural(artist.trackCount, 'morceau', 'morceaux') }}</span>
          </span>
        </button>
      </div>
    </aside>

    <!-- Détail de l'artiste ou d'un de ses albums -->
    <section ref="detailScroll" class="flex-1 min-w-0 overflow-y-auto scrollBar p-5">
      <p v-if="!selected" class="py-10 text-center text-sm text-white/50">Choisissez un artiste.</p>

      <AlbumDetail v-else-if="activeAlbum" :album="activeAlbum" :back-label="selected.name" @back="activeAlbum = null" />

      <div v-else class="flex flex-col gap-5">
        <header class="flex items-end gap-4">
          <div class="h-24 w-24 flex-none overflow-hidden rounded-full bg-white/10 shadow-xl shadow-black/40">
            <img v-if="selected.cover" :src="selected.cover" alt="" class="h-full w-full object-cover">
          </div>
          <div class="flex min-w-0 flex-col gap-1">
            <h2 class="truncate text-3xl font-bold tracking-tight">{{ selected.name }}</h2>
            <p class="text-xs text-white/50">{{ plural(selected.albums.length, 'album') }} · {{ plural(selected.trackCount, 'morceau', 'morceaux') }}</p>
            <div class="mt-2 flex gap-2">
              <button class="action-btn action-btn--primary" @click="playArtist(false)">
                <svg viewBox="0 0 24 24" fill="currentColor" class="size-4"><path fill-rule="evenodd" d="M4.5 5.653c0-1.427 1.529-2.33 2.779-1.643l11.54 6.347c1.295.712 1.295 2.573 0 3.286L7.28 19.99c-1.25.687-2.779-.217-2.779-1.643V5.653Z" clip-rule="evenodd" /></svg>
                Lire
              </button>
              <button class="action-btn" @click="playArtist(true)">Aléatoire</button>
            </div>
          </div>
        </header>
        <AlbumGrid :albums="selected.albums" subtitle-mode="year" @open="openAlbum" />
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, ref, nextTick, watch } from 'vue';
import { useMusicStore } from '@/assets/script';
import { groupByAlbum, groupByArtist, plural } from '@/utils/library';
import AlbumGrid from '@/components/library/AlbumGrid.vue';
import AlbumDetail from '@/components/library/AlbumDetail.vue';
import SortSelect from '@/components/library/SortSelect.vue';

const musicStore = useMusicStore();
const artists = computed(() => groupByArtist(groupByAlbum(musicStore.tracks)));

const sortOptions = [
  { value: 'name', label: 'Nom' },
  { value: 'count', label: 'Nombre de morceaux' },
];
const sortBy = ref('name');
const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
const sortedArtists = computed(() => {
  const list = [...artists.value];
  if (sortBy.value === 'count') list.sort((a, b) => b.trackCount - a.trackCount);
  else list.sort((a, b) => collator.compare(a.name, b.name));
  return list;
});

const selectedName = ref(null);
const selected = computed(() => artists.value.find((a) => a.name === selectedName.value) || sortedArtists.value[0] || null);
const activeAlbum = ref(null);
const detailScroll = ref(null);

const scrollTop = async () => {
  await nextTick();
  detailScroll.value?.scrollTo({ top: 0 });
};
const selectArtist = (artist) => {
  selectedName.value = artist.name;
  activeAlbum.value = null;
  scrollTop();
};
const openAlbum = (album) => {
  activeAlbum.value = album;
  scrollTop();
};
watch(selected, (a) => { if (a && !selectedName.value) selectedName.value = a.name; });

const playArtist = (shuffle) => {
  const songs = selected.value?.albums.flatMap((a) => a.songs) || [];
  if (!songs.length) return;
  if (musicStore.playbackOptions.shuffle !== shuffle) musicStore.toggleShuffle();
  musicStore.playTrack(songs, shuffle ? Math.floor(Math.random() * songs.length) : 0);
};
</script>

<style scoped>
.artist-row {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  width: 100%;
  padding: 0.4rem 0.5rem;
  border-radius: 8px;
  transition: background-color 0.15s ease;
}
.artist-row:hover { background: rgba(255, 255, 255, 0.07); }
.artist-row.is-selected { background: rgba(255, 255, 255, 0.14); }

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
</style>
