import type { PackInput } from '../../../engines/business-sim/headless'
import { bakeryUpgrade } from './bakery'
import { menuUpgrades } from './menu'

const afterFirst = { counters: { 'visits.done': 1 } }

export const upgrades: PackInput['upgrades'] = [
  // First in the shop: it is the first cheap thing to save for.
  ...bakeryUpgrade,
  {
    id: 'shoes', label: 'Speedy sneakers', description: 'You walk faster.', icon: '👟',
    costs: [60, 250], requires: afterFirst, effects: [{ kind: 'stat', stat: 'playerSpeed', add: 15 }],
  },
  {
    id: 'barista', label: 'Hire a barista', description: 'Makes the drinks for you and keeps the machines full. You can hire two.', icon: '☕',
    costs: [150, 450], requires: afterFirst, effects: [{ kind: 'hire', role: 'barista', at: { x: 6, y: 3 } }],
  },
  {
    id: 'cashier', label: 'Hire a cashier', description: 'Takes every order for you, so you can do other things.', icon: '🧾',
    costs: [140], requires: afterFirst, effects: [{ kind: 'hire', role: 'cashier', at: { x: 3, y: 3 } }],
  },
  {
    id: 'server', label: 'Hire a waitress', description: 'Brings drinks to customers, hands over takeaway and clears tables. You can hire two.', icon: '🍽️',
    costs: [200, 500], requires: afterFirst, effects: [{ kind: 'hire', role: 'server', at: { x: 10, y: 3 } }],
  },
  {
    id: 'sign', label: 'Street sign', description: 'More people stop by.', icon: '🪧',
    costs: [90, 300], requires: { counters: { 'visits.happy': 5 } }, effects: [{ kind: 'stat', stat: 'arrivals', add: 40 }],
  },
  {
    id: 'machine2', label: 'Second machine', description: 'Two drinks at the same time.', icon: '⚙️',
    costs: [160], requires: { upgrades: ['barista'] }, effects: [{ kind: 'unlockFacility', facility: 'machine2' }],
  },
  {
    id: 'tables', label: 'Two more tables', description: 'Room for more people to sit down.', icon: '🪑',
    costs: [180], requires: { counters: { 'visits.happy': 10 } },
    effects: [{ kind: 'unlockFacility', facility: 'table3' }, { kind: 'unlockFacility', facility: 'table4' }],
  },
  {
    id: 'dining', label: 'Bigger dining room', description: 'A whole new room with four more tables. Many more people stop by.', icon: '🍰',
    // Twice as many people come. One of each helper, as for the drive-thru: with a cashier alone, two in five
    // customers give up, and with no waitress a player who also has the street signs does worse than before.
    costs: [650], requires: { upgrades: ['tables', 'barista', 'cashier', 'server'] },
    effects: [
      { kind: 'openZone', zone: 'dining' },
      ...['table5', 'table6', 'table7', 'table8'].map((facility) => ({ kind: 'unlockFacility' as const, facility })),
      { kind: 'stat', stat: 'arrivals', add: 350 },
    ],
  },
  {
    id: 'driveThru', label: 'Drive-thru', description: 'A room with a window, and a lane for cars. Drivers order a drink without getting out.', icon: '🚗',
    // Cars mean a long walk with every order and every drink. Without one of each helper, a player in a busy
    // café loses too many people: 8% with nobody to take orders, under 1% with a cashier.
    costs: [800], requires: { upgrades: ['barista', 'cashier', 'server'] },
    effects: [{ kind: 'openZone', zone: 'driveThru' }, { kind: 'unlockFacility', facility: 'window' }],
  },
  ...menuUpgrades,
  {
    // The really big crowds are something to choose, once there is a team for them. So a café that was
    // saved before they existed does not get them overnight.
    id: 'newspaper', label: 'In the newspaper', description: 'A story about your café! Huge crowds will come, so get your whole team ready.', icon: '📰',
    costs: [500], requires: { upgrades: ['dining'], counters: { hired: 5 } },
    effects: [{ kind: 'stat', stat: 'arrivals', add: 750 }],
  },
]
