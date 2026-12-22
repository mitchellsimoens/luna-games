import { expect, it } from 'vitest'
import { ownableSections } from '../../src/engines/business-sim/content/sectionChecks'
import { distanceField } from '../../src/engines/business-sim/core/grid'
import { buildGrid, type Pack } from '../../src/engines/business-sim/headless'

/** The pack checks settle each spot once, which is only right while this holds for the real maps too. */
export function describeSections(pack: Pack): void {
  it('never loses a reachable tile by opening one more section', () => {
    const sets = ownableSections(pack).map((open) => ({
      open,
      reached: distanceField(buildGrid(pack, open), pack.map.entrance).map((d) => d >= 0),
    }))
    expect(sets[0].reached).toContain(true)
    for (const small of sets)
      for (const large of sets.filter((s) => small.open.every((id) => s.open.includes(id))))
        expect(small.reached.flatMap((r, tile) => (r && !large.reached[tile] ? [tile] : []))).toEqual([])
  })
}
