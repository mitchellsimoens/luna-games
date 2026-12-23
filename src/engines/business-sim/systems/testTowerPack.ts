import type { PackInput } from '../content/schema'
import { cashPackInput } from './testCashPack'
import { decorPackInput } from './testDecorPack'
import { levelPackInput } from './levelPack'

type Facility = PackInput['facilities'][number]

const nook = (id: string, x: number, y: number, unlocked: boolean): Facility => ({
  id, label: 'Nook', icon: 'K', prop: 'box', unlocked, partnerTask: 'tidy',
  at: { x, y }, work: { x: x - 1, y }, slots: [{ x, y: y - 1 }],
})

/** A bay and its nook on an upper level, and a layout that trades their sides. */
const loft = (id: string, n: number, x: number) => ({
  id, label: `Loft ${n}`, icon: 'D', area: { x, y: 1, w: 3, h: 3 }, facilities: [`bay${n}`, `nook${n}`], parts: ['floor', 'walls', 'bay'],
  layouts: [
    { id: 'usual', label: 'Usual' },
    {
      id: 'swap', label: 'Swapped',
      facilities: {
        [`bay${n}`]: { at: { x: x + 2, y: 1 }, work: { x: x + 2, y: 2 }, slots: [{ x: x + 1, y: 1 }] },
        [`nook${n}`]: { at: { x, y: 3 }, work: { x: x + 1, y: 3 }, slots: [{ x, y: 2 }] },
      },
    },
  ],
})

/**
 * Levels, a lift, spots with layouts on the ground and upstairs, options, partners and money in piles,
 * all at once.
 */
export function towerPackInput(): PackInput {
  const base = cashPackInput(levelPackInput())
  const [stayer] = base.archetypes
  const partnered: Record<string, string> = { bay1: 'nook1', bay2: 'nook2', bay3: 'nook3' }
  const facilities = base.facilities.map((f) => (partnered[f.id] ? { ...f, partner: partnered[f.id] } : f))
  const upgrades = base.upgrades!.map((u) => {
    const extra = u.id === 'upper' ? 'nook2' : u.id === 'top' ? 'nook3' : null
    return extra ? { ...u, effects: [...u.effects, { kind: 'unlockFacility' as const, facility: extra }] } : u
  })
  const { spots, parts } = decorPackInput().decorating!
  return {
    ...base,
    facilities: [
      ...facilities,
      // Beside the first bay, on the ground.
      { ...nook('nook1', 7, 2, true), work: { x: 7, y: 3 }, slots: [{ x: 6, y: 2 }] },
      nook('nook2', 18, 3, false),
      nook('nook3', 26, 3, false),
    ],
    tasks: [...base.tasks, { id: 'tidy', label: 'Tidy', icon: 'T', skill: 'reset', ticks: 40, priority: 3 }],
    archetypes: [stayer],
    upgrades,
    decorating: {
      spots: [
        {
          ...spots[0], area: { x: 4, y: 1, w: 4, h: 3 }, facilities: ['bay1', 'nook1'],
          layouts: [spots[0].layouts![0]],
        },
        loft('loft', 2, 16),
        loft('attic', 3, 24),
      ],
      parts,
    },
  }
}
