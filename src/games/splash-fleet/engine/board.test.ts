import {
  allFound, around, bigSplashCells, canPlace, emptyBoard, movePiece, randomFleet, shoot, turnPiece, viewOf, type Board,
} from './board'
import { createRng } from '../../../platform/play/rng'
import { cellsOf, SHAPES, type PieceId, type Placement } from './shapes'

const at = (id: PieceId, x: number, y: number, turn: Placement['turn'] = 0): Placement => ({ id, x, y, turn })
const board = (size: number, ...pieces: Placement[]): Board => emptyBoard(size, pieces)

describe('shapes', () => {
  it('gives the squares a piece covers, turned', () => {
    expect(cellsOf(at('three', 1, 2), 6)).toEqual([13, 14, 15])
    expect(cellsOf(at('three', 1, 2, 1), 6)).toEqual([13, 19, 25])
  })
  it('is null off the board', () => {
    expect(cellsOf(at('three', 4, 0), 6)).toBeNull()
    expect(cellsOf(at('two', -1, 0), 6)).toBeNull()
    expect(cellsOf(at('two', 0.5, 0), 6)).toBeNull()
  })
  it('turns the L through four different corners', () => {
    const seen = ([0, 1, 2, 3] as const).map((t) => cellsOf(at('bend', 0, 0, t), 2)!.slice().sort().join())
    expect(new Set(seen).size).toBe(4)
  })
})

describe('placing', () => {
  it('refuses touching, even at a corner', () => {
    expect(canPlace(6, [at('two', 0, 0)], at('two', 2, 1))).toBe(false)
    expect(canPlace(6, [at('two', 0, 0)], at('two', 3, 1))).toBe(true)
  })
  it('makes legal fleets from any seed', () => {
    const ids = Object.keys(SHAPES) as PieceId[]
    for (let seed = 0; seed < 200; seed++) {
      const fleet = randomFleet(10, ids, createRng(seed))
      expect(fleet.map((p) => p.id).sort()).toEqual([...ids].sort())
      fleet.forEach((p) => expect(canPlace(10, fleet.filter((o) => o.id !== p.id), p)).toBe(true))
    }
  })
  it('moves a piece, or says no without changing anything', () => {
    const fleet = [at('two', 0, 0), at('three', 0, 4)]
    expect(movePiece(fleet, 6, at('two', 3, 1))).toEqual([at('two', 3, 1), at('three', 0, 4)])
    expect(movePiece(fleet, 6, at('two', 0, 3))).toBeNull()
    expect(fleet[0]).toEqual(at('two', 0, 0))
  })
  it('nudges a piece at the edge so it can turn', () => {
    const turned = turnPiece([at('three', 0, 5)], 6, 'three')!
    expect(turned[0].turn).toBe(1)
    expect(cellsOf(turned[0], 6)).not.toBeNull()
  })
})

describe('throwing', () => {
  const start = board(6, at('two', 0, 0), at('three', 0, 4))
  it('splashes on empty water', () => {
    const r = shoot(start, 35)!
    expect(r.kind).toBe('splash')
    expect(r.board.marks[35]).toBe('splash')
    expect(start.marks[35]).toBe('unknown')
  })
  it('hits, then finds the piece and clears what is around it', () => {
    const one = shoot(start, 0)!
    expect(one.kind).toBe('hit')
    const two = shoot(one.board, 1)!
    expect(two).toMatchObject({ kind: 'found', piece: 'two' })
    expect(two.board.marks[0]).toBe('found')
    expect(around(0, 6).concat(around(1, 6)).filter((c) => c > 1).every((c) => two.board.marks[c] === 'clear')).toBe(true)
    expect(allFound(two.board)).toBe(false)
  })
  it('refuses a square that is already known, or not there', () => {
    expect(shoot(shoot(start, 35)!.board, 35)).toBeNull()
    expect(shoot(start, 36)).toBeNull()
    expect(shoot(start, -1)).toBeNull()
  })
  it('knows when everything is found', () => {
    const done = [0, 1, 24, 25, 26].reduce((b, c) => shoot(b, c)!.board, start)
    expect(allFound(done)).toBe(true)
  })
  it('shows the other side only marks and what is left', () => {
    const view = viewOf(shoot(shoot(start, 0)!.board, 1)!.board)
    expect(view.left).toEqual(['three'])
    expect(Object.keys(view).sort()).toEqual(['left', 'marks', 'size'])
  })
  it('a big splash is a plus, cut off at the edges', () => {
    expect(bigSplashCells(7, 6).slice().sort((a, b) => a - b)).toEqual([1, 6, 7, 8, 13])
    expect(bigSplashCells(5, 6).slice().sort((a, b) => a - b)).toEqual([4, 5, 11])
  })
})
