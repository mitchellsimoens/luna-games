import type { Pack, UpgradeDef } from '../content/schema'
import { tileCentre } from '../core/grid'
import type { Command, RejectReason, World } from '../core/types'
import { count, facility, newId, type Ctx } from './context'
import { tieToLevel } from './lifts'
import { partnerBought } from './partners'
import { applyChoice, rightChoice } from './plans'

const LEDGER_LENGTH = 200

/** The only way money moves. Returns false, changing nothing, if this entry was already posted. */
export function post(world: World, id: string, amount: number, reason: string): boolean {
  if (world.ledger.some((e) => e.id === id)) return false
  if (world.wallet + amount < 0) throw new Error(`Not enough money for ${id}`)
  world.wallet += amount
  world.ledger = [...world.ledger, { id, tick: world.tick, amount, reason }].slice(-LEDGER_LENGTH)
  return true
}

export interface Quote {
  upgrade: UpgradeDef
  level: number
  maxLevel: number
  /** Price of the next level; null once everything is bought. */
  cost: number | null
  problem: Extract<RejectReason, 'locked' | 'tooExpensive' | 'alreadyBought'> | null
  /** Upgrades and counter targets still in the way. */
  missingUpgrades: string[]
  missingCounters: Array<{ counter: string; have: number; need: number }>
}

export function quote(world: World, pack: Pack, upgradeId: string): Quote | null {
  const upgrade = pack.upgrades.find((u) => u.id === upgradeId)
  if (!upgrade) return null
  const level = world.levels[upgrade.id] ?? 0
  const cost = upgrade.costs[level] ?? null
  const missingUpgrades = upgrade.requires.upgrades.filter((r) => !world.levels[r])
  const missingCounters = Object.entries(upgrade.requires.counters)
    .map(([counter, need]) => ({ counter, have: world.counters[counter] ?? 0, need }))
    .filter((c) => c.have < c.need)
  const locked = missingUpgrades.length > 0 || missingCounters.length > 0
  const problem =
    cost === null ? 'alreadyBought' : locked ? 'locked' : world.wallet < cost ? 'tooExpensive' : null
  return { upgrade, level, maxLevel: upgrade.costs.length, cost, problem, missingUpgrades, missingCounters }
}

/** Upgrades that open a section are sold apart from the rest: they make the building bigger. */
export const upgradeGroup = (pack: Pack, upgrade: UpgradeDef): 'build' | 'other' =>
  upgrade.effects.some((e) => e.kind === 'openZone' && pack.map.sections.some((s) => s.id === e.zone)) ? 'build' : 'other'

/** Buys one level. `level` is the level the buyer saw, so a double tap cannot buy two. */
export function buy(ctx: Ctx, command: Extract<Command, { type: 'buy' }>): RejectReason | null {
  const { world, pack, events } = ctx
  const q = quote(world, pack, command.upgradeId)
  if (!q) return 'unknown'
  if (q.level !== command.level) return 'alreadyBought'
  if (q.problem || q.cost === null) return q.problem ?? 'alreadyBought'
  if (!rightChoice(q.upgrade, q.level, pack, command)) return 'unknown'
  applyChoice(world, pack, q.upgrade, command)
  post(world, `buy:${q.upgrade.id}:${q.level + 1}`, -q.cost, q.upgrade.label)
  world.levels[q.upgrade.id] = q.level + 1
  count(world, 'bought')
  count(world, `buy.${q.upgrade.id}`)
  for (const e of q.upgrade.effects) {
    if (e.kind === 'unlockFacility') {
      partnerBought(world, pack, e.facility)
      facility(world, e.facility).unlocked = true
    }
    if (e.kind === 'openZone' && !world.zones.includes(e.zone)) world.zones = [...world.zones, e.zone]
    if (e.kind === 'hire') {
      const role = pack.roles.find((r) => r.id === e.role)!
      count(world, 'hired')
      const id = newId(world, 'a')
      tieToLevel(world, id, e.level)
      world.actors.push({
        id,
        kind: 'worker',
        role: role.id,
        look: role.look,
        pos: tileCentre(e.at),
        facing: { x: 0, y: 1000 },
        dest: null,
        step: null,
        steer: { x: 0, y: 0 },
        carry: {},
        taskId: null,
      })
    }
  }
  events.push({ type: 'bought', upgradeId: q.upgrade.id, level: q.level + 1 })
  return null
}

export function updateGoals(ctx: Ctx): void {
  const { world, pack, events } = ctx
  for (const g of pack.goals) {
    if (world.goalsDone.includes(g.id) || (world.counters[g.counter] ?? 0) < g.target) continue
    world.goalsDone = [...world.goalsDone, g.id]
    if (g.reward > 0) post(world, `goal:${g.id}`, g.reward, g.label)
    events.push({ type: 'goalDone', goalId: g.id })
  }
}

/** The goal and the tip to show now. */
export const currentGoal = (world: World, pack: Pack) =>
  pack.goals.find((g) => !world.goalsDone.includes(g.id) && g.needs.every((n) => world.levels[n])) ?? null
/** A tip that points at something not bought yet waits until it is there. */
export const currentTip = (world: World, pack: Pack) => {
  if (world.tipsHidden) return null
  const shut = (id: string | undefined) => world.facilities.some((f) => f.id === id && !f.unlocked)
  return pack.tips.find((t) => (world.counters[t.counter] ?? 0) < t.until && !shut(t.facility)) ?? null
}
