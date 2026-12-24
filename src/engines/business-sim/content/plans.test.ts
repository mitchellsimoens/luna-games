import { performance } from 'node:perf_hooks'
import { describe, expect, it } from 'vitest'
import { decorPackInput } from '../systems/testDecorPack'
import { planPackInput } from '../systems/testPlanPack'
import { testPackInput } from '../systems/testPack'
import { effectivePack } from './layouts'
import { inPlan } from './plans'
import type { PackInput } from './schema'
import { loadPack, PackError } from './validate'

function problems(change: (input: PackInput) => void, make = planPackInput): string {
  const input = structuredClone(make())
  change(input)
  try {
    loadPack(input)
    return ''
  } catch (err) {
    if (!(err instanceof PackError)) throw err
    return err.problems.join('\n')
  }
}
const section = (i: PackInput, id: string) => i.map.sections!.find((s) => s.id === id)!
const plan = (i: PackInput, id: string, n: number) => section(i, id).plans![n]
const upgrade = (i: PackInput, id: string) => i.upgrades!.find((u) => u.id === id)!
const move = (i: PackInput, n: number) => plan(i, 'upper', n).facilities!.bay2

describe('plans of a section', () => {
  it('loads', () => {
    expect(problems(() => {})).toBe('')
  })

  it('takes two to four, the first being the section as written', () => {
    expect(problems((i) => void (section(i, 'upper').plans = [{ id: 'open', label: 'Open' }]))).toMatch(/"upper" needs 2 to 4 plans/)
    expect(problems((i) => void (plan(i, 'upper', 0).rows = ['#']))).toMatch(/first plan .* only an id and a label/)
    expect(problems((i) => void (plan(i, 'upper', 1).id = 'open'))).toMatch(/duplicate plan id "open"/)
  })

  it('keeps the same size', () => {
    expect(problems((i) => void plan(i, 'upper', 1).rows!.pop())).toMatch(/plan "hall": .*same size/)
  })

  it('keeps the same facilities and their places for people', () => {
    expect(problems((i) => void (plan(i, 'upper', 1).facilities = {}))).toMatch(/plan "hall" must place "bay2"/)
    expect(problems((i) => void (plan(i, 'upper', 1).facilities!.front = move(i, 1)))).toMatch(/plan "hall" places "front", which is not in the section/)
    expect(problems((i) => void (move(i, 1).slots = []))).toMatch(/same number of customer spots/)
    expect(problems((i) => void (move(i, 1).at = { x: 6, y: 1 }))).toMatch(/"bay2" reaches outside the section/)
  })

  it('needs floor under the lift stop', () => {
    expect(problems((i) => void (plan(i, 'upper', 1).rows![4] = '##:::#'))).toMatch(/plan "hall": the lift stop at 15,4 is not on the floor/)
  })

  it('has to let everybody reach everything, in every plan', () => {
    expect(problems((i) => void (plan(i, 'upper', 1).rows![3] = '######'))).toMatch(/plan "hall": facility "bay2" work spot .* cannot be reached from the lift/)
    expect(problems((i) => void (plan(i, 'top', 2).rows![5] = '######'))).toMatch(/section "top", plan "corner": .*cannot be reached/)
  })

  it('checks hire spots, piles and doors of each plan', () => {
    const hire = (i: PackInput) => void (upgrade(i, 'runner').effects = [{ kind: 'hire', role: 'helper', at: { x: 16, y: 4 }, level: 1 }])
    expect(problems(hire)).toBe('')
    expect(problems((i) => (hire(i), void (plan(i, 'upper', 2).rows![4] = '#.#..#')))).toMatch(/the "helper" starting spot .* cannot be reached/)
    expect(problems((i) => void (move(i, 1).pileAt = { x: 0, y: 0 }))).toMatch(/the pile of "bay2"/)
    expect(problems((i) => void (plan(i, 'upper', 1).doors = [{ id: 'x', tiles: [{ x: 2, y: 2 }] }]))).toMatch(/door "x" .* is not in a wall/)
    expect(problems((i) => void (plan(i, 'upper', 1).rows![6] = '#::~:#'))).toMatch(/no lane/)
  })

  it('keeps a section with plans apart from all the others', () => {
    expect(problems((i) => void (section(i, 'top').at = { x: 20, y: 0 }))).toMatch(/"top" has plans, so it must not touch/)
    expect(problems((i) => void (i.queues[0].slots = [{ x: 15, y: 1 }]))).toMatch(/inside section "upper", which has plans/)
    expect(problems((i) => void (i.facilities[0].work = { x: 15, y: 1 }))).toMatch(/facility "front" at 15,1 is inside section "upper"/)
    const spot = (i: PackInput) => void i.decorating!.spots.push({ id: 'far', label: 'Far', icon: 'F', area: { x: 13, y: 1, w: 3, h: 2 }, facilities: ['front'], parts: ['floor'] })
    expect(problems(spot)).toMatch(/spot "far" reaches into section "upper"/)
  })

  it('is opened by exactly one upgrade', () => {
    expect(problems((i) => void upgrade(i, 'shoes').effects.push({ kind: 'openZone', zone: 'upper' }))).toMatch(/"upper" has plans, so exactly one upgrade/)
  })

  it('takes decorating areas, and no layouts', () => {
    const layouts = (i: PackInput) => void (i.decorating!.spots[0].layouts = [{ id: 'usual', label: 'Usual' }, { id: 'b', label: 'B' }])
    expect(problems(layouts)).toMatch(/spot "loft" is in a section with plans, so it cannot have layouts/)
    expect(problems((i) => void (plan(i, 'upper', 1).areas!.loft = { x: 2, y: 1, w: 9, h: 2 }))).toMatch(/area of spot "loft" reaches outside/)
    expect(problems((i) => void (plan(i, 'upper', 1).areas!.loft = { x: 1, y: 4, w: 2, h: 2 }))).toMatch(/plan "hall".*"bay2" reaches outside the area/)
    expect(problems((i) => void (plan(i, 'upper', 1).areas!.attic = { x: 1, y: 1, w: 2, h: 2 }))).toMatch(/area for "attic", which is not a spot in the section/)
  })
})

