import { describe, expect, it } from 'vitest'
import { levelAt } from '../content/levels'
import { loadPack } from '../content/validate'
import { tileOf } from '../core/grid'
import type { World } from '../core/types'
import { hashState } from '../core/hash'
import { RIDE_TICKS } from '../core/rides'
import { levelPackInput } from './levelPack'
import { liftChoices } from './lifts'
import { parseWorld, createSim } from './sim'
import { checkInvariants } from './invariants'
import { openTask } from './tasks'
import { kit, openTaskOf, play, type Kit } from './testKit'
import { lanePackInput, testPackInput, threeSectionInput } from './testPack'

const pack = loadPack(levelPackInput())
const STOPS = [{ x: 8, y: 4 }, { x: 15, y: 4 }, { x: 23, y: 4 }]

const actorOf = (w: World, id: string) => w.actors.find((a) => a.id === id)!
const levelOf = (w: World, id = 'player') => levelAt(pack, tileOf(actorOf(w, id).pos))
const riding = (w: World, id = 'player') => `lift.${id}` in w.counters

function upstairs(upgrades = ['upper'], input = levelPackInput()): Kit {
  const k = kit(input)
  k.edit((w) => {
    w.wallet = 1000
    w.nextSpawnTick = 1_000_000
  })
  for (const upgradeId of upgrades) k.sim.enqueue({ type: 'buy', upgradeId, level: 0 })
  k.run(1)
  return k
}

/** Leaves a place upstairs needing a reset, with nobody having used it. */
const messUp = (k: Kit, facilityId: string) =>
  k.edit((w) => {
    w.facilities.find((f) => f.id === facilityId)!.slots[0] = 'blocked'
    openTask({ world: w }, { key: `slot:${facilityId}:0`, defId: 'reset', facilityId, slotIndex: 0 })
  })

const workers = (w: World) => w.actors.filter((a) => a.kind === 'worker')

describe('riding the lift', () => {
  it('goes to a job upstairs by itself, waiting at the stop for the ride', () => {
    const k = upstairs()
    messUp(k, 'bay2')
    k.sim.enqueue({ type: 'goToTask', taskId: openTaskOf(k.world(), 'reset')!.id })
    expect(k.run(400, (w) => riding(w))).toBe(true)
    const started = k.world().tick
    expect(actorOf(k.world(), 'player')).toMatchObject({ pos: { x: 8500, y: 4500 }, step: STOPS[1] })
    k.run(100, (w) => !riding(w))
    expect(k.world().tick - started).toBe(RIDE_TICKS)
    expect(levelOf(k.world())).toBe(1)
    expect(k.run(400, (w) => !openTaskOf(w, 'reset'))).toBe(true)
  })

  it('takes the player to the level she picks while she stands on a stop', () => {
    const k = upstairs(['upper', 'top'])
    expect(liftChoices(k.world(), pack)).toEqual([])
    k.put('player', STOPS[0])
    expect(liftChoices(k.world(), pack)).toEqual([{ liftId: 'car', level: 1 }, { liftId: 'car', level: 2 }])
    k.sim.enqueue({ type: 'ride', liftId: 'car', level: 2 })
    k.run(1)
    expect(liftChoices(k.world(), pack)).toEqual([])
    k.run(RIDE_TICKS)
    expect(levelOf(k.world())).toBe(2)
    expect(actorOf(k.world(), 'player').pos).toEqual({ x: 23500, y: 4500 })
    expect(Object.keys(k.world().counters).filter((c) => c.startsWith('lift.'))).toEqual([])
  })

  it('refuses a ride from anywhere else, or to a level that is not open', () => {
    const k = upstairs()
    const ride = (level: number) => {
      k.events.length = 0
      k.sim.enqueue({ type: 'ride', liftId: 'car', level })
      k.run(1)
      return k.events.find((e) => e.type === 'command')
    }
    expect(ride(1)).toMatchObject({ ok: false, reason: 'unknown' })
    k.put('player', STOPS[0])
    expect(ride(2)).toMatchObject({ ok: false, reason: 'locked' })
    expect(ride(0)).toMatchObject({ ok: false, reason: 'unknown' })
    expect(liftChoices(k.world(), pack)).toEqual([{ liftId: 'car', level: 1 }])
  })

  it('never rides by being steered over a stop, and steering does not break a ride', () => {
    const k = upstairs()
    k.put('player', { x: 6, y: 4 })
    k.sim.enqueue({ type: 'steer', x: 1000, y: 0 })
    k.run(60)
    expect(levelOf(k.world())).toBe(0)
    expect(riding(k.world())).toBe(false)
    k.put('player', STOPS[0])
    k.sim.enqueue({ type: 'ride', liftId: 'car', level: 1 })
    k.run(5)
    expect(riding(k.world())).toBe(true)
    k.run(RIDE_TICKS)
    expect(levelOf(k.world())).toBe(1)
  })

  it('lets everybody ride at once', () => {
    const k = upstairs(['upper', 'helper'])
    k.put('player', STOPS[0])
    k.put(workers(k.world())[0].id, STOPS[0])
    messUp(k, 'bay2')
    k.sim.enqueue({ type: 'ride', liftId: 'car', level: 1 })
    k.edit((w) => {
      workers(w)[0].carry = { cloth: 1 }
    })
    k.sim.enqueue({ type: 'ride', liftId: 'car', level: 1 })
    expect(k.run(20, (w) => riding(w) && riding(w, workers(w)[0].id))).toBe(true)
  })
})

