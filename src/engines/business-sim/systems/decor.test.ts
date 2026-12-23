import { describe, expect, it } from 'vitest'
import { effectivePack, styleOf } from '../content/layouts'
import { loadPack } from '../content/validate'
import { tileCentre, tileOf } from '../core/grid'
import type { Command, Tile, World } from '../core/types'
import { bonusPercent, canArrange, optionState } from './decor'
import { checkInvariants } from './invariants'
import { nextCommands } from './policy'
import { createSim, parseWorld } from './sim'
import { cashPackInput } from './testCashPack'
import { decorPackInput } from './testDecorPack'
import { hire, kit, play, type Kit } from './testKit'
import { partnerPackInput } from './partnerPack'
import { testPackInput } from './testPack'

const pack = loadPack(decorPackInput())
const decorate = (k: Kit, spotId: string, partId: string, option: number) => send(k, { type: 'decorate', spotId, partId, option })
const arrange = (k: Kit, layout: number, spotId = 'nook') => send(k, { type: 'arrange', spotId, layout })

/** Sends a command and says why it was refused, or null. */
function send(k: Kit, command: Command): string | null {
  k.sim.enqueue(command)
  k.run(1)
  const last = k.events.findLast((e) => e.type === 'command')
  return last && !last.ok ? last.reason : null
}
const at = (w: World, t: Tile) => tileOf(w.actors[0].pos).x === t.x && tileOf(w.actors[0].pos).y === t.y

describe('decorating', () => {
  it('buys an option once and then uses it in any spot that has the part', () => {
    const k = kit(decorPackInput())
    k.edit((w) => void Object.assign(w, { wallet: 100, levels: { annex: 1, bay2: 1 }, zones: ['annex'] }))
    k.edit((w) => void (w.facilities.find((f) => f.id === 'bay2')!.unlocked = true))
    expect(decorate(k, 'nook', 'floor', 2)).toBeNull()
    expect(k.world().wallet).toBe(70)
    expect(k.world().counters).toMatchObject({ 'style.nook.floor': 2, 'owned.floor.sea': 1, decorated: 1 })
    expect(k.world().ledger.at(-1)).toMatchObject({ id: 'decor:floor:sea', amount: -30 })
    expect(decorate(k, 'den', 'floor', 2)).toBeNull()
    expect(k.world().wallet).toBe(70)
    expect(k.world().counters.decorated).toBe(2)
    expect(k.world().counters.bought ?? 0).toBe(0)
  })

  it('counts only a choice that differs from the one before', () => {
    const k = kit(decorPackInput())
    expect(decorate(k, 'nook', 'floor', 1)).toBeNull()
    expect(decorate(k, 'nook', 'floor', 1)).toBeNull()
    expect(k.world().counters.decorated).toBe(1)
    expect(decorate(k, 'nook', 'floor', 0)).toBeNull()
    expect(styleOf(k.world(), pack.decorating!.spots[0], 'floor', pack)).toBe(0)
    expect(k.world().counters.decorated).toBe(2)
  })

  it('refuses what is unknown, locked or too dear, changing nothing', () => {
    const k = kit(decorPackInput())
    const before = k.world().wallet
    expect(decorate(k, 'nothing', 'floor', 1)).toBe('unknown')
    expect(decorate(k, 'nook', 'nothing', 1)).toBe('unknown')
    expect(decorate(k, 'nook', 'floor', 9)).toBe('unknown')
    expect(decorate(k, 'den', 'floor', 1)).toBe('locked')
    k.edit((w) => void (w.wallet = 5))
    expect(decorate(k, 'nook', 'floor', 2)).toBe('tooExpensive')
    expect(k.world().counters.decorated ?? 0).toBe(0)
    expect(before).toBe(100)
  })

  it('gives a goal option free once the goal is done', () => {
    const k = kit(decorPackInput())
    expect(decorate(k, 'nook', 'walls', 2)).toBe('locked')
    k.edit((w) => void w.goalsDone.push('first'))
    expect(optionState(k.world(), pack, 'walls', 2)).toBe('yours')
    expect(decorate(k, 'nook', 'walls', 2)).toBeNull()
    expect(k.world().wallet).toBe(100)
  })

  it('adds the bonus to payments made from that spot, rush tips included', () => {
    const k = kit(decorPackInput())
    k.edit((w) => void (w.wallet = 200))
    decorate(k, 'nook', 'floor', 2)
    decorate(k, 'nook', 'walls', 1)
    decorate(k, 'nook', 'bay', 1)
    expect(bonusPercent(k.world(), pack, 'bay1')).toBe(25)
    expect(bonusPercent(k.world(), pack, 'front')).toBe(0)
    let first = 0
    play(pack, { ticks: 1500, from: k.world(), onTick: (w) => void (first ||= w.counters.earned ?? 0) })
    // 24 and a quarter more.
    expect(first).toBe(30)
  })

  it('adds the bonus to a pile left behind', () => {
    const k = kit(decorPackInput(cashPackInput()))
    k.edit((w) => void (w.wallet = 200))
    decorate(k, 'nook', 'floor', 2)
    let pile = 0
    play(loadPack(decorPackInput(cashPackInput())), {
      ticks: 1500, from: k.world(),
      onTick: (w) => void (pile ||= w.counters['pile.bay1'] ?? 0),
    })
    // 24 and a tenth more, to the nearest coin.
    expect(pile).toBe(26)
  })

  it('puts the rush tip on the price with its bonus', () => {
    const rush = { label: 'Busy', icon: '!', everyTicks: 20, warnTicks: 10, lastTicks: 100_000, arrivals: 10, tipPercent: 50 }
    const busy = loadPack({ ...decorPackInput(), rush })
    const world = createSim(busy, 1).snapshot()
    const styled = { ...world, counters: { 'style.nook.floor': 2, 'style.nook.walls': 1, 'style.nook.bay': 1 } }
    let first = 0
    play(busy, { ticks: 2000, from: styled, onTick: (w) => void (first ||= w.counters.earned ?? 0) })
    // 24, a quarter more for the look, and then half again for the rush.
    expect(first).toBe(45)
  })

  it('counts for goals', () => {
    const base = decorPackInput()
    const k = kit({ ...base, goals: [...base.goals!, { id: 'pretty', label: 'Decorate', counter: 'decorated', target: 1 }] })
    decorate(k, 'nook', 'floor', 1)
    expect(k.world().goalsDone).toContain('pretty')
  })

  it('takes a save from before the pack had any decorating', () => {
    const old = createSim(loadPack(testPackInput()), 1)
    old.step(600)
    const loaded = parseWorld(JSON.parse(JSON.stringify(old.snapshot())), pack)
    expect(loaded).toEqual(old.snapshot())
    expect(play(pack, { ticks: 600, from: loaded }).counters.moved).toBeGreaterThan(0)
  })

  it('counts a saved number that no longer exists as the first', () => {
    const world = createSim(pack, 1).snapshot()
    const odd = { ...world, counters: { 'style.nook.floor': 40, 'layout.nook': 9 } }
    expect(styleOf(odd, pack.decorating!.spots[0], 'floor', pack)).toBe(0)
    expect(effectivePack(pack, odd.counters)).toBe(pack)
    expect(parseWorld(odd, pack)).toBeTruthy()
  })
})

