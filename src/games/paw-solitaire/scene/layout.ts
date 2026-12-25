import type { Point } from '../../../platform/three/camera'
import { DECK, SUITS, type Card } from '../engine/cards'
import { COLUMNS, HOME, STOCK, targets, topOfHome, WASTE, type Move, type Table } from '../engine/table'

/** A card is one unit wide. Everything lies flat; x goes right, z comes towards the player. */
export const CARD = { width: 1, height: 1.4, thick: 0.022 }
/** Almost from straight above, so the cards are easy to read. */
export const TILT = (80 * Math.PI) / 180
const PITCH = 1.09
const ROW = 1.6
/** How much of a covered card shows: enough for its corner. */
const SHOWS = { down: 0.17, up: 0.43, waste: 0.36 }
/** Screens wider than this get the pack and the homes beside the columns. */
const WIDE = 1.65
const EDGE = 0.2

export interface Nook {
  x: number
  z: number
}
export interface Plan {
  /** The middle of the first card of every pile, by the pile's number. */
  piles: readonly Nook[]
  /** How long a column may get. */
  room: number
  wide: boolean
  middle: Nook
  width: number
  depth: number
}

const clamp = (low: number, value: number, high: number) => Math.min(high, Math.max(low, value))

export function arrange(aspect: number): Plan {
  const wide = aspect > WIDE
  const columns = Array.from({ length: COLUMNS }, (_, i): Nook => ({ x: (i - 3) * PITCH, z: wide ? 0 : ROW }))
  const side = 4 * PITCH + 0.12
  const homes = SUITS.map((_, i): Nook => (wide ? { x: side + (i % 2) * PITCH, z: Math.floor(i / 2) * ROW } : { x: i * PITCH, z: 0 }))
  const [stock, waste]: Nook[] = wide ? [{ x: -side, z: 0 }, { x: -side, z: ROW }] : [{ x: -3 * PITCH, z: 0 }, { x: -2 * PITCH, z: 0 }]
  const [left, right] = wide ? [-side, side + PITCH] : [-3 * PITCH, 3 * PITCH]
  const width = right - left + CARD.width + EDGE * 2
  const top = columns[0].z
  const room = clamp(wide ? 4.4 : 3.6, width / aspect - top - EDGE * 2, 6.4)
  const depth = top + room + EDGE * 2
  return { piles: [...columns, ...homes, waste, stock], room, wide, width, depth, middle: { x: (left + right) / 2, z: depth / 2 - EDGE - CARD.height / 2 } }
}

export const cornersOf = ({ middle, width, depth }: Plan): readonly Point[] =>
  [-1, 1].flatMap((sx) => [-1, 1].map((sz): Point => [middle.x + (sx * width) / 2, 0, middle.z + (sz * depth) / 2]))

export interface Place extends Nook {
  y: number
  up: boolean
  pile: number
  /** Nothing lies on it. */
  top: boolean
}

/** Where every card of a column lies, from its first card. Long columns move closer together. */
export function rowsOf({ cards, down }: Table['columns'][number], room: number): readonly number[] {
  const steps = cards.map((_, i) => (i === 0 ? 0 : i <= down ? SHOWS.down : SHOWS.up))
  const long = steps.reduce((a, b) => a + b, 0)
  const squeeze = Math.min(1, (room - CARD.height) / (long || 1))
  let z = 0
  return steps.map((step) => (z += step * squeeze))
}

/** Where every card is to be seen, by its number. */
export function placesOf(table: Table, plan: Plan, turn: number): readonly Place[] {
  const places: Place[] = new Array(DECK)
  const put = (card: Card, pile: number, i: number, last: number, up: boolean, dx = 0, dz = 0) => {
    const { x, z } = plan.piles[pile]
    places[card] = { x: x + dx, z: z + dz, y: CARD.thick * (0.5 + i), up, pile, top: i === last }
  }
  table.columns.forEach((column, pile) => {
    const rows = rowsOf(column, plan.room)
    column.cards.forEach((card, i) => put(card, pile, i, column.cards.length - 1, i >= column.down, 0, rows[i]))
  })
  table.home.forEach((n, suit) => {
    for (let i = 0; i < n; i++) put(suit * 13 + i, HOME + suit, i, n - 1, true)
  })
  const { waste, stock } = table
  waste.forEach((card, i) => {
    const fan = Math.max(0, i - Math.max(0, waste.length - turn)) * SHOWS.waste
    put(card, WASTE, i, waste.length - 1, true, plan.wide ? 0 : fan, plan.wide ? fan : 0)
  })
  stock.forEach((card, i) => put(card, STOCK, i, stock.length - 1, false))
  return places
}

export interface Spot {
  pile: number
  /** How many cards a finger here takes. 0 is an empty place, or the pack. */
  count: number
}

const inside = (at: Nook, { x, z }: Nook, below = 0) =>
  Math.abs(at.x - x) <= PITCH / 2 && at.z >= z - CARD.height / 2 - 0.08 && at.z <= z + CARD.height / 2 + 0.1 + below

/** What lies under a finger. */
export function spotAt(at: Nook, table: Table, plan: Plan, places: readonly Place[]): Spot | null {
  for (let pile = 0; pile < COLUMNS; pile++) {
    const { cards, down } = table.columns[pile]
    if (cards.length === 0) {
      if (inside(at, plan.piles[pile])) return { pile, count: 0 }
      continue
    }
    for (let i = cards.length - 1; i >= 0; i--) if (inside(at, places[cards[i]])) return i < down ? null : { pile, count: cards.length - i }
  }
  for (let suit = 0; suit < SUITS.length; suit++) if (inside(at, plan.piles[HOME + suit])) return { pile: HOME + suit, count: table.home[suit] > 0 ? 1 : 0 }
  if (inside(at, plan.piles[STOCK])) return { pile: STOCK, count: 0 }
  // The whole fan stands for its top card: the others cannot be taken.
  return table.waste.slice(-3).some((card) => inside(at, places[card])) ? { pile: WASTE, count: 1 } : null
}

/** Further away than this, a card goes back to where it was. */
const NEAR = 0.95

/** Where a held card would land: the nearest pile that takes it. */
export function landing(at: Nook, table: Table, plan: Plan, places: readonly Place[], from: number, count: number): Move | null {
  let best: { to: number; far: number } | null = null
  for (const to of targets(table, from, count)) {
    const { x, z } = plan.piles[to]
    const cards = table.columns[to]?.cards ?? []
    const low = cards.length > 0 ? places[cards[cards.length - 1]].z + SHOWS.up : z
    const far = Math.abs(at.x - x) + 0.6 * Math.max(0, z - at.z, at.z - low)
    if (far < NEAR && (!best || far < best.far)) best = { to, far }
  }
  return best && [from, best.to, count]
}

/** The place a move leads to, for a light around it. */
export function goalOf(table: Table, plan: Plan, places: readonly Place[], pile: number): Nook & { y?: number } {
  const top = isColumn(pile) ? table.columns[pile].cards.at(-1) : pile >= HOME && pile < WASTE ? topOfHome(table, pile - HOME) : undefined
  return top === undefined || top === null ? plan.piles[pile] : places[top]
}
const isColumn = (pile: number) => pile < COLUMNS
