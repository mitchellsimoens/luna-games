import { sameTile } from '../core/grid'
import type { Tile } from '../core/types'
import { drivesTo, split } from './getOut'
import { waysOn } from './journeyChecks'
import type { ArchetypeDef, Pack } from './schema'
import { isSurface, place, plansOf, tilesOf } from './sections'

/** Stages a driver can reach while the car has not yet got to the place it holds. */
function notThere({ stages }: ArchetypeDef): ReadonlySet<number> {
  const away = new Set<number>()
  stages.forEach((stage, i) => {
    const still = stage.kind === 'reserve' || (away.has(i) && stage.kind !== 'walk')
    if (still) for (const { to } of waysOn(stages, i)) away.add(to)
  })
  return away
}

/** Where a customer can get out, and whether everything on the way there and after it makes sense. */
export function badGetOut(pack: Pack): string[] {
  const floor = plansOf(pack).flatMap(tilesOf).filter((t) => isSurface(t.char, 'floor'))
  return pack.archetypes.flatMap((a) => {
    const where = (stage: string) => `customer "${a.id}" stage "${stage}"`
    const { driving, walking } = split(a)
    const away = notThere(a)
    const places = pack.facilities.filter((f) => drivesTo(a, f)).flatMap((f) => f.slots)
    return a.stages.flatMap((stage, i) => {
      if (stage.kind === 'getOut' && !a.lane) return [`${where(stage.id)} gets out, but does not come on a lane`]
      if (stage.kind === 'getOut' && walking.has(i)) return [`${where(stage.id)} gets out when already on foot`]
      if (a.lane && driving.has(i) && walking.has(i)) return [`${where(stage.id)} can be reached both in the car and on foot`]
      if (stage.kind !== 'getOut') return []
      if (away.has(i)) return [`${where(stage.id)} gets out before the car has reached its place: walk there first`]
      return badStep(stage.to, places, floor).map((problem) => `${where(stage.id)} gets out at ${place(stage.to)}, ${problem}`)
    })
  })
}

function badStep(to: Tile, places: Tile[], floor: Tile[]): string[] {
  if (!floor.some((t) => sameTile(t, to))) return ['which is not floor']
  const far = places.find((s) => Math.abs(s.x - to.x) + Math.abs(s.y - to.y) !== 1)
  return far ? [`which is not next to the place at ${place(far)}`] : []
}

/** Floor tiles somebody gets out onto. Only their section may let floor run along its lane. */
export const kerbSteps = (pack: Pack): Tile[] =>
  pack.archetypes.flatMap((a) => a.stages.flatMap((s) => (s.kind === 'getOut' ? [s.to] : [])))
