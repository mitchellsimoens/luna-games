import type { PackInput } from '../content/schema'
import { testPackInput } from './testPack'

/**
 * Customers who order things, and a job only the player does. One gadget or gizmo, up to three,
 * is asked for in line; a bay is reserved, the order is put together by hand, then paid for.
 */
export function orderPackInput(): PackInput {
  const base = testPackInput()
  return {
    ...base,
    player: { ...base.player, skills: [...base.player.skills, 'assemble'] },
    items: [...base.items!, { id: 'gadget', label: 'Gadget', icon: 'g' }, { id: 'gizmo', label: 'Gizmo', icon: 'z' }],
    tasks: [...base.tasks, { id: 'assemble', label: 'Assemble', icon: 'a', skill: 'assemble', ticks: 30, priority: 4, handsOn: true }],
    archetypes: [
      {
        ...base.archetypes[0],
        id: 'orderer',
        stages: [
          { id: 'line', kind: 'queue', queue: 'line' },
          {
            id: 'ask', kind: 'order', min: 1, max: 3,
            options: [{ item: 'gadget', weight: 2 }, { item: 'gizmo', weight: 1, needs: 'extra' }],
          },
          { id: 'book', kind: 'reserve', tag: 'bay' },
          { id: 'go', kind: 'walk' },
          { id: 'build', kind: 'task', task: 'assemble', at: 'bench', patient: true },
          { id: 'pay', kind: 'settle', amount: 5, reason: 'Order', prices: { gadget: 3, gizmo: 4 } },
          { id: 'done', kind: 'release', task: 'reset' },
        ],
      },
    ],
    upgrades: [
      ...base.upgrades!,
      { id: 'extra', label: 'Extra', description: 'More to order', icon: 'x', costs: [20], effects: [{ kind: 'stat', stat: 'arrivals', add: 10 }] },
    ],
    goals: [...base.goals!, { id: 'made', label: 'Make 3', counter: 'made', target: 3 }],
  }
}
