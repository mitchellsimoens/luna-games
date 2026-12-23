import { distanceSquared, isWalkable, nextTile, sameTile, tileCentre, tileOf, type Grid } from '../core/grid'
import { REACH, TILE, type Actor, type Point, type Tile } from '../core/types'
import { count, laneOf, type Ctx } from './context'
import { isRide, riding, startRide } from './lifts'
import { moveSpeed } from './stats'

/** Half the width of a steered actor: narrow enough for one-tile doorways. */
const BODY = 280

export function isAt(a: Actor, t: Tile): boolean {
  const c = tileCentre(t)
  return a.pos.x === c.x && a.pos.y === c.y
}

export function canReachFrom(a: Actor, spot: Tile): boolean {
  if (a.kind !== 'player') return isAt(a, spot)
  return distanceSquared(a.pos, tileCentre(spot)) <= REACH * REACH
}

/** Moves along the shortest route to `dest`. Returns false when there is no route. */
export function walk(ctx: Ctx, a: Actor): boolean {
  const { world, pack, nav } = ctx
  if (!a.dest || riding(world, a)) return true
  const surface = laneOf(world, pack, a) ? 'lane' : 'floor'
  const grid = nav.gridFor(world.zones, surface)
  let budget = moveSpeed(world, pack, a)
  while (budget > 0) {
    if (!a.step) {
      const here = tileOf(a.pos)
      if (!isAt(a, here)) a.step = here
      else if (sameTile(here, a.dest)) {
        a.dest = null
        return true
      } else {
        a.step = nextTile(grid, nav.fieldTo(world.zones, a.dest, surface), here)
        if (!a.step) {
          a.dest = null
          return false
        }
        if (isRide(here, a.step)) {
          startRide(world, a, a.step)
          return true
        }
      }
    }
    const target = tileCentre(a.step)
    const dx = target.x - a.pos.x
    const dy = target.y - a.pos.y
    const gap = Math.sqrt(dx * dx + dy * dy)
    if (gap > 0) a.facing = { x: Math.round((dx * TILE) / gap), y: Math.round((dy * TILE) / gap) }
    if (gap <= budget) {
      if (a.kind === 'player') count(world, 'moved')
      a.pos = target
      a.step = null
      budget -= Math.ceil(gap)
    } else {
      a.pos = { x: a.pos.x + Math.round((dx * budget) / gap), y: a.pos.y + Math.round((dy * budget) / gap) }
      budget = 0
    }
  }
  return true
}

/** Whether a steered actor standing here touches nothing solid. */
export function fits(grid: Grid, p: Point): boolean {
  for (const ox of [-BODY, BODY])
    for (const oy of [-BODY, BODY])
      if (!isWalkable(grid, Math.floor((p.x + ox) / TILE), Math.floor((p.y + oy) / TILE))) return false
  return true
}

/** Direct control. Each axis is tried on its own, so the player slides along walls. */
export function steer(ctx: Ctx, a: Actor): void {
  const { x, y } = a.steer
  const length = Math.sqrt(x * x + y * y)
  if (length === 0) return
  const { world, pack, nav } = ctx
  const grid = nav.gridFor(world.zones)
  // Full tilt in any direction is the same speed; a gentle push is slower.
  const speed = (moveSpeed(world, pack, a) * Math.min(length, TILE)) / TILE
  a.facing = { x: Math.round((x * TILE) / length), y: Math.round((y * TILE) / length) }
  const before = tileOf(a.pos)
  const alongX = { x: a.pos.x + Math.round((x * speed) / length), y: a.pos.y }
  if (fits(grid, alongX)) a.pos = alongX
  const alongY = { x: a.pos.x, y: a.pos.y + Math.round((y * speed) / length) }
  if (fits(grid, alongY)) a.pos = alongY
  if (!sameTile(before, tileOf(a.pos))) count(world, 'moved')
}
