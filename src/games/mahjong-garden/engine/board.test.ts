import { boardOf, freeTiles, isFree, without } from './board'
import { LEVEL_IDS, SHAPES } from './levels'

const all = (n: number) => Array<boolean>(n).fill(true)

describe.each(LEVEL_IDS.flatMap((id) => SHAPES[id].map((shape) => [id, shape.name, shape] as const)))('%s: %s', (_, __, shape) => {
  const board = boardOf(shape)
  it('has tiles for pairs, small enough for a phone, with pictures for all', () => {
    expect(board.places.length % 2).toBe(0)
    expect(board.places.length / 4).toBeLessThanOrEqual(36)
    for (const { x, z } of board.places) {
      expect(Math.abs(x) + 1).toBeLessThanOrEqual(8)
      expect(Math.abs(z) + 1).toBeLessThanOrEqual(9)
    }
  })
  it('has straight rows, no two tiles in one place, and nothing in the air', () => {
    for (const lines of shape.layers) expect(new Set(lines.map((l) => l.length)).size).toBe(1)
    expect(new Set(board.places.map((p) => `${p.x}.${p.z}.${p.layer}`)).size).toBe(board.places.length)
    board.places.forEach((p, i) => {
      if (p.layer > 0) expect(board.above.some((over) => over.includes(i))).toBe(true)
    })
  })
})

it('frees a tile when a side is open and nothing lies on it', () => {
  const { above, ...row } = boardOf({ name: 'row', layers: [['XXX'], ['X']] })
  const board = { above, ...row }
  expect(freeTiles(board, all(4))).toEqual([0, 2, 3])
  expect(isFree(board, without(all(4), 0), 1)).toBe(false)
  expect(isFree(board, without(all(4), 0, 3), 1)).toBe(true)
  expect(isFree(board, without(all(4), 0), 0)).toBe(false)
})
it('lets one tile lie on two or four', () => {
  const board = boardOf({ name: 'step', layers: [['XX', 'XX'], ['X']] })
  expect(freeTiles(board, all(5))).toEqual([4])
  expect(board.above.slice(0, 4)).toEqual([[4], [4], [4], [4]])
})
