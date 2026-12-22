import type { PackInput } from '../../../engines/business-sim/headless'

/** Nothing can be bought before the first guest, so the starting coins do not skip the opening. */
const afterFirstGuest = { counters: { 'visits.done': 1 } }

export const upgrades: PackInput['upgrades'] = [
  {
    id: 'room3', label: 'Room 3', description: 'One more room, so more guests can stay.', icon: '🛏️',
    costs: [90], requires: afterFirstGuest,
    effects: [{ kind: 'unlockFacility', facility: 'room3' }, { kind: 'stat', stat: 'arrivals', add: 25 }],
  },
  {
    id: 'shoes', label: 'Comfy shoes', description: 'You walk faster.', icon: '👟',
    costs: [60, 140, 260], requires: afterFirstGuest,
    effects: [{ kind: 'stat', stat: 'playerSpeed', add: 15 }],
  },
  {
    id: 'attendant', label: 'Hire a room helper', description: 'Cleans rooms for you, all day long.', icon: '🧹',
    costs: [170], requires: afterFirstGuest,
    effects: [{ kind: 'hire', role: 'attendant', at: { x: 3, y: 6 } }],
  },
  {
    id: 'basket', label: 'Bigger basket', description: 'Carry 2 more sheets at a time.', icon: '🧺',
    costs: [70], requires: afterFirstGuest,
    effects: [{ kind: 'stat', stat: 'playerCarry', add: 2 }],
  },
  {
    id: 'training', label: 'Quick hands', description: 'Every job gets done faster, for the whole team.', icon: '⚡',
    costs: [110, 220], requires: { counters: { 'visits.happy': 5 } },
    effects: [{ kind: 'stat', stat: 'workSpeed', add: 20 }],
  },
  {
    id: 'wing', label: 'Garden wing', description: 'Opens a whole new wing, with Room 4 ready to use.', icon: '🌿',
    costs: [230], requires: { upgrades: ['room3'], counters: { 'visits.happy': 8 } },
    effects: [
      { kind: 'openZone', zone: 'wing' },
      { kind: 'unlockFacility', facility: 'room4' },
      { kind: 'stat', stat: 'arrivals', add: 25 },
    ],
  },
  {
    id: 'host', label: 'Hire a front desk helper', description: 'Checks guests in for you.', icon: '🛎️',
    costs: [260], requires: { upgrades: ['wing'] },
    effects: [{ kind: 'hire', role: 'host', at: { x: 5, y: 6 } }],
  },
  {
    id: 'room5', label: 'Room 5', description: 'The best room, with a garden view.', icon: '🌻',
    costs: [320], requires: { upgrades: ['wing'] },
    effects: [{ kind: 'unlockFacility', facility: 'room5' }, { kind: 'stat', stat: 'arrivals', add: 25 }],
  },
  {
    id: 'east', label: 'East rooms', description: 'A new hall past the garden wing, with Room 6 ready to use.', icon: '🌅',
    costs: [420], requires: { upgrades: ['wing'] },
    effects: [
      { kind: 'openZone', zone: 'east' },
      { kind: 'unlockFacility', facility: 'room6' },
      { kind: 'stat', stat: 'arrivals', add: 25 },
    ],
  },
  {
    id: 'room7', label: 'Room 7', description: 'Another room in the east hall.', icon: '🛏️',
    costs: [380], requires: { upgrades: ['east'] },
    effects: [{ kind: 'unlockFacility', facility: 'room7' }, { kind: 'stat', stat: 'arrivals', add: 25 }],
  },
  {
    id: 'room8', label: 'Room 8', description: 'A quiet room at the end of the east hall.', icon: '🌙',
    costs: [440], requires: { upgrades: ['east'] },
    effects: [{ kind: 'unlockFacility', facility: 'room8' }, { kind: 'stat', stat: 'arrivals', add: 25 }],
  },
]
