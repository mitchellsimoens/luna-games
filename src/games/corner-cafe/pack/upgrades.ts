import type { PackInput } from '../../../engines/business-sim/headless'

const afterFirst = { counters: { 'visits.done': 1 } }

export const upgrades: PackInput['upgrades'] = [
  {
    id: 'shoes', label: 'Speedy sneakers', description: 'You walk faster.', icon: '👟',
    costs: [60, 140], requires: afterFirst, effects: [{ kind: 'stat', stat: 'playerSpeed', add: 15 }],
  },
  {
    id: 'barista', label: 'Hire a barista', description: 'Makes the drinks for you and keeps the machines full.', icon: '☕',
    costs: [150], requires: afterFirst, effects: [{ kind: 'hire', role: 'barista', at: { x: 6, y: 3 } }],
  },
  {
    id: 'cashier', label: 'Hire a cashier', description: 'Takes orders at the counter for you.', icon: '🧾',
    costs: [140], requires: afterFirst, effects: [{ kind: 'hire', role: 'cashier', at: { x: 3, y: 3 } }],
  },
  {
    id: 'server', label: 'Hire a waitress', description: 'Brings drinks to customers, hands over takeaway and clears tables for you.', icon: '🍽️',
    costs: [200], requires: afterFirst, effects: [{ kind: 'hire', role: 'server', at: { x: 10, y: 3 } }],
  },
  {
    id: 'sign', label: 'Street sign', description: 'More people stop by.', icon: '🪧',
    costs: [90, 170], requires: { counters: { 'visits.happy': 5 } }, effects: [{ kind: 'stat', stat: 'arrivals', add: 35 }],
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
    costs: [380], requires: { upgrades: ['tables'] },
    effects: [
      { kind: 'openZone', zone: 'dining' },
      ...['table5', 'table6', 'table7', 'table8'].map((facility) => ({ kind: 'unlockFacility' as const, facility })),
      { kind: 'stat', stat: 'arrivals', add: 120 },
    ],
  },
]
