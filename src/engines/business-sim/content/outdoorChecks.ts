import type { FacilityDef, Pack } from './schema'

/** The jobs of places that need tidying. */
export function badOutdoors(pack: Pack): string[] {
  return pack.facilities.flatMap((f) => [
    ...(f.upkeep ? badJob(pack, f, `upkeep of "${f.id}"`, f.upkeep.task) : []),
  ])
}

function badJob(pack: Pack, f: FacilityDef, who: string, taskId: string): string[] {
  const task = pack.tasks.find((t) => t.id === taskId)
  if (!task) return [`${who} uses unknown task "${taskId}"`]
  return task.needs
    .filter((n) => n.from === 'facility' && !f.stock.some((s) => s.item === n.item))
    .map((n) => `${who} uses task "${taskId}", which needs "${n.item}" from a place that does not stock it`)
}
