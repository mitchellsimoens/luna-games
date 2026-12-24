import { z } from 'zod'
import { decoratingSchema } from './decorSchema'
import { planSchema, styleSetSchema } from './planSchema'

const id = z.string().regex(/^[a-z][a-zA-Z0-9.-]*$/, 'ids start with a lowercase letter')
const whole = z.number().int().nonnegative()
const positive = z.number().int().positive()
const label = z.string().min(1).max(80)
const tile = z.strictObject({ x: whole, y: whole })
const size = z.strictObject({ w: positive, h: positive }).default({ w: 1, h: 1 })

/** '#' wall, ' ' outside, '.' and ':' floor, '~' lane: outdoors, for customers who drive. */
const rows = z.array(z.string().regex(/^[# .:~]*$/, "a floor plan uses only '#', ' ', '.', ':' and '~'")).min(1).max(64)
const decorSchema = z.strictObject({ prop: z.string(), at: tile, size, solid: z.boolean().default(true) })
/** Wall tiles that become floor once the sections on both sides are open. */
const doorSchema = z.strictObject({ id, tiles: z.array(tile).min(1).max(2) })

/**
 * A part of the building that is bought whole. Its rows, doors and decor are measured from `at`;
 * everything outside `map.sections` uses world coordinates. It shares walls with its neighbours,
 * and joins them where both have a door on the same tiles.
 */
const sectionSchema = z.strictObject({
  id,
  label,
  icon: z.string(),
  /** 0 is the ground. Sections on other levels have tiles of their own, away from every other level's. */
  level: whole.default(0),
  at: tile,
  rows,
  doors: z.array(doorSchema).default([]),
  decor: z.array(decorSchema).default([]),
  /** Shapes to pick from when it is bought. The first is the section as written here. */
  plans: z.array(planSchema(rows, z.array(doorSchema), z.array(decorSchema))).default([]),
})

/** Standing on one stop's tile, one may go to any other stop of the same lift whose section is open. */
const liftSchema = z.strictObject({
  id,
  label,
  stops: z.array(z.strictObject({ level: whole, tile, section: id })).min(2),
})

const mapSchema = z.strictObject({
  /** The main section, at 0,0 and always open. */
  rows,
  doors: z.array(doorSchema).default([]),
  sections: z.array(sectionSchema).default([]),
  /** What each level is called. Needed once anything is above the ground. */
  levels: z.array(z.strictObject({ level: whole, label })).default([]),
  lifts: z.array(liftSchema).default([]),
  entrance: tile,
  exit: tile,
  decor: z.array(decorSchema).default([]),
})

const itemSchema = z.strictObject({
  id,
  label,
  icon: z.string(),
  /** Made for one particular order: thrown away if that customer leaves. */
  madeToOrder: z.boolean().default(false),
})

const stockSchema = z.strictObject({
  item: id,
  capacity: positive,
  initial: whole.default(0),
  /** An endless supply. Never runs out and never fills up. */
  infinite: z.boolean().default(false),
  restock: z.strictObject({ from: id, task: id, lowAt: whole }).optional(),
})

/** Some time after it was last tidied, a place needs its job again. */
const upkeepSchema = z.strictObject({
  task: id,
  everyTicks: positive,
  /** Its places are not offered while the job waits. */
  closes: z.boolean().default(false),
})

/** Job, wait, job, wait, and then in bloom for a while. */
const growsSchema = z.strictObject({
  steps: z.array(z.strictObject({ task: id, ticks: positive })).min(1),
  /** Percent more on every payment while in bloom. */
  bonus: positive,
  lasts: positive,
  /** The job of the step to start over at; the last one when missing. */
  again: id.optional(),
})

const facilitySchema = z.strictObject({
  id,
  label,
  icon: z.string(),
  prop: z.string(),
  tags: z.array(id).default([]),
  at: tile,
  size,
  solid: z.boolean().default(true),
  unlocked: z.boolean().default(true),
  /** Where staff stand to work here. */
  work: tile,
  /** Where customers stand or sit. */
  slots: z.array(tile).default([]),
  pose: z.enum(['stand', 'sit', 'lie', 'swim']).default('stand'),
  stock: z.array(stockSchema).default([]),
  /** Item the player fills up on by stopping here, even before a job needs it. */
  prefill: id.optional(),
  /** Items the player puts back by stopping here. Only endless ones, so nothing is ever lost. */
  takesBack: z.array(id).default([]),
  /** Where money left here lies. Beside the `work` tile when missing. */
  pileAt: tile.optional(),
  /** The facility where customers of this one leave their money, so that several share one pile. */
  payAt: id.optional(),
  /** A facility beside this one, used along with it. It is offered again only when both are ready. */
  partner: id.optional(),
  /** On a partner: the job it needs after being used. */
  partnerTask: id.optional(),
  upkeep: upkeepSchema.optional(),
  grows: growsSchema.optional(),
})

const taskSchema = z.strictObject({
  id,
  label,
  icon: z.string(),
  skill: id,
  ticks: positive,
  priority: whole.default(0),
  needs: z
    .array(z.strictObject({ item: id, qty: positive.default(1), from: z.enum(['hands', 'facility']) }))
    .default([]),
  makes: z.strictObject({ item: id, qty: positive.default(1), into: id }).optional(),
  /** Told to the player when a customer asks for this. `{place}` is where. */
  news: z.string().min(1).max(60).optional(),
  /** Done by the player alone, in a close-up the game supplies. Finished by a command, not by time; `ticks` is how long a scripted player takes. */
  handsOn: z.boolean().default(false),
})

const next = { id, goto: id.optional() }
const stageSchema = z.discriminatedUnion('kind', [
  /** In a `patient` line nobody loses patience, not even at the front. */
  z.strictObject({ ...next, kind: z.literal('queue'), queue: id, patient: z.boolean().default(false) }),
  z.strictObject({ ...next, kind: z.literal('reserve'), tag: id }),
  z.strictObject({ ...next, kind: z.literal('walk') }),
  /** A driver leaves the car at the place held and goes on by foot from `to`, a floor tile beside it. */
  z.strictObject({ ...next, kind: z.literal('getOut'), to: tile }),
  /** `at` is a facility tag, or 'slot' for the place this customer has reserved. */
  z.strictObject({ ...next, kind: z.literal('task'), task: id, at: id, /** Never costs patience. */ patient: z.boolean().default(false) }),
  /** Decides what this customer wants: between `min` and `max` things, remembered until they leave. */
  z.strictObject({
    ...next,
    kind: z.literal('order'),
    min: positive,
    max: positive,
    /** `needs` is an upgrade that must be owned before the item is asked for. */
    options: z.array(z.strictObject({ item: id, weight: positive, needs: id.optional() })).min(1),
  }),
  z.strictObject({ ...next, kind: z.literal('wait'), ticks: positive }),
  /** `prices` adds this much for each thing the customer ordered. `extra` is added when that upgrade is owned and the place held has an open partner. */
  z.strictObject({
    ...next,
    kind: z.literal('settle'),
    amount: positive,
    reason: label,
    prices: z.record(id, positive).default({}),
    /** Left as a pile on the reserved place; needs `cash`. */
    leaves: z.boolean().default(false),
    extra: z.strictObject({ upgrade: id, amount: positive }).optional(),
  }),
  z.strictObject({ ...next, kind: z.literal('release'), task: id.optional() }),
  z.strictObject({
    id,
    kind: z.literal('choose'),
    options: z
      .array(
        z.strictObject({
          weight: positive,
          goto: id,
          /** Only offered while some open facility has this in stock. */
          inStock: id.optional(),
          /** Only offered while an open facility with this tag has a free place. */
          whileFree: id.optional(),
        }),
      )
      .min(1),
  }),
  /**
   * Counts the visit as done, and happy when it is, and refills patience for an optional extra. Giving
   * up after this never makes it a lost customer.
   */
  z.strictObject({ ...next, kind: z.literal('score') }),
  z.strictObject({ id, kind: z.literal('leave') }),
])

const effectSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('unlockFacility'), facility: id }),
  z.strictObject({ kind: z.literal('openZone'), zone: id }),
  /** `level` ties the worker to one level: they only take jobs there. */
  z.strictObject({ kind: z.literal('hire'), role: id, at: tile, level: whole.optional() }),
  z.strictObject({
    kind: z.literal('stat'),
    stat: z.enum(['playerSpeed', 'workerSpeed', 'workSpeed', 'arrivals', 'playerCarry', 'workerCarry']),
    /** Percent for speeds and arrivals; whole items for carrying. */
    add: positive,
  }),
])

