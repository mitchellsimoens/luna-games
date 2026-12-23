import type { RejectReason } from '../core/types'
import { findTask, player, taskDef, type Ctx } from './context'
import { complete, release } from './tasks'
import { taskFinished } from './visits'

/** Finishes the hands-on job the player is at. Nothing else can be finished this way. */
export function finishTask(ctx: Ctx, taskId: string): RejectReason | null {
  const a = player(ctx.world)
  const task = findTask(ctx.world, taskId)
  if (!task || task.ownerId !== a.id || !task.active || !taskDef(ctx.pack, task.defId).handsOn) return 'taskGone'
  complete(ctx, task, a)
  taskFinished(ctx, task)
  return null
}

/** Lets go of the player's job, for later. */
export function putDown(ctx: Ctx): null {
  const a = player(ctx.world)
  if (a.taskId) release(ctx, a)
  return null
}
