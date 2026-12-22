import { distanceField, distanceSquared, tileCentre, tileIndex, type Grid } from '../core/grid'
import { REACH, type Tile } from '../core/types'
import { buildGrid } from './packGrid'
import { packSchema, type ArchetypeDef, type Pack } from './schema'

export class PackError extends Error {
  readonly problems: string[]
  constructor(problems: string[]) {
    super(`This business pack cannot run:\n- ${problems.join('\n- ')}`)
    this.name = 'PackError'
    this.problems = problems
  }
}

const COUNTERS = ['visits.done', 'visits.happy', 'visits.lost', 'earned', 'hired', 'bought', 'moved', 'putBack']

/** Parses and checks a pack. Throws PackError listing every problem found. */
export function loadPack(raw: unknown): Pack {
  const parsed = packSchema.safeParse(raw)
  if (!parsed.success)
    throw new PackError(parsed.error.issues.map((i) => `${i.path.join('.') || 'pack'}: ${i.message}`))
  const pack = parsed.data
  const problems = [
    ...duplicateIds(pack),
    ...badReferences(pack),
    ...pack.archetypes.flatMap((a) => badStages(pack, a)),
    ...badUnlocks(pack),
  ]
  // Reachability needs sound references first.
  if (problems.length === 0) problems.push(...unreachable(pack))
  if (problems.length > 0) throw new PackError(problems)
  return pack
}

function duplicateIds(pack: Pack): string[] {
  const groups = {
    item: pack.items,
    facility: pack.facilities,
    queue: pack.queues,
    task: pack.tasks,
    archetype: pack.archetypes,
    role: pack.roles,
    upgrade: pack.upgrades,
    goal: pack.goals,
    tip: pack.tips,
    zone: pack.map.zones,
  }
  return Object.entries(groups).flatMap(([kind, defs]) => {
    const ids = defs.map((d) => d.id)
    return ids.filter((x, i) => ids.indexOf(x) !== i).map((x) => `duplicate ${kind} id "${x}"`)
  })
}

function badReferences(pack: Pack): string[] {
  const out: string[] = []
  const has = (defs: ReadonlyArray<{ id: string }>, id: string) => defs.some((d) => d.id === id)
  const need = (ok: boolean, message: string) => void (ok || out.push(message))
  const stocks = (item: string) => pack.facilities.some((f) => f.stock.some((s) => s.item === item))

  const endless = (item: string) => pack.facilities.some((f) => f.stock.some((s) => s.item === item && s.infinite))

  for (const f of pack.facilities) {
    for (const s of f.stock) {
      need(has(pack.items, s.item), `facility "${f.id}" stocks unknown item "${s.item}"`)
      need(s.initial <= s.capacity, `facility "${f.id}" starts with more "${s.item}" than it can hold`)
      if (!s.restock) continue
      const { from, task } = s.restock
      const source = pack.facilities.find((x) => x.id === from)
      need(
        source?.stock.some((x) => x.item === s.item && x.infinite) ?? false,
        `facility "${f.id}" restocks "${s.item}" from "${from}", which has no endless supply of it`,
      )
      need(has(pack.tasks, task), `facility "${f.id}" restocks with unknown task "${task}"`)
    }
    need(!f.prefill || f.stock.some((s) => s.item === f.prefill), `facility "${f.id}" prefills an item it does not stock`)
    for (const item of f.takesBack) {
      if (!has(pack.items, item)) out.push(`facility "${f.id}" takes back unknown item "${item}"`)
      else need(endless(item), `facility "${f.id}" takes back "${item}", which has no endless supply`)
      // Standing between the two, the player would pick it up and put it back for ever.
      for (const g of pack.facilities)
        need(
          !g.stock.some((s) => s.item === item) || distanceSquared(tileCentre(f.work), tileCentre(g.work)) > (2 * REACH) ** 2,
          `facility "${f.id}" takes back "${item}" too close to "${g.id}", which hands it out`,
        )
    }
  }
  for (const t of pack.tasks) {
    need(pack.player.skills.includes(t.skill), `the player cannot do task "${t.id}" (skill "${t.skill}")`)
    for (const n of t.needs) {
      need(has(pack.items, n.item), `task "${t.id}" needs unknown item "${n.item}"`)
      need(stocks(n.item), `task "${t.id}" needs "${n.item}", which nothing stocks`)
    }
    const makes = t.makes
    if (!makes) continue
    need(has(pack.items, makes.item), `task "${t.id}" makes unknown item "${makes.item}"`)
    need(
      pack.facilities.some((f) => f.tags.includes(makes.into) && f.stock.some((s) => s.item === makes.item)),
      `task "${t.id}" has nowhere to put "${makes.item}"`,
    )
  }
  const counters = new Set([
    ...COUNTERS,
    ...pack.tasks.map((t) => `task.${t.id}`),
    ...pack.upgrades.map((u) => `buy.${u.id}`),
  ])
  const counterUse = [
    ...pack.goals.map((g) => [`goal "${g.id}"`, g.counter, g.target] as const),
    ...pack.tips.map((t) => [`tip "${t.id}"`, t.counter, t.until] as const),
    ...pack.upgrades.flatMap((u) =>
      Object.entries(u.requires.counters).map(([c, n]) => [`upgrade "${u.id}"`, c, n] as const),
    ),
  ]
  for (const [who, counter, target] of counterUse) {
    need(counters.has(counter), `${who} watches unknown counter "${counter}"`)
    const upgrade = pack.upgrades.find((u) => `buy.${u.id}` === counter)
    need(!upgrade || target <= upgrade.costs.length, `${who} needs more levels of "${upgrade?.id}" than exist`)
  }
  for (const t of pack.tips)
    need(!t.facility || has(pack.facilities, t.facility), `tip "${t.id}" points at unknown facility "${t.facility}"`)
  for (const u of pack.upgrades) {
    for (const r of u.requires.upgrades) need(has(pack.upgrades, r), `upgrade "${u.id}" requires unknown upgrade "${r}"`)
    for (const e of u.effects) {
      if (e.kind === 'unlockFacility') need(has(pack.facilities, e.facility), `upgrade "${u.id}" unlocks unknown facility "${e.facility}"`)
      if (e.kind === 'openZone') need(has(pack.map.zones, e.zone), `upgrade "${u.id}" opens unknown zone "${e.zone}"`)
      if (e.kind === 'hire') need(has(pack.roles, e.role), `upgrade "${u.id}" hires unknown role "${e.role}"`)
    }
  }
  return out
}

