import { describe, expect, it } from 'vitest'
import { distanceField, nextTile, tileIndex, type Grid } from './grid'
import { hashState } from './hash'
import { nextRandom, randomInt, weightedIndex } from './rng'

function grid(rows: string[]): Grid {
  return { width: rows[0].length, height: rows.length, walkable: rows.join('').split('').map((c) => c === '.') }
}

describe('rng', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = { rng: 7 }
    const b = { rng: 7 }
    const run = (h: { rng: number }) => Array.from({ length: 50 }, () => randomInt(h, 1000))
    expect(run(a)).toEqual(run(b))
    expect(a.rng).toBe(b.rng)
  })
  it('stays in range and spreads out', () => {
    const h = { rng: 1 }
    const seen = new Set(Array.from({ length: 500 }, () => randomInt(h, 10)))
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(nextRandom(0).value).toBeGreaterThanOrEqual(0)
  })
  it('never picks a zero weight', () => {
    const h = { rng: 3 }
    for (let i = 0; i < 200; i++) expect(weightedIndex(h, [0, 5, 0])).toBe(1)
  })
})

describe('hashState', () => {
  it('ignores key order but notices value changes', () => {
    expect(hashState({ a: 1, b: [2, 3] })).toBe(hashState({ b: [2, 3], a: 1 }))
    expect(hashState({ a: 1 })).not.toBe(hashState({ a: 2 }))
  })
})

describe('distance fields', () => {
  it('finds the way round a wall', () => {
    const g = grid(['...', '.#.', '...'])
    const field = distanceField(g, { x: 2, y: 1 })
    let at = { x: 0, y: 1 }
    const seen = [at]
    for (let next = nextTile(g, field, at); next; next = nextTile(g, field, at)) {
      at = next
      seen.push(at)
    }
    expect(at).toEqual({ x: 2, y: 1 })
    // Four straight steps: the wall's corners cannot be cut.
    expect(seen).toHaveLength(5)
  })
  it('uses diagonals in the open', () => {
    const g = grid(['...', '...', '...'])
    expect(distanceField(g, { x: 2, y: 2 })[tileIndex(g, { x: 0, y: 0 })]).toBe(28)
  })
  it('marks sealed tiles and blocked targets unreachable', () => {
    const g = grid(['.#.'])
    expect(distanceField(g, { x: 2, y: 0 })[0]).toBe(-1)
    expect(nextTile(g, distanceField(g, { x: 2, y: 0 }), { x: 0, y: 0 })).toBeNull()
    expect(distanceField(g, { x: 1, y: 0 }).every((d) => d === -1)).toBe(true)
  })
})
