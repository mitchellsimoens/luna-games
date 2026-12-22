import { afterEach, describe, expect, it, vi } from 'vitest'
import { worldSchema, type World } from '../../src/engines/business-sim'
import { createSaveSession } from '../../src/engines/business-sim/client/saveSession'
import { testPack, worldAt } from '../../src/engines/business-sim/client/testHelpers'
import { gameSaveKey, resetStorageStateForTests, storageStatus } from '../../src/platform/storage/kv'
import { createSlotStore } from '../../src/platform/storage/slotStore'

/** The save session on the real storage code, over a localStorage that can fill up, fail or die. */

const MAIN = gameSaveKey('g', 'p')
const BACKUP = gameSaveKey('g-backup', 'p')
const ASIDE = gameSaveKey('g-unreadable', 'p')
const SPARE = gameSaveKey('g-spare', 'p')

/** Decides the fate of the nth write since the page opened. */
type Fate = (n: number, key: string) => 'ok' | 'full' | 'die'
const healthy: Fate = () => 'ok'

function fakeStorage() {
  const saved = new Map<string, string>()
  const disk = { saved, fate: healthy, quota: Infinity, writes: 0 }
  const used = () => [...saved].reduce((n, [k, v]) => n + k.length + v.length, 0)
  vi.stubGlobal('localStorage', {
    get length() {
      return saved.size
    },
    key: (i: number) => [...saved.keys()][i] ?? null,
    getItem: (k: string) => saved.get(k) ?? null,
    removeItem: (k: string) => void (disk.fate(disk.writes, k) !== 'die' && saved.delete(k)),
    setItem(k: string, text: string) {
      const fate = disk.fate(disk.writes++, k)
      const grows = k.length + text.length - (saved.has(k) ? k.length + saved.get(k)!.length : 0)
      if (fate === 'full' || (grows > 0 && used() + grows > disk.quota)) throw new DOMException('full', 'QuotaExceededError')
      // A page that has closed writes nothing more; what it still tries to do no longer matters.
      if (fate === 'ok') saved.set(k, text)
    },
  })
  return { saved, disk, used }
}

const pack = testPack()
const newer = (tick: number, seed: number) => ({ ...worldAt(tick, seed), zones: ['later'] })
const MAINS = { usable: worldAt(300, 1), unusable: newer(900, 2), missing: null }
const ASIDES = { longer: worldAt(500, 7), shorter: worldAt(100, 7), unusable: newer(400, 7), none: null }
const BACKUPS = { present: worldAt(290, 1), none: null }

function setUp(main: unknown, aside: unknown, backup: unknown) {
  const storage = fakeStorage()
  for (const [key, data] of [[MAIN, main], [ASIDE, aside], [BACKUP, backup]] as const)
    if (data) storage.saved.set(key, JSON.stringify({ schemaVersion: 1, data }))
  return storage
}

/** A new page: nothing kept in memory, storage as it was left. */
function openPage() {
  resetStorageStateForTests()
  const session = createSaveSession(pack, createSlotStore('g', 'p', worldSchema, 1))
  return { session, ...session.open() }
}
/** Every save in storage, wherever it is. */
const stored = (saved: Map<string, string>) => [...saved.values()].map((text) => (JSON.parse(text) as { data: unknown }).data)
const later = (w: World, by: number) => worldAt(w.tick + by, w.seed)
/** Opens the game, then saves three times. */
function playAWhile(): World {
  const { session, world } = openPage()
  const start = world ?? worldAt(1, 3)
  for (const by of [5, 10, 15]) session.save(later(start, by))
  return start
}

afterEach(() => {
  vi.unstubAllGlobals()
  resetStorageStateForTests()
})

const playable = (raw: unknown): raw is World => !!raw && !(raw as World).zones.includes('later')
const table = Object.keys(MAINS).flatMap((main) =>
  Object.keys(ASIDES).flatMap((aside) => Object.keys(BACKUPS).map((backup) => ({ main, aside, backup }))),
) as Array<{ main: keyof typeof MAINS; aside: keyof typeof ASIDES; backup: keyof typeof BACKUPS }>

