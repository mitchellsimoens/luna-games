/** Levels are floors above each other. Each has tiles of its own, so a tile is on one level only. */
import type { Pack } from './schema'
import { MAIN, mapSize, planTiles } from './sections'

export const levelOfSection = (pack: Pack, id: string): number =>
  pack.map.sections.find((s) => s.id === id)?.level ?? 0

/** Every level that has a section, the ground first. */
export const levelsOf = (pack: Pack): number[] =>
  [...new Set([0, ...pack.map.sections.map((s) => s.level)])].sort((a, b) => a - b)

export const hasLevels = (pack: Pack): boolean => pack.map.sections.some((s) => s.level > 0)

export const levelLabel = (pack: Pack, level: number): string =>
  pack.map.levels.find((l) => l.level === level)?.label ?? ''

/** A map never changes once loaded, and levels are asked about many times a tick. */
const known = new WeakMap<Pack['map'], Map<number, number>>()

function levelsByTile(pack: Pack): Map<number, number> {
  let byTile = known.get(pack.map)
  if (byTile) return byTile
  const { width } = mapSize(pack)
  byTile = new Map(planTiles(pack).map((t) => [t.y * width + t.x, levelOfSection(pack, t.sections[0])]))
  known.set(pack.map, byTile)
  return byTile
}

/** The level a tile is on. Ground for anywhere that is not part of the building. */
export function levelAt(pack: Pack, t: { x: number; y: number }): number {
  if (!hasLevels(pack)) return 0
  return levelsByTile(pack).get(t.y * mapSize(pack).width + t.x) ?? 0
}

/** For each stop of an open section, the other open stops of its lift, as grid indexes. */
export function liftLinks(pack: Pack, open: readonly string[]): Map<number, number[]> {
  const links = new Map<number, number[]>()
  const { width } = mapSize(pack)
  for (const { stops } of pack.map.lifts) {
    const there = stops
      .filter((s) => s.section === MAIN || open.includes(s.section))
      .map((s) => s.tile.y * width + s.tile.x)
    if (there.length < 2) continue
    for (const from of there) links.set(from, [...(links.get(from) ?? []), ...there.filter((to) => to !== from)])
  }
  return links
}
