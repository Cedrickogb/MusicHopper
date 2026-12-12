<template>
  <!-- « Lire ensuite » et « À la fin de la file », à placer en tête d'un menu de morceau -->
  <button type="button" class="queue-item" @click="run(musicStore.playNext)">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="size-4 flex-none" aria-hidden="true">
      <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6.75h9M3.75 12h9M3.75 17.25h6" />
      <path stroke-linecap="round" stroke-linejoin="round" d="M18 18.75V8.25m0 0-3 3m3-3 3 3" />
    </svg>
    <span>Lire ensuite</span>
  </button>
  <button type="button" class="queue-item" @click="run(musicStore.playLater)">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="size-4 flex-none" aria-hidden="true">
      <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6.75h9M3.75 12h9M3.75 17.25h6" />
      <path stroke-linecap="round" stroke-linejoin="round" d="M18 5.25v10.5m0 0-3-3m3 3 3-3" />
    </svg>
    <span>À la fin de la file</span>
  </button>
</template>

<script setup>
import { useMusicStore } from '@/assets/script';

const props = defineProps({
  track: { type: Object, required: true },
});
const emit = defineEmits(['done']);
const musicStore = useMusicStore();

const run = (action) => {
  action.call(musicStore, props.track);
  emit('done');
};
</script>

<style scoped>
.queue-item {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0.75rem;
  text-align: left;
  transition: background-color 0.15s ease;
}
.queue-item:hover,
.queue-item:focus-visible {
  background: rgba(255, 255, 255, 0.1);
  outline: none;
}
</style>
