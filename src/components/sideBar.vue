<template>
  <nav class="sidebar flex flex-col h-full w-14 lg:w-52 py-2 text-white" :style="{ '--accent': musicStore.mainColor }" aria-label="Navigation">
    <!-- Recherche : filtre la liste des morceaux -->
    <label class="search mx-2 mb-3 hidden lg:flex items-center gap-2 rounded-lg px-2.5 h-8">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="size-4 flex-none text-white/50"><path stroke-linecap="round" stroke-linejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" /></svg>
      <input
        v-model="musicStore.searchQuery"
        @focus="goToSongs"
        @keydown.esc="musicStore.searchQuery = ''"
        type="search"
        placeholder="Rechercher"
        class="w-full bg-transparent text-[13px] outline-none placeholder:text-white/40"
      />
    </label>
    <div class="lg:hidden">
      <button class="nav-item w-10" @click="goToSongs" title="Rechercher" aria-label="Rechercher">
        <span class="nav-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" /></svg></span>
      </button>
    </div>

    <div class="flex-1 min-h-0 overflow-y-auto scrollBar">
      <p class="section-title">Bibliothèque</p>
      <RouterLink v-for="item in libraryItems" :key="item.name" :to="item.to" class="nav-item" :class="{ 'is-active': isActive(item.name) }" :title="item.label">
        <span class="nav-icon" v-html="item.icon"></span>
        <span class="nav-label">{{ item.label }}</span>
      </RouterLink>

      <p class="section-title mt-4">Playlists</p>
      <RouterLink to="/playlists" class="nav-item" :class="{ 'is-active': isActive('playlists') }" title="Toutes les playlists">
        <span class="nav-icon" v-html="icons.grid"></span>
        <span class="nav-label">Toutes les playlists</span>
      </RouterLink>
      <RouterLink
        v-for="playlist in sidebarPlaylists" :key="playlist.id"
        :to="`/playlist/${playlist.id}`"
        class="nav-item"
        :class="{ 'is-active': $route.name === 'playlist-detail' && $route.params.id === playlist.id }"
        :title="playlist.name"
      >
        <span class="nav-icon" v-html="playlist.id === 'favorites' ? icons.heart : playlist.id === 'recently-played' ? icons.clock : icons.list"></span>
        <span class="nav-label">{{ playlist.name }}</span>
      </RouterLink>
    </div>

    <RouterLink to="/settings" class="nav-item mt-2" :class="{ 'is-active': isActive('settings') }" title="Réglages">
      <span class="nav-icon" v-html="icons.gear"></span>
      <span class="nav-label">Réglages</span>
    </RouterLink>
  </nav>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute, useRouter, RouterLink } from 'vue-router';
import { useMusicStore } from '@/assets/script';

const musicStore = useMusicStore();
const route = useRoute();
const router = useRouter();

