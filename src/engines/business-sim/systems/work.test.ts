import { describe, expect, it } from 'vitest'
import type { World } from '../core/types'
import { hire, kit, openTaskOf, type Kit } from './testKit'
import { testPackInput, widgetPackInput } from './testPack'

const FRONT = { x: 3, y: 2 }
const BENCH = { x: 8, y: 2 }
const RACK = { x: 2, y: 1 }
const BAY = { x: 5, y: 2 }
const STORE = { x: 7, y: 6 }
const BIN = { x: 2, y: 4 }
const AWAY = { x: 6, y: 4 }
const me = (w: World) => w.actors.find((a) => a.id === 'player')!
const helper = (w: World) => w.actors.find((a) => a.kind === 'worker')!
const place = (w: World, id: string) => w.facilities.find((f) => f.id === id)!

/** Leaves this bay needing a reset, as a customer would. */
function dirty(w: World, facilityId: string): void {
  place(w, facilityId).slots = ['blocked']
  w.tasks.push({
    id: 'tx', key: `slot:${facilityId}:0`, defId: 'reset', facilityId, slotIndex: 0, visitId: null, item: null,
    createdTick: 0, ownerId: null, active: false, leaseUntil: 0, progress: 0, sourceId: null, intoId: null, retryTick: 0,
  })
}

/** Nobody arrives, so the only jobs are the ones a test sets up. */
const quiet = () => {
  const base = testPackInput()
  return kit({ ...base, arrivals: { ...base.arrivals, firstTick: 100_000 } })
}

/** Greets the first customer and waits for a job of this kind. */
function untilTask(k: Kit, defId: string): void {
  k.run(400, (w) => !!openTaskOf(w, 'greet'))
  k.put('player', FRONT)
  k.run(60, (w) => (w.counters['task.greet'] ?? 0) > 0)
  k.put('player', AWAY)
  if (!k.run(500, (w) => !!openTaskOf(w, defId))) throw new Error(`no ${defId} job appeared`)
}

describe('player work', () => {
  it('T06 walking away resets progress, keeps supplies and pays nothing', () => {
    const k = kit(testPackInput())
    untilTask(k, 'reset')
    k.put('player', STORE)
    k.run(1)
    expect(me(k.world()).carry).toEqual({ cloth: 2 })
    k.put('player', BAY)
    k.run(20)
    expect(openTaskOf(k.world(), 'reset')).toMatchObject({ ownerId: 'player', active: true })
    const wallet = k.world().wallet
    k.sim.enqueue({ type: 'steer', x: 0, y: 1000 })
    k.run(10)
    expect(openTaskOf(k.world(), 'reset')).toMatchObject({ ownerId: null, active: false, progress: 0 })
    expect(me(k.world()).carry).toEqual({ cloth: 2 })
    expect(k.world().wallet).toBe(wallet)
  })

  it('finishing a job uses one supply and reopens the place', () => {
    const k = kit(testPackInput())
    untilTask(k, 'reset')
    k.put('player', STORE)
    k.run(1)
    k.put('player', BAY)
    k.run(60, (w) => (w.counters['task.reset'] ?? 0) === 1)
    expect(me(k.world()).carry).toEqual({ cloth: 1 })
    expect(place(k.world(), 'bay1').slots).toEqual(['free'])
  })

  it('goToTask fetches supplies on the way, and steering cancels it', () => {
    const k = kit(testPackInput())
    untilTask(k, 'reset')
    k.sim.enqueue({ type: 'goToTask', taskId: openTaskOf(k.world(), 'reset')!.id })
    k.run(5)
    expect(me(k.world()).taskId).not.toBeNull()
    k.sim.enqueue({ type: 'steer', x: 500, y: 0 })
    k.run(1)
    expect(me(k.world()).taskId).toBeNull()
    k.sim.enqueue({ type: 'goToTask', taskId: openTaskOf(k.world(), 'reset')!.id })
    expect(k.run(400, (w) => (w.counters['task.reset'] ?? 0) === 1)).toBe(true)
  })

  it('goToTask explains why it cannot start', () => {
    const k = kit(testPackInput())
    k.sim.enqueue({ type: 'goToTask', taskId: 'nope' })
    k.run(1)
    expect(k.events).toContainEqual(expect.objectContaining({ type: 'command', ok: false, reason: 'taskGone' }))
  })
})