describe('style sets', () => {
  const sets = (i: PackInput) => upgrade(i, 'upper').sets!

  it('name parts and options that are there', () => {
    expect(problems((i) => void (sets(i)[1].parts = { roof: 'sand' }))).toMatch(/set "sunny": .*part "roof"/)
    expect(problems((i) => void (sets(i)[1].parts = { floor: 'lava' }))).toMatch(/set "sunny": .*option "lava"/)
    expect(problems((i) => void (sets(i)[1].id = 'plain'))).toMatch(/duplicate set id "plain"/)
  })

  it('only give what costs nothing and is no prize', () => {
    expect(problems((i) => void (sets(i)[1].parts = { walls: 'gold' }))).toMatch(/option "gold" .* must be free/)
    const prize = (i: PackInput) => {
      i.decorating!.parts[1].options.push({ id: 'prize', label: 'Prize', goal: 'first', colors: ['#ffffff'] })
      sets(i)[1].parts = { walls: 'prize' }
    }
    expect(problems(prize)).toMatch(/option "prize" .* must be free/)
  })

  it('need a section with spots', () => {
    const sel = [{ id: 'a', label: 'A', colors: ['#ffffff'], parts: {} }]
    expect(problems((i) => void (upgrade(i, 'shoes').sets = sel))).toMatch(/upgrade "shoes" has style sets, but opens no section with spots/)
  })
})

describe('the pack in use', () => {
  const pack = loadPack(planPackInput())

  it('is the same object for the same choices', () => {
    expect(effectivePack(pack, {})).toBe(pack)
    const hall = effectivePack(pack, { 'plan.upper': 1 })
    expect(hall).not.toBe(pack)
    expect(effectivePack(pack, { 'plan.upper': 1 })).toBe(hall)
    expect(effectivePack(hall, { 'plan.upper': 1 })).toBe(hall)
    expect(effectivePack(hall, {})).toBe(pack)
  })

  it('has the rows, facilities and areas of the plan', () => {
    const corner = effectivePack(pack, { 'plan.top': 2 })
    expect(corner.map.sections[1].rows[1]).toBe('###..#')
    expect(corner.facilities.find((f) => f.id === 'bay3')!.at).toEqual({ x: 26, y: 6 })
    expect(corner.decorating!.spots[1].area).toEqual({ x: 24, y: 5, w: 3, h: 2 })
    expect(inPlan(pack, 'top', 2).map.sections[1].rows).toEqual(corner.map.sections[1].rows)
  })

  it('counts a number that no longer exists as the first', () => {
    expect(effectivePack(pack, { 'plan.upper': 9 })).toBe(pack)
  })

  it('leaves packs without plans alone', () => {
    for (const input of [testPackInput(), decorPackInput()]) {
      const plain = loadPack(input)
      expect(effectivePack(plain, { 'plan.annex': 1 })).toBe(plain)
    }
  })
})

