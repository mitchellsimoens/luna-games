import type { PackInput } from '../../../engines/business-sim/headless'

import { coldDrinkChoices, coldDrinkStages } from './menu'

type Stages = PackInput['archetypes'][number]['stages']

export const DRINKS = [
  { id: 'coffee', label: 'Coffee', icon: '☕', price: 9 },
  { id: 'cocoa', label: 'Hot cocoa', icon: '🍫', price: 11 },
] as const

/** Made after ordering, handed over at the shelf, no table used. */
const takeaway = (drink: string, price: number): Stages => [
  { id: `go-${drink}`, kind: 'reserve', tag: 'pickup' },
  { id: `go-${drink}-walk`, kind: 'walk' },
  { id: `go-${drink}-make`, kind: 'task', task: `make-${drink}`, at: 'machine' },
  { id: `go-${drink}-hand`, kind: 'task', task: `hand-${drink}`, at: 'shelf' },
  { id: `go-${drink}-pay`, kind: 'settle', amount: price, reason: 'Takeaway drink' },
  { id: `go-${drink}-leave`, kind: 'release', goto: 'end' },
]

/** Carried to a table, drunk there, and the table needs clearing afterwards. */
const dineIn = (drink: string, price: number, ticks: number): Stages => [
  { id: `sit-${drink}`, kind: 'reserve', tag: 'table' },
  { id: `sit-${drink}-walk`, kind: 'walk' },
  { id: `sit-${drink}-make`, kind: 'task', task: `make-${drink}`, at: 'machine' },
  { id: `sit-${drink}-serve`, kind: 'task', task: `serve-${drink}`, at: 'slot' },
  { id: `sit-${drink}-drink`, kind: 'wait', ticks },
  { id: `sit-${drink}-pay`, kind: 'settle', amount: price + 5, reason: 'Drink at a table' },
  { id: `sit-${drink}-leave`, kind: 'release', task: 'clearTable', goto: 'end' },
]

const pastry: Stages = [
  { id: 'pastry', kind: 'reserve', tag: 'pickup' },
  { id: 'pastry-walk', kind: 'walk' },
  { id: 'pastry-bag', kind: 'task', task: 'bagPastry', at: 'case' },
  { id: 'pastry-pay', kind: 'settle', amount: 7, reason: 'Pastry' },
  { id: 'pastry-leave', kind: 'release', goto: 'end' },
]

export function visit(weights: { takeaway: number; dineIn: number; pastry: number; cold: number }): Stages {
  return [
    { id: 'line', kind: 'queue', queue: 'counter' },
    { id: 'order', kind: 'task', task: 'takeOrder', at: 'counter' },
    {
      id: 'pick',
      kind: 'choose',
      options: [
        ...DRINKS.flatMap((d) => [
          { weight: weights.takeaway, goto: `go-${d.id}` },
          { weight: weights.dineIn, goto: `sit-${d.id}` },
        ]),
        { weight: weights.pastry, goto: 'pastry', inStock: 'pastry' },
        ...coldDrinkChoices(weights.cold),
      ],
    },
    ...DRINKS.flatMap((d) => [...takeaway(d.id, d.price), ...dineIn(d.id, d.price, 200)]),
    ...pastry,
    { id: 'end', kind: 'leave' },
    ...coldDrinkStages,
  ]
}
