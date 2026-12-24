import { isOut, SIZE, type Lot, type Move } from './lot'

/** Every way the cars can stand is one number: the place of each car, as digits. */
const encode = (places: readonly number[]): number => places.reduce((n, p) => n * SIZE + p, 0)
const placesOf = (lot: Lot): number[] => lot.map((c) => (c.across ? c.x : c.y))

/** Calls `visit` with every move from here. `places` is changed while it runs, and put back. */
function eachMove(lot: Lot, places: number[], grid: Uint8Array, visit: (car: number, by: number) => void): void {
  grid.fill(0)
  for (let i = 0; i < lot.length; i++) {
    const { x, y, length, across } = lot[i]
    for (let k = 0; k < length; k++) grid[across ? y * SIZE + places[i] + k : (places[i] + k) * SIZE + x] = 1
  }
  for (let i = 0; i < lot.length; i++) {
    const { x, y, length, across } = lot[i]
    const start = places[i]
    const free = (p: number) => grid[across ? y * SIZE + p : p * SIZE + x] === 0
    for (let p = start - 1; p >= 0 && free(p); p--) {
      places[i] = p
      visit(i, p - start)
    }
    for (let p = start + 1; p + length <= SIZE && free(p + length - 1); p++) {
      places[i] = p
      visit(i, p - start)
    }
    places[i] = start
  }
}

/** A shortest way out, or null when there is none. One move is one car, however far it drives. */
export function solve(lot: Lot): Move[] | null {
  if (isOut(lot)) return []
  const out = SIZE - lot[0].length
  const grid = new Uint8Array(SIZE * SIZE)
  const from = new Map<number, { before: number; move: Move } | null>()
  const first = placesOf(lot)
  const queue: number[][] = [first]
  from.set(encode(first), null)
  for (let head = 0; head < queue.length; head++) {
    const places = queue[head]
    const here = encode(places)
    let done: number | null = null
    eachMove(lot, places, grid, (car, by) => {
      const key = encode(places)
      if (done !== null || from.has(key)) return
      from.set(key, { before: here, move: { car, by } })
      if (car === 0 && places[0] === out) done = key
      else queue.push([...places])
    })
    if (done === null) continue
    const way: Move[] = []
    for (let step = from.get(done); step; step = from.get(step.before)) way.unshift(step.move)
    return way
  }
  return null
}

/** Every way these cars can stand, with the fewest moves to get out from there. Null when there are too many. */
export function distances(lot: Lot, limit: number): { places: number[]; moves: number }[] | null {
  const grid = new Uint8Array(SIZE * SIZE)
  const seen = new Set([encode(placesOf(lot))])
  const all = [placesOf(lot)]
  for (let head = 0; head < all.length; head++) {
    if (all.length > limit) return null
    eachMove(lot, all[head], grid, () => {
      const key = encode(all[head])
      if (seen.has(key)) return
      seen.add(key)
      all.push([...all[head]])
    })
  }
  // Moves can be taken back, so walking away from every way out at once gives the distances.
  const out = SIZE - lot[0].length
  const known = new Set<number>()
  const queue = all.filter((p) => p[0] === out).map((places) => ({ places, moves: 0 }))
  queue.forEach((q) => known.add(encode(q.places)))
  for (let head = 0; head < queue.length; head++) {
    const { places, moves } = queue[head]
    eachMove(lot, places, grid, () => {
      const key = encode(places)
      if (known.has(key)) return
      known.add(key)
      queue.push({ places: [...places], moves: moves + 1 })
    })
  }
  return queue
}
