// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { count, run, wealthy } from '../../../../tests/packs/run'
import { standAside } from '../../../../tests/packs/standAside'
import { buildGrid, distanceField, tileIndex, TICKS_PER_SECOND, type World } from '../../../engines/business-sim/headless'
import { harborHouseInput, loadHarborHouse } from './pack'

const pack = loadHarborHouse()
const MINUTE = 60 * TICKS_PER_SECOND
const settles = pack.archetypes.flatMap((a) => a.stages.flatMap((s) => (s.kind === 'settle' ? [s] : [])))
const piles = (w: World) => Object.entries(w.counters).filter(([c]) => c.startsWith('pile.'))

describe('money at the hotel', () => {
  it('is left behind by every guest, for the night and for a meal', () => {
    expect(settles.length).toBeGreaterThan(3)
    expect(settles.filter((s) => !s.leaves)).toEqual([])
  })

  it('is banked at a register beside the front desk, open from the start', () => {
    expect(pack.cash).toEqual({ collect: 'pickUpMoney', bank: 'bankMoney', till: 'register' })
    const [till, desk] = ['register', 'desk'].map((id) => pack.facilities.find((f) => f.id === id)!)
    expect(till.unlocked).toBe(true)
    expect(Math.abs(till.at.x - desk.at.x) + Math.abs(till.at.y - desk.at.y)).toBeLessThanOrEqual(2)
    // Out of reach of the desk, so that banking is something she does on purpose.
    expect(Math.hypot(till.work.x - desk.work.x, till.work.y - desk.work.y)).toBeGreaterThanOrEqual(1)
  })

  it('lies where she stands to pick it up, on floor that can be walked to and in nobody’s way', () => {
    const grid = buildGrid(pack, pack.map.sections.map((s) => s.id))
    const field = distanceField(grid, pack.map.entrance)
    for (const f of pack.facilities.filter((x) => x.tags.includes('room') || x.tags.includes('diningTable'))) {
      // No tile of its own: it lies beside the working spot, so walking up to it picks it up.
      expect(f.pileAt, f.id).toBeUndefined()
      expect(field[tileIndex(grid, f.work)], f.id).toBeGreaterThanOrEqual(0)
    }
  })

  it('is picked up and carried by the player alone: with nobody at the controls it only piles up', () => {
    const p = wealthy(harborHouseInput)
    const hired = run({ p, ticks: 3 * MINUTE, buy: ['attendant', 'host'] })
    const idle = run({ p, from: standAside(p, hired), ticks: 3 * MINUTE, works: false })
    expect(piles(idle).length).toBeGreaterThan(0)
    for (const [id, amount] of piles(hired)) expect(idle.counters[id], id).toBeGreaterThanOrEqual(amount)
    expect(count(idle, 'task.bankMoney')).toBe(count(hired, 'task.bankMoney'))
    expect(count(idle, 'earned')).toBe(count(hired, 'earned'))
  })

  it('reaches the wallet when a scripted player takes it to the register', () => {
    const w = run({ p: pack, ticks: 5 * MINUTE })
    expect(count(w, 'task.pickUpMoney')).toBeGreaterThan(0)
    expect(count(w, 'task.bankMoney')).toBeGreaterThan(0)
    expect(w.wallet).toBeGreaterThan(pack.currency.initial)
  })

  it('is explained by a short tip before the one about shopping', () => {
    const at = pack.tips.findIndex((t) => t.id === 'money')
    expect(pack.tips[at]).toMatchObject({
      text: 'Pick up the money, then take it to the register.', counter: 'task.bankMoney', until: 1, facility: 'register',
    })
    expect(at).toBeLessThan(pack.tips.findIndex((t) => t.id === 'buy'))
  })

  it('has a goal that never runs out', () => {
    expect(pack.endlessGoals.map((g) => g.counter)).toContain('task.bankMoney')
  })
})
