import { describe, expect, it } from 'vitest'
import type { PackInput } from '../content/schema'
import { loadPack } from '../content/validate'
import { hashState } from '../core/hash'
import { pileAmount, purseAmount, tillOverdue } from '../core/money'
import type { SimEvent, World } from '../core/types'
import { checkInvariants } from './invariants'
import { nextCommands } from './policy'
import { createSim } from './sim'
import { cashPackInput } from './testCashPack'
import { hire, kit, openTaskOf, play, type Kit } from './testKit'
import { testPackInput } from './testPack'

const FRONT = { x: 3, y: 2 }
const BAY = { x: 5, y: 2 }
const STORE = { x: 7, y: 6 }
const AWAY = { x: 6, y: 4 }

const oneCustomer = (): PackInput => {
  const base = cashPackInput()
  return { ...base, goals: [], arrivals: { ...base.arrivals, firstTick: 5, everyTicks: 100_000 } }
}
const piled = (e: SimEvent) => e.type === 'leftMoney'

/** Serves the one customer until they have left their money at the bay. */
function untilPile(k: Kit): void {
  k.run(400, (w) => !!openTaskOf(w, 'greet'))
  k.put('player', FRONT)
  k.run(60, (w) => (w.counters['task.greet'] ?? 0) > 0)
  k.put('player', AWAY)
  if (!k.run(600, (w) => pileAmount(w, 'bay1') > 0)) throw new Error('no pile')
}
const gather = (k: Kit) => {
  k.put('player', BAY)
  if (!k.run(60, (w) => pileAmount(w, 'bay1') === 0)) throw new Error('not collected')
}

