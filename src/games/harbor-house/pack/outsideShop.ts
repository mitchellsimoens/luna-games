/** What the outside sells, who it can hire, the goals it brings and what can be decorated out there. */
import type { PackInput } from '../../../engines/business-sim/headless'
import { FLOWER_LOOKS, UMBRELLA_LOOKS } from '../scene/yardLooks'
import { outsidePlaces } from './outside'

type Upgrade = NonNullable<PackInput['upgrades']>[number]
type Decorating = NonNullable<PackInput['decorating']>

const open = (...ids: string[]): Upgrade['effects'] =>
  ids.map((facility) => ({ kind: 'unlockFacility', facility }))

/** A helper for one outdoor job, offered once she has done it a few times herself. */
const hire = (
  id: string,
  label: string,
  icon: string,
  description: string,
  cost: number,
  section: string,
  job: string,
  times: number,
  at: { x: number; y: number },
): Upgrade => ({
  id,
  label,
  icon,
  description,
  costs: [cost],
  requires: { upgrades: [section], counters: { [`task.${job}`]: times } },
  effects: [{ kind: 'hire', role: id, at }],
})

export const outsideUpgrades: Upgrade[] = [
  {
    id: 'garden',
    label: 'Garden',
    icon: '🌷',
    description: 'Plant flowers in front of the hotel. Guests pay more while they bloom.',
    costs: [100],
    requires: { counters: { 'visits.happy': 2 } },
    effects: [
      { kind: 'openZone', zone: 'garden' },
      ...open(...outsidePlaces.filter((f) => f.grows).map((f) => f.id), 'fountain'),
    ],
  },
  hire(
    'gardener',
    'Hire a gardener',
    '🧑‍🌾',
    'Plants, waters and tidies the garden for you.',
    160,
    'garden',
    'waterFlowers',
    6,
    { x: 4, y: 15 },
  ),
  {
    id: 'pool',
    label: 'Swimming pool',
    icon: '🏊',
    description: 'Guests can pay for a swim. Keep the leaves out!',
    costs: [240],
    requires: { upgrades: ['restaurant'] },
    effects: [{ kind: 'openZone', zone: 'pool' }, ...open('pool')],
  },
  hire(
    'poolHelper',
    'Hire a pool helper',
    '🤿',
    'Skims the pool for you.',
    160,
    'pool',
    'skimPool',
    3,
    { x: 19, y: 13 },
  ),
  {
    id: 'entrance',
    label: 'Front drive',
    icon: '🚗',
    description: 'A roof for cars and a spinning door. More guests come!',
    costs: [260],
    requires: { upgrades: ['garden', 'attendant'] },
    effects: [{ kind: 'openZone', zone: 'entrance' }, ...open('kerb', 'frontDoor')],
  },
  hire('valet', 'Hire a valet', '🔑', 'Parks the cars for you.', 160, 'entrance', 'parkCar', 3, {
    x: 5,
    y: 19,
  }),
]

export const outsideRoles: NonNullable<PackInput['roles']> = [
  {
    id: 'gardener',
    label: 'Gardener',
    icon: '🧑‍🌾',
    skills: ['garden'],
    tilesPerMinute: 130,
    carry: 1,
    look: 4,
  },
  {
    id: 'poolHelper',
    label: 'Pool helper',
    icon: '🤿',
    skills: ['pool'],
    tilesPerMinute: 130,
    carry: 1,
    look: 5,
  },
  {
    id: 'valet',
    label: 'Valet',
    icon: '🔑',
    skills: ['valet'],
    tilesPerMinute: 140,
    carry: 1,
    look: 6,
  },
]

