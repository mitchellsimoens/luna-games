import { BoxGeometry, CapsuleGeometry, ExtrudeGeometry, OctahedronGeometry, PlaneGeometry, Shape, ShapeGeometry, SphereGeometry, type BufferGeometry } from 'three'
import type { ThemeId } from '../../../platform/storage/schemas'
import { DECK } from '../engine/cards'
import { CARD } from './layout'
import { EXTRA, onSheet } from './paint'

function outline(width: number, height: number, r: number): Shape {
  const [x, y] = [width / 2, height / 2]
  return new Shape()
    .moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y)
    .lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y) as Shape
}

const { width, height, thick } = CARD
const blank = new ExtrudeGeometry(outline(width, height, 0.1), { depth: thick, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -thick / 2)

/** A card with its face up and its back below; the picture is chosen by where it looks on the sheet. */
function cardShape(card: number): BufferGeometry {
  const shape = blank.clone()
  const { position, normal, uv } = shape.attributes
  for (let i = 0; i < position.count; i++) {
    const [u, v] = [position.getX(i) / width + 0.5, position.getY(i) / height + 0.5]
    const z = normal.getZ(i)
    const [s, t] = z > 0.5 ? onSheet(card, u, v) : z < -0.5 ? onSheet(EXTRA.back, 1 - u, v) : onSheet(EXTRA.paper, 0.5, 0.5)
    uv.setXY(i, s, t)
  }
  return shape.rotateX(-Math.PI / 2)
}
export const CARD_SHAPES: readonly BufferGeometry[] = Array.from({ length: DECK }, (_, card) => cardShape(card))

function slotShape(cell: number): BufferGeometry {
  const shape = new PlaneGeometry(width, height)
  const { uv } = shape.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ...onSheet(cell, uv.getX(i), uv.getY(i)))
  return shape.rotateX(-Math.PI / 2)
}
export const SLOT_SHAPES: ReadonlyMap<number, BufferGeometry> = new Map(
  [EXTRA.home, EXTRA.home + 1, EXTRA.home + 2, EXTRA.home + 3, EXTRA.again, EXTRA.stop, EXTRA.free].map((cell) => [cell, slotShape(cell)]),
)

/** A light around a card. */
const frameShape = (by: number): BufferGeometry => {
  const shape = outline(width + by * 2, height + by * 2, 0.1 + by)
  shape.holes.push(outline(width, height, 0.1))
  return new ShapeGeometry(shape, 6).rotateX(-Math.PI / 2)
}
export const GLOW = frameShape(0.09)
export const GLOW_EDGE = frameShape(0.125)

export const paper = new BoxGeometry(0.16, 0.16, 0.03)
export const DRIFTS: Readonly<Record<ThemeId, { geometry: BufferGeometry; opacity: number; speed: number }>> = {
  cozy: { geometry: new SphereGeometry(0.16, 14, 10), opacity: 0.5, speed: 0.25 },
  candy: { geometry: new CapsuleGeometry(0.12, 0.34, 4, 10), opacity: 0.9, speed: 0.35 },
  night: { geometry: new OctahedronGeometry(0.15), opacity: 0.9, speed: 0.12 },
}
