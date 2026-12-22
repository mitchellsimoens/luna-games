import { describe, expect, it } from 'vitest'
import type { PackInput, Stage } from '../content/schema'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import { checkInvariants } from './invariants'
import { parseWorld } from './sim'
import { kit, play, type Kit } from './testKit'
import { lanePackInput, noRidersInput } from './testPack'

const boothOf = (w: World) => w.facilities.find((f) => f.id === 'booth')!
const FRONT = { x: 3, y: 2 }
const AWAY = { x: 7, y: 4 }

/** No riders, and a stop that everyone who can go to it chooses, near enough. */
function stops(change: (p: PackInput) => void = () => {}): Kit {
  const input = noRidersInput()
  optionsOf(input)[0].weight = 1_000_000
  change(input)
  return kit(input)
}
const optionsOf = (p: PackInput) =>
  (p.archetypes[0].stages.find((s) => s.id === 'more') as Extract<PackInput['archetypes'][number]['stages'][number], { kind: 'choose' }>).options
const buySide = (k: Kit) => {
  k.sim.enqueue({ type: 'buy', upgradeId: 'side', level: 0 })
  k.run(1)
}
const stageOf = (w: World, visit: string): Stage['id'] | undefined => {
  const v = w.visits.find((x) => x.id === visit)
  return v && lanePackInput().archetypes[0].stages[v.stage]?.id
}
/** Greets the first customer, and stops at the moment their stay is scored. Returns their visit. */
function untilScored(k: Kit): string {
  k.run(400, (w) => w.tasks.some((t) => t.defId === 'greet'))
  const id = k.world().visits[0].id
  k.put('player', FRONT)
  k.run(60, (w) => (w.counters['task.greet'] ?? 0) > 0)
  k.put('player', AWAY)
  expect(k.run(600, (w) => (w.counters['visits.done'] ?? 0) === 1)).toBe(true)
  return id
}

describe('an optional stop', () => {
  it('is never chosen while its section is closed', () => {
    const k = stops()
    const id = untilScored(k)
    expect(k.world().visits.find((v) => v.id === id)!.status).toBe('leaving')
  })

  it('is chosen once it is open and free', () => {
    const k = stops()
    buySide(k)
    const id = untilScored(k)
    expect(stageOf(k.world(), id)).toBe('toBooth')
    expect(boothOf(k.world()).slots).toEqual(['reserved'])
  })

  it.each(['reserved', 'inUse', 'blocked'] as const)('is never chosen while every place there is %s', (status) => {
    const k = stops()
    buySide(k)
    // A made-up holder would break the rules, so this runs without checking them.
    k.edit((w) => void (boothOf(w).slots = [status]))
    k.run(0)
    for (let i = 0; i < 1500; i++) {
      if (k.world().tasks.some((t) => t.defId === 'greet')) k.put('player', FRONT)
      k.sim.step()
      expect(k.world().visits.filter((v) => (stageOf(k.world(), v.id) ?? '').match(/ooth/))).toEqual([])
    }
    expect(k.world().counters['visits.done']).toBeGreaterThan(0)
  })

  it('works for somebody who was already half way through when the section opened', () => {
    const k = stops()
    k.run(400, (w) => w.tasks.some((t) => t.defId === 'greet'))
    buySide(k)
    const id = untilScored(k)
    expect(stageOf(k.world(), id)).toBe('toBooth')
  })

  it('makes a customer wait when somebody else took the place first', () => {
    const k = stops((p) => {
      // A pause between choosing and reserving, so the place can go in between.
      const { stages } = p.archetypes[0]
      stages.splice(stages.findIndex((s) => s.id === 'pickBooth'), 0, { id: 'think', kind: 'wait', ticks: 5 })
      optionsOf(p)[0].goto = 'think'
    })
    buySide(k)
    const id = untilScored(k)
    k.edit((w) => void (boothOf(w).slots = ['blocked']))
    k.sim.step(10)
    const v = k.world().visits.find((x) => x.id === id)!
    expect(v).toMatchObject({ status: 'active', slot: null })
    k.edit((w) => void (boothOf(w).slots = ['free']))
    k.run(1)
    expect(k.world().visits.find((x) => x.id === id)!.slot).toEqual({ facilityId: 'booth', index: 0 })
  })
})

