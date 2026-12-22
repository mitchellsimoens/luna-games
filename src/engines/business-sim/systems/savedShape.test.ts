import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import { parseWorld } from './sim'
import { lanePackInput } from './testPack'
import { play } from './testKit'

/*
 * The shape of a save as it was on 2026-12-22, copied by hand. Never update it to make a test pass: an
 * older cached copy of the site refuses a save with anything else in it, and the player loses that game.
 */
const int = z.number().int()
const whole = int.nonnegative()
const text = z.string().max(120)
const point = z.strictObject({ x: int, y: int })
const counts = z.record(text, whole)

const savedShape = z.strictObject({
  packId: text,
  seed: whole,
  tick: whole,
  rng: whole,
  nextId: whole,
  nextSpawnTick: whole,
  wallet: whole,
  ledger: z.array(z.strictObject({ id: text, tick: whole, amount: int, reason: text })).max(400),
  actors: z
    .array(
      z.strictObject({
        id: text,
        kind: z.enum(['player', 'worker', 'customer']),
        role: text.nullable(),
        look: whole,
        pos: point,
        facing: point,
        dest: point.nullable(),
        step: point.nullable(),
        steer: point,
        carry: counts,
        taskId: text.nullable(),
      }),
    )
    .max(500),
  visits: z
    .array(
      z.strictObject({
        id: text,
        actorId: text,
        archetype: text,
        status: z.enum(['active', 'leaving']),
        stage: whole,
        timer: whole,
        patience: whole,
        maxPatience: whole,
        queueId: text.nullable(),
        slot: z.strictObject({ facilityId: text, index: whole }).nullable(),
        taskId: text.nullable(),
        owed: counts,
      }),
    )
    .max(500),
  tasks: z
    .array(
      z.strictObject({
        id: text,
        key: text,
        defId: text,
        facilityId: text,
        slotIndex: whole.nullable(),
        visitId: text.nullable(),
        item: text.nullable(),
        createdTick: whole,
        ownerId: text.nullable(),
        active: z.boolean(),
        leaseUntil: whole,
        progress: whole,
        sourceId: text.nullable(),
        intoId: text.nullable(),
        retryTick: whole,
      }),
    )
    .max(1000),
  facilities: z
    .array(
      z.strictObject({
        id: text,
        unlocked: z.boolean(),
        slots: z.array(z.enum(['free', 'reserved', 'inUse', 'blocked'])).max(50),
        stock: counts,
      }),
    )
    .max(300),
  queues: z.record(text, z.array(text).max(100)),
  zones: z.array(text).max(50),
  levels: counts,
  counters: counts,
  goalsDone: z.array(text).max(200),
  tipsHidden: z.boolean(),
})

describe('the shape of a save', () => {
  it('has not changed, whatever a business uses', () => {
    const pack = loadPack(lanePackInput())
    const seen = { scored: 0, clock: 0, onLane: 0, atBooth: 0, leftEarly: 0 }
    const check = (w: World) => {
      const scored = Object.keys(w.counters).filter((c) => c.startsWith('scored.'))
      expect(scored.filter((c) => !w.visits.some((v) => c === `scored.${v.id}`))).toEqual([])
      if (scored.length > 0) seen.scored++
      if ('nextSpawn.rider' in w.counters) seen.clock++
      if (w.visits.some((v) => v.slot?.facilityId === 'window')) seen.onLane++
      if (w.visits.some((v) => v.slot?.facilityId === 'booth')) seen.atBooth++
      seen.leftEarly = w.counters['visits.leftEarly'] ?? 0
      if (w.tick % 20 > 0) return
      const saved = JSON.parse(JSON.stringify(w))
      expect(savedShape.parse(saved)).toEqual(w)
      expect(parseWorld(saved, pack)).toEqual(w)
    }
    // Work stops every now and then, so that people give up at every point there is.
    let world = play(pack, { ticks: 600, shoppingList: ['side'], onTick: check })
    for (let i = 0; i < 12; i++) world = play(pack, { ticks: 700, from: world, works: i % 2 === 1, shoppingList: ['side'], onTick: check })
    expect(Object.entries(seen).filter(([, n]) => n === 0)).toEqual([])
  })
})
