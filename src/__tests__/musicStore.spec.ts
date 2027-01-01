import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useMusicStore } from '@/assets/script'

const files = [
  { title: 'A', src: 'file:///music/a.mp3' },
  { title: 'B', src: 'file:///music/b.mp3' },
  { title: 'C', src: 'file:///music/sub/c.mp3' },
]

function mockElectron(savedPlaylists: any = null) {
  const savePlaylists = vi.fn().mockResolvedValue({ success: true })
  ;(window as any).electron = {
    getCachedMetadata: vi.fn().mockResolvedValue({}),
    saveCachedMetadata: vi.fn().mockResolvedValue({ success: true }),
    readFile: vi.fn().mockRejectedValue(new Error('pas de fichier en test')),
    loadPlaylists: vi.fn().mockResolvedValue(savedPlaylists),
    savePlaylists,
  }
  return { savePlaylists }
}

describe('musicStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'log').mockImplementation(() => {})
  })

  it('utilise le chemin du fichier comme id stable', async () => {
    mockElectron()
    const store = useMusicStore()
    await store.loadTracksProgressively(files)
    expect(store.tracks.map(t => t.id)).toEqual(files.map(f => f.src))
  })

  it('retrouve les playlists sauvegardées avec les ids stables', async () => {
    mockElectron([
      { id: 'favorites', name: 'Favoris', isDefault: true, dateCreated: 0, dateModified: 0,
        tracks: [{ id: 'file:///music/b.mp3', dateAdded: 0 }] },
    ])
    const store = useMusicStore()
    await store.loadTracksProgressively(files, () => store.loadPlaylistsFromStorage())
    expect(store.getPlaylistById('favorites')!.tracks.map(t => t.title)).toEqual(['B'])
  })

  it('migre les anciens ids track_<index>_<timestamp> et réécrit le fichier', async () => {
    const { savePlaylists } = mockElectron([
      { id: 'p1', name: 'Ma playlist', dateCreated: 0, dateModified: 0,
        tracks: [{ id: 'track_2_1700000000000', dateAdded: 0 }, { id: 'track_0_1700000000000', dateAdded: 0 }] },
    ])
    const store = useMusicStore()
    await store.loadTracksProgressively(files, () => store.loadPlaylistsFromStorage())
    expect(store.getPlaylistById('p1')!.tracks.map(t => t.id)).toEqual([files[2].src, files[0].src])
    const saved = savePlaylists.mock.calls.at(-1)![0]
    expect(saved.find((p: any) => p.id === 'p1').tracks.map((t: any) => t.id)).toEqual([files[2].src, files[0].src])
  })

  it("l'aléatoire ne rejoue jamais la piste en cours", () => {
    mockElectron()
    const store = useMusicStore()
    store.fetchLyricsForCurrentTrack = vi.fn() as any
    store.toggleShuffle()
    store.playTrack(files.map(f => ({ ...f, id: f.src })) as any, 0)
    for (let i = 0; i < 50; i++) {
      const before = store.activeTrackId
      store.nextTrack()
      expect(store.activeTrackId).not.toBe(before)
    }
  })

  it("« précédent » en aléatoire revient aux pistes réellement jouées", () => {
    mockElectron()
    const store = useMusicStore()
    store.fetchLyricsForCurrentTrack = vi.fn() as any
    // Tirage déterministe : 0 → 2 → 1
    vi.spyOn(Math, 'random').mockReturnValue(0.9)
    store.toggleShuffle()
    store.playTrack(files.map(f => ({ ...f, id: f.src })) as any, 0)
    store.nextTrack()
    const second = store.activeTrackId
    expect(second).toBe(2)
    store.nextTrack()
    store.prevTrack()
    expect(store.activeTrackId).toBe(second)
    store.prevTrack()
    expect(store.activeTrackId).toBe(0)
    vi.restoreAllMocks()
  })
})