const icons = {
  note: '<svg viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M19.952 1.651a.75.75 0 0 1 .298.599V16.303a3 3 0 0 1-2.176 2.884l-1.32.377a2.553 2.553 0 1 1-1.403-4.909l2.311-.66a1.5 1.5 0 0 0 1.088-1.442V6.994l-9 2.572v9.737a3 3 0 0 1-2.176 2.884l-1.32.377a2.553 2.553 0 1 1-1.402-4.909l2.31-.66a1.5 1.5 0 0 0 1.088-1.442V5.25a.75.75 0 0 1 .544-.721l10.5-3a.75.75 0 0 1 .658.122Z" clip-rule="evenodd"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8.25 4.5a3.75 3.75 0 1 1 7.5 0v8.25a3.75 3.75 0 1 1-7.5 0V4.5Z"/><path d="M6 10.5a.75.75 0 0 1 .75.75v1.5a5.25 5.25 0 1 0 10.5 0v-1.5a.75.75 0 0 1 1.5 0v1.5a6.751 6.751 0 0 1-6 6.709v2.291h3a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1 0-1.5h3v-2.291a6.751 6.751 0 0 1-6-6.709v-1.5A.75.75 0 0 1 6 10.5Z"/></svg>',
  album: '<svg viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25ZM12 9.75a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5Z" clip-rule="evenodd"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m11.645 20.91-.007-.003-.022-.012a15.247 15.247 0 0 1-.383-.218 25.18 25.18 0 0 1-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0 1 12 5.052 5.5 5.5 0 0 1 16.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 0 1-4.244 3.17 15.247 15.247 0 0 1-.383.219l-.022.012-.007.004-.003.001a.752.752 0 0 1-.704 0l-.003-.001Z"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6.75h16.5M3.75 12h10.5m-10.5 5.25h7.5M18 14.25v6m0 0-2.25-2.25M18 20.25l2.25-2.25"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M11.078 2.25c-.917 0-1.699.663-1.85 1.567L9.05 4.889c-.02.12-.115.26-.297.348a7.493 7.493 0 0 0-.986.57c-.166.115-.334.126-.45.083L6.3 5.508a1.875 1.875 0 0 0-2.282.819l-.922 1.597a1.875 1.875 0 0 0 .432 2.385l.84.692c.095.078.17.229.154.43a7.598 7.598 0 0 0 0 1.139c.015.2-.059.352-.153.43l-.841.692a1.875 1.875 0 0 0-.432 2.385l.922 1.597a1.875 1.875 0 0 0 2.282.818l1.019-.382c.115-.043.283-.031.45.082.312.214.641.405.985.57.182.088.277.228.297.35l.178 1.071c.151.904.933 1.567 1.85 1.567h1.844c.916 0 1.699-.663 1.85-1.567l.178-1.072c.02-.12.114-.26.297-.349.344-.165.673-.356.985-.57.167-.114.335-.125.45-.082l1.02.382a1.875 1.875 0 0 0 2.28-.819l.923-1.597a1.875 1.875 0 0 0-.432-2.385l-.84-.692c-.095-.078-.17-.229-.154-.43a7.614 7.614 0 0 0 0-1.139c-.016-.2.059-.352.153-.43l.84-.692c.708-.582.891-1.59.433-2.385l-.922-1.597a1.875 1.875 0 0 0-2.282-.818l-1.02.382c-.114.043-.282.031-.449-.083a7.49 7.49 0 0 0-.985-.57c-.183-.087-.277-.227-.297-.348l-.179-1.072a1.875 1.875 0 0 0-1.85-1.567h-1.843ZM12 15.75a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5Z" clip-rule="evenodd"/></svg>',
};

const libraryItems = [
  { name: 'songs', to: '/songs', label: 'Morceaux', icon: icons.note },
  { name: 'artists', to: '/artists', label: 'Artistes', icon: icons.mic },
  { name: 'albums', to: '/albums', label: 'Albums', icon: icons.album },
];

// Favoris et écoutes récentes d'abord, puis les playlists de l'utilisateur
const sidebarPlaylists = computed(() => [
  ...musicStore.getDefaultPlaylists,
  ...musicStore.getUserPlaylists,
]);

const isActive = (name) => route.name === name;

const goToSongs = () => {
  if (route.name !== 'songs') router.push('/songs');
};
</script>

<style scoped>
.search {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.search:focus-within { border-color: color-mix(in srgb, var(--accent) 70%, white); }

.section-title {
  display: none;
  padding: 0 1rem;
  margin-bottom: 0.25rem;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: rgba(255, 255, 255, 0.45);
}
@media (min-width: 1024px) { .section-title { display: block; } }

.nav-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 1px 0.5rem;
  padding: 0.35rem 0.6rem;
  border-radius: 8px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.85);
  transition: background-color 0.15s ease;
  justify-content: center;
}
@media (min-width: 1024px) { .nav-item { justify-content: flex-start; } }
.nav-item:hover { background: rgba(255, 255, 255, 0.08); }
.nav-item:focus-visible { outline: 2px solid rgba(255, 255, 255, 0.6); outline-offset: -2px; }
.nav-item.is-active { background: rgba(255, 255, 255, 0.14); color: #fff; }
.nav-item.is-active .nav-icon { color: var(--accent); }

.nav-icon { display: flex; flex: none; width: 18px; height: 18px; color: color-mix(in srgb, var(--accent) 80%, white); }
.nav-icon :deep(svg) { width: 100%; height: 100%; }
.nav-label { display: none; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (min-width: 1024px) { .nav-label { display: block; } }
</style>
