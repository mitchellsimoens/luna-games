// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { TICKS_PER_SECOND, type World } from '../../../engines/business-sim/headless'
import { run, wealthy } from '../../../../tests/packs/run'
import { groundInput, harborHouseInput, loadHarborHouse, towerPlan } from './pack'

const pack = loadHarborHouse()
const rich = wealthy(harborHouseInput)
const flush = { ...rich, currency: { ...rich.currency, initial: 900_000 } }
const MINUTE = 60 * TICKS_PER_SECOND
const count = (w: World, c: string) => w.counters[c] ?? 0

describe('a call from upstairs', () => {
  it('is hers alone to answer', () => {
    const task = pack.tasks.find((t) => t.id === 'roomCall')!
    expect(pack.player.skills).toContain(task.skill)
    expect(pack.roles.filter((r) => r.skills.includes(task.skill))).toEqual([])
  })

  it('is told to her with the room, and always comes from upstairs', () => {
    expect(pack.tasks.find((t) => t.id === 'roomCall')!.news).toContain('{place}')
    const places = new Set<string>()
    run({
      p: flush, ticks: 8 * MINUTE, buy: towerPlan.slice(0, towerPlan.indexOf('floor3')),
      onTick: (_, __, events) => events.forEach((e) => e.type === 'asked' && places.add(e.facilityId)),
    })
    expect(places.size).toBeGreaterThan(1)
    for (const id of places) expect(id).toMatch(/^f2r/)
  }, 30_000)

  it('leaves the money of a floor in one stack by its elevator', () => {
    const rooms = pack.facilities.filter((f) => f.tags.includes('upstairs'))
    expect(rooms).toHaveLength(54)
    for (const f of rooms) expect(f.payAt).toBe(f.id.replace(/r\d$/, 'closet'))
  })

  it('comes from nobody until Floor 2 is open', () => {
    expect(pack.archetypes.filter((a) => a.id === 'caller' || a.id === 'rushCaller').map((a) => a.section)).toEqual(['floor2', 'floor2'])
  })

  it('gives up sooner than any other guest, but not while waiting for a free room', () => {
    const least = Math.min(...groundInput.archetypes.map((a) => a.patienceTicks))
    const callers = pack.archetypes.filter((a) => a.id === 'caller' || a.id === 'rushCaller')
    for (const a of callers) expect(a.stages[0]).toMatchObject({ kind: 'queue', patient: true })
    expect(callers.every((a) => a.patienceTicks >= 45 * TICKS_PER_SECOND && least >= a.patienceTicks)).toBe(true)
  })

  it('is new at the end of every list, so that saves keep their places', () => {
    expect(pack.queues.at(-1)!.id).toBe('callers')
    expect(pack.tasks.at(-1)!.id).toBe('roomCall')
    expect(pack.archetypes.slice(-2).map((a) => a.id)).toEqual(['caller', 'rushCaller'])
    expect(pack.upgrades.slice(-2).map((u) => u.id)).toEqual(['bell1', 'bell2'])
  })

  it('is lost when she does not come, and pays when she does', () => {
    const buy = towerPlan.slice(0, towerPlan.indexOf('floor3'))
    const [busy, idle] = [true, false].map((works) => {
      const built = run({ p: flush, ticks: MINUTE, buy })
      return run({ p: flush, from: built, ticks: 5 * MINUTE, works })
    })
    expect(count(busy, 'task.roomCall')).toBeGreaterThan(3)
    expect(count(busy, 'visits.done.caller')).toBeGreaterThan(3)
    expect(count(idle, 'visits.done.caller')).toBeLessThan(count(busy, 'visits.done.caller'))
    expect(count(idle, 'visits.lost')).toBeGreaterThan(count(busy, 'visits.lost'))
  }, 30_000)
})

describe('the speedy desk', () => {
  it('makes everybody quicker, after Floor 4 and Floor 7', () => {
    for (const [id, floor] of [['bell1', 4], ['bell2', 7]] as const) {
      const u = pack.upgrades.find((x) => x.id === id)!
      expect(u.requires.upgrades).toEqual([`floor${floor}`])
      expect(u.effects).toEqual([{ kind: 'stat', stat: 'workSpeed', add: 40 }])
      expect(u.quiet).toBe(true)
    }
  })
})