describe('réglages de lecture', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'log').mockImplementation(() => {})
    ;(window as any).fetch = vi.fn().mockRejectedValue(new Error('pas de réseau en test'))
  })

  it('mémorise volume, aléatoire et répétition', () => {
    const store = useMusicStore()
    store.updatePlaybackState({ volume: 0.3 })
    store.toggleShuffle()
    store.toggleLoop()
    expect(JSON.parse(localStorage.getItem('musichopper.playbackPrefs')!)).toEqual({ volume: 0.3, shuffle: true, loop: true })
  })

  it('mémorise le fondu enchaîné et la reprise au lancement', () => {
    const store = useMusicStore()
    store.setPlaybackSetting('crossfade', 6)
    store.setPlaybackSetting('resumeOnLaunch', false)
    expect(JSON.parse(localStorage.getItem('musichopper.playbackSettings')!)).toEqual({ crossfade: 6, resumeOnLaunch: false })
  })

  it('reprend le dernier morceau, en pause, à la position mémorisée', async () => {
    mockElectron()
    const first = useMusicStore()
    await first.loadTracksProgressively(files)
    first.playTrack(first.tracks, 1)
    first.updatePlaybackState({ currentTime: 42 })
    first.saveSession()

    // Nouveau lancement
    setActivePinia(createPinia())
    const store = useMusicStore()
    await store.loadTracksProgressively(files)
    expect(store.restoreSession()).toBe(true)
    expect(store.activeTrack.title).toBe('B')
    expect(store.activeTracks.map(t => t.title)).toEqual(['A', 'B', 'C'])
    expect(store.pendingResume).toEqual({ position: 42 })
  })

  it('ne reprend rien si le réglage est coupé', async () => {
    mockElectron()
    const store = useMusicStore()
    await store.loadTracksProgressively(files)
    store.playTrack(store.tracks, 0)
    store.saveSession()
    store.setPlaybackSetting('resumeOnLaunch', false)
    expect(store.restoreSession()).toBe(false)
  })
})

