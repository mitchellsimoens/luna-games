import type { PackInput } from '../../../engines/business-sim/headless'

const SECOND = 20

/**
 * A crowd now and then, once there is help. Rooms are held for a long time, so a rush lasts long enough
 * for the line to move while it is on.
 */
export const rush: NonNullable<PackInput['rush']> = {
  label: 'Full house', icon: '🛎️',
  everyTicks: 240 * SECOND, warnTicks: 15 * SECOND, lastTicks: 70 * SECOND,
  arrivals: 200, tipPercent: 50,
  after: { hired: 1 },
}

/** Once every goal is done, one of these is always waiting. */
export const endlessGoals: NonNullable<PackInput['endlessGoals']> = [
  { id: 'moreHappy', label: 'Send home {n} more happy guests', counter: 'visits.happy', target: 10, grow: 5, most: 40, reward: 60 },
  { id: 'moreClean', label: 'Clean {n} more rooms', counter: 'task.cleanRoom', target: 15, grow: 5, most: 50, reward: 60 },
  { id: 'moreCheckIns', label: 'Check in {n} more guests', counter: 'task.checkIn', target: 15, grow: 5, most: 50, reward: 60 },
  { id: 'moreCoins', label: 'Earn {n} more coins', counter: 'earned', target: 500, grow: 250, most: 2000, reward: 80 },
  { id: 'moreExplorers', label: 'Look after {n} more explorers', counter: 'visits.done.explorer', target: 5, grow: 2, most: 15, reward: 60 },
  { id: 'moreMeals', label: 'Clear {n} more tables after a meal', counter: 'task.clearTable', target: 5, grow: 3, most: 20, reward: 70, needs: ['restaurant'] },
  { id: 'moreRushes', label: 'Get through {n} more full houses', counter: 'rushes', target: 1, grow: 1, most: 3, reward: 90 },
  { id: 'moreTips', label: 'Collect {n} coins in tips', counter: 'tips', target: 50, grow: 25, most: 200, reward: 70 },
]
