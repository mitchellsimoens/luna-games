import { readLot } from '../engine/lot'
import { go, newRound } from '../engine/round'
import { solve } from '../engine/solve'
import { freedom, news } from './talk'

const LOT = readLot(['..B...', '..B...', 'AAB...', '......', 'CCC...', '......'].join(''))!
const start = newRound('easy', 0)!

it('says where a car can go', () => {
  expect(freedom(LOT, 0)).toBe('is stuck')
  expect(freedom(LOT, 1)).toBe('can go 1 square down')
  expect(freedom([LOT[0], { ...LOT[1], x: 4, y: 1 }], 1)).toBe('can go 1 square up or 2 squares down')
  expect(freedom(LOT, 2)).toBe('can go 3 squares right')
})
it('tells the news, the most important first', () => {
  const way = solve(start.lot)!
  expect(news(start, null, null, null)).toBe('Help the cat drive out!')
  expect(news(start, way[0], null, 'bump')).toMatch(/^Try the .*: \d squares? (left|right|up|down)\.$/)
  expect(news(start, null, 0, 'bump')).toBe('Bump! Something is in the way.')
  expect(news(start, null, null, 'undone')).toBe('One move back.')
  expect(news(start, null, null, 'restarted')).toBe('Everybody is back in place.')
  expect(news(start, null, 0, null)).toMatch(/^The cat’s car (is stuck|can go .*)\.$/)
  expect(news(go(start, way[0])!, null, null, null)).toBe('1 move.')
  expect(news(way.reduce((r, m) => go(r, m)!, start), way[0], 0, 'bump')).toBe('Beep beep! The cat is out!')
})
