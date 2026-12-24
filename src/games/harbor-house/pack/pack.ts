import { loadPack, type PackInput } from '../../../engines/business-sim/headless'
import { map } from './map'
import { dayGuest, endlessGoals, rush } from './lively'
import { afterStay, mealItems, mealTasks, restaurantPlaces } from './meals'
import { upgrades } from './upgrades'
import { bathExtra, bathPlaces, bathTasks, bathUpgrades } from './bathrooms'
import { cash, moneyTasks, register } from './money'
import { decorating } from './decorating'
import { driver, outsidePlaces, outsideQueues, outsideSkills, outsideTasks, withSwim } from './outside'
import { outsideDecorating, outsideEndless, outsideGoals, outsideRoles, outsideTips, outsideUpgrades } from './outsideShop'
import { floorOrder, withTower } from './floorShop'
import { FLOORS } from './floorShapes'

const SECOND = 20

const room = (n: number, x: number, y: number, unlocked: boolean): PackInput['facilities'][number] => ({
  id: `room${n}`,
  label: `Room ${n}`,
  icon: '🛏️',
  prop: 'bed',
  tags: ['room'],
  at: { x, y },
  size: { w: 1, h: 2 },
  work: { x: x + 1, y: y + 2 },
  slots: [{ x: x + 1, y: y + 1 }],
  partner: `bath${n}`,
  pose: 'lie',
  unlocked,
})

/** The hotel without its upper floors, which `withTower` adds. */
export const groundInput: PackInput = {
  id: 'harbor-house',
  schemaVersion: 1,
  title: 'Harbor House',
  words: { customer: 'guest', customers: 'guests' },
  currency: { label: 'coins', icon: '💰', initial: 40 },
  map,
  player: { start: { x: 9, y: 6 }, tilesPerMinute: 180, carry: 2, skills: ['welcome', 'clean', 'cook', 'serve', 'money', ...outsideSkills] },
  arrivals: { everyTicks: 24 * SECOND, firstTick: 1 * SECOND, maxCustomers: 24 },
  items: [{ id: 'linen', label: 'Clean sheets', icon: '🧺' }, ...mealItems],
  facilities: [
    {
      id: 'desk', label: 'Front desk', icon: '🛎️', prop: 'desk', tags: ['desk'],
      at: { x: 4, y: 7 }, size: { w: 2, h: 1 }, work: { x: 5, y: 6 },
    },
    {
      id: 'closet', label: 'Sheet closet', icon: '🧺', prop: 'closet', at: { x: 1, y: 7 }, size: { w: 1, h: 2 },
      work: { x: 2, y: 7 }, stock: [{ item: 'linen', capacity: 1, infinite: true }], prefill: 'linen',
    },
    {
      // Between two bedroom doors, against the wall, so the hall stays open.
      id: 'hamper', label: 'Hamper', icon: '🧺', prop: 'hamper', at: { x: 8, y: 5 }, work: { x: 8, y: 6 }, takesBack: ['linen'],
    },
    room(1, 1, 1, true),
    room(2, 5, 1, true),
    room(3, 9, 1, false),
    room(4, 13, 1, false),
    { ...room(5, 15, 8, false), work: { x: 14, y: 8 }, slots: [{ x: 14, y: 9 }] },
    room(6, 17, 1, false),
    room(7, 21, 1, false),
    { ...room(8, 23, 8, false), work: { x: 22, y: 8 }, slots: [{ x: 22, y: 9 }] },
    ...restaurantPlaces,
    register,
    ...bathPlaces,
    ...outsidePlaces,
  ],
  queues: [
    {
      id: 'arrivals', label: 'Front desk line',
      slots: [
        { x: 5, y: 8 }, { x: 5, y: 9 }, { x: 5, y: 10 }, { x: 6, y: 10 }, { x: 7, y: 10 },
        { x: 7, y: 9 }, { x: 7, y: 8 }, { x: 6, y: 8 }, { x: 6, y: 9 },
      ],
    },
    ...outsideQueues,
  ],
  tasks: [
    { id: 'checkIn', label: 'Check in a guest', icon: '🛎️', skill: 'welcome', ticks: 30, priority: 5 },
    { id: 'cleanRoom', label: 'Clean the room', icon: '🧹', skill: 'clean', ticks: 60, priority: 4, needs: [{ item: 'linen', from: 'hands' }] },
    ...mealTasks,
    ...moneyTasks,
    ...bathTasks,
    ...outsideTasks,
  ],
  cash,
  decorating: {
    spots: [...decorating.spots, ...outsideDecorating.spots],
    parts: [...decorating.parts, ...outsideDecorating.parts],
  },
  // Explorers are in a hurry: in a full line they are the first to go. Everybody waits long enough to
  // allow for the money being carried to the register and for bathrooms to be cleaned.
  archetypes: [
    {
      id: 'traveler', label: 'Traveler', weight: 6, looks: [0, 1, 2, 3], patienceTicks: 104 * SECOND,
      stages: stay(31 * SECOND, 24, 10),
    },
    {
      id: 'explorer', label: 'Explorer', weight: 1, looks: [4, 5], patienceTicks: 63 * SECOND,
      stages: stay(42 * SECOND, 34, 14),
    },
    dayGuest,
    driver(stay(31 * SECOND, 24, 10)),
  ],
  roles: [
    { id: 'attendant', label: 'Room helper', icon: '🧹', skills: ['clean'], tilesPerMinute: 130, carry: 2, look: 0 },
    { id: 'host', label: 'Desk helper', icon: '🛎️', skills: ['welcome'], tilesPerMinute: 130, carry: 1, look: 1 },
    { id: 'cook', label: 'Cook', icon: '🍳', skills: ['cook'], tilesPerMinute: 130, carry: 1, look: 2 },
    { id: 'waiter', label: 'Waiter', icon: '🍽️', skills: ['serve'], tilesPerMinute: 140, carry: 2, look: 3 },
    ...outsideRoles,
  ],
  upgrades: [...upgrades, ...bathUpgrades, ...outsideUpgrades],
  goals: [
    { id: 'firstGuest', label: 'Look after your first guest', counter: 'visits.done', target: 1, reward: 10 },
    { id: 'firstBuy', label: 'Buy an upgrade', counter: 'bought', target: 1 },
    { id: 'happy5', label: 'Send home 5 happy guests', counter: 'visits.happy', target: 5, reward: 30 },
    { id: 'hire', label: 'Hire a helper', counter: 'hired', target: 1, reward: 20 },
    { id: 'fullHouse', label: 'Get through a full house', counter: 'rushes', target: 1, reward: 60 },
    { id: 'wing', label: 'Open the garden wing', counter: 'buy.wing', target: 1, reward: 40 },
    { id: 'happy20', label: 'Send home 20 happy guests', counter: 'visits.happy', target: 20, reward: 60 },
    { id: 'room5', label: 'Open Room 5', counter: 'buy.room5', target: 1, reward: 60 },
    { id: 'happy50', label: 'Send home 50 happy guests', counter: 'visits.happy', target: 50, reward: 100 },
    { id: 'east', label: 'Open the east rooms', counter: 'buy.east', target: 1, reward: 80 },
    { id: 'restaurant', label: 'Open the restaurant', counter: 'buy.restaurant', target: 1, reward: 80 },
    // A table is cleared once for every meal that was eaten and paid for.
    { id: 'meals10', label: 'Serve 10 meals and clear the tables', counter: 'task.clearTable', target: 10, reward: 80 },
    { id: 'happy100', label: 'Send home 100 happy guests', counter: 'visits.happy', target: 100, reward: 150 },
    { id: 'bathroom', label: 'Add your first bathrooms', counter: 'buy.bathMain', target: 1, reward: 80 },
    { id: 'baths10', label: 'Clean 10 bathrooms', counter: 'task.cleanBath', target: 10, reward: 80 },
    { id: 'decorate1', label: 'Decorate something', counter: 'decorated', target: 1, reward: 20 },
    { id: 'decorate5', label: 'Decorate 5 times', counter: 'decorated', target: 5, reward: 40 },
    ...outsideGoals,
  ],
  endlessGoals: [...endlessGoals, ...outsideEndless],
  endlessLap: 10,
  rush,
  tips: [
    { id: 'move', text: 'Drag anywhere to walk. On a keyboard, use the arrow keys.', counter: 'moved', until: 3 },
    { id: 'checkIn', text: 'A guest is coming! Stand behind the front desk to check them in.', counter: 'task.checkIn', until: 1, facility: 'desk' },
    { id: 'clean', text: 'When a guest leaves, pick up clean sheets here, then stand by the bed.', counter: 'task.cleanRoom', until: 1, facility: 'closet' },
    { id: 'money', text: 'Pick up the money, then take it to the register.', counter: 'task.bankMoney', until: 1, facility: 'register' },
    { id: 'buy', text: 'You have coins to spend! Open Upgrades.', counter: 'bought', until: 1 },
    ...outsideTips,
    { id: 'decorate', text: 'Make a room yours! Tap 🎨 Decorate.', counter: 'decorated', until: 1 },
    { id: 'putBack', text: 'Too many sheets? Stop at the hamper to put them back.', counter: 'putBack', until: 1, facility: 'hamper' },
  ],
}

