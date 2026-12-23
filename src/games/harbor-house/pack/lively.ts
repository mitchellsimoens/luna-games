import type { PackInput } from '../../../engines/business-sim/headless'
import { bathExtra } from './bathrooms'

const SECOND = 20

/**
 * Comes only in a full house, wants a short nap and pays less. Their room is soon dirty again, so how fast
 * rooms are cleaned decides how many of the crowd get one.
 */
export const dayGuest: PackInput['archetypes'][number] = {
  id: 'dayGuest', label: 'Day guest', weight: 8, looks: [0, 1, 2, 3], patienceTicks: 70 * SECOND, rushOnly: true,
  stages: [
    { id: 'line', kind: 'queue', queue: 'arrivals' },
    { id: 'book', kind: 'reserve', tag: 'room' },
    { id: 'checkIn', kind: 'task', task: 'checkIn', at: 'desk' },
    { id: 'toRoom', kind: 'walk' },
    { id: 'nap', kind: 'wait', ticks: 8 * SECOND },
    { id: 'pay', kind: 'settle', amount: 12, reason: 'Nap', leaves: true, extra: bathExtra(5) },
    { id: 'checkOut', kind: 'release', task: 'cleanRoom' },
    { id: 'goHome', kind: 'leave' },
  ],
}

/** A crowd now and then, once there is help. It lasts long enough for the line to move while it is on. */
export const rush: NonNullable<PackInput['rush']> = {
  label: 'Full house', icon: '🛎️',
  everyTicks: 240 * SECOND, warnTicks: 15 * SECOND, lastTicks: 100 * SECOND,
  arrivals: 150, tipPercent: 50, cleanReward: 60,
  after: { hired: 1 },
}

/** Once every goal is done, one of these is always waiting. A save keeps the place of the running one, so add only at the end. */
export const endlessGoals: NonNullable<PackInput['endlessGoals']> = [
  { id: 'moreHappy', label: 'Send home {n} more happy guests', counter: 'visits.happy', target: 10, grow: 5, most: 40, reward: 60 },
  { id: 'moreClean', label: 'Clean {n} more rooms', counter: 'task.cleanRoom', target: 15, grow: 5, most: 50, reward: 60 },
  { id: 'moreCheckIns', label: 'Check in {n} more guests', counter: 'task.checkIn', target: 15, grow: 5, most: 50, reward: 60 },
  { id: 'moreCoins', label: 'Earn {n} more coins', counter: 'earned', target: 500, grow: 250, most: 2000, reward: 80 },
  { id: 'moreExplorers', label: 'Look after {n} more explorers', counter: 'visits.done.explorer', target: 5, grow: 2, most: 15, reward: 60 },
  { id: 'moreMeals', label: 'Clear {n} more tables after a meal', counter: 'task.clearTable', target: 5, grow: 3, most: 20, reward: 70, needs: ['restaurant'] },
  { id: 'moreRushes', label: 'Get through {n} more full houses', counter: 'rushes', target: 1, grow: 1, most: 3, reward: 90 },
  { id: 'moreTips', label: 'Collect {n} coins in tips', counter: 'tips', target: 50, grow: 25, most: 200, reward: 70 },
  { id: 'moreBaths', label: 'Clean {n} more bathrooms', counter: 'task.cleanBath', target: 10, grow: 5, most: 40, reward: 60, needs: ['bathMain'] },
  { id: 'moreBanking', label: 'Take money to the register {n} more times', counter: 'task.bankMoney', target: 10, grow: 5, most: 40, reward: 60 },
  { id: 'moreDecor', label: 'Decorate {n} more times', counter: 'decorated', target: 3, grow: 2, most: 9, reward: 50 },
]
