/**
 * The bathroom corner that stands along the right wall of a room: a mirror and sink at the far end,
 * then a tub and a mat. Clean it has bubbles and twinkles; used it has puddles, a dropped towel and
 * footprints. The guest never lies in it, so the mess can be big and clear.
 */
import { Group, type Mesh } from 'three'
import { ball, box, cylinder, fuseParts, type PropBuilder } from '../../../engines/business-sim'
import { BRASS, IRON, LINEN, SHINE, TIMBER, TIMBER_DARK, WATER, WHITE, oval, sparkle, turned } from './palette'

/** The tub sits against the wall, which leaves a strip of floor on the room's side. */
const TUB_X = 0.12
const TUB_Z = 0.06

const vanity = (accent: string) => {
  const [x, z] = [0.1, -0.72]
  const streak = box(WHITE, [0.06, 0.36, 0.012], [x - 0.06, 0.74, -0.9])
  streak.rotation.z = -0.6
  return [
    box(TIMBER, [0.62, 0.46, 0.44], [x, 0, z]),
    box(TIMBER_DARK, [0.02, 0.34, 0.02], [x, 0.06, z + 0.23]),
    ...[-0.07, 0.07].map((d) => ball(BRASS, 0.035, [x + d, 0.28, z + 0.23])),
    box(LINEN, [0.7, 0.08, 0.52], [x, 0.46, z]),
    oval(WATER, 0.2, 0.15, 0.012, [x, 0.54, z + 0.04]),
    cylinder(BRASS, 0.035, 0.16, [x, 0.54, z - 0.18]),
    box(BRASS, [0.06, 0.05, 0.16], [x, 0.68, z - 0.13]),
    box(BRASS, [0.56, 0.6, 0.07], [x, 0.66, -0.95]),
    oval(BRASS, 0.28, 0.035, 0.12, [x, 1.22, -0.95], 0.6),
    box('#bfe4f0', [0.46, 0.5, 0.02], [x, 0.71, -0.91]),
    streak,
    cylinder('#f2788f', 0.05, 0.14, [x + 0.25, 0.54, z]),
    box(accent, [0.04, 0.2, 0.04], [x - 0.27, 0.54, z]),
  ]
}

const tub = () => [
  ...[-0.22, 0.22].flatMap((dx) => [-0.34, 0.34].map((dz) => ball(BRASS, 0.08, [TUB_X + dx, 0.06, TUB_Z + dz]))),
  oval(WHITE, 0.32, 0.52, 0.34, [TUB_X, 0.07, TUB_Z], 1.1),
  oval(LINEN, 0.38, 0.6, 0.07, [TUB_X, 0.41, TUB_Z]),
  cylinder(BRASS, 0.035, 0.24, [TUB_X, 0.46, TUB_Z - 0.54]),
  box(BRASS, [0.06, 0.05, 0.16], [TUB_X, 0.68, TUB_Z - 0.49]),
]

const mat = (color: string) => [
  oval(color, 0.34, 0.17, 0.02, [0.08, 0, 0.82]),
  oval('#ffd3dc', 0.24, 0.11, 0.026, [0.08, 0, 0.82]),
]

const water = (color: string) => [oval(color, 0.31, 0.52, 0.012, [TUB_X, 0.475, TUB_Z])]

const foam = [
  [-0.14, -0.3, 0.12], [0.04, -0.34, 0.1], [0.16, -0.22, 0.09], [-0.04, -0.2, 0.13],
  [-0.18, -0.08, 0.08], [0.18, 0.02, 0.06], [-0.2, 0.34, 0.07], [0.14, 0.38, 0.09],
] as const

const clean = () => [
  ...water(WATER),
  ...foam.map(([x, z, r]) => ball(WHITE, r, [TUB_X + x, 0.5, TUB_Z + z])),
  // A rubber duck.
  ball('#ffd23f', 0.13, [TUB_X + 0.04, 0.54, TUB_Z + 0.2], 0.75),
  ball('#ffd23f', 0.085, [TUB_X - 0.04, 0.68, TUB_Z + 0.22]),
  box('#f2862b', [0.08, 0.035, 0.07], [TUB_X - 0.12, 0.65, TUB_Z + 0.24]),
  ball(IRON, 0.018, [TUB_X - 0.07, 0.71, TUB_Z + 0.29]),
  // A soap bubble or two in the air.
  ball(SHINE, 0.055, [-0.3, 0.8, -0.2]),
  ball(SHINE, 0.035, [-0.2, 1.02, 0.05]),
]