describe('réglages des paroles', () => {
  const lrclib = { syncedLyrics: '[00:01.00]Bonjour', plainLyrics: 'Bonjour' }

  function mockLyricsDisk(saved: Record<string, any> = {}) {
    const disk = { ...saved }
    ;(window as any).electron = {
      getCachedLyrics: vi.fn(async (key: string) => disk[key] ?? null),
      saveCachedLyrics: vi.fn(async (key: string, data: any) => { disk[key] = data; return { success: true } }),
      getLyricsCacheInfo: vi.fn(async () => ({ count: Object.keys(disk).length })),
      clearLyricsCache: vi.fn(async () => { for (const k of Object.keys(disk)) delete disk[k]; return { success: true } }),
    }
    return disk
  }

  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'log').mockImplementation(() => {})
  })

  it('garde les paroles trouvées en ligne sur le disque', async () => {
    const disk = mockLyricsDisk()
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => lrclib })
    ;(globalThis as any).fetch = fetchMock
    const store = useMusicStore()
    const result = await store.fetchLyricsWithCache('Artiste', 'Titre')
    expect(result.isSynced).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(disk['artiste-titre'].lyrics).toBe(lrclib.syncedLyrics)
  })

  it('lit le disque avant le réseau', async () => {
    mockLyricsDisk({ 'artiste-titre': { lyrics: 'x', parsedLyrics: [], source: 'Lrclib.net (Sync)', isSynced: true } })
    const fetchMock = vi.fn()
    ;(globalThis as any).fetch = fetchMock
    const store = useMusicStore()
    expect((await store.fetchLyricsWithCache('Artiste', 'Titre')).lyrics).toBe('x')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("n'envoie rien quand la recherche en ligne est désactivée", async () => {
    mockLyricsDisk()
    const fetchMock = vi.fn()
    ;(globalThis as any).fetch = fetchMock
    const store = useMusicStore()
    store.setLyricsSetting('onlineSearch', false)
    expect(await store.fetchLyricsWithCache('Artiste', 'Titre')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(JSON.parse(localStorage.getItem('musichopper.lyricsSettings')!).onlineSearch).toBe(false)
  })

  it('« Réessayer » relance une recherche sans résultat', async () => {
    mockLyricsDisk()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({ ok: true, json: async () => lrclib })
    ;(globalThis as any).fetch = fetchMock
    const store = useMusicStore()
    expect(await store.fetchLyricsWithCache('Artiste', 'Titre')).toBeNull()
    store.forgetMissingLyrics('Artiste', 'Titre')
    expect((await store.fetchLyricsWithCache('Artiste', 'Titre')).isSynced).toBe(true)
  })
})

describe('bibliothèque', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('ajoute et retire les morceaux sans couper le morceau en cours', async () => {
    mockElectron()
    const store = useMusicStore()
    await store.loadTracksProgressively(files)
    store.playTrack(store.tracks, 1) // B
    store.addToQueue(store.tracks[2])
    await store.applyLibraryChanges({
      added: [{ title: 'D', src: 'file:///music/d.mp3' }],
      removed: ['file:///music/b.mp3', 'file:///music/sub/c.mp3'],
    })
    expect(store.tracks.map(t => t.title)).toEqual(['A', 'D'])
    expect(store.activeTrack.title).toBe('B')
    expect(store.activeTracks.map(t => t.title)).toEqual(['A', 'B'])
    expect(store.activeTrackId).toBe(1)
    expect(store.playQueue.map(t => t.title)).not.toContain('C')
    expect(store.libraryNotice).toMatchObject({ added: 1, removed: 2 })
  })

  it("n'ajoute pas deux fois un fichier déjà connu", async () => {
    mockElectron()
    const store = useMusicStore()
    await store.loadTracksProgressively(files)
    await store.applyLibraryChanges({ added: [files[0]], removed: [] })
    expect(store.tracks).toHaveLength(3)
  })

  it('« Réanalyser » applique les différences renvoyées par le dossier', async () => {
    mockElectron()
    ;(window as any).electron.rescanFolder = vi.fn().mockResolvedValue({
      added: [{ title: 'E', src: 'file:///music/e.mp3' }], removed: [], total: 4,
    })
    const store = useMusicStore()
    await store.loadTracksProgressively(files)
    const changes = await store.rescanLibrary()
    expect(changes.added).toHaveLength(1)
    expect(store.tracks.map(t => t.title)).toContain('E')
  })

  it('ajoute un dossier et ses morceaux à la bibliothèque', async () => {
    mockElectron()
    ;(window as any).electron.addMusicFolder = vi.fn().mockResolvedValue({
      folders: ['/music', '/downloads'], folder: '/downloads',
      changes: { added: [{ title: 'D', src: 'file:///downloads/d.mp3' }], removed: [], total: 4, missing: [] },
    })
    const store = useMusicStore()
    await store.loadTracksProgressively(files)
    store.setMusicFolders(['/music'])
    await store.addMusicFolder()
    expect(store.musicFolders).toEqual(['/music', '/downloads'])
    expect(store.musicFolder).toBe('/music')
    expect(store.tracks.map(t => t.src)).toContain('file:///downloads/d.mp3')
  })

  it('retire un dossier sans perdre les favoris, qui reviennent avec lui', async () => {
    mockElectron()
    ;(window as any).electron.removeMusicFolder = vi.fn().mockResolvedValue({
      folders: ['/music'],
      changes: { added: [], removed: ['file:///downloads/d.mp3'], total: 3, missing: [] },
    })
    const store = useMusicStore()
    await store.loadTracksProgressively([...files, { title: 'D', src: 'file:///downloads/d.mp3' }])
    store.setMusicFolders(['/music', '/downloads'])
    store.toggleFavorite('file:///downloads/d.mp3')
    await store.removeMusicFolder('/downloads')
    expect(store.musicFolders).toEqual(['/music'])
    expect(store.tracks.map(t => t.src)).not.toContain('file:///downloads/d.mp3')
    // La playlist garde le morceau : il revient si le dossier est rajouté
    expect(store.isTrackFavorite('file:///downloads/d.mp3')).toBe(true)

    ;(window as any).electron.addMusicFolder = vi.fn().mockResolvedValue({
      folders: ['/music', '/downloads'], folder: '/downloads',
      changes: { added: [{ title: 'D', src: 'file:///downloads/d.mp3' }], removed: [], total: 4, missing: [] },
    })
    await store.addMusicFolder()
    expect(store.tracks.map(t => t.src)).toContain('file:///downloads/d.mp3')
    expect(store.isTrackFavorite('file:///downloads/d.mp3')).toBe(true)
  })

  it('signale les dossiers introuvables sans toucher aux autres', async () => {
    mockElectron()
    ;(window as any).electron.rescanFolder = vi.fn().mockResolvedValue({
      added: [], removed: [], total: 3, missing: ['/usb'],
    })
    const store = useMusicStore()
    await store.loadTracksProgressively(files)
    store.setMusicFolders(['/music', '/usb'])
    await store.rescanLibrary()
    expect(store.missingFolders).toEqual(['/usb'])
    expect(store.tracks).toHaveLength(3)
  })
})