const upgradeSchema = z.strictObject({
  id,
  label,
  description: z.string().min(1).max(120),
  icon: z.string(),
  /** One price per level. */
  costs: z.array(positive).min(1),
  requires: z
    .strictObject({
      upgrades: z.array(id).default([]),
      counters: z.record(z.string(), positive).default({}),
    })
    .default({ upgrades: [], counters: {} }),
  effects: z.array(effectSchema).min(1),
  /** Starting styles to pick from, for the decorating spots of the section it opens. */
  sets: z.array(styleSetSchema).default([]),
  /** Listed in the shop only while it can be bought next: not before the upgrades it needs, nor once owned. */
  quiet: z.boolean().default(false),
})

/** Now and then many more customers come, and they tip. */
const rushSchema = z.strictObject({
  label,
  icon: z.string(),
  /** From the end of one rush to the start of the next. */
  everyTicks: positive,
  /** How long before the start the player is told. Shorter than `everyTicks`. */
  warnTicks: positive,
  lastTicks: positive,
  /** Percent more arrivals, added to the other arrival bonuses. */
  arrivals: positive,
  /** The first rush brings only this much, and each one after it `grow` more, up to `arrivals`. */
  first: positive.optional(),
  grow: whole.default(0),
  tipPercent: positive,
  /** Coins paid at the end of a rush in which nobody gave up. */
  cleanReward: whole.default(0),
  /** Counters that must be reached before the first rush is planned. */
  after: z.record(z.string(), positive).default({}),
})

