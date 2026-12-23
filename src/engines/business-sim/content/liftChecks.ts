import { sameTile } from '../core/grid'
import { levelOfSection, levelsOf } from './levels'
import type { Pack } from './schema'
import { isSurface, MAIN, mapSize, place, plansOf, planTiles, tilesOf } from './sections'

type Lift = Pack['map']['lifts'][number]

/** Mistakes in how levels are drawn, named and joined. */
export function badLevels(pack: Pack): string[] {
  const names = new Set(pack.map.levels.map((l) => l.level))
  const levels = levelsOf(pack)
  const unnamed = levels.length > 1 ? levels.filter((l) => !names.has(l)).map((l) => `level ${l} has no label`) : []
  const ids = pack.map.lifts.map((l) => l.id)
  const twice = ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `duplicate lift id "${id}"`)
  const hires = pack.upgrades.flatMap((u) =>
    u.effects.flatMap((e) =>
      e.kind === 'hire' && e.level !== undefined && !levels.includes(e.level)
        ? [`upgrade "${u.id}" hires for unknown level ${e.level}`]
        : [],
    ),
  )
  return [...crowdedLevels(pack), ...unnamed, ...twice, ...badStops(pack), ...hires]
}

/** Levels never share or touch tiles, so a position says which level it is on. */
function crowdedLevels(pack: Pack): string[] {
  const { width } = mapSize(pack)
  const at = new Map<number, number>()
  const out = new Set<string>()
  const clash = (a: number, b: number) => out.add(`levels ${Math.min(a, b)} and ${Math.max(a, b)} share or touch tiles`)
  for (const t of planTiles(pack)) {
    const [level, ...others] = t.sections.map((s) => levelOfSection(pack, s))
    for (const other of others) if (other !== level) clash(level, other)
    at.set(t.y * width + t.x, level)
  }
  for (const [index, level] of at)
    for (const step of [1, width - 1, width, width + 1]) {
      // A step over the end of a row lands on the far side of the map, which is no neighbour.
      const next = index + step
      const near = Math.abs((next % width) - (index % width)) <= 1
      const other = near ? at.get(next) : undefined
      if (other !== undefined && other !== level) clash(level, other)
    }
  return [...out]
}

function badStops(pack: Pack): string[] {
  const floors = new Map(
    plansOf(pack).map((p) => [p.id, tilesOf(p).filter((t) => isSurface(t.char, 'floor'))] as const),
  )
  const all: Lift['stops'] = []
  return pack.map.lifts.flatMap((lift) =>
    lift.stops.flatMap((stop, i) => {
      const who = `lift "${lift.id}" stop`
      const floor = floors.get(stop.section)
      const taken = all.some((s) => sameTile(s.tile, stop.tile))
      all.push(stop)
      if (!floor) return [`${who} is in unknown section "${stop.section}"`]
      const out: string[] = []
      const level = stop.section === MAIN ? 0 : levelOfSection(pack, stop.section)
      if (stop.level !== level) out.push(`${who} in "${stop.section}" says level ${stop.level}, but it is on level ${level}`)
      if (!floor.some((t) => sameTile(t, stop.tile))) out.push(`${who} at ${place(stop.tile)} is not floor of "${stop.section}"`)
      if (lift.stops.findIndex((s) => s.level === stop.level) !== i) out.push(`lift "${lift.id}" has two stops on level ${stop.level}`)
      if (taken) out.push(`${who} at ${place(stop.tile)} is where another stop already is`)
      return out
    }),
  )
}
