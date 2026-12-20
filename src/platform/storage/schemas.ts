import { z } from 'zod'
import { animalIdSchema } from '../../games/hide-seek/game/animals'

export const themeIdSchema = z.enum(['cozy', 'candy', 'night'])
export type ThemeId = z.infer<typeof themeIdSchema>

export const profileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  avatar: animalIdSchema,
  theme: themeIdSchema,
  createdAt: z.number(),
  totalScore: z.number(),
})

export const profileListSchema = z.array(profileSchema)
export const PROFILES_VERSION = 1

/** Thrown when a repo is asked to store data that fails its schema (a caller bug). */
export class InvalidDataError extends Error {
  constructor(what: string) {
    super(`Refusing to store invalid ${what}`)
    this.name = 'InvalidDataError'
  }
}
