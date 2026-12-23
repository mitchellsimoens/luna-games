import { effectivePack } from '../content/layouts'
import type { Pack } from '../content/schema'
import { hashState } from '../core/hash'
import type { Command, RejectReason, SimEvent, World } from '../core/types'
import { spawnCustomers } from './arrivals'
import { restoreMoney } from './cash'
import { createNav, findTask, player, type Ctx, type Nav } from './context'
import { arrange, decorate, grantWishes } from './decor'
import { buy, updateGoals } from './economy'
import { updateEndless } from './endless'
import { updateGrowing } from './growing'
import { finishTask, putDown } from './handsOn'
import { checkInvariants } from './invariants'
import { repairLifts, ride, updateRides } from './lifts'
import { addMissingContent, createWorld, dropLostMarks, moveOutOfWalls } from './setup'
import { updateRush } from './rush'
import { updatePlayer, updateWorkers } from './staff'
import { updateUpkeep } from './upkeep'
import { blockedFor, claim, openRestocks } from './tasks'
import { updateVisits } from './visits'
import { worldSchema } from './worldSchema'

export interface Sim {
  /** Runs ticks and returns what happened. Queued commands apply on the first one. */
  step(ticks?: number): SimEvent[]
  enqueue(command: Command): void
  /** The current state. Never changed after it is handed out. */
  snapshot(): World
  /** Throws SaveError when the data cannot be used. */
  restore(raw: unknown): void
  hash(): string
}

export class SaveError extends Error {
  readonly problems: string[]
  constructor(problems: string[]) {
    super(`This save cannot be used: ${problems.slice(0, 5).join('; ')}`)
    this.name = 'SaveError'
    this.problems = problems
  }
}

/** Checks untrusted save data fully before any of it is used. */
export function parseWorld(raw: unknown, pack: Pack): World {
  const parsed = worldSchema.safeParse(raw)
  if (!parsed.success) throw new SaveError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`))
  // Where things stand depends on the layouts the save has chosen.
  const laidOut = effectivePack(pack, parsed.data.counters)
  const placed = moveOutOfWalls(addMissingContent(dropLostMarks(parsed.data, laidOut), laidOut), laidOut)
  const world = restoreMoney(repairLifts(placed, laidOut), laidOut)
  const problems = checkInvariants(world, pack)
  if (problems.length > 0) throw new SaveError(problems)
  return world
}

const clampAxis = (n: number): number => (Number.isFinite(n) ? Math.max(-1000, Math.min(1000, Math.round(n))) : 0)

function apply(ctx: Ctx, command: Command): RejectReason | null {
  const { world, pack } = ctx
  switch (command.type) {
    case 'steer':
      player(world).steer = { x: clampAxis(command.x), y: clampAxis(command.y) }
      return null
    case 'setTips':
      world.tipsHidden = command.hidden
      return null
    case 'buy':
      return buy(ctx, command)
    case 'finishTask':
      return finishTask(ctx, command.taskId)
    case 'putDown':
      return putDown(ctx)
    case 'decorate':
      return decorate(ctx, command)
    case 'arrange':
      return arrange(ctx, command)
    case 'ride':
      return ride(ctx, command)
    case 'goToTask': {
      const task = findTask(world, command.taskId)
      const a = player(world)
      if (!task) return 'taskGone'
      if (task.ownerId === a.id) return null
      if (task.active) return 'taskTaken'
      if (blockedFor(world, pack, task, a)) return 'taskBlocked'
      a.steer = { x: 0, y: 0 }
      claim(ctx, task, a)
      return null
    }
  }
}

type Looks = (world: World) => Pick<Ctx, 'pack' | 'nav'>

/** The pack for the layouts chosen, with routes of its own: furniture that moved blocks other tiles. */
function looks(base: Pack): Looks {
  const navs = new WeakMap<Pack, Nav>()
  return (world) => {
    const pack = effectivePack(base, world.counters)
    const nav = navs.get(pack) ?? createNav(pack)
    navs.set(pack, nav)
    return { pack, nav }
  }
}

function tick(ctx: Ctx, commands: readonly Command[], look: Looks): void {
  for (const command of commands) {
    const reason = apply(ctx, command)
    Object.assign(ctx, look(ctx.world))
    ctx.events.push(reason ? { type: 'command', ok: false, command, reason } : { type: 'command', ok: true, command })
  }
  if (grantWishes(ctx)) Object.assign(ctx, look(ctx.world))
  updateRush(ctx)
  updateRides(ctx)
  spawnCustomers(ctx)
  updateVisits(ctx)
  openRestocks(ctx)
  updateUpkeep(ctx)
  updateGrowing(ctx)
  updatePlayer(ctx)
  updateWorkers(ctx)
  updateGoals(ctx)
  updateEndless(ctx)
  ctx.world.tick++
}

export function createSim(pack: Pack, seed: number, saved?: World): Sim {
  const look = looks(pack)
  let world = saved ?? createWorld(pack, seed)
  let queue: Command[] = []
  return {
    step(ticks = 1) {
      // Work on a private copy, so snapshots already handed out stay as they were.
      const ctx: Ctx = { world: structuredClone(world), ...look(world), events: [] }
      for (let i = 0; i < ticks; i++) {
        const commands = queue
        queue = []
        tick(ctx, commands, look)
      }
      world = ctx.world
      return ctx.events
    },
    enqueue(command) {
      queue = [...queue, command]
    },
    snapshot: () => world,
    restore(raw) {
      world = parseWorld(raw, pack)
      queue = []
    },
    hash: () => hashState(world),
  }
}
