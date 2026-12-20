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

export interface Animal {
  id: AnimalId
  emoji: string
  name: string
  unlockLevel: number
}

export const ANIMALS: ReadonlyArray<Animal> = [
  { id: 'cat', emoji: '🐱', name: 'Cat', unlockLevel: 1 },
  { id: 'dog', emoji: '🐶', name: 'Dog', unlockLevel: 3 },
  { id: 'bunny', emoji: '🐰', name: 'Bunny', unlockLevel: 5 },
  { id: 'fox', emoji: '🦊', name: 'Fox', unlockLevel: 7 },
  { id: 'panda', emoji: '🐼', name: 'Panda', unlockLevel: 9 },
  { id: 'frog', emoji: '🐸', name: 'Frog', unlockLevel: 11 },
  { id: 'owl', emoji: '🦉', name: 'Owl', unlockLevel: 13 },
  { id: 'penguin', emoji: '🐧', name: 'Penguin', unlockLevel: 15 },
  { id: 'koala', emoji: '🐨', name: 'Koala', unlockLevel: 17 },
  { id: 'tiger', emoji: '🐯', name: 'Tiger', unlockLevel: 19 },
]
