import { buildGrid } from '../content/packGrid'
import type { ArchetypeDef, FacilityDef, ItemDef, Pack, TaskDef } from '../content/schema'
import type { Surface } from '../content/sections'
import { footKey } from '../core/drivers'
import { distanceField, tileIndex, type Grid } from '../core/grid'
import type { Actor, FacilityState, SimEvent, Task, Tile, Visit, World } from '../core/types'

/** Tiles and routes for the zones that are open now. Rebuilt only when zones change. */
export interface Nav {
  gridFor(zones: readonly string[], surface?: Surface): Grid
  fieldTo(zones: readonly string[], target: Tile, surface?: Surface): number[]
}

/** One surface has a grid and routes of its own, worked out when first asked for. */
function createRoutes(pack: Pack, surface: Surface) {
  let key: string | null = null
  let grid: Grid = { width: 0, height: 0, walkable: [] }
  let fields = new Map<number, number[]>()
  const gridFor = (zones: readonly string[]): Grid => {
    const wanted = zones.join()
    if (wanted !== key) {
      key = wanted
      grid = buildGrid(pack, zones, surface)
      fields = new Map()
    }
    return grid
  }
  const fieldTo = (zones: readonly string[], target: Tile): number[] => {
    const index = tileIndex(gridFor(zones), target)
    let field = fields.get(index)
    if (!field) {
      field = distanceField(grid, target)
      fields.set(index, field)
    }
    return field
  }
  return { gridFor, fieldTo }
}

export function createNav(pack: Pack): Nav {
  const routes = { floor: createRoutes(pack, 'floor'), lane: createRoutes(pack, 'lane') }
  return {
    gridFor: (zones, surface = 'floor') => routes[surface].gridFor(zones),
    fieldTo: (zones, target, surface = 'floor') => routes[surface].fieldTo(zones, target),
  }
}

/** The lane this actor drives on. Undefined for everyone who walks. */
export function laneOf(world: World, pack: Pack, a: Actor): ArchetypeDef['lane'] {
  if (a.kind !== 'customer') return undefined
  const visit = world.visits.find((v) => v.actorId === a.id)
  // Whoever has left the car walks like everybody else.
  if (visit && footKey(visit.id) in world.counters) return undefined
  return pack.archetypes.find((x) => x.id === visit?.archetype)?.lane
}

/** Everything a system needs during one tick. `world` is private to the tick and may be changed. */
export interface Ctx {
  world: World
  pack: Pack
  nav: Nav
  events: SimEvent[]
}

export const newId = (world: World, prefix: string): string => `${prefix}${world.nextId++}`

export function count(world: World, counter: string, by = 1): void {
  world.counters[counter] = (world.counters[counter] ?? 0) + by
}

function must<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`Missing ${what}`)
  return value
}

export const facilityDef = (pack: Pack, id: string): FacilityDef =>
  must(pack.facilities.find((f) => f.id === id), `facility ${id}`)
export const taskDef = (pack: Pack, id: string): TaskDef => must(pack.tasks.find((t) => t.id === id), `task ${id}`)
export const itemDef = (pack: Pack, id: string): ItemDef => must(pack.items.find((i) => i.id === id), `item ${id}`)
export const facility = (world: World, id: string): FacilityState =>
  must(world.facilities.find((f) => f.id === id), `facility ${id}`)
export const actor = (world: World, id: string): Actor => must(world.actors.find((a) => a.id === id), `actor ${id}`)
export const player = (world: World): Actor => must(world.actors.find((a) => a.kind === 'player'), 'player')
export const findTask = (world: World, id: string | null): Task | undefined => world.tasks.find((t) => t.id === id)
export const findVisit = (world: World, id: string | null): Visit | undefined => world.visits.find((v) => v.id === id)
