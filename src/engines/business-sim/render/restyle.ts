/** What the chosen options look like: colours for props, floors and the insides of walls. */
import { effectivePack, partOf, styleOf } from '../content/layouts'
import { plannedSections } from '../content/plans'
import { MAIN, planTiles } from '../content/sections'
import type { Decor, DecorSpot, Pack } from '../content/schema'
import type { Tile, World } from '../core/types'
import type { PropPaint } from './kit'

const inArea = ({ area }: DecorSpot, t: Tile): boolean =>
  t.x >= area.x && t.y >= area.y && t.x < area.x + area.w && t.y < area.y + area.h

/** The option in use for one kind of part, unless it is the first, which looks as the game always has. */
function chosen(pack: Pack, world: World, spot: DecorSpot, paints: 'floor' | 'walls' | 'prop', prop?: string): PropPaint | undefined {
  let found: PropPaint | undefined
  for (const id of spot.parts) {
    const part = partOf(pack, id)
    if (part?.paints !== paints || (part.props && !part.props.includes(prop ?? ''))) continue
    const index = styleOf(world, spot, id, pack)
    if (index > 0) found = { option: part.options[index].id, colors: part.options[index].colors }
  }
  return found
}

/** `prop` is the name before any layout changed it, which is what a part asks for. */
export function propPaint(pack: Pack, world: World, facilityId: string, prop?: string): PropPaint | undefined {
  const spot = pack.decorating?.spots.find((s) => s.facilities.includes(facilityId))
  if (!spot) return undefined
  return chosen(pack, world, spot, 'prop', prop ?? pack.facilities.find((f) => f.id === facilityId)?.prop)
}

/** Decor standing in a spot is painted only when a part asks for it by name. */
export function decorPaint(pack: Pack, world: World, decor: Decor): PropPaint | undefined {
  const spot = pack.decorating?.spots.find((s) => inArea(s, decor.at))
  if (!spot || !spot.parts.some((id) => partOf(pack, id)?.props?.includes(decor.prop))) return undefined
  return chosen(pack, world, spot, 'prop', decor.prop)
}

export interface WallFace {
  /** The floor tile it is seen from, and which way the wall lies. */
  tile: Tile
  side: Tile
  colors: readonly string[]
}

export interface Surfaces {
  /** Changes whenever the picture does. */
  key: string
  /** By "x,y". */
  floors: ReadonlyMap<string, readonly string[]>
  walls: readonly WallFace[]
}

export const NO_SURFACES: Surfaces = { key: '', floors: new Map(), walls: [] }

const SIDES: readonly Tile[] = [{ x: 0, y: -1 }, { x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }]

export function decorSurfaces(pack: Pack, world: World): Surfaces {
  const spots = pack.decorating?.spots ?? []
  if (spots.length === 0) return NO_SURFACES
  const tiles = new Map(planTiles(pack).map((t) => [`${t.x},${t.y}`, t]))
  const floors = new Map<string, readonly string[]>()
  const walls: WallFace[] = []
  const key: string[] = []
  for (const spot of spots) {
    const floor = chosen(pack, world, spot, 'floor')
    const wall = chosen(pack, world, spot, 'walls')
    if (!floor && !wall) continue
    key.push(`${spot.id}:${floor?.option}:${wall?.option}`)
    for (const [at, t] of tiles) {
      if (!inArea(spot, t) || t.char === '#' || !t.sections.some((s) => s === MAIN || world.zones.includes(s))) continue
      if (floor) floors.set(at, floor.colors)
      if (!wall) continue
      for (const side of SIDES)
        if (tiles.get(`${t.x + side.x},${t.y + side.y}`)?.char === '#') walls.push({ tile: t, side, colors: wall.colors })
    }
  }
  return { key: key.join(), floors, walls }
}

/** Works the surfaces out again only when a choice, a plan or an open section has changed. */
export function surfaceCache(base: Pack): (world: World) => Surfaces {
  let seen: string | null = null
  let map: Pack['map'] | null = null
  let surfaces = NO_SURFACES
  return (world) => {
    if (!base.decorating) return surfaces
    const pack = effectivePack(base, world.counters)
    const key = `${pack.decorating!.spots.map((s) => spotKey(pack, world, s)).join(';')}|${world.zones.join()}`
    if (key !== seen || pack.map !== map) surfaces = decorSurfaces(pack, world)
    seen = key
    map = pack.map
    return surfaces
  }
}

/** The most wall faces any choice could need. A plan may have walls inside an area, so each of its tiles may have four. */
export const mostFaces = (pack: Pack): number => {
  const planned = plannedSections(pack).flatMap((s) => s.plans)
  return (pack.decorating?.spots ?? []).reduce((n, { id, area }) => {
    if (planned.length === 0) return n + 2 * (area.w + area.h)
    const areas = [area, ...planned.flatMap((p) => p.areas?.[id] ?? [])]
    return n + 4 * Math.max(...areas.map((a) => a.w * a.h))
  }, 0)
}

/** Everything a spot has chosen, layout included. A change makes its furniture hop. */
export const spotKey = (pack: Pack, world: World, spot: DecorSpot): string =>
  [...spot.parts.map((id) => styleOf(world, spot, id, pack)), world.counters[`layout.${spot.id}`] ?? 0].join()

const HOP_SECONDS = 0.6

/** A small springy hop: 1 once it is over. */
export const hop = (age: number): number => (age >= HOP_SECONDS ? 1 : 1 - 0.28 * Math.exp(-7 * age) * Math.cos(15 * age))

