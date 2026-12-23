/**
 * The beds. Each has the same footprint and the same height of mattress, so a sleeping guest lies right
 * in all of them: head at the far end, and nothing above the pillow that would hide a face.
 */
import type { Mesh } from 'three'
import { ball, box, fuseParts, type PropBuilder } from '../../../engines/business-sim'
import { BRASS, LINEN, TIMBER, TIMBER_DARK } from './palette'
import { canopy, car, cloud, cover, flower, mattress, ship, type BedShape } from './bedShapes'

const classic: BedShape = {
  frame: () => [box(TIMBER, [0.92, 0.28, 1.88]), mattress(), box(TIMBER_DARK, [0.94, 0.85, 0.1], [0, 0, -0.94])],
  made: cover,
}

/** Blankets thrown about, and a lost sock. */
const messy = (main: string): Mesh[] => {
  const blanket = box(main, [0.7, 0.16, 0.6], [0.16, 0.42, 0.42])
  blanket.rotation.y = 0.5
  const pillow = box(LINEN, [0.5, 0.13, 0.28], [-0.2, 0.44, -0.3])
  pillow.rotation.y = -0.7
  return [blanket, pillow, ball('#e2725b', 0.12, [0.32, 0.08, 0.88], 0.6)]
}

const shapes: Record<string, BedShape> = { classic, canopy, car, cloud, ship, flower }

export const bedOf =
  (id: string, main: string, trim: string = BRASS): PropBuilder =>
  ({ w, h }) => {
    const shape = shapes[id] ?? classic
    const { object, show } = fuseParts(shape.frame(main, trim), { made: shape.made(main, trim), messy: messy(main) })
    // A place turned sideways has its pillow to the left.
    if (w > h) object.rotation.y = Math.PI / 2
    const look = (slots: readonly string[]) => {
      const untidy = slots.includes('blocked')
      show({ made: !untidy, messy: untidy })
    }
    look([])
    return { object, update: ({ slots }) => look(slots) }
  }
