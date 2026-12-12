<template>
  <div class="text-white h-full flex flex-col min-h-0">
    <div v-if="!activeAlbum" class="flex flex-col flex-1 min-h-0 p-5 pb-0 gap-4">
      <div class="flex items-center justify-between gap-4">
        <div class="flex items-baseline gap-3">
          <h1 class="text-3xl font-semibold tracking-tight">Albums</h1>
          <p class="text-sm text-white/50">{{ plural(albums.length, 'album') }}</p>
        </div>
        <SortSelect v-model="sortBy" :options="sortOptions" />
      </div>

      <div class="flex-1 min-h-0 overflow-y-auto scrollBar pr-2 pb-5">
        <p v-if="!albums.length" class="py-10 text-center text-sm text-white/50">Aucun album : choisissez un dossier de musique dans les réglages.</p>
        <AlbumGrid :albums="sortedAlbums" @open="openAlbum" />
      </div>
    </div>

    <div v-else ref="detailScroll" class="flex-1 min-h-0 overflow-y-auto scrollBar p-5">
      <AlbumDetail :album="activeAlbum" back-label="Albums" @back="activeAlbum = null" />
    </div>
  </div>
</template>

<script setup>
import { computed, ref, nextTick } from 'vue';
import { useMusicStore } from '@/assets/script';
import { groupByAlbum, plural } from '@/utils/library';
import AlbumGrid from '@/components/library/AlbumGrid.vue';
import AlbumDetail from '@/components/library/AlbumDetail.vue';
import SortSelect from '@/components/library/SortSelect.vue';

const musicStore = useMusicStore();

// Recalculé quand la bibliothèque se charge ou change
const albums = computed(() => groupByAlbum(musicStore.tracks));

const sortOptions = [
  { value: 'name', label: 'Titre' },
  { value: 'artist', label: 'Artiste' },
  { value: 'year', label: 'Année (récent d\'abord)' },
];
const sortBy = ref('name');

const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
const sortedAlbums = computed(() => {
  const list = [...albums.value];
  if (sortBy.value === 'artist') list.sort((a, b) => collator.compare(a.artist || '', b.artist || '') || collator.compare(a.name, b.name));
  else if (sortBy.value === 'year') list.sort((a, b) => (b.year || 0) - (a.year || 0));
  else list.sort((a, b) => collator.compare(a.name, b.name));
  return list;
});

const activeAlbum = ref(null);
const detailScroll = ref(null);
const openAlbum = async (album) => {
  activeAlbum.value = album;
  await nextTick();
  detailScroll.value?.scrollTo({ top: 0 });
};
</script>