describe('arranging', () => {
  const free = (): Kit => {
    const k = kit(decorPackInput())
    k.edit((w) => void (w.nextSpawnTick = 1_000_000))
    return k
  }

  it('moves the facility, and the game plays on with it', () => {
    const k = kit(decorPackInput())
    expect(arrange(k, 1)).toBeNull()
    expect(k.world().counters).toMatchObject({ 'layout.nook': 1, decorated: 1 })
    k.edit((w) => void (w.wallet = 200))
    hire(k)
    const earned = play(loadPack(decorPackInput()), { ticks: 3000, from: k.world() })
    expect(earned.counters['visits.done']).toBeGreaterThan(3)
  })

  it('turns a facility and finds routes around the new solids', () => {
    const k = free()
    expect(arrange(k, 2)).toBeNull()
    k.put('player', { x: 7, y: 1 })
    k.sim.enqueue({ type: 'steer', x: -1000, y: 0 })
    k.run(100)
    // Stops at the turned bay, which now reaches to the left.
    expect(tileOf(k.world().actors[0].pos).x).toBe(6)
  })

  it('moves the player off furniture that lands on them', () => {
    const k = free()
    k.put('player', { x: 6, y: 1 })
    expect(arrange(k, 1)).toBeNull()
    expect(at(k.world(), { x: 6, y: 1 })).toBe(false)
    expect(checkInvariants(k.world(), pack)).toEqual([])
  })

  it('moves a helper who is only standing about, too', () => {
    const k = free()
    hire(k)
    const worker = k.world().actors.find((a) => a.kind === 'worker')!
    k.put(worker.id, { x: 6, y: 1 })
    expect(arrange(k, 1)).toBeNull()
    expect(k.world().counters['layout.nook']).toBe(1)
    expect(checkInvariants(k.world(), pack)).toEqual([])
  })

  /** The place is being used, and nobody does anything about it. */
  const inUse = (): Kit => {
    const k = free()
    k.edit((w) => void (w.facilities.find((f) => f.id === 'bay1')!.slots = ['blocked']))
    k.edit((w) => void w.tasks.push({
      id: 't9', key: 'slot:bay1:0', defId: 'reset', facilityId: 'bay1', slotIndex: 0, visitId: null, item: null, createdTick: 0,
      ownerId: null, active: false, leaseUntil: 0, progress: 0, sourceId: null, intoId: null, retryTick: 0,
    }))
    k.edit((w) => void (w.nextId = 20))
    return k
  }
  const tidied = (k: Kit) => {
    k.edit((w) => void (w.facilities.find((f) => f.id === 'bay1')!.slots = ['free']))
    k.edit((w) => void (w.tasks = []))
    k.run(1)
  }

  it('waits until the place is free, then moves by itself', () => {
    const k = inUse()
    expect(arrange(k, 1)).toBeNull()
    expect(k.world().counters).toMatchObject({ 'wish.nook': 2 })
    expect(k.world().counters['layout.nook']).toBeUndefined()
    expect(k.world().counters.decorated ?? 0).toBe(0)
    k.run(50)
    expect(k.world().counters['layout.nook']).toBeUndefined()
    tidied(k)
    expect(k.world().counters).toMatchObject({ 'layout.nook': 1, decorated: 1 })
    expect(k.world().counters['wish.nook']).toBeUndefined()
  })

  it('keeps a wish over a reload, takes the latest one, and drops it when she goes back', () => {
    const k = inUse()
    arrange(k, 1)
    arrange(k, 2)
    expect(parseWorld(JSON.parse(JSON.stringify(k.world())), pack).counters['wish.nook']).toBe(3)
    arrange(k, 0)
    expect(k.world().counters['wish.nook']).toBeUndefined()
    tidied(k)
    expect(k.world().counters['layout.nook'] ?? 0).toBe(0)
  })

  it('drops a wish for a layout that no longer exists', () => {
    const k = free()
    k.edit((w) => void (w.counters['wish.nook'] = 9))
    k.run(1)
    expect(k.world().counters['wish.nook']).toBeUndefined()
    expect(k.world().counters['layout.nook']).toBeUndefined()
  })

  it('gives a place with a wish to nobody new, so that its turn always comes', () => {
    const sim = createSim(pack, 1)
    let asked = false
    let wait = 0
    for (let i = 0; i < 4000; i++) {
      for (const c of nextCommands(sim.snapshot(), pack, { shoppingList: [], works: true })) sim.enqueue(c)
      if (!asked && sim.snapshot().facilities.find((f) => f.id === 'bay1')!.slots[0] === 'inUse') {
        asked = true
        sim.enqueue({ type: 'arrange', spotId: 'nook', layout: 1 })
      }
      sim.step()
      if (sim.snapshot().counters['wish.nook']) wait++
    }
    expect(sim.snapshot().counters['layout.nook']).toBe(1)
    expect(asked).toBe(true)
    expect(wait).toBeGreaterThan(0)
    expect(wait).toBeLessThan(1200)
  })

  it('knows when the place or a job there is in use', () => {
    const k = free()
    k.edit((w) => void (w.facilities.find((f) => f.id === 'bay1')!.slots = ['blocked']))
    k.edit((w) => void w.tasks.push({
      id: 't9', key: 'slot:bay1:0', defId: 'reset', facilityId: 'bay1', slotIndex: 0, visitId: null, item: null, createdTick: 0,
      ownerId: null, active: false, leaseUntil: 0, progress: 0, sourceId: null, intoId: null, retryTick: 0,
    }))
    k.edit((w) => void (w.nextId = 20))
    expect(canArrange(k.world(), pack.decorating!.spots[0])).toBe(false)
  })

  it('is refused for a locked spot or a layout that is not there', () => {
    const k = free()
    expect(arrange(k, 1, 'den')).toBe('locked')
    expect(arrange(k, 3)).toBe('unknown')
    expect(arrange(k, 1, 'nothing')).toBe('unknown')
  })

  it('keeps the layout and the style over a save and a reload', () => {
    const k = free()
    arrange(k, 1)
    decorate(k, 'nook', 'floor', 1)
    const saved = JSON.parse(JSON.stringify(k.world()))
    const sim = createSim(pack, 1)
    sim.restore(saved)
    expect(sim.snapshot()).toEqual(k.world())
  })

  it('rescues a player a save left inside furniture that a layout put there', () => {
    const world = createSim(pack, 1).snapshot()
    const stuck = { ...world, actors: [{ ...world.actors[0], pos: tileCentre({ x: 6, y: 1 }) }], counters: { 'layout.nook': 1 } }
    expect(at(parseWorld(stuck, pack), { x: 6, y: 1 })).toBe(false)
  })
})

