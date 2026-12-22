import { z } from 'zod'
import type { World } from '../core/types'

const int = z.number().int()
const whole = int.nonnegative()
const text = z.string().max(120)
const point = z.strictObject({ x: int, y: int })
const counts = z.record(text, whole)

/** The exact shape of a save. Saves and imported files are untrusted until they pass this. */
export const worldSchema: z.ZodType<World> = z.strictObject({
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
