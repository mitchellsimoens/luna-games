// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { PackInput } from '../content/schema'
import { loadPack } from '../content/validate'
import { hashState } from '../core/hash'
import type { SimEvent, World } from '../core/types'
import { createNav, type Ctx } from './context'
import { endlessNow, goalNow, updateEndless } from './endless'
import { createSim, parseWorld } from './sim'
import { kit } from './testKit'
import { testPackInput } from './testPack'
import { worldSchema } from './worldSchema'

type Endless = NonNullable<PackInput['endlessGoals']>[number]
const goal = (id: string, counter: string, over: Partial<Endless> = {}): Endless => ({
  id, label: `${id} {n} times`, counter, target: 2, grow: 1, most: 4, reward: 5, ...over,
})
const THREE = [goal('serve', 'visits.done'), goal('walk', 'moved'), goal('earn', 'earned')]

const packWith = (endlessGoals: Endless[] = THREE) => loadPack({ ...testPackInput(), endlessGoals })
type TestPack = ReturnType<typeof packWith>

/** A world with every handmade goal behind it. */
function finished(pack: TestPack, seed = 1): World {
  const world = structuredClone(createSim(pack, seed).snapshot())
  world.goalsDone = pack.goals.map((g) => g.id)
  return world
}
/** Runs only the endless goals on the world, changing it, and returns what happened. */
function update(world: World, pack: TestPack): SimEvent[] {
  const ctx: Ctx = { world, pack, nav: createNav(pack), events: [] }
  updateEndless(ctx)
  return ctx.events
}
/** Moves the current goal's counter as far as it asks, then updates. */
function reach(world: World, pack: TestPack): SimEvent[] {
  const now = endlessNow(world, pack)!
  const def = pack.endlessGoals[world.counters['endless.goal'] - 1]
  world.counters[def.counter] = (world.counters[def.counter] ?? 0) + now.target - now.have
  return update(world, pack)
}
const current = (world: World, pack: TestPack) => pack.endlessGoals[world.counters['endless.goal'] - 1]

