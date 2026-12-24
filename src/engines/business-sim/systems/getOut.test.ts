import { describe, expect, it } from 'vitest'
import type { PackInput } from '../content/schema'
import { loadPack } from '../content/validate'
import { sameTile, tileOf } from '../core/grid'
import type { World } from '../core/types'
import { checkInvariants } from './invariants'
import { createSim, parseWorld } from './sim'
import { nextCommands } from './policy'
import { kit, openTaskOf, play, type Kit } from './testKit'
import { KERB_PLACE, KERB_STEP, kerbPackInput } from './testOutdoorPack'

const LANE_Y = 11
const riders = (w: World) => w.visits.filter((v) => v.archetype === 'rider')
const actorOf = (w: World, visitId: string) => w.actors.find((a) => a.id === w.visits.find((v) => v.id === visitId)!.actorId)!
const cars = (w: World) => Object.keys(w.counters).filter((c) => c.startsWith('car.'))
const onFoot = (w: World) => Object.keys(w.counters).filter((c) => c.startsWith('onFoot.'))
const kerb = (w: World) => w.facilities.find((f) => f.id === 'window')!.slots[0]
const pack = loadPack(kerbPackInput())

/** Only riders, in a building that already has its lane. Nobody does any job unless a test does. */
const opened = (change: (p: PackInput) => void = () => {}, seed = 1) => {
  const input = kerbPackInput()
  input.arrivals.firstTick = 1_000_000
  change(input)
  const k = kit(input, seed)
  k.sim.enqueue({ type: 'buy', upgradeId: 'side', level: 0 })
  k.run(1)
  return k
}
const gotOut = (k: Kit) => {
  expect(k.run(600, (w) => onFoot(w).length === 1)).toBe(true)
  return riders(k.world())[0]
}
const doTask = (k: Kit, defId: string) => {
  k.sim.enqueue({ type: 'goToTask', taskId: openTaskOf(k.world(), defId)!.id })
  expect(k.run(600, (w) => !openTaskOf(w, defId))).toBe(true)
}

/** Every car, standing or driven, is clear of every other. */
function apart(w: World): void {
  const driven = riders(w).filter((v) => !(`onFoot.${v.id}` in w.counters)).map((v) => actorOf(w, v.id).pos.x)
  const xs = [...driven, ...cars(w).map(() => KERB_PLACE.x * 1000 + 500)].sort((a, b) => a - b)
  xs.slice(1).forEach((x, i) => expect(x - xs[i], `tick ${w.tick}`).toBeGreaterThan(1500))
}

