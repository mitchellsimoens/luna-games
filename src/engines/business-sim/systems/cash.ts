/** Moving money that was left behind. Only collecting and banking ever take coins from a pile or purse. */
import type { Pack } from '../content/schema'
import { tileCentre } from '../core/grid'
import { BANK_KEY, CASH_KEY, PILE, pileAmount, PURSE, purseAmount } from '../core/money'
import type { Task, World } from '../core/types'
import { actor, count, facilityDef, newId, player, type Ctx } from './context'
import { post } from './economy'
import { openTask } from './tasks'

export const isCollect = (pack: Pack, task: Task): boolean => task.defId === pack.cash?.collect

const openCollect = ({ world, pack }: Pick<Ctx, 'world' | 'pack'>, facilityId: string): void =>
  void openTask({ world }, { key: CASH_KEY + facilityId, defId: pack.cash!.collect, facilityId })

const openBank = ({ world, pack }: Pick<Ctx, 'world' | 'pack'>): void =>
  void openTask({ world }, { key: BANK_KEY, defId: pack.cash!.bank, facilityId: pack.cash!.till })

/** Paid at once, straight into the wallet. */
export function payNow(ctx: Ctx, actorId: string, id: string, price: number, tip: number, reason: string): void {
  const { world, events } = ctx
  post(world, id, price, reason)
  if (tip > 0) post(world, `${id}:tip`, tip, 'Rush tip')
  count(world, 'earned', price + tip)
  events.push({ type: 'paid', id, amount: price + tip, at: { ...actor(world, actorId).pos } })
}

export function leaveMoney(ctx: Ctx, usedId: string, amount: number): void {
  const facilityId = facilityDef(ctx.pack, usedId).payAt ?? usedId
  count(ctx.world, PILE + facilityId, amount)
  openCollect(ctx, facilityId)
  const at = tileCentre(facilityDef(ctx.pack, facilityId).work)
  ctx.events.push({ type: 'leftMoney', facilityId, amount, at })
}

function bank(ctx: Ctx): void {
  const { world, events } = ctx
  const amount = purseAmount(world)
  if (amount === 0) return
  const id = newId(world, 'bank')
  post(world, id, amount, 'Money')
  count(world, 'earned', amount)
  delete world.counters[PURSE]
  events.push({ type: 'banked', id, amount, at: { ...player(world).pos } })
}

/** Moves the money when one of its jobs is done. Whatever lies there at that moment is picked up. */
export function moneyMoved(ctx: Ctx, task: Task): void {
  const { world, pack } = ctx
  if (!pack.cash) return
  if (task.defId === pack.cash.bank) return bank(ctx)
  if (!isCollect(pack, task)) return
  const amount = pileAmount(world, task.facilityId)
  if (amount === 0) return
  delete world.counters[PILE + task.facilityId]
  count(world, PURSE, amount)
  openBank(ctx)
}

const moneyFor = (world: World, task: Task): number =>
  task.key === BANK_KEY ? purseAmount(world) : pileAmount(world, task.facilityId)

const pileIds = (world: World): string[] =>
  Object.keys(world.counters).filter((c) => c.startsWith(PILE)).map((c) => c.slice(PILE.length))

/**
 * Makes a loaded save whole: money without its job gets it back, a job without money goes, and a pile
 * at a place that no longer exists goes into the purse.
 */
export function restoreMoney(saved: World, pack: Pack): World {
  if (!pack.cash) return saved
  const world = structuredClone(saved)
  for (const id of pileIds(world)) {
    if (pack.facilities.some((f) => f.id === id)) continue
    count(world, PURSE, pileAmount(world, id))
    delete world.counters[PILE + id]
  }
  const empty = new Set(world.tasks.filter((t) => t.key.startsWith(CASH_KEY) && moneyFor(world, t) === 0).map((t) => t.id))
  world.tasks = world.tasks.filter((t) => !empty.has(t.id))
  world.actors = world.actors.map((a) => (a.taskId && empty.has(a.taskId) ? { ...a, taskId: null, dest: null } : a))
  for (const id of pileIds(world)) if (pileAmount(world, id) > 0) openCollect({ world, pack }, id)
  if (purseAmount(world) > 0) openBank({ world, pack })
  return world
}

/** A pile or a purse and its job always come together. */
export function badMoney(world: World, pack: Pack): string[] {
  if (!pack.cash) return []
  const keys = new Set(world.tasks.map((t) => t.key))
  const places = new Set([...world.facilities.map((f) => f.id), ...pileIds(world)])
  const out = [...places]
    .filter((id) => pileAmount(world, id) > 0 !== keys.has(CASH_KEY + id))
    .map((id) => `the pile of ${pileAmount(world, id)} at ${id} and its job disagree`)
  if (purseAmount(world) > 0 !== keys.has(BANK_KEY)) out.push(`the purse of ${purseAmount(world)} and its job disagree`)
  return out
}

/**
 * How a scripted player takes its jobs: it does not walk to the till while another pile is waiting,
 * unless what it carries is just what it needs for the next thing it wants.
 */
export function moneyOrder(world: World, sorted: readonly Task[], price: number | null): readonly Task[] {
  const bankJob = sorted.find((t) => t.key === BANK_KEY)
  if (!bankJob) return sorted
  const rest = sorted.filter((t) => t !== bankJob)
  if (price !== null && world.wallet < price && world.wallet + purseAmount(world) >= price) return [bankJob, ...rest]
  return rest.some((t) => t.key.startsWith(CASH_KEY)) ? rest : sorted
}
