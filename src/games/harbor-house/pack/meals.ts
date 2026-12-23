import type { PackInput } from '../../../engines/business-sim/headless'

type Stages = PackInput['archetypes'][number]['stages']

const SECOND = 20

/** Everything here is made to order. Ingredients are free and never run out, so none are shown. */
export const DISHES = [
  { id: 'spaghetti', label: 'Spaghetti', icon: '🍝', price: 16 },
  { id: 'pancakes', label: 'Pancakes', icon: '🥞', price: 14 },
] as const

/** Sit down, wait for the dish, eat it, pay, and leave a table that needs clearing. */
const meal = (dish: string, price: number): Stages => [
  { id: `eat-${dish}`, kind: 'reserve', tag: 'diningTable' },
  { id: `eat-${dish}-walk`, kind: 'walk' },
  { id: `eat-${dish}-cook`, kind: 'task', task: `cook-${dish}`, at: 'stove' },
  { id: `eat-${dish}-bring`, kind: 'task', task: `bring-${dish}`, at: 'slot' },
  { id: `eat-${dish}-meal`, kind: 'wait', ticks: 12 * SECOND },
  { id: `eat-${dish}-pay`, kind: 'settle', amount: price, reason: 'Meal', leaves: true },
  { id: `eat-${dish}-leave`, kind: 'release', task: 'clearTable', goto: 'goHome' },
]

/**
 * What a guest does after checking out. The stay is counted first, so a meal can only add to it.
 * These come after every stage that a save may already count through.
 */
export const afterStay: Stages = [
  { id: 'score', kind: 'score' },
  {
    id: 'hungry',
    kind: 'choose',
    options: [
      ...DISHES.map((d) => ({ weight: 1, goto: `eat-${d.id}`, whileFree: 'diningTable' })),
      // One in four stops for a meal: more, and somebody without a cook or a waiter falls behind.
      { weight: DISHES.length * 3, goto: 'goHome' },
    ],
  },
  ...DISHES.flatMap((d) => meal(d.id, d.price)),
  { id: 'goHome', kind: 'leave' },
]

export const mealItems = DISHES.map(({ id, label, icon }) => ({ id, label, icon, madeToOrder: true }))

export const mealTasks: PackInput['tasks'] = [
  ...DISHES.flatMap((d): PackInput['tasks'] => [
    { id: `cook-${d.id}`, label: `Cook ${d.label.toLowerCase()}`, icon: d.icon, skill: 'cook', ticks: 60, priority: 3, makes: { item: d.id, into: 'pass' } },
    // Never below cleaning, or a player on the way past with sheets to fetch would leave the plate behind.
    { id: `bring-${d.id}`, label: `Bring ${d.label.toLowerCase()}`, icon: d.icon, skill: 'serve', ticks: 10, priority: 5, needs: [{ item: d.id, from: 'hands' }] },
  ]),
  { id: 'clearTable', label: 'Clear the table', icon: '🧽', skill: 'serve', ticks: 35, priority: 2 },
]

/** `side` is where the guest sits: 1 for the right of the table. The food comes from the other side. */
const table = (n: number, x: number, y: number, side: 1 | -1): PackInput['facilities'][number] => ({
  id: `diner${n}`, label: `Table ${n}`, icon: '🍽️', prop: side === 1 ? 'diningTable' : 'diningTableLeft', tags: ['diningTable'],
  at: { x, y }, work: { x: x - side, y }, slots: [{ x: x + side, y }], pose: 'sit', unlocked: false,
})

export const restaurantPlaces: PackInput['facilities'] = [
  {
    // The whole back wall of the kitchen, with a fridge to the left of the stove and a sink to the right.
    id: 'stove', label: 'Stove', icon: '🍳', prop: 'stove', tags: ['stove'],
    at: { x: 13, y: 12 }, size: { w: 5, h: 1 }, work: { x: 15, y: 13 }, unlocked: false,
  },
  {
    // Worked from its end, which both the kitchen and the tables can reach. It runs on to the wall, so
    // guests do not take a short cut through the kitchen.
    id: 'pass', label: 'Serving shelf', icon: '🛎️', prop: 'pass', tags: ['pass'],
    at: { x: 13, y: 14 }, size: { w: 5, h: 1 }, work: { x: 12, y: 14 }, unlocked: false,
    stock: DISHES.map((d) => ({ item: d.id, capacity: 4 })),
  },
  table(1, 10, 15, -1),
  table(2, 16, 15, 1),
  table(3, 10, 17, -1),
  table(4, 16, 17, 1),
]
