import type { PackInput } from '../content/schema'

/**
 * A made-up business for engine tests. Neutral names on purpose: the engine must not
 * know what any real business is about.
 *
 * Journey: queue, reserve a bay, get greeted, use the bay, pay, leave the bay needing a reset.
 * A second customer type orders a widget, made at the bench and brought from the rack.
 */
export function testPackInput(): PackInput {
  return {
    id: 'test',
    schemaVersion: 1,
    title: 'Test Business',
    currency: { label: 'credits', icon: 'c', initial: 100 },
    map: {
      rows: [
        '##########',
        '#........#',
        '#........#',
        '#........#',
        '#........#',
        '#........#',
        '#........#',
        '##########',
      ],
      doors: [{ id: 'east', tiles: [{ x: 9, y: 4 }] }],
      sections: [
        {
          id: 'annex', label: 'Annex', icon: 'A', at: { x: 9, y: 2 },
          rows: ['####', '#..#', '#..#', '#..#', '####'],
          doors: [{ id: 'west', tiles: [{ x: 0, y: 2 }] }],
        },
      ],
      entrance: { x: 1, y: 6 },
      exit: { x: 2, y: 6 },
    },
    player: { start: { x: 5, y: 5 }, tilesPerMinute: 180, carry: 2, skills: ['greet', 'reset', 'stock', 'make', 'bring'] },
    arrivals: { everyTicks: 200, firstTick: 5, maxCustomers: 8 },
    items: [
      { id: 'cloth', label: 'Cloth', icon: 'C' },
      { id: 'part', label: 'Part', icon: 'P' },
      { id: 'widget', label: 'Widget', icon: 'W', madeToOrder: true },
    ],
    facilities: [
      { id: 'front', label: 'Front', icon: 'F', prop: 'box', tags: ['front'], at: { x: 3, y: 3 }, work: { x: 3, y: 2 } },
      { id: 'bay1', label: 'Bay 1', icon: 'B', prop: 'box', tags: ['bay'], at: { x: 5, y: 1 }, work: { x: 5, y: 2 }, slots: [{ x: 6, y: 1 }] },
      { id: 'bay2', label: 'Bay 2', icon: 'B', prop: 'box', tags: ['bay'], at: { x: 11, y: 3 }, work: { x: 10, y: 3 }, slots: [{ x: 11, y: 4 }], unlocked: false },
      {
        id: 'store', label: 'Store', icon: 'S', prop: 'box', at: { x: 8, y: 6 }, work: { x: 7, y: 6 }, prefill: 'cloth',
        stock: [
          { item: 'cloth', capacity: 1, infinite: true },
          { item: 'part', capacity: 1, infinite: true },
        ],
      },
      {
        id: 'bench', label: 'Bench', icon: 'N', prop: 'box', tags: ['bench'], at: { x: 8, y: 1 }, work: { x: 8, y: 2 },
        stock: [{ item: 'part', capacity: 4, initial: 4, restock: { from: 'store', task: 'refill', lowAt: 1 } }],
      },
      {
        id: 'rack', label: 'Rack', icon: 'R', prop: 'box', tags: ['rack'], at: { x: 1, y: 1 }, work: { x: 2, y: 1 },
        stock: [{ item: 'widget', capacity: 2 }],
      },
      { id: 'bin', label: 'Bin', icon: 'I', prop: 'box', at: { x: 1, y: 4 }, work: { x: 2, y: 4 }, takesBack: ['cloth'] },
    ],
    queues: [{ id: 'line', label: 'Line', slots: [{ x: 3, y: 4 }, { x: 3, y: 5 }, { x: 3, y: 6 }] }],
    tasks: [
      { id: 'greet', label: 'Greet', icon: 'G', skill: 'greet', ticks: 20, priority: 5 },
      { id: 'reset', label: 'Reset', icon: 'R', skill: 'reset', ticks: 40, priority: 3, needs: [{ item: 'cloth', from: 'hands' }] },
      { id: 'refill', label: 'Refill', icon: 'S', skill: 'stock', ticks: 10, priority: 2 },
      { id: 'make', label: 'Make', icon: 'M', skill: 'make', ticks: 30, priority: 4, needs: [{ item: 'part', from: 'facility' }], makes: { item: 'widget', into: 'rack' } },
      { id: 'bring', label: 'Bring', icon: 'B', skill: 'bring', ticks: 10, priority: 4, needs: [{ item: 'widget', from: 'hands' }] },
    ],
    archetypes: [
      {
        id: 'stayer', label: 'Stayer', weight: 1, looks: [0], patienceTicks: 600,
        stages: [
          { id: 'line', kind: 'queue', queue: 'line' },
          { id: 'book', kind: 'reserve', tag: 'bay' },
          { id: 'hello', kind: 'task', task: 'greet', at: 'front' },
          { id: 'go', kind: 'walk' },
          { id: 'stay', kind: 'wait', ticks: 100 },
          { id: 'pay', kind: 'settle', amount: 24, reason: 'Stay' },
          { id: 'done', kind: 'release', task: 'reset' },
        ],
      },
    ],
    roles: [{ id: 'helper', label: 'Helper', icon: 'H', skills: ['reset', 'stock', 'make', 'bring'], tilesPerMinute: 150, carry: 2, look: 0 }],
    upgrades: [
      { id: 'helper', label: 'Helper', description: 'Resets bays', icon: 'H', costs: [50], effects: [{ kind: 'hire', role: 'helper', at: { x: 6, y: 5 } }] },
      { id: 'shoes', label: 'Shoes', description: 'Walk faster', icon: 'S', costs: [30, 60], effects: [{ kind: 'stat', stat: 'playerSpeed', add: 20 }] },
      { id: 'annex', label: 'Annex', description: 'More space', icon: 'A', costs: [40], effects: [{ kind: 'openZone', zone: 'annex' }] },
      {
        id: 'bay2', label: 'Bay 2', description: 'Another bay', icon: 'B', costs: [40], requires: { upgrades: ['annex'] },
        effects: [{ kind: 'unlockFacility', facility: 'bay2' }],
      },
    ],
    goals: [
      { id: 'first', label: 'Serve 1', counter: 'visits.done', target: 1, reward: 10 },
      { id: 'team', label: 'Hire', counter: 'hired', target: 1 },
    ],
    tips: [{ id: 'move', text: 'Walk around', counter: 'moved', until: 1 }],
  }
}

