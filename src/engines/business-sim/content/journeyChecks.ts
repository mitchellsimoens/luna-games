import type { ArchetypeDef, FacilityDef, Pack, Stage, UpgradeDef } from './schema'
import { opens, requirementChain, unlocks } from './sectionChecks'

type Stages = ArchetypeDef['stages']
/** One way on from a stage. `whileFree` is the tag that had a free place when a customer went this way. */
interface Way {
  to: string
  whileFree?: string
}

/** Stages a customer can be found in between ticks. Every other kind is over as soon as it starts. */
export const RESTING: ReadonlySet<Stage['kind']> = new Set<Stage['kind']>(['queue', 'reserve', 'walk', 'task', 'wait'])

const jumpsOf = (stage: Stage): Way[] =>
  stage.kind === 'choose'
    ? stage.options.map((o) => ({ to: o.goto, whileFree: o.whileFree }))
    : 'goto' in stage && stage.goto
      ? [{ to: stage.goto }]
      : []

/** Every way on from stage `i`, by number. Jumps only go forward, so one pass over the stages follows them all. */
export function waysOn(stages: Stages, i: number): Array<{ to: number; whileFree?: string }> {
  const stage = stages[i]
  if (stage.kind === 'leave') return []
  const jumps = jumpsOf(stage)
  return jumps.length > 0 ? jumps.map((j) => ({ ...j, to: stages.findIndex((s) => s.id === j.to) })) : [{ to: i + 1 }]
}

/** Stages some customer could reach without holding a place, and with one, following every jump. */
function placesAt(stages: Stages): { without: ReadonlySet<number>; holding: ReadonlySet<number> } {
  const without = new Set([0])
  const holding = new Set<number>()
  stages.forEach((stage, i) => {
    const reached = without.has(i) || holding.has(i)
    const mayLack = stage.kind === 'release' ? reached : without.has(i) && stage.kind !== 'reserve'
    const mayHold = stage.kind === 'reserve' ? reached : holding.has(i) && stage.kind !== 'release'
    for (const { to } of waysOn(stages, i)) {
      if (mayLack) without.add(to)
      if (mayHold) holding.add(to)
    }
  })
  return { without, holding }
}

/** Stages where a customer stays for a while, once they have left the place they had. */
export function restsAfterLeaving(stages: Stages): Stage[] {
  const left = new Set<number>()
  stages.forEach((stage, i) => {
    if (stage.kind === 'release' || left.has(i)) for (const { to } of waysOn(stages, i)) left.add(to)
  })
  return stages.filter((stage, i) => left.has(i) && RESTING.has(stage.kind))
}

/** What a set of open facilities offers: every tag, and `place:tag` where a customer can have a place. */
type Offers = ReadonlySet<string>
const offersOf = (facilities: FacilityDef[]): Offers =>
  new Set(facilities.flatMap((f) => f.tags.flatMap((t) => (f.slots.length > 0 ? [t, `place:${t}`] : [t]))))
const inAll = (sets: Offers[]): Offers => new Set([...(sets[0] ?? [])].filter((x) => sets.every((s) => s.has(x))))

/** What is certainly on offer once any one of these upgrades has been bought. With none, what is there from the start. */
function offersAfter(pack: Pack, upgrades: UpgradeDef[]): Offers {
  const after = (u?: UpgradeDef) => {
    const owned = u ? (requirementChain(pack, u.id) ?? []) : []
    const bought = pack.upgrades.filter((x) => owned.includes(x.id))
    return offersOf(pack.facilities.filter((f) => f.unlocked || bought.some((x) => unlocks(x, f.id))))
  }
  return upgrades.length > 0 ? inAll(upgrades.map(after)) : after()
}

