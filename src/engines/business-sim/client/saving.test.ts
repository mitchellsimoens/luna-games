import { describe, expect, it, vi } from 'vitest'
import { SaveError } from '../systems/sim'
import { createSaveSession, exportText, importText } from './saveSession'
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