describe.each(table)('main $main, set-aside $aside, backup $backup', ({ main, aside, backup }) => {
  const [m, a, b] = [MAINS[main], ASIDES[aside], BACKUPS[backup]]
  const best = [m, a, b].filter(playable).sort((x, y) => y.tick - x.tick)[0]

  /** Whatever went wrong, a new page finds the most-played game. */
  const check = (saved: Map<string, string>, when: string) => {
    for (const visit of ['first', 'second']) {
      const world = playAWhile()
      if (best) expect([world.seed, world.tick >= best.tick], `${when}, ${visit} visit`).toEqual([best.seed, true])
      if (!best && m) expect(stored(saved), `${when}, ${visit} visit`).toContainEqual(m)
    }
  }

  it.each<[string, (n: number) => Fate]>([
    ['one write fails', (n) => (i) => (i === n ? 'full' : 'ok')],
    ['every write from one on fails', (n) => (i) => (i >= n ? 'full' : 'ok')],
    ['the page dies before a write', (n) => (i) => (i >= n ? 'die' : 'ok')],
  ])('keeps the most-played game when %s', (_name, fate) => {
    for (let n = 0; n < 12; n++) {
      const { disk, saved } = setUp(m, a, b)
      disk.fate = fate(n)
      playAWhile()
      disk.fate = healthy
      check(saved, `write ${n}`)
    }
  })
  it.each([MAIN, BACKUP, ASIDE, SPARE])('keeps the most-played game when %s can never be written', (stuck) => {
    const { disk, saved } = setUp(m, a, b)
    const stick = () => void (disk.fate = (_n, key) => (key === stuck ? 'full' : 'ok'))
    stick()
    openPage()
    disk.fate = healthy
    if (best) expect(openPage().world?.seed).toBe(best.seed)
    stick()
    playAWhile()
    playAWhile()
    disk.fate = healthy
    check(saved, stuck)
  })
  it('keeps the most-played game when storage is nearly full', () => {
    for (const room of [0, 40, 400, 4000]) {
      const { disk, saved, used } = setUp(m, a, b)
      disk.quota = used() + room
      playAWhile()
      playAWhile()
      disk.quota = Infinity
      check(saved, `${room} to spare`)
    }
  })
  it('keeps every save when nothing goes wrong', () => {
    const { saved } = setUp(m, a, b)
    playAWhile()
    const now = stored(saved)
    for (const x of [m, a]) if (x && !playable(x)) expect(now).toContainEqual(x)
    // The main save moves on as it is played; a set-aside one stays as it was.
    for (const x of [m, a]) if (x && playable(x)) expect(now.some((y) => (y as World).seed === x.seed && (y as World).tick >= x.tick)).toBe(true)
  })
  describe.each([0, 40, 400, 4000, Infinity])('with %s characters to spare', (room) => {
    const limited = () => {
      const storage = setUp(m, a, b)
      storage.disk.quota = storage.used() + room
      return storage
    }
    /** A playable set-aside game, wherever it is and whether or not the player has given it up. */
    const holdsSetAside = (saved: Map<string, string>) =>
      stored(saved).some((x) => playable(x) && x.seed === a!.seed && x.tick >= a!.tick)
    /** Began by itself, with nothing at all to continue. */
    const fresh = !best
    /** With no main save to write over and no space, nothing new can be stored. */
    const canSave = m !== null || room >= 4000

    it.each([
      ['starting over', 0],
      ['opening a file', 40],
    ])('%s sticks and is saved', (_name, tick) => {
      const { saved } = limited()
      const { session } = openPage()
      expect(session.replace(worldAt(tick, 9))).toBe(true)
      for (const by of [10, 20, 30]) expect(session.save(worldAt(tick + by, 9))).toBe(true)
      if (playable(a) && !playable(m)) expect(holdsSetAside(saved)).toBe(true)
      if (!canSave) return
      for (let visit = 0; visit < 2; visit++) expect(openPage().world).toMatchObject({ seed: 9, tick: tick + 30 })
    })
    it('playing on is saved, except in a new game that would replace an unusable save', () => {
      const { saved } = limited()
      for (let visit = 0; visit < 3; visit++) {
        const { session, world, unreadable, kept } = openPage()
        const start = world ?? worldAt(1, 3)
        for (const by of [5, 10, 15]) expect(session.save(later(start, by))).toBe(true)
        const inPlace = stored(saved).some((x) => (x as World).tick === m?.tick && (x as World).seed === m.seed)
        if (kept) expect(inPlace).toBe(true)
        if (fresh && m && unreadable && !kept) {
          expect(JSON.parse(saved.get(MAIN)!)).toMatchObject({ data: m })
          expect(storageStatus.isHealthy()).toBe(false)
        } else if (canSave) expect(openPage().world).toMatchObject({ seed: start.seed, tick: start.tick + 15 })
      }
    })
  })
  it('never brings an old game back after starting over', () => {
    for (let n = 0; n < 8; n++) {
      const { disk, used } = setUp(m, a, b)
      disk.quota = used() + 40
      const { session } = openPage()
      const from = disk.writes
      disk.fate = (i) => (i === from + n ? 'full' : 'ok')
      session.replace(worldAt(0, 9))
      disk.fate = healthy
      disk.quota = Infinity
      session.save(worldAt(10, 9))
      session.save(worldAt(20, 9))
      expect(openPage().world).toMatchObject({ seed: 9, tick: 20 })
      expect(openPage().world).toMatchObject({ seed: 9, tick: 20 })
    }
  })
})

