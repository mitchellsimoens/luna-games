import { distanceSquared, tileCentre } from '../core/grid'
import { REACH } from '../core/types'
import { badCash } from './cashChecks'
import { badDecor, badLayouts } from './decorChecks'
import { badEndless } from './endlessChecks'
import { badGetOut } from './getOutChecks'
import { badJourneys } from './journeyChecks'
import { badDrives, badLaneUse } from './laneChecks'
import { badLevels } from './liftChecks'
import { badOrders, madeCounters } from './orderChecks'
import { badOutdoors } from './outdoorChecks'
import { badPartners } from './partnerChecks'
import { badPlanShapes } from './planChecks'
import { badPlanReach } from './planReach'
import { packSchema, type Pack } from './schema'
import { badCombinations, badPlans, badSales, requirementChain, unreachable } from './sectionChecks'
import { MAIN } from './sections'

export class PackError extends Error {
  readonly problems: string[]
  constructor(problems: string[]) {
    super(`This business pack cannot run:\n- ${problems.join('\n- ')}`)
    this.name = 'PackError'
    this.problems = problems
  }
}

const COUNTERS = ['visits.done', 'visits.happy', 'visits.lost', 'visits.leftEarly', 'earned', 'hired', 'bought', 'moved', 'putBack', 'rushes', 'rushes.clean', 'tips', 'decorated', 'bloomed']

/** Parses and checks a pack. Throws PackError listing every problem found. */
export function loadPack(raw: unknown): Pack {
  const parsed = packSchema.safeParse(raw)
  if (!parsed.success)
    throw new PackError(parsed.error.issues.map((i) => `${i.path.join('.') || 'pack'}: ${i.message}`))
  const pack = parsed.data
  const problems = [
    ...duplicateIds(pack),
    ...badReferences(pack),
    ...pack.archetypes.flatMap((a) => badJourneys(pack, a)),
    ...badLaneUse(pack),
    ...badOrders(pack),
    ...badOutdoors(pack),
    ...badGetOut(pack),
    ...badCash(pack),
    ...badPartners(pack),
    ...badUnlocks(pack),
    ...badPlans(pack),
    ...badDecor(pack),
    ...badLevels(pack),
    ...badPlanShapes(pack),
  ]
  // Reachability needs sound references and plans first.
  if (problems.length === 0) problems.push(...badCombinations(pack))
  if (problems.length === 0) problems.push(...badSales(pack), ...unreachable(pack))
  if (problems.length === 0) problems.push(...badDrives(pack), ...badLayouts(pack), ...badPlanReach(pack))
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
    'endless goal': pack.endlessGoals,
    tip: pack.tips,
    section: [{ id: MAIN }, ...pack.map.sections],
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
    ...madeCounters(pack),
    ...pack.archetypes.map((a) => `visits.done.${a.id}`),
    ...pack.tasks.map((t) => `task.${t.id}`),
    ...pack.upgrades.map((u) => `buy.${u.id}`),
  ])
  out.push(...badEndless(pack, counters))
  need(
    !pack.rush || pack.rush.warnTicks < pack.rush.everyTicks,
    'the rush warns no sooner than it starts: "warnTicks" must be less than "everyTicks"',
  )
  for (const a of pack.archetypes)
    need(!a.rushOnly || (pack.rush !== undefined && !a.arrivals), `customer "${a.id}" comes only in a rush, so it needs one and the shared clock`)
  const counterUse = [
    ...Object.entries(pack.rush?.after ?? {}).map(([c, n]) => ['the rush', c, n] as const),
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
  for (const a of pack.archetypes)
    need(!a.section || has(pack.map.sections, a.section), `customer "${a.id}" waits for unknown section "${a.section}"`)
  for (const u of pack.upgrades) {
    for (const r of u.requires.upgrades) need(has(pack.upgrades, r), `upgrade "${u.id}" requires unknown upgrade "${r}"`)
    for (const e of u.effects) {
      if (e.kind === 'unlockFacility') need(has(pack.facilities, e.facility), `upgrade "${u.id}" unlocks unknown facility "${e.facility}"`)
      if (e.kind === 'openZone') need(has(pack.map.sections, e.zone), `upgrade "${u.id}" opens unknown section "${e.zone}"`)
      if (e.kind === 'hire') need(has(pack.roles, e.role), `upgrade "${u.id}" hires unknown role "${e.role}"`)
    }
  }
  return out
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
