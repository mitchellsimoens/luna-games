import { frame, project } from '../../../platform/three/camera'
import { spots } from '../engine/game'
import { FAMILIES, shapeOf, shapesOf } from '../engine/shapes'
import { arrange, heldAt, middleOf, nookAt, snap, TILT, WAITING } from './layout'

const SCREENS = { phone: 0.65, square: 1, desktop: 1.8, 'phone on its side': 2.2 } as const

describe.each(Object.entries(SCREENS))('on a %s screen', (_, aspect) => {
  it.each([7, 8])('shows a board of %i and all three blocks', (size) => {
    const plan = arrange(size, aspect)
    const camera = frame(plan.corners, aspect, TILT)
    for (const p of plan.corners) for (const v of project(p, camera, aspect, TILT)) expect(Math.abs(v)).toBeLessThanOrEqual(1.001)
    plan.nooks.forEach((n, i) => expect(nookAt(plan, n.x, n.z)).toBe(i))
    expect(nookAt(plan, 0, 0)).toBeNull()
  })

  it('lets a finger on the screen reach every place, the lowest row too', () => {
    const plan = arrange(8, aspect)
    for (const family of FAMILIES)
      for (const shape of shapesOf(family))
        for (const at of [{ x: 0, y: 0 }, { x: 8 - shape.w, y: 8 - shape.h }]) {
          const goal = middleOf(shape, at.x, at.y, 8)
          // Slide a finger down until the block is there.
          let z = -20
          while (z < plan.bottom && heldAt({ x: goal.x, z }, shape, plan, true).z < goal.z) z += 0.02
          expect(snap(heldAt({ x: goal.x, z: Math.min(z, plan.bottom) }, shape, plan, true), shape, 8, spots(Array(64).fill(0), 8, shape))).toEqual(at)
        }
  })
})

it('has room for the biggest blocks while they wait', () => {
  const { half } = arrange(8, 0.65)
  for (const family of FAMILIES)
    for (const s of shapesOf(family)) {
      expect((s.w * WAITING) / 2).toBeLessThanOrEqual(half.x)
      expect((s.h * WAITING) / 2).toBeLessThanOrEqual(half.z)
    }
})

it('pulls a block in from less than a square away, and lets go further out', () => {
  const one = shapeOf('one-0')
  const only = [{ x: 3, y: 3 }]
  const { x, z } = middleOf(one, 3, 3, 8)
  expect(snap({ x: x + 0.6, z: z - 0.6 }, one, 8, only)).toBe(only[0])
  expect(snap({ x: x + 1.2, z }, one, 8, only)).toBeNull()
})

it('holds a block right at a mouse pointer', () => {
  expect(heldAt({ x: 1, z: 1 }, shapeOf('one-0'), arrange(8, 1), false)).toEqual({ x: 1, z: 1 })
})
