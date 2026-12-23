/**
 * Riding between levels. A rider waits on the stop with `step` set to the stop it is going to, and
 * `lift.<actorId>` holds the tick the ride ends, because the shape of a save may not change.
 */
import { levelAt, liftLinks } from '../content/levels'
import type { Pack } from '../content/schema'
import { MAIN, mapSize } from '../content/sections'
import { sameTile, tileCentre, tileOf } from '../core/grid'
import type { Actor, Command, RejectReason, Tile, World } from '../core/types'
import { player, type Ctx } from './context'
import { release } from './tasks'

export const RIDE_TICKS = 30
const RIDE = 'lift.'
/** The level a worker is tied to, plus one: counters are never negative. */
const HOME = 'level.'

export const riding = (world: World, a: Actor): boolean => `${RIDE}${a.id}` in world.counters

/** Only a lift takes somebody further than the next tile, and levels never touch. */
export const isRide = (from: Tile, to: Tile): boolean => Math.abs(to.x - from.x) > 1 || Math.abs(to.y - from.y) > 1

export function startRide(world: World, a: Actor, to: Tile): void {
  a.step = to
  world.counters[`${RIDE}${a.id}`] = world.tick + RIDE_TICKS
}

const rideIds = (world: World): string[] =>
  Object.keys(world.counters).filter((c) => c.startsWith(RIDE)).map((c) => c.slice(RIDE.length))

/** Puts down everybody whose ride has ended. */
export function updateRides({ world, pack }: Ctx): void {
  if (pack.map.lifts.length === 0) return
  for (const id of rideIds(world)) {
    if (world.tick < world.counters[RIDE + id]) continue
    const a = world.actors.find((x) => x.id === id)
    delete world.counters[RIDE + id]
    if (!a?.step) continue
    a.pos = tileCentre(a.step)
    a.step = null
  }
}

/** Forgets what was kept about somebody who has gone. */
export function forgetRider(world: World, actorId: string): void {
  delete world.counters[RIDE + actorId]
  delete world.counters[HOME + actorId]
}

export function tieToLevel(world: World, actorId: string, level: number | undefined): void {
  if (level !== undefined) world.counters[HOME + actorId] = level + 1
}

/** Whether this worker may take a job there. */
export function worksThere(world: World, pack: Pack, a: Actor, spot: Tile): boolean {
  const home = world.counters[HOME + a.id]
  return home === undefined || levelAt(pack, spot) === home - 1
}

export interface LiftChoice {
  liftId: string
  level: number
}

const isOpen = (world: World, section: string) => section === MAIN || world.zones.includes(section)

/** Where the player could ride to from where they stand, the lowest first. */
export function liftChoices(world: World, pack: Pack): LiftChoice[] {
  if (pack.map.lifts.length === 0) return []
  const me = player(world)
  if (riding(world, me)) return []
  const here = tileOf(me.pos)
  return pack.map.lifts.flatMap(({ id, stops }) => {
    const open = stops.filter((s) => isOpen(world, s.section))
    if (!open.some((s) => sameTile(s.tile, here))) return []
    return open
      .filter((s) => !sameTile(s.tile, here))
      .map((s) => ({ liftId: id, level: s.level }))
      .sort((a, b) => a.level - b.level)
  })
}

export function ride(ctx: Ctx, { liftId, level }: Extract<Command, { type: 'ride' }>): RejectReason | null {
  const { world, pack } = ctx
  const me = player(world)
  const stops = pack.map.lifts.find((l) => l.id === liftId)?.stops ?? []
  const to = stops.find((s) => s.level === level)
  const here = tileOf(me.pos)
  if (!to || riding(world, me) || sameTile(to.tile, here) || !stops.some((s) => sameTile(s.tile, here))) return 'unknown'
  if (!isOpen(world, to.section)) return 'locked'
  // Choosing a level is leaving whatever was about to be done here.
  release(ctx, me)
  me.pos = tileCentre(here)
  startRide(world, me, to.tile)
  return null
}

/** Whether a saved ride goes from the stop the rider stands on to another, and ends soon. */
function soundRide(world: World, pack: Pack, id: string): boolean {
  const a = world.actors.find((x) => x.id === id)
  const left = (world.counters[RIDE + id] ?? -1) - world.tick
  if (!a?.step || left < 0 || left > RIDE_TICKS) return false
  const { width } = mapSize(pack)
  const from = tileOf(a.pos)
  const stops = liftLinks(pack, world.zones).get(from.y * width + from.x) ?? []
  return stops.includes(a.step.y * width + a.step.x)
}

const tiedWorker = (world: World, id: string): boolean => world.actors.some((a) => a.id === id && a.kind === 'worker')

const badTies = (world: World): string[] =>
  Object.keys(world.counters).filter(
    (c) => c.startsWith(HOME) && (world.counters[c] < 1 || !tiedWorker(world, c.slice(HOME.length))),
  )

/** Drops rides and ties that make no sense, so a loaded save cannot strand anybody. */
export function repairLifts(saved: World, pack: Pack): World {
  const jumps = (a: Actor) => a.step !== null && isRide(tileOf(a.pos), a.step) && !soundRide(saved, pack, a.id)
  const lost = [...rideIds(saved).filter((id) => !soundRide(saved, pack, id)).map((id) => RIDE + id), ...badTies(saved)]
  if (lost.length === 0 && !saved.actors.some(jumps)) return saved
  const counters = Object.fromEntries(Object.entries(saved.counters).filter(([c]) => !lost.includes(c)))
  const stranded = (a: Actor) => jumps(a) || lost.includes(RIDE + a.id)
  return { ...saved, counters, actors: saved.actors.map((a) => (stranded(a) ? { ...a, step: null, dest: null } : a)) }
}

export function badRides(world: World, pack: Pack): string[] {
  return [
    ...rideIds(world)
      .filter((id) => !soundRide(world, pack, id))
      .map((id) => `${RIDE}${id} is not a ride between two stops`),
    ...badTies(world).map((c) => `${c} belongs to no worker`),
  ]
}
