/** What happens outside: the jobs, the places they are done at, the swim and the guests who come by car. */
import type { PackInput } from '../../../engines/business-sim/headless'

type Facility = PackInput['facilities'][number]
type Archetype = PackInput['archetypes'][number]
type Stages = Archetype['stages']

const SECOND = 20

/** Jobs that are hers until she hires somebody for them. */
export const outsideSkills = ['garden', 'pool', 'valet']

export const outsideTasks: PackInput['tasks'] = [
  {
    id: 'plantFlowers',
    label: 'Plant the flowers',
    icon: '🌱',
    skill: 'garden',
    ticks: 30,
    priority: 2,
  },
  {
    id: 'waterFlowers',
    label: 'Water the flowers',
    icon: '💧',
    skill: 'garden',
    ticks: 20,
    priority: 2,
  },
  {
    id: 'sweepFountain',
    label: 'Scoop up the leaves',
    icon: '🍂',
    skill: 'garden',
    ticks: 30,
    priority: 1,
  },
  { id: 'skimPool', label: 'Skim the pool', icon: '🥅', skill: 'pool', ticks: 40, priority: 3 },
  // The next car cannot pull up until this one is gone.
  { id: 'parkCar', label: 'Park the car', icon: '🔑', skill: 'valet', ticks: 30, priority: 3 },
]

/** Each kind of flower has a bed to itself. */
const bed = (
  n: number,
  prop: string,
  label: string,
  x: number,
  y: number,
  workX: number,
): Facility => ({
  id: `bed${n}`,
  label,
  icon: '🌷',
  prop,
  at: { x, y },
  size: { w: 2, h: 1 },
  work: { x: workX, y: y + 1 },
  unlocked: false,
  grows: {
    steps: [
      { task: 'plantFlowers', ticks: 10 * SECOND },
      { task: 'waterFlowers', ticks: 20 * SECOND },
    ],
    bonus: 3,
    lasts: 150 * SECOND,
  },
})

export const outsidePlaces: Facility[] = [
  bed(1, 'flowerBed', 'Tulip bed', 1, 14, 1),
  bed(2, 'sunflowerBed', 'Sunflower bed', 5, 14, 6),
  bed(3, 'violetBed', 'Violet bed', 1, 16, 2),
  bed(4, 'daisyBed', 'Daisy bed', 5, 16, 5),
  {
    id: 'fountain',
    label: 'Fountain',
    icon: '⛲',
    prop: 'fountain',
    at: { x: 7, y: 13 },
    work: { x: 6, y: 13 },
    unlocked: false,
    upkeep: { task: 'sweepFountain', everyTicks: 100 * SECOND },
  },
  {
    // The front door of the hotel, which turns. It is scenery: nobody has to stop at it.
    id: 'frontDoor',
    label: 'Spinning door',
    icon: '🚪',
    prop: 'spinningDoor',
    tags: ['scenery'],
    at: { x: 3, y: 12 },
    size: { w: 2, h: 1 },
    work: { x: 3, y: 11 },
    solid: false,
    unlocked: false,
  },
  {
    // Where a car pulls up, under the roof. The valet stands beside whoever got out.
    id: 'kerb',
    label: 'Front drive',
    icon: '🚗',
    prop: 'nothing',
    tags: ['kerb'],
    at: { x: 6, y: 21 },
    work: { x: 7, y: 20 },
    slots: [{ x: 6, y: 21 }],
    solid: false,
    unlocked: false,
  },
  {
    // Shut for swimming while there are leaves in it.
    id: 'pool',
    label: 'Swimming pool',
    icon: '🏊',
    prop: 'pool',
    tags: ['swim'],
    at: { x: 20, y: 13 },
    size: { w: 5, h: 3 },
    work: { x: 19, y: 14 },
    slots: [{ x: 22, y: 16 }],
    pileAt: { x: 19, y: 16 },
    pose: 'swim',
    unlocked: false,
    upkeep: { task: 'skimPool', everyTicks: 90 * SECOND, closes: true },
  },
]

export const outsideQueues: PackInput['queues'] = [
  {
    id: 'drive',
    label: 'Cars waiting',
    slots: [
      { x: 4, y: 21 },
      { x: 2, y: 21 },
    ],
  },
  // A line of their own beside the desk, long enough for every driver there can be.
  {
    id: 'carLine',
    label: 'Front desk line',
    slots: [
      { x: 3, y: 8 },
      { x: 3, y: 9 },
      { x: 3, y: 10 },
    ],
  },
]

const SWIM_PRICE = 10

const swim: Stages = [
  { id: 'swim', kind: 'reserve', tag: 'swim' },
  { id: 'swim-walk', kind: 'walk' },
  { id: 'swim-splash', kind: 'wait', ticks: 10 * SECOND },
  { id: 'swim-pay', kind: 'settle', amount: SWIM_PRICE, reason: 'Swim', leaves: true },
  { id: 'swim-out', kind: 'release' },
  { id: 'swim-home', kind: 'leave' },
]

/**
 * A swim is one more thing to choose after a stay, while the pool is free and clean. It comes after
 * every stage a save may already count through.
 */
export const withSwim = (stages: Stages): Stages => [
  ...stages.map((s) =>
    s.kind === 'choose'
      ? { ...s, options: [...s.options, { weight: 3, goto: 'swim', whileFree: 'swim' }] }
      : s,
  ),
  ...swim,
]

/** Pulls up, gets out under the roof, leaves the car to be parked and then stays like anybody else. */
export const driver = (stay: Stages): Archetype => ({
  id: 'driver',
  label: 'Guest with a car',
  weight: 1,
  looks: [0, 1, 2, 3],
  patienceTicks: 110 * SECOND,
  section: 'entrance',
  lane: { start: { x: 0, y: 21 }, end: { x: 10, y: 21 } },
  arrivals: { everyTicks: 105 * SECOND, max: 3, share: 0 },
  stages: [
    { id: 'road', kind: 'queue', queue: 'drive', patient: true },
    { id: 'kerb', kind: 'reserve', tag: 'kerb' },
    { id: 'pullUp', kind: 'walk' },
    { id: 'getOut', kind: 'getOut', to: { x: 6, y: 20 } },
    { id: 'parkCar', kind: 'release', task: 'parkCar' },
    ...stay.map((s) => (s.kind === 'queue' ? { ...s, queue: 'carLine' } : s)),
  ],
})
