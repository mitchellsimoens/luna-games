import type { FacilityDef, Pack } from './schema'

/** The jobs of places that need tidying, and of places where something grows. */
export function badOutdoors(pack: Pack): string[] {
  return pack.facilities.flatMap((f) => [
    ...(f.upkeep ? badJob(pack, f, `upkeep of "${f.id}"`, f.upkeep.task) : []),
    ...(f.grows ? badGrows(pack, f, f.grows) : []),
  ])
}

function badGrows(pack: Pack, f: FacilityDef, { steps, again }: NonNullable<FacilityDef['grows']>): string[] {
  const who = `growing at "${f.id}"`
  const jobs = steps.flatMap((s) => badJob(pack, f, who, s.task))
  const lost = again && !steps.some((s) => s.task === again)
  return lost ? [...jobs, `${who} starts over at "${again}", which is none of its steps`] : jobs
}

function badJob(pack: Pack, f: FacilityDef, who: string, taskId: string): string[] {
  const task = pack.tasks.find((t) => t.id === taskId)
  if (!task) return [`${who} uses unknown task "${taskId}"`]
  return task.needs
    .filter((n) => n.from === 'facility' && !f.stock.some((s) => s.item === n.item))
    .map((n) => `${who} uses task "${taskId}", which needs "${n.item}" from a place that does not stock it`)
}