const towelFolded = (color: string) => [
  box(color, [0.3, 0.07, 0.2], [0.08, 0.03, 0.82]),
  box(LINEN, [0.31, 0.025, 0.04], [0.08, 0.1, 0.82]),
]

const twinkles = () => [
  ...sparkle(-0.3, 1.05, -0.6, 0.2),
  ...sparkle(0.34, 0.92, 0.42, 0.16),
  ...sparkle(-0.3, 0.52, 0.55, 0.14),
]

const puddle = (x: number, z: number, rx: number, rz: number) => [
  oval('#5fb6da', rx, rz, 0.018, [x, 0, z]),
  oval(SHINE, rx * 0.3, rz * 0.3, 0.022, [x - rx * 0.35, 0, z - rz * 0.35]),
]

const footprint = (x: number, z: number, angle: number) => [
  turned(oval('#5d8193', 0.07, 0.11, 0.016, [x, 0, z]), angle),
  ...[-0.05, 0, 0.05].map((d) => cylinder('#5d8193', 0.028, 0.016, [x + d * 1.3, 0, z - 0.16 + Math.abs(d) * 0.4])),
]

const towelDropped = (color: string) => [
  turned(box(color, [0.44, 0.06, 0.3], [-0.12, 0.02, 0.8]), 0.55),
  ball(color, 0.16, [-0.2, 0.08, 0.76], 0.65),
  ball(color, 0.13, [-0.04, 0.09, 0.86], 0.6),
  turned(box(LINEN, [0.38, 0.03, 0.06], [-0.12, 0.13, 0.82]), -0.4),
]

const used = () => [
  ...water('#a9b89a'),
  ...foam.slice(4).map(([x, z, r]) => ball('#dcd8c4', r * 0.7, [TUB_X + x, 0.48, TUB_Z + z], 0.5)),
  // A towel thrown over the edge of the tub.
  box(LINEN, [0.3, 0.05, 0.28], [TUB_X - 0.24, 0.47, TUB_Z + 0.16]),
  box(LINEN, [0.05, 0.32, 0.28], [TUB_X - 0.39, 0.19, TUB_Z + 0.16]),
]

const floorMess = () => [
  ...puddle(-0.34, -0.3, 0.22, 0.3),
  ...puddle(0.3, 0.76, 0.19, 0.16),
  ...footprint(-0.42, 0.12, 0.2),
  ...footprint(-0.28, 0.45, -0.15),
]

/** What differs between one bathroom and another: the washing place, ready and left behind. */
export interface Washing {
  still(accent: string): Mesh[]
  clean(accent: string): Mesh[]
  used(accent: string): Mesh[]
}

export const tubBath: Washing = { still: tub, clean, used }

/** The corner with this kind of washing place. `towel` colours the towels and `rug` the mat. */
export const bathCornerOf =
  (washing: Washing, towel: string, rug: string): PropBuilder =>
  () => {
    const { object, show } = fuseParts([...vanity(towel), ...washing.still(towel), ...mat(rug)], {
      clean: [...washing.clean(towel), ...towelFolded(towel)],
      twinkles: twinkles(),
      used: [...washing.used(towel), ...floorMess(), ...towelDropped(towel)],
    })
    const look = (slots: readonly string[]) => {
      const messy = slots.includes('blocked')
      show({ clean: !messy, twinkles: !messy && !slots.includes('inUse'), used: messy })
    }
    look(['free'])
    return { object, update: ({ slots }) => look(slots) }
  }

/** The same corner along the left wall. Turned over inside a group, because the scene sets the scale of what it is given. */
export const mirrored =
  (build: PropBuilder): PropBuilder =>
  (size, paint) => {
    const model = build(size, paint)
    model.object.scale.x = -1
    const object = new Group()
    object.add(model.object)
    return { ...model, object }
  }
