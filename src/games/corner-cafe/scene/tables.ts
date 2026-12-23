/** A table with flowers, with the drink somebody is having, or with crumbs and a cup left behind. */
import { ball, cylinder, fuseParts, type PropBuilder } from '../../../engines/business-sim'
import { chosen } from './paint'
import { CREAM, MINT, TERRACOTTA } from './palette'
import { tableShapes } from './tableShapes'

/** A big cup on a saucer with a biscuit, in the middle: whoever drinks it may sit on either side. */
const served = (cup: string, drink: string) => [
  cylinder('#fffdf8', 0.25, 0.03, [0, 0.57, 0.06]),
  cylinder(cup, 0.13, 0.2, [0, 0.6, 0.06], 0.17),
  cylinder(drink, 0.145, 0.012, [0, 0.795, 0.06]),
  ball('#e0a04f', 0.07, [0.2, 0.63, 0.14], 0.6),
]

export const table: PropBuilder = (_size, paint) => {
  const { id, main, trim } = chosen(paint, TERRACOTTA, CREAM)
  const flowers = [cylinder(MINT, 0.06, 0.14, [0, 0.58, 0]), ball('#f2788f', 0.09, [0, 0.8, 0])]
  const mess = [
    cylinder('#fffdf8', 0.09, 0.14, [0.14, 0.58, 0.08]),
    cylinder('#fffdf8', 0.17, 0.02, [-0.13, 0.58, -0.08]),
    ball('#c98a4b', 0.04, [-0.05, 0.6, 0.2]),
    ball('#c98a4b', 0.035, [0.2, 0.6, -0.18]),
  ]
  const seats = (tableShapes[id] ?? tableShapes.classic)(main, trim)
  const { object, show } = fuseParts(seats, { flowers, mess, coffee: served('#fffdf8', '#6b4631'), cocoa: served('#e08f6a', '#fff4e0') })
  return {
    object,
    update({ slots }, items) {
      const used = slots.includes('blocked')
      const [coffee, cocoa] = ['coffee', 'cocoa'].map((drink) => items.includes(drink))
      show({ flowers: !used && !coffee && !cocoa, mess: used, coffee, cocoa })
    },
  }
}
