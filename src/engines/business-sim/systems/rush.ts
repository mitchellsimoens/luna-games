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
const JUDGE_AT = 'rush.judgeAt'
/** The crowd is still in line when a rush ends, so whether anybody gave up is only known a minute later. */
const CROWD_LEAVES_TICKS = 1200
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
export function rushArrivals(world: World, pack: Pack): number {
  if (rushNow(world, pack).phase !== 'on') return 0
  const { arrivals, first = arrivals, grow } = pack.rush!
  return Math.min(arrivals, first + grow * (world.counters.rushes ?? 0))
}

/** What comes on top of a payment, rounded up so it is never nothing while on. */
export const tipFor = (world: World, pack: Pack, amount: number): number =>
  rushNow(world, pack).phase === 'on' ? Math.ceil((amount * pack.rush!.tipPercent) / 100) : 0

const tell = (ctx: Ctx, phase: Extract<SimEvent, { type: 'rush' }>['phase']): void =>
  void ctx.events.push({ type: 'rush', phase })

function reward({ world, pack }: Ctx): void {
  const amount = pack.rush!.cleanReward
  // The count of rushes is already up, so each one has an entry of its own.
  if (amount > 0 && post(world, `rush:${world.counters.rushes}:clean`, amount, 'Everybody was happy'))
    count(world, 'earned', amount)
}

/** Pays for the last rush if nobody gave up, from its start until its crowd had gone. */
function judge(ctx: Ctx): void {
  const { counters, tick } = ctx.world
  if (counters[JUDGE_AT] === undefined || tick < counters[JUDGE_AT]) return
  delete counters[JUDGE_AT]
  if ((counters['visits.lost'] ?? 0) !== (counters[LOST_BEFORE] ?? 0)) return
  count(ctx.world, 'rushes.clean')
  reward(ctx)
  tell(ctx, 'clean')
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
  judge(ctx)
  if (world.tick === at - rush.warnTicks) tell(ctx, 'soon')
  else if (world.tick === at) {
    world.counters[LOST_BEFORE] = world.counters['visits.lost'] ?? 0
    world.nextSpawnTick = Math.min(world.nextSpawnTick, world.tick + FIRST_CUSTOMER_TICKS)
    tell(ctx, 'on')
  } else if (world.tick >= at + rush.lastTicks) {
    count(world, 'rushes')
    // Always before the next one starts.
    world.counters[JUDGE_AT] = world.tick + Math.min(CROWD_LEAVES_TICKS, rush.everyTicks - 1)
    world.counters[AT] = world.tick + rush.everyTicks
    tell(ctx, 'over')
  }
}
