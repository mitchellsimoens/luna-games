import type { PackInput } from '../../../engines/business-sim/headless'

const SECOND = 20

const goal = (id: string, label: string, counter: string, target: number, reward: number) => ({ id, label, counter, target, reward })

/** Shown one at a time, in this order. Saves remember them by id. */
export const goals: PackInput['goals'] = [
  goal('firstOrder', 'Serve your first customer', 'visits.done', 1, 10),
  goal('bakery', 'Open the bakery', 'buy.bakery', 1, 30),
  goal('happy5', 'Make 5 customers happy', 'visits.happy', 5, 20),
  goal('boxes5', 'Pack 5 boxes', 'task.packBox', 5, 30),
  goal('hire', 'Hire a barista', 'buy.barista', 1, 20),
  goal('hireCashier', 'Hire a cashier', 'buy.cashier', 1, 20),
  goal('hireWaitress', 'Hire a waitress', 'buy.server', 1, 20),
  goal('muffins', 'Sell 5 muffins', 'made.muffin', 5, 30),
  goal('happy20', 'Make 20 customers happy', 'visits.happy', 20, 50),
  goal('rush', 'Get through a rush', 'rushes', 1, 30),
  goal('ice20', 'Ice 20 treats', 'made', 20, 40),
  goal('tables', 'Add two more tables', 'buy.tables', 1, 40),
  goal('lemonade', 'Sell 5 lemonades', 'task.serve-lemonade', 5, 30),
  goal('happy50', 'Make 50 customers happy', 'visits.happy', 50, 80),
  goal('donuts', 'Sell 5 donuts', 'made.donut', 5, 40),
  goal('team', 'Hire 3 helpers', 'hired', 3, 60),
  goal('soda', 'Sell 5 sodas', 'task.serve-soda', 5, 40),
  goal('dining', 'Open the bigger dining room', 'buy.dining', 1, 80),
  goal('driveThru', 'Open the drive-thru', 'buy.driveThru', 1, 80),
  goal('newspaper', 'Get your café in the newspaper', 'buy.newspaper', 1, 100),
  goal('cars10', 'Serve 10 cars', 'visits.done.driver', 10, 80),
  goal('happy100', 'Make 100 customers happy', 'visits.happy', 100, 120),
  goal('boxes20', 'Pack 20 boxes', 'task.packBox', 20, 100),
  goal('happy200', 'Make 200 customers happy', 'visits.happy', 200, 200),
  goal('boxes35', 'Pack 35 boxes', 'task.packBox', 35, 150),
  goal('ice100', 'Ice 100 treats', 'made', 100, 150),
  goal('rushes5', 'Get through 5 rushes', 'rushes', 5, 120),
  // Each of these gives something for decorating.
  goal('pastries30', 'Bag 30 pastries', 'task.bagPastry', 30, 60),
  goal('cocoa80', 'Make 80 hot cocoas', 'task.make-cocoa', 80, 60),
  goal('clear100', 'Clear 100 tables', 'task.clearTable', 100, 80),
]

const more = (
  id: string, label: string, counter: string, target: number, grow: number, most: number, reward: number, needs: string[] = [],
) => ({ id, label, counter, target, grow, most, reward, needs })

export const endlessGoals: PackInput['endlessGoals'] = [
  more('boxes', 'Pack {n} boxes', 'task.packBox', 5, 2, 20, 50, ['bakery']),
  more('icing', 'Ice {n} treats', 'made', 15, 5, 60, 50, ['bakery']),
  more('muffinBoxes', 'Sell {n} muffins', 'made.muffin', 8, 2, 30, 50, ['muffins']),
  more('donutBoxes', 'Sell {n} donuts', 'made.donut', 8, 2, 30, 50, ['donuts']),
  more('smiles', 'Make {n} customers happy', 'visits.happy', 30, 10, 100, 60),
  more('clearing', 'Clear {n} tables', 'task.clearTable', 10, 5, 40, 40),
  more('cars', 'Serve {n} cars', 'visits.done.driver', 10, 5, 40, 60, ['driveThru']),
  more('coins', 'Earn {n} coins', 'earned', 500, 100, 2000, 60),
  more('pouring', 'Pour {n} lemonades', 'task.serve-lemonade', 8, 2, 30, 40, ['lemonade']),
  more('fizz', 'Get {n} sodas', 'task.serve-soda', 8, 2, 30, 40, ['soda']),
  more('rushing', 'Get through {n} rushes', 'rushes', 2, 1, 5, 70),
]

export const rush: PackInput['rush'] = {
  label: 'Morning rush', icon: '☕',
  everyTicks: 210 * SECOND, warnTicks: 15 * SECOND, lastTicks: 75 * SECOND,
  // The first ones are small: whoever has one helper, in a new café or an old save, can get through them.
  arrivals: 500, first: 200, grow: 60, tipPercent: 50, cleanReward: 60, after: { hired: 1 },
}
