import type { PackInput } from '../content/schema'
import { testPackInput } from './testPack'

/**
 * The test business with a partner beside each bay: a nook that is used along with the bay and
 * needs its own job afterwards. With `sold`, both are locked until the upgrade is bought.
 */
export function partnerPackInput({ sold = false } = {}): PackInput {
  const base = testPackInput()
  const [stayer] = base.archetypes
  const nook = { label: 'Nook', icon: 'K', prop: 'box', unlocked: !sold, partnerTask: 'tidy' }
  const facilities = base.facilities.map((f) =>
    f.id === 'bay1' ? { ...f, partner: 'nook1' } : f.id === 'bay2' ? { ...f, partner: 'nook2' } : f,
  )
  return {
    ...base,
    facilities: [
      ...facilities,
      { ...nook, id: 'nook1', at: { x: 7, y: 1 }, work: { x: 7, y: 2 }, slots: [{ x: 7, y: 3 }] },
      { ...nook, id: 'nook2', unlocked: false, at: { x: 11, y: 5 }, work: { x: 10, y: 5 }, slots: [{ x: 10, y: 4 }] },
    ],
    tasks: [...base.tasks, { id: 'tidy', label: 'Tidy', icon: 'T', skill: 'reset', ticks: 40, priority: 3 }],
    archetypes: [
      {
        ...stayer,
        stages: stayer.stages.map((s) => (s.kind === 'settle' ? { ...s, extra: { upgrade: 'nooks', amount: 7 } } : s)),
      },
    ],
    upgrades: [
      // Unless the nooks are sold, the second one comes with its bay: its section is closed until then.
      ...base.upgrades!.map((u) =>
        !sold && u.id === 'bay2' ? { ...u, effects: [...u.effects, { kind: 'unlockFacility' as const, facility: 'nook2' }] } : u,
      ),
      {
        id: 'nooks', label: 'Nooks', description: 'A nook for every bay', icon: 'K', costs: [20], requires: { upgrades: ['annex'] },
        effects: [{ kind: 'unlockFacility', facility: 'nook1' }, { kind: 'unlockFacility', facility: 'nook2' }],
      },
    ],
  }
}
