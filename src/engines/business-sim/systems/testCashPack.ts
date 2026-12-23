import type { PackInput } from '../content/schema'
import { testPackInput } from './testPack'

/** The test business where a stay is left behind as money, to be collected and taken to the front. */
export function cashPackInput(base: PackInput = testPackInput()): PackInput {
  return {
    ...base,
    cash: { collect: 'gather', bank: 'stash', till: 'front' },
    player: { ...base.player, skills: [...base.player.skills, 'money'] },
    tasks: [
      ...base.tasks,
      { id: 'gather', label: 'Gather', icon: '$', skill: 'money', ticks: 4, priority: 4 },
      { id: 'stash', label: 'Stash', icon: '$', skill: 'money', ticks: 4, priority: 4 },
    ],
    archetypes: base.archetypes.map((a) => ({
      ...a,
      stages: a.stages.map((s) => (s.kind === 'settle' ? { ...s, leaves: true } : s)),
    })),
  }
}
