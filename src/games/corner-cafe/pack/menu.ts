import type { PackInput } from '../../../engines/business-sim/headless'

type Stages = PackInput['archetypes'][number]['stages']
type Facility = PackInput['facilities'][number]

const SECOND = 20

/** Ready made: poured or taken from where they are kept, and filled up from the pantry. */
export const COLD_DRINKS = [
  { id: 'lemonade', place: 'lemonade', tag: 'lemonadeStand', label: 'Lemonade', icon: '🍋', price: 7, task: 'Pour a lemonade', x: 9 },
  { id: 'soda', place: 'sodaFridge', tag: 'sodaFridge', label: 'Soda', icon: '🥤', price: 8, task: 'Get a soda', x: 3 },
] as const

const stand = (d: (typeof COLD_DRINKS)[number], label: string, prop: string): Facility => ({
  id: d.place, label, icon: d.icon, prop, tags: [d.tag], at: { x: d.x, y: 1 }, work: { x: d.x, y: 2 },
  // Nobody goes to it: the slot only lets the menu ask whether it is open.
  slots: [{ x: d.x, y: 3 }], unlocked: false,
  stock: [{ item: d.id, capacity: 6, initial: 6, restock: { from: 'pantry', task: 'restock', lowAt: 2 } }],
})

export const coldDrinkFacilities: Facility[] = [
  stand(COLD_DRINKS[0], 'Lemonade stand', 'lemonadeStand'),
  stand(COLD_DRINKS[1], 'Soda fridge', 'sodaFridge'),
]

export const coldDrinkTasks: PackInput['tasks'] = COLD_DRINKS.map((d) => ({
  id: `serve-${d.id}`, label: d.task, icon: d.icon, skill: 'serve', ticks: SECOND / 2, priority: 5,
  needs: [{ item: d.id, from: 'facility' }],
}))

/** Offered only when it has been bought and there is some left. */
export const coldDrinkChoices = (weight: number) =>
  COLD_DRINKS.map((d) => ({ weight, goto: d.id, inStock: d.id, whileFree: d.tag }))

/** These come after every older stage, so the stage numbers in saves still mean the same. */
export const coldDrinkStages: Stages = [
  ...COLD_DRINKS.flatMap((d): Stages => [
    { id: d.id, kind: 'reserve', tag: 'pickup' },
    { id: `${d.id}-walk`, kind: 'walk' },
    { id: `${d.id}-serve`, kind: 'task', task: `serve-${d.id}`, at: d.tag },
    { id: `${d.id}-pay`, kind: 'settle', amount: d.price, reason: d.label },
    { id: `${d.id}-leave`, kind: 'release', goto: 'exit' },
  ]),
  { id: 'exit', kind: 'leave' },
]

const afterHappy = { counters: { 'visits.happy': 5 } }
const unlock = (facility: string) => [{ kind: 'unlockFacility' as const, facility }]

export const menuUpgrades: NonNullable<PackInput['upgrades']> = [
  {
    id: 'muffins', label: 'Muffins', description: 'Box orders can ask for muffins. A few more people stop by.', icon: '🧁',
    costs: [90], requires: { upgrades: ['bakery'] }, effects: [{ kind: 'stat', stat: 'arrivals', add: 5 }],
  },
  {
    id: 'donuts', label: 'Donuts', description: 'Box orders can ask for donuts. A few more people stop by.', icon: '🍩',
    costs: [140], requires: { upgrades: ['bakery'] }, effects: [{ kind: 'stat', stat: 'arrivals', add: 5 }],
  },
  {
    id: 'lemonade', label: 'Lemonade stand', description: 'A cold drink that is quick to hand over.', icon: '🍋',
    costs: [120], requires: afterHappy, effects: unlock('lemonade'),
  },
  {
    id: 'soda', label: 'Soda fridge', description: 'Fizzy drinks, quick to hand over.', icon: '🥤',
    costs: [160], requires: afterHappy, effects: unlock('sodaFridge'),
  },
]
