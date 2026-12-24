// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { run, wealthy } from '../../../../tests/packs/run'
import {
  buildGrid,
  checkInvariants,
  createSim,
  distanceField,
  nextCommands,
  parseWorld,
  type World,
} from '../../../engines/business-sim/headless'
import { harborHouseInput, loadHarborHouse, samplePlan } from './pack'

const pack = loadHarborHouse()
const MINUTE = 1200
const SECTIONS = ['garden', 'pool', 'entrance']
const HIRES = [
  ['gardener', 'task.waterFlowers'],
  ['poolHelper', 'task.skimPool'],
  ['valet', 'task.parkCar'],
] as const

const upgrade = (id: string) => pack.upgrades.find((u) => u.id === id)!
const place = (id: string) => pack.facilities.find((f) => f.id === id)!
const rich = () => wealthy(harborHouseInput)

describe('the outside of the hotel', () => {
  it('is three sections, each sold by itself', () => {
    for (const id of SECTIONS) {
      expect(pack.map.sections.map((s) => s.id)).toContain(id)
      expect(upgrade(id).effects).toContainEqual({ kind: 'openZone', zone: id })
    }
    expect(upgrade('garden').requires.upgrades).toEqual([])
    expect(upgrade('pool').requires.upgrades).toContain('restaurant')
    expect(upgrade('entrance').requires.upgrades).toContain('garden')
    expect(upgrade('garden').costs[0]).toBeLessThan(upgrade('pool').costs[0])
  })

  it('has four flower beds that do not look alike, and they add at most a quarter to payments', () => {
    const beds = pack.facilities.filter((f) => f.grows)
    expect(beds).toHaveLength(4)
    expect(new Set(beds.map((f) => f.prop)).size).toBe(4)
    expect(beds.reduce((n, f) => n + f.grows!.bonus, 0)).toBeLessThanOrEqual(25)
  })

  it.each(HIRES)('lets her hire the %s only after she has done the job herself', (id, counter) => {
    const u = upgrade(id)
    expect(u.requires.counters[counter]).toBeGreaterThanOrEqual(3)
    expect(u.effects).toContainEqual(expect.objectContaining({ kind: 'hire' }))
    expect(pack.goals).toContainEqual(expect.objectContaining({ counter: `buy.${id}`, target: 1 }))
  })

  it('asks for flowers, blooms, a clean pool and parked cars in goals after the older ones', () => {
    const at = pack.goals.findIndex((g) => g.id === 'garden')
    expect(at).toBeGreaterThan(pack.goals.findIndex((g) => g.id === 'decorate5'))
    expect(pack.goals.slice(at, at + 10).map((g) => [g.counter, g.target])).toEqual(
      expect.arrayContaining([
        ['bloomed', 1],
        ['bloomed', 10],
        ['task.skimPool', 10],
        ['task.parkCar', 10],
      ]),
    )
    const endless = pack.endlessGoals.slice(-3)
    expect(endless.map((g) => g.needs)).toEqual([['garden'], ['pool'], ['entrance']])
    expect(pack.endlessLap).toBe(10)
  })

  it('leaves the front entrance walkable, and every outdoor tile reachable in any order of buying', () => {
    for (const open of [
      ['garden'],
      ['garden', 'entrance'],
      ['restaurant', 'pool'],
      ['restaurant', 'pool', 'garden', 'entrance'],
    ]) {
      const grid = buildGrid(pack, open)
      const field = distanceField(grid, pack.map.entrance)
      for (const f of pack.facilities.filter((x) => x.grows || x.upkeep))
        if (
          open.includes(
            pack.map.sections.find(
              (s) => s.id === (f.grows || f.id === 'fountain' ? 'garden' : 'pool'),
            )!.id,
          )
        )
          expect(
            field[f.work.y * grid.width + f.work.x],
            `${f.id} with ${open}`,
          ).toBeGreaterThanOrEqual(0)
    }
    expect(place('frontDoor').solid).toBe(false)
  })
})

/** Everything bought, then played for a while. */
const outsideBought = (ticks: number, seed = 1): World =>
  run({ p: rich(), ticks, seed, buy: [...samplePlan] })

describe('playing with everything outside', () => {
  it('blooms flowers, skims the pool, parks cars, and breaks nothing', () => {
    const w = outsideBought(10 * MINUTE)
    for (const counter of ['bloomed', 'task.skimPool', 'task.parkCar', 'task.sweepFountain'])
      expect(w.counters[counter], counter).toBeGreaterThan(0)
    expect(checkInvariants(w, rich())).toEqual([])
    expect(parseWorld(JSON.parse(JSON.stringify(w)), rich())).toEqual(w)
  }, 30_000)

  it('brings guests by car who walk in, stay and are counted', () => {
    const p = rich()
    const sim = createSim(p, 2, outsideBought(MINUTE, 2))
    const drivers = new Set<string>()
    const paid = new Set<string>()
    for (let i = 0; i < 6 * MINUTE; i++) {
      for (const c of nextCommands(sim.snapshot(), p, { shoppingList: [], works: true }))
        sim.enqueue(c)
      sim.step()
      for (const v of sim.snapshot().visits) {
        if (v.archetype !== 'driver') continue
        drivers.add(v.id)
        if (
          v.stage >
          p.archetypes.find((a) => a.id === 'driver')!.stages.findIndex((s) => s.id === 'pay')
        )
          paid.add(v.id)
      }
    }
    expect(drivers.size).toBeGreaterThan(3)
    expect(paid.size).toBeGreaterThan(1)
  }, 30_000)

  it('offers a swim only while the pool is clean, and nobody waits for one', () => {
    const p = rich()
    const sim = createSim(p, 3, outsideBought(2 * MINUTE, 3))
    let swims = 0
    const before = new Map<string, number>()
    for (let i = 0; i < 10 * MINUTE; i++) {
      for (const c of nextCommands(sim.snapshot(), p, { shoppingList: [], works: true }))
        sim.enqueue(c)
      sim.step()
      const w = sim.snapshot()
      const dirty = w.tasks.some((t) => t.key === 'upkeep:pool')
      for (const v of w.visits) {
        const stage = p.archetypes.find((a) => a.id === v.archetype)!.stages[v.stage]
        if (stage?.id !== 'swim-walk' || before.get(v.id) === v.stage) continue
        swims++
        expect(dirty).toBe(false)
        before.set(v.id, v.stage)
      }
      expect(
        w.visits.some(
          (v) => p.archetypes.find((a) => a.id === v.archetype)!.stages[v.stage]?.id === 'swim',
        ),
      ).toBe(false)
    }
    expect(swims).toBeGreaterThan(0)
  }, 60_000)

  it('changes nothing for somebody who buys nothing outside', () => {
    const inside = samplePlan.filter((id) => ![...SECTIONS, ...HIRES.map(([h]) => h)].includes(id))
    const w = run({ p: rich(), ticks: 3 * MINUTE, buy: inside })
    expect(w.visits.every((v) => v.archetype !== 'driver')).toBe(true)
    expect(
      Object.keys(w.counters).filter((c) => /^(grow|upkeep|onFoot|car|nextSpawn\.driver)/.test(c)),
    ).toEqual([])
  })
})
