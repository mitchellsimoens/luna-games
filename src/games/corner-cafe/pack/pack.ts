import { loadPack, type PackInput } from '../../../engines/business-sim/headless'
import { bakeTable, boxCounter, boxer, boxLine, packBox, TREATS } from './bakery'
import { decorating } from './decorating'
import { carLine, driver, driveThruWindow } from './driveThru'
import { DRINKS, visit } from './journey'
import { endlessGoals, goals, rush } from './goals'
import { map } from './map'
import { COLD_DRINKS, coldDrinkFacilities, coldDrinkTasks } from './menu'
import { upgrades } from './upgrades'

const SECOND = 20

const machine = (n: number, x: number, unlocked: boolean): PackInput['facilities'][number] => ({
  id: `machine${n}`, label: n === 1 ? 'Drink machine' : 'Second drink machine', icon: '☕', prop: 'machine', tags: ['machine'],
  at: { x, y: 1 }, work: { x, y: 2 }, unlocked,
  stock: DRINKS.map((d) => ({
    item: `${d.id}Mix`, capacity: 6, initial: 6, restock: { from: 'pantry', task: 'restock', lowAt: 2 },
  })),
})

const table = (n: number, x: number, y: number, side: 1 | -1, unlocked: boolean): PackInput['facilities'][number] => ({
  id: `table${n}`, label: `Table ${n}`, icon: '🪑', prop: 'table', tags: ['table'],
  at: { x, y }, work: { x: x - side, y }, slots: [{ x: x + side, y }], pose: 'sit', unlocked,
})

