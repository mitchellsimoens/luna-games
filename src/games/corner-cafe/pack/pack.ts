import { loadPack, type PackInput } from '../../../engines/business-sim/headless'
import { carLine, driver, driveThruWindow } from './driveThru'
import { DRINKS, visit } from './journey'
import { map } from './map'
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
  player: { start: { x: 6, y: 5 }, tilesPerMinute: 180, carry: 3, skills: ['counter', 'make', 'serve', 'stock'] },
  arrivals: { everyTicks: 10 * SECOND, firstTick: 1 * SECOND, maxCustomers: 20 },
  items: [
    { id: 'coffeeMix', label: 'Coffee beans', icon: '🫘' },
    { id: 'cocoaMix', label: 'Cocoa powder', icon: '🍫' },
    { id: 'pastry', label: 'Pastries', icon: '🥐' },
    ...DRINKS.map((d) => ({ id: d.id, label: d.label, icon: d.icon, madeToOrder: true })),
  ],
  facilities: [
    { id: 'counter', label: 'Order counter', icon: '🧾', prop: 'counter', tags: ['counter'], at: { x: 3, y: 4 }, size: { w: 2, h: 1 }, work: { x: 3, y: 3 } },
    machine(1, 5, true),
    machine(2, 7, false),
    {
      id: 'pantry', label: 'Pantry', icon: '📦', prop: 'pantry', at: { x: 1, y: 1 }, size: { w: 2, h: 1 }, work: { x: 2, y: 2 },
      stock: ['coffeeMix', 'cocoaMix', 'pastry'].map((item) => ({ item, capacity: 1, infinite: true })),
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
  ],
  queues: [
    { id: 'counter', label: 'Order line', slots: [{ x: 3, y: 5 }, { x: 3, y: 6 }, { x: 3, y: 7 }, { x: 3, y: 8 }, { x: 2, y: 8 }] },
    carLine,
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
  ],
  archetypes: [
    { id: 'commuter', label: 'Commuter', weight: 1, looks: [0, 1, 2], patienceTicks: 45 * SECOND, stages: visit({ takeaway: 4, dineIn: 1, pastry: 2 }) },
    { id: 'reader', label: 'Reader', weight: 1, looks: [3, 4, 5], patienceTicks: 60 * SECOND, stages: visit({ takeaway: 1, dineIn: 4, pastry: 1 }) },
    driver,
  ],
  roles: [
    { id: 'barista', label: 'Barista', icon: '☕', skills: ['make', 'stock'], tilesPerMinute: 130, carry: 3, look: 0 },
    { id: 'server', label: 'Waitress', icon: '🍽️', skills: ['serve'], tilesPerMinute: 140, carry: 2, look: 1 },
    { id: 'cashier', label: 'Cashier', icon: '🧾', skills: ['counter'], tilesPerMinute: 130, carry: 1, look: 2 },
  ],
  upgrades,
  goals: [
    { id: 'firstOrder', label: 'Serve your first customer', counter: 'visits.done', target: 1, reward: 10 },
    { id: 'happy5', label: 'Make 5 customers happy', counter: 'visits.happy', target: 5, reward: 20 },
    { id: 'hire', label: 'Hire a barista', counter: 'buy.barista', target: 1, reward: 20 },
    { id: 'hireCashier', label: 'Hire a cashier', counter: 'buy.cashier', target: 1, reward: 20 },
    { id: 'hireWaitress', label: 'Hire a waitress', counter: 'buy.server', target: 1, reward: 20 },
    { id: 'happy20', label: 'Make 20 customers happy', counter: 'visits.happy', target: 20, reward: 50 },
    { id: 'tables', label: 'Add two more tables', counter: 'buy.tables', target: 1, reward: 40 },
    { id: 'happy50', label: 'Make 50 customers happy', counter: 'visits.happy', target: 50, reward: 80 },
    { id: 'team', label: 'Hire 3 helpers', counter: 'hired', target: 3, reward: 60 },
    { id: 'dining', label: 'Open the bigger dining room', counter: 'buy.dining', target: 1, reward: 80 },
    { id: 'driveThru', label: 'Open the drive-thru', counter: 'buy.driveThru', target: 1, reward: 80 },
    { id: 'cars10', label: 'Serve 10 cars', counter: 'visits.done.driver', target: 10, reward: 80 },
    { id: 'happy100', label: 'Make 100 customers happy', counter: 'visits.happy', target: 100, reward: 120 },
    { id: 'happy200', label: 'Make 200 customers happy', counter: 'visits.happy', target: 200, reward: 200 },
  ],
  tips: [
    { id: 'order', text: 'Stand behind the counter to take an order.', counter: 'task.takeOrder', until: 1, facility: 'counter' },
    { id: 'serve', text: 'Follow the bubbles: make the drink at the machine, then hand it over.', counter: 'visits.done', until: 1, facility: 'machine1' },
    { id: 'restock', text: 'Running low? Pick up supplies at the pantry, then stand by the machine.', counter: 'task.restock', until: 1, facility: 'pantry' },
  ],
}

export const loadCornerCafe = () => loadPack(cornerCafeInput)

/** A sensible buying order, used to check pacing without a person playing. */
export const samplePlan = ['shoes', 'barista', 'sign', 'cashier', 'machine2', 'server', 'tables', 'sign', 'shoes', 'dining', 'driveThru', 'server', 'barista']
