import type { Pack } from '../../src/engines/business-sim/headless'

export type Order = 'sample' | 'sectionsFirst' | 'sectionsLast' | 'sectionsReversed'
export const ORDERS: readonly Order[] = ['sample', 'sectionsFirst', 'sectionsLast', 'sectionsReversed']

/**
 * The same shopping list in another order that the shop would allow: nothing comes before what it needs.
 * - `sectionsFirst`: opens every section as early as it can, the cheapest way.
 * - `sectionsReversed`: the same, but starting with the section the list opens last.
 * - `sectionsLast`: buys everything else first, which leaves only what is sold inside a section.
 */
export function inOrder(pack: Pack, list: readonly string[], order: Order): string[] {
  if (order === 'sample') return [...list]
  const upgrade = (id: string) => pack.upgrades.find((u) => u.id === id)!
  const needs = (id: string): string[] => upgrade(id).requires.upgrades.flatMap((r) => [...needs(r), r])
  const isSection = (id: string) => upgrade(id).effects.some((e) => e.kind === 'openZone')
  const sections = list.filter(isSection)
  const early =
    order === 'sectionsLast'
      ? list.filter((id) => !isSection(id) && !needs(id).some(isSection))
      : (order === 'sectionsReversed' ? [...sections].reverse() : sections).flatMap((id) => [...needs(id), id])
  const first = order === 'sectionsLast' ? early : [...new Set(early)]
  // Later levels of the same upgrade keep their place in the list.
  const left = first.reduce((rest, id) => rest.toSpliced(rest.indexOf(id), 1), [...list])
  const sectionsThen = order === 'sectionsLast' ? sections : []
  return [...first, ...sectionsThen, ...left.filter((id) => !sectionsThen.includes(id))]
}
