import type { Pack } from '../content/schema'
import type { Visit, World } from '../core/types'

/** Items somebody was brought and is using now: carried to their place since they got it, and then a wait. */
function servedTo(pack: Pack, v: Visit): string[] {
  const { stages } = pack.archetypes.find((a) => a.id === v.archetype)!
  if (v.status !== 'active' || stages[v.stage]?.kind !== 'wait') return []
  const sofar = stages.slice(0, v.stage)
  const here = sofar.slice(sofar.findLastIndex((s) => s.kind === 'reserve') + 1)
  return here.flatMap((s) => {
    const task = s.kind === 'task' && s.at === 'slot' ? pack.tasks.find((t) => t.id === s.task) : undefined
    return task?.needs.filter((n) => n.from === 'hands').map((n) => n.item) ?? []
  })
}

/**
 * What stands in front of the customers at each facility. Worked out from how far each visit has come,
 * so a save needs to know nothing about it.
 */
export function servedAt(pack: Pack, world: World): ReadonlyMap<string, readonly string[]> {
  const served = new Map<string, string[]>()
  for (const v of world.visits) {
    const items = v.slot ? servedTo(pack, v) : []
    if (v.slot && items.length > 0) served.set(v.slot.facilityId, [...(served.get(v.slot.facilityId) ?? []), ...items])
  }
  return served
}
