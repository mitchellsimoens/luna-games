import { describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import { wantKey, wantsOf, WANTS } from '../core/wants'
import type { SimEvent, World } from '../core/types'
import { checkInvariants } from './invariants'
import { orderPackInput } from './orderPack'
import { nextCommands } from './policy'
import { createSim, parseWorld } from './sim'
import { soak } from './soak'
import { hire, kit, openTaskOf, type Kit } from './testKit'
import { lanePackInput, testPackInput, widgetPackInput } from './testPack'

const BENCH = { x: 8, y: 2 }
const AWAY = { x: 3, y: 5 }
const me = (w: World) => w.actors.find((a) => a.id === 'player')!
const job = (w: World) => openTaskOf(w, 'assemble')
const FULL = 30 * 100

/** A customer has ordered and waits for the order to be put together. */
function ordered(input = orderPackInput(), seed = 1): Kit {
  const k = kit(input, seed)
  k.put('player', AWAY)
  if (!k.run(600, (w) => !!job(w))) throw new Error('no order job appeared')
  return k
}

/** The player has claimed the job and is at it. */
function atWork(input = orderPackInput()): Kit {
  const k = ordered(input)
  k.sim.enqueue({ type: 'goToTask', taskId: job(k.world())!.id })
  if (!k.run(400, (w) => !!job(w)?.active)) throw new Error('the player never got there')
  return k
}

const send = (k: Kit, command: Parameters<Kit['sim']['enqueue']>[0]): SimEvent[] => {
  k.sim.enqueue(command)
  const from = k.events.length
  k.run(1)
  return k.events.slice(from)
}
const result = (events: SimEvent[]) => events.find((e) => e.type === 'command')!

describe('orders', () => {
  it('asks for between min and max things, only ones that are unlocked', () => {
    const totals = new Set<number>()
    for (let seed = 1; seed <= 12; seed++) {
      const w = ordered(orderPackInput(), seed).world()
      const wants = wantsOf(w, job(w)!.visitId)
      expect(Object.keys(wants)).toEqual(['gadget'])
      totals.add(wants.gadget)
    }
    expect([...totals].sort()).toEqual([1, 2, 3])
  })

  it('asks for locked items once their upgrade is owned', () => {
    const seen = new Set<string>()
    for (let seed = 1; seed <= 12; seed++) {
      const k = kit(orderPackInput(), seed)
      k.put('player', AWAY)
      send(k, { type: 'buy', upgradeId: 'extra', level: 0 })
      k.run(600, (w) => !!job(w))
      Object.keys(wantsOf(k.world(), job(k.world())!.visitId)).forEach((item) => seen.add(item))
    }
    expect([...seen].sort()).toEqual(['gadget', 'gizmo'])
  })

  it('charges the amount plus the price of each thing', () => {
    const k = atWork()
    const visitId = job(k.world())!.visitId!
    const wanted = wantsOf(k.world(), visitId).gadget
    k.run(40)
    const events = send(k, { type: 'finishTask', taskId: job(k.world())!.id })
    expect(events.find((e) => e.type === 'paid')).toMatchObject({ amount: 5 + 3 * wanted })
  })

  it('forgets the order when the customer is gone, and not before', () => {
    const k = atWork()
    const visitId = job(k.world())!.visitId!
    send(k, { type: 'finishTask', taskId: job(k.world())!.id })
    expect(wantsOf(k.world(), visitId)).not.toEqual({})
    expect(k.run(600, (w) => !w.visits.some((v) => v.id === visitId))).toBe(true)
    expect(wantsOf(k.world(), visitId)).toEqual({})
  })

  it('calls a left-over order a broken rule, and repairs it when a save is loaded', () => {
    const pack = loadPack(orderPackInput())
    const w = structuredClone(ordered().world())
    w.counters[wantKey({ id: 'v999' }, 'gadget')] = 2
    expect(checkInvariants(w, pack)).toEqual([`${WANTS}v999.gadget has outlived its visit`])
    const loaded = parseWorld(w, pack)
    expect(wantsOf(loaded, 'v999')).toEqual({})
    expect(Object.keys(loaded.counters).filter((c) => c.startsWith(WANTS))).toHaveLength(1)
  })

  it('carries an order through save and restore', () => {
    const k = ordered()
    const visitId = job(k.world())!.visitId!
    const restored = createSim(loadPack(orderPackInput()), 1)
    restored.restore(JSON.parse(JSON.stringify(k.world())))
    expect(restored.hash()).toBe(k.sim.hash())
    expect(wantsOf(restored.snapshot(), visitId)).toEqual(wantsOf(k.world(), visitId))
    k.sim.step(200)
    restored.step(200)
    expect(restored.hash()).toBe(k.sim.hash())
  })
})

describe('patient jobs', () => {
  it('costs no patience while nobody has started', () => {
    const k = ordered()
    const patience = () => k.world().visits.find((v) => v.id === job(k.world())!.visitId)!.patience
    const before = patience()
    k.run(1500)
    expect(patience()).toBe(before)
  })
})

describe('hands-on jobs', () => {
  it('is not started by walking past', () => {
    const k = ordered()
    k.put('player', BENCH)
    k.run(40)
    expect(job(k.world())).toMatchObject({ ownerId: null, active: false })
    expect(me(k.world()).taskId).toBeNull()
  })

  it('is never chosen by a worker', () => {
    const input = orderPackInput()
    const roles = [{ ...input.roles![0], skills: [...input.roles![0].skills, 'assemble'] }]
    const k = ordered({ ...input, roles })
    hire(k)
    k.run(400)
    expect(job(k.world())).toMatchObject({ ownerId: null, progress: 0 })
  })

  it('counts up to the full time and waits there, however long it takes', () => {
    const k = atWork()
    k.run(2000)
    expect(job(k.world())).toMatchObject({ ownerId: 'player', active: true, progress: FULL })
  })

  it('finishes on command, at any time, and counts what was made', () => {
    const k = atWork()
    const task = job(k.world())!
    const wanted = wantsOf(k.world(), task.visitId).gadget
    expect(task.progress).toBeLessThan(FULL)
    const events = send(k, { type: 'finishTask', taskId: task.id })
    expect(result(events)).toMatchObject({ ok: true })
    expect(events.some((e) => e.type === 'taskDone' && e.taskId === task.id)).toBe(true)
    expect(k.world().counters).toMatchObject({ 'task.assemble': 1, made: wanted, 'made.gadget': wanted })
    expect(me(k.world()).taskId).toBeNull()
    expect(result(send(k, { type: 'finishTask', taskId: task.id }))).toMatchObject({ ok: false, reason: 'taskGone' })
  })

  it('refuses to finish a job that is not the player’s own, hands-on and active', () => {
    const k = ordered()
    const id = job(k.world())!.id
    expect(result(send(k, { type: 'finishTask', taskId: id }))).toMatchObject({ ok: false, reason: 'taskGone' })
    send(k, { type: 'goToTask', taskId: id })
    expect(job(k.world())).toMatchObject({ ownerId: 'player', active: false })
    expect(result(send(k, { type: 'finishTask', taskId: id }))).toMatchObject({ ok: false, reason: 'taskGone' })

    const plain = kit(testPackInput())
    plain.run(400, (w) => !!openTaskOf(w, 'greet'))
    plain.put('player', { x: 3, y: 2 })
    plain.run(2)
    const greet = openTaskOf(plain.world(), 'greet')!
    expect(greet.active).toBe(true)
    expect(result(send(plain, { type: 'finishTask', taskId: greet.id }))).toMatchObject({ ok: false, reason: 'taskGone' })
  })

  it('is put down with putDown, which is fine when there is nothing to put down', () => {
    const k = atWork()
    expect(result(send(k, { type: 'putDown' }))).toMatchObject({ ok: true })
    expect(job(k.world())).toMatchObject({ ownerId: null, active: false, progress: 0 })
    expect(me(k.world()).taskId).toBeNull()
    expect(result(send(k, { type: 'putDown' }))).toMatchObject({ ok: true })
    expect(job(k.world())!.ownerId).toBeNull()
  })

  it('is let go of by walking away', () => {
    const k = atWork()
    k.sim.enqueue({ type: 'steer', x: 0, y: 1000 })
    k.run(30)
    expect(job(k.world())).toMatchObject({ ownerId: null, active: false })
  })

  it('carries an active job through save and restore', () => {
    const k = atWork()
    const restored = createSim(loadPack(orderPackInput()), 1)
    restored.restore(JSON.parse(JSON.stringify(k.world())))
    expect(restored.hash()).toBe(k.sim.hash())
    restored.enqueue({ type: 'finishTask', taskId: job(restored.snapshot())!.id })
    restored.step()
    expect(restored.snapshot().counters['task.assemble']).toBe(1)
  })

  it('takes a job back from a worker a save gave it to', () => {
    const input = orderPackInput()
    const k = ordered(input)
    hire(k)
    k.edit((w) => {
      const helper = w.actors.find((a) => a.kind === 'worker')!
      const task = job(w)!
      Object.assign(task, { ownerId: helper.id, leaseUntil: w.tick + 600 })
      helper.taskId = task.id
    })
    k.run(2)
    expect(job(k.world())).toMatchObject({ ownerId: null })
  })
})

describe('the scripted player', () => {
  it('finishes its own hands-on job once it has had it long enough', () => {
    const k = atWork()
    const pack = loadPack(orderPackInput())
    const policy = { shoppingList: [], works: true }
    expect(nextCommands(k.world(), pack, policy)).toEqual([])
    k.run(40)
    expect(nextCommands(k.world(), pack, policy)).toEqual([{ type: 'finishTask', taskId: job(k.world())!.id }])
  })

  it('takes a new job only on every nth tick when paced', () => {
    const k = ordered()
    const pack = loadPack(orderPackInput())
    const world = k.world()
    const at = (tick: number) => nextCommands({ ...world, tick }, pack, { shoppingList: [], works: true, paceTicks: 20 })
    expect(at(41)).toEqual([])
    expect(at(40)).toEqual([{ type: 'goToTask', taskId: job(world)!.id }])
  })

  it('runs a whole business for ten minutes without breaking a rule', () => {
    const pack = loadPack(orderPackInput())
    let paid = 0
    const end = soak(pack, {
      seed: 3,
      ticks: 6000,
      policy: { shoppingList: ['extra', 'helper', 'annex', 'bay2'], works: true, paceTicks: 20 },
      onTick: (_w, events) => void (paid += events.filter((e) => e.type === 'paid').length),
    })
    expect(paid).toBeGreaterThan(10)
    expect(end.counters.made).toBeGreaterThan(paid)
    expect(end.counters['made.gizmo']).toBeGreaterThan(0)
    expect(end.goalsDone).toContain('made')
    expect(Object.keys(end.counters).filter((c) => c.startsWith(WANTS)).length).toBeLessThanOrEqual(2 * end.visits.length)
  })
})

/** Recorded before orders and hands-on jobs existed: the same seed must still play the same game. */
describe('businesses without orders or hands-on jobs', () => {
  it.each([
    ['plain', testPackInput(), '76c6bfc9'],
    ['ordering', widgetPackInput(), '8026a0ea'],
    ['driving', lanePackInput(), '26feeec1'],
  ])('%s: plays exactly as before', (_name, input, expected) => {
    const pack = loadPack(input)
    const sim = createSim(pack, 7)
    for (let i = 0; i < 3000; i++) {
      for (const c of nextCommands(sim.snapshot(), pack, { shoppingList: ['helper', 'annex', 'side'], works: true })) sim.enqueue(c)
      sim.step()
    }
    expect(sim.hash()).toBe(expected)
  })
})
