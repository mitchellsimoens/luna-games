import type { PackInput } from '../content/schema'
import { testPackInput } from './testPack'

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

