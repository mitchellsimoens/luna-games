/**
 * The parking lot: 6×6 squares, cars that only drive forwards and back, and one way out on the
 * right of the third row. A lot is written as 36 characters, row by row: `.` is free, `A` is the
 * car that wants out, every other letter is one car.
 */

export const SIZE = 6
export const EXIT_ROW = 2

export interface Car {
  /** Its left or top square. */
  x: number
  y: number
  length: number
  across: boolean
}

/** The first car is the one that wants out. */
export type Lot = readonly Car[]

export interface Move {
  car: number
  /** Squares to the right or down; negative for left or up. */
  by: number
}

const FREE = '.'

export const squaresOf = ({ x, y, length, across }: Car): number[] =>
  Array.from({ length }, (_, i) => (across ? y * SIZE + x + i : (y + i) * SIZE + x))

/** Reads a lot, or null when it is not a proper one. */
export function readLot(text: string): Lot | null {
  if (text.length !== SIZE * SIZE) return null
  const letters = [...new Set(text)].filter((c) => c !== FREE).sort()
  if (letters[0] !== 'A') return null
  const cars = letters.map((letter): Car | null => {
    const squares = [...text].flatMap((c, i) => (c === letter ? [i] : []))
    const car: Car = { x: squares[0] % SIZE, y: Math.floor(squares[0] / SIZE), length: squares.length, across: squares[1] === squares[0] + 1 }
    const fits = car.length >= 2 && car.length <= 3 && (car.across ? car.x : car.y) + car.length <= SIZE
    return fits && squaresOf(car).every((s, i) => s === squares[i]) ? car : null
  })
  const lot = cars.filter((c) => c !== null)
  return lot.length === cars.length && lot[0].across && lot[0].y === EXIT_ROW ? lot : null
}

export function writeLot(lot: Lot): string {
  const text = Array<string>(SIZE * SIZE).fill(FREE)
  lot.forEach((car, i) => squaresOf(car).forEach((s) => (text[s] = String.fromCharCode(65 + i))))
  return text.join('')
}

/** How far a car can go each way before it bumps into something. */
export function reach(lot: Lot, index: number): { back: number; forward: number } {
  const taken = new Set(lot.flatMap((car, i) => (i === index ? [] : squaresOf(car))))
  const { x, y, length, across } = lot[index]
  const at = across ? x : y
  const free = (place: number) => place >= 0 && place < SIZE && !taken.has(across ? y * SIZE + place : place * SIZE + x)
  let back = 0
  while (free(at - back - 1)) back++
  let forward = 0
  while (free(at + length + forward)) forward++
  return { back, forward }
}

/** The lot after a move, or null when something is in the way. */
export function drive(lot: Lot, { car, by }: Move): Lot | null {
  if (!lot[car] || !Number.isInteger(by) || by === 0) return null
  const { back, forward } = reach(lot, car)
  if (by < -back || by > forward) return null
  return lot.map((c, i) => (i !== car ? c : c.across ? { ...c, x: c.x + by } : { ...c, y: c.y + by }))
}

/** Nothing is left between the first car and the way out. */
export const isOut = (lot: Lot): boolean => lot[0].x + lot[0].length === SIZE
