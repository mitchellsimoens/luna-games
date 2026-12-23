/**
 * Drivers who get out. The car stays where it was, and its place stays taken, until whatever leaving
 * the place asks for has been done.
 */
import type { Pack } from '../content/schema'
import { CAR, carKey, carPlace, footKey, ON_FOOT } from '../core/drivers'
import { tileCentre } from '../core/grid'
import type { Task, Tile, Visit, World } from '../core/types'
import { actor, type Ctx } from './context'

export function getOut({ world }: Ctx, v: Visit, to: Tile): void {
  const a = actor(world, v.actorId)
  a.pos = tileCentre(to)
  a.dest = null
  a.step = null
  world.counters[footKey(v.id)] = 1
  const { facilityId, index } = v.slot!
  world.counters[carKey(facilityId, index)] = a.look + 1
}

/** Call when a place is free again: any car standing there drives off. */
export function driveOff(world: World, facilityId: string, index: number): void {
  delete world.counters[carKey(facilityId, index)]
}

export function parked(world: World, task: Task): void {
  if (task.slotIndex !== null) driveOff(world, task.facilityId, task.slotIndex)
}

/** Marks of drivers who are gone, and cars at places nobody has. */
export function lostDrivers(world: World, pack: Pack): string[] {
  const kept = (c: string): boolean => {
    if (c.startsWith(ON_FOOT)) {
      const v = world.visits.find((x) => footKey(x.id) === c)
      return pack.archetypes.some((a) => a.id === v?.archetype && a.stages.some((s) => s.kind === 'getOut'))
    }
    const { facilityId, index } = carPlace(c)
    const status = world.facilities.find((f) => f.id === facilityId)?.slots[index]
    return status !== undefined && status !== 'free'
  }
  return Object.keys(world.counters).filter((c) => (c.startsWith(ON_FOOT) || c.startsWith(CAR)) && !kept(c))
}
