import { createRng } from '../../../platform/play/rng'
import {
  allFit, canGoOn, fits, fitsSomewhere, fullLines, LEVEL_IDS, LEVELS, newGame, place, spotCovering, spots, type Game,
} from './game'
import { playOut } from './player'
import { FAMILIES, shapeOf, shapesOf } from './shapes'

const SIZE = 8
/** Draws an 8×8 board: `#` is taken. Missing rows are empty. */
const board = (...rows: string[]) =>
  Array.from({ length: SIZE * SIZE }, (_, i) => (rows[Math.floor(i / SIZE)]?.[i % SIZE] === '#' ? 3 : 0))
const game = (cells: number[], hand: Game['hand'], more: Partial<Game> = {}): Game => ({
  ...newGame('easy', 1), cells, hand, ...more,
})

describe('blocks', () => {
  it('has every way round of a shape once', () => {
    const count = Object.fromEntries(FAMILIES.map((f) => [f, shapesOf(f).length]))
    expect(count).toMatchObject({ one: 1, two: 2, three: 2, corner: 4, four: 2, square: 1, hook: 8, tee: 4, zig: 4, five: 2, bigCorner: 4, brick: 2, bigSquare: 1 })
  })
  it('keeps every way round inside its box, touching all sides', () => {
    for (const f of FAMILIES)
      for (const s of shapesOf(f)) {
        expect(Math.max(...s.cells.map((c) => c[0]))).toBe(s.w - 1)
        expect(Math.max(...s.cells.map((c) => c[1]))).toBe(s.h - 1)
        expect(Math.min(...s.cells.map((c) => c[0]))).toBe(0)
      }
  })
})

describe('fitting', () => {
  const bar = shapeOf('three-0')
  it('stays on the board and off other blocks', () => {
    const cells = board('...#....')
    expect(fits(cells, SIZE, bar, 0, 0)).toEqual([0, 1, 2])
    expect(fits(cells, SIZE, bar, 1, 0)).toBeNull()
    expect(fits(cells, SIZE, bar, 6, 1)).toBeNull()
    expect(fits(cells, SIZE, bar, -1, 1)).toBeNull()
    expect(fits(cells, SIZE, bar, 0.5, 1)).toBeNull()
    expect(spots(board(), SIZE, bar)).toHaveLength(48)
  })
  it('puts a block over a tapped square, even when only its other end fits there', () => {
    expect(spotCovering(board(), SIZE, bar, 0)).toEqual({ x: 0, y: 0 })
    expect(spotCovering(board(), SIZE, bar, 7)).toEqual({ x: 5, y: 0 })
    expect(spotCovering(board('.#......'), SIZE, bar, 0)).toBeNull()
  })
  it('knows when three blocks only fit thanks to a line that clears', () => {
    // One gap: filling it empties the row, and only then is there room for a bar.
    const cells = board('#######.', ...Array.from({ length: 7 }, (_, i) => (i % 2 ? '#.#.#.#.' : '.#.#.#.#')))
    const bar5 = shapeOf('five-0')
    expect(fitsSomewhere(cells, SIZE, bar5)).toBe(false)
    expect(allFit(cells, SIZE, [bar5, shapeOf('one-0')])).toBe(true)
    expect(allFit(cells, SIZE, [bar5])).toBe(false)
  })
})

