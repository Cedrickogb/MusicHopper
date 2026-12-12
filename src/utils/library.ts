// Outils partagés par les vues Albums et Artistes

export interface LibraryTrack {
  id?: string;
  src: string;
  title: string;
  artist: string;
  album: string;
  cover?: string;
  year?: number;
  duration?: number;
  track?: { no?: number | null } | string;
}

export interface Album {
  key: string;
  name: string;
  artist: string;
  cover?: string;
  year?: number;
  songs: LibraryTrack[];
}

export interface Artist {
  name: string;
  cover?: string;
  albums: Album[];
  trackCount: number;
}

const trackNo = (t: LibraryTrack) => (typeof t.track === 'object' && t.track?.no) || 0;

/** Regroupe les morceaux par album (même logique qu'avant : par nom d'album), pistes triées. */
export function groupByAlbum(tracks: LibraryTrack[]): Album[] {
  const map = new Map<string, Album>();
  for (const t of tracks) {
    const name = t.album || 'Album inconnu';
    let album = map.get(name);
    if (!album) {
      album = { key: name, name, artist: t.artist, cover: t.cover, year: t.year, songs: [] };
      map.set(name, album);
    }
    if (!album.cover && t.cover) album.cover = t.cover;
    if (!album.year && t.year) album.year = t.year;
    album.songs.push(t);
  }
  for (const album of map.values()) album.songs.sort((a, b) => trackNo(a) - trackNo(b));
  return [...map.values()];
}

/** Regroupe les albums par artiste principal de l'album. */
export function groupByArtist(albums: Album[]): Artist[] {
  const map = new Map<string, Artist>();
  for (const album of albums) {
    const name = album.artist || 'Artiste inconnu';
    let artist = map.get(name);
    if (!artist) {
      artist = { name, cover: album.cover, albums: [], trackCount: 0 };
      map.set(name, artist);
    }
    artist.albums.push(album);
    artist.trackCount += album.songs.length;
  }
  for (const a of map.values()) a.albums.sort((x, y) => (y.year || 0) - (x.year || 0));
  return [...map.values()];
}

export function formatDuration(seconds?: number): string {
  if (!seconds) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/** Durée lisible : « 52 min » ou « 3 h 12 min ». */
export function formatLongDuration(seconds: number): string {
  const total = Math.round(seconds / 60);
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export const totalDuration = (tracks: LibraryTrack[]) => tracks.reduce((sum, t) => sum + (t.duration || 0), 0);

export const plural = (n: number, word: string, pluralWord = `${word}s`) => `${n} ${n > 1 ? pluralWord : word}`;
