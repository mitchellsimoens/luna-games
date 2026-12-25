import { LEVEL_IDS, LEVELS } from './levels'
import { beforeSwap, crabAbout, crabIn, newRound, openShell, pointsOf, recordOf, replay, shellAt, starsOf, type Round } from './round'
import { annoy, finish, missIn, pairIn, turn } from './testing'

const start = newRound('medium', 7)

it.each(LEVEL_IDS)('hides every treasure twice on %s, and the same for the same seed', (level) => {
  const round = newRound(level, 3)
  const { columns, rows } = LEVELS[level]
  expect(round.treasure).toHaveLength(columns * rows)
  const counts = round.treasure.map((t) => round.treasure.filter((o) => o === t).length)
  expect(new Set(counts)).toEqual(new Set([2]))
  expect(newRound(level, 3)).toEqual(round)
  expect(newRound(level, 4).treasure).not.toEqual(round.treasure)
})

it('keeps a pair, and closes two that differ', () => {
  const pair = turn(start, pairIn(start))
  expect(pair).toMatchObject({ turns: 1, streak: 1, points: 10, misses: 0, open: null, last: { pair: true } })
  expect(pair.found.filter(Boolean)).toHaveLength(2)
  const miss = turn(start, missIn(start))
  expect(miss).toMatchObject({ turns: 1, streak: 0, points: 0, misses: 1, last: { pair: false } })
  expect(miss.found.some(Boolean)).toBe(false)
})

it('refuses a shell that is open or found, and squares outside', () => {
  const one = openShell(start, 0)!
  expect(openShell(one, 0)).toBeNull()
  const pair = pairIn(start)
  expect(openShell(turn(start, pair), pair[0])).toBeNull()
  for (const square of [-1, 16, 0.5]) expect(openShell(start, square)).toBeNull()
  expect(openShell(finish(start), 0)).toBeNull()
})

it('pays more for pairs in a row, up to 30', () => {
  const points = [10, 25, 45, 70, 100, 130, 160, 190]
  let round = start
  for (const total of points) {
    round = turn(round, pairIn(round))
    expect(round.points).toBe(total)
  }
  expect(round.done).toBe(true)
  const broken = turn(turn(turn(start, pairIn(start)), missIn(turn(start, pairIn(start)))), pairIn(turn(start, pairIn(start))))
  expect(broken.points).toBe(20)
})

describe('the crab', () => {
  const visits = (level: Round['level']) =>
    Array.from({ length: 60 }, (_, seed) => {
      const before = annoy(newRound(level, seed), LEVELS[level].patience)
      return { before, after: turn(before, missIn(before)) }
    })

  it.each(LEVEL_IDS)('comes after the misses it says on %s, and swaps two closed shells as far as it may', (level) => {
    const { columns, reach, patience } = LEVELS[level]
    for (const { before, after } of visits(level)) {
      expect(crabIn(before)).toBe(1)
      expect(before.swap).toBeNull()
      const { shells: [a, b], from: [sa, sb] } = after.swap!
      expect([after.at[a], after.at[b]]).toEqual([sb, sa])
      expect(after.treasure[a]).not.toBe(after.treasure[b])
      expect(after.seen[a] || after.seen[b]).toBe(true)
      expect(after.found[a] || after.found[b]).toBe(false)
      expect(Math.max(Math.abs((sa % columns) - (sb % columns)), Math.abs(Math.floor(sa / columns) - Math.floor(sb / columns)))).toBeLessThanOrEqual(reach)
      expect(beforeSwap(after)).toEqual(before.at)
      expect([...after.at].sort((x, y) => x - y)).toEqual(before.at.map((_, i) => i))
      expect(crabIn(after)).toBe(patience)
    }
  })
  it('really moves what is in a shell', () => {
    const { after } = visits('medium')[0]
    const [a] = after.swap!.shells
    expect(shellAt(after, after.swap!.from[1])).toBe(a)
    expect(openShell(after, after.swap!.from[1])!.open).toBe(a)
  })
  it('leaves the last four shells alone', () => {
    let round = finish(start, 4)
    expect(crabAbout(round)).toBe(false)
    for (let i = 0; i < 8; i++) round = turn(round, missIn(round))
    expect(round.swap).toBeNull()
    expect(round.at).toEqual(start.at)
  })
})

it('comes back the same from its record, crab and all', () => {
  const annoyed = annoy(start, 3)
  const round = { ...openShell(turn(annoyed, missIn(annoyed)), pairIn(annoyed)[0])!, peeked: true }
  expect(replay(recordOf(round))).toEqual(round)
  expect(replay({ ...recordOf(round), picks: [0, 0] })).toBeNull()
})

it('gives stars for few turns, and a peek costs one and 20 points', () => {
  const at = (turns: number, peeked = false) => starsOf({ ...start, turns, peeked })
  expect([15, 16, 23, 24].map((n) => at(n))).toEqual([3, 2, 2, 1])
  expect([at(8, true), at(24, true)]).toEqual([2, 1])
  const end = finish(start)
  expect(pointsOf({ ...end, peeked: true })).toBe(end.points - 20)
  expect(pointsOf({ ...start, peeked: true })).toBe(0)
})
