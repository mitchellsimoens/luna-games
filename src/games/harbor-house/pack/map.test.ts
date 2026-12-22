import { describe, expect, it } from 'vitest'
import { describeSections } from '../../../../tests/packs/describeSections'
import { buildGrid } from '../../../engines/business-sim/headless'
import { loadHarborHouse } from './pack'

/** Recorded from the map as it was before the garden wing became a section. 'o' can be walked on. */
const CLOSED = [
  'xxxxxxxxxxxxxxxxx',
  'xxooxxooxxooxxxxx',
  'xxooxxooxxooxxxxx',
  'xoooxoooxoooxxxxx',
  'xxoxxxoxxxoxxxxxx',
  'xoooooooxooxoxxxx',
  'xooooooooooooxxxx',
  'xxooxxoxxxxxxxxxx',
  'xxooooooxxxxxxxxx',
  'xoooooooxxxxxxxxx',
  'xxooooooxxxxxxxxx',
  'xxxooxxxxxxxxxxxx',
]
const OPEN = [
  'xxxxxxxxxxxxxxxxx',
  'xxooxxooxxooxxoox',
  'xxooxxooxxooxxoox',
  'xoooxoooxoooxooox',
  'xxoxxxoxxxoxxxoxx',
  'xoooooooxooxoooox',
  'xooooooooooooooox',
  'xxooxxoxxxxxxoxxx',
  'xxooooooxxxxxooxx',
  'xoooooooxxxxxooxx',
  'xxooooooxxxxxooox',
  'xxxooxxxxxxxxxxxx',
]

describe('the garden wing', () => {
  it.each([
    ['closed', [], CLOSED],
    ['open', ['wing'], OPEN],
  ])('leaves exactly the same tiles to walk on when %s', (_name, open, expected) => {
    const { width, walkable } = buildGrid(loadHarborHouse(), open)
    const marks = walkable.map((w) => (w ? 'o' : 'x')).join('')
    expect(marks.match(new RegExp(`.{${width}}`, 'g'))).toEqual(expected)
  })
})

describe('the hotel map', () => describeSections(loadHarborHouse()))
