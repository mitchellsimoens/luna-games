/** Which stages of a lane customer happen in the car, and which on foot after getting out. */
import { waysOn } from './journeyChecks'
import type { ArchetypeDef, FacilityDef } from './schema'

/** Stage numbers reached from the start with nobody getting out, and those reached after somebody did. */
export function split({ stages }: ArchetypeDef): { driving: ReadonlySet<number>; walking: ReadonlySet<number> } {
  const driving = new Set([0])
  const walking = new Set<number>()
  // Jumps only go forward, so one pass follows them all.
  stages.forEach((stage, i) => {
    const out = stage.kind === 'getOut'
    for (const { to } of waysOn(stages, i)) {
      if (driving.has(i) && !out) driving.add(to)
      if (walking.has(i) || (driving.has(i) && out)) walking.add(to)
    }
  })
  return { driving, walking }
}

export function driverStages(a: ArchetypeDef): ArchetypeDef['stages'] {
  if (!a.lane) return []
  const { driving } = split(a)
  return a.stages.filter((_s, i) => driving.has(i))
}

export function walkerStages(a: ArchetypeDef): ArchetypeDef['stages'] {
  if (!a.lane) return a.stages
  const { walking } = split(a)
  return a.stages.filter((_s, i) => walking.has(i))
}

const reserves = (stages: ArchetypeDef['stages'], f: FacilityDef) =>
  f.slots.length > 0 && stages.some((s) => s.kind === 'reserve' && f.tags.includes(s.tag))

export const drivesTo = (a: ArchetypeDef, f: FacilityDef): boolean => reserves(driverStages(a), f)
export const walksTo = (a: ArchetypeDef, f: FacilityDef): boolean => reserves(walkerStages(a), f)
