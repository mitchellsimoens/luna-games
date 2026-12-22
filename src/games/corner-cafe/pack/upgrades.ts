import type { PackInput } from '../../../engines/business-sim/headless'

const afterFirst = { counters: { 'visits.done': 1 } }

export const upgrades: PackInput['upgrades'] = [
  {
    id: 'shoes', label: 'Speedy sneakers', description: 'You walk faster.', icon: '👟',
    costs: [60, 140], requires: afterFirst, effects: [{ kind: 'stat', stat: 'playerSpeed', add: 15 }],
  },
  {
    id: 'barista', label: 'Hire a barista', description: 'Makes drinks and refills the machines.', icon: '☕',
    costs: [150], requires: afterFirst, effects: [{ kind: 'hire', role: 'barista', at: { x: 6, y: 3 } }],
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
    id: 'server', label: 'Hire a server', description: 'Hands out orders and clears tables.', icon: '🍽️',
    costs: [200], requires: { upgrades: ['barista'] }, effects: [{ kind: 'hire', role: 'server', at: { x: 10, y: 3 } }],
  },
  {
    id: 'tables', label: 'Two more tables', description: 'Room for more people to sit down.', icon: '🪑',
    costs: [180], requires: { counters: { 'visits.happy': 10 } },
    effects: [{ kind: 'unlockFacility', facility: 'table3' }, { kind: 'unlockFacility', facility: 'table4' }],
  },
]
