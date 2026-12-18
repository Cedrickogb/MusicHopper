<template>
  <!--
    Deux dispositions :
    - top    : une ligne dans la barre du haut, progression intégrée à l'afficheur (façon Apple Music)
    - bottom : barre en bas de la fenêtre, progression pleine largeur au-dessus des commandes
  -->
  <div :class="['player text-white', `player--${layout}`]">
    <div v-if="layout === 'bottom'" class="flex w-full items-center gap-3 px-1">
      <span class="w-10 flex-none text-right text-xs tabular-nums text-white/70">{{ currentTime }}</span>
      <input
        type="range" min="0" :max="duration || 0" step="0.1"
        v-model="progress" @input="seek"
        class="seek-range flex-1" :style="{ '--pct': progressPct + '%', '--accent': mainColor }"
        :disabled="!hasTrack" aria-label="Position dans le morceau"
      />
      <span class="w-10 flex-none text-xs tabular-nums text-white/70">{{ totalTime }}</span>
    </div>

    <div class="player-row flex w-full items-center gap-3">
      <!-- Transport -->
      <div class="no-drag flex flex-none items-center gap-1" :class="{ 'w-[24%] justify-center': layout === 'bottom' }">
        <button @click="toggleShuffle" class="ctrl-btn" :class="{ 'is-on': shuffle }" :style="accentStyle" title="Aléatoire" aria-label="Aléatoire">
          <svg viewBox="0 0 24 24" fill="none" class="size-4"><path d="M18 4L21 7M21 7L18 10M21 7H17C16.0707 7 15.606 7 15.2196 7.07686C13.6329 7.39249 12.3925 8.63288 12.0769 10.2196C12 10.606 12 11.0707 12 12C12 12.9293 12 13.394 11.9231 13.7804C11.6075 15.3671 10.3671 16.6075 8.78036 16.9231C8.39397 17 7.92931 17 7 17H3M18 20L21 17M21 17L18 14M21 17H17C16.0707 17 15.606 17 15.2196 16.9231C15.1457 16.9084 15.0724 16.8917 15 16.873M3 7H7C7.92931 7 8.39397 7 8.78036 7.07686C8.85435 7.09158 8.92758 7.1083 9 7.12698" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <button @click="prevTrack()" class="ctrl-btn" title="Précédent" aria-label="Précédent">
          <svg viewBox="0 0 24 24" fill="currentColor" class="size-5"><path d="M9.195 18.44c1.25.714 2.805-.189 2.805-1.629v-2.34l6.945 3.968c1.25.715 2.805-.188 2.805-1.628V8.69c0-1.44-1.555-2.343-2.805-1.628L12 11.029v-2.34c0-1.44-1.555-2.343-2.805-1.628l-7.108 4.061c-1.26.72-1.26 2.536 0 3.256l7.108 4.061Z" /></svg>
        </button>
        <button @click="togglePlay()" class="ctrl-btn ctrl-btn--main" :title="isPlaying ? 'Pause' : 'Lecture'" :aria-label="isPlaying ? 'Pause' : 'Lecture'">
          <svg v-if="!isPlaying" viewBox="0 0 24 24" fill="currentColor" class="size-6"><path fill-rule="evenodd" d="M4.5 5.653c0-1.427 1.529-2.33 2.779-1.643l11.54 6.347c1.295.712 1.295 2.573 0 3.286L7.28 19.99c-1.25.687-2.779-.217-2.779-1.643V5.653Z" clip-rule="evenodd" /></svg>
          <svg v-else viewBox="0 0 24 24" fill="currentColor" class="size-6"><path fill-rule="evenodd" d="M6.75 5.25a.75.75 0 0 1 .75-.75H9a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H7.5a.75.75 0 0 1-.75-.75V5.25Zm7.5 0A.75.75 0 0 1 15 4.5h1.5a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H15a.75.75 0 0 1-.75-.75V5.25Z" clip-rule="evenodd" /></svg>
        </button>
        <button @click="nextTrack()" class="ctrl-btn" title="Suivant" aria-label="Suivant">
          <svg viewBox="0 0 24 24" fill="currentColor" class="size-5"><path d="M5.055 7.06C3.805 6.347 2.25 7.25 2.25 8.69v8.122c0 1.44 1.555 2.343 2.805 1.628L12 14.471v2.34c0 1.44 1.555 2.343 2.805 1.628l7.108-4.061c1.26-.72 1.26-2.536 0-3.256l-7.108-4.061C13.555 6.346 12 7.249 12 8.689v2.34L5.055 7.061Z" /></svg>
        </button>
        <button @click="toggleLoop()" class="ctrl-btn" :class="{ 'is-on': loop }" :style="accentStyle" title="Répéter" aria-label="Répéter">
          <svg viewBox="0 0 17 17" class="size-4"><path d="M1 9c0 2.206 1.711 4 3.813 4v1c-2.654 0-4.813-2.243-4.813-5s2.159-5 4.813-5h4.229l-1.646-1.646 0.707-0.707 2.854 2.853-2.853 2.854-0.708-0.708 1.647-1.646h-4.23c-2.102 0-3.813 1.794-3.813 4zM12.187 4v1c2.102 0 3.813 1.794 3.813 4s-1.711 4-3.813 4h-4.23l1.646-1.646-0.707-0.707-2.853 2.853 2.854 2.854 0.707-0.707-1.647-1.647h4.229c2.655 0 4.814-2.243 4.814-5s-2.159-5-4.813-5z" fill="currentColor" /></svg>
        </button>
      </div>

      <!-- Afficheur : pochette, titre (et progression intégrée en disposition « top ») -->
      <div class="lcd no-drag group relative flex flex-1 min-w-0 h-11 items-center rounded-lg overflow-hidden" :style="lcdStyle">
        <button class="flex-none h-11 w-11 overflow-hidden bg-black/40" @click="openFullScreen" :disabled="!hasTrack" title="Lecteur en plein écran" aria-label="Lecteur en plein écran">
          <img v-if="hasTrack && currentTrack.cover" class="h-full w-full object-cover" :src="currentTrack.cover" alt="">
          <svg v-else viewBox="0 0 24 24" fill="currentColor" class="size-5 m-auto text-white/40"><path fill-rule="evenodd" d="M19.952 1.651a.75.75 0 0 1 .298.599V16.303a3 3 0 0 1-2.176 2.884l-1.32.377a2.553 2.553 0 1 1-1.403-4.909l2.311-.66a1.5 1.5 0 0 0 1.088-1.442V6.994l-9 2.572v9.737a3 3 0 0 1-2.176 2.884l-1.32.377a2.553 2.553 0 1 1-1.402-4.909l2.31-.66a1.5 1.5 0 0 0 1.088-1.442V5.25a.75.75 0 0 1 .544-.721l10.5-3a.75.75 0 0 1 .658.122Z" clip-rule="evenodd" /></svg>
        </button>

        <div class="relative flex flex-1 min-w-0 items-center" :class="layout === 'top' ? 'justify-center px-12 pb-1' : 'px-3'">
          <span v-if="layout === 'top'" class="lcd-time left-2">{{ currentTime }}</span>
          <div class="min-w-0 flex-1 leading-tight" :class="{ 'text-center': layout === 'top' }">
            <div class="flex items-center gap-2" :class="layout === 'top' ? 'justify-center' : 'justify-between'">
              <div class="min-w-0">
                <template v-if="hasTrack">
                  <p class="truncate text-[13px] font-medium">{{ currentTrack.title }}</p>
                  <p class="truncate text-[11px] text-white/60">{{ currentTrack.artist }}<template v-if="currentTrack.album"> — {{ currentTrack.album }}</template></p>
                </template>
                <p v-else class="text-[12px] text-white/50">Choisissez un morceau</p>
              </div>

              <button
                v-if="hasTrack"
                @click.stop="toggleFavorite(currentTrack)"
                class="flex-none rounded p-1 hover:bg-white/10"
                :aria-label="isTrackFavorite(currentTrack.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'"
              >
                <svg v-if="isTrackFavorite(currentTrack.id)" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4">
                  <path d="m11.645 20.91-.007-.003-.022-.012a15.247 15.247 0 0 1-.383-.218 25.18 25.18 0 0 1-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0 1 12 5.052 5.5 5.5 0 0 1 16.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 0 1-4.244 3.17 15.247 15.247 0 0 1-.383.219l-.022.012-.007.004-.003.001a.752.752 0 0 1-.704 0l-.003-.001Z" />
                </svg>
                <svg v-else xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4 text-white/60">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z" />
                </svg>
              </button>
            </div>
          </div>
          <span v-if="layout === 'top'" class="lcd-time right-2">-{{ remainingTime }}</span>
        </div>

        <input
          v-if="layout === 'top'"
          type="range" min="0" :max="duration || 0" step="0.1"
          v-model="progress" @input="seek"
          class="lcd-progress" :style="{ '--pct': progressPct + '%' }"
          :disabled="!hasTrack" aria-label="Position dans le morceau"
        />
      </div>

      <!-- Volume et panneaux -->
      <div class="no-drag flex flex-none items-center gap-1" :class="{ 'w-[24%] justify-center': layout === 'bottom' }">
        <button class="ctrl-btn" @click="toggleMute" :title="volume > 0 ? 'Couper le son' : 'Rétablir le son'" :aria-label="volume > 0 ? 'Couper le son' : 'Rétablir le son'">
          <svg v-if="volume > 0" viewBox="0 0 24 24" fill="currentColor" class="size-4"><path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.508c-1.141 0-2.318.664-2.66 1.905A9.76 9.76 0 0 0 1.5 12c0 .898.121 1.768.35 2.595.341 1.24 1.518 1.905 2.659 1.905h1.93l4.5 4.5c.945.945 2.561.276 2.561-1.06V4.06ZM18.584 5.106a.75.75 0 0 1 1.06 0c3.808 3.807 3.808 9.98 0 13.788a.75.75 0 0 1-1.06-1.06 8.25 8.25 0 0 0 0-11.668.75.75 0 0 1 0-1.06Z" /><path d="M15.932 7.757a.75.75 0 0 1 1.061 0 6 6 0 0 1 0 8.486.75.75 0 0 1-1.06-1.061 4.5 4.5 0 0 0 0-6.364.75.75 0 0 1 0-1.06Z" /></svg>
          <svg v-else viewBox="0 0 24 24" fill="currentColor" class="size-4"><path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.508c-1.141 0-2.318.664-2.66 1.905A9.76 9.76 0 0 0 1.5 12c0 .898.121 1.768.35 2.595.341 1.24 1.518 1.905 2.659 1.905h1.93l4.5 4.5c.945.945 2.561.276 2.561-1.06V4.06ZM17.78 9.22a.75.75 0 1 0-1.06 1.06L18.44 12l-1.72 1.72a.75.75 0 1 0 1.06 1.06l1.72-1.72 1.72 1.72a.75.75 0 1 0 1.06-1.06L20.56 12l1.72-1.72a.75.75 0 1 0-1.06-1.06l-1.72 1.72-1.72-1.72Z" /></svg>
        </button>
        <input class="volume-range w-20" type="range" v-model.number="volume" min="0" max="1" step="0.01" @input="setVolume" :style="{ '--pct': volume * 100 + '%' }" aria-label="Volume" />

        <span class="mx-1 h-5 w-px bg-white/15"></span>

        <button @click="showLyrics()" class="ctrl-btn" :class="{ 'is-active': activeLyrics }" title="Paroles" aria-label="Paroles">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="size-5"><path stroke-linecap="round" stroke-linejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 0 1 .865-.501 48.172 48.172 0 0 0 3.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z" /></svg>
        </button>
        <button @click="showQueueList()" class="ctrl-btn" :class="{ 'is-active': visibleQueue }" title="File d'attente" aria-label="File d'attente">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="size-5"><path stroke-linecap="round" stroke-linejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM3.75 12h.007v.008H3.75V12Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm-.375 5.25h.007v.008H3.75v-.008Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" /></svg>
        </button>
        <button @click="openFullScreen" class="ctrl-btn" :disabled="!hasTrack" title="Lecteur en plein écran" aria-label="Lecteur en plein écran">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="size-5"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" /></svg>
        </button>
      </div>
    </div>
  </div>

  <!--
    Plein écran (design d'origine) : la pochette remplit la gauche et s'estompe vers la droite,
    carte de contrôle flottante, paroles ou file d'attente à droite. Il recouvre toute la fenêtre,
    barre de lecture comprise ; seule une fine barre de titre reste pour déplacer la fenêtre.
  -->
  <Teleport to="body">
    <Transition name="fs">
      <div v-if="fullScreen" class="fullscreen-player fixed inset-0 z-[1100] flex flex-col bg-black text-white" :style="fsColors">
        <div class="fs-titlebar flex flex-none items-center justify-between h-9">
          <button @click="fullScreen = false" class="no-drag group ml-2 flex items-center justify-center rounded-lg border border-white/20 bg-black/20 p-1.5 backdrop-blur-sm transition-all" title="Quitter le plein écran (Échap)" aria-label="Quitter le plein écran">
            <svg fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-3 group-hover:size-4 transition-all"><path stroke-linecap="round" stroke-linejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" /></svg>
          </button>
          <div class="no-drag flex h-8 self-start">
            <button @click="windowAction('minimizeWindow')" class="win-btn" aria-label="Réduire"><svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><rect x="2" y="5" width="8" height="2"/></svg></button>
            <button @click="windowAction('maximizeWindow')" class="win-btn" aria-label="Agrandir"><svg width="12" height="12" viewBox="0 0 12 12"><rect x="2" y="2" width="8" height="8" fill="none" stroke="currentColor" stroke-width="1"/></svg></button>
            <button @click="windowAction('closeWindow')" class="win-btn win-btn--close" aria-label="Fermer"><svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 2L10 10M10 2L2 10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
          </div>
        </div>

        <div class="relative flex flex-1 min-h-0">
          <!-- Fond animé aux couleurs de la pochette (même composition qu'à l'origine) -->
          <div class="big-gradient-bg absolute top-0 left-0 w-full h-full bg-white/30 backdrop-blur-sm overflow-hidden">
            <div class="absolute inset-0 bg-black/50 blur-lg"></div>
            <div class="g1 absolute top-0 left-0 w-[20em] h-full blur-lg"></div>
            <div class="g2 absolute top-[10%] left-[20%] w-[30em] h-[25em] rounded-full blur-lg"></div>
            <div class="g3 absolute top-0 right-0 w-[30em] h-[50%] blur-lg"></div>
            <div class="g4 absolute top-[20%] right-[20%] w-[20%] h-[40%] rounded-full blur-lg"></div>
            <div class="g5 absolute top-[70%] left-0 w-[20%] h-[40%] rounded-full blur-lg"></div>
            <div class="g5 absolute top-[50%] left-[30%] w-[20em] h-[20em] rounded-full blur-lg"></div>
            <div class="g1 absolute bottom-0 left-[75%] w-[50%] h-[40%] rounded-full blur-lg"></div>
          </div>

          <div class="relative flex w-full lg:w-[60%] h-full justify-start items-center">
            <div class="relative h-full flex-none max-w-full">
              <!-- Halo : les couleurs de la pochette débordent et dérivent lentement vers la droite -->
              <div class="cover-bleed" aria-hidden="true"></div>
              <Transition name="cover-swap">
                <img :key="currentTrack.cover" class="fs-cover relative h-full w-auto max-w-full object-cover" :src="currentTrack.cover" alt="">
              </Transition>
            </div>

            <!-- Carte de contrôle : titre toujours visible, commandes au survol -->
            <div class="fs-card absolute bottom-[10%] left-1/2 -translate-x-1/2 flex min-w-64 flex-col rounded-xl border border-white/20 bg-black/30 p-2 backdrop-blur-sm" :style="accentStyle" tabindex="-1">
              <div class="flex w-full items-center justify-between p-1">
                <div class="flex min-w-0 flex-col">
                  <p class="truncate text-[0.85em] font-semibold">{{ currentTrack.title }}</p>
                  <p class="truncate text-[0.76em] text-white/80">{{ currentTrack.artist }}</p>
                </div>

                <button
                  @click.stop="toggleFavorite(currentTrack)"
                  class="flex-none rounded p-1 hover:bg-white/10"
                  :aria-label="isTrackFavorite(currentTrack.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'"
                >
                  <svg v-if="isTrackFavorite(currentTrack.id)" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4">
                    <path d="m11.645 20.91-.007-.003-.022-.012a15.247 15.247 0 0 1-.383-.218 25.18 25.18 0 0 1-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0 1 12 5.052 5.5 5.5 0 0 1 16.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 0 1-4.244 3.17 15.247 15.247 0 0 1-.383.219l-.022.012-.007.004-.003.001a.752.752 0 0 1-.704 0l-.003-.001Z" />
                  </svg>
                  <svg v-else xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4 text-white/60">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z" />
                  </svg>
                </button>
              </div>

              <div class="fs-reveal">
                <div class="fs-reveal-inner">
                <div class="flex w-full items-center gap-2 text-[0.76em]">
                  <span class="w-10 flex-none text-center tabular-nums">{{ currentTime }}</span>
                  <input type="range" min="0" :max="duration || 0" step="0.1" v-model="progress" @input="seek" class="seek-range flex-1" :style="{ '--pct': progressPct + '%' }" aria-label="Position dans le morceau" />
                  <span class="w-10 flex-none text-center tabular-nums">{{ totalTime }}</span>
                </div>

                <div class="flex w-full items-center justify-center gap-2">
                  <button @click="toggleShuffle" class="ctrl-btn" :class="{ 'is-on': shuffle }" aria-label="Aléatoire">
                    <svg viewBox="0 0 24 24" fill="none" class="size-5"><path d="M18 4L21 7M21 7L18 10M21 7H17C16.0707 7 15.606 7 15.2196 7.07686C13.6329 7.39249 12.3925 8.63288 12.0769 10.2196C12 10.606 12 11.0707 12 12C12 12.9293 12 13.394 11.9231 13.7804C11.6075 15.3671 10.3671 16.6075 8.78036 16.9231C8.39397 17 7.92931 17 7 17H3M18 20L21 17M21 17L18 14M21 17H17C16.0707 17 15.606 17 15.2196 16.9231C15.1457 16.9084 15.0724 16.8917 15 16.873M3 7H7C7.92931 7 8.39397 7 8.78036 7.07686C8.85435 7.09158 8.92758 7.1083 9 7.12698" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
                  </button>
                  <button @click="prevTrack()" class="ctrl-btn" aria-label="Précédent">
                    <svg viewBox="0 0 24 24" fill="currentColor" class="size-6"><path d="M9.195 18.44c1.25.714 2.805-.189 2.805-1.629v-2.34l6.945 3.968c1.25.715 2.805-.188 2.805-1.628V8.69c0-1.44-1.555-2.343-2.805-1.628L12 11.029v-2.34c0-1.44-1.555-2.343-2.805-1.628l-7.108 4.061c-1.26.72-1.26 2.536 0 3.256l7.108 4.061Z" /></svg>
                  </button>
                  <button @click="togglePlay()" class="ctrl-btn ctrl-btn--main" :aria-label="isPlaying ? 'Pause' : 'Lecture'">
                    <svg v-if="!isPlaying" viewBox="0 0 24 24" fill="currentColor" class="size-6"><path fill-rule="evenodd" d="M4.5 5.653c0-1.427 1.529-2.33 2.779-1.643l11.54 6.347c1.295.712 1.295 2.573 0 3.286L7.28 19.99c-1.25.687-2.779-.217-2.779-1.643V5.653Z" clip-rule="evenodd" /></svg>
                    <svg v-else viewBox="0 0 24 24" fill="currentColor" class="size-6"><path fill-rule="evenodd" d="M6.75 5.25a.75.75 0 0 1 .75-.75H9a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H7.5a.75.75 0 0 1-.75-.75V5.25Zm7.5 0A.75.75 0 0 1 15 4.5h1.5a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H15a.75.75 0 0 1-.75-.75V5.25Z" clip-rule="evenodd" /></svg>
                  </button>
                  <button @click="nextTrack()" class="ctrl-btn" aria-label="Suivant">
                    <svg viewBox="0 0 24 24" fill="currentColor" class="size-6"><path d="M5.055 7.06C3.805 6.347 2.25 7.25 2.25 8.69v8.122c0 1.44 1.555 2.343 2.805 1.628L12 14.471v2.34c0 1.44 1.555 2.343 2.805 1.628l7.108-4.061c1.26-.72 1.26-2.536 0-3.256l-7.108-4.061C13.555 6.346 12 7.249 12 8.689v2.34L5.055 7.061Z" /></svg>
                  </button>
                  <button @click="toggleLoop()" class="ctrl-btn" :class="{ 'is-on': loop }" aria-label="Répéter">
                    <svg viewBox="0 0 17 17" class="size-5"><path d="M1 9c0 2.206 1.711 4 3.813 4v1c-2.654 0-4.813-2.243-4.813-5s2.159-5 4.813-5h4.229l-1.646-1.646 0.707-0.707 2.854 2.853-2.853 2.854-0.708-0.708 1.647-1.646h-4.23c-2.102 0-3.813 1.794-3.813 4zM12.187 4v1c2.102 0 3.813 1.794 3.813 4s-1.711 4-3.813 4h-4.23l1.646-1.646-0.707-0.707-2.853 2.853 2.854 2.854 0.707-0.707-1.647-1.647h4.229c2.655 0 4.814-2.243 4.814-5s-2.159-5-4.813-5z" fill="currentColor" /></svg>
                  </button>
                </div>

                <div class="flex w-full items-center gap-2 px-1">
                  <button class="ctrl-btn" @click="toggleMute" :aria-label="volume > 0 ? 'Couper le son' : 'Rétablir le son'">
                    <svg v-if="volume > 0" viewBox="0 0 24 24" fill="currentColor" class="size-5"><path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.508c-1.141 0-2.318.664-2.66 1.905A9.76 9.76 0 0 0 1.5 12c0 .898.121 1.768.35 2.595.341 1.24 1.518 1.905 2.659 1.905h1.93l4.5 4.5c.945.945 2.561.276 2.561-1.06V4.06ZM18.584 5.106a.75.75 0 0 1 1.06 0c3.808 3.807 3.808 9.98 0 13.788a.75.75 0 0 1-1.06-1.06 8.25 8.25 0 0 0 0-11.668.75.75 0 0 1 0-1.06Z" /><path d="M15.932 7.757a.75.75 0 0 1 1.061 0 6 6 0 0 1 0 8.486.75.75 0 0 1-1.06-1.061 4.5 4.5 0 0 0 0-6.364.75.75 0 0 1 0-1.06Z" /></svg>
                    <svg v-else viewBox="0 0 24 24" fill="currentColor" class="size-5"><path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.508c-1.141 0-2.318.664-2.66 1.905A9.76 9.76 0 0 0 1.5 12c0 .898.121 1.768.35 2.595.341 1.24 1.518 1.905 2.659 1.905h1.93l4.5 4.5c.945.945 2.561.276 2.561-1.06V4.06ZM17.78 9.22a.75.75 0 1 0-1.06 1.06L18.44 12l-1.72 1.72a.75.75 0 1 0 1.06 1.06l1.72-1.72 1.72 1.72a.75.75 0 1 0 1.06-1.06L20.56 12l1.72-1.72a.75.75 0 1 0-1.06-1.06l-1.72 1.72-1.72-1.72Z" /></svg>
                  </button>
                  <input class="volume-range flex-1" type="range" v-model.number="volume" min="0" max="1" step="0.01" @input="setVolume" :style="{ '--pct': volume * 100 + '%' }" aria-label="Volume" />
                </div>
                </div>
              </div>
            </div>
          </div>

          <div class="relative z-10 flex lg:w-[39%] h-full items-center justify-center">
            <lyricsViewer v-if="activeLyrics" :currentTrack="currentTrack" class="h-[90%]" />
            <QueuePanel v-else-if="visibleQueue" />
          </div>

          <div class="absolute bottom-10 right-5 z-20 flex gap-1">
            <button @click="showLyrics()" class="ctrl-btn backdrop-blur-sm" :class="{ 'is-active': activeLyrics }" title="Paroles" aria-label="Paroles">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="size-5"><path stroke-linecap="round" stroke-linejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 0 1 .865-.501 48.172 48.172 0 0 0 3.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z" /></svg>
            </button>
            <button @click="showQueueList()" class="ctrl-btn backdrop-blur-sm" :class="{ 'is-active': visibleQueue }" title="File d'attente" aria-label="File d'attente">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="size-5"><path stroke-linecap="round" stroke-linejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM3.75 12h.007v.008H3.75V12Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm-.375 5.25h.007v.008H3.75v-.008Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" /></svg>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { onMounted, ref, shallowRef, watch, computed } from 'vue';
import { useMediaSession } from '@/composables/useMediaSession';
import { Howl, Howler } from 'howler';
import { parseBlob } from "music-metadata-browser";
import ColorThief from "colorthief"
import { useMusicStore } from '@/assets/script';
import { toMediaUrl } from '@/utils/media';
import lyricsViewer from './lyricsViewer.vue';
import QueuePanel from './QueuePanel.vue';

const props = defineProps({
  // 'top' : barre intégrée en haut ; 'bottom' : barre en bas de la fenêtre
  layout: { type: String, default: 'top' },
});



const musicStore = useMusicStore();

// Paroles / file d'attente : un seul état, dans le store
const activeLyrics = computed(() => musicStore.sidePanel === 'lyrics');
const visibleQueue = computed(() => musicStore.sidePanel === 'queue');
const showLyrics = () => musicStore.toggleSidePanel('lyrics');
const showQueueList = () => musicStore.toggleSidePanel('queue');

// Variables réactives locales au player
const fullScreen = ref(false);
const interval = ref();
// shallowRef : garder l'objet Howl brut (un ref() le transformerait en proxy)
const sound = shallowRef();
const currentTrackColors = ref(['#2d302b', '#bba482', '#736d5b', '#91866d', '#847b6c']);
const currentTrackMainColor = ref("");
let mainColor = ref("#0891B2");

// Variables calculées basées sur le store global
const currentTrack = computed(() => musicStore.activeTrack);
const isPlaying = computed(() => musicStore.playbackState.isPlaying);
const volume = computed({
  get: () => musicStore.playbackState.volume,
  set: (value) => {
    musicStore.updatePlaybackState({ volume: value });
    setVolume();
  }
});
const progress = computed({
  get: () => musicStore.playbackState.progress,
  set: (value) => {
    musicStore.updatePlaybackState({ progress: value });
  }
});
const duration = computed(() => musicStore.playbackState.duration);
const currentTime = computed(() => formatTime(musicStore.playbackState.currentTime));
const totalTime = computed(() => formatTime(musicStore.playbackState.duration));
const shuffle = computed(() => musicStore.playbackOptions.shuffle);
const loop = computed(() => musicStore.playbackOptions.loop);
const hasTrack = computed(() => !!musicStore.activeTrack?.src);
const progressPct = computed(() => {
  const { currentTime: t, duration: d } = musicStore.playbackState;
  return d > 0 ? Math.min(100, (t / d) * 100) : 0;
});
const remainingTime = computed(() => {
  const { currentTime: t, duration: d } = musicStore.playbackState;
  return formatTime(Math.max(0, (d || 0) - (t || 0)));
});

// Couleur d'accent (réglages) et teinte de l'afficheur tirée de la pochette
const accentStyle = computed(() => ({ '--accent': mainColor.value }));

// Couleurs de la pochette pour le plein écran, en rgb() pour pouvoir les animer en douceur
const fsColors = computed(() => {
  const style = {};
  currentTrackColors.value.forEach((c, i) => {
    style[`--fs-c${i + 1}`] = c.startsWith('#') ? c : `rgb(${c})`;
  });
  return style;
});
const lcdStyle = computed(() => ({
  '--accent': mainColor.value,
  '--tint': currentTrackMainColor.value || 'rgb(255, 255, 255)',
}));

// Panneau ouvert avant le plein écran, rétabli à la sortie si les paroles ont été ouvertes automatiquement
let panelBeforeFullScreen = undefined;

const openFullScreen = () => {
  if (!hasTrack.value) return;
  if (musicStore.lyricsSettings.autoOpenInFullscreen && musicStore.sidePanel !== 'lyrics') {
    panelBeforeFullScreen = musicStore.sidePanel;
    musicStore.sidePanel = 'lyrics';
  }
  fullScreen.value = true;
};

watch(fullScreen, (open) => {
  if (open || panelBeforeFullScreen === undefined) return;
  // Ne rien rétablir si l'utilisateur a lui-même changé de panneau en plein écran
  if (musicStore.sidePanel === 'lyrics') musicStore.sidePanel = panelBeforeFullScreen;
  panelBeforeFullScreen = undefined;
});

// Boutons de fenêtre de la barre de titre du plein écran
const windowAction = (action) => {
  window.electron?.[action]?.()?.catch?.((err) => console.error(err));
};

let volumeBeforeMute = 0.6;
const toggleMute = () => {
  if (volume.value > 0) {
    volumeBeforeMute = volume.value;
    volume.value = 0;
  } else {
    volume.value = volumeBeforeMute || 0.6;
  }
};

// Initialiser Howler avec le volume du store
Howler.volume(musicStore.playbackState.volume);

// Pochette en haute résolution de la piste en cours (blob URL à libérer)
let fullCoverUrl = null;
let coverRequestId = 0;

/**
 * Le store contient déjà titre/artiste/album et une miniature. On ne relit le
 * fichier que pour extraire la pochette en pleine résolution, sans bloquer le
 * démarrage de la lecture, et en ignorant le résultat si la piste a changé.
 */
const loadCoverAndColors = async (track) => {
  const requestId = ++coverRequestId;
  try {
    if (!track || !track.src) return;

    let cover = track.cover || "./public/Images/black.jpg";

    const response = await fetch(toMediaUrl(track.src));
    const metadata = await parseBlob(await response.blob(), { duration: false });
    if (requestId !== coverRequestId) return; // une autre piste a été lancée entre-temps

    const picture = metadata.common.picture?.[0];
    if (picture) {
      if (fullCoverUrl) URL.revokeObjectURL(fullCoverUrl);
      fullCoverUrl = URL.createObjectURL(new Blob([picture.data], { type: picture.format }));
      cover = fullCoverUrl;
      if (musicStore.activeTrack.src === track.src) {
        musicStore.activeTrack = { ...musicStore.activeTrack, cover };
      }
    }

    currentTrackColors.value = await getPaletteColor(cover);
    currentTrackMainColor.value = await getDominantColor(cover);
    if (requestId === coverRequestId) loadSongColor();
  } catch (error) {
    console.error("Erreur lors du chargement de la pochette :", error);
  }
};

// Son en train de s'éteindre pendant un fondu enchaîné
let fadingOut = null;
let fadingOutTimer = null;
// Durée (ms) du fondu à appliquer au prochain morceau, posée juste avant de passer au suivant
let pendingCrossfadeMs = 0;
let crossfadeStarted = false;
let lastSessionSave = 0;
// Position à rejoindre au premier « Lecture » après une reprise au lancement
let resumeSeek = null;

const stopFadingOut = () => {
  clearTimeout(fadingOutTimer);
  if (fadingOut) fadingOut.unload();
  fadingOut = null;
};

// Initialiser l'audio avec Howler
const initAudio = async (shouldPlay = false) => {
  const crossfadeMs = pendingCrossfadeMs;
  pendingCrossfadeMs = 0;
  crossfadeStarted = false;
  clearInterval(interval.value);

  if (sound.value) {
    const previous = sound.value;
    if (crossfadeMs > 0 && previous.playing()) {
      // Fondu enchaîné : l'ancien morceau s'éteint pendant que le nouveau monte
      stopFadingOut();
      fadingOut = previous;
      previous.fade(previous.volume(), 0, crossfadeMs);
      fadingOutTimer = setTimeout(stopFadingOut, crossfadeMs + 150);
    } else {
      previous.unload();
    }
  }

  const track = musicStore.activeTrack;
  if (!track.src) return;

  // Reprise au lancement : charger en pause à la position mémorisée
  const resume = musicStore.pendingResume;
  musicStore.pendingResume = null;
  resumeSeek = resume && resume.position > 0 ? resume.position : null;
  if (resume) shouldPlay = false;

  // La pochette HD et les couleurs se chargent en parallèle de la lecture
  loadCoverAndColors(track);

  // Le volume général passe par Howler.volume() ; chaque son reste à 1 (sauf pendant un fondu).
  // Avant, le volume était appliqué deux fois (son × général).
  const howl = new Howl({
    src: [toMediaUrl(track.src)],
    html5: true,
    volume: crossfadeMs > 0 ? 0 : 1,
    onload() {
      if (howl !== sound.value) return;
      const dur = howl.duration();
      musicStore.updatePlaybackState({ duration: dur, isLoading: false });
      if (resume && resume.position > 0 && resume.position < dur) {
        howl.seek(resume.position);
        musicStore.updatePlaybackState({ currentTime: resume.position, progress: resume.position, isPlaying: false, isPaused: true });
      }
    },
    onplay() {
      if (howl !== sound.value) return;
      musicStore.updatePlaybackState({ isPlaying: true, isPaused: false });
      clearInterval(interval.value);
      interval.value = setInterval(updateProgress, 500);
    },
    onpause() {
      if (howl !== sound.value) return;
      musicStore.updatePlaybackState({ isPlaying: false, isPaused: true });
      clearInterval(interval.value);
      musicStore.saveSession();
    },
    onend() {
      if (howl !== sound.value) return;
      clearInterval(interval.value);
      if (loop.value) {
        play();
      } else {
        nextTrack();
      }
    },
    onstop() {
      if (howl !== sound.value) return;
      clearInterval(interval.value);
      musicStore.updatePlaybackState({
        isPlaying: false,
        isPaused: false,
        currentTime: 0,
        progress: 0
      });
    }
  });
  sound.value = howl;

  if (shouldPlay) {
    play();
    if (crossfadeMs > 0) howl.fade(0, 1, crossfadeMs);
  }
  musicStore.saveSession();
};

// Fonctions de contrôle audio
const play = () => {
  if (!sound.value) return;
  if (resumeSeek != null) {
    // Au lancement, le son est chargé en pause : on rejoint la position mémorisée dès qu'il démarre
    const target = resumeSeek;
    const howl = sound.value;
    resumeSeek = null;
    howl.once('play', () => howl.seek(target));
  }
  sound.value.play();
};

const pause = () => {
  if (!sound.value) return;
  sound.value.pause();
};

const togglePlay = () => {
  if (!sound.value) return;
  
  if (sound.value.playing()) {
    stopFadingOut();
    sound.value.pause();
  } else {
    play();
  }
};

const nextTrack = () => {
  musicStore.nextTrack();
};

const prevTrack = () => {
  musicStore.prevTrack();
};

// Se placer à un moment du morceau (contrôles du système)
const seekTo = (time) => {
  if (!sound.value) return;
  resumeSeek = null;
  sound.value.seek(time);
  musicStore.updatePlaybackState({ currentTime: time, progress: time });
  mediaSession?.updateState();
};

// Touches multimédia, widget de lecture du bureau, casque Bluetooth
const mediaSession = useMediaSession({
  play: () => { if (sound.value && !sound.value.playing()) play(); },
  pause: () => { if (sound.value?.playing()) togglePlay(); },
  next: () => nextTrack(),
  previous: () => prevTrack(),
  seekTo,
});

// Commandes du menu de la zone de notification
const stopTrayListener = window.electron?.onTrayCommand?.((command) => {
  if (command === 'toggle') togglePlay();
  else if (command === 'next') nextTrack();
  else if (command === 'previous') prevTrack();
});

// Le menu de la zone de notification affiche le morceau en cours et « Lecture » ou « Pause »
watch(
  () => [musicStore.activeTrack?.title, musicStore.activeTrack?.artist, musicStore.playbackState.isPlaying],
  ([title, artist, isPlaying]) => {
    window.electron?.sendPlayerState?.({ title: title || '', artist: artist || '', isPlaying: !!isPlaying, hasTrack: !!musicStore.activeTrack?.src });
  },
  { immediate: true }
);

const toggleShuffle = () => {
  musicStore.toggleShuffle();
};

const toggleLoop = () => {
  musicStore.toggleLoop();
};

const setVolume = () => {
  Howler.volume(musicStore.playbackState.volume);
};

const seek = (event) => {
  if (!sound.value) return;
  const newTime = parseFloat(event.target.value);
  resumeSeek = null;
  sound.value.seek(newTime);
  musicStore.updatePlaybackState({ 
    currentTime: newTime, 
    progress: newTime 
  });
  mediaSession?.updateState();
};

// Mettre à jour la progression
const updateProgress = () => {
  if (!sound.value) return;
  const time = sound.value.seek() || 0;
  const dur = sound.value.duration() || 0;
  musicStore.updateProgress(time, dur);

  // Position mémorisée régulièrement pour la reprise au lancement
  if (Date.now() - lastSessionSave > 5000) {
    lastSessionSave = Date.now();
    musicStore.saveSession();
  }

  // Fondu enchaîné : lancer le morceau suivant un peu avant la fin
  const crossfade = Number(musicStore.playbackSettings.crossfade) || 0;
  const hasNext = musicStore.playQueue.length > 0 || musicStore.activeTracks.length > 1;
  if (crossfade > 0 && !crossfadeStarted && !loop.value && hasNext && dur > crossfade * 2 && dur - time <= crossfade) {
    crossfadeStarted = true;
    pendingCrossfadeMs = Math.max(500, (dur - time) * 1000);
    nextTrack();
  }
};

// Fonctions utilitaires
const formatTime = (seconds) => {
  if (isNaN(seconds) || !seconds) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${secs < 10 ? "0" : ""}${secs}`;
};

const getPaletteColor = (src) => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.src = src;

    img.onload = () => {
      try {
        const colorThief = new ColorThief();
        const colors = colorThief.getPalette(img, 5);
        const newColors = colors.map(color => `${color[0]}, ${color[1]}, ${color[2]}`);
        resolve(newColors);
      } catch (error) {
        reject(error);
      }
    };

    img.onerror = (err) => reject(err);
  });
};

const getDominantColor = (src) => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.src = src;

    img.onload = () => {
      try {
        const colorThief = new ColorThief();
        const color = colorThief.getColor(img);
        const rgbColor = `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
        resolve(rgbColor);
      } catch (error) {
        reject(error);
      }
    };

    img.onerror = (err) => reject(err);
  });
};

