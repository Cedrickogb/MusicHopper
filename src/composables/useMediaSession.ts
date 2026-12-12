import { watch } from 'vue';
import { useMusicStore } from '@/assets/script';

interface MediaControls {
  play: () => void;
  pause: () => void;
  next: () => void;
  previous: () => void;
  seekTo: (seconds: number) => void;
}

const ACTIONS: MediaSessionAction[] = ['play', 'pause', 'previoustrack', 'nexttrack', 'seekto', 'seekbackward', 'seekforward', 'stop'];

/**
 * Relie le lecteur aux contrôles média du système : touches multimédia du clavier,
 * widget de lecture du bureau (MPRIS sous Linux, contrôles média de Windows), casque Bluetooth.
 */
export function useMediaSession(controls: MediaControls) {
  const store = useMusicStore();
  const session = typeof navigator !== 'undefined' ? navigator.mediaSession : undefined;
  if (!session) return;

  const enabled = () => store.systemSettings.mediaControls;

  const setHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
    try {
      session.setActionHandler(action, handler);
    } catch {
      // action non prise en charge par cette version de Chromium
    }
  };

  const bindHandlers = () => {
    if (!enabled()) {
      // Gestionnaires vides : les touches ne font rien (sinon Chromium mettrait l'audio en pause
      // sans que le lecteur le sache)
      for (const action of ACTIONS) setHandler(action, () => {});
      session.metadata = null;
      session.playbackState = 'none';
      return;
    }
    setHandler('play', () => controls.play());
    setHandler('pause', () => controls.pause());
    setHandler('stop', () => controls.pause());
    setHandler('nexttrack', () => controls.next());
    setHandler('previoustrack', () => controls.previous());
    setHandler('seekto', (details) => {
      if (details.seekTime != null) controls.seekTo(details.seekTime);
    });
    setHandler('seekbackward', (details) => {
      controls.seekTo(Math.max(0, store.playbackState.currentTime - (details.seekOffset || 10)));
    });
    setHandler('seekforward', (details) => {
      const end = store.playbackState.duration || Infinity;
      controls.seekTo(Math.min(end, store.playbackState.currentTime + (details.seekOffset || 10)));
    });
    updateMetadata();
    updateState();
  };

  const updateMetadata = () => {
    if (!enabled()) return;
    const track = store.activeTrack;
    if (!track?.src) {
      session.metadata = null;
      return;
    }
    // Miniature de la bibliothèque (data URL) : lisible par le système, contrairement aux URL blob:
    const thumbnail = store.tracks.find(t => t.id === track.id)?.cover || '';
    const artwork = thumbnail.startsWith('data:') ? [{ src: thumbnail, sizes: '80x80', type: 'image/jpeg' }] : [];
    session.metadata = new MediaMetadata({
      title: track.title || '',
      artist: track.artist || '',
      album: track.album || '',
      artwork,
    });
  };

  const updateState = () => {
    if (!enabled()) return;
    const { isPlaying, duration, currentTime } = store.playbackState;
    session.playbackState = store.activeTrack?.src ? (isPlaying ? 'playing' : 'paused') : 'none';
    if (duration > 0 && currentTime <= duration) {
      try {
        session.setPositionState({ duration, position: Math.max(0, currentTime), playbackRate: 1 });
      } catch {
        // position incohérente pendant un changement de morceau : ignorée
      }
    }
  };

  bindHandlers();
  watch(() => store.systemSettings.mediaControls, bindHandlers);
  watch(() => [store.activeTrack?.id, store.activeTrack?.title, store.activeTrack?.artist], updateMetadata);
  // Le système extrapole la position à partir de la vitesse : inutile de la renvoyer à chaque tick
  watch(() => [store.playbackState.isPlaying, store.playbackState.duration], updateState);
  watch(() => store.seekRequest, updateState);

  return { updateState };
}
