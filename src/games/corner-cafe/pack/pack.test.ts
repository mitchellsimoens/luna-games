// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  checkInvariants,
  createSim,
  loadPack,
  nextCommands,
  parseWorld,
  soak,
  type PackInput,
  type SimEvent,
  type World,
} from '../../../engines/business-sim/headless'
import { cornerCafeInput, loadCornerCafe, samplePlan } from './pack'

const pack = loadCornerCafe()
const policy = { shoppingList: [], works: true }
const slotsOf = (w: World, prefix: string) => w.facilities.filter((f) => f.id.startsWith(prefix)).flatMap((f) => f.slots)

/** A café where everybody takes this branch. */
function only(branch: string) {
  const input = structuredClone(cornerCafeInput) as PackInput
  for (const a of input.archetypes)
    for (const s of a.stages) if (s.kind === 'choose') s.options = [{ weight: 1, goto: branch }]
  return loadPack(input)
}

/** Plays until `done`, checking every rule each tick. */
function play(p = pack, done: (w: World, events: SimEvent[]) => boolean, ticks = 4000, works = true) {
  const sim = createSim(p, 1)
  const events: SimEvent[] = []
  for (let i = 0; i < ticks && !done(sim.snapshot(), events); i++) {
    for (const c of nextCommands(sim.snapshot(), p, { shoppingList: [], works })) sim.enqueue(c)
    events.push(...sim.step())
    expect(checkInvariants(sim.snapshot(), p)).toEqual([])
  }
  return { sim, events, world: sim.snapshot() }
}
const served = (n: number) => (w: World) => (w.counters['visits.done'] ?? 0) >= n
const payments = (events: SimEvent[]) => events.filter((e) => e.type === 'paid')

describe('Corner Café (PRD §10 scenarios)', () => {
  it('1a. a takeaway order uses no table and pays once', () => {
    let tableUsed = false
    const { events } = play(only('go-coffee'), (w) => {
      tableUsed ||= slotsOf(w, 'table').some((s) => s !== 'free')
      return served(1)(w)
    })
    expect(tableUsed).toBe(false)
    expect(payments(events)).toHaveLength(1)
  })
  it('1b. a dine-in order uses one table and pays once', () => {
    let most = 0
    const { events } = play(only('sit-coffee'), (w) => {
      const visit = w.visits.find((v) => v.id === w.visits[0]?.id)
      most = Math.max(most, visit?.slot ? 1 : 0)
      return served(1)(w)
    })
    expect(most).toBe(1)
    expect(payments(events)).toHaveLength(1)
  })
  it('2. two baristas cannot share one portion of ingredients', () => {
    const input = structuredClone(cornerCafeInput) as PackInput
    input.currency.initial = 5000
    input.upgrades!.find((u) => u.id === 'barista')!.costs = [1, 1]
    for (const f of input.facilities) if (f.id.startsWith('machine')) for (const s of f.stock!) s.initial = 1
    const p = loadPack(input)
    // soak checks on every tick that no portion is promised twice.
    const w = soak(p, { seed: 4, ticks: 4000, policy: { shoppingList: ['barista', 'barista', 'machine2'], works: true } })
    expect(w.counters.hired).toBe(2)
    expect(w.counters['visits.done']).toBeGreaterThan(5)
  })
  it('3. sold-out pastries open a refill job and are not offered until restocked', () => {
    const p = only('pastry')
    const forced = structuredClone(p)
    for (const f of forced.facilities) if (f.id === 'case') f.stock[0].initial = 0
    for (const a of forced.archetypes)
      for (const s of a.stages)
        if (s.kind === 'choose') s.options = [{ weight: 1000, goto: 'pastry', inStock: 'pastry' }, { weight: 1, goto: 'go-coffee' }]
    // No one refills the case, though the pantry behind the counter is full.
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const sim = createSim(forced, seed)
      const chosen: string[] = []
      for (let i = 0; i < 1500; i++) {
        const { tasks, visits } = sim.snapshot()
        const order = tasks.find((t) => t.visitId === visits[0]?.id)
        if (order) sim.enqueue({ type: 'goToTask', taskId: order.id })
        sim.step()
        for (const v of sim.snapshot().visits)
          chosen.push(forced.archetypes.find((x) => x.id === v.archetype)!.stages[v.stage]?.id ?? '')
      }
      expect(chosen.some((id) => id.includes('coffee'))).toBe(true)
      expect(chosen.filter((id) => id.includes('pastry'))).toEqual([])
      expect(sim.snapshot().tasks.some((t) => t.item === 'pastry')).toBe(true)
    }
  })
  it('4. a used table is not given out until somebody clears it', () => {
    const { world } = play(only('sit-coffee'), (w) => slotsOf(w, 'table').includes('blocked'))
    const table = world.facilities.find((f) => f.slots.includes('blocked') && f.id.startsWith('table'))!
    expect(world.visits.some((v) => v.slot?.facilityId === table.id)).toBe(false)
    const job = world.tasks.find((t) => t.facilityId === table.id)!
    expect(job.defId).toBe('clearTable')
    const sim = createSim(only('sit-coffee'), 1, world)
    sim.enqueue({ type: 'goToTask', taskId: job.id })
    sim.step(200)
    expect(sim.snapshot().tasks.some((t) => t.id === job.id)).toBe(false)
  })
  it('5. a cancelled order keeps its ingredients, and a drink already made is thrown away', () => {
    const p = only('sit-coffee')
    const made = play(p, (w) => (w.counters['task.make-coffee'] ?? 0) === 1).world
    const sim = createSim(p, 1, { ...made, nextSpawnTick: 1_000_000 })
    const player = made.actors.find((a) => a.kind === 'player')!
    if (player.taskId) sim.enqueue({ type: 'steer', x: 0, y: -1000 })
    const events = sim.step(1300)
    expect(events.some((e) => e.type === 'wasted' && e.item === 'coffee')).toBe(true)
    expect(sim.snapshot().visits).toEqual([])
    const waiting = play(p, (w) => w.tasks.some((t) => t.defId === 'make-coffee' && !t.ownerId)).world
    const machine = (w: World) => w.facilities.find((f) => f.id === 'machine1')!.stock.coffeeMix
    const idle = createSim(p, 1, { ...waiting, nextSpawnTick: 1_000_000 })
    idle.enqueue({ type: 'steer', x: -1000, y: 0 })
    idle.step(1300)
    expect(machine(idle.snapshot())).toBe(machine(waiting))
  })
  it('6. saving after payment but before the customer leaves keeps one receipt', () => {
    const p = only('go-coffee')
    const { world } = play(p, (_w, events) => payments(events).length === 1)
    expect(world.visits.some((v) => v.status === 'leaving')).toBe(true)
    const again = createSim(p, 1, parseWorld(JSON.parse(JSON.stringify(world)), p))
    const id = world.ledger.find((e) => e.id.startsWith('pay:'))!.id
    again.step(200)
    expect(again.snapshot().ledger.filter((e) => e.id === id)).toHaveLength(1)
  })
  it('every goal can be finished', () => {
    const w = soak(pack, { seed: 2, ticks: 20 * 60 * 20, policy: { ...policy, shoppingList: samplePlan } })
    expect(w.goalsDone).toHaveLength(pack.goals.length)
  })
})
