/** For tests of props: builds one, shows a state, and counts what is drawn. */
import { Mesh } from 'three'
import type { PropBuilder, PropModel } from '../../../engines/business-sim'
import { trianglesOf } from '../../../../tests/packs/describeKit'

type Slot = 'free' | 'reserved' | 'inUse' | 'blocked'
type Signs = Parameters<NonNullable<PropModel['update']>>[2]

export const meshesIn = ({ object }: PropModel): number => {
  let n = 0
  object.traverse((o) => void (o instanceof Mesh && n++))
  return n
}

export const drawnBy = (model: PropModel): number => trianglesOf(model.object as Mesh)

export function show(model: PropModel, slots: Slot[] = [], signs?: Signs): number {
  model.update!({ id: 'prop', unlocked: true, slots, stock: {} }, [], signs)
  return drawnBy(model)
}

export const build = (props: Record<string, PropBuilder>, name: string, w: number, h: number): PropModel =>
  props[name]({ w, h })