/** Stages some customer could reach without holding a place, following every jump. */
function placeless(stages: ArchetypeDef['stages']): Set<number> {
  const without = new Set([0])
  const withPlace = new Set<number>()
  // Jumps only go forward, so one pass in order sees every way in before the stage itself.
  stages.forEach((stage, i) => {
    const targets =
      stage.kind === 'choose' ? stage.options.map((o) => o.goto) : 'goto' in stage && stage.goto ? [stage.goto] : []
    const next = targets.length > 0 ? targets.map((t) => stages.findIndex((s) => s.id === t)) : [i + 1]
    const reached = without.has(i) || withPlace.has(i)
    const mayLack = stage.kind === 'release' ? reached : without.has(i) && stage.kind !== 'reserve'
    const mayHold = stage.kind === 'reserve' ? reached : withPlace.has(i) && stage.kind !== 'release'
    if (stage.kind === 'leave') return
    for (const n of next) {
      if (mayLack) without.add(n)
      if (mayHold) withPlace.add(n)
    }
  })
  return without
}

/** Stages may only jump forward, which guarantees every visit ends. */
function badStages(pack: Pack, archetype: ArchetypeDef): string[] {
  const { stages } = archetype
  const out: string[] = []
  const where = (stage: string) => `customer "${archetype.id}" stage "${stage}"`
  const tagged = (tag: string) => pack.facilities.filter((f) => f.tags.includes(tag))
  const mayLackPlace = placeless(stages)
  stages.forEach((stage, i) => {
    if (stages.findIndex((s) => s.id === stage.id) !== i) out.push(`${where(stage.id)} is duplicated`)
    const jumps = stage.kind === 'choose' ? stage.options.map((o) => o.goto) : 'goto' in stage && stage.goto ? [stage.goto] : []
    for (const target of jumps) {
      const j = stages.findIndex((s) => s.id === target)
      if (j < 0) out.push(`${where(stage.id)} jumps to unknown stage "${target}"`)
      else if (j <= i) out.push(`${where(stage.id)} jumps backward to "${target}", which could loop forever`)
    }
    if (stage.kind === 'choose' && stage.options.every((o) => o.inStock))
      out.push(`${where(stage.id)} needs one option that is always available`)
    if (stage.kind === 'queue' && !pack.queues.some((q) => q.id === stage.queue))
      out.push(`${where(stage.id)} uses unknown queue "${stage.queue}"`)
    if (stage.kind === 'reserve' && !tagged(stage.tag).some((f) => f.slots.length > 0 && f.unlocked))
      out.push(`${where(stage.id)} reserves "${stage.tag}", which no starting facility offers`)
    const usesSlot =
      stage.kind === 'walk' || stage.kind === 'release' || (stage.kind === 'task' && stage.at === 'slot')
    if (usesSlot && mayLackPlace.has(i)) out.push(`${where(stage.id)} has no reserved place`)
    const task = stage.kind === 'task' || stage.kind === 'release' ? stage.task : undefined
    const def = pack.tasks.find((t) => t.id === task)
    if (task && !def) out.push(`${where(stage.id)} uses unknown task "${task}"`)
    if (stage.kind === 'task' && stage.at !== 'slot') {
      const places = tagged(stage.at)
      if (!places.some((f) => f.unlocked)) out.push(`${where(stage.id)} happens at "${stage.at}", which no starting facility offers`)
      for (const n of def?.needs.filter((x) => x.from === 'facility') ?? [])
        if (places.some((f) => !f.stock.some((s) => s.item === n.item)))
          out.push(`${where(stage.id)} needs "${n.item}" in every "${stage.at}"`)
    }
  })
  if (stages[0].kind !== 'queue') out.push(`customer "${archetype.id}" must start by joining a queue`)
  return out
}

