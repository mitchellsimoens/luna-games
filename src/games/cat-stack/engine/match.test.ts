import { drop, FOURS, landing, lastSquare, nearlyFour, newMatch, recordOf, replay, type Match } from './match'

const play = (columns: number[], first: 'me' | 'them' = 'me'): Match => {
  const match = replay({ level: 'easy', seed: 1, first, columns })
  if (!match) throw new Error('impossible')
  return match
}
/** Fills the board without four in a row. */
const DRAW = [0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 2, 3, 2, 3, 3, 2, 3, 2, 2, 3, 2, 3, 4, 5, 4, 5, 5, 4, 5, 4, 4, 5, 4, 5, 6, 6, 6, 6, 6, 6]

describe('the rules', () => {
  it('knows all 69 ways to make four', () => expect(FOURS).toHaveLength(69))

  it('drops cats to the lowest free place, in turns', () => {
    const match = play([3, 3, 0])
    expect([match.cells[38], match.cells[31], match.cells[35]]).toEqual(['me', 'them', 'me'])
    expect(match.turn).toBe('them')
    expect(lastSquare(match)).toBe(35)
    expect(lastSquare(play([3, 3, 3, 3, 3, 3]))).toBe(3)
    expect(lastSquare(newMatch('easy', 1, 'me'))).toBeNull()
  })

  it('refuses a full column, a column that is not there, and any move after the end', () => {
    expect(drop(play([2, 2, 2, 2, 2, 2]), 2)).toBeNull()
    for (const column of [-1, 7, 1.5, NaN]) expect(landing(play([]).cells, column)).toBeNull()
    expect(drop(play([0, 1, 0, 1, 0, 1, 0]), 5)).toBeNull()
  })

  it.each([
    ['up', [0, 1, 0, 1, 0, 1, 0], [14, 21, 28, 35]],
    ['across', [0, 0, 1, 1, 2, 2, 3], [35, 36, 37, 38]],
    ['slanting up', [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3], [17, 23, 29, 35]],
    ['slanting down', [6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3], [17, 25, 33, 41]],
  ])('sees four %s', (_, columns, line) => {
    expect(play(columns)).toMatchObject({ status: 'won', line })
    expect(play(columns, 'them')).toMatchObject({ status: 'lost', line })
  })

  it('shows a row of five as one', () => {
    expect(play([0, 0, 1, 1, 3, 3, 4, 4, 2])).toMatchObject({ status: 'won', line: [35, 36, 37, 38, 39] })
  })

  it('ends in a draw when the board is full', () => expect(play(DRAW)).toMatchObject({ status: 'draw', line: [] }))

  it('does not join the two sides of the board', () => {
    expect(FOURS.every((four) => Math.max(...four.map((i) => i % 7)) - Math.min(...four.map((i) => i % 7)) <= 3)).toBe(true)
  })

  it('comes back the same from its record, and refuses an impossible one', () => {
    const match = play([3, 3, 4, 2])
    expect(replay(recordOf(match))).toEqual(match)
    expect(replay({ level: 'easy', seed: 1, first: 'me', columns: [1, 1, 1, 1, 1, 1, 1] })).toBeNull()
  })

  it('warns only about a four that can be made right now', () => {
    expect(nearlyFour(play([0, 0, 1, 1, 2]).cells, 'me')).toEqual({ cats: [35, 36, 37], columns: [3] })
    // Three cats on the second row, and nothing under the place they need.
    expect(nearlyFour(play([0, 0, 1, 1, 6, 2, 2, 6, 6]).cells, 'them').columns).toEqual([])
  })
})