describe('workers and levels', () => {
  it('go everywhere unless they are tied to a level', () => {
    const k = upstairs(['upper', 'helper'])
    messUp(k, 'bay2')
    expect(k.run(800, (w) => !openTaskOf(w, 'reset'))).toBe(true)
    expect(levelOf(k.world(), workers(k.world())[0].id)).toBe(1)
  })

  it('takes jobs only on its own level when tied', () => {
    const k = upstairs(['upper', 'top', 'runner'])
    const [runner] = workers(k.world())
    expect(k.world().counters[`level.${runner.id}`]).toBe(2)
    messUp(k, 'bay1')
    messUp(k, 'bay3')
    k.run(100)
    expect(k.world().tasks.map((t) => t.ownerId)).toEqual([null, null])
    messUp(k, 'bay2')
    expect(k.run(800, (w) => w.tasks.length === 2)).toBe(true)
    expect(k.world().tasks.map((t) => t.facilityId)).toEqual(['bay1', 'bay3'])
  })

  it('fetches from a shelf on the job\'s own level when there is one', () => {
    const input = levelPackInput()
    const store = input.facilities.find((f) => f.id === 'store')!
    input.facilities.push({ ...store, id: 'store2', at: { x: 17, y: 6 }, work: { x: 16, y: 6 }, unlocked: false })
    input.upgrades!.find((u) => u.id === 'upper')!.effects.push({ kind: 'unlockFacility', facility: 'store2' })
    const k = upstairs(['upper'], input)
    messUp(k, 'bay2')
    k.sim.enqueue({ type: 'goToTask', taskId: openTaskOf(k.world(), 'reset')!.id })
    k.run(1)
    expect(openTaskOf(k.world(), 'reset')!.sourceId).toBe('store2')
  })
})

describe('saving while somebody rides', () => {
  const midRide = (): World => {
    const k = upstairs()
    k.put('player', STOPS[0])
    k.sim.enqueue({ type: 'ride', liftId: 'car', level: 1 })
    k.run(10)
    return k.world()
  }
  const load = (change: (w: World) => void) => {
    const world = structuredClone(midRide())
    change(world)
    return parseWorld(structuredClone(world), pack)
  }

  it('finishes the ride after loading, the same as if it had never stopped', () => {
    const saved = midRide()
    const sim = createSim(pack, 1)
    sim.restore(structuredClone(saved))
    expect(sim.hash()).toBe(hashState(saved))
    sim.step(RIDE_TICKS)
    expect(levelOf(sim.snapshot())).toBe(1)
  })

  it('repairs rides and ties that make no sense', () => {
    const lost = load((w) => {
      w.counters['lift.a99'] = w.tick + 5
      w.counters['level.a99'] = 2
      w.counters['lift.player'] = w.tick + 5000
    })
    expect(Object.keys(lost.counters).filter((c) => /^(lift|level)\./.test(c))).toEqual([])
    expect(actorOf(lost, 'player').step).toBeNull()
    const jumping = load((w) => void delete w.counters['lift.player'])
    expect(actorOf(jumping, 'player').step).toBeNull()
  })

  it('checks that a ride leads to another stop', () => {
    const broken = structuredClone(midRide())
    actorOf(broken, 'player').step = { x: 3, y: 2 }
    broken.counters['level.player'] = 1
    expect(checkInvariants(broken, pack)).toEqual([
      'lift.player is not a ride between two stops',
      'level.player belongs to no worker',
    ])
  })
})

describe('a business on three levels', () => {
  it('serves people upstairs and never strands anybody, over 20 seeds of 5 minutes', () => {
    let upstairsStays = 0
    let rides = 0
    for (let seed = 1; seed <= 20; seed++) {
      const since = new Map<string, number>()
      const end = play(pack, {
        seed,
        ticks: 6000,
        shoppingList: ['upper', 'runner', 'top'],
        onTick: (w) => {
          rides += Object.keys(w.counters).filter((c) => c.startsWith('lift.') && w.counters[c] === w.tick + RIDE_TICKS - 1).length
          for (const v of w.visits) {
            if (!since.has(v.id)) since.set(v.id, w.tick)
            if (w.tick - since.get(v.id)! > 2400) throw new Error(`seed ${seed}: ${v.id} is stuck`)
            if (v.slot && v.slot.facilityId !== 'bay1' && w.tick % 100 === 0) upstairsStays++
          }
        },
      })
      expect(end.counters['visits.done'], `seed ${seed}`).toBeGreaterThan(5)
    }
    expect(rides).toBeGreaterThan(100)
    expect(upstairsStays).toBeGreaterThan(100)
  }, 120_000)
})

describe('a business with one level', () => {
  it.each([
    ['base', testPackInput(), ['helper', 'annex', 'bay2', 'shoes'], '4302c3eb'],
    ['three sections', threeSectionInput(), ['helper', 'yard', 'annex', 'bay2'], '556d41d1'],
    ['lane', lanePackInput(), ['helper', 'side', 'shoes'], '1d88160e'],
  ])('plays exactly as it did before there were levels: %s', (_name, input, shoppingList, hash) => {
    expect(hashState(play(loadPack(input), { ticks: 6000, seed: 7, shoppingList }))).toBe(hash)
  })
})