describe('full storage', () => {
  it('a set-aside game being played replaces a main save nobody can open, and does not claim otherwise', () => {
    const { disk, saved, used } = setUp(MAINS.unusable, ASIDES.longer, null)
    disk.quota = used()
    const { session, world, unreadable, kept } = openPage()
    expect([world, unreadable, kept]).toEqual([ASIDES.longer, false, false])
    session.save(worldAt(510, 7))
    expect(stored(saved)).not.toContainEqual(MAINS.unusable)
    expect(storageStatus.isHealthy()).toBe(true)
    expect(openPage().world).toEqual(worldAt(510, 7))
  })
  it('a new game with no place for the unusable save says it cannot save, even with plenty of space', () => {
    const { saved } = setUp(MAINS.unusable, { ...ASIDES.longer, packId: '' }, null)
    saved.set(SPARE, JSON.stringify({ schemaVersion: 1, data: { ...worldAt(200, 5), packId: '' } }))
    const before = new Map(saved)
    const { session, world, kept } = openPage()
    expect([world, kept]).toEqual([null, false])
    session.save(worldAt(10, 3))
    expect(storageStatus.isHealthy()).toBe(false)
    expect(saved).toEqual(before)
    session.replace(worldAt(0, 9))
    session.save(worldAt(10, 9))
    expect(storageStatus.isHealthy()).toBe(true)
    expect(openPage().world).toEqual(worldAt(10, 9))
  })
  it.each([
    ['a backup', null, BACKUPS.present],
    ['a set-aside game', ASIDES.longer, null],
  ])('playing on from %s is saved even when it is bigger than the unusable save it replaces', (_name, aside, backup) => {
    const { disk, used } = setUp(newer(1, 2), aside, backup)
    disk.quota = used()
    const start = playAWhile()
    expect(start).toEqual(aside ?? backup)
    expect(openPage().world).toEqual(later(start, 15))
  })
  it('keeps the backup while the main save has never reached storage, even when reopened in the same page', () => {
    const { disk } = setUp(null, null, null)
    disk.fate = (_n, key) => (key === MAIN ? 'full' : 'ok')
    const store = createSlotStore('g', 'p', worldSchema, 1)
    for (const tick of [10, 20]) {
      const session = createSaveSession(pack, store)
      session.open()
      session.save(worldAt(tick, 3))
      session.save(worldAt(tick + 5, 3))
    }
    disk.fate = healthy
    expect(openPage().world?.seed).toBe(3)
  })
  it('a file bigger than the unusable save may use the space of the backup', () => {
    const { disk, used } = setUp(newer(1, 2), null, BACKUPS.present)
    disk.quota = used()
    openPage().session.replace(worldAt(290, 9))
    expect(openPage().world).toEqual(worldAt(290, 9))
  })
  it('a new game waits for space instead of replacing a save it cannot open', () => {
    const { disk, saved, used } = setUp(MAINS.unusable, null, null)
    disk.quota = used()
    const before = new Map(saved)
    const { session } = openPage()
    session.save(worldAt(10, 3))
    session.save(worldAt(20, 3))
    expect(saved).toEqual(before)
    expect(storageStatus.isHealthy()).toBe(false)
    // Saving starts by itself once there is space.
    disk.quota = Infinity
    session.save(worldAt(30, 3))
    expect(storageStatus.isHealthy()).toBe(true)
    expect(saved.get(MAIN)).toContain('"tick":30')
    expect(stored(saved)).toContainEqual(MAINS.unusable)
  })
  it('an unusable save never takes the place of a playable game the player gave up', () => {
    const { disk, saved, used } = setUp(MAINS.unusable, { ...ASIDES.longer, packId: '' }, null)
    disk.quota = used() + 40
    const { session } = openPage()
    session.save(worldAt(10, 3))
    session.replace(worldAt(0, 9))
    session.save(worldAt(10, 9))
    expect(stored(saved)).toContainEqual({ ...ASIDES.longer, packId: '' })
    expect(openPage().world).toMatchObject({ seed: 9, tick: 10 })
  })
  it('a swap first moves a game that is still waiting in the backup', () => {
    // Left by an earlier swap whose last write failed; since then the spare became playable.
    const { saved } = setUp(worldAt(60, 7), worldAt(50, 7), worldAt(30, 1))
    saved.set(SPARE, JSON.stringify({ schemaVersion: 1, data: worldAt(500, 5) }))
    expect(openPage().world?.seed).toBe(5)
    expect(stored(saved)).toContainEqual(worldAt(30, 1))
    expect(stored(saved)).toContainEqual(worldAt(60, 7))
  })
  it('only says an unusable save was kept when it was', () => {
    const { disk, used } = setUp(MAINS.unusable, null, null)
    disk.quota = used()
    expect(openPage()).toMatchObject({ world: null, unreadable: true, kept: false })
    disk.quota = Infinity
    expect(openPage()).toMatchObject({ world: null, unreadable: true, kept: true })
  })
  it('holds on to the backup until the other game it contains is stored', () => {
    const { disk, saved } = setUp(null, ASIDES.longer, BACKUPS.present)
    disk.fate = (_n, key) => (key === MAIN || key === BACKUP ? 'ok' : 'full')
    const { session } = openPage()
    session.save(worldAt(510, 7))
    session.save(worldAt(520, 7))
    expect(stored(saved)).toContainEqual(BACKUPS.present)
  })
  it('does not bring back a longer game that was left behind for this one', () => {
    setUp(worldAt(60, 7), worldAt(25, 7), worldAt(300, 1))
    expect(openPage().world?.seed).toBe(7)
    expect(openPage().world?.seed).toBe(7)
  })
  it('starting over also gives up a main save that finds a place only then', () => {
    const { disk, saved } = setUp(MAINS.unusable, null, null)
    disk.fate = () => 'full'
    const { session } = openPage()
    disk.fate = healthy
    session.replace(worldAt(0, 9))
    expect(stored(saved)).toContainEqual({ ...MAINS.unusable, packId: '' })
    expect(stored(saved)).not.toContainEqual(MAINS.unusable)
  })
  it('starting over keeps the set-aside save', () => {
    const { disk, saved, used } = setUp(MAINS.usable, ASIDES.shorter, BACKUPS.present)
    disk.quota = used()
    openPage().session.replace(worldAt(0, 9))
    const kept = JSON.parse(saved.get(ASIDE)!) as { data: World }
    expect({ ...kept.data, packId: 'test' }).toEqual(ASIDES.shorter)
    expect(openPage().world?.seed).toBe(9)
  })
})
