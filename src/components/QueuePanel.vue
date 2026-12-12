<template>
    <div :class="`flex flex-col gap-1 ${props.mini ? `p-1` : `p-4` } h-full w-full shadow-lg`">
        
        <div class="flex items-center justify-between">
            <h2 class="text-lg font-semibold text-white">File d'attente</h2>
        </div>

        <div class="flex flex-col gap-3 h-[80%] overflow-auto scrollBar p-1" >
            <div class="flex flex-col gap-2">
                <h3 class="text-sm font-bold uppercase text-gray-400">En cours</h3>
                <div class="flex items-center space-x-2 rounded-md bg-white/10 p-1">
                    <img :src="musicStore.activeTrack.cover" class="h-9 w-9 rounded" alt="Pochette" />
                    <div>
                        <p class="text-xs font-medium text-white">{{ musicStore.activeTrack.title }}</p>
                        <p class="text-xs text-white/60">{{ musicStore.activeTrack.artist }}</p>
                    </div>
                </div>
            </div>
    
            <!-- File d'attente : « Lire ensuite » et « À la fin de la file » -->
            <div v-if="musicStore.playQueue.length > 0" class="flex flex-col gap-1">
                <div class="flex items-center justify-between">
                    <h3 class="text-sm font-bold uppercase text-gray-400">À suivre</h3>
                    <button
                        @click="musicStore.clearQueue()"
                        class="rounded px-1.5 py-0.5 text-xs text-gray-400 hover:bg-white/10 hover:text-white"
                    >
                        Tout effacer
                    </button>
                </div>
                <ul class="flex flex-col">
                    <li
                        v-for="(track, index) in musicStore.playQueue"
                        :key="`${track.id}-${index}`"
                        class="queue-row group flex items-center gap-2 rounded-md p-1"
                    >
                        <img :src="track.cover" class="h-9 w-9 flex-shrink-0 rounded" alt="" />
                        <div class="min-w-0 flex-1">
                            <p class="truncate text-xs font-medium text-white">{{ track.title }}</p>
                            <p class="truncate text-xs text-gray-400">{{ track.artist }}</p>
                        </div>
                        <div class="queue-actions flex flex-none items-center">
                            <button
                                v-if="index > 0"
                                @click="musicStore.moveInQueue(index, index - 1)"
                                class="queue-btn" :aria-label="`Monter « ${track.title} »`"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4"><path fill-rule="evenodd" d="M14.77 12.79a.75.75 0 0 1-1.06-.02L10 8.832 6.29 12.77a.75.75 0 1 1-1.08-1.04l4.25-4.5a.75.75 0 0 1 1.08 0l4.25 4.5a.75.75 0 0 1-.02 1.06Z" clip-rule="evenodd" /></svg>
                            </button>
                            <button
                                @click="musicStore.removeFromQueueAt(index)"
                                class="queue-btn" :aria-label="`Retirer « ${track.title} » de la file`"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4"><path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" /></svg>
                            </button>
                        </div>
                    </li>
                </ul>
            </div>
    
            <div class="">
          
                <h3 class="mb-2 text-sm font-bold uppercase text-gray-400">
                    {{ musicStore.playQueue.length ? 'Ensuite dans la liste' : 'À suivre' }}
                </h3>
    
                <ul v-if="musicStore.getUpcomingTracks.length > 0" class="space-y-0">
                    <li 
                        v-for="track in musicStore.getUpcomingTracks" 
                        :key="track.id" 
                        class="flex items-center space-x-3 rounded-md p-2 opacity-70"
                    >
                        <img :src="track.cover" class="h-9 w-9 flex-shrink-0 rounded" alt="Pochette" />
                        <div class="min-w-0">
                            <p class="truncate text-xs font-medium text-white">{{ track.title }}</p>
                            <p class="truncate text-xs text-gray-400">{{ track.artist }}</p>
                        </div>
                    </li>
                </ul>
                
                <p v-else-if="musicStore.playbackOptions.shuffle" class="text-sm text-gray-500">
                    La lecture aléatoire est activée.
                </p>
    
                <p v-else class="text-sm text-gray-500">
                    Fin de la liste de lecture.
                </p>
            </div>
        </div>

    </div>  
</template>

<style scoped>
.queue-row:hover { background: rgba(255, 255, 255, 0.08); }
.queue-btn {
    display: grid;
    place-items: center;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 6px;
    color: rgba(255, 255, 255, 0.55);
    opacity: 0;
    transition: opacity 0.15s ease, background-color 0.15s ease, color 0.15s ease;
}
.queue-row:hover .queue-btn,
.queue-btn:focus-visible { opacity: 1; }
.queue-btn:hover { background: rgba(255, 255, 255, 0.12); color: #fff; }
</style>

<script setup lang="ts">
import { useMusicStore } from '@/assets/script';

const props = defineProps({
  mini: Boolean
});

const musicStore = useMusicStore();

// Définit l'événement 'close' que le parent peut écouter
defineEmits(['close']);
</script>