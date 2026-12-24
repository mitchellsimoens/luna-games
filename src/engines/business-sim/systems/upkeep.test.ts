import { describe, expect, it } from 'vitest'
import type { PackInput } from '../content/schema'
import { loadPack } from '../content/validate'
import { needsUpkeep } from '../core/outdoors'
import type { World } from '../core/types'
import { levelPackInput } from './levelPack'
import { parseWorld } from './sim'
import { kit, openTaskOf, play } from './testKit'
import { outdoorPackInput } from './testOutdoorPack'
import { testPackInput } from './testPack'

/** Nobody arrives unless a test asks for it. */
const quiet = (change: (p: PackInput) => void = () => {}) => {
  const input = outdoorPackInput()
  input.arrivals.firstTick = 1_000_000
  change(input)
  return kit(input)
}
const skim = (w: World) => openTaskOf(w, 'skim')
const bay = (p: PackInput) => p.facilities.find((f) => f.id === 'bay1')!
const park = (k: ReturnType<typeof kit>) => k.put('player', { x: 8, y: 4 })

describe('upkeep', () => {
  it('asks for its job 75 to 125% of the gap after the last time', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const input = outdoorPackInput()
      input.arrivals.firstTick = 1_000_000
      const k = kit(input, seed)
      expect(k.run(400, (w) => skim(w) !== undefined)).toBe(true)
      expect(k.world().tick).toBeGreaterThanOrEqual(150)
      expect(k.world().tick).toBeLessThanOrEqual(252)
      expect(skim(k.world())!.key).toBe('upkeep:bay1')
      expect(needsUpkeep(k.world(), 'bay1')).toBe(true)
      k.sim.enqueue({ type: 'goToTask', taskId: skim(k.world())!.id })
      expect(k.run(300, (w) => !skim(w))).toBe(true)
      expect(needsUpkeep(k.world(), 'bay1')).toBe(false)
      park(k)
      const done = k.world().tick
      expect(k.run(400, (w) => skim(w) !== undefined)).toBe(true)
      expect(k.world().tick - done).toBeGreaterThanOrEqual(150)
      expect(k.world().tick - done).toBeLessThanOrEqual(252)
    }
  })

  const bayPlace = (w: World) => w.facilities.find((f) => f.id === 'bay1')!.slots[0]

  it.each([true, false])('closes its places while it waits only when told to (%s)', (closes) => {
    const k = quiet((p) => {
      bay(p).upkeep!.closes = closes
      p.arrivals = { everyTicks: 5000, firstTick: 5, maxCustomers: 1 }
    })
    park(k)
    k.run(1)
    k.edit((w) => void (w.counters['upkeep.bay1'] = w.tick))
    k.run(200)
    expect(skim(k.world())).toBeDefined()
    expect(k.world().visits).toHaveLength(1)
    expect(bayPlace(k.world())).toBe(closes ? 'free' : 'reserved')
  })

  it('lets whoever is already there stay', () => {
    const k = quiet((p) => void (p.arrivals = { everyTicks: 5000, firstTick: 1, maxCustomers: 1 }))
    park(k)
    expect(k.run(300, (w) => bayPlace(w) === 'reserved')).toBe(true)
    k.edit((w) => void (w.counters['upkeep.bay1'] = w.tick))
    k.run(100)
    expect(skim(k.world())).toBeDefined()
    expect(k.world().visits[0].slot?.facilityId).toBe('bay1')
    expect(bayPlace(k.world())).toBe('reserved')
  })

  it('starts its clock only once unlocked', () => {
    const k = quiet((p) => {
      Object.assign(bay(p), { upkeep: undefined })
      p.facilities.find((f) => f.id === 'bay2')!.upkeep = { task: 'skim', everyTicks: 100, closes: false }
      p.currency.initial = 200
    })
    k.run(300)
    expect(skim(k.world())).toBeUndefined()
    expect(k.world().counters['upkeep.bay2']).toBeUndefined()
    k.sim.enqueue({ type: 'buy', upgradeId: 'annex', level: 0 })
    k.sim.enqueue({ type: 'buy', upgradeId: 'bay2', level: 0 })
    k.run(1)
    expect(k.world().counters['upkeep.bay2']).toBeGreaterThan(k.world().tick)
  })

  it('is done by a helper, and survives a save while waiting', () => {
    const k = quiet()
    k.sim.enqueue({ type: 'buy', upgradeId: 'helper', level: 0 })
    k.run(400, (w) => skim(w) !== undefined)
    const pack = loadPack(outdoorPackInput())
    expect(parseWorld(JSON.parse(JSON.stringify(k.world())), pack)).toEqual(k.world())
    expect(k.run(400, (w) => !skim(w))).toBe(true)
    expect(k.world().counters['task.skim']).toBe(1)
  })

  it('works upstairs too, done by the scripted player', () => {
    const input = levelPackInput()
    input.player.skills.push('tidy')
    input.tasks.push({ id: 'skim', label: 'Skim', icon: 'K', skill: 'tidy', ticks: 20, priority: 6 })
    input.facilities.find((f) => f.id === 'bay2')!.upkeep = { task: 'skim', everyTicks: 200, closes: true }
    const world = play(loadPack(input), { ticks: 2400, shoppingList: ['upper'] })
    expect(world.counters['task.skim']).toBeGreaterThan(1)
  })

  it('leaves a pack without it exactly as before', () => {
    const plain = play(loadPack(testPackInput()), { ticks: 1500, shoppingList: ['helper'] })
    const input = testPackInput()
    input.tasks.push({ id: 'skim', label: 'Skim', icon: 'K', skill: 'reset', ticks: 20, priority: 3 })
    input.facilities.find((f) => f.id === 'bay2')!.upkeep = { task: 'skim', everyTicks: 100, closes: true }
    const locked = play(loadPack(input), { ticks: 1500, shoppingList: ['helper'] })
    expect(locked).toEqual(plain)
  })
})
