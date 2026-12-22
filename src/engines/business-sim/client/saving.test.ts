import { describe, expect, it, vi } from 'vitest'
import { SaveError } from '../systems/sim'
import { createSaveSession, exportText, importText, type SaveStore } from './saveSession'
import { createTabLock } from './tabLock'
import { fakeLocks, memoryStore, testPack, worldAt } from './testHelpers'

describe('save session', () => {
  it('starts fresh, then keeps the previous good save as the backup', () => {
    const { data, store } = memoryStore()
    const session = createSaveSession(testPack(), store)
    expect(session.open()).toEqual({ world: null, fromBackup: false, unreadable: false })
    session.save(worldAt(10))
    session.save(worldAt(20))
    expect([(data.main as { tick: number }).tick, (data.backup as { tick: number }).tick]).toEqual([20, 10])
  })
  it('T15 loads the backup when the main save is damaged or breaks a rule', () => {
    for (const bad of [{ nope: true }, { ...worldAt(20), wallet: -5 }]) {
      const session = createSaveSession(testPack(), memoryStore(bad, worldAt(10)).store)
      const { world, fromBackup } = session.open()
      expect([world?.tick, fromBackup]).toEqual([10, true])
    }
  })
  it('T14 will not overwrite a save another tab has made since', () => {
    const { data, store } = memoryStore(worldAt(10))
    const session = createSaveSession(testPack(), store)
    session.open()
    data.main = worldAt(500)
    expect(session.save(worldAt(30))).toBe(false)
    expect((data.main as { tick: number }).tick).toBe(500)
  })
})

describe('a save that was set aside', () => {
  const long = worldAt(500, 7)
  const short = worldAt(30, 1)
  const tickOf = (raw: unknown) => (raw as { tick: number } | null)?.tick
  const openWith = (main: unknown, backup: unknown, aside: unknown) => {
    const memory = memoryStore(main, backup, aside)
    const session = createSaveSession(testPack(), memory.store)
    return { ...memory, session, opened: session.open() }
  }

  it('comes back when it was played longer, and the other one is set aside', () => {
    const { data, session, opened } = openWith(short, null, long)
    expect(opened).toEqual({ world: long, fromBackup: false, unreadable: false })
    expect([data.main, data.aside]).toEqual([long, short])
    expect(session.save(worldAt(510, 7))).toBe(true)
    expect([tickOf(data.main), data.aside]).toEqual([510, short])
  })
  it.each([
    ['cannot be used', { ...long, wallet: -5 }],
    ['was played less', worldAt(29, 7)],
    ['was played just as long', worldAt(30, 7)],
  ])('is left alone when it %s', (_name, aside) => {
    const { data, opened } = openWith(short, worldAt(20), aside)
    expect(opened.world).toEqual(short)
    expect([data.main, data.aside]).toEqual([short, aside])
  })
  it('is used when the main save cannot be, and that one is kept', () => {
    const newer = { ...worldAt(900), zones: ['later'] }
    const { data, opened } = openWith(newer, null, long)
    expect(opened).toEqual({ world: long, fromBackup: false, unreadable: false })
    expect([data.main, data.aside]).toEqual([long, newer])
  })
  it('is used when the main save is gone, keeping the backup it replaces', () => {
    const { data, opened } = openWith(null, short, long)
    expect(opened).toEqual({ world: long, fromBackup: false, unreadable: false })
    expect([data.main, data.aside]).toEqual([long, short])
  })

  const WRITES = ['save', 'saveBackup', 'setAside'] as const
  it.each([0, 1, 2])('survives the page closing after %i of the writes', (allowed) => {
    const memory = memoryStore(short, worldAt(20), long)
    let left = allowed
    const closing: SaveStore = { ...memory.store }
    for (const name of WRITES)
      closing[name] = (value) => {
        if (left-- <= 0) throw new Error('page closed')
        return memory.store[name](value as never)
      }
    expect(() => createSaveSession(testPack(), closing).open()).toThrow('page closed')

    const next = createSaveSession(testPack(), memory.store)
    expect(next.open().world).toEqual(long)
    next.save(worldAt(510, 7))
    next.save(worldAt(520, 7))
    expect([tickOf(memory.data.main), memory.data.aside]).toEqual([520, short])
  })
  it.each(WRITES)('keeps both games when storage is too full for %s', (name) => {
    const memory = memoryStore(short, worldAt(20), long)
    let full = true
    const store: SaveStore = {
      ...memory.store,
      [name]: (value: never) => {
        if (!full) return memory.store[name](value)
        full = false
        return false
      },
    }
    const session = createSaveSession(testPack(), store)
    expect(session.open().world).toEqual(short)
    expect(session.save(worldAt(40))).toBe(true)
    expect([tickOf(memory.data.main), memory.data.aside]).toEqual([40, long])
  })

  it.each([
    ['usable', worldAt(25, 7)],
    ['made by a newer version', { ...long, zones: ['later'] }],
  ])('never replaces a game the player started over (%s)', (_name, aside) => {
    const { data, store, session } = openWith(short, null, aside)
    expect(session.replace(worldAt(0, 3))).toBe(true)
    expect(createSaveSession(testPack(), store).open().world).toEqual(worldAt(0, 3))
    // Still there for a grown-up to dig out by hand.
    expect(JSON.stringify(data.aside)).toContain(JSON.stringify(aside))
    const kept = structuredClone(data.aside)
    session.replace(worldAt(0, 4))
    expect(data.aside).toEqual(kept)
  })
  it('never replaces a restarted game, even when storage is too full to keep it', () => {
    const memory = memoryStore(short, null, worldAt(25, 7))
    const setAside = (raw: unknown) => raw === null && memory.store.setAside(raw)
    const session = createSaveSession(testPack(), { ...memory.store, setAside })
    session.open()
    session.replace(worldAt(0, 3))
    expect(createSaveSession(testPack(), memory.store).open().world).toEqual(worldAt(0, 3))
  })
  it('starting over in a tab that lost its turn changes nothing', () => {
    const aside = worldAt(25, 7)
    const { data, session } = openWith(short, null, aside)
    data.main = worldAt(400)
    expect(session.replace(worldAt(0, 3))).toBe(false)
    expect([tickOf(data.main), data.aside]).toEqual([400, aside])
  })
})

