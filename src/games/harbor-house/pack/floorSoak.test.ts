// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { checkInvariants, createSim, nextCommands, parseWorld, type World } from '../../../engines/business-sim/headless'
import { wealthy } from '../../../../tests/packs/run'
import { FLOORS } from './floorShapes'
import { harborHouseInput, towerPlan } from './pack'

const rich = wealthy(harborHouseInput)
const pack = { ...rich, currency: { ...rich.currency, initial: 900_000 } }

/** Each floor in a shape and style of its own, decided by the seed. */
const choicesFor = (seed: number) =>
  Object.fromEntries(FLOORS.map((n) => [`floor${n}`, { plan: (seed + n) % 4, set: (seed * 3 + n) % 6 }]))

function play(seed: number, ticks: number, from?: World): World {
  const sim = createSim(pack, seed, from)
  for (let i = 0; i < ticks; i++) {
    for (const c of nextCommands(sim.snapshot(), pack, { shoppingList: towerPlan, works: true, choices: choicesFor(seed) })) sim.enqueue(c)
    sim.step()
    const broken = checkInvariants(sim.snapshot(), pack)
    if (broken.length > 0) throw new Error(`seed ${seed}, tick ${sim.snapshot().tick}: ${broken.join('; ')}`)
  }
  return sim.snapshot()
}

describe('floors of every shape', () => {
  it.each([1, 2, 3, 4])('seed %i buys the whole tower, saves, loads and plays on', (seed) => {
    const half = play(seed, 1500)
    expect(half.zones.filter((z) => z.startsWith('floor'))).toHaveLength(FLOORS.length)
    for (const n of FLOORS) expect(half.counters[`plan.floor${n}`] ?? 0).toBe((seed + n) % 4)
    const loaded = parseWorld(JSON.parse(JSON.stringify(half)), pack)
    expect(loaded).toEqual(half)
    const end = play(seed, 1500, loaded)
    expect(end.counters['visits.done']).toBeGreaterThan(half.counters['visits.done'])
  }, 60_000)
})
