import type { PackInput } from '../../../engines/business-sim/headless'
import { DRINKS } from './journey'

type Section = NonNullable<PackInput['map']['sections']>[number]
type Archetype = PackInput['archetypes'][number]

const SECOND = 20

/**
 * A small room off the kitchen and the lane outside it. Cars turn in at the bottom right, wait below the
 * window, and leave at the top right, so a tall phone shows the whole line from inside the room. The
 * bottom wall is shared with the bigger dining room.
 */
export const driveThruSection: Section = {
  id: 'driveThru',
  label: 'Drive-thru',
  icon: '🚗',
  at: { x: 12, y: 0 },
  rows: [
    '#########~~~~~',
    '#.......#~',
    '#.......#~',
    '#.......#~',
    '#.......#~',
    '#########~',
    ...Array.from({ length: 6 }, () => '         ~'),
    '         ~~~~~',
  ],
  doors: [{ id: 'kitchen', tiles: [{ x: 0, y: 2 }, { x: 0, y: 3 }] }],
  decor: [
    { prop: 'runner', at: { x: 1, y: 2 }, size: { w: 6, h: 2 }, solid: false },
    { prop: 'cupShelf', at: { x: 3, y: 1 }, size: { w: 3, h: 1 } },
    { prop: 'plant', at: { x: 1, y: 1 } },
    { prop: 'plant', at: { x: 1, y: 4 } },
    { prop: 'driveway', at: { x: 9, y: 0 }, size: { w: 5, h: 13 }, solid: false },
    { prop: 'roadMenu', at: { x: 10, y: 6 }, size: { w: 2, h: 1 } },
  ],
}

/** It stands in the wall: worked from inside, with a place for one car outside. */
export const driveThruWindow: PackInput['facilities'][number] = {
  id: 'window', label: 'Drive-thru window', icon: '🚗', prop: 'serviceWindow', tags: ['window'],
  at: { x: 20, y: 3 }, work: { x: 19, y: 3 }, slots: [{ x: 21, y: 3 }], unlocked: false,
}

/** The front of the line first. */
export const carLine: PackInput['queues'][number] = {
  id: 'cars', label: 'Car line', slots: [{ x: 21, y: 5 }, { x: 21, y: 7 }, { x: 21, y: 9 }],
}

/** A drink in a car costs a little more than one to take away. */
const EXTRA = 3

/** Made after ordering, and carried to the window. */
const drink = (id: string, price: number): Archetype['stages'] => [
  { id: `car-${id}-make`, kind: 'task', task: `make-${id}`, at: 'machine' },
  { id: `car-${id}-serve`, kind: 'task', task: `serve-${id}`, at: 'slot' },
  { id: `car-${id}-pay`, kind: 'settle', amount: price + EXTRA, reason: 'Drive-thru drink' },
  { id: `car-${id}-leave`, kind: 'release', goto: 'end' },
]

export const driver: Archetype = {
  id: 'driver', label: 'Driver', weight: 1, looks: [0, 1, 2, 3, 4, 5], patienceTicks: 60 * SECOND,
  section: 'driveThru',
  lane: { start: { x: 25, y: 12 }, end: { x: 25, y: 0 } },
  // A bigger café brings a few more cars, not many: they would keep everybody from the people inside.
  // One at the window, three in line, one driving off.
  arrivals: { everyTicks: 90 * SECOND, max: 5, share: 5 },
  stages: [
    { id: 'line', kind: 'queue', queue: 'cars', patient: true },
    { id: 'window', kind: 'reserve', tag: 'window' },
    { id: 'pullUp', kind: 'walk' },
    { id: 'order', kind: 'task', task: 'takeOrder', at: 'slot' },
    { id: 'pick', kind: 'choose', options: DRINKS.map((d) => ({ weight: 1, goto: `car-${d.id}-make` })) },
    ...DRINKS.flatMap((d) => drink(d.id, d.price)),
    { id: 'end', kind: 'leave' },
  ],
}