/** Every upgrade reachable by following `requires`, itself included. Null when it loops. */
function requirementChain(pack: Pack, id: string, trail: string[] = []): string[] | null {
  if (trail.includes(id)) return null
  const upgrade = pack.upgrades.find((u) => u.id === id)
  const chain = [id]
  for (const r of upgrade?.requires.upgrades ?? []) {
    const more = requirementChain(pack, r, [...trail, id])
    if (!more) return null
    chain.push(...more)
  }
  return chain
}

function badUnlocks(pack: Pack): string[] {
  const out = pack.upgrades
    .filter((u) => requirementChain(pack, u.id) === null)
    .map((u) => `upgrade "${u.id}" can never be bought: its requirements loop`)
  for (const f of pack.facilities) {
    const sellers = pack.upgrades.filter((u) => u.effects.some((e) => e.kind === 'unlockFacility' && e.facility === f.id))
    if (!f.unlocked && sellers.length === 0) out.push(`facility "${f.id}" can never be unlocked`)
  }
  return out
}

function unreachable(pack: Pack): string[] {
  const out: string[] = []
  const check = (grid: Grid, spots: Array<[string, Tile]>) => {
    const field = distanceField(grid, pack.map.entrance)
    for (const [name, t] of spots) {
      const inside = t.x < grid.width && t.y < grid.height
      if (!inside || field[tileIndex(grid, t)] < 0) out.push(`${name} at ${t.x},${t.y} cannot be reached from the entrance`)
    }
  }
  const spotsOf = (f: Pack['facilities'][number]): Array<[string, Tile]> => [
    [`facility "${f.id}" work spot`, f.work],
    ...f.slots.map((s): [string, Tile] => [`facility "${f.id}" customer spot`, s]),
  ]
  check(buildGrid(pack, []), [
    ['the exit', pack.map.exit],
    ['the player start', pack.player.start],
    ...pack.queues.flatMap((q) => q.slots.map((s): [string, Tile] => [`queue "${q.id}" spot`, s])),
    ...pack.facilities.filter((f) => f.unlocked).flatMap(spotsOf),
  ])
  for (const u of pack.upgrades) {
    const chain = requirementChain(pack, u.id) ?? []
    const zones = pack.upgrades
      .filter((x) => chain.includes(x.id))
      .flatMap((x) => x.effects.flatMap((e) => (e.kind === 'openZone' ? [e.zone] : [])))
    const spots = u.effects.flatMap((e): Array<[string, Tile]> => {
      if (e.kind === 'hire') return [[`the "${e.role}" starting spot`, e.at]]
      if (e.kind !== 'unlockFacility') return []
      return spotsOf(pack.facilities.find((f) => f.id === e.facility)!)
    })
    check(buildGrid(pack, zones), spots)
  }
  return out
}
