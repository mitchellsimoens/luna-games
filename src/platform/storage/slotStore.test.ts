import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { bankOnce } from '../games/bankOnce'
import { gameSaveKey, resetStorageStateForTests, storageStatus } from './kv'
import { createProfileRepo } from './profileRepo'
import { createSlotStore } from './slotStore'

const schema = z.object({ n: z.number() })

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

afterEach(() => vi.restoreAllMocks())

describe('createSlotStore', () => {
  it('keeps the save and its backup apart', () => {
    const store = createSlotStore('g', 'p', schema, 1)
    store.save({ n: 2 })
    store.saveBackup({ n: 1 })
    expect([store.load(), store.loadBackup()]).toEqual([{ n: 2 }, { n: 1 }])
  })
  it('does not claim progress was lost when the backup is good', () => {
    const store = createSlotStore('g', 'p', schema, 1)
    store.saveBackup({ n: 1 })
    localStorage.setItem(gameSaveKey('g', 'p'), 'garbage')
    expect(store.load()).toBeNull()
    expect(storageStatus.hasRecoveredCorrupt()).toBe(true)
    expect(store.loadBackup()).toEqual({ n: 1 })
    expect(storageStatus.hasRecoveredCorrupt()).toBe(false)
  })
  it('gives back what was set aside, whatever its shape', () => {
    const store = createSlotStore('g', 'p', schema, 1)
    expect(store.loadAside()).toBeNull()
    expect(store.setAside({ old: true })).toBe(true)
    expect(store.loadAside()).toEqual({ old: true })
  })
  it('keeps what was set aside when a newer one does not fit', () => {
    const store = createSlotStore('g', 'p', schema, 1)
    store.setAside({ n: 1 })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(store.setAside({ n: 2 })).toBe(false)
    expect(store.loadAside()).toEqual({ n: 1 })
    expect(storageStatus.isHealthy()).toBe(false)
    expect(store.setAside(null)).toBe(true)
    expect(store.loadAside()).toBeNull()
  })
  it('says when a save did not reach storage', () => {
    const store = createSlotStore('g', 'p', schema, 1)
    expect([store.save({ n: 1 }), store.saveBackup({ n: 1 })]).toEqual([true, true])
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect([store.save({ n: 2 }), store.saveBackup({ n: 2 }), store.setAside({ n: 2 })]).toEqual([false, false, false])
  })
  it('is deleted with the profile', () => {
    const profiles = createProfileRepo()
    const p = profiles.create({ name: 'A', avatar: 'cat', theme: 'cozy' })
    const store = createSlotStore('g', p.id, schema, 1)
    store.save({ n: 1 })
    store.saveBackup({ n: 1 })
    store.setAside({ old: true })
    store.setSpare({ old: true })
    bankOnce('g', p.id, 'goal')
    profiles.remove(p.id)
    expect(Object.keys(localStorage).filter((k) => k.endsWith(p.id))).toEqual([])
  })
})

describe('bankOnce', () => {
  it('pays each receipt once per player and game', () => {
    expect(bankOnce('g', 'p', 'a')).toBe(true)
    expect(bankOnce('g', 'p', 'a')).toBe(false)
    expect(bankOnce('g', 'q', 'a')).toBe(true)
    expect(bankOnce('h', 'p', 'a')).toBe(true)
  })
})
