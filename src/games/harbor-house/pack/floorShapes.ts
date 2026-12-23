/**
 * The shapes a floor can have, each described once. Positions count from the floor's corner. Walls are
 * drawn by themselves around whatever is floor.
 */

export const WIDTH = 19
export const HEIGHT = 15

/** The floors above the ground, as she reads them. */
export const FLOORS = [2, 3, 4, 5, 6, 7, 8, 9, 10]

/** The elevator and the sheet closet stand in the same place on every floor and in every shape. */
export const STOP = { x: 3, y: 5 }
export const CLOSET = { at: { x: 1, y: 5 }, size: { w: 1, h: 2 }, work: { x: 2, y: 6 } }

export interface Room {
  /** Top left corner of the room's three by three floor. */
  x: number
  y: number
  /** The wall the doorway is in. */
  door: 'up' | 'down'
}

type Rect = [x: number, y: number, w: number, h: number]
export interface Thing {
  prop: string
  at: { x: number; y: number }
  size?: { w: number; h: number }
  solid?: boolean
}

export interface Shape {
  id: string
  label: string
  /** In the order they are bought. */
  rooms: Room[]
  halls: Rect[]
  decor: Thing[]
}

const thing = (prop: string, x: number, y: number, w = 1, h = 1, solid = true): Thing => ({ prop, at: { x, y }, size: { w, h }, solid })
const rug = (x: number, y: number, w: number, h: number): Thing => thing('rug', x, y, w, h, false)
const down = (x: number, y = 1): Room => ({ x, y, door: 'down' })
const up = (x: number, y: number): Room => ({ x, y, door: 'up' })

export const SHAPES: Shape[] = [
  {
    id: 'long', label: 'Long hall',
    rooms: [down(4), down(8), down(12), up(4, 8), up(8, 8), up(12, 8)],
    halls: [[1, 5, 15, 2]],
    decor: [thing('plant', 15, 5), thing('hallLamp', 15, 6), rug(8, 5, 3, 2)],
  },
  {
    id: 'court', label: 'Garden court',
    rooms: [down(4), down(8), down(12), up(4, 11), up(8, 11), up(12, 11)],
    halls: [[1, 5, 17, 5]],
    decor: [thing('courtyard', 5, 6, 9, 3), thing('plant', 17, 5), thing('plant', 17, 9), thing('bench', 1, 9)],
  },
  {
    id: 'wings', label: 'Two wings',
    rooms: [down(1), down(5), up(3, 8), down(11, 4), down(15, 4), up(13, 11)],
    halls: [[1, 5, 7, 2], [8, 5, 2, 5], [10, 8, 8, 2]],
    decor: [thing('hallTable', 9, 5), thing('plant', 17, 9), thing('sofa', 8, 9, 2, 1), rug(12, 8, 3, 2)],
  },
  {
    id: 'nooks', label: 'Cozy nooks',
    rooms: [down(1), down(7), down(13), up(1, 8), up(7, 8), up(13, 8)],
    halls: [[1, 5, 17, 2], [5, 2, 1, 3], [11, 2, 1, 3], [5, 7, 1, 3], [11, 7, 1, 3]],
    decor: [
      thing('hallTable', 5, 2), thing('armchair', 11, 2), thing('armchair', 5, 9), thing('hallLamp', 11, 9),
      thing('plant', 17, 5), rug(8, 5, 3, 2),
    ],
  },
]

/** Where the doorway of a room is, in the wall between it and the hall. */
export const doorway = ({ x, y, door }: Room) => ({ x: x + 1, y: door === 'down' ? y + 3 : y - 1 })

/** The floor plan of a shape: rooms and doorways '.', halls ':', and a wall all round them. */
export function drawn({ rooms, halls }: Shape): string[] {
  const floor = new Map<string, string>()
  const fill = ([x, y, w, h]: Rect, char: string) => {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) floor.set(`${x + dx},${y + dy}`, char)
  }
  for (const hall of halls) fill(hall, ':')
  for (const room of rooms) {
    fill([room.x, room.y, 3, 3], '.')
    const d = doorway(room)
    fill([d.x, d.y, 1, 1], '.')
  }
  const beside = (x: number, y: number) => [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => floor.has(`${x + dx},${y + dy}`)))
  return Array.from({ length: HEIGHT }, (_, y) =>
    Array.from({ length: WIDTH }, (_, x) => floor.get(`${x},${y}`) ?? (beside(x, y) ? '#' : ' ')).join(''),
  )
}

type At = [number, number]
/** Inside a room: the bed along one side, the bathroom corner along the other, both seen from its door. */
const LAYOUTS: Record<Room['door'], { bed: [At, At, At]; bath: [At, At, At] }> = {
  down: { bed: [[0, 0], [1, 2], [1, 1]], bath: [[2, 0], [2, 2], [1, 0]] },
  up: { bed: [[0, 1], [1, 0], [1, 1]], bath: [[2, 1], [2, 0], [1, 2]] },
}

/** Where a room's bed and bathroom stand, with `origin` added. */
export function furniture(room: Room, origin: { x: number; y: number }) {
  const tile = ([dx, dy]: At) => ({ x: origin.x + room.x + dx, y: origin.y + room.y + dy })
  const place = ([at, work, slot]: [At, At, At]) => ({ at: tile(at), size: { w: 1, h: 2 }, work: tile(work), slots: [tile(slot)] })
  const { bed, bath } = LAYOUTS[room.door]
  return { bed: place(bed), bath: place(bath), area: { x: origin.x + room.x, y: origin.y + room.y, w: 3, h: 3 } }
}