describe('money left behind', () => {
  it('leaves the price on the place as a pile with one job, and touches nothing else', () => {
    const k = kit(oneCustomer())
    untilPile(k)
    const w = k.world()
    expect(pileAmount(w, 'bay1')).toBe(24)
    expect(w.wallet).toBe(100)
    expect(w.counters.earned).toBeUndefined()
    expect(w.ledger).toEqual([])
    expect(w.tasks.filter((t) => t.defId === 'gather')).toEqual([expect.objectContaining({ key: 'cash:bay1', facilityId: 'bay1' })])
    expect(k.events.find(piled)).toMatchObject({ type: 'leftMoney', facilityId: 'bay1', amount: 24 })
    expect(k.events.some((e) => e.type === 'paid')).toBe(false)
  })

  it('goes to another place that collects for this one', () => {
    const base = oneCustomer()
    const k = kit({ ...base, facilities: base.facilities.map((f) => (f.id === 'bay1' ? { ...f, payAt: 'front' } : f)) })
    k.run(400, (w) => !!openTaskOf(w, 'greet'))
    k.put('player', FRONT)
    k.run(60, (w) => (w.counters['task.greet'] ?? 0) > 0)
    k.put('player', AWAY)
    expect(k.run(600, (w) => pileAmount(w, 'front') > 0)).toBeTruthy()
    expect(pileAmount(k.world(), 'bay1')).toBe(0)
    expect(openTaskOf(k.world(), 'gather')).toMatchObject({ key: 'cash:front', facilityId: 'front' })
    expect(checkInvariants(k.world(), loadPack(base))).toEqual([])
  })

  it('refuses a place to pay at that does not exist', () => {
    const base = cashPackInput()
    const facilities = base.facilities.map((f) => (f.id === 'bay1' ? { ...f, payAt: 'nowhere' } : f))
    expect(() => loadPack({ ...base, facilities })).toThrow(/pays at unknown facility "nowhere"/)
  })

  it('walking past collects it into the purse and asks for it to be taken to the till', () => {
    const k = kit(oneCustomer())
    untilPile(k)
    gather(k)
    const w = k.world()
    expect(purseAmount(w)).toBe(24)
    expect(w.counters['pile.bay1']).toBeUndefined()
    expect(w.wallet).toBe(100)
    expect(openTaskOf(w, 'stash')).toMatchObject({ key: 'cash:bank', facilityId: 'front' })
  })

  it('banking posts one entry, adds it all to the wallet and counts it as earned', () => {
    const k = kit(oneCustomer())
    untilPile(k)
    gather(k)
    k.put('player', FRONT)
    k.run(60, (w) => purseAmount(w) === 0)
    const w = k.world()
    expect(w.wallet).toBe(100 + 24)
    expect(w.ledger.filter((e) => e.amount === 24)).toEqual([expect.objectContaining({ reason: 'Money' })])
    expect(w.counters.earned).toBe(24)
    expect(w.counters.purse).toBeUndefined()
    expect(openTaskOf(w, 'stash')).toBeUndefined()
    expect(k.events.find((e) => e.type === 'banked')).toMatchObject({ amount: 24 })
  })

  it('collecting comes before tidying the same spot, and tidying then goes on by itself', () => {
    const k = kit(oneCustomer())
    untilPile(k)
    k.put('player', STORE)
    k.run(1)
    k.sim.enqueue({ type: 'goToTask', taskId: openTaskOf(k.world(), 'reset')!.id })
    k.run(400, (w) => (w.counters['task.reset'] ?? 0) > 0)
    expect(k.world().counters['task.reset']).toBe(1)
    expect(purseAmount(k.world())).toBe(24)
    const done = k.events.flatMap((e) => (e.type === 'taskDone' ? [e.defId] : []))
    expect(done.indexOf('gather')).toBeLessThan(done.indexOf('reset'))
  })

  it('collects first when the player is only standing there with both waiting', () => {
    const k = kit(oneCustomer())
    untilPile(k)
    k.put('player', STORE)
    k.run(1)
    k.put('player', BAY)
    k.run(1)
    expect(openTaskOf(k.world(), 'gather')).toMatchObject({ ownerId: 'player' })
  })

  it('never takes money away: waiting a long time, and helpers, leave the pile alone', () => {
    const k = kit(oneCustomer())
    untilPile(k)
    hire(k)
    k.run(3000)
    expect(pileAmount(k.world(), 'bay1')).toBe(24)
  })

  it('a pile that grows while being collected loses nothing, and further piles join the purse', () => {
    const k = kit(oneCustomer())
    untilPile(k)
    k.put('player', BAY)
    k.run(1)
    k.edit((w) => (w.counters['pile.bay1'] += 7))
    k.put('player', BAY)
    k.run(60, (w) => pileAmount(w, 'bay1') === 0)
    expect(purseAmount(k.world())).toBe(31)
    k.edit((w) => {
      w.counters['pile.bay1'] = 5
      w.tasks.push({ ...w.tasks[0], id: 't999', key: 'cash:bay1', defId: 'gather', facilityId: 'bay1', slotIndex: null, visitId: null, ownerId: null, active: false, progress: 0 })
      w.nextId = 1000
    })
    gather(k)
    expect(purseAmount(k.world())).toBe(36)
    expect(k.world().tasks.filter((t) => t.defId === 'stash')).toHaveLength(1)
  })

  it('adds a rush tip to the pile and counts it as a tip at once', () => {
    const base = oneCustomer()
    const k = kit({ ...base, rush: { label: 'Busy', icon: '!', everyTicks: 4000, warnTicks: 100, lastTicks: 100_000, arrivals: 1, tipPercent: 25 } })
    k.edit((w) => (w.counters['rush.at'] = 1))
    untilPile(k)
    expect(pileAmount(k.world(), 'bay1')).toBe(30)
    expect(k.world().counters.tips).toBe(6)
  })

  it('says when the purse has been waiting long enough for the till to be pointed at', () => {
    const k = kit(oneCustomer())
    untilPile(k)
    expect(tillOverdue(k.world())).toBeNull()
    gather(k)
    k.put('player', AWAY)
    k.run(100)
    expect(tillOverdue(k.world())).toBeNull()
    k.run(120)
    expect(tillOverdue(k.world())).toBe('front')
  })
})

