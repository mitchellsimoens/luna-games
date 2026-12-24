/**
 * Floor 2 to Floor 10, built from the shapes: a section each, with its rooms, bathrooms, sheet closet,
 * decorating spots and elevator stop. They lie far to the right, leaving room around the ground floor.
 */
import type { PackInput } from '../../../engines/business-sim/headless'
import { CLOSET, drawn, FLOORS, furniture, HEIGHT, SHAPES, STOP, WIDTH, type Shape } from './floorShapes'

type Section = NonNullable<PackInput['map']['sections']>[number]
type Facility = PackInput['facilities'][number]
type Spot = NonNullable<PackInput['decorating']>['spots'][number]

/** Where the first floor's plan goes, and how many lie side by side. A gap of two keeps them apart. */
const ORIGIN = { x: 48, y: 0 }
const ACROSS = 3

/** In the ground floor's hall, against the wall between the first two bedroom doors. */
const GROUND_STOP = { x: 4, y: 5 }

export const ROOMS = SHAPES[0].rooms.map((_, i) => i + 1)

export const cornerOf = (floor: number) => {
  const i = floor - FLOORS[0]
  return { x: ORIGIN.x + (i % ACROSS) * (WIDTH + 2), y: ORIGIN.y + Math.floor(i / ACROSS) * (HEIGHT + 2) }
}

const at = (origin: { x: number; y: number }, t: { x: number; y: number }) => ({ x: origin.x + t.x, y: origin.y + t.y })

/** The rooms, bathrooms and closet of a floor as one shape places them, by id. */
function placed(floor: number, shape: Shape, origin: { x: number; y: number }) {
  const rooms = shape.rooms.map((room, i) => ({ k: i + 1, ...furniture(room, origin) }))
  const closet = { at: at(origin, CLOSET.at), size: CLOSET.size, work: at(origin, CLOSET.work), slots: [] }
  return Object.fromEntries([
    [`f${floor}closet`, closet],
    ...rooms.flatMap((r) => [[`f${floor}r${r.k}`, r.bed], [`f${floor}b${r.k}`, r.bath]]),
  ])
}

function facilitiesOf(floor: number): Facility[] {
  const where = placed(floor, SHAPES[0], cornerOf(floor))
  const closet: Facility = {
    id: `f${floor}closet`, label: 'Sheet closet', icon: '🧺', prop: 'closet', ...where[`f${floor}closet`],
    unlocked: false, stock: [{ item: 'linen', capacity: 1, infinite: true }], prefill: 'linen',
  }
  return [
    closet,
    ...ROOMS.flatMap((k): Facility[] => [
      {
        id: `f${floor}r${k}`, label: `Room ${floor * 100 + k}`, icon: '🛏️', prop: 'bed', tags: ['room', 'upstairs'],
        // One big stack by the elevator, not a walk to every room.
        payAt: `f${floor}closet`,
        ...where[`f${floor}r${k}`], partner: `f${floor}b${k}`, pose: 'lie', unlocked: false,
      },
      {
        id: `f${floor}b${k}`, label: `Bathroom ${floor * 100 + k}`, icon: '🛁', prop: 'bathCorner',
        ...where[`f${floor}b${k}`], unlocked: false, partnerTask: 'cleanBath',
      },
    ]),
  ]
}

const areasOf = (floor: number, shape: Shape, origin: { x: number; y: number }) =>
  Object.fromEntries(shape.rooms.map((room, i) => [`f${floor}r${i + 1}`, furniture(room, origin).area]))

function sectionOf(floor: number): Section {
  const corner = cornerOf(floor)
  const [first, ...others] = SHAPES
  return {
    id: `floor${floor}`, label: `Floor ${floor}`, icon: '🏢', level: floor - 1, at: corner,
    rows: drawn(first), decor: first.decor,
    plans: [
      { id: first.id, label: first.label },
      // A plan counts its positions from the floor's corner, so it is placed as if the corner were 0,0.
      ...others.map((shape) => ({
        id: shape.id, label: shape.label, rows: drawn(shape), decor: shape.decor,
        facilities: placed(floor, shape, { x: 0, y: 0 }), areas: areasOf(floor, shape, { x: 0, y: 0 }),
      })),
    ],
  }
}

function spotsOf(floor: number): Spot[] {
  const areas = areasOf(floor, SHAPES[0], cornerOf(floor))
  return ROOMS.map((k) => ({
    id: `f${floor}r${k}`, label: `Room ${floor * 100 + k}`, icon: '🛏️', area: areas[`f${floor}r${k}`],
    facilities: [`f${floor}r${k}`, `f${floor}b${k}`], parts: ['bed', 'bath', 'floor', 'walls'],
  }))
}

/** The same pack with the floors above it. Nothing on the ground moves. */
export function withFloors(ground: PackInput): PackInput {
  const levels = [1, ...FLOORS].map((n) => ({ level: n - 1, label: `Floor ${n}` }))
  const stops = [
    { level: 0, tile: GROUND_STOP, section: 'main' },
    ...FLOORS.map((n) => ({ level: n - 1, tile: at(cornerOf(n), STOP), section: `floor${n}` })),
  ]
  return {
    ...ground,
    map: {
      ...ground.map,
      sections: [...(ground.map.sections ?? []), ...FLOORS.map(sectionOf)],
      levels,
      lifts: [{ id: 'elevator', label: 'Elevator', stops }],
    },
    facilities: [...ground.facilities, ...FLOORS.flatMap(facilitiesOf)],
    decorating: ground.decorating && { ...ground.decorating, spots: [...ground.decorating.spots, ...FLOORS.flatMap(spotsOf)] },
  }
}
