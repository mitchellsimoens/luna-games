import { Group, type Mesh } from 'three'
import { ball, box, cylinder, fuse, type PropBuilder, type SceneKit } from '../../../engines/business-sim'

const TIMBER = '#a8704a'
const TIMBER_DARK = '#7d4f34'
const TEAL = '#1f8a83'
const NAVY = '#27406b'
const BRASS = '#d9a441'
const LINEN = '#fdf8ee'
const WICKER = '#dcb06a'
const WICKER_DARK = '#b07f3f'

/** Parts that never change, drawn as one. */
const solid = (...parts: Mesh[]) => fuse(parts)
const group = (...parts: Parameters<Group['add']>) => new Group().add(...parts)

/** A made bed when ready; blankets thrown about when it needs cleaning. */
const bed: PropBuilder = ({ h }) => {
  const made = solid(
    box(TEAL, [0.82, 0.12, h * 0.55], [0, 0.42, h * 0.16]),
    box(BRASS, [0.84, 0.13, 0.12], [0, 0.42, -h * 0.1]),
    box(LINEN, [0.56, 0.14, 0.3], [0, 0.44, -h * 0.3]),
  )
  const blanket = box(TEAL, [0.7, 0.16, 0.6], [0.16, 0.42, 0.42])
  blanket.rotation.y = 0.5
  const pillow = box(LINEN, [0.5, 0.13, 0.28], [-0.2, 0.44, -0.3])
  pillow.rotation.y = -0.7
  const sock = ball('#e2725b', 0.12, [0.32, 0.08, h * 0.44], 0.6)
  const messy = solid(blanket, pillow, sock)
  messy.visible = false
  return {
    object: group(
      solid(
        box(TIMBER, [0.92, 0.28, h * 0.94]),
        box(LINEN, [0.84, 0.16, h * 0.88], [0, 0.28, 0]),
        box(TIMBER_DARK, [0.94, 0.85, 0.1], [0, 0, -h * 0.47]),
      ),
      made,
      messy,
    ),
    update(state) {
      messy.visible = state.slots.includes('blocked')
      made.visible = !messy.visible
    },
  }
}

const desk: PropBuilder = ({ w }) => ({
  object: solid(
    box(TIMBER, [w * 0.94, 0.62, 0.66]),
    box(NAVY, [w * 0.88, 0.4, 0.06], [0, 0.1, 0.33]),
    box(TIMBER_DARK, [w, 0.08, 0.8], [0, 0.62, 0]),
    cylinder(BRASS, 0.12, 0.05, [w * 0.3, 0.7, 0.12]),
    ball(BRASS, 0.1, [w * 0.3, 0.76, 0.12], 0.8),
    box(LINEN, [0.36, 0.03, 0.26], [-w * 0.2, 0.7, 0.05]),
  ),
})

const closet: PropBuilder = ({ h }) => {
  const shelves = [0.12, 0.5, 0.88].flatMap((y) => [
    box(TIMBER_DARK, [0.8, 0.05, h * 0.9], [0.04, y, 0]),
    ...[-0.55, 0, 0.55].map((z) => box(z === 0 ? '#bfe3df' : LINEN, [0.5, 0.2, 0.4], [0.06, y + 0.05, z])),
  ])
  return { object: solid(box(TIMBER, [0.12, 1.25, h * 0.96], [-0.4, 0, 0]), ...shelves) }
}

/** A wicker laundry basket, lid propped open, with sheets piled in and hanging over the front. */
const hamper: PropBuilder = () => {
  const lid = box(WICKER, [0.86, 0.46, 0.06], [0, 0.56, -0.32])
  lid.rotation.x = -0.25
  const drape = box(LINEN, [0.36, 0.36, 0.05], [-0.14, 0.28, 0.33])
  drape.rotation.z = 0.08
  return {
    object: solid(
      box(WICKER, [0.8, 0.56, 0.6]),
      ...[0.08, 0.24, 0.4].map((y) => box(WICKER_DARK, [0.83, 0.05, 0.63], [0, y, 0])),
      box(WICKER_DARK, [0.88, 0.07, 0.68], [0, 0.54, 0]),
      lid,
      ball(LINEN, 0.24, [-0.15, 0.62, 0.04], 0.6),
      ball('#bfe3df', 0.2, [0.18, 0.63, -0.04], 0.65),
      ball(LINEN, 0.15, [0.16, 0.66, 0.16], 0.6),
      box(LINEN, [0.36, 0.05, 0.26], [-0.14, 0.61, 0.22]),
      drape,
    ),
  }
}

const plant: PropBuilder = () => ({
  object: solid(
    cylinder('#e2725b', 0.18, 0.32, [0, 0, 0], 0.24),
    ball('#3f8f5b', 0.3, [0, 0.62, 0], 1.15),
    ball('#57ab70', 0.2, [0.16, 0.82, 0.08]),
    ball('#2f7a4b', 0.18, [-0.16, 0.76, -0.05]),
  ),
})

const bench: PropBuilder = () => ({
  object: solid(
    box(TIMBER, [0.9, 0.26, 0.5]),
    box(NAVY, [0.84, 0.12, 0.46], [0, 0.26, 0]),
    box(TIMBER_DARK, [0.9, 0.7, 0.1], [0, 0, 0.3]),
  ),
})

const rug: PropBuilder = ({ w, h }) => {
  const layers = [
    box(NAVY, [w * 0.94, 0.012, h * 0.94]),
    box(BRASS, [w * 0.82, 0.018, h * 0.82]),
    box('#3b5b90', [w * 0.76, 0.024, h * 0.76]),
  ]
  layers.forEach((l) => (l.castShadow = false))
  return { object: group(...layers) }
}

const look = (
  skin: string,
  hair: string,
  top: string,
  bottom: string,
  hairStyle: SceneKit['player']['hairStyle'],
  apron?: string,
) => ({
  skin,
  hair,
  top,
  bottom,
  hairStyle,
  apron,
})

export const sceneKit: SceneKit = {
  background: '#bfe0e2',
  floor: ['#ecd3ab', '#e6caa0'],
  floorAlt: ['#dfeceb', '#d2e3e2'],
  zoneFloor: ['#d9e8c4', '#cde0b5'],
  wall: '#8fbdb9',
  wallTop: '#fbf4e6',
  ground: '#a5cd94',
  door: TIMBER,
  props: { bed, desk, closet, hamper, plant, bench, rug },
  player: look('#e8b48c', '#5a3422', '#e2725b', NAVY, 'bun', LINEN),
  staff: [
    look('#8d5a3b', '#2b1c16', TEAL, '#33475f', 'short', LINEN),
    look('#f2c9a5', '#b5532f', NAVY, '#33475f', 'long', BRASS),
  ],
  customers: [
    look('#f2c9a5', '#d8a04a', '#7a9ed6', '#5d4a3e', 'short'),
    look('#8d5a3b', '#1f1714', '#e9b949', '#3e5a4c', 'long'),
    look('#d79a6c', '#3a2418', '#b57bc0', '#40405c', 'bun'),
    look('#5f3b28', '#17110f', '#6fb98f', '#4a3b52', 'short'),
    look('#f2c9a5', '#c0452e', '#f08a5d', '#3d5a80', 'cap'),
    look('#c98a5e', '#4f7f52', '#fff1d6', '#6b4f3a', 'cap'),
  ],
  items: { linen: LINEN },
}
