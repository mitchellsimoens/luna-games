/** Shapes and starting styles to pick from when a section is bought. */
import { z } from 'zod'
import { movedSchema } from './decorSchema'

const id = z.string().regex(/^[a-z][a-zA-Z0-9.-]*$/, 'ids start with a lowercase letter')
const key = z.string().regex(/^[a-z][a-zA-Z0-9-]*$/, 'ids start with a lowercase letter and have no dots')
const whole = z.number().int().nonnegative()
const positive = z.number().int().positive()
const label = z.string().min(1).max(80)
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'a colour looks like #a1b2c3')
const area = z.strictObject({ x: whole, y: whole, w: positive, h: positive })

/**
 * One shape of a section. Positions count from the section's corner, those of facilities and areas
 * too. The first plan is the section as written, so it has only an id and a label. The floor plan
 * parts are passed in, so that they are the same as a section's own.
 */
export const planSchema = <R extends z.ZodType, D extends z.ZodType, C extends z.ZodType>(rows: R, doors: D, decor: C) =>
  z.strictObject({
    id: key,
    label,
    rows: rows.optional(),
    doors: doors.optional(),
    decor: decor.optional(),
    /** Every facility of the section, by id. */
    facilities: z.record(id, movedSchema).optional(),
    /** Decorating spots that cover other tiles in this shape, by spot id. */
    areas: z.record(key, area).optional(),
  })

export const styleSetSchema = z.strictObject({
  id: key,
  label,
  colors: z.array(color).min(1).max(4),
  /** The option each part starts with, by part id. Parts left out start as usual. */
  parts: z.record(key, key).default({}),
})
