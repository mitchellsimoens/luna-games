import type { PackInput } from '../content/schema'
import { testPackInput } from './testPack'

type SectionInput = NonNullable<PackInput['map']['sections']>[number]

/** A plain box with no doors: the lift is the only way in. */
const storey = (id: string, level: number, x: number): SectionInput => ({
  id, label: id, icon: 'U', level, at: { x, y: 0 },
  rows: ['######', '#....#', '#....#', '#....#', '#....#', '#....#', '#....#', '######'],
})

const bay = (id: string, x: number) => ({
  id, label: id, icon: 'B', prop: 'box', tags: ['bay'], at: { x, y: 1 }, work: { x, y: 2 }, slots: [{ x: x + 1, y: 1 }], unlocked: false,
})

/**
 * The test business on three levels, joined by one lift. Each upper level is bought after the one
 * below and brings a bay. `runner` is a helper who only works on the middle level.
 */
export function levelPackInput(): PackInput {
  const base = testPackInput()
  const [helper, shoes] = base.upgrades!
  return {
    ...base,
    arrivals: { everyTicks: 80, firstTick: 5, maxCustomers: 8 },
    map: {
      ...base.map,
      doors: [],
      sections: [storey('upper', 1, 14), storey('top', 2, 22)],
      levels: [{ level: 0, label: 'Floor 1' }, { level: 1, label: 'Floor 2' }, { level: 2, label: 'Floor 3' }],
      lifts: [
        {
          id: 'car', label: 'Lift',
          stops: [
            { level: 0, tile: { x: 8, y: 4 }, section: 'main' },
            { level: 1, tile: { x: 15, y: 4 }, section: 'upper' },
            { level: 2, tile: { x: 23, y: 4 }, section: 'top' },
          ],
        },
      ],
    },
    facilities: [...base.facilities.filter((f) => f.id !== 'bay2'), bay('bay2', 16), bay('bay3', 24)],
    upgrades: [
      helper,
      shoes,
      {
        id: 'upper', label: 'Floor 2', description: 'Upstairs', icon: 'U', costs: [40],
        effects: [{ kind: 'openZone', zone: 'upper' }, { kind: 'unlockFacility', facility: 'bay2' }],
      },
      {
        id: 'top', label: 'Floor 3', description: 'Higher still', icon: 'U', costs: [40], requires: { upgrades: ['upper'] },
        effects: [{ kind: 'openZone', zone: 'top' }, { kind: 'unlockFacility', facility: 'bay3' }],
      },
      {
        id: 'runner', label: 'Runner', description: 'Looks after floor 2', icon: 'H', costs: [50], requires: { upgrades: ['upper'] },
        effects: [{ kind: 'hire', role: 'helper', at: { x: 6, y: 5 }, level: 1 }],
      },
    ],
  }
}
