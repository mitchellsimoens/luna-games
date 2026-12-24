/** What is for sale upstairs, the goals that come with it, and the order a scripted player buys in. */
import type { PackInput } from '../../../engines/business-sim/headless'
import { FLOORS, STOP } from './floorShapes'
import { withCalls } from './floorCalls'
import { cornerOf, ROOMS, withFloors } from './floors'

type Upgrade = NonNullable<PackInput['upgrades']>[number]

/** Floor 2 to 4 come in the first hour; each floor after costs a good deal more than the last. */
const FLOOR_COST: Record<number, number> = { 2: 1500, 3: 2500, 4: 4000, 5: 6500, 6: 8500, 7: 11_000, 8: 14_000, 9: 17_000, 10: 21_000 }
/** A room and a helper cost this much of their floor, in percent. */
const ROOM_SHARE = 25
const HELPER_SHARE = 40
/** More guests, in percent of the usual clock, for a floor and for each room added to it. */
const FLOOR_ARRIVALS = 50
const ROOM_ARRIVALS = 15

/** How many of a floor's rooms are ready when it opens. */
const READY = 2

const cost = (floor: number, share: number) => Math.round((FLOOR_COST[floor] * share) / 1000) * 10

/** Free choices only, so that a starting style never costs anything. */
export const styleSets: NonNullable<Upgrade['sets']> = [
  { id: 'cozy', label: 'Cozy', colors: ['#ecd3ab', '#8fbdb9', '#1f8a83'], parts: {} },
  { id: 'seaside', label: 'Seaside', colors: ['#d5ecf7', '#8cc4ea', '#7fc4ee'], parts: { floor: 'sky', walls: 'sky', bed: 'cloud', bath: 'shower' } },
  { id: 'garden', label: 'Garden', colors: ['#d8f2e3', '#9fce7c', '#f2788f'], parts: { floor: 'mint', walls: 'leaf', bed: 'flower' } },
  { id: 'berry', label: 'Berry', colors: ['#f2a5b8', '#f2788f', '#fdeeb0'], parts: { floor: 'sunny', walls: 'rose', bed: 'flower' } },
  { id: 'sunshine', label: 'Sunshine', colors: ['#fdeeb0', '#f9e08a', '#4aa8d8'], parts: { floor: 'sunny', walls: 'sky', bath: 'shower' } },
  { id: 'cloud', label: 'Cloud', colors: ['#d8f2e3', '#ffffff', '#7fc4ee'], parts: { floor: 'mint', walls: 'sky', bed: 'cloud' } },
]

const rooms = (floor: number, list: readonly number[]) =>
  list.flatMap((k) => [`f${floor}r${k}`, `f${floor}b${k}`]).map((facility) => ({ kind: 'unlockFacility' as const, facility }))

function floorUpgrades(floor: number): Upgrade[] {
  const corner = cornerOf(floor)
  const stop = { x: corner.x + STOP.x, y: corner.y + STOP.y }
  const open: Upgrade = {
    id: `floor${floor}`, label: `Floor ${floor}`, description: 'A whole new floor. Pick its shape and style!', icon: '🏢',
    quiet: true, costs: [cost(floor, 100)], sets: styleSets,
    requires: { upgrades: floor === FLOORS[0] ? ['wing', 'bathMain'] : [`floor${floor - 1}`] },
    effects: [
      { kind: 'openZone', zone: `floor${floor}` },
      { kind: 'unlockFacility', facility: `f${floor}closet` },
      ...rooms(floor, ROOMS.slice(0, READY)),
      { kind: 'stat', stat: 'arrivals', add: FLOOR_ARRIVALS },
    ],
  }
  const more = ROOMS.slice(READY).map((k): Upgrade => ({
    id: `floor${floor}r${k}`, label: `Room ${floor * 100 + k}`, description: `One more room on Floor ${floor}.`, icon: '🛏️',
    quiet: true, costs: [cost(floor, ROOM_SHARE)],
    requires: { upgrades: [k === READY + 1 ? `floor${floor}` : `floor${floor}r${k - 1}`] },
    effects: [...rooms(floor, [k]), { kind: 'stat', stat: 'arrivals', add: ROOM_ARRIVALS }],
  }))
  const helper: Upgrade = {
    id: `floor${floor}helper`, label: `Floor ${floor} helper`, description: `Cleans the rooms on Floor ${floor}, and nowhere else.`,
    icon: '🧹', quiet: true, costs: [cost(floor, HELPER_SHARE)], requires: { upgrades: [`floor${floor}`] },
    effects: [{ kind: 'hire', role: 'attendant', at: stop, level: floor - 1 }],
  }
  return [open, ...more, helper]
}

/** Quicker hands for everybody, so that the one front desk keeps up as the hotel grows. */
const deskUpgrades: Upgrade[] = [
  { id: 'bell1', floor: 4, label: 'Speedy desk', cost: 2000 },
  { id: 'bell2', floor: 7, label: 'Super speedy desk', cost: 6000 },
].map(({ id, floor, label, cost: price }) => ({
  id, label, description: 'The whole team works faster, so the line at the desk keeps moving.', icon: '🛎️',
  quiet: true, costs: [price], requires: { upgrades: [`floor${floor}`] },
  effects: [{ kind: 'stat', stat: 'workSpeed', add: 40 }],
}))

/** Sold in this order, the desk steps after the floors so that saved ids keep their places. */
export const towerUpgrades: Upgrade[] = [...FLOORS.flatMap(floorUpgrades), ...deskUpgrades]

export const towerGoals: NonNullable<PackInput['goals']> = [
  { id: 'floor2', label: 'Open Floor 2', counter: 'buy.floor2', target: 1, reward: 150 },
  { id: 'clean250', label: 'Clean 250 rooms', counter: 'task.cleanRoom', target: 250, reward: 200, needs: ['floor2'] },
  { id: 'floor5', label: 'Open Floor 5', counter: 'buy.floor5', target: 1, reward: 400, needs: ['floor3'] },
  { id: 'clean1000', label: 'Clean 1000 rooms', counter: 'task.cleanRoom', target: 1000, reward: 600, needs: ['floor5'] },
  { id: 'floor10', label: 'Open all ten floors', counter: 'buy.floor10', target: 1, reward: 1000, needs: ['floor8'] },
]

/** After the ground floor: each floor, then its helper, then its other rooms. */
export const floorOrder = (floor: number): string[] => [
  `floor${floor}`, `floor${floor}helper`, ...ROOMS.slice(READY).map((k) => `floor${floor}r${k}`),
  ...(floor === 4 ? ['bell1'] : floor === 7 ? ['bell2'] : []),
]

/** Upstairs fills up far beyond the eight rooms below, so many more can be in the hotel at once. */
const MOST_GUESTS = 80

/** The same hotel with nine more floors for sale. Without them it plays as it always has. */
export function withTower(ground: PackInput): PackInput {
  const built = withCalls(withFloors(ground))
  return {
    ...built,
    arrivals: { ...built.arrivals, maxCustomers: MOST_GUESTS },
    upgrades: [...(built.upgrades ?? []), ...towerUpgrades],
    goals: [...(built.goals ?? []), ...towerGoals],
  }
}