const loadSongColor = () => {
  document.documentElement.style.setProperty('--color-bg1', currentTrackMainColor.value);
  document.documentElement.style.setProperty('--color-bg2', currentTrackMainColor.value);
  document.documentElement.style.setProperty('--color1', currentTrackColors.value[0]);
  document.documentElement.style.setProperty('--color2', currentTrackColors.value[1]);
  document.documentElement.style.setProperty('--color3', currentTrackColors.value[2]);
  document.documentElement.style.setProperty('--color4', currentTrackColors.value[3]);
  document.documentElement.style.setProperty('--color5', currentTrackColors.value[4]);
};

const saveSessionNow = () => musicStore.saveSession();

// Gestion des touches clavier
const handleKeyPress = (event) => {
  if (event.code === "Escape" && fullScreen.value) {
    fullScreen.value = false;
    return;
  }
  if (event.code === "Space" && !event.target.matches('input:not([type=range]), textarea, [contenteditable]')) {
    event.preventDefault();
    togglePlay();
  }
};

const isTrackFavorite = (trackId) => musicStore.isTrackFavorite(trackId);
const toggleFavorite = (track) => {
  if (!track?.id) return;
  musicStore.toggleFavorite(track.id);
  musicStore.notify(isTrackFavorite(track.id)
    ? `« ${track.title} » ajouté aux favoris`
    : `« ${track.title} » retiré des favoris`);
};

