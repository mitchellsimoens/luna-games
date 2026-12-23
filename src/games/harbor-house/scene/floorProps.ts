/** What stands about on the floors upstairs. */
import { ball, box, cylinder, type PropBuilder } from '../../../engines/business-sim'
import { BRASS, CHERRY, LINEN, TEAL, TIMBER, TIMBER_DARK, WHITE, solid } from './palette'

const GRASS = '#7fbf6a'
const LEAF = '#3f8f5b'
const WATER = '#7fd0ee'
const PETALS = ['#f2788f', '#ffd23f', '#ffffff', '#b57bd6']

/** A little garden in the middle of the floor: a hedge, flowers, two bushes and a fountain. */
const courtyard: PropBuilder = ({ w, h }) => {
  const flowers = Array.from({ length: w - 1 }, (_, i) => i - (w - 2) / 2).flatMap((x, i) =>
    [-1, 1].map((side) => ball(PETALS[(i + (side > 0 ? 2 : 0)) % PETALS.length], 0.11, [x, 0.2, side * (h / 2 - 0.55)])),
  )
  return {
    object: solid(
      box(TIMBER, [w - 0.1, 0.12, h - 0.1]),
      box(GRASS, [w - 0.35, 0.16, h - 0.35]),
      ...flowers,
      ...[-1, 1].flatMap((side) => [
        cylinder(TIMBER_DARK, 0.1, 0.3, [side * (w / 2 - 1), 0.14, 0]),
        ball(LEAF, 0.45, [side * (w / 2 - 1), 0.7, 0], 1.1),
      ]),
      cylinder(WHITE, 0.8, 0.28, [0, 0.14, 0]),
      cylinder(WATER, 0.68, 0.04, [0, 0.42, 0]),
      cylinder(WHITE, 0.12, 0.5, [0, 0.42, 0]),
      cylinder(WHITE, 0.3, 0.1, [0, 0.9, 0], 0.2),
      ball(WATER, 0.16, [0, 1.08, 0], 1.2),
    ),
  }
}

const armchair: PropBuilder = () => ({
  object: solid(
    box(TEAL, [0.76, 0.32, 0.66]),
    box(LINEN, [0.46, 0.08, 0.46], [0, 0.32, 0.06]),
    box(TEAL, [0.76, 0.5, 0.18], [0, 0.32, -0.26]),
    ...[-0.31, 0.31].map((x) => box(TEAL, [0.14, 0.2, 0.62], [x, 0.32, 0.02])),
    ball(BRASS, 0.08, [0, 0.55, -0.15], 0.8),
  ),
})

const sofa: PropBuilder = ({ w }) => ({
  object: solid(
    box(CHERRY, [w - 0.16, 0.3, 0.68]),
    box(CHERRY, [w - 0.16, 0.5, 0.18], [0, 0.3, -0.27]),
    ...[-1, 1].map((side) => box(CHERRY, [0.16, 0.24, 0.66], [side * (w / 2 - 0.16), 0.3, 0.01])),
    ...[-1, 1].map((side) => box(LINEN, [w / 2 - 0.24, 0.09, 0.46], [side * (w / 4 - 0.07), 0.3, 0.07])),
    ball('#ffd23f', 0.16, [-w / 4, 0.52, -0.1], 0.8),
  ),
})

export const floorProps: Record<string, PropBuilder> = { courtyard, armchair, sofa }
