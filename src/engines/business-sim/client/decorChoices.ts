/** What the sheet offers and does, apart from how it looks. */
import { effectivePack, spotLevel, styleOf } from '../content/layouts'
import { levelAt } from '../content/levels'
import type { DecorSpot, Pack } from '../content/schema'
import { tileOf } from '../core/grid'
import type { Command, Tile, World } from '../core/types'
import { player } from '../systems/context'
import { optionState, partReady, spotOpen } from '../systems/decor'

export const openSpots = (world: World, pack: Pack): DecorSpot[] =>
  pack.decorating?.spots.filter((s) => spotOpen(world, s)) ?? []

/** Tiles between a tile and an area, 0 inside it. */
const gap = ({ x, y, w, h }: DecorSpot['area'], t: Tile): number =>
  Math.max(x - t.x, 0, t.x - (x + w - 1)) + Math.max(y - t.y, 0, t.y - (y + h - 1))

/** The level she is on, which is the one shown when no sheet is open. */
const levelHere = (world: World, pack: Pack) => levelAt(pack, tileOf(player(world).pos))

/** One on her own level before any other. */
export const nearestSpot = (world: World, written: Pack): DecorSpot | undefined => {
  const pack = effectivePack(written, world.counters)
  const at = tileOf(player(world).pos)
  const level = levelHere(world, pack)
  const away = (s: DecorSpot) => (spotLevel(pack, s) === level ? 0 : 1)
  return openSpots(world, pack).sort((a, b) => away(a) - away(b) || gap(a.area, at) - gap(b.area, at))[0]
}

/** How close the player has to be for a tap to mean decorating. */
const NEAR = 3

export function tappedSpot(world: World, written: Pack, tile: Tile): DecorSpot | undefined {
  const pack = effectivePack(written, world.counters)
  const at = tileOf(player(world).pos)
  const level = levelHere(world, pack)
  return openSpots(world, pack).find((s) => spotLevel(pack, s) === level && gap(s.area, tile) === 0 && gap(s.area, at) <= NEAR)
}

/** For each part, another of the options already usable, picked by chance. Nothing is bought. */
export function surprise(world: World, pack: Pack, spot: DecorSpot): Command[] {
  return spot.parts.filter((id) => partReady(world, pack, spot, id)).flatMap((partId): Command[] => {
    const part = pack.decorating!.parts.find((p) => p.id === partId)!
    const now = styleOf(world, spot, partId, pack)
    const usable = part.options.map((_o, i) => i).filter((i) => i !== now && optionState(world, pack, partId, i) === 'yours')
    if (usable.length === 0) return []
    return [{ type: 'decorate', spotId: spot.id, partId, option: usable[Math.floor(Math.random() * usable.length)] }]
  })
}
