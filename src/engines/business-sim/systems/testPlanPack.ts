import type { PackInput } from '../content/schema'
import { levelPackInput } from './levelPack'

type SectionInput = NonNullable<PackInput['map']['sections']>[number]
type PlanInput = NonNullable<SectionInput['plans']>[number]

const HALL = ['######', '#....#', '#....#', '##.###', '#::::#', '#::::#', '#::::#', '######']
const CORNER = ['######', '###..#', '###..#', '#....#', '#....#', '#....#', '#....#', '######']

/** The other two shapes of an upper level. The lift stop stays at 1,4 in all three. */
export const otherPlans = (bay: string, spot: string): PlanInput[] => [
  {
    id: 'hall', label: 'Two halves', rows: HALL,
    facilities: { [bay]: { at: { x: 4, y: 1 }, work: { x: 4, y: 2 }, slots: [{ x: 3, y: 1 }] } },
    areas: { [spot]: { x: 2, y: 1, w: 3, h: 2 } },
  },
  {
    id: 'corner', label: 'Cosy corner', rows: CORNER,
    facilities: { [bay]: { at: { x: 4, y: 6 }, work: { x: 4, y: 5 }, slots: [{ x: 3, y: 6 }] } },
    areas: { [spot]: { x: 2, y: 5, w: 3, h: 2 } },
  },
]

type SetInput = NonNullable<NonNullable<PackInput['upgrades']>[number]['sets']>

const SETS: SetInput = [
  { id: 'plain', label: 'Plain', colors: ['#dddddd'], parts: {} },
  { id: 'sunny', label: 'Sunny', colors: ['#e8d5a0', '#ffcc00'], parts: { floor: 'sand', walls: 'rose' } },
]

const colors = (a: string) => [a, '#ffffff']
const PARTS = [
  { id: 'floor', label: 'Floor', paints: 'floor' as const, options: [{ id: 'plain', label: 'Plain', colors: colors('#dddddd') }, { id: 'sand', label: 'Sand', colors: colors('#e8d5a0') }] },
  {
    id: 'walls', label: 'Walls', paints: 'walls' as const,
    options: [{ id: 'plain', label: 'Plain', colors: colors('#8899aa') }, { id: 'rose', label: 'Rose', colors: colors('#dd6688') }, { id: 'gold', label: 'Gold', cost: 20, colors: colors('#ddaa22') }],
  },
]

const FLOORS = [
  { section: 'upper', bay: 'bay2', spot: 'loft', x: 14 },
  { section: 'top', bay: 'bay3', spot: 'attic', x: 22 },
  { section: 'sky', bay: 'bay4', spot: 'roof', x: 30 },
]

/** The level test business with a third level, and three shapes and two styles to pick for each. */
export function planPackInput(): PackInput {
  const base = levelPackInput()
  const [helper, shoes, upper, top, runner] = base.upgrades!
  const [lift] = base.map.lifts!
  const [, storey] = base.map.sections!
  const sections = [...base.map.sections!, { ...storey, id: 'sky', label: 'sky', level: 3, at: { x: 30, y: 0 } }]
  const bay4 = { ...base.facilities.find((f) => f.id === 'bay3')!, id: 'bay4', label: 'bay4', at: { x: 32, y: 1 }, work: { x: 32, y: 2 }, slots: [{ x: 33, y: 1 }] }
  const sky = {
    id: 'sky', label: 'Floor 4', description: 'Top', icon: 'U', costs: [40], requires: { upgrades: ['top'] },
    effects: [{ kind: 'openZone' as const, zone: 'sky' }, { kind: 'unlockFacility' as const, facility: 'bay4' }],
  }
  return {
    ...base,
    map: {
      ...base.map,
      sections: sections.map((s) => {
        const floor = FLOORS.find((f) => f.section === s.id)!
        return { ...s, plans: [{ id: 'open', label: 'Open' }, ...otherPlans(floor.bay, floor.spot)] }
      }),
      levels: [...base.map.levels!, { level: 3, label: 'Floor 4' }],
      lifts: [{ ...lift, stops: [...lift.stops, { level: 3, tile: { x: 31, y: 4 }, section: 'sky' }] }],
    },
    facilities: [...base.facilities, bay4],
    upgrades: [helper, shoes, { ...upper, sets: SETS }, { ...top, sets: SETS }, { ...sky, sets: SETS }, runner],
    decorating: {
      spots: FLOORS.map((f) => ({ id: f.spot, label: f.spot, icon: 'N', area: { x: f.x + 2, y: 1, w: 3, h: 2 }, facilities: [f.bay], parts: ['floor', 'walls'] })),
      parts: PARTS,
    },
  }
}