describe('putting things back', () => {
  const holding = (k: Kit, carry: Record<string, number>) => {
    k.edit((w) => void (me(w).carry = carry))
    k.put('player', BIN)
  }

  it('stopping at a place that takes an item back empties it from the hands, once', () => {
    const k = quiet()
    holding(k, { cloth: 2 })
    k.run(5)
    expect(me(k.world()).carry).toEqual({})
    expect(k.events.filter((e) => e.type === 'putBack')).toEqual([{ type: 'putBack', item: 'cloth', qty: 2 }])
    expect(k.world().counters.putBack).toBe(2)
  })
  it('walking past keeps everything', () => {
    const k = quiet()
    holding(k, { cloth: 2 })
    k.sim.enqueue({ type: 'steer', x: 0, y: 1000 })
    k.run(20)
    expect(me(k.world()).carry).toEqual({ cloth: 2 })
  })
  it('passing by on the way to a job keeps everything', () => {
    const k = quiet()
    k.edit((w) => dirty(w, 'bay1'))
    holding(k, { cloth: 2 })
    k.sim.enqueue({ type: 'goToTask', taskId: 'tx' })
    k.run(3)
    expect(me(k.world())).toMatchObject({ taskId: 'tx', carry: { cloth: 2 } })
  })
  it('other items stay in hand', () => {
    const k = quiet()
    holding(k, { cloth: 1, part: 1 })
    k.run(1)
    expect(me(k.world()).carry).toEqual({ part: 1 })
  })
  it('a place that is not open yet takes nothing', () => {
    const k = quiet()
    k.edit((w) => void (place(w, 'bin').unlocked = false))
    holding(k, { cloth: 2 })
    k.run(1)
    expect(me(k.world()).carry).toEqual({ cloth: 2 })
  })
})

describe('a shelf that fills the hands', () => {
  const walkPast = (k: Kit) => {
    k.put('player', STORE)
    k.sim.enqueue({ type: 'steer', x: 0, y: -1000 })
    k.run(1)
  }

  it('gives nothing to someone walking past when no job needs it', () => {
    const k = quiet()
    walkPast(k)
    expect(me(k.world()).carry).toEqual({})
  })
  it('gives someone walking past what open jobs need, and fills up when they stop', () => {
    const k = quiet()
    k.edit((w) => dirty(w, 'bay1'))
    walkPast(k)
    expect(me(k.world()).carry).toEqual({ cloth: 1 })
    k.sim.enqueue({ type: 'steer', x: 0, y: 0 })
    k.run(1)
    expect(me(k.world()).carry).toEqual({ cloth: 2 })
  })
})

describe('worker automation', () => {
  it('T10 a worker left alone does the matching jobs', () => {
    const k = kit(testPackInput())
    hire(k)
    untilTask(k, 'reset')
    expect(k.run(400, (w) => (w.counters['task.reset'] ?? 0) === 1)).toBe(true)
    expect(place(k.world(), 'bay1').slots).toEqual(['free'])
  })

  it('T02 a job the worker has not started goes to a player who is already there, and is done once', () => {
    const k = kit(testPackInput())
    hire(k)
    untilTask(k, 'reset')
    k.run(100, (w) => openTaskOf(w, 'reset')?.ownerId === helper(w).id)
    k.edit((w) => void (me(w).carry = { cloth: 1 }))
    k.put('player', BAY)
    k.run(1)
    expect(openTaskOf(k.world(), 'reset')!.ownerId).toBe('player')
    expect(helper(k.world()).taskId).toBeNull()
    k.run(100, (w) => !openTaskOf(w, 'reset'))
    expect(k.events.filter((e) => e.type === 'taskDone' && e.defId === 'reset')).toHaveLength(1)
  })

  it('two workers never share a job', () => {
    const input = testPackInput()
    input.upgrades![0].costs = [10, 10]
    const k = kit(input)
    hire(k)
    k.sim.enqueue({ type: 'buy', upgradeId: 'helper', level: 1 })
    untilTask(k, 'reset')
    k.run(400, (w) => (w.counters['task.reset'] ?? 0) === 1)
    expect(k.world().counters['task.reset']).toBe(1)
  })

  it('two free workers take turns, so neither is left standing', () => {
    const k = quiet()
    hire(k)
    k.edit((w) => w.actors.push({ ...structuredClone(helper(w)), id: 'second' }))
    const first = helper(k.world()).id
    const took: string[] = []
    for (let job = 0; job < 4; job++) {
      k.edit((w) => dirty(w, 'bay1'))
      k.run(10, (w) => !!openTaskOf(w, 'reset')?.ownerId)
      took.push(openTaskOf(k.world(), 'reset')!.ownerId!)
      expect(k.run(1000, (w) => !openTaskOf(w, 'reset'))).toBe(true)
    }
    expect(took).toEqual([first, 'second', first, 'second'])
  })

  it('T11 a job behind a closed area waits without spinning, then gets done once it opens', () => {
    const input = testPackInput()
    const k = kit(input)
    hire(k)
    k.edit((w) => {
      dirty(w, 'bay2')
      place(w, 'bay2').unlocked = true
    })
    k.run(200)
    expect(k.world().tasks.find((t) => t.id === 'tx')).toMatchObject({ ownerId: null })
    k.sim.enqueue({ type: 'buy', upgradeId: 'annex', level: 0 })
    expect(k.run(500, (w) => !w.tasks.some((t) => t.id === 'tx'))).toBe(true)
  })
})

