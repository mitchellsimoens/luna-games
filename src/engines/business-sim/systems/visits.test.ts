import { describe, expect, it } from 'vitest'
import { hire, kit, openTaskOf } from './testKit'
import { testPackInput } from './testPack'

const FRONT = { x: 3, y: 2 }
const greeted = (w: { counters: Record<string, number> }) => (w.counters['task.greet'] ?? 0) > 0

describe('customer visits', () => {
  it('T01 a full visit: arrives, is greeted, stays, pays once and leaves a job behind', () => {
    const k = kit(testPackInput())
    expect(k.run(400, (w) => !!openTaskOf(w, 'greet'))).toBe(true)
    expect(k.world().facilities.find((f) => f.id === 'bay1')!.slots).toEqual(['reserved'])
    k.put('player', FRONT)
    expect(k.run(60, greeted)).toBe(true)
    k.put('player', { x: 7, y: 4 })
    expect(k.run(600, (w) => (w.counters['visits.done'] ?? 0) === 1)).toBe(true)
    expect(k.events.filter((e) => e.type === 'paid')).toHaveLength(1)
    // 100 to start, 24 for the visit, 10 for the first goal.
    k.run(1)
    expect(k.world().wallet).toBe(134)
    expect(k.world().facilities.find((f) => f.id === 'bay1')!.slots).toEqual(['blocked'])
    expect(openTaskOf(k.world(), 'reset')).toMatchObject({ facilityId: 'bay1', slotIndex: 0 })
  })

  it('T03 two customers want the last place: one gets it, the other keeps waiting', () => {
    const input = testPackInput()
    const stay = input.archetypes[0].stages.find((s) => s.kind === 'wait')!
    Object.assign(stay, { ticks: 2000 })
    const k = kit(input)
    k.run(400, (w) => !!openTaskOf(w, 'greet'))
    k.put('player', FRONT)
    k.run(60, greeted)
    k.put('player', { x: 7, y: 4 })
    // The second customer reaches the front while the only bay is in use.
    const secondWaits = k.run(600, (w) => w.visits.some((v) => v.id === w.queues.line[0] && v.stage === 1))
    expect(secondWaits).toBe(true)
    const holders = k.world().visits.filter((v) => v.slot)
    expect(holders).toHaveLength(1)
    expect(k.world().queues.line).not.toContain(holders[0].id)
  })

  it('T04 an ignored customer gives up, pays nothing and frees everything', () => {
    const k = kit(testPackInput())
    expect(k.run(1200, (w) => (w.counters['visits.lost'] ?? 0) === 1)).toBe(true)
    expect(k.world().wallet).toBe(100)
    const gone = k.events.find((e) => e.type === 'gaveUp')!
    const visit = k.world().visits.find((v) => v.id === (gone as { visitId: string }).visitId)!
    expect(visit).toMatchObject({ status: 'leaving', slot: null, taskId: null, queueId: null })
    expect(k.run(300, (w) => !w.visits.some((v) => v.id === visit.id))).toBe(true)
  })

  it('patience stops running down while being served', () => {
    const k = kit(testPackInput())
    k.run(400, (w) => !!openTaskOf(w, 'greet'))
    k.put('player', FRONT)
    k.run(2)
    const before = k.world().visits[0].patience
    k.run(10)
    expect(k.world().visits[0].patience).toBe(before)
  })

  it('never lets more customers in than the queue and limit allow', () => {
    const input = testPackInput()
    input.arrivals = { everyTicks: 10, firstTick: 0, maxCustomers: 5 }
    const k = kit(input)
    let most = 0
    k.run(3000, (w) => {
      most = Math.max(most, w.visits.length)
      return false
    })
    expect(most).toBeLessThanOrEqual(5)
    expect(k.world().tasks.length).toBeLessThan(10)
  })

  it('T12 saving and loading at any moment gives the same future', () => {
    const k = kit(testPackInput())
    hire(k)
    for (const pause of [90, 60, 130, 200]) {
      k.run(pause)
      const other = kit(testPackInput())
      other.sim.restore(JSON.parse(JSON.stringify(k.world())))
      other.run(500)
      const copy = kit(testPackInput())
      copy.sim.restore(k.world())
      copy.run(500)
      expect(other.sim.hash()).toBe(copy.sim.hash())
    }
  })
})