// Lifecycle hooks
onMounted(async () => {
  window.addEventListener("keydown", handleKeyPress);
  window.addEventListener("beforeunload", saveSessionNow);
  
  // Initialiser avec la musique active du store
  if (musicStore.activeTrack.src) {
    await initAudio(musicStore.playbackState.isPlaying);
  }
  mainColor.value = musicStore.mainColor
});

// Watchers pour synchroniser avec le store
watch(() => musicStore.trigger, async () => {
  console.log("Nouvelle musique détectée dans le store");
  musicStore.updatePlaybackState({ isLoading: true });
  await initAudio(true);
});

// Bascule lecture/pause demandée depuis une liste (clic sur le morceau en cours)
watch(() => musicStore.playToggleRequest, () => togglePlay());

// Clic sur une ligne de paroles : se placer à ce moment du morceau
watch(() => musicStore.seekRequest, (request) => {
  if (!request || !sound.value) return;
  sound.value.seek(request.time);
  musicStore.updatePlaybackState({ currentTime: request.time, progress: request.time });
});

// Watcher pour les changements de volume depuis le store
watch(() => musicStore.playbackState.volume, (newVolume) => {
  if (sound.value) {
    Howler.volume(newVolume);
  }
});

watch(() => musicStore.mainColor, (color) => {
  mainColor.value = color;
});