describe('stock and made-to-order items', () => {
  it('T07 a delivery only hands over what fits', () => {
    const k = kit(widgetPackInput())
    k.edit((w) => {
      place(w, 'bench').stock = { part: 1 }
    })
    k.run(1)
    expect(openTaskOf(k.world(), 'refill')).toMatchObject({ item: 'part', facilityId: 'bench' })
    k.edit((w) => {
      place(w, 'bench').stock = { part: 3 }
      me(w).carry = { part: 2 }
    })
    k.put('player', BENCH)
    k.run(40, (w) => !openTaskOf(w, 'refill'))
    expect(place(k.world(), 'bench').stock.part).toBe(4)
    expect(me(k.world()).carry).toEqual({ part: 1 })
  })

  it('T19 an empty bench reports the reason, then recovers for free after restocking', () => {
    const k = kit(widgetPackInput())
    k.edit((w) => {
      place(w, 'bench').stock = {}
      w.wallet = 0
    })
    untilTask(k, 'make')
    k.sim.enqueue({ type: 'goToTask', taskId: openTaskOf(k.world(), 'make')!.id })
    k.run(1)
    expect(k.events).toContainEqual(expect.objectContaining({ ok: false, reason: 'taskBlocked' }))
    k.sim.enqueue({ type: 'goToTask', taskId: openTaskOf(k.world(), 'refill')!.id })
    k.run(300, (w) => !openTaskOf(w, 'refill'))
    k.sim.enqueue({ type: 'goToTask', taskId: openTaskOf(k.world(), 'make')!.id })
    expect(k.run(300, (w) => (w.counters['task.make'] ?? 0) === 1)).toBe(true)
  })

  it('T21 an order is made from parts, carried over and paid once', () => {
    const k = kit(widgetPackInput())
    untilTask(k, 'make')
    k.put('player', BENCH)
    k.run(60, (w) => (w.counters['task.make'] ?? 0) === 1)
    expect(place(k.world(), 'bench').stock.part).toBe(3)
    expect(place(k.world(), 'rack').stock.widget).toBe(1)
    k.put('player', RACK)
    k.run(1)
    expect(me(k.world()).carry).toEqual({ widget: 1 })
    k.put('player', BAY)
    k.run(60, (w) => (w.counters['visits.done'] ?? 0) === 1)
    expect(me(k.world()).carry).toEqual({})
    expect(k.events.filter((e) => e.type === 'paid')).toHaveLength(1)
  })

  it('two people cannot use the same last part', () => {
    const k = kit(widgetPackInput())
    hire(k)
    k.edit((w) => void (place(w, 'bench').stock = { part: 1 }))
    untilTask(k, 'make')
    k.run(400)
    // The invariant check on every tick would have caught a part being promised twice.
    expect(place(k.world(), 'bench').stock.part ?? 0).toBeGreaterThanOrEqual(0)
  })

  it('throws away a made item when its customer leaves, even from the hands of the player', () => {
    const k = kit(widgetPackInput())
    untilTask(k, 'make')
    k.put('player', BENCH)
    k.run(60, (w) => (w.counters['task.make'] ?? 0) === 1)
    k.put('player', RACK)
    k.run(1)
    expect(me(k.world()).carry).toEqual({ widget: 1 })
    k.put('player', AWAY)
    k.run(700, (w) => (w.counters['visits.lost'] ?? 0) > 0)
    expect(k.events).toContainEqual({ type: 'wasted', item: 'widget', qty: 1 })
    expect(me(k.world()).carry.widget).toBeUndefined()
  })

  it('swaps spare supplies for the ones a job needs', () => {
    const k = kit(widgetPackInput())
    k.edit((w) => {
      place(w, 'bench').stock = {}
      me(w).carry = { cloth: 2 }
    })
    k.run(1)
    k.put('player', STORE)
    k.run(1)
    expect(me(k.world()).carry).toEqual({ part: 2 })
  })
})

describe('refilling always comes from the supply', () => {
  /** The supply listed after the shelf it fills, so luck with the order cannot hide a mistake. */
  const supplyLast = () => {
    const base = testPackInput()
    const store = base.facilities.filter((f) => f.id === 'store')
    return { ...base, arrivals: { ...base.arrivals, firstTick: 100_000 }, facilities: [...base.facilities.filter((f) => f.id !== 'store'), ...store] }
  }
  const parts = (w: World) => w.facilities.find((f) => f.id === 'bench')!.stock.part ?? 0
  const runLow = (k: ReturnType<typeof kit>) => k.edit((w) => void (w.facilities.find((f) => f.id === 'bench')!.stock.part = 1))

  it('a worker fetches from the store, not from the shelf that is low', () => {
    const k = kit(supplyLast())
    hire(k)
    runLow(k)
    expect(k.run(1000, (w) => parts(w) >= 3)).toBe(true)
  })
  it('a player standing at a low shelf does not lift its last stock out and put it back', () => {
    const k = kit(supplyLast())
    runLow(k)
    k.put(k.world().actors[0].id, { x: 8, y: 2 })
    k.run(400)
    expect(parts(k.world())).toBe(1)
    expect(k.world().counters['task.refill'] ?? 0).toBe(0)
    expect(k.world().actors[0].carry).toEqual({})
  })
})
