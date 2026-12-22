import { vi } from 'vitest'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import type { SceneView } from '../render/view'
import { testPackInput } from '../systems/testPack'
import { createSim } from '../systems/sim'
import type { SaveStore } from './saveSession'

export const testPack = () => loadPack(testPackInput())
export const worldAt = (ticks: number, seed = 1): World => {
  const sim = createSim(testPack(), seed)
  sim.step(ticks)
  return sim.snapshot()
}

export function memoryStore(main: unknown = null, backup: unknown = null, aside: unknown = null) {
  const data = { main, backup, aside, spare: null as unknown }
  const put = (slot: keyof typeof data) => (value: unknown) => {
    data[slot] = structuredClone(value)
    return true
  }
  const store: SaveStore = {
    load: () => data.main,
    save: put('main'),
    clear: () => void (data.main = null),
    loadBackup: () => data.backup,
    saveBackup: put('backup'),
    clearBackup: () => void (data.backup = null),
    loadAside: () => data.aside,
    setAside: put('aside'),
    loadSpare: () => data.spare,
    setSpare: put('spare'),
    reportNotSaved: () => {},
  }
  return { data, store }
}

export const fakeView = (): SceneView => ({
  draw: vi.fn(),
  play: vi.fn(),
  reset: vi.fn(),
  stats: () => ({ calls: 0, triangles: 0 }),
  dispose: vi.fn(),
})

/** Web Locks for tests: one holder per name, shared by every "tab" that uses the same object. */
export function fakeLocks(): LockManager {
  const held = new Map<string, () => void>()
  const request = async (name: string, options: LockOptions, fn: (lock: Lock | null) => unknown) => {
    await Promise.resolve()
    if (held.has(name) && !options.steal) return fn(null)
    held.get(name)?.()
    return new Promise((resolve, reject) => {
      const evict = () => reject(new DOMException('stolen', 'AbortError'))
      held.set(name, evict)
      void Promise.resolve(fn({ name, mode: 'exclusive' })).then((v) => {
        if (held.get(name) === evict) held.delete(name)
        resolve(v)
      })
    })
  }
  return { request, query: () => Promise.resolve({}) } as unknown as LockManager
}

/** Runs animation frames by hand. */
export function frames() {
  let next: FrameRequestCallback | null = null
  let time = 0
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    next = fn
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => (next = null))
  return {
    /** Advances `count` frames, `ms` apart. */
    run(count: number, ms: number) {
      for (let i = 0; i < count; i++) {
        const fn = next
        next = null
        time += ms
        fn?.(time)
      }
    },
    active: () => next !== null,
  }
}
