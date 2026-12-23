import { describe, expect, it } from 'vitest'
import { effectivePack, layoutKey } from './layouts'
import type { PackInput } from './schema'
import { loadPack, PackError } from './validate'
import { cashPackInput } from '../systems/testCashPack'
import { decorPackInput } from '../systems/testDecorPack'
import { partnerPackInput } from '../systems/partnerPack'
import { testPackInput } from '../systems/testPack'

type Spot = NonNullable<PackInput['decorating']>['spots'][number]
type Part = NonNullable<PackInput['decorating']>['parts'][number]

function problems(change: (spots: Spot[], parts: Part[], input: PackInput) => void): string {
  const input = structuredClone(decorPackInput())
  change(input.decorating!.spots, input.decorating!.parts, input)
  try {
    loadPack(input)
    return ''
  } catch (err) {
    if (!(err instanceof PackError)) throw err
    return err.problems.join('\n')
  }
}
const moved = (at: [number, number], work: [number, number], slot: [number, number]) => ({
  at: { x: at[0], y: at[1] }, work: { x: work[0], y: work[1] }, slots: [{ x: slot[0], y: slot[1] }],
})

describe('checking a decorating block', () => {
  it('accepts the test one, also with money piles and partners', () => {
    expect(problems(() => {})).toBe('')
    expect(() => loadPack(decorPackInput(cashPackInput()))).not.toThrow()
    expect(() => loadPack(decorPackInput(partnerPackInput()))).toThrow(/must be in the same spot/)
  })

  it('wants known parts and facilities, each facility in one spot, and areas apart', () => {
    expect(problems((s) => void (s[0].parts = ['nothing']))).toMatch(/unknown part "nothing"/)
    expect(problems((s) => void (s[0].facilities = ['nothing']))).toMatch(/unknown facility "nothing"/)
    expect(problems((s) => void (s[1].facilities = ['bay1']))).toMatch(/"bay1" is in more than one spot/)
    expect(problems((s) => void (s[1].area = { x: 6, y: 2, w: 2, h: 2 }))).toMatch(/overlap/)
    expect(problems((s) => void (s[1].id = 'nook'))).toMatch(/duplicate spot id/)
    expect(problems((_s, p) => void (p[0].options[1].id = 'plain'))).toMatch(/duplicate option id/)
    expect(problems((s) => void (s[0].section = 'nothing'))).toMatch(/unknown section/)
  })

  it('wants a free first option, known goals and no more than 25 percent', () => {
    expect(problems((_s, p) => void (p[0].options[0].cost = 5))).toMatch(/first option of part "floor" must be free/)
    expect(problems((_s, p) => void (p[0].options[0].goal = 'first'))).toMatch(/first option of part "floor" must be free/)
    expect(problems((_s, p) => void (p[1].options[2].goal = 'nothing'))).toMatch(/unknown goal "nothing"/)
    expect(problems((_s, p) => void (p[0].options[2].bonus = 11))).toMatch(/can add 26 percent/)
  })

  it('wants the first layout to change nothing and layouts to move only what they have', () => {
    expect(problems((s) => void (s[0].layouts![0].facilities = { bay1: moved([4, 1], [4, 2], [5, 1]) }))).toMatch(/first layout.*moves nothing/)
    expect(problems((s) => void (s[0].layouts![1].facilities = { bay2: moved([4, 1], [4, 2], [5, 1]) }))).toMatch(/"bay2", which is not in the spot/)
    expect(problems((s) => void (s[0].layouts![1].facilities!.bay1.slots = []))).toMatch(/the same number of customer spots/)
  })

  it('wants everything inside the area, on floor, apart from each other and clear of doors', () => {
    expect(problems((s) => void (s[0].layouts![1].facilities!.bay1 = moved([5, 1], [5, 3], [6, 1])))).toMatch(/outside the area/)
    expect(problems((s) => void (s[0].area = { x: 4, y: 0, w: 3, h: 3 }, s[0].layouts![1].facilities!.bay1 = moved([5, 0], [5, 2], [6, 1])))).toMatch(/not on the floor/)
    expect(problems((s) => void (s[1].layouts![1].facilities!.bay2 = moved([10, 4], [11, 4], [10, 3])))).toMatch(/blocks a door/)
    expect(problems((s, _p, input) => {
      input.map.decor = [{ prop: 'box', at: { x: 4, y: 1 }, size: { w: 1, h: 1 }, solid: true }]
      s[0].layouts!.splice(2, 1)
      s[0].layouts![1].facilities!.bay1 = moved([4, 1], [6, 2], [5, 1])
    })).toMatch(/stands on something/)
  })

  it('wants everybody to reach everything in every layout', () => {
    // The work spot ends up under the bay itself.
    expect(problems((s) => void (s[0].layouts![1].facilities!.bay1 = moved([6, 2], [6, 2], [5, 1])))).toMatch(/layout "swap".*cannot be reached/)
    // Solid furniture across the only way past.
    expect(problems((s) => {
      s[0].area = { x: 4, y: 1, w: 5, h: 2 }
      s[0].layouts![1].facilities!.bay1 = { ...moved([4, 1], [4, 2], [5, 2]), size: { w: 1, h: 1 } }
      s[0].layouts![1].facilities!.bay1.slots = [{ x: 4, y: 1 }]
    })).toMatch(/cannot be reached/)
  })
})

describe('the pack for the chosen layouts', () => {
  const pack = loadPack(decorPackInput())

  it('is the pack itself until a layout is chosen, and the same object for the same choice', () => {
    expect(effectivePack(pack, {})).toBe(pack)
    expect(effectivePack(pack, { [layoutKey('nook')]: 7 })).toBe(pack)
    const moved1 = effectivePack(pack, { [layoutKey('nook')]: 1 })
    expect(effectivePack(pack, { [layoutKey('nook')]: 1 })).toBe(moved1)
    expect(moved1.facilities.find((f) => f.id === 'bay1')!.at).toEqual({ x: 6, y: 1 })
    // Asked from a moved pack, it starts from the original again.
    expect(effectivePack(moved1, {})).toBe(pack)
  })

  it('changes nothing in a pack without decorating', () => {
    const plain = loadPack(testPackInput())
    expect(effectivePack(plain, { [layoutKey('nook')]: 1 })).toBe(plain)
  })
})