describe('getting out of a car', () => {
  it('puts the customer on the floor beside the kerb, leaving the car there', () => {
    const k = opened()
    const v = gotOut(k)
    const a = actorOf(k.world(), v.id)
    expect(tileOf(a.pos)).toEqual(KERB_STEP)
    expect(onFoot(k.world())).toEqual([`onFoot.${v.id}`])
    expect(cars(k.world())).toEqual(['car.window.0'])
    expect(k.world().counters['car.window.0']).toBe(a.look + 1)
  })

  it('keeps the place blocked until the car is parked, then lets the next one pull up', () => {
    const k = opened((p) => void (p.archetypes[1].arrivals = { everyTicks: 60, max: 3 }))
    gotOut(k)
    doTask(k, 'greet')
    expect(kerb(k.world())).toBe('blocked')
    expect(openTaskOf(k.world(), 'park')).toBeDefined()
    k.run(300)
    expect(cars(k.world())).toEqual(['car.window.0'])
    expect(riders(k.world()).filter((v) => v.slot?.facilityId === 'window')).toEqual([])
    doTask(k, 'park')
    expect(cars(k.world())).toEqual([])
    expect(k.run(300, (w) => kerb(w) !== 'free')).toBe(true)
  })

  it('walks like everybody else afterwards and leaves by the exit', () => {
    const k = opened((p) => void (p.archetypes[1].arrivals = { everyTicks: 5000, max: 1 }))
    const v = gotOut(k)
    const id = v.actorId
    doTask(k, 'greet')
    doTask(k, 'park')
    const floor: boolean[] = []
    k.run(1500, (w) => {
      const a = w.actors.find((x) => x.id === id)
      if (a) floor.push(tileOf(a.pos).y !== LANE_Y)
      return !a
    })
    expect(floor.every(Boolean)).toBe(true)
    expect(k.world().actors.some((a) => a.id === id)).toBe(false)
    expect(onFoot(k.world())).toEqual([])
    expect(k.events.filter((e) => e.type === 'left')).toHaveLength(1)
    expect(k.world().ledger.some((e) => e.reason === 'Stay')).toBe(true)
  })

  it('drives the car off at once when leaving the place needs no job', () => {
    const k = opened((p) => {
      const park = p.archetypes[1].stages.find((s) => s.id === 'park')!
      if (park.kind === 'release') delete park.task
    })
    gotOut(k)
    doTask(k, 'greet')
    expect(cars(k.world())).toEqual([])
    expect(kerb(k.world())).not.toBe('blocked')
  })

  it('takes the car away when the customer gives up on foot', () => {
    const k = opened((p) => void (p.archetypes[1].arrivals = { everyTicks: 5000, max: 1 }))
    gotOut(k)
    expect(k.run(900, () => k.events.some((e) => e.type === 'gaveUp'))).toBe(true)
    expect(cars(k.world())).toEqual([])
    expect(kerb(k.world())).toBe('free')
    k.run(600)
    expect(onFoot(k.world())).toEqual([])
    expect(k.world().actors.filter((a) => a.kind === 'customer')).toEqual([])
  })

  it('keeps a full line of cars clear of the standing one, even with a slow parker', () => {
    const input = kerbPackInput()
    input.arrivals.firstTick = 1_000_000
    input.archetypes[1].arrivals = { everyTicks: 20, max: 6 }
    input.tasks.find((t) => t.id === 'park')!.ticks = 500
    let longest = 0
    const world = play(loadPack(input), {
      ticks: 5000, shoppingList: ['side'],
      onTick(w) {
        apart(w)
        longest = Math.max(longest, w.queues.lane.length)
        expect(riders(w).filter((v) => v.slot?.facilityId === 'window' && !(`onFoot.${v.id}` in w.counters)).length + cars(w).length).toBeLessThanOrEqual(1)
      },
    })
    expect(longest).toBe(3)
    expect(world.counters['task.park']).toBeGreaterThan(3)
  })

  it('comes back from a save in every in-between state and carries on the same', () => {
    const input = kerbPackInput()
    input.archetypes[1].arrivals = { everyTicks: 100, max: 4 }
    const laid = loadPack(input)
    const policy = { shoppingList: ['side', 'helper'], works: true, paceTicks: 30 }
    const sim = createSim(laid, 3)
    const seen = new Set<string>()
    for (let i = 0; i < 4000; i++) {
      for (const c of nextCommands(sim.snapshot(), laid, policy)) sim.enqueue(c)
      sim.step()
      const w = sim.snapshot()
      const states = riders(w).map((v) => `${v.status}:${v.stage}:${`onFoot.${v.id}` in w.counters}:${kerb(w)}:${cars(w).length}`)
      if (states.every((s) => seen.has(s))) continue
      states.forEach((s) => seen.add(s))
      const loaded = parseWorld(JSON.parse(JSON.stringify(w)), laid)
      expect(loaded).toEqual(w)
      const [one, two] = [createSim(laid, 3, structuredClone(w)), createSim(laid, 3, loaded)]
      one.step(100)
      two.step(100)
      expect(two.hash()).toBe(one.hash())
    }
    expect(seen.size).toBeGreaterThan(10)
  })

  it('drops marks and cars a save should not have, and reports them', () => {
    const k = opened()
    gotOut(k)
    const bad = structuredClone(k.world())
    Object.assign(bad.counters, { 'onFoot.v999': 1, 'car.bay1.0': 2, 'car.gone.0': 2 })
    expect(checkInvariants(bad, pack).join()).toContain('onFoot.v999')
    expect(checkInvariants(bad, pack).join()).toContain('car.gone.0')
    expect(parseWorld(bad, pack).counters).toEqual(k.world().counters)
  })

  it('keeps the floor beside the kerb out of bounds to steering', () => {
    const k = opened()
    k.put('player', KERB_STEP)
    k.sim.enqueue({ type: 'steer', x: 0, y: 1000 })
    k.run(60)
    expect(sameTile(tileOf(k.world().actors[0].pos), KERB_STEP)).toBe(true)
  })
})
