import { describe, expect, it } from 'vitest'
import { effectivePack } from '../content/layouts'
import { levelAt } from '../content/levels'
import { loadPack } from '../content/validate'
import { tileCentre, tileOf } from '../core/grid'
import { randomInt } from '../core/rng'
import { TICKS_PER_SECOND, type Command, type World } from '../core/types'
import { checkInvariants } from './invariants'
import { nextCommands } from './policy'
import { createSim, parseWorld, type Sim } from './sim'
import { levelPackInput } from './levelPack'
import { testPackInput } from './testPack'
import { kit, type Kit } from './testKit'
import { planPackInput } from './testPlanPack'

const pack = loadPack(planPackInput())

function rich(): Kit {
  const k = kit(planPackInput())
  k.edit((w) => void (w.wallet = 1000))
  return k
}
const send = (k: Kit, command: Command) => {
  k.sim.enqueue(command)
  k.run(1)
  return k.events.at(-1 - k.events.slice().reverse().findIndex((e) => e.type === 'command')) ?? null
}
const results = (k: Kit) => k.events.filter((e) => e.type === 'command')
const buy = (k: Kit, upgradeId: string, over: { plan?: number; set?: number; level?: number } = {}) => {
  send(k, { type: 'buy', upgradeId, level: 0, ...over })
  return results(k).at(-1)!
}
const counters = (w: World) => Object.fromEntries(Object.entries(w.counters).filter(([c]) => /^(plan|style)\./.test(c)))

describe('buying a section with a shape and a style', () => {
  it('writes the plan and the styles of the set', () => {
    const k = rich()
    expect(buy(k, 'upper', { plan: 2, set: 1 })).toMatchObject({ ok: true })
    expect(counters(k.world())).toEqual({ 'plan.upper': 2, 'style.loft.floor': 1, 'style.loft.walls': 1 })
    expect(k.world().wallet).toBe(960)
  })

  it('takes the first of each when nothing is said, and writes nothing for them', () => {
    const k = rich()
    buy(k, 'upper')
    expect(counters(k.world())).toEqual({})
    expect(k.world().zones).toEqual(['upper'])
  })

  it.each([{ plan: 3 }, { plan: -1 }, { plan: 0.5 }, { set: 2 }, { set: -1 }])('refuses %o, taking no coins', (wrong) => {
    const k = rich()
    expect(buy(k, 'upper', wrong)).toMatchObject({ ok: false, reason: 'unknown' })
    expect(k.world().wallet).toBe(1000)
    expect(k.world().zones).toEqual([])
  })

  it('refuses a shape for an upgrade that has none, and for a later level', () => {
    const k = rich()
    expect(buy(k, 'shoes', { plan: 1 })).toMatchObject({ ok: false, reason: 'unknown' })
    expect(buy(k, 'shoes')).toMatchObject({ ok: true })
    expect(buy(k, 'shoes', { level: 1, set: 1 })).toMatchObject({ ok: false, reason: 'unknown' })
    expect(buy(k, 'shoes', { level: 1, plan: 0, set: 0 })).toMatchObject({ ok: true })
  })

  it('lets everything be decorated again afterwards', () => {
    const k = rich()
    buy(k, 'upper', { set: 1 })
    send(k, { type: 'decorate', spotId: 'loft', partId: 'walls', option: 0 })
    expect(k.world().counters['style.loft.walls']).toBe(0)
  })
})