describe('apparence', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.className = ''
    setActivePinia(createPinia())
  })

  it('mémorise les réglages et les reporte sur <html>', () => {
    const store = useMusicStore()
    store.setAppearance('background', 'plain')
    store.setAppearance('fullscreenHalo', false)
    store.setAppearance('reduceMotion', true)
    const root = document.documentElement.classList
    expect([root.contains('bg-plain'), root.contains('bg-static'), root.contains('no-halo'), root.contains('reduce-motion')])
      .toEqual([true, false, true, true])
    expect(JSON.parse(localStorage.getItem('musichopper.appearance')!))
      .toEqual({ background: 'plain', fullscreenHalo: false, reduceMotion: true })

    store.setAppearance('background', 'static')
    expect([root.contains('bg-plain'), root.contains('bg-static')]).toEqual([false, true])
  })
})

describe('système', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('mémorise les contrôles média localement', async () => {
    ;(window as any).electron = { setSystemSetting: vi.fn() }
    const store = useMusicStore()
    await store.setSystemSetting('mediaControls', false)
    expect(localStorage.getItem('musichopper.mediaControls')).toBe('off')
    expect((window as any).electron.setSystemSetting).not.toHaveBeenCalled()
  })

  it("garde la valeur réellement appliquée par Electron", async () => {
    ;(window as any).electron = {
      setSystemSetting: vi.fn().mockResolvedValue({ value: false }),
      getSystemSettings: vi.fn().mockResolvedValue({ closeToTray: true, openAtLogin: false, support: { tray: true, openAtLogin: false, reason: 'dev' } }),
    }
    const store = useMusicStore()
    await store.loadSystemSettings()
    expect(store.systemSettings.closeToTray).toBe(true)
    expect(store.systemSupport.reason).toBe('dev')
    await store.setSystemSetting('openAtLogin', true)
    expect((window as any).electron.setSystemSetting).toHaveBeenCalledWith('openAtLogin', true)
    expect(store.systemSettings.openAtLogin).toBe(false)
  })
})

describe("file d'attente", () => {
  const five = ['A', 'B', 'C', 'D', 'E'].map(t => ({ title: t, src: `file:///music/${t}.mp3` }))

  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'log').mockImplementation(() => {})
    ;(globalThis as any).fetch = vi.fn().mockRejectedValue(new Error('hors ligne'))
  })

  it('« Lire ensuite » passe avant « À la fin de la file », puis la liste reprend où elle était', async () => {
    mockElectron()
    const store = useMusicStore()
    await store.loadTracksProgressively(five)
    store.playTrack(store.tracks, 1) // B
    store.playLater(store.tracks[4]) // E à la fin
    store.playNext(store.tracks[3])  // D ensuite
    expect(store.playQueue.map(t => t.title)).toEqual(['D', 'E'])
    expect(store.toast?.message).toContain('D')

    const order = []
    for (let i = 0; i < 3; i++) { store.nextTrack(); order.push(store.activeTrack.title) }
    // D, E, puis la liste reprend après B (et non depuis le début)
    expect(order).toEqual(['D', 'E', 'C'])
  })

  it('pendant la file, « précédent » revient au morceau de la liste', async () => {
    mockElectron()
    const store = useMusicStore()
    await store.loadTracksProgressively(five)
    store.playTrack(store.tracks, 2) // C
    store.playNext(store.tracks[0])
    store.nextTrack()
    expect(store.activeTrack.title).toBe('A')
    store.prevTrack()
    expect(store.activeTrack.title).toBe('C')
  })

  it('lance directement le morceau si rien ne joue', async () => {
    mockElectron()
    const store = useMusicStore()
    await store.loadTracksProgressively(five)
    store.playNext(store.tracks[3])
    expect(store.activeTrack.title).toBe('D')
    expect(store.playQueue).toHaveLength(0)
  })

  it('réordonne et retire par position (doublons possibles)', async () => {
    mockElectron()
    const store = useMusicStore()
    await store.loadTracksProgressively(five)
    store.playTrack(store.tracks, 0)
    store.playLater(store.tracks[1]); store.playLater(store.tracks[2]); store.playLater(store.tracks[1])
    store.moveInQueue(1, 0)
    expect(store.playQueue.map(t => t.title)).toEqual(['C', 'B', 'B'])
    store.removeFromQueueAt(2)
    expect(store.playQueue.map(t => t.title)).toEqual(['C', 'B'])
  })
})

