import type { PackInput } from '../../../engines/business-sim/headless'

type Section = NonNullable<PackInput['map']['sections']>[number]
type Facility = PackInput['facilities'][number]
type Archetype = PackInput['archetypes'][number]

const SECOND = 20

/**
 * A room under the café, through a door beside the way out. The top wall is the café's own. The player
 * works at the table on the left while the customer waits in front of the counter on the right.
 */
export const bakerySection: Section = {
  id: 'bakery',
  label: 'Bakery',
  icon: '🥐',
  at: { x: 5, y: 11 },
  rows: ['########', ...Array.from({ length: 5 }, () => '#......#'), '########'],
  doors: [{ id: 'cafe', tiles: [{ x: 3, y: 0 }, { x: 4, y: 0 }] }],
  decor: [
    { prop: 'oven', at: { x: 1, y: 1 }, size: { w: 2, h: 1 } },
    { prop: 'coolingRack', at: { x: 6, y: 1 } },
    { prop: 'bakerySign', at: { x: 6, y: 5 } },
  ],
}

export const bakeTable: Facility = {
  id: 'bakeTable', label: 'Bakery table', icon: '🥐', prop: 'bakeryTable', tags: ['bakingTable'],
  at: { x: 6, y: 14 }, size: { w: 2, h: 1 }, work: { x: 7, y: 13 }, unlocked: false,
}

export const boxCounter: Facility = {
  id: 'boxCounter', label: 'Box counter', icon: '🎁', prop: 'bakeryCounter', tags: ['boxPickup'],
  at: { x: 9, y: 14 }, size: { w: 2, h: 1 }, work: { x: 9, y: 13 }, slots: [{ x: 9, y: 15 }], unlocked: false,
}

export const boxLine: PackInput['queues'][number] = {
  id: 'boxes', label: 'Box line', slots: [{ x: 8, y: 16 }, { x: 7, y: 16 }, { x: 6, y: 16 }],
}

export const TREATS = [
  { id: 'croissant', label: 'Croissant', icon: '🥐', price: 6, weight: 4, needs: undefined },
  { id: 'muffin', label: 'Muffin', icon: '🧁', price: 8, weight: 2, needs: 'muffins' },
  { id: 'donut', label: 'Donut', icon: '🍩', price: 8, weight: 2, needs: 'donuts' },
] as const

/** Only the player ices and boxes. `ticks` is how long a scripted player takes about it. */
export const packBox: PackInput['tasks'][number] = {
  id: 'packBox', label: 'Pack a box', icon: '🎁', skill: 'bake', ticks: 15 * SECOND, priority: 4, handsOn: true,
}

export const boxer: Archetype = {
  id: 'boxer', label: 'Box order', weight: 1, looks: [0, 1, 2, 3, 4, 5], patienceTicks: 60 * SECOND,
  section: 'bakery',
  // Each one is a job only the player can do, so a busier café and a rush bring hardly any more of them.
  arrivals: { everyTicks: 75 * SECOND, max: 3, share: 5 },
  stages: [
    { id: 'line', kind: 'queue', queue: 'boxes', patient: true },
    { id: 'counter', kind: 'reserve', tag: 'boxPickup' },
    { id: 'stepUp', kind: 'walk' },
    {
      id: 'order', kind: 'order', min: 2, max: 4,
      options: TREATS.map((t) => ({ item: t.id, weight: t.weight, needs: t.needs })),
    },
    { id: 'pack', kind: 'task', task: 'packBox', at: 'bakingTable', patient: true },
    { id: 'pay', kind: 'settle', amount: 10, reason: 'Box of treats', prices: Object.fromEntries(TREATS.map((t) => [t.id, t.price])) },
    { id: 'leave', kind: 'release' },
    { id: 'end', kind: 'leave' },
  ],
}

export const bakeryUpgrade: NonNullable<PackInput['upgrades']> = [
  {
    id: 'bakery', label: 'Bakery', description: 'A room for baking. Ice treats and pack boxes to order.', icon: '🥐',
    costs: [60], requires: { counters: { 'visits.done': 1 } },
    effects: [
      { kind: 'openZone', zone: 'bakery' },
      { kind: 'unlockFacility', facility: 'bakeTable' },
      { kind: 'unlockFacility', facility: 'boxCounter' },
    ],
  },
]
