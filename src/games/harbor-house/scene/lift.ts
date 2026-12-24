/** The lift and what stands in the corridors upstairs. */
import { ball, box, cylinder, type PropBuilder } from '../../../engines/business-sim'
import { BRASS, CHERRY, IRON, LINEN, TIMBER, TIMBER_DARK, WHITE, solid } from './palette'

const BRASS_DARK = '#a97b28'
const BRASS_LIGHT = '#f0c566'

/** A disc standing up, facing the camera. `y` is its middle. */
const facing = (color: string, radius: number, depth: number, x: number, y: number, z: number) => {
  const mesh = cylinder(color, radius, depth, [x, y, z])
  mesh.rotation.x = Math.PI / 2
  return mesh
}

const needle = () => {
  const mesh = box(CHERRY, [0.025, 0.11, 0.015], [0, 1.31, -0.335])
  mesh.rotation.z = -0.7
  return mesh
}

/** Shut brass doors at the back of the tile, a floor dial above them and a call button beside. */
const lift: PropBuilder = () => ({
  object: solid(
    box(CHERRY, [0.86, 0.02, 0.6], [0, 0, 0.14]),
    box(BRASS, [0.74, 0.024, 0.48], [0, 0, 0.14]),
    box(CHERRY, [0.66, 0.028, 0.4], [0, 0, 0.14]),
    box(TIMBER_DARK, [1.02, 1.16, 0.08], [0, 0, -0.48]),
    ...[-0.19, 0.19].flatMap((x) => [
      box(BRASS, [0.36, 1.02, 0.05], [x, 0, -0.43]),
      box(BRASS_LIGHT, [0.05, 0.86, 0.02], [x - 0.08, 0.08, -0.4]),
      box(BRASS_DARK, [0.24, 0.03, 0.02], [x, 0.5, -0.4]),
    ]),
    box(IRON, [0.02, 1.02, 0.02], [0, 0, -0.4]),
    ...[-0.42, 0.42].map((x) => box(BRASS_DARK, [0.08, 1.08, 0.14], [x, 0, -0.42])),
    box(BRASS_DARK, [1.0, 0.1, 0.16], [0, 1.08, -0.42]),
    facing(BRASS, 0.23, 0.07, 0, 1.3, -0.44),
    facing(LINEN, 0.18, 0.02, 0, 1.3, -0.37),
    ...[-0.12, -0.06, 0, 0.06, 0.12].map((x) => ball(IRON, 0.018, [x, 1.41 - x * x * 3.4, -0.345])),
    needle(),
    ball(IRON, 0.028, [0, 1.3, -0.33]),
    box(LINEN, [0.09, 0.22, 0.03], [0.46, 0.5, -0.36]),
    ball('#ffd23f', 0.035, [0.46, 0.66, -0.335]),
    ball(CHERRY, 0.035, [0.46, 0.56, -0.335]),
  ),
})

/** A little half-moon table with flowers in a jug and a bowl of sweets. */
const hallTable: PropBuilder = () => ({
  object: solid(
    ...[-0.32, 0.32].flatMap((x) => [-0.14, 0.14].map((z) => box(TIMBER_DARK, [0.07, 0.48, 0.07], [x, 0, z]))),
    box(TIMBER, [0.74, 0.06, 0.34], [0, 0.18, 0]),
    box(TIMBER, [0.82, 0.08, 0.42], [0, 0.48, 0]),
    box(LINEN, [0.3, 0.012, 0.43], [0, 0.56, 0]),
    cylinder('#5fa8d3', 0.1, 0.22, [-0.16, 0.56, 0], 0.06),
    ...[[-0.24, 0.9, '#f2788f'], [-0.14, 0.98, '#ffd23f'], [-0.07, 0.87, '#ffffff']].map(([x, y, c]) =>
      ball(c as string, 0.085, [x as number, y as number, 0]),
    ),
    ball('#4f9d5d', 0.09, [-0.16, 0.84, -0.04]),
    cylinder(BRASS, 0.07, 0.07, [0.2, 0.56, 0.02], 0.13),
    ...[[0.16, '#e0453c'], [0.25, '#6fb98f'], [0.2, '#b57bd6']].map(([x, c], i) => ball(c as string, 0.05, [x as number, 0.66, (i - 1) * 0.04])),
  ),
})

/** A standing lamp with a warm shade. */
const hallLamp: PropBuilder = () => ({
  object: solid(
    cylinder(BRASS_DARK, 0.22, 0.05),
    cylinder(BRASS, 0.035, 1.05, [0, 0.05, 0]),
    ball(BRASS, 0.07, [0, 0.55, 0]),
    ball('#fff3a0', 0.14, [0, 1.06, 0]),
    cylinder('#ffd98a', 0.34, 0.34, [0, 1.08, 0], 0.19),
    cylinder(CHERRY, 0.35, 0.05, [0, 1.08, 0], 0.33),
    cylinder(WHITE, 0.2, 0.03, [0, 1.42, 0]),
    ball(BRASS, 0.05, [0, 1.49, 0]),
  ),
})

export const liftProps: Record<string, PropBuilder> = { lift, hallTable, hallLamp }