/** What is certainly on offer to a customer at each stage, whatever has been bought. */
function offersAt(pack: Pack, { stages, section }: ArchetypeDef): Offers[] {
  const whenFree = (tag: string): Offers =>
    inAll(
      pack.facilities
        .filter((f) => f.tags.includes(tag) && f.slots.length > 0)
        .map((f) => offersAfter(pack, f.unlocked ? [] : pack.upgrades.filter((u) => unlocks(u, f.id)))),
    )
  const known: Offers[] = [offersAfter(pack, section ? pack.upgrades.filter((u) => opens(u).includes(section)) : [])]
  stages.forEach((_stage, i) => {
    if (!known[i]) return
    for (const { to, whileFree } of waysOn(stages, i)) {
      const here = whileFree ? new Set([...known[i], ...whenFree(whileFree)]) : known[i]
      known[to] = known[to] ? inAll([known[to], here]) : here
    }
  })
  return known
}

function badJumps(stages: Stages, where: (stage: string) => string): string[] {
  return stages.flatMap((stage, i) => {
    const out: string[] = []
    if (stages.findIndex((s) => s.id === stage.id) !== i) out.push(`${where(stage.id)} is duplicated`)
    for (const { to } of jumpsOf(stage)) {
      const j = stages.findIndex((s) => s.id === to)
      if (j < 0) out.push(`${where(stage.id)} jumps to unknown stage "${to}"`)
      else if (j <= i) out.push(`${where(stage.id)} jumps backward to "${to}", which could loop forever`)
    }
    return out
  })
}

/** Stages may only jump forward, which guarantees every visit ends. */
export function badJourneys(pack: Pack, archetype: ArchetypeDef): string[] {
  const { stages } = archetype
  const where = (stage: string) => `customer "${archetype.id}" stage "${stage}"`
  const out = badJumps(stages, where)
  if (stages[0].kind !== 'queue') out.push(`customer "${archetype.id}" must start by joining a queue`)
  // Following the journey any further needs jumps that lead somewhere.
  if (out.length > 0) return out
  const { without, holding } = placesAt(stages)
  const offers = offersAt(pack, archetype)
  return stages.flatMap((stage, i) =>
    badStage(pack, stage, offers[i] ?? offers[0], { mayLack: without.has(i), mayHold: holding.has(i) }).map((problem) => `${where(stage.id)} ${problem}`),
  )
}

function badStage(pack: Pack, stage: Stage, offers: Offers, place: { mayLack: boolean; mayHold: boolean }): string[] {
  const out: string[] = []
  const tagged = (tag: string) => pack.facilities.filter((f) => f.tags.includes(tag))
  if (stage.kind === 'choose') {
    if (stage.options.every((o) => o.inStock || o.whileFree)) out.push('needs one option that is always available')
    for (const { whileFree } of stage.options)
      if (whileFree && !tagged(whileFree).some((f) => f.slots.length > 0)) out.push(`waits for a free "${whileFree}", which no facility offers`)
  }
  if (stage.kind === 'queue' && !pack.queues.some((q) => q.id === stage.queue)) out.push(`uses unknown queue "${stage.queue}"`)
  if (stage.kind === 'reserve' && !offers.has(`place:${stage.tag}`)) out.push(`reserves "${stage.tag}", which no facility is sure to offer by then`)
  // The second place would never be taken: whoever has one keeps it until they release it.
  if (stage.kind === 'reserve' && place.mayHold) out.push(`reserves "${stage.tag}" while a place may still be held`)
  const usesSlot =
    stage.kind === 'walk' || stage.kind === 'getOut' || stage.kind === 'release' || (stage.kind === 'task' && stage.at === 'slot') || (stage.kind === 'settle' && (stage.leaves || stage.extra !== undefined))
  if (usesSlot && place.mayLack) out.push('has no reserved place')
  const task = stage.kind === 'task' || stage.kind === 'release' ? stage.task : undefined
  const def = pack.tasks.find((t) => t.id === task)
  if (task && !def) out.push(`uses unknown task "${task}"`)
  if (stage.kind === 'task' && stage.at !== 'slot') {
    if (!offers.has(stage.at)) out.push(`happens at "${stage.at}", which no facility is sure to offer by then`)
    for (const n of def?.needs.filter((x) => x.from === 'facility') ?? [])
      if (tagged(stage.at).some((f) => !f.stock.some((s) => s.item === n.item))) out.push(`needs "${n.item}" in every "${stage.at}"`)
  }
  return out
}
