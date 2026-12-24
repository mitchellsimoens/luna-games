import { chooseThrow } from './ai'
import { cellsOf } from './shapes'
import { begin, LEVEL_IDS, LEVELS, newMatch, opponentThrow, takeThrow, withFleet, type LevelId, type Match } from './match'
import { createRng } from '../../../platform/play/rng'
import { viewOf } from './board'

const cellsFor = (m: Match, side: 'me' | 'them') => m.boards[side].pieces.map((p) => cellsOf(p, m.boards[side].size)!)
const emptyCell = (m: Match, side: 'me' | 'them') => {
  const taken = new Set(cellsFor(m, side).flat())
  return m.boards[side].marks.findIndex((mark, c) => mark === 'unknown' && !taken.has(c))
}

describe('a match', () => {
  it('is the same for the same seed', () => {
    expect(newMatch('hard', 7)).toEqual(newMatch('hard', 7))
    expect(newMatch('hard', 7)).not.toEqual(newMatch('hard', 8))
  })
  it('only takes throws once it has begun', () => {
    const m = newMatch('easy', 1)
    expect(takeThrow(m, { cell: 0, big: false })).toBeNull()
    expect(takeThrow(begin(m), { cell: 0, big: false })).not.toBeNull()
  })
  it('lets the fleet change only while placing', () => {
    const m = newMatch('easy', 1)
    const other = newMatch('easy', 2).boards.me.pieces
    expect(withFleet(m, other).boards.me.pieces).toEqual(other)
    expect(withFleet(begin(m), other).boards.me.pieces).toEqual(m.boards.me.pieces)
  })
  it('takes turns', () => {
    const m = begin(newMatch('easy', 1))
    const mine = takeThrow(m, { cell: emptyCell(m, 'them'), big: false })!
    expect(mine.match.turn).toBe('them')
    expect(mine.match.boards.me).toEqual(m.boards.me)
    const theirs = takeThrow(mine.match, { cell: emptyCell(mine.match, 'me'), big: false })!
    expect(theirs.match.turn).toBe('me')
    expect(theirs.match.throws).toEqual({ me: 1, them: 1 })
  })
  it('gives a big splash to the side whose friend was found, and spends it', () => {
    let m: Match = { ...begin(newMatch('easy', 3)), turn: 'them' }
    for (const cell of cellsFor(m, 'me')[0]) m = { ...takeThrow(m, { cell, big: false })!.match, turn: 'them' }
    expect(m.gifts).toEqual({ me: 1, them: 0 })
    const mine: Match = { ...m, turn: 'me' }
    const big = takeThrow(mine, { cell: 14, big: true })!
    expect(big.match.gifts.me).toBe(0)
    expect(big.hits.length).toBeGreaterThan(1)
    expect(takeThrow({ ...big.match, turn: 'me' }, { cell: 21, big: true })).toBeNull()
  })
  it('ends when everything is found', () => {
    for (const [side, status] of [['them', 'won'], ['me', 'lost']] as const) {
      const turn = side === 'them' ? 'me' : 'them'
      let m: Match = { ...begin(newMatch('medium', 5)), turn }
      for (const cell of cellsFor(m, side).flat()) m = { ...takeThrow(m, { cell, big: false })!.match, turn }
      expect(m.status).toBe(status)
      expect(takeThrow(m, { cell: emptyCell(m, side), big: false })).toBeNull()
    }
  })
})

/** How many throws a level needs to find a whole fleet, on average. */
function throwsToFinish(thinker: LevelId, on: LevelId, games: number): number {
  let total = 0
  for (let seed = 0; seed < games; seed++) {
    let m: Match = { ...begin(newMatch(on, seed)), turn: 'them' }
    while (m.status === 'playing') {
      const shot = chooseThrow(viewOf(m.boards.me), thinker, 0, createRng(seed * 1000 + m.throws.them))
      m = { ...takeThrow(m, shot)!.match, turn: 'them' }
      total++
    }
  }
  return total / games
}

/** Plays whole matches with somebody who thinks like `player` in Luna's seat. */
function winRate(level: LevelId, player: LevelId, games: number): number {
  let wins = 0
  for (let seed = 0; seed < games; seed++) {
    let m = begin(newMatch(level, seed))
    while (m.status === 'playing') {
      let shot = opponentThrow(m)
      if (m.turn === 'me') {
        const view = viewOf(m.boards.them)
        shot = chooseThrow(view, player, 0, createRng(seed * 7919 + m.throws.me))
        if (m.gifts.me > 0 && !view.marks.includes('hit')) shot = { ...shot, big: true }
      }
      const next = takeThrow(m, shot)
      if (!next) throw new Error(`illegal throw by ${m.turn} on ${level}, seed ${seed}`)
      m = next.match
    }
    if (m.status === 'won') wins++
  }
  return wins / games
}

// Whole matches by the hundred: quick alone, slower on a busy machine.
describe('opponents', { timeout: 30_000 }, () => {
  it('never throw at a known square, at any level, to the end of the game', () => {
    for (const level of LEVEL_IDS) expect(() => winRate(level, 'easy', 40)).not.toThrow()
  })
  it('get cleverer level by level, on the same board', () => {
    const t = LEVEL_IDS.map((id) => throwsToFinish(id, 'expert', 60))
    for (let i = 1; i < t.length; i++) expect(t[i], `throws per level: ${t.join(', ')}`).toBeLessThan(t[i - 1] - 1)
  })
  it('can be beaten by somebody who looks next to a hit, less often the higher you go', () => {
    const r = LEVEL_IDS.map((id) => winRate(id, 'medium', 150))
    const seen = `win rates: ${r.join(', ')}`
    expect(r[0], seen).toBeGreaterThan(0.7)
    expect(r[1], seen).toBeGreaterThan(0.5)
    expect(r[2], seen).toBeGreaterThan(0.35)
    expect(r[3], seen).toBeGreaterThan(0.05)
    for (let i = 1; i < r.length; i++) expect(r[i], seen).toBeLessThan(r[i - 1])
  })
  it('finish off a hit in line at expert', () => {
    const m = begin(newMatch('expert', 1))
    const marks = m.boards.me.marks.map((_, c) => (c === 44 || c === 45 ? 'hit' : 'unknown') as 'hit' | 'unknown')
    const shot = chooseThrow({ size: 10, marks, left: ['three', 'four'] }, 'expert', 0, createRng(1))
    expect([43, 46]).toContain(shot.cell)
  })
  it('levels have room for their fleets', () => {
    for (const id of LEVEL_IDS) expect(LEVELS[id].fleet.length).toBeGreaterThanOrEqual(3)
  })
})
