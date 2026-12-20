import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import {
  PROFILES_KEY,
  gameSaveKey,
  readVersioned,
  removeKey,
  resetStorageStateForTests,
  storageStatus,
  writeVersioned,
} from './kv'
import { createProfileRepo } from './profileRepo'
import { InvalidDataError } from './schemas'
import { createGameSaveRepo } from './gameSaveRepo'

const keysWithPrefix = (p: string) =>
  Object.keys(localStorage).filter((k) => k.startsWith(p))

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})
afterEach(() => vi.restoreAllMocks())

describe('profile repo', () => {
  it('round-trips CRUD', () => {
    const repo = createProfileRepo()
    expect(repo.list()).toEqual([])
    const p = repo.create({ name: 'Luna', avatar: 'cat', theme: 'cozy' })
    expect(p.totalScore).toBe(0)
    expect(p.id).toMatch(/[0-9a-f-]{36}/)
    expect(repo.get(p.id)).toEqual(p)
    const u = repo.update(p.id, { theme: 'night', totalScore: 40 })
    expect(u).toEqual({ ...p, theme: 'night', totalScore: 40 })
    expect(createProfileRepo().list()).toEqual([u])
    repo.remove(p.id)
    expect(repo.list()).toEqual([])
    expect(repo.get(p.id)).toBeNull()
  })

  it('remove clears that profile\'s game saves only', () => {
    const repo = createProfileRepo()
    const a = repo.create({ name: 'A', avatar: 'cat', theme: 'cozy' })
    const b = repo.create({ name: 'B', avatar: 'dog', theme: 'candy' })
    localStorage.setItem(gameSaveKey('hide-seek', a.id), 'x')
    localStorage.setItem(gameSaveKey('other', a.id), 'x')
    localStorage.setItem(gameSaveKey('hide-seek', b.id), 'x')
    repo.remove(a.id)
    expect(keysWithPrefix('luna.v1.game.')).toEqual([gameSaveKey('hide-seek', b.id)])
  })

  it('corrupt JSON -> [] and backup kept', () => {
    localStorage.setItem(PROFILES_KEY, '{not json')
    expect(createProfileRepo().list()).toEqual([])
    const [bk] = keysWithPrefix(`${PROFILES_KEY}.corrupt-`)
    expect(localStorage.getItem(bk)).toBe('{not json')
    expect(localStorage.getItem(PROFILES_KEY)).toBeNull()
  })

  it('schema-invalid data is treated as corrupt', () => {
    localStorage.setItem(PROFILES_KEY, JSON.stringify({ schemaVersion: 1, data: [{ id: 1 }] }))
    expect(createProfileRepo().list()).toEqual([])
    expect(keysWithPrefix(`${PROFILES_KEY}.corrupt-`)).toHaveLength(1)
  })

  it('quota error does not throw; play continues in memory', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    const repo = createProfileRepo()
    const p = repo.create({ name: 'Luna', avatar: 'cat', theme: 'cozy' })
    expect(repo.get(p.id)).toEqual(p)
    expect(() => repo.update(p.id, { totalScore: 5 })).not.toThrow()
    expect(repo.get(p.id)?.totalScore).toBe(5)
    expect(() => repo.remove(p.id)).not.toThrow()
  })
})

describe('versioned kv', () => {
  const schema = z.object({ n: z.number() })

  it('migrates v0 and rewrites as current', () => {
    localStorage.setItem('k', JSON.stringify({ schemaVersion: 0, data: { count: 3 } }))
    const out = readVersioned('k', schema, 1, {
      0: (old) => ({ n: (old as { count: number }).count }),
    })
    expect(out).toEqual({ n: 3 })
    expect(JSON.parse(localStorage.getItem('k')!)).toEqual({ schemaVersion: 1, data: { n: 3 } })
  })

  it('missing key -> null without backup', () => {
    expect(readVersioned('nope', schema, 1)).toBeNull()
    expect(keysWithPrefix('nope.corrupt-')).toHaveLength(0)
  })

  it('quota -> {ok:false,reason:quota} and storageStatus emits false', () => {
    const seen: boolean[] = []
    const off = storageStatus.subscribe((ok) => seen.push(ok))
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(writeVersioned('k', 1, { n: 1 })).toEqual({ ok: false, reason: 'quota' })
    expect(seen).toContain(false)
    off()
  })

  it('other write failure -> unavailable', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('disabled')
    })
    expect(writeVersioned('k', 1, { n: 1 })).toEqual({ ok: false, reason: 'unavailable' })
  })

  it('read when getItem throws -> null', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('disabled')
    })
    expect(readVersioned('k', schema, 1)).toBeNull()
  })
})

