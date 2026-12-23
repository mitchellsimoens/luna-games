/**
 * What she can make her own. A save keeps the number of each option and layout, so only ever add at
 * the end. The first of each is the hotel as it has always been.
 */
import type { PackInput } from '../../../engines/business-sim/headless'
import { BATH_LOOKS, BED_LOOKS, FLOOR_LOOKS, RUG_LOOKS, TABLE_LOOKS, WALL_LOOKS, type Look } from '../scene/looks'

type Decorating = NonNullable<PackInput['decorating']>
type Spot = Decorating['spots'][number]
type Moves = NonNullable<NonNullable<Spot['layouts']>[number]['facilities']>

/** A price in coins, or a goal that gives it away. Anything not named is free and earns nothing. */
type Fancy = Record<string, { cost?: number; goal?: string }>

const part = (
  id: string, label: string, paints: 'floor' | 'walls' | 'prop', looks: readonly Look[], bonus: number,
  fancy: Fancy, props?: string[],
): Decorating['parts'][number] => ({
  id, label, paints, props,
  options: looks.map((l) => ({ id: l.id, label: l.label, colors: [...l.colors], ...fancy[l.id], bonus: fancy[l.id] ? bonus : 0 })),
})

/** The bonuses of a room's parts, and of a table's, each add up to 15 percent. */
const parts: Decorating['parts'] = [
  part('bed', 'Bed', 'prop', BED_LOOKS, 6, { canopy: { goal: 'happy20' }, car: { cost: 200 }, ship: { goal: 'decorate5' } }, ['bed']),
  part('bath', 'Bath', 'prop', BATH_LOOKS, 3, { barrel: { goal: 'baths10' } }, ['bathCorner', 'bathCornerLeft']),
  part('tables', 'Tables', 'prop', TABLE_LOOKS, 9, { round: { goal: 'meals10' } }, ['diningTable', 'diningTableLeft']),
  part('floor', 'Floor', 'floor', FLOOR_LOOKS, 3, { cherry: { cost: 60 }, candy: { cost: 90 }, lilac: { goal: 'decorate1' }, checks: { cost: 150 } }),
  part('walls', 'Walls', 'walls', WALL_LOOKS, 3, { sunny: { cost: 60 }, peach: { cost: 90 }, grape: { goal: 'happy5' }, night: { goal: 'happy50' } }),
  part('rug', 'Rug', 'prop', RUG_LOOKS, 0, { rainbow: { cost: 120 }, star: { goal: 'hire' } }, ['rug']),
]

/** Where things stand inside a room, counted from its top left corner. */
type At = [number, number]
interface Plan {
  bed: { at: At; flat?: boolean; work: At; slot: At }
  bath: { at: At; left?: boolean; work: At; slot: At }
}

const moves = (n: number, x: number, y: number, { bed, bath }: Plan): Moves => {
  const tile = ([dx, dy]: At) => ({ x: x + dx, y: y + dy })
  return {
    [`room${n}`]: {
      at: tile(bed.at), size: bed.flat ? { w: 2, h: 1 } : { w: 1, h: 2 }, work: tile(bed.work), slots: [tile(bed.slot)],
    },
    [`bath${n}`]: {
      at: tile(bath.at), size: { w: 1, h: 2 }, work: tile(bath.work), slots: [tile(bath.slot)],
      prop: bath.left ? 'bathCornerLeft' : 'bathCorner',
    },
  }
}

/** Rooms with the door below: the bed starts on the left. */
const LOW_DOOR: Record<string, Plan> = {
  swap: { bed: { at: [2, 0], work: [1, 2], slot: [1, 1] }, bath: { at: [0, 0], left: true, work: [0, 2], slot: [1, 0] } },
  along: { bed: { at: [0, 0], flat: true, work: [1, 1], slot: [0, 1] }, bath: { at: [2, 0], work: [2, 2], slot: [1, 2] } },
}

/** Rooms 5 and 8, with the door at the top left: the bed starts on the right. */
const HIGH_DOOR: Record<string, Plan> = {
  swap: { bed: { at: [0, 1], work: [1, 1], slot: [1, 2] }, bath: { at: [2, 0], work: [2, 2], slot: [1, 0] } },
  along: { bed: { at: [1, 0], flat: true, work: [1, 1], slot: [0, 1] }, bath: { at: [2, 1], work: [1, 2], slot: [0, 2] } },
}

const room = (n: number, x: number, y: number, plans: Record<string, Plan>): Spot => ({
  id: `room${n}`, label: `Room ${n}`, icon: '🛏️', area: { x, y, w: 3, h: 3 },
  facilities: [`room${n}`, `bath${n}`], parts: ['bed', 'bath', 'floor', 'walls'],
  layouts: [
    { id: 'usual', label: 'Usual' },
    { id: 'swap', label: 'Other side', facilities: moves(n, x, y, plans.swap) },
    { id: 'along', label: 'Sideways', facilities: moves(n, x, y, plans.along) },
  ],
})

export const decorating: Decorating = {
  spots: [
    room(1, 1, 1, LOW_DOOR), room(2, 5, 1, LOW_DOOR), room(3, 9, 1, LOW_DOOR), room(4, 13, 1, LOW_DOOR),
    room(5, 13, 8, HIGH_DOOR), room(6, 17, 1, LOW_DOOR), room(7, 21, 1, LOW_DOOR), room(8, 21, 8, HIGH_DOOR),
    { id: 'lobby', label: 'Front hall', icon: '🛎️', area: { x: 1, y: 7, w: 7, h: 4 }, facilities: ['closet'], parts: ['floor', 'walls', 'rug'] },
    {
      id: 'restaurant', label: 'Restaurant', icon: '🍽️', area: { x: 9, y: 11, w: 9, h: 8 },
      facilities: ['diner1', 'diner2', 'diner3', 'diner4', 'stove', 'pass'], parts: ['tables', 'floor', 'walls'],
    },
  ],
  parts,
}
