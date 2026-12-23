import { describe, expect, it } from 'vitest'
import type { PackInput } from '../content/schema'
import { loadPack } from '../content/validate'
import { TICKS_PER_SECOND, type Task, type World } from '../core/types'
import { checkInvariants } from './invariants'
import { partnerPackInput } from './partnerPack'
import { nextCommands } from './policy'
import { createSim, parseWorld } from './sim'
import { soak } from './soak'
import { kit, openTaskOf, play, type Kit } from './testKit'
import { testPackInput } from './testPack'

const place = (w: World, id: string) => w.facilities.find((f) => f.id === id)!
const slotOf = (w: World, id: string) => place(w, id).slots[0]
const jobsAt = (w: World) => w.tasks.filter((t) => t.slotIndex !== null).map((t) => t.facilityId).sort()
const inUse = (w: World) => slotOf(w, 'bay1') === 'inUse'
const paid = (k: Kit) => k.events.flatMap((e) => (e.type === 'paid' ? [e.amount] : []))
const buy = (k: Kit, upgradeId: string) => {
  k.sim.enqueue({ type: 'buy', upgradeId, level: 0 })
  k.run(1)
}

/** Has the one customer greeted, then gets the player out of the way. */
function greet(k: Kit): void {
  k.run(400, (w) => !!openTaskOf(w, 'greet'))
  k.put('player', { x: 3, y: 2 })
  k.run(60, (w) => (w.counters['task.greet'] ?? 0) > 0)
  k.put('player', { x: 4, y: 5 })
}
const toLeaving = (k: Kit) => k.run(600, (w) => (w.counters['visits.done'] ?? 0) === 1)

/** A stay that ends with something to make, so that patience can run out while the bay is in use. */
function needyInput(): PackInput {
  const input = partnerPackInput()
  const [stayer] = input.archetypes
  const stages = stayer.stages.flatMap((s) =>
    s.id === 'stay' ? [{ id: 'want', kind: 'task' as const, task: 'make', at: 'bench' }] : [s],
  )
  return { ...input, archetypes: [{ ...stayer, patienceTicks: 200, stages }] }
}

describe('a place with a partner', () => {
  it('leaves both needing their own job, and keeps the partner free while in use', () => {
    const k = kit(partnerPackInput())
    greet(k)
    expect(k.run(100, inUse)).toBe(true)
    expect(slotOf(k.world(), 'nook1')).toBe('free')
    expect(toLeaving(k)).toBe(true)
    expect(jobsAt(k.world())).toEqual(['bay1', 'nook1'])
    expect(k.world().tasks.map((t) => t.key)).toContain('slot:nook1:0')
    expect(openTaskOf(k.world(), 'tidy')).toMatchObject({ facilityId: 'nook1', slotIndex: 0 })
  })

  it.each([
    ['bay1', 'nook1'],
    ['nook1', 'bay1'],
  ])('is offered again only when both are ready, %s done first', (first, second) => {
    const k = kit(partnerPackInput())
    greet(k)
    toLeaving(k)
    const finish = (id: string) =>
      k.edit((w) => {
        place(w, id).slots[0] = 'free'
        w.tasks = w.tasks.filter((t) => t.facilityId !== id || t.slotIndex === null)
      })
    finish(first)
    expect(k.run(600, (w) => w.queues.line.length > 0 && w.tick % 500 === 499)).toBe(true)
    expect(k.world().visits.filter((v) => v.slot)).toEqual([])
    finish(second)
    expect(k.run(100, (w) => w.visits.some((v) => v.slot?.facilityId === 'bay1'))).toBe(true)
  })

  it('is not offered as an optional stop while the partner waits for its job', () => {
    const input = partnerPackInput()
    const [stayer] = input.archetypes
    const stages = [
      ...stayer.stages,
      { id: 'more', kind: 'choose' as const, options: [{ weight: 1000, goto: 'again', whileFree: 'bay' }, { weight: 1, goto: 'bye' }] },
      { id: 'again', kind: 'reserve' as const, tag: 'bay' },
      { id: 'back', kind: 'walk' as const },
      { id: 'out', kind: 'release' as const },
      { id: 'bye', kind: 'leave' as const },
    ]
    const k = kit({ ...input, archetypes: [{ ...stayer, stages }] })
    greet(k)
    toLeaving(k)
    k.run(2)
    expect(k.world().visits.filter((v) => v.slot)).toEqual([])
  })

  it('counts for nothing while the partner is locked', () => {
    const k = kit(partnerPackInput({ sold: true }))
    greet(k)
    toLeaving(k)
    expect(jobsAt(k.world())).toEqual(['bay1'])
    expect(paid(k)).toEqual([24])
  })

  it('leaves no job when the release has none', () => {
    const input = partnerPackInput()
    const [stayer] = input.archetypes
    const stages = stayer.stages.map((s) => (s.kind === 'release' ? { id: s.id, kind: s.kind } : s))
    const k = kit({ ...input, archetypes: [{ ...stayer, stages }] })
    greet(k)
    toLeaving(k)
    expect(jobsAt(k.world())).toEqual([])
    expect([slotOf(k.world(), 'bay1'), slotOf(k.world(), 'nook1')]).toEqual(['free', 'free'])
  })

  it.each(['before', 'while'])('leaves both ready when the customer gives up %s using it', (when) => {
    const k = kit(needyInput())
    if (when === 'while') greet(k)
    if (when === 'while') expect(k.run(100, inUse)).toBe(true)
    expect(k.run(900, (w) => (w.counters['visits.lost'] ?? 0) === 1)).toBe(true)
    expect(jobsAt(k.world())).toEqual([])
    expect(slotOf(k.world(), 'nook1')).toBe('free')
  })
})