describe('game save repo', () => {
  const schema = z.object({ xp: z.number() })

  it('save/load/clear, namespaced per game+profile', () => {
    const repo = createGameSaveRepo('hide-seek', schema, 1)
    expect(repo.load('p1')).toBeNull()
    repo.save('p1', { xp: 5 })
    expect(repo.load('p1')).toEqual({ xp: 5 })
    expect(repo.load('p2')).toBeNull()
    expect(localStorage.getItem(gameSaveKey('hide-seek', 'p1'))).not.toBeNull()
    repo.clear('p1')
    expect(repo.load('p1')).toBeNull()
  })

  it('does not throw on quota and keeps data in memory', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    const repo = createGameSaveRepo('hide-seek', schema, 1)
    expect(() => repo.save('p1', { xp: 1 })).not.toThrow()
    expect(repo.load('p1')).toEqual({ xp: 1 })
  })

  it('corrupt save is backed up and load returns null', () => {
    localStorage.setItem(gameSaveKey('hide-seek', 'p1'), 'garbage')
    expect(createGameSaveRepo('hide-seek', schema, 1).load('p1')).toBeNull()
    expect(keysWithPrefix(`${gameSaveKey('hide-seek', 'p1')}.corrupt-`)).toHaveLength(1)
  })
})

describe('review fixes', () => {
  const schema = z.object({ n: z.number() })
  const failSet = (only?: string) =>
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string) {
      if (only === undefined || k === only) throw new DOMException('full', 'QuotaExceededError')
    })

  it('invalid update is refused; stored list unchanged and readable', () => {
    const repo = createProfileRepo()
    const p = repo.create({ name: 'Luna', avatar: 'cat', theme: 'cozy' })
    expect(() => repo.update(p.id, { totalScore: NaN })).toThrow(InvalidDataError)
    expect(repo.list()).toEqual([p])
    expect(keysWithPrefix(`${PROFILES_KEY}.corrupt-`)).toHaveLength(0)
  })

  it('undefined patch keys are stripped', () => {
    const repo = createProfileRepo()
    const p = repo.create({ name: 'Luna', avatar: 'cat', theme: 'cozy' })
    const u = repo.update(p.id, { name: undefined, totalScore: 3 })
    expect(u).toEqual({ ...p, totalScore: 3 })
    expect(repo.list()).toEqual([u])
  })

  it('invalid game save is refused, previous kept', () => {
    const repo = createGameSaveRepo('g', schema, 1)
    repo.save('p', { n: 1 })
    expect(() => repo.save('p', { n: NaN })).toThrow(InvalidDataError)
    expect(repo.load('p')).toEqual({ n: 1 })
  })

  it('corrupt read with failing backup write leaves original in place', () => {
    localStorage.setItem('k', 'garbage')
    failSet()
    expect(readVersioned('k', schema, 1)).toBeNull()
    expect(localStorage.getItem('k')).toBe('garbage')
  })

  it('flags recovered corruption only when the data was backed up', () => {
    expect(storageStatus.hasRecoveredCorrupt()).toBe(false)
    const seen: boolean[] = []
    const off = storageStatus.subscribeRecoveredCorrupt(() => seen.push(storageStatus.hasRecoveredCorrupt()))
    localStorage.setItem('k', 'garbage')
    failSet()
    readVersioned('k', schema, 1)
    expect(storageStatus.hasRecoveredCorrupt()).toBe(false) // nothing was set aside
    vi.restoreAllMocks()
    readVersioned('k', schema, 1)
    expect(storageStatus.hasRecoveredCorrupt()).toBe(true)
    storageStatus.acknowledgeRecoveredCorrupt()
    expect(storageStatus.hasRecoveredCorrupt()).toBe(false)
    expect(seen).toEqual([true, false])
    off()
  })

  it('health stays false until every failed key is persisted', () => {
    const seen: boolean[] = []
    const off = storageStatus.subscribe((ok) => seen.push(ok))
    const spy = failSet('A')
    writeVersioned('A', 1, { n: 1 })
    writeVersioned('B', 1, { n: 2 })
    expect(seen).toEqual([false])
    expect(storageStatus.isHealthy()).toBe(false)
    spy.mockRestore()
    writeVersioned('A', 1, { n: 1 })
    expect(seen).toEqual([false, true])
    expect(storageStatus.isHealthy()).toBe(true)
    off()
  })

  it('newer schemaVersion is left in place and protected from overwrite', () => {
    const raw = JSON.stringify({ schemaVersion: 9, data: { n: 1 } })
    localStorage.setItem('k', raw)
    expect(readVersioned('k', schema, 1)).toBeNull()
    expect(localStorage.getItem('k')).toBe(raw)
    expect(keysWithPrefix('k.corrupt-')).toHaveLength(0)
    expect(writeVersioned('k', 1, { n: 2 }).ok).toBe(false)
    expect(localStorage.getItem('k')).toBe(raw)
    expect(readVersioned('k', schema, 1)).toEqual({ n: 2 }) // in-memory this session
    removeKey('k')
    expect(localStorage.getItem('k')).toBe(raw)
  })

  it('unserializable data -> unavailable, no throw', () => {
    const cyc: Record<string, unknown> = {}
    cyc.self = cyc
    expect(writeVersioned('k', 1, cyc)).toEqual({ ok: false, reason: 'unavailable' })
  })
})
