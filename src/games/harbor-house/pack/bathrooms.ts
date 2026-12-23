import type { PackInput } from '../../../engines/business-sim/headless'

type Facility = PackInput['facilities'][number]

/**
 * The bathroom corner of a room, along the wall across from the bed. It is used along with the room, so
 * no guest ever walks to its slot; the slot only has to be somewhere open.
 */
const bath = (n: number, x: number, y: number): Facility => ({
  id: `bath${n}`, label: `Bathroom ${n}`, icon: '🛁', prop: 'bathCorner', at: { x, y }, size: { w: 1, h: 2 },
  work: { x, y: y + 2 }, slots: [{ x: x - 1, y }], unlocked: false, partnerTask: 'cleanBath',
})

/** Rooms 5 and 8 have the bed on the right and the door at the top left, so theirs sits lower on the left. */
const leftBath = (n: number, x: number, y: number): Facility => ({
  ...bath(n, x, y), prop: 'bathCornerLeft', work: { x: x + 1, y: y + 1 }, slots: [{ x, y: y - 1 }],
})

export const bathPlaces: Facility[] = [
  bath(1, 3, 1), bath(2, 7, 1), bath(3, 11, 1), bath(4, 15, 1),
  leftBath(5, 13, 9), bath(6, 19, 1), bath(7, 23, 1), leftBath(8, 21, 9),
]

export const bathTasks: PackInput['tasks'] = [
  { id: 'cleanBath', label: 'Clean the bathroom', icon: '🛁', skill: 'clean', ticks: 40, priority: 4 },
]

/** Sold a part of the hotel at a time, so the shop shows three rows rather than eight. */
const baths = (
  id: string, label: string, icon: string, rooms: number[], cost: number, needs: string[],
): NonNullable<PackInput['upgrades']>[number] => ({
  id, label, icon,
  description: `A bathroom in Rooms ${rooms.slice(0, -1).join(', ')} and ${rooms.at(-1)}. Guests pay more, and you clean it too.`,
  costs: [cost], requires: { upgrades: needs, counters: { 'visits.happy': 8 } },
  effects: rooms.map((n) => ({ kind: 'unlockFacility' as const, facility: `bath${n}` })),
})

/** The other two need the first, which is what a guest's higher price waits for. */
export const bathUpgrades: NonNullable<PackInput['upgrades']> = [
  baths('bathMain', 'Bathrooms', '🛁', [1, 2, 3], 240, ['room3']),
  baths('bathWing', 'Garden bathrooms', '🚿', [4, 5], 320, ['bathMain', 'wing', 'room5']),
  baths('bathEast', 'East bathrooms', '🫧', [6, 7, 8], 420, ['bathMain', 'room7', 'room8']),
]

/** What a bathroom adds to the price of a stay. */
export const bathExtra = (amount: number) => ({ upgrade: 'bathMain', amount })
