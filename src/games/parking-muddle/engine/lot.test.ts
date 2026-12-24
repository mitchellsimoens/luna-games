import { drive, isOut, reach, readLot, writeLot } from './lot'

const TEXT = ['..B...', '..B...', 'AAB...', '......', 'CCC...', '......'].join('')
const LOT = readLot(TEXT)!

it('reads and writes a lot', () => {
  expect(LOT).toEqual([
    { x: 0, y: 2, length: 2, across: true },
    { x: 2, y: 0, length: 3, across: false },
    { x: 0, y: 4, length: 3, across: true },
  ])
  expect(writeLot(LOT)).toBe(TEXT)
})

it.each([
  ['too short', 'AA'],
  ['without the first car', '.'.repeat(36)],
  ['with the first car in the wrong row', 'AA' + '.'.repeat(34)],
  ['with a bent car', ['BB....', 'B.....', 'AA....', '......', '......', '......'].join('')],
  ['with a car in two parts', ['B.B...', '......', 'AA....', '......', '......', '......'].join('')],
  ['with a car around the edge', ['.....B', 'B.....', 'AA....', '......', '......', '......'].join('')],
])('refuses a lot %s', (_, text) => expect(readLot(text)).toBeNull())

it('drives as far as nothing is in the way', () => {
  expect(reach(LOT, 0)).toEqual({ back: 0, forward: 0 })
  expect(reach(LOT, 1)).toEqual({ back: 0, forward: 1 })
  expect(reach(LOT, 2)).toEqual({ back: 0, forward: 3 })
  expect(drive(LOT, { car: 2, by: 3 })?.[2].x).toBe(3)
  for (const by of [0, 4, -1, 0.5, NaN]) expect(drive(LOT, { car: 2, by })).toBeNull()
  expect(drive(LOT, { car: 9, by: 1 })).toBeNull()
})

it('never drives through another car, and knows when the first one is out', () => {
  // The long car across is moved to D-F, so the one in column C can go all the way down.
  const clear = drive(LOT, { car: 2, by: 3 })!
  expect(drive(LOT, { car: 1, by: 3 })).toBeNull()
  const down = drive(clear, { car: 1, by: 3 })!
  expect(isOut(down)).toBe(false)
  expect(isOut(drive(down, { car: 0, by: 4 })!)).toBe(true)
})