/** Offered in turn, for ever, once every goal that can be shown is done. `{n}` in the label is the target. */
const endlessGoalSchema = z.strictObject({
  id,
  label: label.includes('{n}'),
  counter: z.string(),
  /** How much more of the counter is asked for: `target` at first, `grow` more each time round, never above `most`. */
  target: positive,
  grow: whole.default(0),
  most: positive,
  reward: positive,
  /** Upgrades that must be owned. */
  needs: z.array(id).default([]),
})

export const packSchema = z.strictObject({
  id,
  schemaVersion: z.literal(1),
  title: label,
  /** What this business calls the people it serves. */
  words: z.strictObject({ customer: label, customers: label }).default({ customer: 'customer', customers: 'customers' }),
  currency: z.strictObject({ label, icon: z.string(), initial: whole }),
  map: mapSchema,
  player: z.strictObject({ start: tile, tilesPerMinute: positive, carry: positive, skills: z.array(id).min(1) }),
  arrivals: z.strictObject({ everyTicks: positive, firstTick: whole, maxCustomers: positive }),
  items: z.array(itemSchema).default([]),
  facilities: z.array(facilitySchema).min(1),
  queues: z.array(z.strictObject({ id, label, slots: z.array(tile).min(1) })).min(1),
  tasks: z.array(taskSchema).min(1),
  archetypes: z
    .array(
      z.strictObject({
        id,
        label,
        weight: positive,
        looks: z.array(whole).min(1),
        patienceTicks: positive,
        /** Comes only while this section is open. */
        section: id.optional(),
        /** Drives on lane tiles from start to end, instead of walking from the entrance to the exit. */
        lane: z.strictObject({ start: tile, end: tile }).optional(),
        /** Comes only while a rush is on, from the shared clock. */
        rushOnly: z.boolean().default(false),
        /** Comes on a clock of its own, outside `arrivals.maxCustomers`. */
        arrivals: z
          .strictObject({
            everyTicks: positive,
            max: positive,
            /** How much of the bonuses on arrivals counts for them, in percent. */
            share: whole.max(100).default(100),
          })
          .optional(),
        stages: z.array(stageSchema).min(1),
      }),
    )
    .min(1),
  roles: z
    .array(z.strictObject({ id, label, icon: z.string(), skills: z.array(id).min(1), tilesPerMinute: positive, carry: positive, look: whole }))
    .default([]),
  upgrades: z.array(upgradeSchema).default([]),
  goals: z
    .array(
      z.strictObject({
        id, label, counter: z.string(), target: positive, reward: whole.default(0),
        /** Upgrades that must be owned before the goal is shown. It counts and pays all the same. */
        needs: z.array(id).default([]),
      }),
    )
    .default([]),
  endlessGoals: z.array(endlessGoalSchema).default([]),
  /** How many of them make a round, after which they ask for more. Fixed, so that a longer list changes no running goal. */
  endlessLap: positive.optional(),
  rush: rushSchema.optional(),
  decorating: decoratingSchema.optional(),
  /** Money left behind: the player's jobs to pick it up and to take it to the till. */
  cash: z.strictObject({ collect: id, bank: id, till: id }).optional(),
  tips: z
    .array(z.strictObject({ id, text: z.string().min(1).max(140), counter: z.string(), until: positive, facility: id.optional() }))
    .default([]),
})

export type Pack = z.output<typeof packSchema>
export type PackInput = z.input<typeof packSchema>
export type Section = Pack['map']['sections'][number]
export type Door = Section['doors'][number]
export type Decor = Section['decor'][number]
export type FacilityDef = Pack['facilities'][number]
export type StockDef = FacilityDef['stock'][number]
export type ItemDef = Pack['items'][number]
export type TaskDef = Pack['tasks'][number]
export type ArchetypeDef = Pack['archetypes'][number]
export type Stage = ArchetypeDef['stages'][number]
export type RoleDef = Pack['roles'][number]
export type UpgradeDef = Pack['upgrades'][number]
export type RushDef = NonNullable<Pack['rush']>
export type EndlessGoalDef = Pack['endlessGoals'][number]
export type Decorating = NonNullable<Pack['decorating']>
export type DecorSpot = Decorating['spots'][number]
export type DecorPart = Decorating['parts'][number]
export type DecorOption = DecorPart['options'][number]
export type StatId = Extract<UpgradeDef['effects'][number], { kind: 'stat' }>['stat']
