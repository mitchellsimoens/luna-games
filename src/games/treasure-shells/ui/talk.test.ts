import { newRound, openShell } from '../engine/round'
import { annoy, finish, missIn, pairIn, turn } from '../engine/testing'
import { news, swapped, turnsText } from './talk'

const start = newRound('medium', 7)

it('tells the news', () => {
  expect(news(start, 'idle')).toBe('Open two shells. Find the same treasure!')
  expect(news(start, 'peek')).toBe('Quick, look!')
  expect(news(openShell(start, 0)!, 'idle')).toMatch(/^An? \w+! Where is the other one\?$/)
  expect(news(turn(start, missIn(start)), 'show')).toMatch(/^An? \w+ and an? \w+\. Not a pair\.$/)
  const pair = turn(start, pairIn(start))
  expect(news(pair, 'show')).toBe('A pair!')
  expect(news(turn(pair, pairIn(pair)), 'show')).toBe('2 pairs in a row!')
  expect(news(finish(start), 'show')).toBe('You found all the treasure!')
})
it('says an before a vowel', () => {
  const [square] = Array.from({ length: 40 }, (_, seed) => newRound('expert', seed)).flatMap((r) => [{ r, at: r.treasure.indexOf('octopus') }])
  expect(news(openShell(square.r, square.at)!, 'idle')).toBe('An octopus! Where is the other one?')
})
it('tells of the crab only once the shells were seen, and which squares', () => {
  const before = annoy(start, 3)
  const after = turn(before, missIn(before))
  expect(news(after, 'show')).toContain('Not a pair')
  expect(swapped(after, 'show')).toBeNull()
  expect(news(after, 'crab')).toBe('The crab swapped two shells!')
  expect(swapped(after, 'crab')).toMatch(/^[A-D][1-4] and [A-D][1-4]\.$/)
  expect(swapped(start, 'idle')).toBeNull()
  expect([turnsText(1), turnsText(3)]).toEqual(['1 turn', '3 turns'])
})
