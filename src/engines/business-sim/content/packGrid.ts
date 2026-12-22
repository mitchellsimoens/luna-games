import type { Grid } from '../core/grid'
import type { Pack } from './schema'
import { MAIN, mapSize, openDoors, placedDecor, planTiles } from './sections'

const FLOOR = '.:'

/** Which tiles can be walked on with these extra sections open. */
export function buildGrid(pack: Pack, openZones: readonly string[]): Grid {
  const { width, height } = mapSize(pack)
  const walkable = new Array<boolean>(width * height).fill(false)
  const isOpen = (section: string) => section === MAIN || openZones.includes(section)
  for (const { x, y, char, sections } of planTiles(pack))
    if (FLOOR.includes(char) && sections.some(isOpen)) walkable[y * width + x] = true
  for (const { x, y } of openDoors(pack, openZones)) walkable[y * width + x] = true
  // Locked facilities still take up their space, so buying one can never trap anybody.
  const solids = [...pack.facilities, ...placedDecor(pack)].filter((f) => f.solid)
  for (const { at, size } of solids) {
    for (let y = at.y; y < Math.min(at.y + size.h, height); y++)
      for (let x = at.x; x < Math.min(at.x + size.w, width); x++) walkable[y * width + x] = false
  }
  return { width, height, walkable }
}
