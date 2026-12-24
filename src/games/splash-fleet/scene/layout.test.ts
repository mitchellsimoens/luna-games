import { cellAt, cellCentre, frame, project } from '../../../platform/three/camera'
import { arrange, corners } from './layout'

describe('where the boards stand', () => {
  const screens = { phone: 0.55, square: 1, desktop: 2.2 }
  for (const [name, aspect] of Object.entries(screens))
    for (const size of [6, 8, 9, 10])
      for (const placing of [true, false])
        it(`fits a ${size} board on a ${name} screen${placing ? ' while placing' : ''}`, () => {
          const places = arrange(size, aspect, placing)
          const points = corners(places, size, placing)
          const camera = frame(points, aspect)
          const seen = points.map((p) => project(p, camera, aspect))
          for (const [x, y] of seen) {
            expect(Math.abs(x)).toBeLessThanOrEqual(1.001)
            expect(Math.abs(y)).toBeLessThanOrEqual(1.001)
          }
          // …and does not waste the screen: it touches the edges one way.
          const reach = Math.max(...seen.flat().map(Math.abs))
          expect(reach).toBeGreaterThan(0.9)
        })

  it('puts the boards beside each other on a wide screen, above each other on a tall one', () => {
    expect(arrange(8, 2, false).mine.x).toBeLessThan(0)
    expect(arrange(8, 0.5, false).mine.z).toBeLessThan(0)
  })
})

it('finds the square under a point', () => {
  for (const cell of [0, 7, 28, 63]) {
    const [x, z] = cellCentre(cell, 8)
    expect(cellAt(x + 0.3, z - 0.3, 8)).toBe(cell)
  }
  expect(cellAt(4.2, 0, 8)).toBeNull()
})