describe('a spot with a partner', () => {
  const input = decorPackInput(partnerPackInput())
  const [nook, den] = input.decorating!.spots
  const at = (x: number, y: number, slot: [number, number]) => ({ at: { x, y }, work: { x, y: y + 1 }, slots: [{ x: slot[0], y: slot[1] }] })
  const paired = {
    ...input,
    decorating: {
      ...input.decorating!,
      spots: [
        {
          ...nook, area: { x: 4, y: 1, w: 4, h: 3 }, facilities: ['bay1', 'nook1'],
          layouts: [{ id: 'usual', label: 'Usual' }, { id: 'swap', label: 'Swapped', facilities: { bay1: at(7, 1, [6, 1]), nook1: at(5, 1, [5, 3]) } }],
        },
        { ...den, facilities: ['bay2', 'nook2'], area: { x: 10, y: 3, w: 2, h: 3 }, layouts: [] },
      ],
    },
  }

  it('keeps both working after they move', () => {
    const k = kit(paired)
    expect(arrange(k, 1)).toBeNull()
    const world = play(loadPack(paired), { ticks: 3000, from: k.world(), shoppingList: [] })
    expect(world.counters['task.tidy']).toBeGreaterThan(0)
    expect(world.counters['visits.done']).toBeGreaterThan(1)
  })

  it('waits while the partner needs tidying', () => {
    const k = kit(paired)
    k.edit((w) => {
      w.nextSpawnTick = 1_000_000
      w.facilities.find((f) => f.id === 'nook1')!.slots = ['blocked']
      w.tasks.push({
        id: 't9', key: 'slot:nook1:0', defId: 'tidy', facilityId: 'nook1', slotIndex: 0, visitId: null, item: null, createdTick: 0,
        ownerId: null, active: false, leaseUntil: 0, progress: 0, sourceId: null, intoId: null, retryTick: 0,
      })
      w.nextId = 20
    })
    expect(arrange(k, 1)).toBeNull()
    expect(k.world().counters['layout.nook']).toBeUndefined()
  })
})