describe('reprise au lancement et infos des morceaux', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'log').mockImplementation(() => {})
  })

  it('le morceau repris reçoit ses infos du cache, puis ses paroles sont cherchées', async () => {
    const cache = {
      'file:///music/b.mp3': { title: 'Titre B', artist: 'Artiste B', album: 'Album', duration: 200, year: 2024, track: '2', cover: null },
    }
    const setup = () => {
      mockElectron()
      ;(window as any).electron.getCachedMetadata = vi.fn().mockResolvedValue(cache)
      ;(window as any).electron.getCachedLyrics = vi.fn().mockResolvedValue(null)
      ;(window as any).electron.saveCachedLyrics = vi.fn().mockResolvedValue({ success: true })
    }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ plainLyrics: 'la la' }) })
    ;(globalThis as any).fetch = fetchMock

    // Première ouverture : on écoute B
    setup()
    const first = useMusicStore()
    await first.loadTracksProgressively(files)
    first.playTrack(first.tracks, 1)
    first.saveSession()

    // Relancement : la session est reprise avant l'application du cache (comme dans App.vue)
    setActivePinia(createPinia())
    setup()
    fetchMock.mockClear()
    const store = useMusicStore()
    await store.loadTracksProgressively(files, () => { store.restoreSession() })
    await new Promise(r => setTimeout(r, 0))

    expect(store.activeTrack.artist).toBe('Artiste B')
    expect(store.activeTrack.title).toBe('Titre B')
    expect(store.activeTracks[1].artist).toBe('Artiste B')
    expect(fetchMock).toHaveBeenCalled()
    expect(String(fetchMock.mock.calls.at(-1)?.[0])).toContain('Artiste')
    expect(store.currentLyrics?.lyrics).toBe('la la')
  })
})

describe('liste des paroles enregistrées', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.spyOn(console, 'log').mockImplementation(() => {})
  })

  it('relie chaque entrée à son morceau et place les orphelines à la fin', async () => {
    mockElectron()
    ;(window as any).electron.getLyricsCacheInfo = vi.fn().mockResolvedValue({
      count: 2,
      entries: [
        { key: 'ancien artiste-supprimé', isSynced: false, source: 'Lrclib.net' },
        { key: 'artiste b-titre b', isSynced: true, source: 'Lrclib.net (Sync)' },
      ],
    })
    const store = useMusicStore()
    store.tracks = [
      { id: 'a', src: 'a', title: 'Titre A', artist: 'Artiste A', album: '', year: 0, track: '1' },
      { id: 'b', src: 'b', title: 'Titre B', artist: 'Artiste B', album: '', year: 0, track: '2', cover: 'data:image/jpeg;base64,xx' },
    ] as any

    const entries = await store.getLyricsCacheEntries()

    expect(entries.map(e => e.title)).toEqual(['Titre B', 'ancien artiste-supprimé'])
    expect(entries[0]).toMatchObject({ artist: 'Artiste B', isSynced: true, inLibrary: true, cover: 'data:image/jpeg;base64,xx' })
    expect(entries[1]).toMatchObject({ inLibrary: false, isSynced: false, cover: null })
  })
})
