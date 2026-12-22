import type { Grid } from '../core/grid'
import type { Pack } from './schema'

const FLOOR = '.:'

/** Which tiles can be walked on with these zones open. */
export function buildGrid(pack: Pack, openZones: readonly string[]): Grid {
  const { rows, zones, decor } = pack.map
  const open = FLOOR + zones.filter((z) => openZones.includes(z.id)).map((z) => z.char).join('')
  const width = Math.max(...rows.map((r) => r.length))
  const walkable = rows.flatMap((row) => Array.from({ length: width }, (_, x) => open.includes(row[x] ?? ' ')))
  // Locked facilities still take up their space, so buying one can never trap anybody.
  const solids = [...pack.facilities, ...decor].filter((f) => f.solid)
  for (const { at, size } of solids) {
    for (let y = at.y; y < Math.min(at.y + size.h, rows.length); y++)
      for (let x = at.x; x < Math.min(at.x + size.w, width); x++) walkable[y * width + x] = false
  }
  return { width, height: rows.length, walkable }
}
