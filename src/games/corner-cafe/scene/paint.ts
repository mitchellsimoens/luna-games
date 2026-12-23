/** What a decorating choice asks a shape to look like. */
import type { Mesh } from 'three'
import type { PropBuilder } from '../../../engines/business-sim'

export type Paint = Parameters<PropBuilder>[1]

/** The shape asked for and its two colours, or `classic` in the colours of today. */
export function chosen(paint: Paint, main: string, trim: string): { id: string; main: string; trim: string } {
  return { id: paint?.option ?? 'classic', main: paint?.colors[0] ?? main, trim: paint?.colors[1] ?? trim }
}

export type Turns = { x?: number; y?: number; z?: number }

export const turned = (part: Mesh, { x = 0, y = 0, z = 0 }: Turns): Mesh => {
  part.rotation.set(x, y, z)
  return part
}
