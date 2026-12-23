/**
 * The yard outside. The garden lies in front of the lobby, the front drive below the garden, and the
 * pool beside the restaurant. Outdoors there are no walls: only the gates between are wall tiles.
 */
import type { PackInput } from '../../../engines/business-sim/headless'

type Section = NonNullable<PackInput['map']['sections']>[number]
type Decor = NonNullable<Section['decor']>[number]

/** Row added to the main floor plan, and the hotel's front door in it. */
export const FRONT_ROW = '   ##'
export const frontDoor = { id: 'front', tiles: [{ x: 3, y: 12 }, { x: 4, y: 12 }] }
/** The restaurant's way out to the pool, measured from the restaurant's corner. */
export const terraceDoor = { id: 'terrace', tiles: [{ x: 10, y: 8 }, { x: 10, y: 9 }] }

const gate = (y: number) => [{ x: 3, y }, { x: 4, y }]

/** One picture of a whole yard, so that it costs one draw. Solid things in it have a `blocker` of their own. */
const yard = (prop: string, w: number, h: number, y = 0): Decor => ({ prop, at: { x: 0, y }, size: { w, h }, solid: false })
const blocker = (x: number, y: number, w = 1, h = 1): Decor => ({ prop: 'nothing', at: { x, y }, size: { w, h } })

const garden: Section = {
  id: 'garden', label: 'Garden', icon: '🌷', at: { x: 0, y: 12 },
  rows: ['   ##   ', '........', '........', '........', '........', '........', '   ##   '],
  doors: [{ id: 'house', tiles: gate(0) }, { id: 'drive', tiles: gate(6) }],
  // The bench and the tree stand in the far corners.
  decor: [yard('gardenYard', 8, 7), blocker(0, 1, 2), blocker(0, 5), blocker(7, 5)],
}

const entrance: Section = {
  id: 'entrance', label: 'Front drive', icon: '🚗', at: { x: 0, y: 18 },
  rows: ['   ##   ', '........', '........', '~~~~~~~~~~~'],
  doors: [{ id: 'garden', tiles: gate(0) }],
  decor: [
    yard('driveYard', 11, 4),
    { prop: 'entranceCanopy', at: { x: 3, y: 1 }, size: { w: 5, h: 3 }, solid: false },
    // The valet's stand and the luggage cart.
    { prop: 'valetStand', at: { x: 7, y: 1 } },
    { prop: 'luggageCart', at: { x: 1, y: 1 } },
  ],
}

const pool: Section = {
  id: 'pool', label: 'Swimming pool', icon: '🏊', at: { x: 18, y: 12 },
  rows: [' .......', ' .......', ' .......', '#.......', '#.......', ' .......', ' .......', ' .......'],
  doors: [{ id: 'restaurant', tiles: [{ x: 0, y: 3 }, { x: 0, y: 4 }] }],
  decor: [
    yard('poolYard', 8, 8),
    { prop: 'poolChair', at: { x: 2, y: 5 }, size: { w: 1, h: 2 } },
    { prop: 'poolChair', at: { x: 4, y: 5 }, size: { w: 1, h: 2 } },
    { prop: 'parasol', at: { x: 3, y: 5 } },
    { prop: 'parasol', at: { x: 6, y: 5 } },
  ],
}

export const outsideSections: Section[] = [garden, entrance, pool]
