import type { Pack } from '../content/schema'
import type { BlockReason, SimEvent, Task, World } from '../core/types'
import type { Quote } from '../systems/economy'
import { handNeeds } from '../systems/tasks'

export interface Toast {
  id: number
  icon: string
  text: string
}

const byId = <T extends { id: string }>(defs: readonly T[], id: string | null): T | undefined => defs.find((d) => d.id === id)

export function toastFor(e: SimEvent, pack: Pack): Omit<Toast, 'id'> | null {
  if (e.type === 'rush' && e.phase === 'over') return { icon: '💨', text: 'Phew! The rush is over.' }
  if (e.type === 'rush' && e.phase === 'clean') {
    const reward = pack.rush?.cleanReward
    return { icon: '⭐', text: reward ? `Everybody was happy! +${reward} ${pack.currency.label}` : 'You did it! Everybody was happy.' }
  }
  if (e.type === 'goalDone') return { icon: '🎉', text: `Goal done: ${byId(pack.goals, e.goalId)?.label ?? ''}` }
  if (e.type === 'extraGoalDone') return { icon: '🌟', text: `Goal done: ${e.label} +${e.reward} ${pack.currency.label}` }
  if (e.type === 'asked') {
    const def = byId(pack.tasks, e.defId)
    return def?.news ? { icon: def.icon, text: def.news.replaceAll('{place}', byId(pack.facilities, e.facilityId)?.label ?? '') } : null
  }
  if (e.type === 'bought') {
    const u = byId(pack.upgrades, e.upgradeId)
    return u ? { icon: u.icon, text: `You got: ${u.label}` } : null
  }
  if (e.type === 'putBack') {
    const item = byId(pack.items, e.item)
    return item ? { icon: item.icon, text: `You put back: ${item.label.toLowerCase()}` } : null
  }
  if (e.type === 'gaveUp' && e.scored)
    return { icon: '👋', text: `A ${pack.words.customer} left early${e.happy ? ', but was still happy' : ''}.` }
  if (e.type === 'gaveUp') return { icon: '💨', text: `A ${pack.words.customer} got tired of waiting.` }
  if (e.type === 'command' && !e.ok && e.command.type === 'goToTask') {
    if (e.reason === 'taskTaken') return { icon: '👍', text: 'Somebody is already doing that.' }
    if (e.reason === 'taskGone') return { icon: '👍', text: 'That job is already done.' }
    return { icon: '⏳', text: 'That job is not ready yet.' }
  }
  if (e.type === 'command' && !e.ok && e.command.type === 'buy' && e.reason === 'tooExpensive')
    return { icon: pack.currency.icon, text: `Not enough ${pack.currency.label} yet.` }
  return null
}

export function taskTitle(task: Task, pack: Pack): string {
  const def = byId(pack.tasks, task.defId)
  const item = byId(pack.items, task.item)
  const place = byId(pack.facilities, task.facilityId)
  return `${item ? `${def?.label}: ${item.label.toLowerCase()}` : def?.label} (${place?.label})`
}

export function blockText(reason: BlockReason, task: Task, pack: Pack): string {
  if (reason === 'outputFull') return 'The shelf is full. Hand something over first.'
  if (reason === 'noPath') return 'Nobody can get there right now.'
  const needs = [...handNeeds(pack, task), ...(byId(pack.tasks, task.defId)?.needs ?? [])]
  const item = byId(pack.items, needs[0]?.item ?? null)
  return item ? `Waiting for: ${item.label.toLowerCase()}` : 'Waiting for supplies'
}

export function lockedText(q: Quote, pack: Pack): string {
  const [upgrade] = q.missingUpgrades
  if (upgrade) return `First get: ${byId(pack.upgrades, upgrade)?.label ?? upgrade}`
  const [c] = q.missingCounters
  if (!c) return ''
  const left = c.need - c.have
  const people = left === 1 ? pack.words.customer : pack.words.customers
  if (c.counter === 'visits.done') return `Serve ${left} more ${people}`
  if (c.counter === 'visits.happy') return `Make ${left} more ${people} happy`
  const task = byId(pack.tasks, c.counter.replace(/^task\./, ''))
  if (task) return `${task.label}: ${left} more ${left === 1 ? 'time' : 'times'}`
  return 'Keep playing to unlock this'
}

export function ownerText(task: Task, world: World, pack: Pack): string | null {
  const owner = byId(world.actors, task.ownerId)
  if (!owner) return null
  if (owner.kind === 'player') return 'You are on it'
  return `${byId(pack.roles, owner.role)?.label ?? 'Helper'} is on it`
}