describe('placing', () => {
  it('scores a point a square and uses the block up', () => {
    const move = place(game(board(), ['three-0', 'one-0', null]), 0, { x: 2, y: 3 })!
    expect(move).toMatchObject({ points: 3, multiplier: 0, placed: [26, 27, 28] })
    expect(move.game).toMatchObject({ score: 3, hand: [null, 'one-0', null], moves: 1, streak: 0 })
  })
  it('refuses a used block, a taken square and a finished round', () => {
    const g = game(board('#'), ['one-0', null, null])
    expect(place(g, 0, { x: 0, y: 0 })).toBeNull()
    expect(place(g, 1, { x: 1, y: 0 })).toBeNull()
    expect(place(g, 7, { x: 1, y: 0 })).toBeNull()
    expect(place({ ...g, status: 'over' }, 0, { x: 1, y: 0 })).toBeNull()
  })
  it('clears a row and a column at once, for more than twice the points', () => {
    const rows = ['.#######', ...Array.from({ length: 7 }, () => '#.......')]
    const move = place(game(board(...rows), ['one-0', 'one-0', null]), 0, { x: 0, y: 0 })!
    expect(move.cleared).toEqual({ rows: [0], columns: [0] })
    expect(move.swept).toHaveLength(15)
    expect(move.game.cells.every((c) => c === 0)).toBe(true)
    expect(move.points).toBe(1 + 10 * 2 * 2)
    expect(move.game.lines).toBe(2)
  })
  it('multiplies lines cleared on moves in a row, up to a limit, and forgets after a miss', () => {
    const almost = board('#######.')
    const clear = (streak: number) => place(game(almost, ['one-0', 'one-0', null], { streak }), 0, { x: 7, y: 0 })!
    expect(clear(0).points).toBe(11)
    expect(clear(2).points).toBe(31)
    expect(clear(40).points).toBe(61)
    expect(place(game(almost, ['one-0', 'one-0', null], { streak: 3 }), 0, { x: 0, y: 4 })!.game.streak).toBe(0)
  })
  it('brings three new blocks after the third, the same ones every time', () => {
    const g = game(board(), ['one-0', null, null])
    const [a, b] = [0, 1].map(() => place(g, 0, { x: 0, y: 0 })!.game)
    expect(a.hand.every(Boolean)).toBe(true)
    expect(a).toEqual(b)
    expect(a.deals).toBe(g.deals + 1)
  })
  it('ends when nothing that is waiting fits', () => {
    const cells = board(...Array.from({ length: 8 }, (_, i) => (i % 2 ? '#.#.#.#.' : '.#.#.#.#')))
    const move = place(game(cells, ['one-0', 'two-0', 'square-0']), 0, { x: 0, y: 0 })!
    expect(move.game.status).toBe('over')
  })
})

describe('a new round', () => {
  it.each(LEVEL_IDS)('on %s has no full lines and never starts stuck', (level) => {
    const { size, filled } = LEVELS[level]
    for (let seed = 0; seed < 60; seed++) {
      const g = newGame(level, seed)
      expect(g.cells).toHaveLength(size * size)
      expect(fullLines(g.cells, size)).toEqual({ rows: [], columns: [] })
      expect(Math.abs(g.cells.filter(Boolean).length / (size * size) - filled)).toBeLessThan(0.1)
      expect(allFit(g.cells, size, g.hand.map((id) => shapeOf(id!)))).toBe(true)
    }
  })
})

// Hundreds of whole rounds: quick alone, slower on a busy machine.
describe('difficulty', { timeout: 30_000 }, () => {
  const rounds = (level: Game['level'], care: number) =>
    Array.from({ length: 40 }, (_, seed) => playOut(newGame(level, seed), care, createRng(seed + 1000), 150))
  const middle = (games: Game[], pick: (g: Game) => number) => games.map(pick).sort((a, b) => a - b)[Math.floor(games.length / 2)]

  it('gets shorter with every level, but never over in a blink', () => {
    const moves = LEVEL_IDS.map((level) => middle(rounds(level, 0.8), (g) => g.moves))
    expect(moves[0]).toBeGreaterThan(100)
    expect(moves[1]).toBeGreaterThan(moves[2] * 1.4)
    expect(moves[2]).toBeGreaterThan(moves[3] * 1.3)
    expect(moves[3]).toBeGreaterThanOrEqual(9)
  })
  it('keeps its promises all the way: no full line stays, and an unfinished round has a move', () => {
    for (const level of LEVEL_IDS) {
      const { size } = LEVELS[level]
      for (const g of rounds(level, 0.5).slice(0, 15)) {
        expect(fullLines(g.cells, size)).toEqual({ rows: [], columns: [] })
        expect(canGoOn(g.cells, size, g.hand)).toBe(g.status === 'playing')
      }
    }
  })
})
