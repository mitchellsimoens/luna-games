// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSim, soak, TICKS_PER_SECOND } from '../../../engines/business-sim/headless'
import { loadHarborHouse, samplePlan } from './pack'

const pack = loadHarborHouse()
const MINUTE = 60 * TICKS_PER_SECOND
const policy = { shoppingList: samplePlan, works: true }

describe('Harbor House', () => {
  it('meets the opening pace with a scripted player', () => {
    for (const seed of [1, 2, 3]) {
      const at: Record<string, number> = {}
      const world = soak(pack, {
        seed,
        ticks: 12 * MINUTE,
        policy,
        onTick(w, events) {
          for (const e of events) {
            if (e.type === 'taskDone') at.firstTask ??= w.tick
            if (e.type === 'bought') at[e.upgradeId] ??= w.tick
          }
        },
      })
      // The first guest is welcomed at the desk; the stay itself is longer than this.
      expect(at.firstTask).toBeLessThan(15 * TICKS_PER_SECOND)
      expect(at.room3).toBeGreaterThan(0.5 * MINUTE)
      expect(at.room3).toBeLessThan(3 * MINUTE)
      expect(at.attendant).toBeGreaterThan(1.5 * MINUTE)
      expect(at.attendant).toBeLessThan(6 * MINUTE)
      // Every goal can be finished without outside help.
      expect(world.goalsDone).toHaveLength(pack.goals.length)
    }
  })

  it('needs the player: doing nothing loses most guests', () => {
    const w = soak(pack, { seed: 1, ticks: 5 * MINUTE, policy: { shoppingList: [], works: false } })
    expect(w.counters['visits.done'] ?? 0).toBe(0)
    expect(w.counters['visits.lost']).toBeGreaterThan(5)
  })

  it('a hired helper keeps cleaning rooms with nobody at the controls', () => {
    const w = soak(pack, { seed: 1, ticks: 4 * MINUTE, policy })
    const sim = createSim(pack, 1, { ...w, actors: w.actors.map((a) => (a.kind === 'player' ? { ...a, steer: { x: 0, y: 0 } } : a)) })
    const before = w.counters['task.cleanRoom']
    sim.step(MINUTE)
    expect(sim.snapshot().counters['task.cleanRoom']).toBeGreaterThan(before)
  })

  it('a player with no money can always recover', () => {
    const w = soak({ ...pack, currency: { ...pack.currency, initial: 0 } }, { seed: 3, ticks: 3 * MINUTE, policy })
    expect(w.counters.earned).toBeGreaterThan(100)
  })
})
