/**
 * Upstairs guests ring for her. Only she can answer, and they give up if she does not come, so a
 * hotel full of helpers still needs its owner. Nobody rings until Floor 2 is open.
 */
import type { PackInput } from '../../../engines/business-sim/headless'
import { bathExtra } from './bathrooms'

const SECOND = 20

/** How long a guest waits in their room for an answer. */
const PATIENCE = 45 * SECOND
/** One rings about this often, however big the hotel is. */
const CALL_EVERY = 30 * SECOND
/** How long answering takes her. */
const ANSWER = 2 * SECOND

/** They wait by the closet, where nobody minds, until a room is free. */
const callQueue: PackInput['queues'][number] = {
  id: 'callers', label: 'Room call line', slots: [{ x: 3, y: 8 }, { x: 2, y: 8 }, { x: 2, y: 9 }],
}

const callStages: PackInput['archetypes'][number]['stages'] = [
  { id: 'line', kind: 'queue', queue: 'callers', patient: true },
  { id: 'book', kind: 'reserve', tag: 'upstairs' },
  { id: 'toRoom', kind: 'walk' },
  { id: 'call', kind: 'task', task: 'roomCall', at: 'slot' },
  { id: 'sleep', kind: 'wait', ticks: 20 * SECOND },
  { id: 'pay', kind: 'settle', amount: 30, reason: 'Room call', leaves: true, extra: bathExtra(10) },
  { id: 'checkOut', kind: 'release', task: 'cleanRoom' },
  { id: 'score', kind: 'score' },
  { id: 'goHome', kind: 'leave' },
]

const caller = {
  label: 'Caller', looks: [0, 1, 2, 3], patienceTicks: PATIENCE, section: 'floor2', stages: callStages,
}

const callers: PackInput['archetypes'] = [
  // A clock of their own, which the arrival bonuses do not speed up.
  { ...caller, id: 'caller', weight: 1, arrivals: { everyTicks: CALL_EVERY, max: 3, share: 0 } },
  // More of them ring in a full house.
  { ...caller, id: 'rushCaller', weight: 2, rushOnly: true },
]

export function withCalls(pack: PackInput): PackInput {
  return {
    ...pack,
    player: { ...pack.player, skills: [...pack.player.skills, 'attend'] },
    queues: [...pack.queues, callQueue],
    tasks: [...pack.tasks, { id: 'roomCall', label: 'Answer the room bell', icon: '🔔', news: 'Ring ring! {place} needs you.', skill: 'attend', ticks: ANSWER, priority: 6 }],
    archetypes: [...pack.archetypes, ...callers],
    tips: [
      ...(pack.tips ?? []),
      // Waits for the first floor: a tip that points at something not bought yet stays quiet.
      { id: 'roomCall', text: 'When a guest upstairs rings, open Jobs and tap Go.', counter: 'task.roomCall', until: 1, facility: 'f2closet' },
    ],
  }
}
