import type { CSSProperties } from 'react'
import { TILE_SETS, type SetId } from '../content/tiles'

/** Three tiles of a set. */
export function TileSample({ set }: { set: SetId }) {
  const { pictures, top, back } = TILE_SETS[set]
  return pictures.slice(0, 3).map(({ emoji }) => (
    <i key={emoji} className="mg-sample" style={{ '--top': top, '--back': back } as CSSProperties}>{emoji}</i>
  ))
}
