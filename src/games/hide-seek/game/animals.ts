import { z } from 'zod'

export type AnimalId =
  | 'cat'
  | 'dog'
  | 'bunny'
  | 'fox'
  | 'panda'
  | 'frog'
  | 'owl'
  | 'penguin'
  | 'koala'
  | 'tiger'

export const animalIdSchema = z.enum([
  'cat',
  'dog',
  'bunny',
  'fox',
  'panda',
  'frog',
  'owl',
  'penguin',
  'koala',
  'tiger',
])