/**
 * The test business with a second buyable section. The annex and the yard each join the main
 * section and each other, so either can be bought first. The main section's `spare` door leads nowhere.
 */
export function threeSectionInput(): PackInput {
  const base = testPackInput()
  return {
    ...base,
    map: {
      ...base.map,
      doors: [
        { id: 'east', tiles: [{ x: 9, y: 4 }] },
        { id: 'south', tiles: [{ x: 5, y: 7 }, { x: 6, y: 7 }] },
        { id: 'spare', tiles: [{ x: 0, y: 4 }] },
      ],
      sections: [
        {
          id: 'annex', label: 'Annex', icon: 'A', at: { x: 9, y: 2 },
          rows: ['####', '#..#', '#..#', '#..#', '#..#', '#..#', '#..#', '#..#', '####'],
          doors: [
            { id: 'west', tiles: [{ x: 0, y: 2 }] },
            { id: 'low', tiles: [{ x: 0, y: 6 }] },
          ],
        },
        {
          id: 'yard', label: 'Yard', icon: 'Y', at: { x: 3, y: 7 },
          rows: ['#######', '#:::::#', '#:::::#', '#######'],
          doors: [
            { id: 'north', tiles: [{ x: 2, y: 0 }, { x: 3, y: 0 }] },
            { id: 'side', tiles: [{ x: 6, y: 1 }] },
          ],
        },
      ],
    },
    upgrades: [
      ...base.upgrades!,
      { id: 'yard', label: 'Yard', description: 'Outside', icon: 'Y', costs: [40], effects: [{ kind: 'openZone', zone: 'yard' }] },
    ],
  }
}

/** Only customers who order a widget: a bay is reserved to wait in. */
export function widgetPackInput(): PackInput {
  const base = testPackInput()
  return {
    ...base,
    archetypes: [
      {
        ...base.archetypes[0],
        id: 'orderer',
        stages: [
          { id: 'line', kind: 'queue', queue: 'line' },
          { id: 'hello', kind: 'task', task: 'greet', at: 'front' },
          { id: 'book', kind: 'reserve', tag: 'bay' },
          { id: 'go', kind: 'walk' },
          { id: 'make', kind: 'task', task: 'make', at: 'bench' },
          { id: 'bring', kind: 'task', task: 'bring', at: 'slot' },
          { id: 'pay', kind: 'settle', amount: 9, reason: 'Widget' },
          { id: 'done', kind: 'release' },
        ],
      },
    ],
  }
}