// Nettoyer lors du démontage
import { onUnmounted } from 'vue';
onUnmounted(() => {
  window.removeEventListener("keydown", handleKeyPress);
  window.removeEventListener("beforeunload", saveSessionNow);
  stopTrayListener?.();
  stopFadingOut();
  if (sound.value) {
    sound.value.unload();
  }
  if (fullCoverUrl) {
    URL.revokeObjectURL(fullCoverUrl);
  }
  if (interval.value) {
    clearInterval(interval.value);
  }
});
</script>

<style scoped>
/* Réglage « Halo du plein écran » coupé */
:root.no-halo .cover-bleed { display: none; }

.no-drag { -webkit-app-region: no-drag; }

.ctrl-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  color: rgba(255, 255, 255, 0.85);
  transition: background-color 0.15s ease, color 0.15s ease, transform 0.1s ease;
}
.ctrl-btn:hover:not(:disabled) { background: rgba(255, 255, 255, 0.12); color: #fff; }
.ctrl-btn:active:not(:disabled) { transform: scale(0.92); }
.ctrl-btn:disabled { opacity: 0.35; cursor: default; }
.ctrl-btn:focus-visible { outline: 2px solid rgba(255, 255, 255, 0.7); outline-offset: 1px; }
.ctrl-btn--main { width: 36px; height: 36px; color: #fff; }
.ctrl-btn.is-on { color: var(--accent); }
.ctrl-btn.is-active { background: rgba(255, 255, 255, 0.18); color: #fff; }

/* Afficheur : verre teinté par la couleur dominante de la pochette */
.lcd {
  background:
    linear-gradient(90deg, color-mix(in srgb, var(--tint) 28%, transparent), color-mix(in srgb, var(--tint) 10%, transparent)),
    rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
  transition: background 0.6s ease;
}
.lcd-time {
  position: absolute;
  bottom: 6px;
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  color: rgba(255, 255, 255, 0.55);
  opacity: 0;
  transition: opacity 0.2s ease;
}
.lcd:hover .lcd-time, .lcd:focus-within .lcd-time { opacity: 1; }

/* Barre de progression collée au bas de l'afficheur */
.lcd-progress {
  -webkit-appearance: none;
  appearance: none;
  position: absolute;
  left: 44px;
  right: 0;
  bottom: 0;
  width: calc(100% - 44px);
  height: 3px;
  margin: 0;
  background: linear-gradient(to right, var(--accent) var(--pct), rgba(255, 255, 255, 0.15) var(--pct));
  cursor: pointer;
  transition: height 0.15s ease;
}
.lcd:hover .lcd-progress { height: 5px; }
.lcd-progress:disabled { cursor: default; }
.lcd-progress::-webkit-slider-thumb { -webkit-appearance: none; width: 0; height: 0; }

/* Volume */
.volume-range {
  -webkit-appearance: none;
  appearance: none;
  height: 4px;
  border-radius: 999px;
  background: linear-gradient(to right, rgba(255, 255, 255, 0.85) var(--pct), rgba(255, 255, 255, 0.2) var(--pct));
  cursor: pointer;
}
.volume-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
  opacity: 0;
  transition: opacity 0.15s ease;
}
.volume-range:hover::-webkit-slider-thumb, .volume-range:focus-visible::-webkit-slider-thumb { opacity: 1; }

.player--top { display: flex; width: 100%; height: 100%; align-items: center; }
.player--bottom { display: flex; flex-direction: column; gap: 0.35rem; width: 100%; padding: 0.25rem 0.5rem 0.5rem; }

/* Barre de progression pleine largeur (disposition « bottom » et plein écran) */
.seek-range {
  -webkit-appearance: none;
  appearance: none;
  height: 6px;
  border-radius: 999px;
  background: linear-gradient(to right, var(--accent) var(--pct), rgba(255, 255, 255, 0.85) var(--pct));
  cursor: pointer;
}
.seek-range::-webkit-slider-thumb { -webkit-appearance: none; width: 0; height: 0; }
.seek-range:disabled { cursor: default; opacity: 0.6; }

/* Plein écran */
.fs-titlebar { -webkit-app-region: drag; position: relative; z-index: 30; }
.win-btn {
  width: 46px; height: 32px;
  display: flex; align-items: center; justify-content: center;
  color: #fff; transition: background-color 0.2s ease;
}
.win-btn:hover { background: rgba(255, 255, 255, 0.15); }
.win-btn--close:hover { background: #e81123; }
/* Couleurs animables : le changement de morceau fait un fondu entre les palettes */
@property --fs-c1 { syntax: '<color>'; inherits: true; initial-value: rgb(45, 48, 43); }
@property --fs-c2 { syntax: '<color>'; inherits: true; initial-value: rgb(187, 164, 130); }
@property --fs-c3 { syntax: '<color>'; inherits: true; initial-value: rgb(115, 109, 91); }
@property --fs-c4 { syntax: '<color>'; inherits: true; initial-value: rgb(145, 134, 109); }
@property --fs-c5 { syntax: '<color>'; inherits: true; initial-value: rgb(132, 123, 108); }

.fullscreen-player {
  transition: --fs-c1 1.4s ease, --fs-c2 1.4s ease, --fs-c3 1.4s ease, --fs-c4 1.4s ease, --fs-c5 1.4s ease;
}
/* Mêmes bulles que le design d'origine, mais alimentées par les couleurs animables */
.fullscreen-player .g1 { background: radial-gradient(circle at center, color-mix(in srgb, var(--fs-c1) 80%, transparent) 0, transparent 50%) no-repeat; }
.fullscreen-player .g2 { background: radial-gradient(circle at center, color-mix(in srgb, var(--fs-c2) 80%, transparent) 0, transparent 50%) no-repeat; }
.fullscreen-player .g3 { background: radial-gradient(circle at center, color-mix(in srgb, var(--fs-c3) 90%, transparent) 0, transparent 50%) no-repeat; }
.fullscreen-player .g4 { background: radial-gradient(circle at center, color-mix(in srgb, var(--fs-c4) 90%, transparent) 0, transparent 50%) no-repeat; }
.fullscreen-player .g5 { background: radial-gradient(circle at center, color-mix(in srgb, var(--fs-c5) 80%, transparent) 0, transparent 50%) no-repeat; }

/* Fondu de la pochette : courbe adoucie au lieu d'une rampe linéaire */
.fs-cover {
  -webkit-mask-image: linear-gradient(to right,
    #000 0%, #000 38%,
    rgba(0, 0, 0, 0.95) 46%, rgba(0, 0, 0, 0.86) 54%, rgba(0, 0, 0, 0.72) 62%,
    rgba(0, 0, 0, 0.54) 70%, rgba(0, 0, 0, 0.35) 78%, rgba(0, 0, 0, 0.18) 86%,
    rgba(0, 0, 0, 0.06) 93%, transparent 100%);
  mask-image: linear-gradient(to right,
    #000 0%, #000 38%,
    rgba(0, 0, 0, 0.95) 46%, rgba(0, 0, 0, 0.86) 54%, rgba(0, 0, 0, 0.72) 62%,
    rgba(0, 0, 0, 0.54) 70%, rgba(0, 0, 0, 0.35) 78%, rgba(0, 0, 0, 0.18) 86%,
    rgba(0, 0, 0, 0.06) 93%, transparent 100%);
}
.cover-swap-enter-active, .cover-swap-leave-active { transition: opacity 0.8s ease; }
.cover-swap-leave-active { position: absolute; inset: 0 auto 0 0; }
.cover-swap-enter-from, .cover-swap-leave-to { opacity: 0; }

/* Halo coloré au bord droit de la pochette, qui respire et dérive lentement */
.cover-bleed {
  position: absolute;
  top: -15%;
  bottom: -15%;
  right: -45%;
  width: 85%;
  background:
    radial-gradient(55% 40% at 35% 28%, color-mix(in srgb, var(--fs-c2) 70%, transparent), transparent 72%),
    radial-gradient(50% 45% at 45% 72%, color-mix(in srgb, var(--fs-c3) 65%, transparent), transparent 72%),
    radial-gradient(45% 35% at 25% 50%, color-mix(in srgb, var(--fs-c4) 60%, transparent), transparent 72%);
  filter: blur(48px) saturate(1.3);
  mix-blend-mode: screen;
  opacity: 0.8;
  pointer-events: none;
  animation: bleed-drift 18s ease-in-out infinite alternate;
}
@keyframes bleed-drift {
  0%   { transform: translate(0, -5%) scale(1);    opacity: 0.65; }
  50%  { transform: translate(4%, 3%) scale(1.08); opacity: 0.9; }
  100% { transform: translate(-2%, 6%) scale(0.96); opacity: 0.7; }
}

/* Carte flottante : s'élargit et déroule les commandes en douceur au survol */
.fs-card {
  width: min(40%, 25rem);
  transition: width 0.45s cubic-bezier(0.2, 0.8, 0.2, 1), background-color 0.3s ease, box-shadow 0.3s ease;
}
.fs-card:hover, .fs-card:focus-within {
  width: min(48%, 29rem);
  background-color: rgba(0, 0, 0, 0.42);
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.35);
}
.fs-reveal {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition: grid-template-rows 0.45s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.3s ease;
}
.fs-card:hover .fs-reveal, .fs-card:focus-within .fs-reveal { grid-template-rows: 1fr; opacity: 1; transition-delay: 0s, 0.08s; }
.fs-reveal-inner { min-height: 0; overflow: hidden; display: flex; flex-direction: column; gap: 0.25rem; }

@media (prefers-reduced-motion: reduce) {
  .cover-bleed { animation: none; }
  .fs-card, .fs-reveal, .fullscreen-player, .cover-swap-enter-active, .cover-swap-leave-active { transition: none; }
}

.fs-enter-active, .fs-leave-active { transition: opacity 0.25s ease, transform 0.25s ease; }
.fs-enter-from, .fs-leave-to { opacity: 0; transform: translateY(12px); }
@media (prefers-reduced-motion: reduce) {
  .fs-enter-active, .fs-leave-active { transition: none; }
}
</style>
