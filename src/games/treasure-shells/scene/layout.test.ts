import { frame, project } from '../../../platform/three/camera'
import { LEVEL_IDS, LEVELS } from '../engine/levels'
import { cornersOf, crabHome, nookOf, onTheWay, squareAt, TILT } from './layout'

it.each(LEVEL_IDS)('finds the square under a finger on %s, and none beside the shells', (level) => {
  const size = LEVELS[level]
  for (let i = 0; i < size.columns * size.rows; i++) expect(squareAt(nookOf(i, size), size)).toBe(i)
  expect(squareAt(crabHome(size), size)).toBeNull()
  expect(squareAt({ x: size.columns, z: 0 }, size)).toBeNull()
})
it('carries two shells past each other, from square to square', () => {
  const [a, b] = [{ x: 0, z: 0 }, { x: 2, z: 1 }]
  expect(onTheWay(a, b, 0)).toMatchObject(a)
  const end = onTheWay(a, b, 1)
  expect([end.x, end.y, end.z].map((n) => Math.round(n * 1e6) / 1e6)).toEqual([2, 0, 1])
  const [one, two] = [onTheWay(a, b, 0.5), onTheWay(b, a, 0.5)]
  expect(Math.hypot(one.x - two.x, one.z - two.z)).toBeGreaterThan(0.9)
})
it.each(LEVEL_IDS.flatMap((level) => [0.5, 1, 2.2].map((aspect) => [level, aspect] as const)))('shows the whole beach on %s at %f', (level, aspect) => {
  const corners = cornersOf(LEVELS[level])
  const camera = frame(corners, aspect, TILT)
  for (const corner of corners) for (const at of project(corner, camera, aspect, TILT)) expect(Math.abs(at)).toBeLessThanOrEqual(1)
})
