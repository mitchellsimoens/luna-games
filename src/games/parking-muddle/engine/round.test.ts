import { LEVEL_IDS, PUZZLES } from '../content/puzzles'
import { drive, isOut, readLot, writeLot, type Lot } from './lot'
import { fewestOf, go, newRound, recordOf, replay, starsOf, undo, type Round } from './round'
import { solve } from './solve'

const solved = (round: Round): Round => solve(round.lot)!.reduce((r, move) => go(r, move)!, round)

describe.each(LEVEL_IDS)('the puzzles of %s', (level) => {
  const puzzles = PUZZLES[level]
  it('can all be solved, in exactly the fewest moves they promise', () => {
    for (const { lot: text, fewest } of puzzles) {
      const lot = readLot(text)!
      expect(writeLot(lot)).toBe(text)
      const way = solve(lot)!
      expect(way).toHaveLength(fewest)
      expect(isOut(way.reduce<Lot>((l, move) => drive(l, move)!, lot))).toBe(true)
    }
  }, 60_000)
  it('get harder, and are all different', () => {
    const fewest = puzzles.map((p) => p.fewest)
    expect(fewest).toEqual([...fewest].sort((a, b) => a - b))
    expect(fewest[fewest.length - 1]).toBeGreaterThan(fewest[0])
    expect(new Set(puzzles.map((p) => p.lot)).size).toBe(puzzles.length)
    expect(puzzles).toHaveLength(30)
  })
})

it('goes on getting harder from level to level', () => {
  const ends = LEVEL_IDS.map((l) => [PUZZLES[l][0].fewest, PUZZLES[l].at(-1)!.fewest])
  for (let i = 1; i < ends.length; i++) expect(ends[i][0]).toBeGreaterThan(ends[i - 1][1])
})

it('says so when there is no way out', () => {
  // A car across in the way out can never leave its row.
  expect(solve(readLot('............AA..BB..................')!)).toBeNull()
})

describe('a round', () => {
  const start = newRound('easy', 0)!
  const [first] = solve(start.lot)!
  it('counts one car driving twice in a row as one move, and driving back as none', () => {
    const step = Math.sign(first.by)
    const one = go(start, { car: first.car, by: step })!
    expect(one.moves).toHaveLength(1)
    const back = go(one, { car: first.car, by: -step })!
    expect(back.moves).toEqual([])
    expect(back.lot).toEqual(start.lot)
    // A car with room for two squares.
    const far = [1, -1].flatMap((by) => start.lot.map((_, car) => ({ car, by }))).find((m) => go(start, { ...m, by: 2 * m.by }))!
    expect(go(go(start, far)!, far)!.moves).toEqual([{ car: far.car, by: 2 * far.by }])
  })
  it('takes moves back to the start, and stops there', () => {
    let round = solve(start.lot)!.slice(0, -1).reduce((r, move) => go(r, move)!, start)
    while (round.moves.length > 0) round = undo(round)
    expect(round).toEqual(start)
    expect(undo(start)).toBe(start)
  })
  it('comes back the same from its record, and refuses an impossible one', () => {
    const round = { ...go(start, first)!, hinted: true }
    expect(replay(recordOf(round))).toEqual(round)
    expect(replay({ level: 'easy', puzzle: 0, moves: [{ car: 0, by: 40 }], hinted: false })).toBeNull()
    expect(newRound('easy', 999)).toBeNull()
  })
  it('is over once the car is out', () => {
    const end = solved(start)
    expect(end.out).toBe(true)
    expect(go(end, { car: 0, by: -1 })).toBeNull()
    expect(undo(end)).toBe(end)
  })
  it('gives stars for few moves, and at most two after a hint', () => {
    const with_ = (used: number, hinted = false) => starsOf({ ...start, moves: Array.from({ length: used }, () => first), hinted })
    expect(fewestOf(start)).toBe(3)
    expect([3, 4, 5, 6, 7, 99].map((n) => with_(n))).toEqual([3, 3, 2, 2, 1, 1])
    expect([with_(3, true), with_(7, true)]).toEqual([2, 1])
  })
})
