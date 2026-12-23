import type { PackInput } from '../content/schema'
import { testPackInput } from './testPack'

const colors = (a: string, b = '#ffffff') => [a, b]

/**
 * The test business with two spots to decorate: the first bay, with three layouts, and the second bay
 * in the annex, with two. Each has a floor, walls and the bay itself to choose.
 */
export function decorPackInput(base: PackInput = testPackInput()): PackInput {
  return {
    ...base,
    decorating: {
      spots: [
        {
          id: 'nook', label: 'Nook', icon: 'N', area: { x: 4, y: 1, w: 3, h: 2 }, facilities: ['bay1'], parts: ['floor', 'walls', 'bay'],
          layouts: [
            { id: 'usual', label: 'Usual' },
            { id: 'swap', label: 'Swapped', facilities: { bay1: { at: { x: 6, y: 1 }, work: { x: 6, y: 2 }, slots: [{ x: 5, y: 1 }] } } },
            { id: 'wide', label: 'Wide', facilities: { bay1: { at: { x: 4, y: 1 }, size: { w: 2, h: 1 }, work: { x: 4, y: 2 }, slots: [{ x: 6, y: 1 }], prop: 'wideBox' } } },
          ],
        },
        {
          id: 'den', label: 'Den', icon: 'D', section: 'annex', area: { x: 10, y: 3, w: 2, h: 3 }, facilities: ['bay2'], parts: ['floor', 'walls', 'bay'],
          layouts: [
            { id: 'usual', label: 'Usual' },
            { id: 'low', label: 'Low', facilities: { bay2: { at: { x: 11, y: 5 }, work: { x: 10, y: 5 }, slots: [{ x: 11, y: 4 }] } } },
          ],
        },
      ],
      parts: [
        {
          id: 'floor', label: 'Floor', paints: 'floor',
          options: [
            { id: 'plain', label: 'Plain', colors: colors('#dddddd') },
            { id: 'sand', label: 'Sand', colors: colors('#e8d5a0') },
            { id: 'sea', label: 'Sea', cost: 30, bonus: 10, colors: colors('#3388cc') },
          ],
        },
        {
          id: 'walls', label: 'Walls', paints: 'walls',
          options: [
            { id: 'plain', label: 'Plain', colors: colors('#8899aa') },
            { id: 'rose', label: 'Rose', cost: 20, bonus: 5, colors: colors('#dd6688') },
            { id: 'prize', label: 'Prize', goal: 'first', colors: colors('#ffcc00') },
          ],
        },
        {
          id: 'bay', label: 'Bay', paints: 'prop',
          options: [
            { id: 'plain', label: 'Plain', colors: colors('#996644') },
            { id: 'gold', label: 'Gold', cost: 60, bonus: 10, colors: colors('#ddaa22') },
          ],
        },
      ],
    },
  }
}