describe('money left behind: saving and rules', () => {
  const pack = loadPack(oneCustomer())
  const scene = () => {
    const k = kit(oneCustomer())
    untilPile(k)
    return k
  }
  const restored = (change: (w: World) => void): World => {
    const world = structuredClone(scene().world())
    change(world)
    const sim = createSim(pack, 1)
    sim.restore(world)
    expect(checkInvariants(sim.snapshot(), pack)).toEqual([])
    return sim.snapshot()
  }

  it('survives saving and loading unchanged', () => {
    const world = scene().world()
    expect(restored(() => {})).toEqual(world)
  })
  it('gives a pile or purse its job back', () => {
    const world = restored((w) => {
      w.tasks = w.tasks.filter((t) => t.defId !== 'gather')
      w.counters.purse = 9
    })
    expect(openTaskOf(world, 'gather')).toMatchObject({ facilityId: 'bay1' })
    expect(openTaskOf(world, 'stash')).toMatchObject({ facilityId: 'front' })
  })
  it('moves a pile at an unknown place into the purse', () => {
    const world = restored((w) => (w.counters['pile.gone'] = 11))
    expect(world.counters['pile.gone']).toBeUndefined()
    expect(purseAmount(world)).toBe(11)
  })
  it('drops a money job that has no money', () => {
    const world = restored((w) => delete w.counters['pile.bay1'])
    expect(openTaskOf(world, 'gather')).toBeUndefined()
  })
  it('breaks a rule when a pile or purse and its job disagree', () => {
    const world = scene().world()
    const broken = (change: (w: World) => void) => {
      const w = structuredClone(world)
      change(w)
      return checkInvariants(w, pack).join()
    }
    expect(broken((w) => delete w.counters['pile.bay1'])).toMatch(/bay1/)
    expect(broken((w) => (w.tasks = w.tasks.filter((t) => t.defId !== 'gather')))).toMatch(/bay1/)
    expect(broken((w) => (w.counters.purse = 3))).toMatch(/purse/)
  })

  it('changes nothing in a pack without cash', () => {
    const hashes = [1, 2].map(() => hashState(play(loadPack(testPackInput()), { ticks: 3000, shoppingList: ['helper', 'annex', 'bay2'] })))
    // Recorded before money could be left behind.
    expect(hashes).toEqual([PLAIN_HASH, PLAIN_HASH])
  })
})
const PLAIN_HASH = 'c3c3efa3'

describe('the scripted player with money', () => {
  const pack = loadPack(cashPackInput())

  it('collects and banks, keeping every rule', () => {
    const world = play(pack, { ticks: 6000, shoppingList: ['helper', 'annex', 'bay2'] })
    expect(world.counters['task.stash']).toBeGreaterThan(0)
    expect(world.counters.bought).toBe(3)
  })

  const scene = (purse: number, wallet: number, piles: number): World => {
    const k = kit(oneCustomer())
    untilPile(k)
    k.edit((w) => {
      w.counters.purse = purse
      w.wallet = wallet
      if (piles === 0) {
        delete w.counters['pile.bay1']
        w.tasks = w.tasks.filter((t) => t.defId !== 'gather')
      }
      // Only money jobs, so the choice is between them.
      w.tasks = w.tasks.filter((t) => t.defId === 'gather')
      w.tasks.push({ id: 't999', key: 'cash:bank', defId: 'stash', facilityId: 'front', slotIndex: null, visitId: null, item: null, createdTick: 0, ownerId: null, active: false, leaseUntil: 0, progress: 0, sourceId: null, intoId: null, retryTick: 0 })
      w.nextId = 1000
      w.counters.bought = 0
    })
    return k.world()
  }
  const chosen = (world: World) => {
    const go = nextCommands(world, loadPack(oneCustomer()), { shoppingList: ['helper'], works: true }).find((c) => c.type === 'goToTask')
    return go?.type === 'goToTask' ? world.tasks.find((t) => t.id === go.taskId)?.defId : undefined
  }

  it('gathers the waiting pile before walking to the till', () => expect(chosen(scene(10, 0, 1))).toBe('gather'))
  it('banks when nothing else is lying about', () => expect(chosen(scene(10, 0, 0))).toBe('stash'))
  it('banks at once when that pays for the next thing', () => expect(chosen(scene(60, 0, 1))).toBe('stash'))
})
