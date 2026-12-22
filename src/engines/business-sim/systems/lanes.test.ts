import { describe, expect, it } from 'vitest'
import type { PackInput } from '../content/schema'
import { loadPack } from '../content/validate'
import { sameTile, tileCentre, tileOf } from '../core/grid'
import type { World } from '../core/types'
import { checkInvariants } from './invariants'
import { parseWorld } from './sim'
import { kit, play } from './testKit'
import { lanePackInput, noRidersInput } from './testPack'

const LANE_Y = 11
const riders = (w: World) => w.visits.filter((v) => v.archetype === 'rider')
const actorOf = (w: World, visitId: string) => w.actors.find((a) => a.id === w.visits.find((v) => v.id === visitId)!.actorId)!
const isRider = (w: World, actorId: string) => riders(w).some((v) => v.actorId === actorId)

/** Only riders, in a building that already has its lane. Nobody serves them unless a test does. */
const opened = (change: (p: PackInput) => void = () => {}) => {
  const input = lanePackInput()
  input.arrivals.firstTick = 1_000_000
  change(input)
  const k = kit(input)
  k.sim.enqueue({ type: 'buy', upgradeId: 'side', level: 0 })
  k.run(1)
  return k
}

describe('customers on a lane', () => {
  it('stay on it, and nobody else sets foot there, for five minutes', () => {
    const pack = loadPack(lanePackInput())
    let served = 0
    play(pack, {
      ticks: 6000, shoppingList: ['side', 'helper'],
      onTick(w) {
        served = w.counters['task.bring'] ?? 0
        for (const a of w.actors) expect(tileOf(a.pos).y === LANE_Y, `${a.id} at tick ${w.tick}`).toBe(isRider(w, a.id))
      },
    })
    expect(served).toBeGreaterThan(5)
  })

  it('never drive through each other', () => {
    const pack = loadPack(lanePackInput())
    let most = 0
    const apart = (w: World) => {
      const xs = riders(w).map((v) => actorOf(w, v.id).pos.x).sort((a, b) => a - b)
      most = Math.max(most, xs.length)
      xs.slice(1).forEach((x, i) => expect(x - xs[i], `tick ${w.tick}`).toBeGreaterThan(1500))
      const order = riders(w).map((v) => actorOf(w, v.id).pos.x)
      expect(order).toEqual([...order].sort((a, b) => b - a))
    }
    const end = play(pack, { ticks: 5000, shoppingList: ['side'], onTick: apart })
    play(pack, { ticks: 3000, from: end, works: false, onTick: apart })
    expect(most).toBeGreaterThanOrEqual(4)
  })

  it('wait to come while somebody is still near the start of the lane', () => {
    const k = opened((p) => void (p.archetypes[1].arrivals = { everyTicks: 20, max: 5 }))
    const start = tileCentre({ x: 0, y: LANE_Y })
    let seen = 0
    k.run(100, (w) => riders(w).length === 1)
    for (let i = 0; i < 1200; i++) {
      const before = new Set(riders(k.world()).map((v) => v.id))
      const near = riders(k.world()).filter((v) => actorOf(k.world(), v.id).pos.x - start.x <= 2000)
      k.run(1)
      if (!riders(k.world()).some((v) => !before.has(v.id))) continue
      expect(near.map((v) => v.id), `tick ${k.world().tick}`).toEqual([])
      seen++
    }
    expect(seen).toBeGreaterThanOrEqual(3)
  })
  it('come at once when the start clears, and use up no random numbers while they wait', () => {
    const k = opened((p) => void (p.archetypes[1].arrivals = { everyTicks: 20, max: 5 }))
    k.run(100, (w) => riders(w).length === 1)
    const { rng } = k.world()
    const [first] = riders(k.world())
    const actorId = first.actorId
    for (let i = 0; i < 100; i++) {
      k.put(actorId, { x: 0, y: LANE_Y })
      k.run(1)
    }
    expect(riders(k.world())).toHaveLength(1)
    expect(k.world().rng).toBe(rng)
    k.put(actorId, { x: 4, y: LANE_Y })
    expect(k.run(25, (w) => riders(w).length === 2)).toBe(true)
  })

  it('do not come while the section is closed, and come soon after it opens', () => {
    const closed = play(loadPack(lanePackInput()), { ticks: 3000, onTick: (w) => expect(riders(w)).toEqual([]) })
    expect(closed.counters).not.toHaveProperty(['nextSpawn.rider'])
    const k = opened()
    expect(riders(k.world())).toEqual([])
    expect(k.run(100, (w) => riders(w).length === 1)).toBe(true)
  })

  it('change nothing for anyone else while the section is closed', () => {
    for (const seed of [1, 2, 3]) {
      const seen = [lanePackInput(), noRidersInput()].map((input) => {
        const log: unknown[] = []
        play(loadPack(input), { ticks: 3000, seed, shoppingList: ['helper', 'annex', 'bay2'], onTick: (w) => log.push(structuredClone([w.rng, w.actors, w.visits])) })
        return log
      })
      expect(seen[0]).toEqual(seen[1])
    }
  })

  it('are counted apart from everybody else once they have been served, so a goal can ask for them', () => {
    const input = lanePackInput()
    const goal = (counter: string) => ({ ...input, goals: [{ id: 'riders', label: 'Riders', counter, target: 3 }] })
    expect(() => loadPack(goal('visits.done.stranger'))).toThrow(/unknown counter "visits.done.stranger"/)
    let left = 0
    const end = play(loadPack(goal('visits.done.rider')), {
      ticks: 4000, shoppingList: ['side', 'helper'],
      onTick: (w, events) => void (left += events.filter((e) => e.type === 'left' && riders(w).some((v) => v.id === e.visitId)).length),
    })
    expect(left).toBeGreaterThanOrEqual(3)
    expect(end.counters['visits.done.rider']).toBe(left)
    expect(end.counters['visits.done.stayer']).toBe(end.counters['visits.done'] - left)
    expect(end.goalsDone).toContain('riders')
  })

  it('have a limit of their own, outside the limit for everyone else', () => {
    const input = lanePackInput()
    input.arrivals = { everyTicks: 20, firstTick: 0, maxCustomers: 2 }
    input.archetypes[1].arrivals = { everyTicks: 20, max: 3 }
    const pack = loadPack(input)
    const most = { riders: 0, others: 0 }
    play(pack, {
      ticks: 1500, shoppingList: ['side'], works: false,
      onTick(w) {
        most.riders = Math.max(most.riders, riders(w).length)
        most.others = Math.max(most.others, w.visits.length - riders(w).length)
      },
    })
    expect(most).toEqual({ riders: 3, others: 2 })
  })

  it('wait as long as it takes in line; only the one at the window gives up, and the next moves up', () => {
    const k = opened()
    expect(k.run(1500, (w) => w.queues.lane.length === 3 && riders(w).some((v) => v.slot))).toBe(true)
    const first = riders(k.world()).find((v) => v.slot)!
    const line = [...k.world().queues.lane]
    expect(k.run(700, (w) => (w.counters['visits.lost'] ?? 0) === 1)).toBe(true)
    expect(k.events.filter((e) => e.type === 'gaveUp')).toEqual([{ type: 'gaveUp', visitId: first.id, scored: false, happy: false }])
    expect(line.map((id) => k.world().visits.find((v) => v.id === id)!.patience)).toEqual([600, 600, 600])

    // It drives forward and out, and the next one takes the window.
    let x = actorOf(k.world(), first.id).pos.x
    const out = k.run(200, (w) => {
      if (!w.visits.some((v) => v.id === first.id)) return true
      const now = actorOf(w, first.id).pos.x
      expect(now).toBeGreaterThanOrEqual(x)
      x = now
      return false
    })
    expect(out).toBe(true)
    expect(x).toBe(tileCentre({ x: 11, y: LANE_Y }).x)
    k.run(60)
    expect(riders(k.world()).find((v) => v.slot)!.id).toBe(line[0])
    expect(k.world().queues.lane.slice(0, 2)).toEqual(line.slice(1))
  })

  it('keep their patience while the one ahead is at the window, even at the front of the line', () => {
    const k = opened((p) => void (p.archetypes[1].patienceTicks = 100_000))
    k.run(3000)
    const waiting = k.world().queues.lane.map((id) => k.world().visits.find((v) => v.id === id)!)
    expect(waiting.map((v) => [v.stage, v.patience])).toEqual([[1, 100_000], [0, 100_000], [0, 100_000]])
  })

  it('leave nothing made for them behind when they give up', () => {
    const k = opened()
    k.run(300, (w) => w.tasks.some((t) => t.defId === 'greet'))
    k.put('player', { x: 8, y: 9 })
    k.run(60, (w) => w.tasks.some((t) => t.defId === 'make'))
    k.put('player', { x: 8, y: 2 })
    const rack = (w: World) => w.facilities.find((f) => f.id === 'rack')!.stock.widget ?? 0
    expect(k.run(60, (w) => rack(w) === 1)).toBe(true)
    k.put('player', { x: 5, y: 5 })
    expect(k.run(800, (w) => (w.counters['visits.lost'] ?? 0) === 1)).toBe(true)
    expect(rack(k.world())).toBe(0)
    expect(k.events).toContainEqual({ type: 'wasted', item: 'widget', qty: 1 })
  })
})

describe('a save with somebody on a lane', () => {
  const pack = loadPack(lanePackInput())
  const saved = () => {
    const k = opened()
    k.run(200, (w) => riders(w).length === 1 && actorOf(w, riders(w)[0].id).pos.x > 1000)
    return structuredClone(k.world())
  }
  it('loads exactly as it was', () => {
    const world = saved()
    expect(parseWorld(world, pack)).toEqual(world)
  })
  it('puts a rider found on the floor back on the lane, and somebody on the lane back on the floor', () => {
    const world = saved()
    const car = actorOf(world, riders(world)[0].id)
    car.pos = tileCentre({ x: 4, y: 9 })
    world.actors[0].pos = tileCentre({ x: 6, y: LANE_Y })
    expect(checkInvariants(world, pack)).toHaveLength(2)
    const [me, back] = parseWorld(world, pack).actors
    expect(sameTile(tileOf(back.pos), { x: 4, y: LANE_Y })).toBe(true)
    expect(sameTile(tileOf(me.pos), { x: 6, y: 9 })).toBe(true)
  })
})