describe('save files', () => {
  it('come back exactly as they were', () => {
    const world = worldAt(300)
    expect(importText(exportText(world), testPack())).toEqual(world)
  })
  it.each([
    ['not JSON', 'hello'],
    ['another kind of file', '{"kind":"x"}'],
    ['null', 'null'],
    ['a changed balance that breaks the rules', exportText({ ...worldAt(5), wallet: -1 })],
    ['a huge file', 'x'.repeat(1_000_001)],
  ])('refuse %s', (_name, text) => {
    expect(() => importText(text, testPack())).toThrow(SaveError)
  })
})

describe('tab lock', () => {
  it('lets one tab in, and another can take over', async () => {
    const locks = fakeLocks()
    const lost = vi.fn()
    const a = createTabLock('x', lost, locks)
    const b = createTabLock('x', vi.fn(), locks)
    expect(await a.acquire()).toBe(true)
    expect(await b.acquire()).toBe(false)
    expect(await b.acquire(true)).toBe(true)
    await vi.waitFor(() => expect(lost).toHaveBeenCalledOnce())
  })
  it('can be let go and taken again, even straight away', async () => {
    const locks = fakeLocks()
    const a = createTabLock('x', vi.fn(), locks)
    const first = a.acquire()
    a.release()
    expect(await a.acquire()).toBe(true)
    await first
    a.release()
    expect(await createTabLock('x', vi.fn(), locks).acquire()).toBe(true)
  })
  it('does not get in the way where locks are missing', async () => {
    const lock = createTabLock('x', vi.fn(), null as unknown as undefined)
    expect(await lock.acquire()).toBe(true)
  })
})
