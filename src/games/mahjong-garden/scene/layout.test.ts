import { boardFor, without } from '../engine/board'
import { LEVEL_IDS } from '../engine/levels'
import { bedOf, spotOf, TILE, tileAt, type Nook } from './layout'

/** A line of sight that leans like the camera, through the top of a tile. */
const through = (at: Nook & { y: number }) => (height: number) => ({ x: at.x, z: at.z + (height - at.y - TILE.height) * 0.34 })

it.each(LEVEL_IDS)('finds every tile that can be seen whole, on %s', (level) => {
  const board = boardFor(level, 0)
  const there = board.places.map(() => true)
  board.places.forEach((place, tile) => {
    if (board.above[tile].length > 0) return
    expect(tileAt(through(spotOf(place)), board, there)).toBe(tile)
  })
  const bed = bedOf(board)
  for (const { x, z } of board.places.map(spotOf)) {
    expect(Math.abs(x) + TILE.width / 2).toBeLessThan(bed.width / 2)
    expect(Math.abs(z) + TILE.depth / 2).toBeLessThan(bed.depth / 2)
  }
})
it('sees what was under a tile that is gone, and nothing beside the tiles', () => {
  const board = boardFor('easy', 0)
  const there = board.places.map(() => true)
  const over = board.places.length - 1
  const sight = through(spotOf(board.places[over]))
  expect(tileAt(sight, board, there)).toBe(over)
  const under = tileAt(sight, board, without(there, over))
  expect(board.above[under!]).toContain(over)
  expect(tileAt(() => ({ x: 20, z: 0 }), board, there)).toBeNull()
  expect(tileAt(() => null, board, there)).toBeNull()
})
