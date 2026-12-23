/**
 * Now and then a crowd: a warning, more customers who tip, then a quiet gap. Only the start of the
 * next one is kept (`rush.at`); everything else follows from the clock.
 */
import type { Pack } from '../content/schema'
import type { SimEvent, World } from '../core/types'
import { count, type Ctx } from './context'
import { post } from './economy'

export interface RushNow {
  phase: 'none' | 'soon' | 'on'
  /** Until the rush starts when `soon`, until it ends when `on`. */
  ticksLeft: number
}

const AT = 'rush.at'
const LOST_BEFORE = 'rush.lostBefore'
/** A rush is felt straight away: the next customer comes at most this long after it starts. */
const FIRST_CUSTOMER_TICKS = 20

const CALM: RushNow = { phase: 'none', ticksLeft: 0 }

export function rushNow(world: World, pack: Pack): RushNow {
  const at = world.counters[AT]
  if (!pack.rush || at === undefined) return CALM
  if (world.tick < at)
    return world.tick >= at - pack.rush.warnTicks ? { phase: 'soon', ticksLeft: at - world.tick } : CALM
  const left = at + pack.rush.lastTicks - world.tick
  return left > 0 ? { phase: 'on', ticksLeft: left } : CALM
}

/** Percent more arrivals than usual. */
export const rushArrivals = (world: World, pack: Pack): number =>
  rushNow(world, pack).phase === 'on' ? pack.rush!.arrivals : 0

/** What comes on top of a payment, rounded up so it is never nothing while on. */
export const tipFor = (world: World, pack: Pack, amount: number): number =>
  rushNow(world, pack).phase === 'on' ? Math.ceil((amount * pack.rush!.tipPercent) / 100) : 0

const tell = (ctx: Ctx, phase: Extract<SimEvent, { type: 'rush' }>['phase'], clean = false): void =>
  void ctx.events.push({ type: 'rush', phase, clean })

function reward({ world, pack }: Ctx): void {
  const amount = pack.rush!.cleanReward
  // The count of rushes is already up, so each one has an entry of its own.
  if (amount > 0 && post(world, `rush:${world.counters.rushes}:clean`, amount, 'Everybody was happy'))
    count(world, 'earned', amount)
}

export function updateRush(ctx: Ctx): void {
  const { world, pack } = ctx
  const { rush } = pack
  if (!rush) return
  const at = world.counters[AT]
  if (at === undefined) {
    const ready = Object.entries(rush.after).every(([c, need]) => (world.counters[c] ?? 0) >= need)
    if (ready) world.counters[AT] = world.tick + rush.everyTicks
    return
  }
  const lost = world.counters['visits.lost'] ?? 0
  if (world.tick === at - rush.warnTicks) tell(ctx, 'soon')
  else if (world.tick === at) {
    world.counters[LOST_BEFORE] = lost
    world.nextSpawnTick = Math.min(world.nextSpawnTick, world.tick + FIRST_CUSTOMER_TICKS)
    tell(ctx, 'on')
  } else if (world.tick >= at + rush.lastTicks) {
    const clean = lost === (world.counters[LOST_BEFORE] ?? lost)
    count(world, 'rushes')
    if (clean) {
      count(world, 'rushes.clean')
      reward(ctx)
    }
    world.counters[AT] = world.tick + rush.everyTicks
    tell(ctx, 'over', clean)
  }
}
