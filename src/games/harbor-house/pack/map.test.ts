import { describe, expect, it } from 'vitest'
import { describeSections } from '../../../../tests/packs/describeSections'
import { buildGrid } from '../../../engines/business-sim/headless'
import { loadGroundHotel, loadHarborHouse } from './pack'

/** Without the bathrooms, which were added to the rooms long after the recording. */
const asRecorded = () => {
  const pack = loadGroundHotel()
  return { ...pack, facilities: pack.facilities.filter((f) => !f.partnerTask) }
}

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
    const { width, walkable } = buildGrid(asRecorded(), open)
    const marks = walkable.map((w) => (w ? 'o' : 'x')).join('')
    const rows = marks.match(new RegExp(`.{${width}}`, 'g'))!
    // Sections added since then lie to the right or below, and are closed here.
    const size = expected[0].length
    expect(rows.slice(0, expected.length).map((r) => r.slice(0, size))).toEqual(expected)
    expect(rows.map((r, y) => (y < expected.length ? r.slice(size) : r)).join('')).not.toContain('o')
  })
})

describe('the bathroom corners', () => {
  it('take only their own floor, two tiles in each room, and nothing else that could be walked on', () => {
    const open = ['wing', 'east', 'restaurant']
    const before = buildGrid(asRecorded(), open)
    const now = buildGrid(loadGroundHotel(), open)
    const taken = before.walkable.flatMap((w, i) => (w && !now.walkable[i] ? [`${i % before.width},${Math.floor(i / before.width)}`] : []))
    const baths = loadGroundHotel().facilities.filter((f) => f.partnerTask)
    const theirs = baths.flatMap(({ at }) => [`${at.x},${at.y}`, `${at.x},${at.y + 1}`])
    expect(baths).toHaveLength(8)
    expect(taken.sort()).toEqual(theirs.sort())
  })
})

describe('the hotel map', () => describeSections(loadHarborHouse()))
