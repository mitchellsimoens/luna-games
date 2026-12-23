import { TILE, type Point, type Tile } from './types'

export interface Grid {
  width: number
  height: number
  walkable: boolean[]
  /** Tiles joined to tiles far away, as by a lift. Both ends are listed. */
  links?: ReadonlyMap<number, readonly number[]>
}

export const tileIndex = (grid: Grid, t: Tile): number => t.y * grid.width + t.x

export function isWalkable(grid: Grid, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < grid.width && y < grid.height && grid.walkable[y * grid.width + x]
}

export const tileCentre = (t: Tile): Point => ({ x: t.x * TILE + TILE / 2, y: t.y * TILE + TILE / 2 })
export const tileOf = (p: Point): Tile => ({ x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) })
export const sameTile = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y

export function distanceSquared(a: Point, b: Point): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return dx * dx + dy * dy
}

const STRAIGHT = 10
const DIAGONAL = 14
/** Taking a link costs as much as walking this far. */
const LINK = 6 * STRAIGHT
/** Fixed order: this is what breaks ties between equally short routes. */
const NEIGHBOURS: ReadonlyArray<readonly [number, number, number]> = [
  [0, -1, STRAIGHT],
  [1, 0, STRAIGHT],
  [0, 1, STRAIGHT],
  [-1, 0, STRAIGHT],
  [1, -1, DIAGONAL],
  [1, 1, DIAGONAL],
  [-1, 1, DIAGONAL],
  [-1, -1, DIAGONAL],
]

function canStep(grid: Grid, x: number, y: number, dx: number, dy: number): boolean {
  if (!isWalkable(grid, x + dx, y + dy)) return false
  // No squeezing diagonally past a corner.
  return dx === 0 || dy === 0 || (isWalkable(grid, x + dx, y) && isWalkable(grid, x, y + dy))
}

/** Walking cost from every tile to `target` (10 per tile), or -1 where there is no route. */
export function distanceField(grid: Grid, target: Tile): number[] {
  const dist = new Array<number>(grid.width * grid.height).fill(-1)
  if (!isWalkable(grid, target.x, target.y)) return dist
  // Costs are small whole numbers, so buckets replace a priority queue.
  const buckets: number[][] = [[tileIndex(grid, target)]]
  dist[tileIndex(grid, target)] = 0
  for (let cost = 0; cost < buckets.length; cost++) {
    for (const index of buckets[cost] ?? []) {
      if (dist[index] !== cost) continue
      const x = index % grid.width
      const y = Math.floor(index / grid.width)
      const reach = (next: number, total: number) => {
        if (dist[next] !== -1 && dist[next] <= total) return
        dist[next] = total
        ;(buckets[total] ??= []).push(next)
      }
      for (const [dx, dy, step] of NEIGHBOURS)
        if (canStep(grid, x, y, dx, dy)) reach((y + dy) * grid.width + x + dx, cost + step)
      for (const far of grid.links?.get(index) ?? []) reach(far, cost + LINK)
    }
  }
  return dist
}

/** The next tile on a shortest route, or null when already there or unreachable. */
export function nextTile(grid: Grid, field: readonly number[], from: Tile): Tile | null {
  const here = isWalkable(grid, from.x, from.y) ? field[tileIndex(grid, from)] : -1
  if (here <= 0) return null
  let best: Tile | null = null
  let bestCost = Infinity
  for (const [dx, dy, step] of NEIGHBOURS) {
    if (!canStep(grid, from.x, from.y, dx, dy)) continue
    const d = field[(from.y + dy) * grid.width + from.x + dx]
    if (d >= 0 && d + step < bestCost) {
      bestCost = d + step
      best = { x: from.x + dx, y: from.y + dy }
    }
  }
  // Walking wins a tie, so nobody takes a ride they did not need.
  for (const far of grid.links?.get(tileIndex(grid, from)) ?? []) {
    const d = field[far]
    if (d >= 0 && d + LINK < bestCost) {
      bestCost = d + LINK
      best = { x: far % grid.width, y: Math.floor(far / grid.width) }
    }
  }
  return best
}
