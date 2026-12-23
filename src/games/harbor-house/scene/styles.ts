/** Furniture that can be chosen. With nothing chosen, or a choice it does not know, it looks as ever. */
import type { PropBuilder } from '../../../engines/business-sim'
import { bathCornerOf, mirrored, tubBath, type Washing } from './bathroom'
import { barrelBath, showerBath } from './bathLooks'
import { bedOf } from './beds'
import { BATH_LOOKS, BED_LOOKS, TABLE_LOOKS, type Look } from './looks'
import { diningTableOf } from './restaurant'
import { tableSets } from './tables'

type Paint = Parameters<PropBuilder>[1]

/** The shape asked for and the two colours to give it. */
function chosen(looks: readonly Look[], paint: Paint): { id: string; main: string; trim: string } {
  const look = looks.find((l) => l.id === paint?.option) ?? looks[0]
  const [main, trim = look.colors[1]] = paint?.colors ?? look.colors
  return { id: look.id, main, trim }
}

const bed: PropBuilder = (size, paint) => {
  const { id, main, trim } = chosen(BED_LOOKS, paint)
  return bedOf(id, main, trim)(size)
}

const washing: Record<string, Washing> = { classic: tubBath, shower: showerBath, barrel: barrelBath }

const bathCorner: PropBuilder = (size, paint) => {
  const { id, main, trim } = chosen(BATH_LOOKS, paint)
  return bathCornerOf(washing[id], main, trim)(size)
}

const diningTable =
  (guest: 1 | -1): PropBuilder =>
  (size, paint) => {
    const { id, main, trim } = chosen(TABLE_LOOKS, paint)
    // The dinner table with no colours chosen is left exactly as it was.
    const furniture = paint ? tableSets[id]?.(main, trim) : undefined
    return diningTableOf(guest, furniture)(size)
  }

export const styleProps: Record<string, PropBuilder> = {
  bed, bathCorner, bathCornerLeft: mirrored(bathCorner), diningTable: diningTable(1), diningTableLeft: diningTable(-1),
}
