import { bestColumns, chooseColumn, MINDS } from './ai'
import { drop, LEVEL_IDS, newMatch, replay, type Match, type MatchRecord } from './match'

const given = (columns: number[], first: 'me' | 'them' = 'me'): Match => replay({ level: 'medium', seed: 1, first, columns } satisfies MatchRecord)!

/** How much of `rounds` matches the first mind wins; a draw is half. They take turns to begin. */
function share(mine: (typeof MINDS)['easy'], theirs: (typeof MINDS)['easy'], rounds: number): number {
  let points = 0
  for (let seed = 0; seed < rounds; seed++) {
    let match = newMatch('easy', seed * 101, seed % 2 ? 'me' : 'them')
    while (match.status === 'playing') match = drop(match, chooseColumn(match, match.turn === 'me' ? mine : theirs))!
    points += match.status === 'won' ? 1 : match.status === 'draw' ? 0.5 : 0
  }
  return points / rounds
}

describe('the opponents', () => {
  it('take a win, and stop yours', () => {
    expect(bestColumns(given([0, 6, 0, 6, 0, 5]).cells, 'me', 1)).toEqual([0])
    expect(bestColumns(given([0, 6, 0, 6, 0]).cells, 'them', 2)).toEqual([0])
    // Winning comes before blocking.
    expect(bestColumns(given([0, 6, 0, 6, 0, 6, 1]).cells, 'them', 4)).toEqual([6])
  })

  it('see a trap with two open ends coming', () => {
    // Two in the middle of the floor: unless one side is closed now, both will be open.
    for (const column of bestColumns(given([2, 2, 3]).cells, 'them', 4)) expect([1, 4]).toContain(column)
  })

  it('always answer, the same way for the same match, until the board is full', () => {
    for (const level of LEVEL_IDS) {
      let match = newMatch(level, 5, 'them')
      while (match.status === 'playing') {
        const column = chooseColumn(match, { ...MINDS[level], depth: Math.min(3, MINDS[level].depth) })
        expect(chooseColumn(match, { ...MINDS[level], depth: Math.min(3, MINDS[level].depth) })).toBe(column)
        const next = drop(match, column)
        expect(next).not.toBeNull()
        match = next!
      }
    }
  })

  it('let a player win on Easy who only wins and blocks', () => {
    expect(share({ depth: 2, slip: 0 }, MINDS.easy, 60)).toBeGreaterThan(0.9)
  })

  it('find the same moves as trying everything', () => {
    const everything = (match: Match, depth: number): number => {
      const values = [0, 1, 2, 3, 4, 5, 6].flatMap((column) => {
        const next = drop(match, column)
        if (!next) return []
        if (next.line.length > 0) return [1000 + depth]
        return [depth === 1 || next.status === 'draw' ? 0 : -everything(next, depth - 1)]
      })
      return Math.max(...values)
    }
    for (let seed = 0; seed < 25; seed++) {
      let match = newMatch('easy', seed, 'me')
      for (let i = 0; i < 8 + (seed % 14); i++) match = drop(match, chooseColumn(match, { depth: 1, slip: 1 })) ?? match
      if (match.status !== 'playing') continue
      const best = everything(match, 4)
      if (Math.abs(best) < 900) continue
      // Somebody can force a four: every column it likes must lead there.
      for (const column of bestColumns(match.cells, match.turn, 4)) {
        const next = drop(match, column)!
        expect(next.line.length > 0 ? 1004 : -everything(next, 3)).toBe(best)
      }
    }
  })

  it('get harder from level to level', () => {
    expect(share(MINDS.medium, MINDS.easy, 60)).toBeGreaterThan(0.7)
    expect(share(MINDS.hard, MINDS.medium, 40)).toBeGreaterThan(0.65)
    expect(share(MINDS.expert, MINDS.hard, 8)).toBeGreaterThan(0.6)
  }, 60_000)
})