export const cornerCafeInput: PackInput = {
  id: 'corner-cafe',
  schemaVersion: 1,
  title: 'Corner Café',
  words: { customer: 'customer', customers: 'customers' },
  currency: { label: 'coins', icon: '💰', initial: 10 },
  map,
  player: { start: { x: 6, y: 5 }, tilesPerMinute: 180, carry: 3, skills: ['counter', 'make', 'serve', 'stock', 'bake'] },
  arrivals: { everyTicks: 24 * SECOND, firstTick: 1 * SECOND, maxCustomers: 20 },
  items: [
    { id: 'coffeeMix', label: 'Coffee beans', icon: '🫘' },
    { id: 'cocoaMix', label: 'Cocoa powder', icon: '🍫' },
    { id: 'pastry', label: 'Pastries', icon: '🥐' },
    ...DRINKS.map((d) => ({ id: d.id, label: d.label, icon: d.icon, madeToOrder: true })),
    ...TREATS.map((t) => ({ id: t.id, label: t.label, icon: t.icon })),
    ...COLD_DRINKS.map((d) => ({ id: d.id, label: d.label, icon: d.icon })),
  ],
  facilities: [
    { id: 'counter', label: 'Order counter', icon: '🧾', prop: 'counter', tags: ['counter'], at: { x: 3, y: 4 }, size: { w: 2, h: 1 }, work: { x: 3, y: 3 } },
    machine(1, 5, true),
    machine(2, 7, false),
    {
      id: 'pantry', label: 'Pantry', icon: '📦', prop: 'pantry', at: { x: 1, y: 1 }, size: { w: 2, h: 1 }, work: { x: 2, y: 2 },
      stock: ['coffeeMix', 'cocoaMix', 'pastry', ...COLD_DRINKS.map((d) => d.id)].map((item) => ({ item, capacity: 1, infinite: true })),
    },
    {
      id: 'case', label: 'Pastry case', icon: '🥐', prop: 'case', tags: ['case'], at: { x: 10, y: 1 }, size: { w: 2, h: 1 }, work: { x: 10, y: 2 },
      stock: [{ item: 'pastry', capacity: 5, initial: 5, restock: { from: 'pantry', task: 'restock', lowAt: 1 } }],
    },
    {
      id: 'shelf', label: 'Pickup shelf', icon: '🥤', prop: 'shelf', tags: ['shelf', 'pickup'], at: { x: 7, y: 4 }, size: { w: 3, h: 1 }, work: { x: 8, y: 3 },
      slots: [{ x: 7, y: 5 }, { x: 8, y: 5 }, { x: 9, y: 5 }],
      stock: DRINKS.map((d) => ({ item: d.id, capacity: 4 })),
    },
    table(1, 6, 7, 1, true),
    table(2, 10, 7, -1, true),
    table(3, 6, 9, 1, false),
    table(4, 10, 9, -1, false),
    table(5, 14, 7, 1, false),
    table(6, 18, 7, -1, false),
    table(7, 14, 9, 1, false),
    table(8, 18, 9, -1, false),
    driveThruWindow,
    bakeTable,
    boxCounter,
    ...coldDrinkFacilities,
  ],
  queues: [
    { id: 'counter', label: 'Order line', slots: [[3, 5], [3, 6], [3, 7], [3, 8], [2, 8], [2, 9], [2, 10], [1, 9], [1, 8], [1, 7], [1, 6]].map(([x, y]) => ({ x, y })) },
    carLine,
    boxLine,
  ],
  tasks: [
    { id: 'takeOrder', label: 'Take an order', icon: '🧾', skill: 'counter', ticks: 25, priority: 4 },
    ...DRINKS.flatMap((d): PackInput['tasks'] => [
      { id: `make-${d.id}`, label: `Make a ${d.label.toLowerCase()}`, icon: d.icon, skill: 'make', ticks: 50, priority: 5, needs: [{ item: `${d.id}Mix`, from: 'facility' }], makes: { item: d.id, into: 'shelf' } },
      { id: `hand-${d.id}`, label: `Hand over a ${d.label.toLowerCase()}`, icon: '🥤', skill: 'serve', ticks: 10, priority: 6, needs: [{ item: d.id, from: 'facility' }] },
      { id: `serve-${d.id}`, label: `Bring a ${d.label.toLowerCase()}`, icon: d.icon, skill: 'serve', ticks: 10, priority: 6, needs: [{ item: d.id, from: 'hands' }] },
    ]),
    { id: 'bagPastry', label: 'Bag a pastry', icon: '🥐', skill: 'serve', ticks: 20, priority: 5, needs: [{ item: 'pastry', from: 'facility' }] },
    { id: 'clearTable', label: 'Clear the table', icon: '🧽', skill: 'serve', ticks: 35, priority: 3 },
    { id: 'restock', label: 'Refill', icon: '📦', skill: 'stock', ticks: 10, priority: 3 },
    ...coldDrinkTasks,
    packBox,
  ],
  archetypes: [
    { id: 'commuter', label: 'Commuter', weight: 1, looks: [0, 1, 2], patienceTicks: 45 * SECOND, stages: visit({ takeaway: 4, dineIn: 1, pastry: 2, cold: 3 }) },
    { id: 'reader', label: 'Reader', weight: 1, looks: [3, 4, 5], patienceTicks: 60 * SECOND, stages: visit({ takeaway: 1, dineIn: 4, pastry: 1, cold: 2 }) },
    driver,
    boxer,
  ],
  roles: [
    { id: 'barista', label: 'Barista', icon: '☕', skills: ['make', 'stock'], tilesPerMinute: 130, carry: 3, look: 0 },
    { id: 'server', label: 'Waitress', icon: '🍽️', skills: ['serve'], tilesPerMinute: 140, carry: 2, look: 1 },
    { id: 'cashier', label: 'Cashier', icon: '🧾', skills: ['counter'], tilesPerMinute: 130, carry: 1, look: 2 },
  ],
  upgrades,
  decorating,
  goals,
  endlessGoals,
  endlessLap: 11,
  rush,
  tips: [
    { id: 'order', text: 'Stand behind the counter to take an order.', counter: 'task.takeOrder', until: 1, facility: 'counter' },
    { id: 'serve', text: 'Follow the bubbles: make the drink at the machine, then hand it over.', counter: 'visits.done', until: 1, facility: 'machine1' },
    { id: 'box', text: 'A box order! Stand by the bakery table and press Pack a box.', counter: 'task.packBox', until: 1, facility: 'bakeTable' },
    { id: 'restock', text: 'Running low? Pick up supplies at the pantry, then stand by the machine.', counter: 'task.restock', until: 1, facility: 'pantry' },
    { id: 'decorate', text: 'Make it yours! Press 🎨 Decorate to pick new tables and colors.', counter: 'decorated', until: 1, facility: 'table1' },
  ],
}

export const loadCornerCafe = () => loadPack(cornerCafeInput)

/** A sensible buying order, used to check pacing without a person playing. */
export const samplePlan = [
  'bakery', 'shoes', 'barista', 'sign', 'cashier', 'muffins', 'machine2', 'server', 'lemonade', 'tables', 'donuts', 'sign', 'soda',
  'shoes', 'dining', 'driveThru', 'server', 'barista', 'newspaper',
]
