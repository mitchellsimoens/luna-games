import { beforeEach, describe, expect, it } from 'vitest'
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
  it('is deleted with the profile', () => {
    const profiles = createProfileRepo()
    const p = profiles.create({ name: 'A', avatar: 'cat', theme: 'cozy' })
    const store = createSlotStore('g', p.id, schema, 1)
    store.save({ n: 1 })
    store.saveBackup({ n: 1 })
    store.setAside({ old: true })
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
