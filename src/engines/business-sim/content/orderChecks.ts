import { waysOn } from './journeyChecks'
import type { ArchetypeDef, Pack, Stage } from './schema'

type Order = Extract<Stage, { kind: 'order' }>

/** Every item some order can ask for. */
export const orderable = (pack: Pack): string[] => [
  ...new Set(pack.archetypes.flatMap((a) => a.stages.flatMap((s) => (s.kind === 'order' ? s.options.map((o) => o.item) : [])))),
]

/** What made things are counted under. Only a business with work done by hand ever moves these. */
export const madeCounters = (pack: Pack): string[] =>
  pack.tasks.some((t) => t.handsOn) ? ['made', ...orderable(pack).map((item) => `made.${item}`)] : []

function badOrder(pack: Pack, stage: Order, where: string): string[] {
  const out: string[] = []
  if (stage.min > stage.max) out.push(`${where} asks for at least ${stage.min} but at most ${stage.max}`)
  if (stage.options.every((o) => o.needs)) out.push(`${where} needs one option that is always available`)
  for (const { item, needs } of stage.options) {
    if (!pack.items.some((i) => i.id === item)) out.push(`${where} orders unknown item "${item}"`)
    if (needs && !pack.upgrades.some((u) => u.id === needs)) out.push(`${where} waits for unknown upgrade "${needs}"`)
  }
  return out
}

/** Follows every way through the journey, carrying along what may have been ordered by each stage. */
function badJourneyOrders(pack: Pack, { id, stages }: ArchetypeDef): string[] {
  const ordered = stages.map(() => new Set<string>())
  return stages.flatMap((stage, i) => {
    const where = `customer "${id}" stage "${stage.id}"`
    const here = stage.kind === 'order' ? [...ordered[i], ...stage.options.map((o) => o.item)] : [...ordered[i]]
    // Jumps that lead nowhere or backward are reported elsewhere.
    for (const { to } of waysOn(stages, i)) if (to > i) here.forEach((item) => ordered[to]?.add(item))
    if (stage.kind === 'order') return badOrder(pack, stage, where)
    if (stage.kind !== 'settle') return []
    return Object.keys(stage.prices)
      .filter((item) => !ordered[i].has(item))
      .map((item) => `${where} prices "${item}", which this customer cannot have ordered`)
  })
}

/** A job done by hand must never be one that only a helper would get round to. */
function badHandsOn(pack: Pack): string[] {
  const byHand = new Set(pack.tasks.filter((t) => t.handsOn).map((t) => t.id))
  const restocks = pack.facilities.flatMap((f) => f.stock.flatMap((s) => (s.restock ? [s.restock.task] : [])))
  const releases = pack.archetypes.flatMap((a) => a.stages.flatMap((s) => (s.kind === 'release' && s.task ? [s.task] : [])))
  const idle = pack.roles.filter((r) => {
    const jobs = pack.tasks.filter((t) => r.skills.includes(t.skill))
    return jobs.length > 0 && jobs.every((t) => t.handsOn)
  })
  return [
    ...[...new Set(restocks)].filter((t) => byHand.has(t)).map((t) => `task "${t}" is hands-on, so it cannot restock`),
    ...[...new Set(releases)].filter((t) => byHand.has(t)).map((t) => `task "${t}" is hands-on, so no "release" can leave it`),
    ...idle.map((r) => `role "${r.id}" only has hands-on jobs`),
  ]
}

export const badOrders = (pack: Pack): string[] => [
  ...pack.archetypes.flatMap((a) => badJourneyOrders(pack, a)),
  ...badHandsOn(pack),
]
