import type { Tile } from '../core/types'
import type { Decor, Door, Pack } from './schema'

/** The part of the building that is always open. */
export const MAIN = 'main'

/** What a tile is made of. People stay on floor, and customers who drive stay on lane. */
export type Surface = 'floor' | 'lane'
const CHARS: Record<Surface, string> = { floor: '.:', lane: '~' }
export const isSurface = (char: string, surface: Surface): boolean => CHARS[surface].includes(char)

export interface PlanTile extends Readonly<Tile> {
  readonly char: string
  /** Every section that has this tile. More than one only for a shared wall. */
  readonly sections: readonly string[]
}

/** One floor plan. The main section is one too, so every rule below treats all sections alike. */
export interface Plan {
  id: string
  at: Tile
  rows: string[]
  doors: Door[]
}

interface Layout {
  tiles: readonly PlanTile[]
  /** Every door tile, with the sections that have a door there, each named once. */
  doors: ReadonlyArray<{ tile: Tile; sections: readonly string[] }>
  width: number
  height: number
}

export const plansOf = (pack: Pack): Plan[] => [
  { id: MAIN, at: { x: 0, y: 0 }, rows: pack.map.rows, doors: pack.map.doors },
  ...pack.map.sections,
]

/** How problems name a tile. */
export const place = (t: Tile): string => `${t.x},${t.y}`

export const toWorld = (plan: { at: Tile }, t: Tile): Tile => ({ x: plan.at.x + t.x, y: plan.at.y + t.y })

/** The tiles one plan covers, in world coordinates. A space is not part of the section. */
export const tilesOf = (plan: Plan): Array<Tile & { char: string }> =>
  plan.rows.flatMap((row, y) =>
    [...row].flatMap((char, x) => (char === ' ' ? [] : [{ ...toWorld(plan, { x, y }), char }])),
  )

function buildLayout(pack: Pack): Layout {
  const plans = plansOf(pack)
  const width = Math.max(...plans.flatMap((p) => p.rows.map((r) => p.at.x + r.length)))
  const height = Math.max(...plans.map((p) => p.at.y + p.rows.length))
  const tiles = new Map<number, PlanTile & { sections: string[] }>()
  const doors = new Map<number, { tile: Tile; sections: string[] }>()
  for (const plan of plans) {
    for (const { x, y, char } of tilesOf(plan)) {
      const shared = tiles.get(y * width + x)
      if (shared) shared.sections.push(plan.id)
      else tiles.set(y * width + x, { x, y, char, sections: [plan.id] })
    }
    for (const tile of plan.doors.flatMap((d) => d.tiles.map((t) => toWorld(plan, t)))) {
      const met = doors.get(tile.y * width + tile.x)
      if (!met) doors.set(tile.y * width + tile.x, { tile, sections: [plan.id] })
      else if (!met.sections.includes(plan.id)) met.sections.push(plan.id)
    }
  }
  return { tiles: [...tiles.values()], doors: [...doors.values()], width, height }
}

/** A map never changes once loaded, and the walkable grid is rebuilt often. */
const layouts = new WeakMap<Pack['map'], Layout>()

function layoutOf(pack: Pack): Layout {
  const known = layouts.get(pack.map)
  if (known) return known
  const layout = buildLayout(pack)
  layouts.set(pack.map, layout)
  return layout
}

/** Every tile of the building in world coordinates, with shared walls merged. */
export const planTiles = (pack: Pack): readonly PlanTile[] => layoutOf(pack).tiles

export function mapSize(pack: Pack): { width: number; height: number } {
  const { width, height } = layoutOf(pack)
  return { width, height }
}

const openSides = (sections: readonly string[], open: readonly string[]): number =>
  sections.filter((s) => s === MAIN || open.includes(s)).length

/** Door tiles that are floor now, because the sections on both sides are open. */
export const openDoors = (pack: Pack, open: readonly string[]): Tile[] =>
  layoutOf(pack).doors.filter((d) => openSides(d.sections, open) > 1).map((d) => d.tile)

/** Door tiles of an open section that are still wall: the other side is closed, or not there at all. */
export const closedDoors = (pack: Pack, open: readonly string[]): Tile[] =>
  layoutOf(pack).doors.filter((d) => openSides(d.sections, open) === 1).map((d) => d.tile)

/** Door tiles that would lead from the open building into this section. None once it is open itself. */
export const doorsInto = (pack: Pack, sectionId: string, open: readonly string[]): Tile[] =>
  open.includes(sectionId)
    ? []
    : layoutOf(pack).doors.filter((d) => d.sections.includes(sectionId) && openSides(d.sections, open) > 0).map((d) => d.tile)

/** The sections that share a door with this one. */
export function neighbours(pack: Pack, sectionId: string): string[] {
  const met = layoutOf(pack).doors.filter((d) => d.sections.includes(sectionId)).flatMap((d) => d.sections)
  return [...new Set(met)].filter((s) => s !== sectionId)
}

/** The section a tile belongs to. A shared wall counts as the main section's, or else the first listed. */
export const sectionAt = (pack: Pack, t: Tile): string | null =>
  planTiles(pack).find((p) => p.x === t.x && p.y === t.y)?.sections[0] ?? null

/** All decor in world coordinates, with its section. A section's own decor is written relative to its corner. */
export const placedDecor = (pack: Pack): Array<Decor & { section: string }> => [
  ...pack.map.decor.map((d) => ({ ...d, section: MAIN })),
  ...pack.map.sections.flatMap((s) => s.decor.map((d) => ({ ...d, at: toWorld(s, d.at), section: s.id }))),
]
