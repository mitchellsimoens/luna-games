import type { Grid } from '../core/grid'
import { liftLinks } from './levels'
import type { Pack } from './schema'
import { isSurface, MAIN, mapSize, openDoors, placedDecor, planTiles, type Surface } from './sections'

/** Which tiles of one surface can be used with these extra sections open. Opening one only ever adds tiles. */
export function buildGrid(pack: Pack, openZones: readonly string[], surface: Surface = 'floor'): Grid {
  const { width, height } = mapSize(pack)
  const walkable = new Array<boolean>(width * height).fill(false)
  const isOpen = (section: string) => section === MAIN || openZones.includes(section)
  for (const { x, y, char, sections } of planTiles(pack))
    if (isSurface(char, surface) && sections.some(isOpen)) walkable[y * width + x] = true
  if (surface === 'floor') for (const { x, y } of openDoors(pack, openZones)) walkable[y * width + x] = true
  // Locked facilities still take up their space, so buying one can never trap anybody.
  const solids = [...pack.facilities, ...placedDecor(pack)].filter((f) => f.solid)
  for (const { at, size } of solids) {
    for (let y = at.y; y < Math.min(at.y + size.h, height); y++)
      for (let x = at.x; x < Math.min(at.x + size.w, width); x++) walkable[y * width + x] = false
  }
  // Lifts are for people on foot.
  const links = surface === 'floor' ? liftLinks(pack, openZones) : undefined
  return links?.size ? { width, height, walkable, links } : { width, height, walkable }
}
