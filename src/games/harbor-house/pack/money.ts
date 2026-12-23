import type { PackInput } from '../../../engines/business-sim/headless'

/** Guests leave their money where they were, and only she carries it to the register. */
export const cash: NonNullable<PackInput['cash']> = { collect: 'pickUpMoney', bank: 'bankMoney', till: 'register' }

export const moneyTasks: PackInput['tasks'] = [
  { id: 'pickUpMoney', label: 'Pick up the money', icon: '💵', skill: 'money', ticks: 6, priority: 3 },
  // Low: she passes the register often, and it can wait for a quiet moment.
  { id: 'bankMoney', label: 'Take the money to the register', icon: '💰', skill: 'money', ticks: 2, priority: 1 },
]

/**
 * It stands on the left end of the front desk, so it takes no floor and nobody has to walk further. It is
 * worked from a step to the side of where she checks guests in.
 */
export const register: PackInput['facilities'][number] = {
  id: 'register', label: 'Register', icon: '💰', prop: 'register', at: { x: 4, y: 7 }, work: { x: 4, y: 6 }, solid: false,
}