export const harborHouseInput = withTower(groundInput)

function stay(ticks: number, price: number, bathPrice: number): PackInput['archetypes'][number]['stages'] {
  return [
    { id: 'line', kind: 'queue', queue: 'arrivals' },
    { id: 'book', kind: 'reserve', tag: 'room' },
    { id: 'checkIn', kind: 'task', task: 'checkIn', at: 'desk' },
    { id: 'toRoom', kind: 'walk' },
    { id: 'sleep', kind: 'wait', ticks },
    { id: 'pay', kind: 'settle', amount: price, reason: 'Room stay', leaves: true, extra: bathExtra(bathPrice) },
    { id: 'checkOut', kind: 'release', task: 'cleanRoom', goto: 'score' },
    ...withSwim(afterStay),
  ]
}

export const loadHarborHouse = () => loadPack(harborHouseInput)
/** For checks of the ground floor alone, which the upper floors leave exactly as it was. */
export const loadGroundHotel = () => loadPack(groundInput)

/** A sensible buying order, used to check pacing without a person playing. */
export const samplePlan = [
  'room3', 'attendant', 'garden', 'shoes', 'training', 'wing', 'gardener', 'bathMain', 'basket', 'host', 'room5', 'shoes',
  'bathWing', 'restaurant', 'cook', 'waiter', 'entrance', 'pool', 'east', 'valet', 'training', 'room7', 'attendant',
  'room8', 'shoes', 'bathEast', 'poolHelper',
]

/** The whole tower, floor after floor, once the ground floor is finished. */
export const towerPlan = [...samplePlan, ...FLOORS.flatMap(floorOrder)]
