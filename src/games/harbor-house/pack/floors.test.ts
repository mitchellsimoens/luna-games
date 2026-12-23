// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest'
import { createSim, loadPack, soak, TICKS_PER_SECOND, type World } from '../../../engines/business-sim/headless'
import { run, wealthy } from '../../../../tests/packs/run'
import { FLOORS } from './floorShapes'
import { groundInput, harborHouseInput, loadHarborHouse, samplePlan, towerPlan } from './pack'

const pack = loadHarborHouse()
const MINUTE = 60 * TICKS_PER_SECOND
const floors = pack.map.sections.filter((s) => s.level > 0)
const upgrade = (id: string) => pack.upgrades.find((u) => u.id === id)!
const unlocked = (id: string) => upgrade(id).effects.flatMap((e) => (e.kind === 'unlockFacility' ? [e.facility] : []))
const rich = wealthy(harborHouseInput)
const flush = { ...rich, currency: { ...rich.currency, initial: 900_000 } }
/** Everything up to and with this floor. */
const through = (floor: number) => {
  const last = towerPlan.lastIndexOf(`floor${floor}r6`)
  return towerPlan.slice(0, last + 1)
}
describe('the floors', () => {
  it('are Floor 2 to Floor 10, one level each, joined to the hall by the elevator', () => {
    expect(floors.map((s) => [s.level, s.label])).toEqual(FLOORS.map((n) => [n - 1, `Floor ${n}`]))
    expect(pack.map.levels.map((l) => l.label)).toEqual(['Floor 1', ...FLOORS.map((n) => `Floor ${n}`)])
    expect(pack.map.lifts).toHaveLength(1)
    expect(pack.map.lifts[0]).toMatchObject({ label: 'Elevator' })
    expect(pack.map.lifts[0].stops).toHaveLength(10)
  })

  it('each have four shapes and at least five styles to pick', () => {
    for (const s of floors) expect(s.plans.map((p) => p.label)).toEqual(['Long hall', 'Garden court', 'Two wings', 'Cozy nooks'])
    for (const n of FLOORS) expect(upgrade(`floor${n}`).sets.length).toBeGreaterThanOrEqual(5)
    const [first] = floors
    const drawn = [first.rows, ...first.plans.slice(1).map((p) => p.rows!)].map((r) => r.join('\n'))
    expect(new Set(drawn).size).toBe(4)
  })

  it('each have six rooms with bathrooms and a sheet closet, all of them able to be decorated', () => {
    for (const n of FLOORS) {
      const mine = pack.facilities.filter((f) => f.id.startsWith(`f${n}`) && !f.id.startsWith(`f${n}0`))
      expect(mine.filter((f) => f.tags.includes('room')).map((f) => f.label)).toEqual([1, 2, 3, 4, 5, 6].map((k) => `Room ${n * 100 + k}`))
      expect(mine.filter((f) => f.partnerTask)).toHaveLength(6)
      expect(mine.filter((f) => f.stock.length > 0)).toHaveLength(1)
      const spots = pack.decorating!.spots.filter((s) => s.id.startsWith(`f${n}r`))
      expect(spots.map((s) => s.parts)).toEqual(Array(6).fill(['bed', 'bath', 'floor', 'walls']))
    }
  })

  it('are bought one after another, the first after the garden wing', () => {
    expect(upgrade('floor2').requires.upgrades).toEqual(['wing', 'bathMain'])
    for (const n of FLOORS.slice(1)) expect(upgrade(`floor${n}`).requires.upgrades).toEqual([`floor${n - 1}`])
    for (let i = 1; i < FLOORS.length; i++) expect(upgrade(`floor${FLOORS[i]}`).costs[0]).toBeGreaterThan(upgrade(`floor${FLOORS[i - 1]}`).costs[0])
  })

  it('cost something to save for, a room a quarter of its floor', () => {
    expect(FLOORS.map((n) => upgrade(`floor${n}`).costs[0])).toEqual([1500, 2500, 4000, 6500, 8500, 11_000, 14_000, 17_000, 21_000])
    expect(upgrade('floor2r3').costs[0]).toBe(380)
    expect(upgrade('floor2helper').costs[0]).toBe(600)
  })

  it('open with two rooms and fill up one room at a time, so that the shop stays short', () => {
    for (const n of FLOORS) {
      expect(unlocked(`floor${n}`)).toEqual([`f${n}closet`, `f${n}r1`, `f${n}b1`, `f${n}r2`, `f${n}b2`])
      for (const k of [3, 4, 5, 6]) expect(unlocked(`floor${n}r${k}`)).toEqual([`f${n}r${k}`, `f${n}b${k}`])
      expect(upgrade(`floor${n}r4`).requires.upgrades).toEqual([`floor${n}r3`])
    }
    for (const u of pack.upgrades.filter((u) => u.id.startsWith('floor'))) expect(u.quiet, u.id).toBe(true)
  })

  it('bring more guests the higher the hotel grows', () => {
    const more = (id: string) => upgrade(id).effects.reduce((n, e) => n + (e.kind === 'stat' && e.stat === 'arrivals' ? e.add : 0), 0)
    for (const n of FLOORS) expect(more(`floor${n}`) + [3, 4, 5, 6].reduce((t, k) => t + more(`floor${n}r${k}`), 0), `floor ${n}`).toBeGreaterThan(0)
  })

  it('have goals, added after all the old ones', () => {
    expect(pack.goals.slice(0, groundInput.goals!.length).map((g) => g.id)).toEqual(groundInput.goals!.map((g) => g.id))
    expect(pack.goals.slice(groundInput.goals!.length).map((g) => [g.counter, g.target])).toEqual([
      ['buy.floor2', 1], ['task.cleanRoom', 250], ['buy.floor5', 1], ['task.cleanRoom', 1000], ['buy.floor10', 1],
    ])
  })

  it('change nothing for somebody who never buys one', () => {
    const before = loadPack(groundInput)
    for (const seed of [1, 2]) {
      const [a, b] = [before, pack].map((p) => soak(p, { seed, ticks: 20 * MINUTE, policy: { shoppingList: samplePlan, works: true } }))
      // The room call line is new and stays empty; everything else is the same to the coin.
      const seen = (w: World) => ({ ...w, facilities: w.facilities.slice(0, a.facilities.length), queues: { arrivals: w.queues.arrivals } })
      expect(seen(b)).toEqual(seen(a))
    }
  }, 60_000)
})