describe('a pack without decorating', () => {
  it('plays exactly as before, and a decorating block changes nothing until it is used', () => {
    const list = { ticks: 2500, shoppingList: ['helper', 'annex', 'bay2'] }
    const without = play(loadPack(testPackInput()), list)
    const within = play(pack, list)
    expect(within).toEqual(without)
    expect(Object.keys(without.counters).some((c) => /^(style|owned|layout)\./.test(c))).toBe(false)
  })
})

describe('furniture that is not there yet', () => {
  /** The first spot with a second thing in it, still to be bought, and a part for that alone. */
  const input = () => {
    const base = decorPackInput()
    const [nook, ...rest] = base.decorating!.spots
    return {
      ...base,
      upgrades: [...base.upgrades!, { id: 'buyExtra', label: 'Extra', description: 'One more.', icon: 'E', costs: [10], effects: [{ kind: 'unlockFacility' as const, facility: 'extra' }] }],
      facilities: [
        ...base.facilities,
        { id: 'extra', label: 'Extra', icon: 'E', prop: 'mat', at: { x: 4, y: 2 }, work: { x: 4, y: 2 }, solid: false, unlocked: false },
      ],
      decorating: {
        spots: [{ ...nook, layouts: [], facilities: ['bay1', 'extra'], parts: ['mat'] }, ...rest],
        parts: [
          ...base.decorating!.parts,
          {
            id: 'mat', label: 'Mat', paints: 'prop' as const, props: ['mat'],
            options: [{ id: 'plain', label: 'Plain', colors: ['#000000'] }, { id: 'red', label: 'Red', colors: ['#ff0000'] }],
          },
        ],
      },
    }
  }

  it('cannot be chosen for until it has been', () => {
    const k = kit(input())
    expect(decorate(k, 'nook', 'mat', 1)).toBe('locked')
    expect(k.world().counters['style.nook.mat']).toBeUndefined()
  })
})