describe('endless goals', () => {
  it('changes nothing for a pack without them', () => {
    const pack = loadPack(testPackInput())
    const world = finished(pack)
    const before = hashState(world)
    expect(update(world, pack)).toEqual([])
    expect(hashState(world)).toBe(before)
    expect(goalNow(world, pack)).toBeNull()
  })

  it('leaves the game exactly as it was until the last handmade goal is done', () => {
    const plain = createSim(loadPack(testPackInput()), 7)
    const extra = createSim(packWith(), 7)
    plain.step(600)
    extra.step(600)
    expect(extra.snapshot().goalsDone.length).toBeLessThan(2)
    expect(extra.hash()).toBe(plain.hash())
  })

  it('starts in the same tick as the last handmade goal, counting from there', () => {
    const k = kit({ ...testPackInput(), endlessGoals: [goal('walk', 'moved')] })
    k.edit((w) => Object.assign(w.counters, { moved: 9, hired: 1, 'visits.done': 1 }))
    k.run(1)
    expect(k.world().counters).toMatchObject({ 'endless.goal': 1, 'endless.from': 9 })
    expect(goalNow(k.world(), packWith([goal('walk', 'moved')]))).toEqual({
      label: 'walk 2 times', have: 0, target: 2, reward: 5, endless: true,
    })
  })

  it('shows the handmade goal first, with its number filled in', () => {
    const pack = loadPack({ ...testPackInput(), goals: [{ id: 'g', label: 'Walk {n}', counter: 'moved', target: 3, reward: 2 }] })
    const world = structuredClone(createSim(pack, 1).snapshot())
    world.counters.moved = 8
    expect(goalNow(world, pack)).toEqual({ label: 'Walk 3', have: 3, target: 3, reward: 2, endless: false })
  })

  it('shows a new handmade goal first, while the running one goes on and pays', () => {
    const pack = packWith([goal('walk', 'moved')])
    const world = finished(pack)
    update(world, pack)
    world.goalsDone = ['first']
    expect(goalNow(world, pack)).toMatchObject({ label: 'Hire', endless: false })
    world.counters.moved = 5
    expect(update(world, pack)).toEqual([{ type: 'extraGoalDone', label: 'walk 2 times', reward: 5 }])
    expect(goalNow(world, pack)).toMatchObject({ label: 'Hire', endless: false })
    world.counters.moved = 20
    expect(update(world, pack)).toHaveLength(1)
  })

  it('starts nothing while a handmade goal is open and none is running', () => {
    const pack = packWith()
    const world = finished(pack)
    world.goalsDone = ['first']
    expect(update(world, pack)).toEqual([])
    expect(world.counters['endless.goal']).toBeUndefined()
  })

  it('does not wait for a handmade goal whose upgrade is not bought yet', () => {
    const input = testPackInput()
    const upgradeId = input.upgrades![0].id
    const goals = [...input.goals!, { id: 'later', label: 'Later', counter: 'moved', target: 99, needs: [upgradeId] }]
    const pack = loadPack({ ...input, goals, endlessGoals: THREE })
    const world = finished(pack)
    world.goalsDone = input.goals!.map((g) => g.id)
    update(world, pack)
    expect(goalNow(world, pack)).toMatchObject({ endless: true })
    world.levels[upgradeId] = 1
    expect(goalNow(world, pack)).toMatchObject({ label: 'Later', endless: false })
  })

  it('pays the reward once, and picks the next at once', () => {
    const pack = packWith()
    const world = finished(pack)
    update(world, pack)
    const wallet = world.wallet
    const label = endlessNow(world, pack)!.label
    expect(reach(world, pack)).toEqual([{ type: 'extraGoalDone', label, reward: 5 }])
    expect(world.wallet).toBe(wallet + 5)
    expect(world.ledger.at(-1)).toMatchObject({ id: 'endless:0', amount: 5, reason: label })
    expect(world.counters['endless.round']).toBe(1)
    expect(endlessNow(world, pack)).toMatchObject({ have: 0 })
    expect(update(world, pack)).toEqual([])
    expect(world.wallet).toBe(wallet + 5)
  })

  it('asks for more each time round, never above the most, and never the same twice running', () => {
    const pack = packWith()
    const world = finished(pack, 3)
    update(world, pack)
    const seen = new Set<string>()
    let last = ''
    for (let round = 0; round < 15; round++) {
      const def = current(world, pack)
      expect(def.id).not.toBe(last)
      expect(endlessNow(world, pack)!.target).toBe(Math.min(4, 2 + Math.floor(round / 3)))
      last = def.id
      seen.add(def.id)
      reach(world, pack)
    }
    expect([...seen].sort()).toEqual(['earn', 'serve', 'walk'])
  })

  it('asks for no less when goals are added to the list later', () => {
    const lap = { endlessLap: 3 }
    const before = loadPack({ ...testPackInput(), ...lap, endlessGoals: THREE })
    const after = loadPack({ ...testPackInput(), ...lap, endlessGoals: [...THREE, goal('more', 'moved')] })
    const world = finished(before)
    Object.assign(world.counters, { 'endless.round': 3, 'endless.goal': 1, 'endless.from': 0 })
    expect(endlessNow(world, after)).toEqual(endlessNow(world, before))
    expect(endlessNow(world, after)!.target).toBe(3)
  })

  it('follows the seed', () => {
    const order = (seed: number) => {
      const pack = packWith()
      const world = finished(pack, seed)
      update(world, pack)
      return Array.from({ length: 8 }, () => {
        const id = current(world, pack).id
        reach(world, pack)
        return id
      })
    }
    expect(order(1)).toEqual(order(1))
    expect(new Set([1, 2, 3, 4, 5].map((s) => order(s).join())).size).toBeGreaterThan(1)
  })

  it('repeats the only one there is', () => {
    const pack = packWith([goal('walk', 'moved', { grow: 0 })])
    const world = finished(pack)
    update(world, pack)
    reach(world, pack)
    reach(world, pack)
    expect(world.counters).toMatchObject({ 'endless.round': 2, 'endless.goal': 1 })
  })

  it('carries on the same after a reload in the middle', () => {
    const pack = packWith()
    const world = finished(pack)
    update(world, pack)
    reach(world, pack)
    const def = current(world, pack)
    world.counters[def.counter] = (world.counters[def.counter] ?? 0) + 1
    const loaded = parseWorld(JSON.parse(JSON.stringify(world)), pack)
    expect(endlessNow(loaded, pack)).toEqual(endlessNow(world, pack))
    expect(endlessNow(loaded, pack)!.have).toBe(1)
    reach(world, pack)
    reach(loaded, pack)
    expect(loaded.counters).toEqual(world.counters)
    expect(loaded.wallet).toBe(world.wallet)
  })

  it('offers only what the owned upgrades allow, using no random number when there is nothing', () => {
    const pack = packWith([goal('walk', 'moved', { needs: ['shoes'] }), goal('serve', 'visits.done', { needs: ['shoes', 'annex'] })])
    const world = finished(pack)
    const rng = world.rng
    update(world, pack)
    expect(world.rng).toBe(rng)
    expect(world.counters['endless.goal']).toBeUndefined()
    expect(goalNow(world, pack)).toBeNull()
    world.levels.shoes = 1
    update(world, pack)
    expect(current(world, pack).id).toBe('walk')
    world.levels.annex = 1
    reach(world, pack)
    expect(current(world, pack).id).toBe('serve')
  })

  it.each([
    ['is out of range', { 'endless.goal': 9 }],
    ['needs what is not owned', { 'endless.goal': 2 }],
  ])('drops a saved goal that %s and picks another', (_, counters) => {
    const pack = packWith([goal('walk', 'moved'), goal('serve', 'visits.done', { needs: ['annex'] })])
    const world = finished(pack)
    Object.assign(world.counters, counters, { 'endless.from': 0, moved: 50 })
    expect(endlessNow(world, pack)).toBeNull()
    expect(update(world, pack)).toEqual([])
    expect(world.counters).toMatchObject({ 'endless.goal': 1, 'endless.from': 50 })
  })

  it('goes on for 300 goals without filling the save', () => {
    const pack = packWith()
    const world = finished(pack)
    update(world, pack)
    for (let i = 0; i < 300; i++) expect(reach(world, pack)).toHaveLength(1)
    expect(world.counters['endless.round']).toBe(300)
    expect(world.goalsDone).toEqual(['first', 'team'])
    expect(worldSchema.safeParse(world).success).toBe(true)
    expect(() => parseWorld(world, pack)).not.toThrow()
  })
})
