<template>
    <div class="text-white h-full p-2 flex flex-col">
        <div class="songs-table flex flex-col space-y-4 flex-1 min-h-0 p-3">
          <div class="flex items-center justify-between">
            <div class="flex items-baseline gap-3">
              <h1 class="text-3xl font-semibold tracking-tight">Morceaux</h1>
              <p class="text-sm text-white/50">{{ trackCountLabel }}</p>
            </div>

            <div class="flex items-center space-x-4">
              <!-- Filtre par favoris -->
              <button 
                @click="toggleFavoritesFilter"
                :class="`flex items-center space-x-2 px-4 py-1 rounded-lg transition-colors ${
                  showOnlyFavorites ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-black/10 border border-white/20 hover:bg-white/10'
                }`"
              >
                <svg xmlns="http://www.w3.org/2000/svg" :fill="showOnlyFavorites ? 'currentColor' : 'none'" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z" />
                </svg>
                <span>{{ showOnlyFavorites ? 'Tous' : 'Favoris' }}</span>
              </button>

              <!-- Menu de tri -->
              <div class="relative w-fit">
                <div @click="()=>{showOrderOptions = !showOrderOptions}" class="flex space-x-2 justify-center items-center text-sm bg-black/10 rounded-lg py-1.5 px-4 border border-white/20 text-white backdrop-blur-sm cursor-pointer">
                  <span>Trier par</span>
                  <span class="flex">
                    <svg v-if="!showOrderOptions" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="size-4">
                      <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                    </svg>
    
                    <svg v-if="showOrderOptions" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="size-4">
                      <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 15.75 7.5-7.5 7.5 7.5" />
                    </svg>
                  </span>
                </div>

                <div v-if="showOrderOptions" class="absolute bottom-0 left-0 translate-y-[102%] flex flex-col w-full bg-black/70 rounded-lg border border-white/20 text-white text-[0.8em] backdrop-blur-sm overflow-hidden z-10">
                  <span @click="()=>{activeSens = 'croissant', orderSongBy(), showOrderOptions = false}" class="flex justify-between items-center border-b border-white/20 p-1 px-3 cursor-pointer hover:bg-white/10">
                    <p>Croissant</p>
                    <svg v-if="activeSens == 'croissant'" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" class="size-3">
                      <path d="M12 9.5C13.3807 9.5 14.5 10.6193 14.5 12C14.5 13.3807 13.3807 14.5 12 14.5C10.6193 14.5 9.5 13.3807 9.5 12C9.5 10.6193 10.6193 9.5 12 9.5Z" fill="white"/>
                    </svg>
                  </span>
                  <span @click="()=>{activeSens = 'decroissant', orderSongBy(), showOrderOptions = false}" class="flex justify-between items-center border-b border-white/20 p-1 px-3 cursor-pointer hover:bg-white/10">
                    <p>Décroissant</p>
                    <svg v-if="activeSens == 'decroissant'" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" class="size-3">
                      <path d="M12 9.5C13.3807 9.5 14.5 10.6193 14.5 12C14.5 13.3807 13.3807 14.5 12 14.5C10.6193 14.5 9.5 13.3807 9.5 12C9.5 10.6193 10.6193 9.5 12 9.5Z" fill="white"/>
                    </svg>
                  </span>
                  <span @click="orderSongBy('song')" class="flex justify-between items-center border-b border-white/20 p-1 px-3 cursor-pointer hover:bg-white/10">
                    <p>Titre</p>
                    <svg v-if="activeOrder == 'song'" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" class="size-3">
                      <path d="M12 9.5C13.3807 9.5 14.5 10.6193 14.5 12C14.5 13.3807 13.3807 14.5 12 14.5C10.6193 14.5 9.5 13.3807 9.5 12C9.5 10.6193 10.6193 9.5 12 9.5Z" fill="white"/>
                    </svg>
                  </span>
                  <span @click="orderSongBy('artist')" class="flex justify-between items-center p-1 px-3 cursor-pointer hover:bg-white/10">
                    <p>Artiste</p>
                    <svg v-if="activeOrder == 'artist'" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" class="size-3">
                      <path d="M12 9.5C13.3807 9.5 14.5 10.6193 14.5 12C14.5 13.3807 13.3807 14.5 12 14.5C10.6193 14.5 9.5 13.3807 9.5 12C9.5 10.6193 10.6193 9.5 12 9.5Z" fill="white"/>
                    </svg>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <!-- Virtual Scroller : ne rend que les lignes visibles → scroll fluide même avec 1000+ pistes -->
          <div class="col-header !mb-0 flex items-center px-2 pb-1 text-[11px] font-medium text-white/45 border-b border-white/10">
            <span class="col-title flex gap-3"><span class="w-8 flex-none text-center">#</span><span class="pl-12">Titre</span></span>
            <span class="col-artist">Artiste</span>
            <span class="col-album">Album</span>
            <span class="w-20 flex-none text-right pr-2">Durée</span>
            <span class="w-8 flex-none"></span>
          </div>

          <p v-if="displayedTracks.length === 0" class="!mt-0 py-10 text-center text-sm text-white/50">
            {{ musicStore.searchQuery ? `Aucun morceau ne correspond à « ${musicStore.searchQuery} ».` : showOnlyFavorites ? 'Aucun favori pour l\'instant : cliquez sur le cœur d\'un morceau pour l\'ajouter.' : 'Aucun morceau dans ce dossier.' }}
          </p>

          <RecycleScroller
            class="!mt-1 flex-1 overflow-auto scrollBar px-1"
            :items="displayedTracks"
            :item-size="48"
            key-field="id"
            v-slot="{ item: track, index }"
          >
            <div
              @click="playTrack(index)"
              @dblclick.prevent
              :style="{ '--accent': mainColor }"
              :class="['song-row group flex items-center w-full h-[46px] px-2 rounded-md cursor-pointer', { 'is-odd': index % 2 === 1, 'is-active': isActiveTrack(track) }]"
            >
              <div class="flex w-full items-center text-[13px]">
                <!-- Colonne titre -->
                <div
                  class="col-title flex gap-3 items-center min-w-0 pr-4"
                >
                  <p class="flex flex-shrink-0 w-8 justify-center text-xs text-white/45 tabular-nums">
                    <template v-if="!isActiveTrack(track)">{{ getTrackNumber(track, index) }}</template>
                    <!-- Indicateur de lecture animé -->
                  <span v-else class="playing-badge flex">
                    <svg v-if="isPlaying" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid" class="size-5" style="shape-rendering:auto;display:block;background:transparent">
                      <g>
                        <rect fill="currentColor" height="40" width="14" y="30" x="18"><animate begin="-0.18s" keySplines="0 0.5 0.5 1;0 0.5 0.5 1" values="16;30;30" keyTimes="0;0.5;1" calcMode="spline" dur="0.91s" repeatCount="indefinite" attributeName="y"></animate><animate begin="-0.18s" keySplines="0 0.5 0.5 1;0 0.5 0.5 1" values="68;40;40" keyTimes="0;0.5;1" calcMode="spline" dur="0.91s" repeatCount="indefinite" attributeName="height"></animate></rect>
                        <rect fill="currentColor" height="40" width="14" y="30" x="43"><animate begin="-0.09s" keySplines="0 0.5 0.5 1;0 0.5 0.5 1" values="19.5;30;30" keyTimes="0;0.5;1" calcMode="spline" dur="0.91s" repeatCount="indefinite" attributeName="y"></animate><animate begin="-0.09s" keySplines="0 0.5 0.5 1;0 0.5 0.5 1" values="61;40;40" keyTimes="0;0.5;1" calcMode="spline" dur="0.91s" repeatCount="indefinite" attributeName="height"></animate></rect>
                        <rect fill="currentColor" height="40" width="14" y="30" x="68"><animate keySplines="0 0.5 0.5 1;0 0.5 0.5 1" values="19.5;30;30" keyTimes="0;0.5;1" calcMode="spline" dur="0.91s" repeatCount="indefinite" attributeName="y"></animate><animate keySplines="0 0.5 0.5 1;0 0.5 0.5 1" values="61;40;40" keyTimes="0;0.5;1" calcMode="spline" dur="0.91s" repeatCount="indefinite" attributeName="height"></animate></rect>
                      </g>
                    </svg>
                    <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="size-4">
                      <path fill-rule="evenodd" d="M6.75 5.25a.75.75 0 0 1 .75-.75H9a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H7.5a.75.75 0 0 1-.75-.75V5.25Zm7.5 0A.75.75 0 0 1 15 4.5h1.5a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H15a.75.75 0 0 1-.75-.75V5.25Z" clip-rule="evenodd" />
                    </svg>
                  </span>
                  </p>

                  <div class="relative flex flex-shrink-0 w-9 h-9 bg-black/40 rounded overflow-hidden">
                    <img v-if="track.cover" class="w-full h-full object-cover" :src="track.cover" loading="lazy" alt="">
                  </div>

                  <!-- Bouton favoris -->
                  <button
                    @click.stop="toggleFavorite(track)"
                    :class="['order-last p-1 hover:bg-white/10 rounded flex-shrink-0 transition-opacity', isTrackFavorite(track.id) ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100']"
                    :aria-label="isTrackFavorite(track.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'"
                  >
                    <svg v-if="isTrackFavorite(track.id)" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4 text-red-500">
                      <path d="m11.645 20.91-.007-.003-.022-.012a15.247 15.247 0 0 1-.383-.218 25.18 25.18 0 0 1-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0 1 12 5.052 5.5 5.5 0 0 1 16.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 0 1-4.244 3.17 15.247 15.247 0 0 1-.383.219l-.022.012-.007.004-.003.001a.752.752 0 0 1-.704 0l-.003-.001Z" />
                    </svg>
                    <svg v-else xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4 text-white/60 hover:text-red-400">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z" />
                    </svg>
                  </button>

                  <!-- Titre + barre de progression active -->
                  <div class="flex flex-col min-w-0 flex-1">
                    <p class="song-title truncate">{{ track.title }}</p>
                  </div>
                </div>

                <!-- Colonne artiste -->
                <div class="col-artist min-w-0">
                  <p class="truncate text-white/65">{{ track.artist }}</p>
                </div>

                <!-- Colonne album -->
                <div class="col-album min-w-0">
                  <p class="truncate text-white/65">{{ track.album }}</p>
                </div>

                <!-- Durée -->
                <div class="flex w-20 flex-none justify-end items-center pr-2">
                  <p class="text-xs text-white/50 tabular-nums">{{ isActiveTrack(track) ? formattedTime.currentTime + ' / ' + formattedTime.totalTime : formatDuration(track.duration || 0) }}</p>
                </div>

                <!-- Menu contextuel -->
                <div class="flex w-8 flex-none justify-end items-center">
                  <div class="relative">
                    <button
                      @click.stop="toggleTrackMenu(track.id, $event)"
                      :class="['p-1 hover:bg-white/10 rounded transition-all focus-visible:opacity-100', activeTrackMenu === track.id ? 'opacity-100 bg-white/10' : 'opacity-0 group-hover:opacity-100']"
                      aria-label="Plus d'options"
                    >
                      <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" class="size-4">
                        <path d="M4 8C4 9.10457 3.10457 10 2 10C0.895431 10 0 9.10457 0 8C0 6.89543 0.895431 6 2 6C3.10457 6 4 6.89543 4 8Z" fill="currentColor"/>
                        <path d="M10 8C10 9.10457 9.10457 10 8 10C6.89543 10 6 9.10457 6 8C6 6.89543 6.89543 6 8 6C9.10457 6 10 6.89543 10 8Z" fill="currentColor"/>
                        <path d="M14 10C15.1046 10 16 9.10457 16 8C16 6.89543 15.1046 6 14 6C12.8954 6 12 6.89543 12 8C12 9.10457 12.8954 10 14 10Z" fill="currentColor"/>
                      </svg>
                    </button>

                    <!-- Menu affiché par-dessus la liste (sinon coupé par son défilement) -->
                    <Teleport to="body">
                    <div
                      v-if="activeTrackMenu === track.id"
                      class="fixed bg-black/90 backdrop-blur-sm border border-white/20 rounded-lg py-1 min-w-48 z-[1150] text-sm text-white shadow-2xl"
                      :style="menuStyle"
                      @click.stop
                    >
                      <QueueMenuItems :track="track" @done="activeTrackMenu = null" />
                      <div class="border-t border-white/20 my-1"></div>
                      <button @click="openPlaylistModal(track)" class="w-full text-left px-3 py-1 hover:bg-white/10 transition-colors flex items-center space-x-2">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" d="M12 10.5v6m3-3H9m4.06-7.19-2.12-2.12a1.5 1.5 0 0 0-1.061-.44H4.5A2.25 2.25 0 0 0 2.25 6v12a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9a2.25 2.25 0 0 0-2.25-2.25h-5.379a1.5 1.5 0 0 1-1.06-.44Z" /></svg>
                        <span>Ajouter à une playlist</span>
                      </button>

                      <button @click="toggleFavoriteFromMenu(track)" class="w-full text-left px-3 py-1 hover:bg-white/10 transition-colors flex items-center space-x-2">
                        <svg v-if="!isTrackFavorite(track.id)" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z" /></svg>
                        <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4 text-red-500"><path d="m11.645 20.91-.007-.003-.022-.012a15.247 15.247 0 0 1-.383-.218 25.18 25.18 0 0 1-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0 1 12 5.052 5.5 5.5 0 0 1 16.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 0 1-4.244 3.17 15.247 15.247 0 0 1-.383.219l-.022.012-.007.004-.003.001a.752.752 0 0 1-.704 0l-.003-.001Z" /></svg>
                        <span>{{ isTrackFavorite(track.id) ? 'Retirer des favoris' : 'Ajouter aux favoris' }}</span>
                      </button>

                      <div class="border-t border-white/20 my-1"></div>

                      <div v-if="getTrackPlaylists(track.id).length > 0" class="px-3 py-1">
                        <p class="text-xs text-white/50 mb-1">Dans les playlists :</p>
                        <div class="space-y-1">
                          <div v-for="playlist in getTrackPlaylists(track.id).slice(0, 3)" :key="playlist.id" class="text-xs text-[var(--text-color)] truncate">{{ playlist.name }}</div>
                          <div v-if="getTrackPlaylists(track.id).length > 3" class="text-xs text-white/40">+{{ getTrackPlaylists(track.id).length - 3 }} autre(s)</div>
                        </div>
                      </div>

                      <button @click="showTrackDetails(track)" class="w-full text-left px-3 py-1 hover:bg-white/10 transition-colors flex items-center space-x-2">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" /></svg>
                        <span>Détails</span>
                      </button>
                    </div>
                    </Teleport>
                  </div>
                </div>
              </div>
            </div>
          </RecycleScroller>
        </div>

        <!-- Toast de notification -->
        <div v-if="showToast" class="fixed bottom-20 right-4 bg-zinc-800 border border-white/20 rounded-lg p-3 z-50 animate-slide-up">
          <p class="text-sm text-white">{{ toastMessage }}</p>
        </div>

        <!-- Modal d'ajout à une playlist -->
        <AddToPlaylistModal 
          :track="selectedTrack"
          :isVisible="showPlaylistModal"
          @close="showPlaylistModal = false"
          @added="handlePlaylistAction"
        />

        <!-- Modal de détails de la musique -->
        <div v-if="showDetailsModal" class="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" @click.self="showDetailsModal = false">
          <div class="bg-zinc-800 rounded-lg p-6 max-w-md w-full max-h-[90%] overflow-y-scroll scrollBar">
            <h2 class="text-xl font-semibold mb-4">Détails de la musique</h2>
            
            <div v-if="selectedTrack" class="space-y-4 text-sm">
              <div class="flex items-center space-x-4">
                <div class="w-16 h-16 bg-gray-700 rounded overflow-hidden flex-shrink-0">
                  <img v-if="selectedTrack.cover" :src="selectedTrack.cover" :alt="selectedTrack.title" class="w-full h-full object-cover">
                </div>
                <div class="min-w-0 flex-1">
                  <h3 class="font-semibold truncate">{{ selectedTrack.title }}</h3>
                  <p class="text-white/70 truncate">{{ selectedTrack.artist }}</p>
                  <p class="text-sm text-white/50 truncate">{{ selectedTrack.album }}</p>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p class="text-white/50">Durée</p>
                  <p>{{ formatDuration(selectedTrack.duration || 0) }}</p>
                </div>
                <div>
                  <p class="text-white/50">Année</p>
                  <p>{{ selectedTrack.year || 'Inconnue' }}</p>
                </div>
                <div>
                  <p class="text-white/50">Playlists</p>
                  <p>{{ getTrackPlaylists(selectedTrack.id).length }}</p>
                </div>
                <div>
                  <p class="text-white/50">Favoris</p>
                  <p>{{ isTrackFavorite(selectedTrack.id) ? 'Oui' : 'Non' }}</p>
                </div>
              </div>

              <div v-if="getTrackPlaylists(selectedTrack.id).length > 0">
                <p class="text-white/50 text-sm mb-2">Présente dans :</p>
                <div class="space-y-1 max-h-32 overflow-auto scrollBar">
                  <div 
                    v-for="playlist in getTrackPlaylists(selectedTrack.id)" 
                    :key="playlist.id"
                    :style="{ '--text-color': mainColor }"
                    class="text-sm text-[var(--text-color)]/80 bg-white/5 rounded px-2 py-1"
                  >
                    {{ playlist.name }}
                  </div>
                </div>
              </div>
            </div>
            
            <div class="flex justify-end space-x-3 mt-6 text-sm">
              <button 
                @click="showDetailsModal = false"
                class="px-4 py-2 text-gray-400 hover:text-white transition-colors"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
    </div>
</template>

<script setup>
import { onMounted, ref, computed, onUnmounted, watch } from 'vue';
import { useMusicStore } from '@/assets/script';
import AddToPlaylistModal from '../components/AddToPlaylistModal.vue';
import QueueMenuItems from '@/components/library/QueueMenuItems.vue';
import { RecycleScroller } from 'vue-virtual-scroller';
import 'vue-virtual-scroller/dist/vue-virtual-scroller.css';

const showOrderOptions = ref(false);
const showOnlyFavorites = ref(false);
const activeTrackMenu = ref(null);
const showPlaylistModal = ref(false);
const showDetailsModal = ref(false);
const selectedTrack = ref(null);
const showToast = ref(false);
const toastMessage = ref('');
let mainColor = ref("#0891B2");

const musicStore = useMusicStore();
// Tri choisi par l'utilisateur (null = ordre de la bibliothèque)
const sortApplied = ref(false);

// Computed properties
const isPlaying = computed(() => musicStore.playbackState.isPlaying);
const progressPercentage = computed(() => musicStore.getProgressPercentage);
const formattedTime = computed(() => musicStore.getFormattedState);

const displayedTracks = computed(() => {
  // Toujours lire la liste du store : elle est remplacée pendant le chargement et par la surveillance du dossier
  // Nouvelle liste à chaque changement : la liste virtualisée ne se redessine que si elle reçoit
  // un autre tableau, pas quand un morceau est mis à jour (tags lus, pochette) dans le même.
  let list = [...musicStore.tracks];
  if (sortApplied.value) {
    const key = activeOrder.value === 'artist' ? 'artist' : 'title';
    const dir = activeSens.value === 'croissant' ? 1 : -1;
    // Copie triée : trier en place réordonnerait la bibliothèque elle-même
    list = list.sort((a, b) => dir * (a[key] || '').localeCompare(b[key] || ''));
  }
  if (showOnlyFavorites.value) {
    const favorites = musicStore.getPlaylistById('favorites');
    list = favorites ? [...favorites.tracks] : [];
  }
  const query = musicStore.searchQuery.trim().toLowerCase();
  if (!query) return list;
  return list.filter((track) =>
    [track.title, track.artist, track.album].some((field) => field?.toLowerCase().includes(query))
  );
});

const trackCountLabel = computed(() => {
  const n = displayedTracks.value.length;
  return `${n} morceau${n > 1 ? 'x' : ''}`;
});

// Fonctions
const isActiveTrack = (track) => musicStore.isActiveTrack(track);
const isTrackFavorite = (trackId) => musicStore.isTrackFavorite(trackId);

const getTrackPlaylists = (trackId) => {
  return musicStore.getPlaylistsWithTrack(trackId);
};

const getTrackNumber = (track, index) => {
  return showOnlyFavorites.value ? 
    musicStore.getPlaylistById('favorites')?.tracks.findIndex(t => t.id === track.id) + 1 || index + 1 :
    index + 1;
};

const playTrack = (index) => {
  const tracks = displayedTracks.value;
  if (isActiveTrack(tracks[index])) {
    musicStore.togglePlay();
  } else {
    musicStore.playTrack(tracks, index);
  }
};

// Position du menu, calculée depuis le bouton « ⋯ » : vers le bas, ou vers le haut s'il manque de place
const menuStyle = ref({});
const MENU_HEIGHT = 260;
const toggleTrackMenu = (trackId, event) => {
  if (activeTrackMenu.value === trackId) {
    activeTrackMenu.value = null;
    return;
  }
  const rect = event?.currentTarget?.getBoundingClientRect();
  if (rect) {
    const right = `${Math.max(8, window.innerWidth - rect.right)}px`;
    menuStyle.value = rect.bottom + MENU_HEIGHT > window.innerHeight
      ? { right, bottom: `${Math.max(8, window.innerHeight - rect.top + 4)}px` }
      : { right, top: `${rect.bottom + 4}px` };
  }
  activeTrackMenu.value = trackId;
};

// Le menu suit le bouton : on le ferme si la liste défile ou si la fenêtre change de taille
const closeTrackMenu = () => { activeTrackMenu.value = null; };

const toggleFavorite = (track) => {
  musicStore.toggleFavorite(track.id);
  showToast.value = true;
  toastMessage.value = isTrackFavorite(track.id) ? 
    `"${track.title}" ajouté aux favoris` : 
    `"${track.title}" retiré des favoris`;
  
  setTimeout(() => {
    showToast.value = false;
  }, 3000);
};

const toggleFavoriteFromMenu = (track) => {
  toggleFavorite(track);
  activeTrackMenu.value = null;
};

const toggleFavoritesFilter = () => {
  showOnlyFavorites.value = !showOnlyFavorites.value;
};


const openPlaylistModal = (track) => {
  selectedTrack.value = track;
  showPlaylistModal.value = true;
  activeTrackMenu.value = null;
};

const showTrackDetails = (track) => {
  selectedTrack.value = track;
  showDetailsModal.value = true;
  activeTrackMenu.value = null;
};

const handlePlaylistAction = (data) => {
  showToast.value = true;
  if (data.action === 'added') {
    toastMessage.value = `"${data.track}" ajouté à "${data.playlist}"`;
  } else if (data.action === 'removed') {
    toastMessage.value = `"${data.track}" retiré de "${data.playlist}"`;
  } else if (data.action === 'created') {
    toastMessage.value = `"${data.track}" ajouté à la nouvelle playlist "${data.playlist}"`;
  }
  
  setTimeout(() => {
    showToast.value = false;
  }, 3000);
};

// Tri des musiques
const activeOrder = ref("song");
const activeSens = ref("croissant");

const orderSongBy = (option) => {
  if (option) activeOrder.value = option;
  sortApplied.value = true;
  showOrderOptions.value = false;
};

// Utilitaires
const formatDuration = (seconds) => {
  if (!seconds) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
};

// Fermer les menus en cliquant ailleurs
const handleClickOutside = (event) => {
  if (!event.target.closest('.relative')) {
    showOrderOptions.value = false;
    activeTrackMenu.value = null;
  }
};



onMounted(async () => {
  document.addEventListener('click', handleClickOutside);
  document.addEventListener('scroll', closeTrackMenu, true);
  window.addEventListener('resize', closeTrackMenu);
  mainColor.value = musicStore.mainColor;
});
watch(() => musicStore.mainColor, (color) => {
  mainColor.value = color;
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside);
  document.removeEventListener('scroll', closeTrackMenu, true);
  window.removeEventListener('resize', closeTrackMenu);
});
</script>


<style scoped>
@keyframes slide-up {
  from {
    transform: translateY(100%);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}

.animate-slide-up {
  animation: slide-up 0.3s ease-out;
}

/* Tableau des morceaux, façon Apple Music : colonnes alignées, lignes alternées discrètes */
.col-title { flex: 2 1 0; min-width: 0; }
.col-artist, .col-album { flex: 1 1 0; min-width: 0; padding-right: 1rem; }

.song-row { transition: background-color 0.12s ease; }
.song-row.is-odd { background: rgba(255, 255, 255, 0.035); }
.song-row:hover { background: rgba(255, 255, 255, 0.09); }
.song-row.is-active { background: color-mix(in srgb, var(--accent) 18%, transparent); }
.song-row .song-title { color: rgba(255, 255, 255, 0.92); }
.song-row.is-active .song-title,
.song-row.is-active .playing-badge { color: var(--accent); }

/* La largeur dépend aussi du panneau paroles/file : on se base sur le conteneur */
.songs-table { container-type: inline-size; }
@container (max-width: 620px) {
  .col-album { display: none; }
}

/* RecycleScroller doit avoir une hauteur explicite pour fonctionner */
:deep(.vue-recycle-scroller) {
  height: 100%;
}

:deep(.vue-recycle-scroller__item-wrapper) {
  width: 100%;
}
</style>