describe('loading time', () => {
  it('stays under 300 ms with ten levels of four plans', () => {
    const input = tenLevels()
    const times = [0, 1, 2].map(() => {
      const from = performance.now()
      loadPack(input)
      return performance.now() - from
    })
    expect(Math.min(...times)).toBeLessThan(300)
  })
})

/** Ten levels of 24 by 14 tiles above the ground, eight facilities on each, four plans. */
function tenLevels(): PackInput {
  const base = planPackInput()
  const open = ['#'.repeat(24), ...Array.from({ length: 12 }, () => `#${'.'.repeat(22)}#`), '#'.repeat(24)]
  const levels = Array.from({ length: 10 }, (_, n) => ({ n: n + 1, id: `s${n + 1}`, x: 12 + n * 26 }))
  const places = Array.from({ length: 8 }, (_, i) => ({ x: 2 + (i % 4) * 5, y: i < 4 ? 2 : 9 }))
  const at = (x: number, y: number) => ({ x, y })
  const moved = (ids: string[], by: number) =>
    Object.fromEntries(ids.map((id, i) => [id, { at: at(places[i].x + by, places[i].y), work: at(places[i].x + by, places[i].y + 1), slots: [at(places[i].x + by + 1, places[i].y)] }]))
  const bays = levels.map((l) => places.map((_p, i) => `${l.id}-bay${i}`))
  return {
    ...base,
    map: {
      ...base.map,
      sections: levels.map((l, k) => ({
        id: l.id, label: l.id, icon: 'U', level: l.n, at: at(l.x, 0), rows: open,
        plans: [{ id: 'p0', label: 'P' }, ...[1, 2, 3].map((p) => ({ id: `p${p}`, label: 'P', rows: open, facilities: moved(bays[k], p % 2) }))],
      })),
      levels: [{ level: 0, label: 'G' }, ...levels.map((l) => ({ level: l.n, label: `F${l.n}` }))],
      lifts: [{ id: 'car', label: 'Lift', stops: [{ level: 0, tile: at(8, 4), section: 'main' }, ...levels.map((l) => ({ level: l.n, tile: at(l.x + 1, 6), section: l.id }))] }],
    },
    facilities: [
      ...base.facilities.filter((f) => !/^bay[234]$/.test(f.id)),
      ...levels.flatMap((l, k) =>
        places.map((p, i) => ({ id: bays[k][i], label: 'b', icon: 'B', prop: 'box', tags: ['bay'], unlocked: false, at: at(l.x + p.x, p.y), work: at(l.x + p.x, p.y + 1), slots: [at(l.x + p.x + 1, p.y)] })),
      ),
    ],
    upgrades: levels.map((l, k) => ({
      id: l.id, label: l.id, description: 'x', icon: 'U', costs: [1], requires: { upgrades: k ? [levels[k - 1].id] : [] },
      effects: [{ kind: 'openZone' as const, zone: l.id }, ...bays[k].map((facility) => ({ kind: 'unlockFacility' as const, facility }))],
    })),
    decorating: {
      parts: base.decorating!.parts,
      spots: levels.flatMap((l, k) =>
        places.map((p, i) => ({ id: `${l.id}-spot${i}`, label: 's', icon: 's', area: { x: l.x + p.x, y: p.y, w: 3, h: 2 }, facilities: [bays[k][i]], parts: ['floor'] })),
      ),
    },
    goals: [],
    tips: [],
  }
}
