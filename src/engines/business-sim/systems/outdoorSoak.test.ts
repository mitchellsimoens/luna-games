import { describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import { TICKS_PER_SECOND, type World } from '../core/types'
import { parseWorld } from './sim'
import { soak } from './soak'
import { gardenPackInput } from './testOutdoorPack'

const FOUR_MINUTES = 4 * 60 * TICKS_PER_SECOND
const pack = loadPack(gardenPackInput())

/** Upkeep, growing and drivers who get out, all at once, with a save and load now and then. */
function session(seed: number): World {
  return soak(pack, {
    seed,
    ticks: FOUR_MINUTES,
    policy: { shoppingList: ['side', 'helper', 'annex', 'bay2'], works: true, paceTicks: 1 + (seed % 3) * 20 },
    onTick(world) {
      if (world.tick % 97 === 0) expect(parseWorld(JSON.parse(JSON.stringify(world)), pack)).toEqual(world)
    },
  })
}

describe('upkeep, growing and cars at random', () => {
  it.each([1, 6, 11, 16])('seeds from %i break no rules, and every job gets done', (from) => {
    for (let seed = from; seed < from + 5; seed++) {
      const { counters } = session(seed)
      for (const done of ['task.skim', 'task.park', 'task.plant', 'task.water', 'bloomed', 'visits.done.rider'])
        expect(counters[done], `seed ${seed} ${done}`).toBeGreaterThan(0)
    }
  }, 60_000)
})
