import { boardOf } from './board'
import { deal } from './deal'
import { createRng } from '../../../platform/play/rng'
import { LEVEL_IDS } from './levels'
import { COST, isDone, matches, newRound, pairsOf, payHint, play, pointsOf, recordOf, replay, SHUFFLE, starsOf, undo, type Round } from './round'
import { solve } from './solve'
import { almost, playAll, wayToClear } from './testing'

const start = newRound('easy', 4)
const wished = (round: Round) => pairsOf(round).find(([a]) => round.kinds[a] === round.kinds[round.wish!])!
const other = (round: Round) => pairsOf(round).find(([a]) => round.kinds[a] !== round.kinds[round.wish!])!

/** Takes whatever comes until no pair is left. */
function stuck(): Round {
  for (let seed = 0; seed < 200; seed++) {
    let round = newRound('hard', seed)
    for (let pairs = pairsOf(round); pairs.length > 0; pairs = pairsOf(round)) round = play(round, pairs.at(-1)!)!
    if (!isDone(round) && play(round, SHUFFLE)) return round
  }
  throw new Error('Never stuck')
}

it.each(LEVEL_IDS)('deals every picture in pairs, the same for the same seed, on %s', (level) => {
  for (let seed = 0; seed < 6; seed++) {
    const { kinds } = newRound(level, seed)
    const counts = new Map<number, number>()
    kinds.forEach((k) => counts.set(k, (counts.get(k) ?? 0) + 1))
    expect([...counts.values()].every((n) => n === 4 || n === 2)).toBe(true)
    expect(Math.max(...kinds)).toBeLessThan(36)
    expect(newRound(level, seed).kinds).toEqual(kinds)
  }
})
it.each(LEVEL_IDS)('finds a way to clear the board on %s', (level) => {
  for (let seed = 0; seed < 3; seed++) {
    const round = newRound(level, seed)
    const way = solve(round, 20_000)
    if (way) expect(isDone(playAll(round, way))).toBe(true)
  }
  expect(isDone(playAll(start, wayToClear(start)))).toBe(true)
})
it('knows when no pictures would help', () => {
  const tower = boardOf({ name: 'tower', layers: [['X'], ['X']] })
  expect(deal(tower, [true, true], [0], createRng(1))).toBeNull()
})

it('takes two free tiles with the same picture, and nothing else', () => {
  const [a, b] = pairsOf(start)[0]
  const next = play(start, [a, b])!
  expect(next.there.filter((t) => !t)).toHaveLength(2)
  expect(play(next, [a, b])).toBeNull()
  const odd = start.kinds.findIndex((k, i) => k !== start.kinds[a] && start.there[i])
  expect(matches(start, a, odd)).toBe(false)
  expect(play(start, [a, odd])).toBeNull()
  expect(play(start, [999, a])).toBeNull()
  const buried = start.board.above.findIndex((over) => over.length > 0)
  const twin = start.kinds.findIndex((k, i) => k === start.kinds[buried] && i !== buried)
  expect(play(start, [buried, twin])).toBeNull()
})

it('pays more and more for what the butterfly wishes', () => {
  expect(pairsOf(start).flat()).toContain(start.wish)
  const one = play(start, wished(start))!
  expect([one.chain, pointsOf(one)]).toEqual([1, 20])
  const two = play(one, wished(one))!
  expect([two.chain, pointsOf(two)]).toEqual([2, 50])
  const plain = play(two, other(two))!
  expect([plain.chain, pointsOf(plain)]).toEqual([0, 60])
  let now = start
  for (let i = 0; i < 6; i++) now = play(now, wished(now))!
  expect(pointsOf(now)).toBe(20 + 30 + 40 + 50 + 50 + 50)
})
it('has no wish when nothing can be taken', () => expect(stuck().wish).toBeNull())

it('goes back one move, for five points', () => {
  const two = playAll(start, wayToClear(start).slice(0, 2))
  const back = undo(two)!
  expect(back).toMatchObject({ undone: 1, there: play(start, wayToClear(start)[0])!.there })
  expect(pointsOf(back)).toBe(pointsOf(play(start, wayToClear(start)[0])!) - COST.undo)
  expect(undo(start)).toBeNull()
  expect(undo(playAll(start, wayToClear(start)))).toBeNull()
})
it('shuffles so that everything can be cleared, and is the same after a reload', () => {
  const before = stuck()
  const after = play(before, SHUFFLE)!
  expect(after.there).toEqual(before.there)
  expect([...after.kinds].sort()).toEqual([...before.kinds].sort())
  expect(solve(after, 20_000)).not.toBeNull()
  expect(replay(recordOf(after))).toEqual(after)
  expect(undo(after)).toEqual({ ...before, undone: 1 })
  expect(starsOf(after)).toBe(2)
})
it('charges a hint once, also after a reload or going back to it', () => {
  const way = wayToClear(start)
  const asked = payHint(play(start, way[0])!)
  expect(asked).toMatchObject({ hints: 1, paid: 1 })
  expect(payHint(replay(recordOf(asked))!).hints).toBe(1)
  expect(payHint(undo(play(asked, way[1])!)!).hints).toBe(1)
  expect(payHint(play(asked, way[1])!).hints).toBe(2)
  // Another way with as many moves is another hint.
  expect(payHint(play(undo(asked)!, pairsOf(start).at(-1)!)!).hints).toBe(2)
})
it('takes stars only for help', () => {
  expect([0, 1, 3, 4].map((hints) => starsOf({ ...start, hints }))).toEqual([3, 2, 2, 1])
  expect(starsOf({ ...start, undone: 9 })).toBe(3)
  expect(pointsOf({ ...start, hints: 2 })).toBe(0)
  expect(isDone(almost('medium', 1, 1))).toBe(false)
})