describe('buying partners', () => {
  const withAnnex = (k: Kit) => {
    buy(k, 'annex')
    buy(k, 'nooks')
  }

  it('unlocks many at once and pays the extra from then on', () => {
    const k = kit(partnerPackInput({ sold: true }))
    withAnnex(k)
    expect([place(k.world(), 'nook1').unlocked, place(k.world(), 'nook2').unlocked]).toEqual([true, true])
    greet(k)
    toLeaving(k)
    expect(paid(k)).toEqual([31])
    expect(jobsAt(k.world())).toEqual(['bay1', 'nook1'])
  })

  it('takes effect from the next customer, not the one already there', () => {
    const k = kit(partnerPackInput({ sold: true }))
    greet(k)
    expect(k.run(100, inUse)).toBe(true)
    withAnnex(k)
    k.sim.restore(structuredClone(k.world()))
    toLeaving(k)
    expect(paid(k)).toEqual([24])
    expect(jobsAt(k.world())).toEqual(['bay1'])
    expect(Object.keys(k.world().counters).filter((c) => c.startsWith('early.'))).toEqual([])
  })

  it('pays no extra without the upgrade, even with the partner open', () => {
    const k = kit(partnerPackInput())
    greet(k)
    toLeaving(k)
    expect(paid(k)).toEqual([24])
  })

  it('pays no extra with the upgrade for a place with no partner', () => {
    const input = partnerPackInput({ sold: true })
    const facilities = input.facilities.map((f) => (f.id === 'bay1' ? { ...f, partner: undefined } : f))
    const upgrades = input.upgrades!.map((u) => (u.id === 'nooks' ? { ...u, effects: u.effects.slice(1) } : u))
    const lone = facilities.filter((f) => f.id !== 'nook1')
    const k = kit({ ...input, facilities: lone, upgrades })
    withAnnex(k)
    greet(k)
    toLeaving(k)
    expect(paid(k)).toEqual([24])
  })

  it('changes nothing about the game until bought', () => {
    const run = (input: PackInput) => {
      const world = play(loadPack(input), { ticks: 2000, shoppingList: ['helper'] })
      return { ...world, facilities: world.facilities.filter((f) => !f.id.startsWith('nook')) }
    }
    expect(run(partnerPackInput({ sold: true }))).toEqual({ ...run(testPackInput()), packId: 'test' })
  })
})

