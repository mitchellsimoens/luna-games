import type { Pack, StatId } from '../content/schema'
import { TICKS_PER_SECOND, TILE, type Actor, type World } from '../core/types'

/** Total bonus from every bought upgrade level. Bonuses add up; they never multiply each other. */
export function statBonus(world: World, pack: Pack, stat: StatId): number {
  let total = 0
  for (const u of pack.upgrades) {
    const level = world.levels[u.id] ?? 0
    if (level === 0) continue
    for (const e of u.effects) if (e.kind === 'stat' && e.stat === stat) total += e.add * level
  }
  return total
}

const role = (pack: Pack, a: Actor) => pack.roles.find((r) => r.id === a.role)

export function carryLimit(world: World, pack: Pack, a: Actor): number {
  if (a.kind === 'player') return pack.player.carry + statBonus(world, pack, 'playerCarry')
  if (a.kind === 'worker') return (role(pack, a)?.carry ?? 1) + statBonus(world, pack, 'workerCarry')
  return 0
}

const CUSTOMER_TILES_PER_MINUTE = 130

/** Thousandths of a tile per tick. */
export function moveSpeed(world: World, pack: Pack, a: Actor): number {
  const base =
    a.kind === 'player'
      ? pack.player.tilesPerMinute
      : a.kind === 'worker'
        ? (role(pack, a)?.tilesPerMinute ?? CUSTOMER_TILES_PER_MINUTE)
        : CUSTOMER_TILES_PER_MINUTE
  const bonus =
    a.kind === 'customer' ? 0 : statBonus(world, pack, a.kind === 'player' ? 'playerSpeed' : 'workerSpeed')
  return Math.floor((base * TILE * (100 + bonus)) / (60 * TICKS_PER_SECOND * 100))
}

export const skillsOf = (pack: Pack, a: Actor): readonly string[] =>
  a.kind === 'player' ? pack.player.skills : (role(pack, a)?.skills ?? [])