describe('playing in the chosen shape', () => {
  it.each([1, 2])('serves customers upstairs in plan %i', (plan) => {
    const k = rich()
    buy(k, 'upper', { plan })
    k.edit((w) => void (w.facilities.find((f) => f.id === 'bay1')!.unlocked = false))
    const upstairs = () => k.events.some((e) => e.type === 'taskDone' && e.facilityId === 'bay2')
    for (let i = 0; i < 4000 && !upstairs(); i++) {
      for (const c of nextCommands(k.world(), pack, { works: true, shoppingList: [] })) k.sim.enqueue(c)
      k.run(1)
      expect(checkInvariants(k.world(), pack)).toEqual([])
    }
    expect(upstairs()).toBe(true)
    const me = tileOf(k.world().actors[0].pos)
    expect(levelAt(effectivePack(pack, k.world().counters), me)).toBe(1)
  })

  it('moves somebody a save left in a wall of the plan', () => {
    const k = rich()
    buy(k, 'upper', { plan: 2 })
    const saved = structuredClone(k.world())
    saved.actors[0].pos = tileCentre({ x: 15, y: 1 })
    const loaded = parseWorld(saved, pack)
    expect(loaded.actors[0].pos).not.toEqual(saved.actors[0].pos)
    expect(checkInvariants(loaded, pack)).toEqual([])
  })

  it('loads a plan number that no longer exists as the first', () => {
    const k = rich()
    buy(k, 'upper', { plan: 2 })
    const saved = structuredClone(k.world())
    saved.counters['plan.upper'] = 7
    expect(checkInvariants(parseWorld(saved, pack), pack)).toEqual([])
  })
})

describe('the scripted player', () => {
  it('buys the plan and set it is told to, else the first', () => {
    const k = rich()
    const policy = { works: false, shoppingList: ['upper', 'top'], choices: { upper: { plan: 1, set: 1 } } }
    for (let i = 0; i < 5; i++) {
      for (const c of nextCommands(k.world(), pack, policy)) k.sim.enqueue(c)
      k.run(1)
    }
    expect(k.world().zones).toEqual(['upper', 'top'])
    expect(counters(k.world())).toMatchObject({ 'plan.upper': 1, 'style.loft.floor': 1 })
    expect(k.world().counters['plan.top']).toBeUndefined()
  })
})

describe('packs without plans', () => {
  it('play exactly as before', () => {
    for (const input of [testPackInput(), levelPackInput()]) {
      const plain = loadPack(input)
      const sim = createSim(plain, 4)
      sim.step(200)
      expect(Object.keys(sim.snapshot().counters).filter((c) => c.startsWith('plan.'))).toEqual([])
    }
  })
})

const FOUR_MINUTES = 4 * 60 * TICKS_PER_SECOND
const SHOPPING = ['upper', 'helper', 'top', 'runner', 'sky', 'shoes']

/** Twenty seeds of a few minutes each, with random shapes and styles, and a reload half way. */
describe('soak', () => {
  it.each(Array.from({ length: 20 }, (_, i) => i + 1))('seed %i', (seed) => {
    const rng = { rng: seed * 7919 }
    const choices = Object.fromEntries(['upper', 'top', 'sky'].map((id) => [id, { plan: randomInt(rng, 3), set: randomInt(rng, 2) }]))
    const policy = { works: true, shoppingList: SHOPPING, choices }
    let sim: Sim = createSim(pack, seed)
    const saved = structuredClone(sim.snapshot())
    saved.wallet = 500
    sim = createSim(pack, seed, saved)
    for (let i = 0; i < FOUR_MINUTES; i++) {
      if (i === FOUR_MINUTES / 2) {
        const world = parseWorld(JSON.parse(JSON.stringify(sim.snapshot())), pack)
        expect(world).toEqual(sim.snapshot())
        sim = createSim(pack, seed, world)
      }
      for (const c of nextCommands(sim.snapshot(), pack, policy)) sim.enqueue(c)
      sim.step()
      const broken = checkInvariants(sim.snapshot(), pack)
      if (broken.length > 0) throw new Error(`tick ${sim.snapshot().tick}: ${broken.join('; ')}`)
    }
    expect(sim.snapshot().zones).toEqual(['upper', 'top', 'sky'])
    for (const [id, c] of Object.entries(choices)) expect(sim.snapshot().counters[`plan.${id}`] ?? 0).toBe(c.plan)
  }, 60_000)
})
