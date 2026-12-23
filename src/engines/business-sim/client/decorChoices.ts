/** What the sheet offers and does, apart from how it looks. */
import { styleOf } from '../content/layouts'
import type { DecorSpot, Pack } from '../content/schema'
import { tileOf } from '../core/grid'
import type { Command, Tile, World } from '../core/types'
import { player } from '../systems/context'
import { optionState, spotOpen } from '../systems/decor'

export const openSpots = (world: World, pack: Pack): DecorSpot[] =>
  pack.decorating?.spots.filter((s) => spotOpen(world, s)) ?? []

/** Tiles between a tile and an area, 0 inside it. */
const gap = ({ x, y, w, h }: DecorSpot['area'], t: Tile): number =>
  Math.max(x - t.x, 0, t.x - (x + w - 1)) + Math.max(y - t.y, 0, t.y - (y + h - 1))

export const nearestSpot = (world: World, pack: Pack): DecorSpot | undefined => {
  const at = tileOf(player(world).pos)
  return openSpots(world, pack).sort((a, b) => gap(a.area, at) - gap(b.area, at))[0]
}

/** How close the player has to be for a tap to mean decorating. */
const NEAR = 3

export function tappedSpot(world: World, pack: Pack, tile: Tile): DecorSpot | undefined {
  const at = tileOf(player(world).pos)
  return openSpots(world, pack).find((s) => gap(s.area, tile) === 0 && gap(s.area, at) <= NEAR)
}

/** For each part, another of the options already usable, picked by chance. Nothing is bought. */
export function surprise(world: World, pack: Pack, spot: DecorSpot): Command[] {
  return spot.parts.flatMap((partId): Command[] => {
    const part = pack.decorating!.parts.find((p) => p.id === partId)!
    const now = styleOf(world, spot, partId, pack)
    const usable = part.options.map((_o, i) => i).filter((i) => i !== now && optionState(world, pack, partId, i) === 'yours')
    if (usable.length === 0) return []
    return [{ type: 'decorate', spotId: spot.id, partId, option: usable[Math.floor(Math.random() * usable.length)] }]
  })
}
