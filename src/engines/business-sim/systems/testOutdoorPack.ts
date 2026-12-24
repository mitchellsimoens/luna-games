import type { PackInput } from '../content/schema'
import { lanePackInput, testPackInput } from './testPack'

type Facility = PackInput['facilities'][number]

/** A growing place: planted once, then watered again after each bloom. */
export const plot = (id: string, x: number, y: number): Facility => ({
  id, label: 'Plot', icon: 'L', prop: 'box', at: { x, y }, work: { x, y: y - 1 },
  grows: { steps: [{ task: 'plant', ticks: 60 }, { task: 'water', ticks: 80 }], bonus: 20, lasts: 200 },
})

/** Adds the three jobs, taught to the player and the helper. */
function withJobs(base: PackInput): PackInput {
  const skills = ['tidy', 'garden', 'park']
  return {
    ...base,
    player: { ...base.player, skills: [...base.player.skills, ...skills] },
    roles: base.roles!.map((r) => ({ ...r, skills: [...r.skills, ...skills] })),
    tasks: [
      ...base.tasks,
      { id: 'skim', label: 'Skim', icon: 'K', skill: 'tidy', ticks: 20, priority: 3 },
      { id: 'plant', label: 'Plant', icon: 'P', skill: 'garden', ticks: 20, priority: 2 },
      { id: 'water', label: 'Water', icon: 'W', skill: 'garden', ticks: 10, priority: 2 },
      { id: 'park', label: 'Park', icon: 'C', skill: 'park', ticks: 30, priority: 3 },
    ],
  }
}

/** The test business with a first bay that needs skimming, and one plot. */
export function outdoorPackInput(base: PackInput = testPackInput()): PackInput {
  const input = withJobs(base)
  return {
    ...input,
    facilities: [
      ...input.facilities.map((f) => (f.id === 'bay1' ? { ...f, upkeep: { task: 'skim', everyTicks: 200, closes: true } } : f)),
      plot('plot', 6, 6),
    ],
  }
}

/** Where the lane is, and the tile beside the kerb place where riders get out. */
export const KERB_PLACE = { x: 8, y: 11 }
export const KERB_STEP = { x: 8, y: 10 }

/**
 * The lane business where riders leave the car at the kerb, have it parked, then stay in a bay like
 * everybody who walks in.
 */
export function kerbPackInput(): PackInput {
  const base = withJobs(lanePackInput())
  const [stayer, rider] = base.archetypes
  return {
    ...base,
    map: {
      ...base.map,
      sections: base.map.sections!.map((s) =>
        s.id === 'side' ? { ...s, rows: ['##########', '#........#', '#........#', '########.#', '~~~~~~~~~~~~'] } : s,
      ),
    },
    facilities: base.facilities.map((f) =>
      f.id === 'window' ? { ...f, at: { x: 7, y: 10 }, work: { x: 8, y: 9 }, slots: [KERB_PLACE], unlocked: false } : f,
    ),
    archetypes: [
      stayer,
      {
        ...rider,
        stages: [
          { id: 'line', kind: 'queue', queue: 'lane', patient: true },
          { id: 'book', kind: 'reserve', tag: 'window' },
          { id: 'pullUp', kind: 'walk' },
          { id: 'out', kind: 'getOut', to: KERB_STEP },
          { id: 'hello', kind: 'task', task: 'greet', at: 'front' },
          { id: 'park', kind: 'release', task: 'park' },
          { id: 'bay', kind: 'reserve', tag: 'bay' },
          { id: 'go', kind: 'walk' },
          { id: 'stay', kind: 'wait', ticks: 100 },
          { id: 'pay', kind: 'settle', amount: 24, reason: 'Stay' },
          { id: 'done', kind: 'release', task: 'reset' },
        ],
      },
    ],
  }
}

/** All three at once. */
export const gardenPackInput = (): PackInput => {
  const input = kerbPackInput()
  return {
    ...input,
    facilities: [
      ...input.facilities.map((f) => (f.id === 'bay1' ? { ...f, upkeep: { task: 'skim', everyTicks: 300, closes: true } } : f)),
      plot('plot', 6, 6),
    ],
  }
}
