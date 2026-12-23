/** Two more ways to wash, standing where the tub does. */
import type { Mesh } from 'three'
import { ball, box, cylinder } from '../../../engines/business-sim'
import type { Washing } from './bathroom'
import { BRASS, IRON, LINEN, SHINE, TIMBER, TIMBER_DARK, WATER, WHITE, oval, turned } from './palette'

const X = 0.14
const Z = 0.06

/** A tray with a drain, a tall pipe with a rain head, and a curtain along the wall side. */
export const showerBath: Washing = {
  still: () => [
    box(WHITE, [0.7, 0.12, 1.04], [X, 0, Z]),
    box('#b9dbe6', [0.58, 0.02, 0.92], [X, 0.12, Z]),
    cylinder(IRON, 0.07, 0.012, [X, 0.14, Z]),
    // One pipe in the far corner, reaching out to a wide rain head over the middle.
    cylinder(BRASS, 0.04, 0.96, [X + 0.27, 0.12, Z - 0.3]),
    box(BRASS, [0.3, 0.05, 0.05], [X + 0.14, 1.04, Z - 0.3]),
    oval(BRASS, 0.22, 0.22, 0.09, [X - 0.02, 0.98, Z - 0.3], 0.45),
    box(BRASS, [0.03, 0.03, 0.9], [X + 0.3, 1.12, Z]),
    ball(BRASS, 0.06, [X + 0.27, 0.7, Z - 0.24]),
  ],
  clean: (accent) => [
    // A striped curtain drawn back, its folds turned so they show from the front.
    ...[0, 1, 2, 3].map((i) => turned(box(i % 2 ? WHITE : accent, [0.06, 0.92, 0.17], [X + 0.27, 0.2, Z + 0.44 - i * 0.12]), 0.8)),
    ...[[-0.14, 0.86], [0.08, 0.76], [-0.04, 0.62], [-0.16, 0.44], [0.08, 0.4], [-0.02, 0.26]].map(([x, y]) =>
      ball(WATER, 0.042, [X - 0.02 + x, y, Z - 0.22], 1.6),
    ),
    ...[[-0.08, 0.2, 0.13], [0.06, 0.34, 0.1], [-0.14, 0.38, 0.08]].map(([x, z, r]) => ball(WHITE, r, [X + x, 0.16, Z + z], 0.7)),
    ball(SHINE, 0.05, [-0.28, 0.82, -0.16]),
    cylinder('#f2788f', 0.06, 0.18, [X + 0.18, 0.14, Z - 0.2]),
    cylinder('#ffd23f', 0.06, 0.14, [X + 0.18, 0.14, Z - 0.02]),
  ],
  used: (accent) => [
    // The curtain pulled half across and left in a bunch.
    ...[0, 1].map((i) => turned(box(i ? WHITE : accent, [0.09, 0.9, 0.2], [X + 0.22 - i * 0.14, 0.14, Z + 0.3 + i * 0.12]), i * 0.9)),
    oval('#8fb4bf', 0.25, 0.4, 0.012, [X - 0.02, 0.14, Z + 0.02]),
    ...[[-0.1, -0.06], [0.08, 0.24], [0.02, -0.26]].map(([x, z]) => ball('#dcd8c4', 0.08, [X + x, 0.15, Z + z], 0.45)),
    turned(box('#ffd23f', [0.16, 0.06, 0.09], [X - 0.2, 0.15, Z + 0.3]), 0.7),
  ],
}

const HOOPS = [0.1, 0.38]

/** A round wooden tub with iron hoops and a little step. */
export const barrelBath: Washing = {
  still: () => [
    oval(TIMBER, 0.38, 0.52, 0.5, [X - 0.04, 0, Z], 1.05),
    ...HOOPS.map((y) => oval(IRON, 0.405, 0.555, 0.05, [X - 0.04, y, Z])),
    oval(TIMBER_DARK, 0.42, 0.57, 0.04, [X - 0.04, 0.47, Z]),
    box(TIMBER_DARK, [0.16, 0.14, 0.34], [X - 0.48, 0, Z - 0.1]),
    cylinder(BRASS, 0.035, 0.3, [X + 0.02, 0.5, Z - 0.56]),
    box(BRASS, [0.06, 0.05, 0.16], [X + 0.02, 0.78, Z - 0.5]),
  ],
  clean: (accent) => water(WATER).concat(
    ...[[-0.14, -0.26, 0.13], [0.06, -0.3, 0.11], [0.16, -0.14, 0.09], [-0.06, -0.12, 0.1], [0.18, 0.3, 0.08]].map(([x, z, r]) =>
      ball(WHITE, r, [X - 0.04 + x, 0.54, Z + z]),
    ),
    // A toy boat.
    box(accent, [0.22, 0.08, 0.12], [X - 0.08, 0.52, Z + 0.18]),
    box(TIMBER_DARK, [0.025, 0.24, 0.025], [X - 0.08, 0.6, Z + 0.18]),
    box(LINEN, [0.14, 0.13, 0.02], [X - 0.01, 0.68, Z + 0.18]),
  ),
  used: (accent) => water('#a9b89a').concat(
    turned(box(accent, [0.22, 0.08, 0.12], [-0.34, 0, Z + 0.3]), 0.8),
    box(LINEN, [0.3, 0.05, 0.26], [X - 0.3, 0.52, Z + 0.2]),
    box(LINEN, [0.05, 0.3, 0.26], [X - 0.45, 0.24, Z + 0.2]),
    ...[[0.1, -0.2], [-0.12, -0.04]].map(([x, z]) => ball('#dcd8c4', 0.07, [X + x, 0.52, Z + z], 0.45)),
  ),
}

function water(color: string): Mesh[] {
  return [oval(color, 0.35, 0.49, 0.012, [X - 0.04, 0.505, Z])]
}