export const outsideGoals: NonNullable<PackInput['goals']> = [
  { id: 'garden', label: 'Open the garden', counter: 'buy.garden', target: 1, reward: 20 },
  { id: 'firstBloom', label: 'Grow your first flowers', counter: 'bloomed', target: 1, reward: 30, needs: ['garden'] },
  { id: 'gardener', label: 'Hire a gardener', counter: 'buy.gardener', target: 1, reward: 40, needs: ['garden'] },
  { id: 'blooms10', label: 'Make flower beds bloom 10 times', counter: 'bloomed', target: 10, reward: 80, needs: ['garden'] },
  { id: 'entrance', label: 'Open the front drive', counter: 'buy.entrance', target: 1, reward: 60, needs: ['garden'] },
  { id: 'cars10', label: 'Park 10 cars', counter: 'task.parkCar', target: 10, reward: 80, needs: ['entrance'] },
  { id: 'valet', label: 'Hire a valet', counter: 'buy.valet', target: 1, reward: 40, needs: ['entrance'] },
  { id: 'pool', label: 'Open the swimming pool', counter: 'buy.pool', target: 1, reward: 60, needs: ['restaurant'] },
  { id: 'pool10', label: 'Skim the pool 10 times', counter: 'task.skimPool', target: 10, reward: 80, needs: ['pool'] },
  { id: 'poolHelper', label: 'Hire a pool helper', counter: 'buy.poolHelper', target: 1, reward: 40, needs: ['pool'] },
]

export const outsideEndless: NonNullable<PackInput['endlessGoals']> = [
  {
    id: 'moreBlooms',
    label: 'Make flower beds bloom {n} more times',
    counter: 'bloomed',
    target: 8,
    grow: 4,
    most: 20,
    reward: 60,
    needs: ['garden'],
  },
  {
    id: 'moreSkims',
    label: 'Skim the pool {n} more times',
    counter: 'task.skimPool',
    target: 6,
    grow: 3,
    most: 15,
    reward: 60,
    needs: ['pool'],
  },
  {
    id: 'moreCars',
    label: 'Park {n} more cars',
    counter: 'task.parkCar',
    target: 8,
    grow: 4,
    most: 24,
    reward: 70,
    needs: ['entrance'],
  },
]

export const outsideTips: NonNullable<PackInput['tips']> = [
  {
    id: 'plant',
    text: 'Your garden is ready! Stand by a flower bed to plant it.',
    counter: 'task.plantFlowers',
    until: 1,
    facility: 'bed1',
  },
  {
    id: 'skim',
    text: 'Leaves fall into the pool. Stand beside it to skim them out.',
    counter: 'task.skimPool',
    until: 1,
    facility: 'pool',
  },
  {
    id: 'park',
    text: 'When a car comes, stand beside it to park it.',
    counter: 'task.parkCar',
    until: 1,
    facility: 'kerb',
  },
]

const part = (
  id: string,
  label: string,
  looks: typeof FLOWER_LOOKS,
  fancy: Record<string, { cost?: number; goal?: string }>,
  props: string[],
): Decorating['parts'][number] => ({
  id,
  label,
  paints: 'prop',
  props,
  options: looks.map((l) => ({
    id: l.id,
    label: l.label,
    colors: [...l.colors],
    ...fancy[l.id],
    bonus: fancy[l.id] ? 5 : 0,
  })),
})

export const outsideDecorating: Decorating = {
  spots: [
    {
      id: 'garden',
      label: 'Garden',
      icon: '🌷',
      section: 'garden',
      area: { x: 0, y: 13, w: 8, h: 5 },
      facilities: ['bed1', 'bed2', 'bed3', 'bed4', 'fountain'],
      parts: ['flowers'],
    },
    {
      id: 'pool',
      label: 'Swimming pool',
      icon: '🏊',
      section: 'pool',
      area: { x: 19, y: 12, w: 7, h: 8 },
      facilities: ['pool'],
      parts: ['umbrellas'],
    },
  ],
  parts: [
    part(
      'flowers',
      'Flowers',
      FLOWER_LOOKS,
      { snow: { cost: 90 }, rainbow: { goal: 'blooms10' } },
      ['flowerBed', 'sunflowerBed', 'violetBed', 'daisyBed'],
    ),
    part(
      'umbrellas',
      'Umbrellas',
      UMBRELLA_LOOKS,
      { lemon: { cost: 60 }, rainbow: { goal: 'pool10' } },
      ['parasol'],
    ),
  ],
}