describe('helpers on the floors', () => {
  it('are one for each floor, for sale once it is open, and tied to it', () => {
    for (const n of FLOORS) {
      const u = upgrade(`floor${n}helper`)
      expect(u.requires.upgrades).toEqual([`floor${n}`])
      expect(u.effects).toEqual([{ kind: 'hire', role: 'attendant', at: expect.anything(), level: n - 1 }])
    }
  })

  it('leave the first helpers free to ride up and help', () => {
    for (const e of upgrade('attendant').effects) if (e.kind === 'hire') expect(e.level).toBeUndefined()
  })
})

describe('a day upstairs', () => {
  const levelOfRoom = (id: string) => (/^f\d+/.test(id) ? Number(/\d+/.exec(id)![0]) - 1 : 0)
  const tied = new Set<string>()
  const strayed: string[] = []
  const rode = new Map<string, number>()
  const free = new Set<number>()
  let end: World
  beforeAll(() => {
    end = run({
      p: flush, ticks: 8 * MINUTE, buy: through(3),
      onTick(w) {
        for (const a of w.actors) {
          if (a.kind === 'customer' && `lift.${a.id}` in w.counters) rode.set(`${a.id}>${a.step!.x},${a.step!.y}`, 1)
          const task = a.kind === 'worker' && w.tasks.find((t) => t.id === a.taskId)
          if (!task) continue
          const home = w.counters[`level.${a.id}`]
          if (home === undefined) free.add(levelOfRoom(task.facilityId))
          else {
            tied.add(a.id)
            if (levelOfRoom(task.facilityId) !== home - 1) strayed.push(`${a.id} ${task.facilityId}`)
          }
        }
      },
    })
  }, 60_000)

  it('keeps each floor helper on its own floor', () => {
    expect(tied.size).toBe(2)
    expect(strayed).toEqual([])
  })

  it('lets the first room helpers ride up and help', () => {
    expect([...free].some((level) => level > 0)).toBe(true)
  })

  it('brings guests up to their rooms and down again, and their money reaches the register', () => {
    const riders = [...rode.keys()].map((k) => k.split('>')[0])
    expect(riders.filter((id, i) => riders.indexOf(id) !== i).length).toBeGreaterThan(5)
    expect(end.counters['task.cleanRoom']).toBeGreaterThan(20)
    expect(end.counters['visits.done']).toBeGreaterThan(20)
    expect(end.counters['task.pickUpMoney']).toBeGreaterThan(0)
    // She is rich here and busy with calls, so the register waits until she is sent to it.
    const sim = createSim(flush, 1, structuredClone(end))
    sim.enqueue({ type: 'goToTask', taskId: end.tasks.find((t) => t.defId === 'bankMoney')!.id })
    for (let i = 0; i < MINUTE && !sim.snapshot().counters['task.bankMoney']; i++) sim.step()
    expect(sim.snapshot().counters['task.bankMoney']).toBe((end.counters['task.bankMoney'] ?? 0) + 1)
  })
})
