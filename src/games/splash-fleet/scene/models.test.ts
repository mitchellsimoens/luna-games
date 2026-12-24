import { WORLD_IDS } from '../content/worlds'
import { boxOf, PIECE_IDS, turnedShape } from '../engine/shapes'
import { friendGeometry } from './models'

// jsdom cannot draw, but it can measure: friends must stay on their own squares.
describe.each(WORLD_IDS)('friends of %s', (world) => {
  it.each(PIECE_IDS)('%s stands on its own squares', (id) => {
    const geometry = friendGeometry(world, id)
    geometry.computeBoundingBox()
    const box = geometry.boundingBox!
    const { w, h } = boxOf(id, 0)
    const spill = 0.12
    expect(box.max.x).toBeLessThan(w / 2 + spill)
    expect(box.min.x).toBeGreaterThan(-w / 2 - spill)
    expect(box.max.z).toBeLessThan(h / 2 + spill)
    expect(box.min.z).toBeGreaterThan(-h / 2 - spill)
    expect(box.min.y).toBeGreaterThan(-0.12)
    // It reaches into every square it covers, so a hit never looks like empty water.
    const position = geometry.attributes.position
    const touched = new Set<string>()
    for (let i = 0; i < position.count; i++)
      touched.add(`${Math.floor(position.getX(i) + w / 2)},${Math.floor(position.getZ(i) + h / 2)}`)
    for (const [x, y] of turnedShape(id, 0)) expect(touched).toContain(`${x},${y}`)
    expect(friendGeometry(world, id)).toBe(geometry)
  })
})