describe('partners with helpers', () => {
  const twoHelpers = (): PackInput => {
    const input = partnerPackInput({ sold: true })
    const [role] = input.roles!
    const helper = input.upgrades!.find((u) => u.id === 'helper')!
    return {
      ...input,
      currency: { ...input.currency, initial: 1000 },
      arrivals: { ...input.arrivals, everyTicks: 60 },
      roles: [{ ...role, skills: ['greet', 'reset', 'stock'] }],
      upgrades: [
        ...input.upgrades!.filter((u) => u.id !== 'helper'),
        { ...helper, costs: [50, 50] },
      ],
    }
  }
  const shopping = ['helper', 'helper', 'annex', 'bay2', 'nooks']

  it('shares the jobs, one helper doing the place while the other does the partner', () => {
    const pack = loadPack(twoHelpers())
    const sim = createSim(pack, 3)
    for (const [i, upgradeId] of shopping.entries())
      sim.enqueue({ type: 'buy', upgradeId, level: i === 1 ? 1 : 0 })
    const owners = new Map<string, string>()
    const done: Record<string, number> = {}
    let together = 0
    for (let i = 0; i < 3000; i++) {
      for (const e of sim.step()) {
        if (e.type !== 'taskDone' || (e.defId !== 'reset' && e.defId !== 'tidy')) continue
        const who = owners.get(e.taskId)!
        done[who] = (done[who] ?? 0) + 1
      }
      const world = sim.snapshot()
      expect(checkInvariants(world, pack)).toEqual([])
      for (const t of world.tasks) if (t.ownerId) owners.set(t.id, t.ownerId)
      const busy = new Set(world.tasks.filter((t) => t.active).map((t) => t.facilityId))
      if ((busy.has('bay1') && busy.has('nook1')) || (busy.has('bay2') && busy.has('nook2'))) together++
    }
    const counts = Object.values(done)
    const total = counts.reduce((a, b) => a + b, 0)
    expect(counts).toHaveLength(2)
    expect(total).toBeGreaterThan(8)
    for (const n of counts) expect(n * 3).toBeGreaterThanOrEqual(total)
    expect(together).toBeGreaterThan(0)
  })

  it('takes the job that frees a place before an older one that frees nothing yet', () => {
    const k = kit({ ...partnerPackInput(), currency: { label: 'credits', icon: 'c', initial: 1000 } })
    for (const upgradeId of ['helper', 'annex', 'bay2']) buy(k, upgradeId)
    expect(place(k.world(), 'nook2').unlocked).toBe(true)
    k.edit((w) => {
      const job = (id: string, defId: string, createdTick: number): Task => ({
        id: `t${w.nextId++}`, key: `slot:${id}:0`, defId, facilityId: id, slotIndex: 0, visitId: null, item: null,
        createdTick, ownerId: null, active: false, leaseUntil: 0, progress: 0, sourceId: null, intoId: null, retryTick: 0,
      })
      w.tick = 1000
      w.nextSpawnTick = 100_000
      w.visits = []
      w.queues.line = []
      w.actors = w.actors.filter((a) => a.kind !== 'customer')
      // The first place waits for both of its jobs. The second only for its partner's.
      w.tasks = [job('bay1', 'reset', 800), job('nook1', 'tidy', 800), job('nook2', 'tidy', 1000)]
      for (const f of w.facilities) if (['bay1', 'nook1', 'nook2'].includes(f.id)) f.slots[0] = 'blocked'
    })
    k.put(k.world().actors.find((a) => a.kind === 'worker')!.id, { x: 9, y: 4 })
    k.run(1)
    expect(k.world().tasks.filter((t) => t.ownerId).map((t) => t.facilityId)).toEqual(['nook2'])
  })

  it('restores a save from every in-between state', () => {
    const pack = loadPack(partnerPackInput({ sold: true }))
    const seen = new Set<string>()
    play(pack, {
      ticks: 4000,
      shoppingList: ['helper', 'annex', 'bay2', 'nooks'],
      onTick: (world) => {
        const state = ['bay1', 'nook1', 'bay2', 'nook2'].map((id) => `${slotOf(world, id)}${place(world, id).unlocked}`)
        const key = [...state, ...Object.keys(world.counters).filter((c) => c.startsWith('early.'))].join()
        if (seen.has(key)) return
        seen.add(key)
        const restored = parseWorld(JSON.parse(JSON.stringify(world)), pack)
        expect(restored.facilities).toEqual(world.facilities)
        const sim = createSim(pack, 1, restored)
        for (let i = 0; i < 300; i++) {
          for (const c of nextCommands(sim.snapshot(), pack, { shoppingList: [], works: true })) sim.enqueue(c)
          sim.step()
          expect(checkInvariants(sim.snapshot(), pack)).toEqual([])
        }
      },
    })
    expect(seen.size).toBeGreaterThan(8)
  })

  it('holds every rule over 20 seeds of five minutes', () => {
    const pack = loadPack(partnerPackInput({ sold: true }))
    let tidied = 0
    for (let seed = 1; seed <= 20; seed++) {
      const world = soak(pack, {
        seed,
        ticks: 5 * 60 * TICKS_PER_SECOND,
        policy: { works: true, shoppingList: ['helper', 'annex', 'bay2', 'nooks'] },
      })
      tidied += world.counters['task.tidy'] ?? 0
    }
    expect(tidied).toBeGreaterThan(20)
  }, 60_000)
})