describe('a visit scored part of the way', () => {
  const counts = (w: World) => ['done', 'happy', 'lost', 'leftEarly'].map((c) => w.counters[`visits.${c}`] ?? 0)

  it('counts at once, refills patience, and does not count again at the end', () => {
    const k = stops()
    buySide(k)
    k.run(400, (w) => w.tasks.some((t) => t.defId === 'greet'))
    k.edit((w) => void (w.visits[0].patience = 300))
    const id = untilScored(k)
    const v = k.world().visits.find((x) => x.id === id)!
    expect(v.patience).toBe(v.maxPatience)
    expect(counts(k.world())).toEqual([1, 1, 0, 0])
    expect(k.world().counters).toHaveProperty([`scored.${id}`])
    // Serve the stop as well.
    k.put('player', { x: 8, y: 2 })
    k.run(400, (w) => (w.counters['task.make'] ?? 0) === 1)
    k.put('player', { x: 2, y: 1 })
    k.run(5)
    k.put('player', { x: 3, y: 8 })
    expect(k.run(60, (w) => w.visits.find((x) => x.id === id)?.status === 'leaving')).toBe(true)
    expect(counts(k.world())).toEqual([1, 1, 0, 0])
    expect(k.events.filter((e) => e.type === 'left')).toEqual([{ type: 'left', visitId: id, happy: true }])
    expect(k.run(400, (w) => !w.visits.some((x) => x.id === id))).toBe(true)
    expect(k.world().counters).not.toHaveProperty([`scored.${id}`])
  })

  it.each([
    ['happy', 600, 1],
    ['not happy', 200, 0],
  ])('stays %s when the customer later gives up on the stop', (_name, patience, happy) => {
    const k = stops((p) => void (p.arrivals.maxCustomers = 1))
    buySide(k)
    k.run(400, (w) => w.tasks.some((t) => t.defId === 'greet'))
    k.edit((w) => void (w.visits[0].patience = patience))
    const id = untilScored(k)
    expect(k.run(1200, (w) => (w.counters['visits.leftEarly'] ?? 0) === 1)).toBe(true)
    expect(counts(k.world())).toEqual([1, happy, 0, 1])
    expect(k.events.filter((e) => e.type === 'left' || e.type === 'gaveUp')).toEqual([{ type: 'gaveUp', visitId: id, scored: true, happy: happy === 1 }])
    expect(k.run(400, (w) => !w.visits.some((x) => x.id === id))).toBe(true)
    expect(Object.keys(k.world().counters).filter((c) => c.startsWith('scored.'))).toEqual([])
  })

  it('refuses a world where the mark outlives the visit', () => {
    const k = stops()
    k.edit((w) => void (w.counters['scored.v99'] = 1))
    expect(checkInvariants(k.world(), loadPack(noRidersInput()))).toEqual(['scored.v99 has outlived its visit'])
  })

  it('drops such a mark from a save instead of refusing it, and keeps the marks still in use', () => {
    const k = stops()
    buySide(k)
    const id = untilScored(k)
    const good = k.world()
    const saved = { ...good, counters: { ...good.counters, 'scored.v99': 1 } }
    expect(good.counters).toHaveProperty([`scored.${id}`])
    expect(parseWorld(saved, loadPack(noRidersInput()))).toEqual(good)
    expect(saved.counters).toHaveProperty(['scored.v99'])
  })
})

it('100 seeds with a lane and an optional stop, some overloaded, break no rules', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const input = lanePackInput()
    if (seed % 3 === 0) input.arrivals.everyTicks = 30
    const list = seed % 2 === 0 ? ['side', 'helper', 'annex', 'bay2'] : ['helper', 'annex', 'side', 'shoes']
    const w = play(loadPack(input), { ticks: 2500, seed, shoppingList: list })
    expect(w.counters['visits.done']).toBeGreaterThan(0)
  }
}, 60_000)
