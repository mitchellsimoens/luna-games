import type { Pack } from '../src/engines/business-sim/headless'

export type Order = 'sample' | 'sectionsFirst' | 'sectionsLast' | 'sectionsReversed'
export const ORDERS: readonly Order[] = ['sample', 'sectionsFirst', 'sectionsLast', 'sectionsReversed']

const upgradeOf = (pack: Pack, id: string) => {
  const upgrade = pack.upgrades.find((u) => u.id === id)
  if (!upgrade) throw new Error(`${pack.id} does not sell "${id}"`)
  return upgrade
}

/** Everything that must be bought before this upgrade and nothing more, in an order the shop allows. */
export function neededFor(pack: Pack, id: string): string[] {
  const needs = (of: string): string[] => upgradeOf(pack, of).requires.upgrades.flatMap((r) => [...needs(r), r])
  return [...new Set(needs(id))]
}

/** The list without the first of each of these. Later levels of the same upgrade keep their place. */
const without = (list: readonly string[], taken: readonly string[]): string[] =>
  taken.reduce((rest, id) => rest.toSpliced(rest.indexOf(id), 1), [...list])

/**
 * The same shopping list in another order that the shop would allow: nothing comes before what it needs.
 * - `sectionsFirst`: opens every section as early as it can, the cheapest way.
 * - `sectionsReversed`: the same, but starting with the section the list opens last.
 * - `sectionsLast`: buys everything else first, which leaves only what is sold inside a section.
 */
export function inOrder(pack: Pack, list: readonly string[], order: Order): string[] {
  const missing = list.flatMap((id) => neededFor(pack, id)).find((id) => !list.includes(id))
  if (missing) throw new Error(`"${missing}" is needed, but the shopping list does not have it`)
  if (order === 'sample') return [...list]
  const isSection = (id: string) => upgradeOf(pack, id).effects.some((e) => e.kind === 'openZone')
  const sections = list.filter(isSection)
  if (order === 'sectionsLast') {
    const early = list.filter((id) => !isSection(id) && !neededFor(pack, id).some(isSection))
    return [...early, ...sections, ...without(list, [...early, ...sections])]
  }
  const wanted = order === 'sectionsReversed' ? [...sections].reverse() : sections
  const first = [...new Set(wanted.flatMap((id) => [...neededFor(pack, id), id]))]
  return [...first, ...without(list, first)]
}
