/** Decorating: places the player can make their own by choosing from sets. */
import { z } from 'zod'

/** Dots separate the parts of a saved counter name, so these ids have none. */
const key = z.string().regex(/^[a-z][a-zA-Z0-9-]*$/, 'ids start with a lowercase letter and have no dots')
const id = z.string().regex(/^[a-z][a-zA-Z0-9.-]*$/, 'ids start with a lowercase letter')
const whole = z.number().int().nonnegative()
const positive = z.number().int().positive()
const label = z.string().min(1).max(80)
const tile = z.strictObject({ x: whole, y: whole })
const size = z.strictObject({ w: positive, h: positive })
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'a colour looks like #a1b2c3')

/** Where one facility goes in a layout. Anything about its place that is left out is not there. */
export const movedSchema = z.strictObject({
  at: tile,
  size: size.default({ w: 1, h: 1 }),
  work: tile,
  slots: z.array(tile).default([]),
  prop: z.string().optional(),
  pileAt: tile.optional(),
})

const layoutSchema = z.strictObject({
  id: key,
  label,
  /** By facility id. The first layout is today's and moves nothing. */
  facilities: z.record(id, movedSchema).default({}),
})

const spotSchema = z.strictObject({
  id: key,
  label,
  icon: z.string(),
  area: z.strictObject({ x: whole, y: whole, w: positive, h: positive }),
  /** The spot can be decorated once the first of these is open. */
  facilities: z.array(id).min(1),
  parts: z.array(key).min(1),
  section: id.optional(),
  layouts: z.array(layoutSchema).default([]),
})

const optionSchema = z.strictObject({
  id: key,
  label,
  cost: whole.default(0),
  /** Percent more on payments made from a place in the spot. */
  bonus: whole.default(0),
  /** Given free once this goal is done. */
  goal: id.optional(),
  colors: z.array(color).min(1).max(4),
})

const partSchema = z.strictObject({
  id: key,
  label,
  paints: z.enum(['floor', 'walls', 'prop']),
  /** For a `prop` part: which props take the colours, decor in the area included. All the spot's facilities when left out. */
  props: z.array(z.string()).optional(),
  /** The first is the look of today. Only ever added at the end: a save keeps the number. */
  options: z.array(optionSchema).min(1),
})

export const decoratingSchema = z.strictObject({
  spots: z.array(spotSchema).min(1),
  parts: z.array(partSchema).min(1),
})
